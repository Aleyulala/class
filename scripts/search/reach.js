"use strict";
/* Class kaynak kanalları — Panniantong/agent-reach (MIT) fikrinden Class'ın yerel sunucusuna uyarlandı.
   Fikir: her site için sıralı yollar ("biri olmazsa sıradaki") ve siteye özel okuyucular; her denemenin kaydı tutulur.
   - GitHub: GitHub API (depo + README, konu/PR + yorumlar, ham dosya), olmazsa genel web okuyucu.
   - Vikipedi: Vikipedi API (tam metin), olmazsa özet, olmazsa genel web okuyucu. Arama tr + en.
   - arXiv: arXiv API (künye + özet). Hacker News: Algolia API (yazı + yorumlar). Reddit: .json (gönderi + yorumlar).
   - YouTube: yt-dlp kuruluysa altyazı (konuşmanın yazısı), yoksa yalnız başlık (oEmbed) ve bunu açıkça söyler.
   - Genel web: Class'ın kendi okuyucusu → Jina Reader (r.jina.ai) → Exa (mcp.exa.ai). Arama: DuckDuckGo → Exa.
   Jina ve Exa üçüncü taraf hizmetlerdir: yalnız yedek olarak kullanılır, sonuçta adı yazılır, kapatılabilir
   (istekte thirdParty:false ya da ortam değişkeni CLASS_REACH_THIRD_PARTY=0).
   Güvenlik: yalnız okuma; her adres (yönlendirmeler dahil) herkese açık olmalı (assertPublicUrl: yerel/özel ağ yok);
   yanıt en çok 5 MB; her yol kendi süresiyle sınırlı. Sayfa yazısı güvenilmez veridir; burada yalnız metin olarak döner. */
const path = require("path");
const { readCache, writeCache } = require("./cache");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Class/2";
const MAX_BYTES = 5 * 1024 * 1024;
const README_MAX = 50000;
const TEXT_MAX = 400000;
const CONTENT_MAX = 6000;
const JINA = "https://r.jina.ai/";
const EXA = "https://mcp.exa.ai/mcp";

const LABEL = { web: "Web", github: "GitHub", wikipedia: "Vikipedi", arxiv: "arXiv", hackernews: "Hacker News", reddit: "Reddit", youtube: "YouTube" };
const VIA = {
  class: "Class okuyucu", jina: "Jina Reader (r.jina.ai)", exa: "Exa (mcp.exa.ai)", ddg: "DuckDuckGo",
  "github-api": "GitHub API", "github-raw": "GitHub ham dosya", "wiki-api": "Vikipedi API", "wiki-rest": "Vikipedi özeti",
  "arxiv-api": "arXiv API", "hn-api": "Hacker News (Algolia)", "reddit-json": "Reddit JSON", "yt-dlp": "yt-dlp altyazı",
  oembed: "YouTube başlığı (oEmbed)", "ddg-site": "DuckDuckGo (site içi)",
};
const THIRD = new Set(["jina", "exa"]);
const ORDER = ["web", "wikipedia", "github", "arxiv", "hackernews", "reddit", "youtube"];
const CODE_TR = {
  NOT_FOUND: "bulunamadı", RATE_LIMITED: "istek sınırı doldu (biraz sonra yeniden dene)", BLOCKED: "site erişimi engelledi",
  TIMEOUT: "zaman aşımı", NET: "bağlantı kurulamadı", TOO_BIG: "yanıt çok büyük", EMPTY: "okunabilir içerik yok",
  NA: "bu adres için uygun değil", NEED_TOOL: "gerekli araç kurulu değil", OFF: "kapalı", BAD_INPUT: "geçersiz istek",
};

class ReachError extends Error {
  constructor(code, message) { super(message || CODE_TR[code] || code); this.code = code; }
}
const E = (code, message) => new ReachError(code, message);

/* ---------- adres yardımcıları ---------- */
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };
const hostIs = (h, d) => h === d || h.endsWith("." + d);
function channelOf(url) {
  const h = hostOf(url);
  if (hostIs(h, "github.com")) return "github";
  if (hostIs(h, "wikipedia.org")) return "wikipedia";
  if (hostIs(h, "arxiv.org")) return "arxiv";
  if (h === "news.ycombinator.com") return "hackernews";
  if (hostIs(h, "reddit.com") || h === "redd.it") return "reddit";
  if (hostIs(h, "youtube.com") || h === "youtu.be") return "youtube";
  return "web";
}
/** Aynı sayfanın farklı yazımları tek sayılsın: https, www yok, mobil Vikipedi, izleme parametreleri ve # yok, sondaki / yok */
function normUrl(u) {
  try {
    const x = new URL(String(u).trim());
    x.protocol = "https:"; x.hash = "";
    x.hostname = x.hostname.toLowerCase().replace(/^www\./, "").replace(/^([a-z-]+)\.m\.wikipedia\.org$/, "$1.wikipedia.org");
    for (const k of [...x.searchParams.keys()]) if (/^(?:utm_|fbclid$|gclid$|ref$|ref_src$)/i.test(k)) x.searchParams.delete(k);
    return x.toString().replace(/\/(?=$|\?)/, "");
  } catch { return String(u || "").trim(); }
}
const strip = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#x2F;/g, "/").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const cut = (s, n) => { const t = String(s || ""); return t.length > n ? t.slice(0, n).trim() + "…" : t; };
const shortErr = (e) => cut(String(e?.message || e || "hata").replace(/\s+/g, " "), 160);

