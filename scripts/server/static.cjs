// static.cjs — arayüz dosyalarını (docs/) hızlı ve güvenli sunar.
//
// Eskiden her istekte dosya diskten baştan okunuyor, sıkıştırılmadan ve "no-store" ile gönderiliyordu:
// her sayfa açılışında ~1,7 MB, tarayıcıdaki yerel model motoru (wllama.wasm) için 10 MB yeniden iniyordu.
// Şimdi:
//   - Brotli / gzip sıkıştırma (tarayıcı destekliyorsa); sıkıştırılmış hâl bellekte tutulur, bir kez hesaplanır.
//   - ETag + 304: dosya değişmediyse tarayıcı elindekini kullanır (yine her açılışta sorar; eski sürüm kalmaz).
//   - Bellek önbelleği (en çok kullanılan dosyalar, üst sınırlı); dosya değişince (boyut/tarih) kendiliğinden yenilenir.
//   - HEAD, Content-Length, Vary; çok büyük dosyalar bellekte tutulmaz, diskten akıtılır.
//   - Disk okumaları eşzamansız: sunucu bir dosyayı okurken diğer isteklere cevap vermeye devam eder.
"use strict";

const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const zlib = require("zlib");
const { promisify } = require("util");

const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

const COMPRESSIBLE = new Set([".html", ".htm", ".js", ".mjs", ".css", ".json", ".svg", ".txt", ".md", ".xml", ".wasm", ".map", ".webmanifest", ".ico"]);

/* Accept-Encoding: "br;q=0" gibi açıkça reddedilenleri dikkate alır */
function pickEncoding(header) {
  const h = String(header || "").toLowerCase();
  if (!h) return "";
  const ok = (name) => h.split(",").some((part) => {
    const [tok, ...params] = part.trim().split(";").map((x) => x.trim());
    if (tok !== name && tok !== "*") return false;
    const q = params.find((p) => p.startsWith("q="));
    return !q || Number(q.slice(2)) > 0;
  });
  if (ok("br")) return "br";
  if (ok("gzip")) return "gzip";
  return "";
}