/* ---------- okunabilirlik (agent-reach public_web._readable + web._is_antibot_page) ---------- */
const ANTIBOT_RX = /just a moment\.\.\.|attention required! \| cloudflare|performing security verification|checking your browser before|enable javascript and cookies to continue|verify you are human|requiring captcha|robot olmadığınızı doğrulayın/i;
const WALL_TITLE_RX = /^(?:log\s*in|sign\s*in|giriş(?:\s+yap)?|oturum\s+aç|kayıt\s+ol|just a moment|attention required|access denied|erişim engellendi|security verification|captcha)(?:\s*[-|·:].*)?$/i;
const LOGIN_ONLY_RX = /^(?:(?:please\s+)?(?:log\s*in|sign\s*in)(?:\s+to\s+continue)?|(?:lütfen\s+)?(?:giriş\s+yapın|oturum\s+açın)(?:\s+devam\s+etmek\s+için)?)[.!?\s]*$/i;
const isAntiBot = (text) => { const s = String(text || ""); return s.length < 4000 && ANTIBOT_RX.test(s.slice(0, 4096)); };
function readable(item) {
  const text = String(item?.text || "").trim(), title = String(item?.title || "").trim();
  if (!text) return false;
  if (text.length < 80 && text.toLowerCase() === title.toLowerCase()) return false;
  if (WALL_TITLE_RX.test(title) && text.length < 1500) return false;
  if (LOGIN_ONLY_RX.test(text)) return false;
  return !isAntiBot(`${title}\n${text}`);
}

/* ---------- sorgu planı: hangi kanallar? ---------- */
const SFX = "(?:['’]?(?:d[ae]|t[ae]|d[ae]n|t[ae]n|d[ae]ki|t[ae]ki|[ıiuü]n|n[ıiuü]n|y[ae]))?";
const EXPLICIT = [
  ["github", new RegExp(`(?:^|\\s)(?:github|gitlab)${SFX}(?=[\\s.,!?:]|$)`, "giu")],
  ["reddit", new RegExp(`(?:^|\\s)reddit${SFX}(?=[\\s.,!?:]|$)`, "giu")],
  ["youtube", new RegExp(`(?:^|\\s)(?:youtube|yt)${SFX}(?=[\\s.,!?:]|$)`, "giu")],
  ["hackernews", new RegExp(`(?:^|\\s)hacker\\s*news${SFX}(?=[\\s.,!?:]|$)`, "giu")],
  ["arxiv", new RegExp(`(?:^|\\s)arxiv${SFX}(?=[\\s.,!?:]|$)`, "giu")],
  ["wikipedia", new RegExp(`(?:^|\\s)(?:vikipedi|wikipedia|wiki)${SFX}(?=[\\s.,!?:]|$)`, "giu")],
];
const HINT_ACADEMIC = /(?:^|\s)(?:makale(?:ler|leri|si)?|akademik|bilimsel|tez(?:ler)?|paper(?:s)?|stud(?:y|ies)|preprint)(?=\s|$)/iu;
const HINT_CODE = /(?:^|\s)(?:kod(?:u|lar[ıi])?|kütüphane(?:si|ler)?|kutuphane|library|framework|repo(?:su|sitory)?|açık\s+kaynak|acik\s+kaynak|open[\s-]source|npm|pypi|sdk|cli)(?=\s|$)/iu;
const HINT_VIDEO = /(?:^|\s)(?:video(?:su|lar[ıi]?|lu)?|ders\s+videosu)(?=\s|$)/iu;
/** "github'da yapay zeka ajanı" → { query: "yapay zeka ajanı", channels: ["github"], explicit: true } */
function planQuery(raw, want) {
  let q = String(raw || "").replace(/\s+/g, " ").trim().slice(0, 300);
  const named = [];
  for (const [name, rx] of EXPLICIT) { if (rx.test(q)) { named.push(name); q = q.replace(rx, " "); } rx.lastIndex = 0; }
  q = q.replace(/^\s*(?:ve|ile|veya|,)\s+/i, "").replace(/\s+(?:ve|ile|veya)\s*$/i, "").replace(/\s+/g, " ").replace(/^[\s:,.-]+|[\s:,.-]+$/g, "").trim();
  let channels;
  if (Array.isArray(want) && want.length) channels = want.filter((c) => LABEL[c]);
  else if (named.length) channels = named;
  else {
    channels = ["web", "wikipedia"];
    if (HINT_CODE.test(q)) channels.push("github");
    if (HINT_ACADEMIC.test(q) || /^[\x20-\x7e]+$/.test(q)) channels.push("arxiv");
    if (HINT_VIDEO.test(q)) channels.push("youtube");
  }
  channels = ORDER.filter((c) => channels.includes(c));
  return { query: q, channels, explicit: !!named.length || (Array.isArray(want) && want.length > 0) };
}

/* ---------- birleştirme: kanallar sırayla dönüşümlü, aynı adres bir kez ---------- */
function mergeRows(lists, limit) {
  const seen = new Set(), out = [];
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max && out.length < limit; i++) {
    for (const l of lists) {
      const r = l[i]; if (!r || !r.url) continue;
      const k = normUrl(r.url); if (seen.has(k)) continue;
      seen.add(k); out.push(r); if (out.length >= limit) break;
    }
  }
  return out;
}

/* ---------- Exa / Jina ayrıştırıcıları ---------- */
function parseExa(text) {
  const items = [];
  for (let block of String(text || "").trim().split(/\n(?=Title: )/)) {
    block = block.trim(); if (!block.startsWith("Title:")) continue;
    const lines = block.split(/\r?\n/); const f = {}; let i = 0;
    for (; i < lines.length; i++) { const m = /^(Title|URL|Published|Author):\s*(.*)$/.exec(lines[i]); if (!m) break; f[m[1].toLowerCase()] = m[2].trim(); }
    const body = lines.slice(i).filter((l) => !/^(?:Highlights|Text):\s*$/.test(l.trim())).join("\n").trim();
    const na = (v) => (v && v !== "N/A" ? v : "");
    items.push({ title: na(f.title), url: na(f.url), published: na(f.published), author: na(f.author), text: body });
  }
  return items;
}
function parseJina(url, body) {
  const title = /^Title:\s*(.*)$/m.exec(body)?.[1]?.trim() || "";
  const published = /^Published Time:\s*(.*)$/m.exec(body)?.[1]?.trim() || "";
  const text = (body.includes("Markdown Content:") ? body.split("Markdown Content:").slice(1).join("Markdown Content:") : body).trim();
  return { title, url, published, text };
}
const ARXIV_ID_RX = /arxiv\.org\/(?:abs|pdf|html)\/((?:\d{4}\.\d{4,5})|(?:[a-z-]+(?:\.[A-Z]{2})?\/\d{7}))(?:v\d+)?(?:\.pdf)?/i;
function parseArxiv(xml) {
  const tag = (s, t) => strip((new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, "i").exec(s) || [])[1] || "").replace(/\s+/g, " ").trim();
  return [...String(xml || "").matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const id = (ARXIV_ID_RX.exec(tag(e, "id")) || [])[1] || "";
    const authors = [...e.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].map((m) => strip(m[1]));
    const title = tag(e, "title"), summary = tag(e, "summary"), published = tag(e, "published").slice(0, 10);
    return { id, title, url: id ? `https://arxiv.org/abs/${id}` : "", author: authors.join(", "), published, summary,
      text: `${title}\n\nYazarlar: ${authors.join(", ") || "?"}\nYayın: ${published || "?"} · arXiv:${id}\n\nÖzet: ${summary}` };
  }).filter((x) => x.id && x.title);
}
function vttText(vtt) { /* nlm-toolkit transcript zaten düz metin verir; yalnız yedek */
  return String(vtt || "").split(/\r?\n/).filter((l) => l && !l.includes("-->") && !/^(?:WEBVTT|NOTE|Kind:|Language:|\d+$)/.test(l.trim())).map((l) => strip(l)).filter((l, i, a) => l && l !== a[i - 1]).join("\n");
}

/* ---------- çekirdek ---------- */
function createReach(opts = {}) {
  const doFetch = opts.fetch || ((...a) => globalThis.fetch(...a));
  const content = () => require("./content");
  const assertPublic = opts.assertPublic || ((u) => content().assertPublicUrl(u));
  const fetchPage = opts.fetchPage || ((u, o) => content().fetchPageContent(u, o));
  const ddgSearch = opts.ddgSearch || ((q, o) => require("./providers").webSearch(q, o));
  const yt = opts.yt || (() => {
    const nlm = () => require("../server/nlm-toolkit.cjs");
    let known = null, at = 0;
    return {
      has: async () => { if (known === null || Date.now() - at > 60000) { try { await nlm().exec("yt-dlp", ["--version"], { timeout: 5000 }); known = true; } catch { known = false; } at = Date.now(); } return known; },
      transcript: (url, o = {}) => nlm().transcript({ url, lang: "tr" }, { timeout: o.timeout || 60000 }),
      search: async (q, n) => (await nlm().ytSearch({ query: q, limit: n }, { timeout: 30000 })).rows || [],
    };
  })();
  const ghToken = opts.githubToken || "";
  const thirdDefault = opts.thirdParty !== undefined ? !!opts.thirdParty : process.env.CLASS_REACH_THIRD_PARTY !== "0";
  const cacheDir = opts.cacheDir === undefined ? path.join(process.cwd(), "app", "cache", "reach") : opts.cacheDir;
  const ttl = opts.ttlMs || 30 * 60 * 1000;
  const now = opts.now || Date.now;

  /* süre sınırı: ana iş iptal edilirse bu da iptal olur; iş bitince sayaç temizlenir (AbortSignal.timeout boşta kalan süreçte hiç tetiklenmeyebilir) */
  function deadline(ms, parent) {
    const ac = new AbortController(); let timedOut = false;
    const t = setTimeout(() => { timedOut = true; ac.abort(E("TIMEOUT", "zaman aşımı")); }, ms);
    const up = () => ac.abort(parent.reason);
    if (parent) { if (parent.aborted) up(); else parent.addEventListener("abort", up, { once: true }); }
    return { signal: ac.signal, timedOut: () => timedOut, done: () => { clearTimeout(t); if (parent) parent.removeEventListener("abort", up); } };
  }
  function httpErr(res) {
    const s = res.status, h = (k) => res.headers.get(k);
    if (s === 404 || s === 410) return E("NOT_FOUND", `bulunamadı (HTTP ${s})`);
    if (s === 429 || (s === 403 && (h("x-ratelimit-remaining") === "0" || h("retry-after")))) return E("RATE_LIMITED", `istek sınırı doldu (HTTP ${s}), biraz sonra yeniden dene`);
    if (s === 401 || s === 403 || s === 451) return E("BLOCKED", `site erişimi engelledi (HTTP ${s})`);
    return E("UPSTREAM", `hizmet hata verdi (HTTP ${s})`);
  }
  async function readCapped(res, max) {
    const len = Number(res.headers.get("content-length") || 0);
    if (len > max) throw E("TOO_BIG", `yanıt çok büyük (${Math.round(len / 1048576)} MB)`);
    if (!res.body || typeof res.body.getReader !== "function") { const t = await res.text(); if (Buffer.byteLength(t) > max) throw E("TOO_BIG"); return t; }
    const reader = res.body.getReader(); const chunks = []; let n = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      n += value.byteLength; if (n > max) { reader.cancel().catch(() => {}); throw E("TOO_BIG", `yanıt ${Math.round(max / 1048576)} MB sınırını aştı`); }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  /** Her yönlendirme adımı yeniden denetlenir (yerel/özel ağ yok); yalnız http(s). */
  async function getText(url, o = {}) {
    let next = url, method = o.method || "GET", body = o.body;
    for (let hop = 0; hop <= 4; hop++) {
      if (!/^https?:\/\//i.test(next)) throw E("BLOCKED", "yalnız http(s) adresleri okunur");
      try { await assertPublic(next); } catch (e) { if (e.code === "BLOCKED_URL") throw e; throw E("NET", /ENOTFOUND|EAI_AGAIN/.test(String(e.code || e.message)) ? "adres bulunamadı (DNS)" : shortErr(e)); }
      const d = deadline(o.timeout || 15000, o.signal);
      try {
        let res;
        try {
          res = await doFetch(next, { method, body, redirect: "manual", signal: d.signal, headers: { "User-Agent": UA, Accept: o.accept || "*/*", ...(o.headers || {}) } });
        } catch (e) {
          if (o.signal?.aborted) throw e;
          throw d.timedOut() ? E("TIMEOUT", "zaman aşımı") : E("NET", "bağlantı kurulamadı");
        }
        if ([301, 302, 303, 307, 308].includes(res.status)) {
          res.body?.cancel?.().catch(() => {});
          const loc = res.headers.get("location"); if (!loc) throw E("UPSTREAM", "yönlendirme adresi yok");
          next = new URL(loc, next).toString(); if (res.status === 303) { method = "GET"; body = undefined; }
          continue;
        }
        if (!res.ok) { res.body?.cancel?.().catch(() => {}); throw httpErr(res); }
        try { return await readCapped(res, o.max || MAX_BYTES); }
        catch (e) { if (o.signal?.aborted) throw e; if (e instanceof ReachError) throw e; throw d.timedOut() ? E("TIMEOUT", "zaman aşımı") : E("NET", "yanıt yarıda kesildi"); }
      } finally { d.done(); }
    }
    throw E("UPSTREAM", "çok fazla yönlendirme");
  }
  const getJson = async (url, o) => { const t = await getText(url, { accept: "application/json", ...o }); try { return JSON.parse(t); } catch { throw E("UPSTREAM", "hizmet anlaşılmayan bir yanıt verdi"); } };

  /** Sıralı yollar: ilk sağlam sonuç döner; zayıf sonuç (ör. çok kısa metin, yalnız başlık) saklanır, daha iyisi aranır. */
  async function chain(steps, o) {
    const attempts = []; let weak = null, lastErr = null;
    for (const s of steps) {
      if (s.third && !o.thirdParty) { attempts.push({ via: s.via, result: "OFF", error: "üçüncü taraf yedekler kapalı" }); continue; }
      if (o.signal?.aborted) throw o.signal.reason || E("TIMEOUT");
      const t0 = now();
      try {
        const r = await s.run();
        const ms = now() - t0;
        if (r?.weak) { attempts.push({ via: s.via, result: "WEAK", ms }); if (!weak) weak = { ...r, via: s.via }; continue; }
        attempts.push({ via: s.via, result: "OK", ms });
        return { ok: true, ...r, via: s.via, attempts };
      } catch (e) {
        if (o.signal?.aborted) throw e;
        lastErr = e; attempts.push({ via: s.via, result: e.code || "ERROR", ms: now() - t0, error: shortErr(e) });
      }
    }
    if (weak) return { ok: true, ...weak, attempts };
    return { ok: false, attempts, error: lastErr };
  }

  /* ----- okuyucular ----- */
  const webRead = (url, o) => [
    { via: "class", run: async () => {
      const p = await fetchPage(url, { timeoutMs: o.timeout || 15000, maxBytes: 2 * 1024 * 1024 });
      const item = { title: p.title || "", url, text: String(p.text || "") };
      if (isAntiBot(`${item.title}\n${item.text}`)) throw E("BLOCKED", "site bir doğrulama (robot denetimi) sayfası gösterdi");
      if (!readable(item)) throw E("EMPTY", "okunabilir metin yok (giriş sayfası ya da boş sayfa)");
      return { item, weak: item.text.length < 400 };
    } },
    { via: "jina", third: true, run: async () => {
      const body = await getText(JINA + url, { accept: "text/plain", timeout: o.timeout || 20000, signal: o.signal });
      if (isAntiBot(body)) throw E("BLOCKED", "Jina Reader doğrulama sayfasına takıldı");
      const item = parseJina(url, body); if (!readable(item)) throw E("EMPTY");
      return { item };
    } },
    { via: "exa", third: true, run: async () => {
      const text = await exaCall("web_fetch_exa", { urls: [url], maxCharacters: 20000 }, o);
      const items = parseExa(text); const item = items[0] ? { ...items[0], url: items[0].url || url } : { title: "", url, text: text.trim() };
      if (!readable(item)) throw E("EMPTY"); return { item };
    } },
  ];
  async function exaCall(tool, args, o) {
    const raw = await getText(EXA, { method: "POST", accept: "application/json, text/event-stream", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: args } }), timeout: o.timeout || 20000, signal: o.signal });
    const payloads = raw.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim());
    let msg; try { msg = JSON.parse(payloads.at(-1) || raw); } catch { throw E("UPSTREAM", "Exa anlaşılmayan bir yanıt verdi"); }
    if (msg.error) { const m = String(msg.error.message || msg.error); throw E(/limit|quota|429/i.test(m) || msg.error.code === 429 ? "RATE_LIMITED" : "UPSTREAM", "Exa: " + cut(m, 140)); }
    const res = msg.result || {}; const text = (res.content || []).filter((c) => c.type === "text").map((c) => c.text || "").join("\n");
    if (res.isError) throw E("UPSTREAM", "Exa: " + cut(text, 140));
    return text;
  }

  const ghHeaders = () => (ghToken ? { Authorization: `Bearer ${ghToken}`, "X-GitHub-Api-Version": "2022-11-28" } : { "X-GitHub-Api-Version": "2022-11-28" });
  const gh = (p, o, accept = "application/vnd.github+json") => getText("https://api.github.com" + p, { ...o, accept, headers: ghHeaders(), max: 2 * 1024 * 1024 });
  const GH_RESERVED = new Set("about account apps blog collections contact customer-stories enterprise events explore features login logout marketplace new notifications orgs organizations pricing pulls issues readme search security settings site sponsors team topics trending users codespaces copilot solutions resources".split(" "));
  const GH_RX = /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/(?:(issues|pull)\/(\d+)|(blob|tree)\/([^/?#]+)(?:\/([^?#]*))?))?\/?(?:[?#].*)?$/i;
  const ghStats = (r) => [r.stargazers_count != null ? `★ ${r.stargazers_count}` : "", r.language || "", r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? r.license.spdx_id : "", r.pushed_at ? `son güncelleme ${String(r.pushed_at).slice(0, 10)}` : "", r.archived ? "arşivlenmiş" : ""].filter(Boolean).join(" · ");
  const siteRead = {
    github: (url, o) => [{ via: "github-api", run: async () => {
      const m = GH_RX.exec(url); if (!m || GH_RESERVED.has(m[1].toLowerCase())) throw E("NA", "depo, konu ya da dosya adresi değil");
      const [, owner, repo, kind, num, bt, ref, file] = m;
      if (bt === "blob" && file) {
        const raw = await getText(`https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${file.split("/").map(encodeURIComponent).join("/")}`, { ...o, accept: "text/plain", max: 2 * 1024 * 1024 });
        return { item: { title: `${owner}/${repo}: ${file}`, url, text: raw }, via: "github-raw" };
      }
      if (kind) {
        const issue = JSON.parse(await gh(`/repos/${owner}/${repo}/issues/${num}`, o));
        let comments = []; try { comments = JSON.parse(await gh(`/repos/${owner}/${repo}/issues/${num}/comments?per_page=50`, o)); } catch (e) { if (e.code !== "NOT_FOUND") throw e; }
        const parts = [`${issue.pull_request ? "Çekme isteği (PR)" : "Konu (issue)"} #${num} · ${issue.state === "open" ? "açık" : "kapalı"} · @${issue.user?.login || "?"} · ${String(issue.created_at || "").slice(0, 10)}`, "", issue.body || "(açıklama yok)"];
        for (const c of comments) parts.push("", `@${c.user?.login || "?"}: ${c.body || ""}`);
        return { item: { title: `${owner}/${repo}#${num}: ${issue.title || ""}`, url: issue.html_url || url, author: issue.user?.login || "", published: issue.created_at || "", text: parts.join("\n").trim() } };
      }
      const info = JSON.parse(await gh(`/repos/${owner}/${repo}`, o));
      let readme = ""; try { readme = (await gh(`/repos/${owner}/${repo}/readme`, o, "application/vnd.github.raw")).slice(0, README_MAX); } catch (e) { if (e.code !== "NOT_FOUND") throw e; }
      const text = [`${info.full_name}${info.description ? ` — ${info.description}` : ""}`, ghStats(info), (info.topics || []).length ? `Konular: ${info.topics.join(", ")}` : "", "", readme || "(README yok)"].filter((x, i) => x || i > 2).join("\n").trim();
      return { item: { title: info.full_name || `${owner}/${repo}`, url: info.html_url || url, author: info.owner?.login || "", published: info.created_at || "", text } };
    } }],
    wikipedia: (url, o) => {
      const m = /^https?:\/\/([a-z-]{2,12})(?:\.m)?\.wikipedia\.org\/wiki\/([^?#]+)/i.exec(url);
      const lang = m?.[1]?.toLowerCase(); let title = ""; try { title = m ? decodeURIComponent(m[2]).replace(/_/g, " ") : ""; } catch { title = m?.[2] || ""; }
      const na = () => { if (!m) throw E("NA", "Vikipedi madde adresi değil"); };
      return [
        { via: "wiki-api", run: async () => {
          na();
          const p = new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "extracts|info", explaintext: "1", redirects: "1", inprop: "url", titles: title });
          const j = await getJson(`https://${lang}.wikipedia.org/w/api.php?${p}`, o); const pg = j?.query?.pages?.[0];
          if (!pg || pg.missing) throw E("NOT_FOUND", "madde bulunamadı");
          const item = { title: pg.title, url: pg.fullurl || url, text: String(pg.extract || "").trim() }; if (!readable(item)) throw E("EMPTY"); return { item };
        } },
        { via: "wiki-rest", run: async () => {
          na();
          const j = await getJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, o);
          const item = { title: j.title || title, url: j.content_urls?.desktop?.page || url, text: String(j.extract || "").trim() }; if (!readable(item)) throw E("EMPTY");
          return { item, weak: true };
        } },
      ];
    },
    arxiv: (url, o) => [{ via: "arxiv-api", run: async () => {
      const id = (ARXIV_ID_RX.exec(url) || [])[1]; if (!id) throw E("NA", "arXiv makale adresi değil");
      const xml = await getText(`https://export.arxiv.org/api/query?${new URLSearchParams({ id_list: id })}`, { ...o, accept: "application/atom+xml" });
      const e = parseArxiv(xml)[0]; if (!e) throw E("NOT_FOUND", "makale bulunamadı");
      return { item: { title: e.title, url: e.url, author: e.author, published: e.published, text: e.text }, note: "Yalnız künye ve özet okundu; tam metin PDF'tedir." };
    } }],
    hackernews: (url, o) => [{ via: "hn-api", run: async () => {
      const id = /[?&]id=(\d+)/.exec(url)?.[1]; if (!id) throw E("NA", "Hacker News yazı adresi değil");
      const j = await getJson(`https://hn.algolia.com/api/v1/items/${id}`, o);
      const lines = [`${j.points ?? "?"} puan · @${j.author || "?"} · ${String(j.created_at || "").slice(0, 10)}${j.url ? `\nBağlantı: ${j.url}` : ""}`, "", strip(j.text || "")];
      let n = 0; const walk = (kids, d) => { for (const c of kids || []) { if (n >= 80) return; if (c.text) { lines.push("", `${"  ".repeat(d)}@${c.author || "?"}: ${strip(c.text)}`); n++; } if (d < 3) walk(c.children, d + 1); } };
      walk(j.children, 0);
      return { item: { title: j.title || `Hacker News #${id}`, url, author: j.author || "", published: j.created_at || "", text: lines.join("\n").trim() } };
    } }],
    reddit: (url, o) => [{ via: "reddit-json", run: async () => {
      const id = /reddit\.com\/(?:r\/[^/]+\/)?comments\/([a-z0-9]+)/i.exec(url)?.[1] || /redd\.it\/([a-z0-9]+)/i.exec(url)?.[1];
      if (!id) throw E("NA", "Reddit gönderi adresi değil");
      const j = await getJson(`https://www.reddit.com/comments/${id}.json?raw_json=1&limit=60&depth=3`, o);
      const post = j?.[0]?.data?.children?.[0]?.data; if (!post) throw E("NOT_FOUND", "gönderi bulunamadı");
      const lines = [`r/${post.subreddit} · ${post.score ?? "?"} puan · u/${post.author || "?"}${post.url && !/reddit\.com/.test(post.url) ? `\nBağlantı: ${post.url}` : ""}`, "", post.selftext || ""];
      let n = 0; const walk = (kids, d) => { for (const c of kids || []) { if (n >= 80 || c.kind !== "t1") continue; lines.push("", `${"  ".repeat(d)}u/${c.data.author || "?"}: ${c.data.body || ""}`); n++; if (d < 2) walk(c.data.replies?.data?.children, d + 1); } };
      walk(j?.[1]?.data?.children, 0);
      return { item: { title: post.title || "Reddit gönderisi", url: `https://www.reddit.com${post.permalink || ""}`, author: post.author || "", published: post.created_utc ? new Date(post.created_utc * 1000).toISOString() : "", text: lines.join("\n").trim() } };
    } }],
    youtube: (url, o) => {
      const id = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/.exec(url)?.[1];
      const watch = id ? `https://www.youtube.com/watch?v=${id}` : url;
      const na = () => { if (!id) throw E("NA", "video adresi değil"); };
      return [
        { via: "yt-dlp", run: async () => {
          na(); if (!(await yt.has())) throw E("NEED_TOOL", "yt-dlp kurulu değil (pip install yt-dlp)");
          const r = await yt.transcript(watch, { timeout: 60000 });
          const text = String(r?.text || "").includes("-->") ? vttText(r.text) : String(r?.text || "");
          if (!text.trim()) throw E("EMPTY", "altyazı bulunamadı");
          return { item: { title: r.title || "YouTube videosu", url: watch, text: text.trim() }, note: `Videonun altyazısı okundu${r.lang ? ` (${r.lang})` : ""}.` };
        } },
        { via: "oembed", run: async () => {
          na();
          const j = await getJson(`https://www.youtube.com/oembed?${new URLSearchParams({ url: watch, format: "json" })}`, o);
          return { item: { title: j.title || "YouTube videosu", url: watch, author: j.author_name || "", text: `${j.title || ""}\nKanal: ${j.author_name || "?"}\n\n(Videonun konuşmaları okunamadı: bilgisayara yt-dlp kurulursa altyazısı da kaynağa girer.)` }, weak: true, note: "Yalnız başlık okundu; altyazı için yt-dlp gerekir." };
        } },
      ];
    },
  };

  async function read(rawUrl, ro = {}) {
    const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
    if (!/^https?:\/\/[^\s]+$/i.test(url)) throw E("BAD_INPUT", "Geçerli bir http(s) adresi girin.");
    await assertPublic(url);
    const o = { thirdParty: ro.thirdParty === undefined ? thirdDefault : !!ro.thirdParty, signal: ro.signal, timeout: ro.timeout || 15000 };
    const key = `read:${normUrl(url)}:${o.thirdParty}`;
    const hit = cacheDir && readCache(cacheDir, key, ttl); if (hit) return { ...hit, cached: true };
    const ch = channelOf(url);
    const steps = [...(siteRead[ch] ? siteRead[ch](url, o) : []), ...webRead(url, o)];
    const r = await chain(steps, o);
    if (!r.ok) {
      const why = r.attempts.map((a) => `${VIA[a.via] || a.via}: ${a.error || CODE_TR[a.result] || a.result}`).join(" · ");
      throw Object.assign(E(r.error?.code === "BLOCKED_URL" ? "BLOCKED_URL" : "UNREADABLE", `Sayfa okunamadı. Denenen yollar — ${why}`), { attempts: r.attempts });
    }
    const via = r.via;
    const out = { ok: true, url: r.item.url || url, asked: url, channel: ch, label: LABEL[ch], via, viaLabel: VIA[via] || via, third: THIRD.has(via),
      title: r.item.title || url, text: String(r.item.text || "").slice(0, TEXT_MAX), author: r.item.author || "", published: r.item.published || "",
      note: r.note || "", weak: !!r.weak, attempts: r.attempts };
    if (cacheDir) writeCache(cacheDir, key, out);
    return out;
  }

  /* ----- aramalar ----- */
  const siteSearch = (host, q, n) => ({ via: "ddg-site", run: async () => {
    const rows = (await ddgSearch(`site:${host} ${q}`, { limit: n + 2 })).filter((r) => hostIs(hostOf(r.url), host)).slice(0, n)
      .map((r) => ({ title: r.title, url: r.url, snippet: r.snippet || "" }));
    if (!rows.length) throw E("EMPTY", "sonuç yok"); return { rows };
  } });
  const nonEmpty = (rows) => { if (!rows.length) throw E("EMPTY", "sonuç yok"); return { rows }; };
  const SEARCH = {
    web: (q, n, o) => [
      { via: "ddg", run: async () => nonEmpty((await ddgSearch(q, { limit: n })).map((r) => ({ title: r.title, url: r.url, snippet: r.snippet || "" }))) },
      { via: "exa", third: true, run: async () => nonEmpty(parseExa(await exaCall("web_search_exa", { query: q, numResults: n }, o)).filter((x) => x.url).slice(0, n)
        .map((x) => ({ title: x.title || x.url, url: x.url, snippet: cut(x.text, 240), content: cut(x.text, CONTENT_MAX), published: x.published, author: x.author, read: "exa" }))) },
    ],
    wikipedia: (q, n, o) => [{ via: "wiki-api", run: async () => {
      const langs = /[çğıöşüÇĞİÖŞÜ]/.test(q) ? [["tr", n], ["en", Math.max(1, n - 2)]] : [["tr", Math.max(1, n - 1)], ["en", n]];
      const one = async ([lang, lim]) => {
        const p = new URLSearchParams({ action: "query", format: "json", formatversion: "2", generator: "search", gsrsearch: q, gsrlimit: String(lim), prop: "extracts|info", exintro: "1", explaintext: "1", exlimit: "max", inprop: "url", redirects: "1" });
        const j = await getJson(`https://${lang}.wikipedia.org/w/api.php?${p}`, o);
        return (j?.query?.pages || []).sort((a, b) => (a.index ?? 99) - (b.index ?? 99)).map((pg) => ({ title: pg.title, url: pg.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(pg.title.replace(/ /g, "_"))}`, snippet: cut(strip(pg.extract), 240), content: cut(strip(pg.extract), CONTENT_MAX), lang, partial: true }))
          .filter((x) => x.content.length > 40);
      };
      const got = await Promise.allSettled(langs.map(one));
      if (got.every((g) => g.status === "rejected")) throw got[0].reason;
      return nonEmpty(got.flatMap((g) => (g.status === "fulfilled" ? g.value : [])));
    } }, siteSearch("wikipedia.org", q, n)],
    github: (q, n, o) => [{ via: "github-api", run: async () => {
      const j = JSON.parse(await gh(`/search/repositories?${new URLSearchParams({ q, per_page: String(n) })}`, o));
      return nonEmpty((j.items || []).slice(0, n).map((r) => { const d = [r.description || "", ghStats(r), (r.topics || []).length ? `Konular: ${r.topics.join(", ")}` : ""].filter(Boolean).join("\n");
        return { title: r.full_name, url: r.html_url, snippet: cut(`${r.description || ""} ${ghStats(r) ? `(${ghStats(r)})` : ""}`.trim(), 240), content: d, author: r.owner?.login || "", published: r.pushed_at || "", partial: true }; }));
    } }, siteSearch("github.com", q, n)],
    arxiv: (q, n, o) => [{ via: "arxiv-api", run: async () => {
      const terms = q.split(/\s+/).filter((w) => w.length > 1).slice(0, 8).map((w) => `all:${w.replace(/[():"]/g, "")}`).join(" AND ");
      const xml = await getText(`https://export.arxiv.org/api/query?${new URLSearchParams({ search_query: terms || `all:${q}`, start: "0", max_results: String(n), sortBy: "relevance" })}`, { ...o, accept: "application/atom+xml" });
      return nonEmpty(parseArxiv(xml).map((e) => ({ title: e.title, url: e.url, snippet: cut(e.summary, 240), content: cut(e.text, CONTENT_MAX), author: e.author, published: e.published })));
    } }],
    hackernews: (q, n, o) => [{ via: "hn-api", run: async () => {
      const j = await getJson(`https://hn.algolia.com/api/v1/search?${new URLSearchParams({ query: q, tags: "story", hitsPerPage: String(n) })}`, o);
      return nonEmpty((j.hits || []).filter((h) => h.objectID && h.title).map((h) => ({ title: h.title, url: `https://news.ycombinator.com/item?id=${h.objectID}`,
        snippet: `${h.points ?? 0} puan · ${h.num_comments ?? 0} yorum${h.url ? ` · ${h.url}` : ""}`, content: [h.title, h.url ? `Bağlantı: ${h.url}` : "", strip(h.story_text || "")].filter(Boolean).join("\n"), author: h.author || "", published: h.created_at || "", partial: true })));
    } }, siteSearch("news.ycombinator.com", q, n)],
    reddit: (q, n, o) => [{ via: "reddit-json", run: async () => {
      const j = await getJson(`https://www.reddit.com/search.json?${new URLSearchParams({ q, limit: String(n), raw_json: "1", sort: "relevance", type: "link" })}`, o);
      return nonEmpty((j?.data?.children || []).filter((c) => c.kind === "t3").map(({ data: d }) => ({ title: d.title, url: `https://www.reddit.com${d.permalink}`,
        snippet: cut(`r/${d.subreddit} · ${d.score ?? 0} puan · ${d.num_comments ?? 0} yorum${d.selftext ? ` · ${d.selftext}` : ""}`, 240), content: [d.title, d.selftext || ""].filter(Boolean).join("\n\n"), author: d.author || "", published: d.created_utc ? new Date(d.created_utc * 1000).toISOString() : "", partial: true })));
    } }, siteSearch("reddit.com", q, n)],
    youtube: (q, n) => [{ via: "yt-dlp", run: async () => {
      if (!(await yt.has())) throw E("NEED_TOOL", "yt-dlp kurulu değil (pip install yt-dlp)");
      return nonEmpty((await yt.search(q, n)).map((v) => ({ title: v.title, url: v.url, snippet: [v.duration ? `süre ${v.duration}` : "", v.views ? `${v.views} izlenme` : ""].filter(Boolean).join(" · "), content: "", partial: true })));
    } }, siteSearch("youtube.com", q, n)],
  };

  async function search(rawQuery, so = {}) {
    if (typeof rawQuery !== "string") throw E("BAD_INPUT", "Aranacak konu yazı olmalı.");
    const plan = planQuery(rawQuery, Array.isArray(so.channels) ? so.channels.filter((c) => typeof c === "string") : undefined);
    if (!plan.query) throw E("BAD_INPUT", "Aranacak konu boş.");
    if (!plan.channels.length) throw E("BAD_INPUT", "Bilinmeyen kanal.");
    const limit = Math.max(1, Math.min(20, Number(so.limit) || 10));
    const fetchLimit = Math.max(0, Math.min(6, so.fetchLimit === undefined ? 4 : Number(so.fetchLimit) || 0));
    const thirdParty = so.thirdParty === undefined ? thirdDefault : !!so.thirdParty;
    const key = `search:${JSON.stringify([plan.query, plan.channels, limit, fetchLimit, thirdParty])}`;
    const hit = cacheDir && readCache(cacheDir, key, ttl); if (hit) return { ...hit, cached: true };
    const perOf = (c) => (plan.channels.length === 1 ? limit : c === "web" ? Math.min(8, limit) : c === "wikipedia" ? 3 : 4);
    const t0 = now();
    const results = await Promise.all(plan.channels.map(async (c) => {
      const d = deadline(so.channelTimeout || 15000, so.signal);
      const o = { thirdParty, signal: d.signal, timeout: 12000 };
      const s0 = now();
      try {
        const r = await chain(SEARCH[c](plan.query, perOf(c), o), o);
        const rows = r.ok ? r.rows.map((x) => ({ ...x, channel: c, label: LABEL[c], via: x.read && x.content ? x.read : r.via, found: r.via })) : [];
        return { name: c, label: LABEL[c], ok: r.ok, via: r.ok ? r.via : "", viaLabel: r.ok ? VIA[r.via] || r.via : "", count: rows.length, ms: now() - s0,
          error: r.ok ? "" : shortErr(r.error || "sonuç yok"), attempts: r.attempts, rows };
      } catch (e) {
        if (so.signal?.aborted) throw e;
        return { name: c, label: LABEL[c], ok: false, via: "", viaLabel: "", count: 0, ms: now() - s0, error: d.timedOut() ? "zaman aşımı" : shortErr(e), attempts: [], rows: [] };
      } finally { d.done(); }
    }));
    const merged = mergeRows(results.map((r) => r.rows), limit);
    /* içeriği gelmeyen web sonuçları sıralı okuyucuyla okunur (Class okuyucu → Jina → Exa) */
    const toRead = merged.filter((r) => !r.content).slice(0, fetchLimit);
    await Promise.all(toRead.map(async (r) => {
      const d = deadline(so.readTimeout || 15000, so.signal);
      const o = { thirdParty, signal: d.signal, timeout: 12000 };
      try {
        await assertPublic(r.url);
        const got = await chain([...(siteRead[r.channel] && r.channel !== "youtube" ? siteRead[r.channel](r.url, o) : []), ...webRead(r.url, o)], o);
        if (got.ok) { r.content = cut(got.item.text, CONTENT_MAX); r.via = got.via; if (got.item.title && /^https?:/.test(r.title || "")) r.title = got.item.title; }
        r.readAttempts = got.attempts;
      } catch (e) { if (so.signal?.aborted) throw e; r.readAttempts = [{ via: "class", result: d.timedOut() ? "TIMEOUT" : e.code || "ERROR", error: d.timedOut() ? "zaman aşımı" : shortErr(e) }]; }
      finally { d.done(); }
    }));
    const sources = merged.map((r, i) => ({
      index: i + 1, title: r.title || r.url, url: r.url, snippet: r.snippet || "", content: r.content || "", fetched: !!r.content,
      channel: r.channel, label: r.label, found: r.found, foundLabel: VIA[r.found] || r.found, via: r.content ? r.via : "", viaLabel: r.content ? VIA[r.via] || r.via : "",
      third: !!(r.content && THIRD.has(r.via)) || THIRD.has(r.found), partial: !!r.partial, author: r.author || "", published: r.published || "", provider: r.found,
      ...(r.readAttempts ? { readAttempts: r.readAttempts } : {}),
    }));
    const out = { ok: true, query: plan.query, asked: String(rawQuery || "").trim(), channels: results.map(({ rows, ...c }) => c), explicit: plan.explicit, thirdParty, sources, results: sources, ms: now() - t0, cached: false };
    if (cacheDir && sources.length) writeCache(cacheDir, key, out);
    return out;
  }

  async function channels() {
    const ytOk = await yt.has().catch(() => false);
    const third = thirdDefault;
    const rows = [
      { name: "web", search: ["ddg", "exa"], read: ["class", "jina", "exa"], ready: true, note: third ? "" : "Jina ve Exa yedekleri kapalı." },
      { name: "wikipedia", search: ["wiki-api", "ddg-site"], read: ["wiki-api", "wiki-rest", "class"], ready: true, note: "Türkçe ve İngilizce aranır." },
      { name: "github", search: ["github-api", "ddg-site"], read: ["github-api", "class"], ready: true, note: ghToken ? "Anahtarla (saatte 5000 istek)." : "Anahtarsız: saatte 60 okuma, dakikada 10 arama." },
      { name: "arxiv", search: ["arxiv-api"], read: ["arxiv-api", "class"], ready: true, note: "Künye ve özet; tam metin PDF'te." },
      { name: "hackernews", search: ["hn-api", "ddg-site"], read: ["hn-api", "class"], ready: true, note: "" },
      { name: "reddit", search: ["reddit-json", "ddg-site"], read: ["reddit-json", "class", "jina"], ready: true, note: "Reddit anahtarsız istekleri sık sık engeller; o zaman yedek yola geçilir." },
      { name: "youtube", search: ["yt-dlp", "ddg-site"], read: ["yt-dlp", "oembed"], ready: ytOk, note: ytOk ? "Altyazılar okunur." : "yt-dlp kurulu değil: yalnız başlık okunur. Kurmak için: pip install yt-dlp" },
    ].map((c) => ({ ...c, label: LABEL[c.name], searchLabels: c.search.map((v) => VIA[v] || v), readLabels: c.read.map((v) => VIA[v] || v) }));
    return { ok: true, thirdParty: third, ytDlp: ytOk, channels: rows };
  }

  /** serve.cjs için: /api/reach/* isteğini karşılar; karşıladıysa true döner. */
  async function handle(req, res, { readJsonBody, json }) {
    const route = String(req.url || "").split("?")[0];
    if (!route.startsWith("/api/reach/")) return false;
    const ac = new AbortController(); res.on("close", () => { if (!res.writableEnded) ac.abort(); });
    const fail = (err) => json(res, err.code === "BAD_INPUT" || err.code === "BLOCKED_URL" ? 400 : 502, { ok: false, code: err.code || "", error: String(err.message || err), attempts: err.attempts || [] });
    try {
      if (route === "/api/reach/channels" && req.method === "GET") { json(res, 200, await channels()); return true; }
      if (route === "/api/reach/search" && req.method === "POST") {
        const body = await readJsonBody(req, res); if (!body) return true;
        json(res, 200, await search(body.query, { channels: body.channels, limit: body.limit || body.resultLimit, fetchLimit: body.fetchLimit, thirdParty: body.thirdParty, signal: ac.signal })); return true;
      }
      if (route === "/api/reach/read" && req.method === "POST") {
        const body = await readJsonBody(req, res); if (!body) return true;
        json(res, 200, await read(body.url, { thirdParty: body.thirdParty, signal: ac.signal })); return true;
      }
      json(res, 404, { ok: false, error: "Bilinmeyen kaynak kanalı isteği." }); return true;
    } catch (err) {
      if (ac.signal.aborted) return true;
      fail(err); return true;
    }
  }

  return { search, read, channels, handle, planQuery, getText };
}

module.exports = { createReach, planQuery, channelOf, normUrl, mergeRows, readable, isAntiBot, parseExa, parseJina, parseArxiv, LABEL, VIA, ReachError };