function etagOf(st) {
  return `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
}

/* If-None-Match: virgülle ayrılmış liste ya da "*" olabilir */
function matchesEtag(header, etag) {
  if (!header) return false;
  if (header.trim() === "*") return true;
  const bare = etag.replace(/^W\//, "");
  return header.split(",").some((t) => t.trim().replace(/^W\//, "") === bare);
}

function createStaticServer({
  root,
  mime = {},
  maxEntryBytes = 24 * 1024 * 1024,   // bundan büyük dosyalar bellekte tutulmaz, akıtılır
  maxTotalBytes = 160 * 1024 * 1024,  // önbelleğin toplam üst sınırı (ham + sıkıştırılmış)
  awaitCompressBelow = 2 * 1024 * 1024, // küçük dosyalar ilk istekte sıkıştırılıp öyle gönderilir; büyükler arka planda
  brotliQuality = 6,
  cacheControl = defaultCacheControl,
} = {}) {
  if (!root) throw new Error("createStaticServer: root gerekli");
  const ROOT = path.resolve(root);
  const cache = new Map(); // anahtar: mutlak yol → { etag, raw, br, gz, pending }
  let total = 0;
  const reading = new Map(); // aynı dosya için aynı anda gelen istekler tek okumayı paylaşır
  const stats = { hits: 0, misses: 0, notModified: 0, compressed: 0, evictions: 0 };

  const cost = (e) => (e.raw?.length || 0) + (e.br?.length || 0) + (e.gz?.length || 0);
  function drop(key) {
    const e = cache.get(key);
    if (!e) return;
    total -= cost(e);
    cache.delete(key);
  }
  function remember(key, e) {
    drop(key);
    cache.set(key, e);
    total += cost(e);
    for (const k of cache.keys()) {
      if (total <= maxTotalBytes) break;
      if (k === key) continue;
      drop(k);
      stats.evictions++;
    }
  }
  function grow(key, e, field, buf) {
    if (cache.get(key) !== e || e[field]) return;
    e[field] = buf;
    total += buf.length;
    if (total > maxTotalBytes) remember(key, e); // sınırı aşınca en eskileri at
  }

  function compress(key, e) {
    if (e.pending) return e.pending;
    const size = e.raw.length;
    e.pending = Promise.allSettled([
      brotli(e.raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: brotliQuality, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: size } }),
      gzip(e.raw, { level: 6 }),
    ]).then(([br, gz]) => {
      /* sıkıştırma işe yaramıyorsa (zaten sıkışık veri) saklanmaz, ham hâl gider */
      if (br.status === "fulfilled" && br.value.length < size * 0.95) grow(key, e, "br", br.value);
      if (gz.status === "fulfilled" && gz.value.length < size * 0.95) grow(key, e, "gz", gz.value);
      e.done = true;
      stats.compressed++;
    });
    return e.pending;
  }

  async function load(filePath, st, etag) {
    const hit = cache.get(filePath);
    if (hit && hit.etag === etag) {
      cache.delete(filePath); cache.set(filePath, hit); // en son kullanılan sona
      stats.hits++;
      return hit;
    }
    const k = filePath + "\0" + etag;
    if (reading.has(k)) return reading.get(k);
    const p = (async () => {
      stats.misses++;
      const raw = await fsp.readFile(filePath);
      const e = { etag, raw, br: null, gz: null, pending: null, done: false };
      if (raw.length !== st.size) e.etag = `W/"${raw.length.toString(16)}-${Date.now().toString(16)}"`; // okurken değişti
      remember(filePath, e);
      return e;
    })().finally(() => reading.delete(k));
    reading.set(k, p);
    return p;
  }

  function baseHeaders(ext, etag, requestPath) {
    return {
      "Content-Type": mime[ext] || "application/octet-stream",
      "Cache-Control": cacheControl(ext, requestPath),
      ETag: etag,
      Vary: "Accept-Encoding",
      "X-Content-Type-Options": "nosniff",
    };
  }

  /* filePath: mutlak yol (çağıran, root içinde olduğunu ve dosya olduğunu denetlemiş olmalı) */
  async function send(req, res, filePath, { requestPath = "", status = 200 } = {}) {
    const st = await fsp.stat(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const etag = etagOf(st);
    const head = baseHeaders(ext, etag, requestPath);
    const isHead = req.method === "HEAD";

    if (status === 200 && matchesEtag(req.headers["if-none-match"], etag)) {
      stats.notModified++;
      res.writeHead(304, { "Cache-Control": head["Cache-Control"], ETag: etag, Vary: "Accept-Encoding" });
      res.end();
      return;
    }

    if (st.size > maxEntryBytes) {
      /* çok büyük: bellekte tutma, diskten akıt */
      res.writeHead(status, { ...head, "Content-Length": st.size });
      if (isHead) { res.end(); return; }
      await new Promise((resolve) => {
        const s = fs.createReadStream(filePath);
        s.on("error", () => { res.destroy(); resolve(); });
        res.on("close", () => { s.destroy(); resolve(); });
        s.pipe(res);
      });
      return;
    }

    const e = await load(filePath, st, etag);
    const enc = COMPRESSIBLE.has(ext) && e.raw.length > 1024 ? pickEncoding(req.headers["accept-encoding"]) : "";
    if (enc && !e.done) {
      const job = compress(filePath, e);
      if (e.raw.length <= awaitCompressBelow) await job;
    }
    let body = e.raw;
    let used = "";
    if (enc === "br" && e.br) { body = e.br; used = "br"; }
    else if (enc && e.gz) { body = e.gz; used = "gzip"; }
    else if (enc === "br" && !e.br && e.gz) { body = e.gz; used = "gzip"; }
    const headers = { ...head, ETag: e.etag, "Content-Length": body.length };
    if (used) headers["Content-Encoding"] = used;
    res.writeHead(status, headers);
    res.end(isHead ? undefined : body);
  }

  /* Açılışta sık kullanılan dosyaları önceden sıkıştır (sunucuyu bekletmeden, arka planda) */
  async function warm(relPaths) {
    for (const rel of relPaths) {
      const filePath = path.join(ROOT, rel);
      try {
        const st = await fsp.stat(filePath);
        if (!st.isFile() || st.size > maxEntryBytes) continue;
        const e = await load(filePath, st, etagOf(st));
        if (COMPRESSIBLE.has(path.extname(filePath).toLowerCase())) await compress(filePath, e);
      } catch (_) { /* yoksa geç */ }
    }
  }

  return {
    send,
    warm,
    stats: () => ({ ...stats, entries: cache.size, bytes: total }),
    clear: () => { cache.clear(); total = 0; },
  };
}

/* html/js/css her açılışta tarayıcı tarafından sorulur (eski sürüm kalmaz) ama değişmediyse 304 ile hiç inmez.
   Vite'ın içerik özetli /assets/ dosyaları sonsuza dek önbellekte kalabilir. */
function defaultCacheControl(ext, requestPath) {
  if (String(requestPath || "").startsWith("/assets/")) return "public, max-age=31536000, immutable";
  return "no-cache";
}

module.exports = { createStaticServer, pickEncoding, matchesEtag, etagOf };
