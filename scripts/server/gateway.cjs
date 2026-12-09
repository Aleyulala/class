// gateway.cjs - GodMode (çok sağlayıcılı sohbet), Deepgram seslendirme ve M3U kanal denetimi.
//
// Eskiden server/godmode_gateway.py ayrı bir Python süreci olarak çalışıyor, serve.cjs onu başlatıp bu üç yol
// önekini ona aktarıyordu. Artık aynı işi Node sunucusunun içinde yapıyoruz: Python gerekmez, ikinci süreç ve
// port yoktur, sunucu açıldığı an uçlar hazırdır.
//
// Uçlar (hepsi aynı kökenden, ön yüz: docs/godmode.js, docs/m3u-ui.js):
//   GET  /api/godmode/providers  sağlayıcı listesi (anahtarın kendisi asla dönmez, yalnız "tanımlı mı")
//   POST /api/godmode/chat       seçili sağlayıcıya OpenAI uyumlu sohbet isteği
//   POST /api/deepgram/tts       Deepgram ile seslendirme (anahtar yoksa tarayıcı sesine düşülmesini söyler)
//   POST /api/m3u/fetch          M3U listesini indirir (özel/yerel ağ adresleri engelli)
//   POST /api/m3u/check          kanalları paralel dener (HEAD, olmazsa ilk 1 KB GET)
//
// Sahte (mock) yanıt üretilmez: anahtar yoksa ya da sağlayıcı ulaşılamazsa anlaşılır Türkçe bir hata döner.
// API anahtarları yalnız sunucu ortamından okunur; hata metinlerinde ve günlüklerde maskelenir.
"use strict";

const http = require("http");
const https = require("https");
const dns = require("dns");
const net = require("net");

const MAX_JSON_BYTES = 128 * 1024;
const MAX_CONTEXT_BYTES = 32 * 1024;
const MAX_M3U_BYTES = 2 * 1024 * 1024;
const MAX_M3U_BATCH = 250;
const MAX_REDIRECTS = 3;
const UA = "Class-M3U/1.0";

const WORKFLOW_INSTRUCTIONS = {
  chat: "Kullanıcıya Türkçe, net, yapılandırılmış ve doğrudan uygulanabilir yanıt ver.",
  code_gen: "Kullanıcının gereksinimine uygun, temiz, çalışır ve kenar durumları düşünülmüş kod üret. Kısa açıklama ve kullanım örneği ekle.",
  code_explain: "Verilen kodu veya bağlam dosyalarını adım adım açıkla: sorumluluklar, veri akışı, olası riskler ve iyileştirme noktalarını özetle.",
  bug_fix: "Hatanın kök nedenini belirle, güvenli düzeltmeyi kod parçasıyla göster ve regresyon olmaması için doğrulama adımlarını yaz.",
  unit_test: "Verilen kod veya senaryo için bağımlılıkları izole eden kapsamlı birim testleri yaz; normal akış ve hata durumlarını kapsa.",
};

const KEY_ENVS = ["GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY", "DEEPGRAM_API_KEY"];
const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{12,}/g,
  /sk-[0-9A-Za-z\-_]{12,}/g,
  /gsk_[0-9A-Za-z\-_]{12,}/g,
  /hf_[0-9A-Za-z\-_]{12,}/g,
  /(Bearer|Token)\s+[0-9A-Za-z\-_.]{8,}/gi,
];

/* ---------- küçük yardımcılar ---------- */

function envStr(env, key) { return String(env[key] ?? "").trim(); }

function envInt(env, key, def, min, max) {
  const n = parseInt(envStr(env, key), 10);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : def));
}

function scrubSecrets(text, extra = []) {
  let out = String(text ?? "");
  for (const re of SECRET_PATTERNS) out = out.replace(re, "[GİZLİ_ANAHTAR]");
  for (const s of extra) if (s && s.length >= 6) out = out.split(s).join("[GİZLİ_ANAHTAR]");
  return out;
}

/* ---------- SSRF koruması: özel / yerel / ayrılmış adresler ---------- */

function isBlockedIpv4(ip) {
  const p = String(ip).split(".").map(Number);
  if (p.length !== 4 || p.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) return true;
  const [a, b, c] = p;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||          // taşıyıcı NAT
    (a === 169 && b === 254) ||                    // bağlantı-yerel
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19)) ||       // kıyaslama ağı
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113);
}

function isBlockedIp(ip) {
  const v = String(ip || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  const fam = net.isIP(v);
  if (fam === 4) return isBlockedIpv4(v);
  if (fam !== 6) return true;
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isBlockedIpv4(mapped[1]);
  return v === "::" || v === "::1" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith("ff") ||
    v.startsWith("2001:db8:") || v.startsWith("64:ff9b:") || v.startsWith("::ffff:");
}

/** Yalnız biçim ve şema: http(s) mi, makul uzunlukta mı. */
function checkHttpUrl(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 2048) return "Geçersiz veya çok uzun adres.";
  let u;
  try { u = new URL(s); } catch { return "Geçersiz adres."; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "Yalnızca http:// ve https:// adresleri desteklenir.";
  return "";
}

/** Adresin biçimini denetler (DNS'e gitmeden). Sorun yoksa "" döner, varsa Türkçe neden. */
function checkPublicUrl(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 2048) return "Geçersiz veya çok uzun adres.";
  let u;
  try { u = new URL(s); } catch { return "Geçersiz adres."; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "Yalnızca http:// ve https:// adresleri desteklenir.";
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return "Alan adı eksik.";
  if (host === "localhost" || host.endsWith(".localhost") || host === "localhost.localdomain" || host.endsWith(".local") || host.endsWith(".internal")) {
    return "Yerel ağ adresleri güvenlik nedeniyle engellendi.";
  }
  if (net.isIP(host) && isBlockedIp(host)) return "Özel/yerel IP adresleri güvenlik nedeniyle engellendi.";
  return "";
}

function blockedError(message) { const e = new Error(message); e.code = "EBLOCKED"; return e; }

/** Bağlantı anında çözülen adresleri de denetler: DNS sonradan yerel IP'ye dönse bile bağlanılmaz. */
function guardedLookup(hostname, options, cb) {
  dns.lookup(hostname, { ...(options || {}), all: true }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs?.length || addrs.some((a) => isBlockedIp(a.address))) {
      return cb(blockedError("Adres özel/yerel bir IP'ye çözümlendiği için engellendi."));
    }
    if (options && options.all) return cb(null, addrs);
    return cb(null, addrs[0].address, addrs[0].family);
  });
}

/** Ağ hatalarını kullanıcının anlayacağı kısa Türkçe metne çevirir. */
function netReason(err) {
  const code = String(err?.code || err?.cause?.code || "");
  if (code === "EBLOCKED") return err.message;
  if (code === "ETIMEDOUT" || err?.name === "TimeoutError") return "Zaman aşımı";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "Alan adı çözümlenemedi";
  if (code === "ECONNREFUSED") return "Bağlantı reddedildi";
  if (code === "ECONNRESET" || code === "EPIPE" || code === "UND_ERR_SOCKET") return "Bağlantı koptu";
  if (code === "EHOSTUNREACH" || code === "ENETUNREACH") return "Sunucuya ulaşılamıyor";
  if (/CERT|SSL|TLS|SELF_SIGNED/i.test(code)) return "Güvenli bağlantı (TLS) kurulamadı";
  if (code === "ETOOLARGE") return err.message;
  return "Bağlantı hatası";
}

/**
 * Tek bir HTTP(S) isteği; yönlendirmeleri (en çok 3) her adımda yeniden denetleyerek izler.
 * readBytes > 0 ise gövdenin en çok o kadarını okur, maxBytes aşılırsa ETOOLARGE ile durur.
 */
function httpProbe(rawUrl, { method = "GET", headers = {}, timeoutMs = 5000, readBytes = 0, maxBytes = 0, signal, guard = true } = {}, hop = 0) {
  return new Promise((resolve, reject) => {
    const bad = guard ? checkPublicUrl(rawUrl) : checkHttpUrl(rawUrl);
    if (bad) return reject(blockedError(bad));
    const u = new URL(rawUrl);
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request(u, { method, headers: { "User-Agent": UA, Accept: "*/*", ...headers }, ...(guard ? { lookup: guardedLookup } : {}), signal });
    req.setTimeout(timeoutMs, () => { const e = new Error("Zaman aşımı"); e.code = "ETIMEDOUT"; req.destroy(e); });
    req.on("error", reject);
    req.on("response", (res) => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location && hop < MAX_REDIRECTS) {
        res.resume();
        let next;
        try { next = new URL(res.headers.location, u).toString(); } catch { return reject(blockedError("Geçersiz yönlendirme adresi.")); }
        return httpProbe(next, { method, headers, timeoutMs, readBytes, maxBytes, signal, guard }, hop + 1).then(resolve, reject);
      }
      const out = { status, contentType: String(res.headers["content-type"] || ""), url: u.toString() };
      const limit = maxBytes || readBytes;
      if (!limit || method === "HEAD") { res.resume(); return resolve({ ...out, body: Buffer.alloc(0) }); }
      const chunks = []; let size = 0; let done = false;
      const finish = () => { if (done) return; done = true; resolve({ ...out, body: Buffer.concat(chunks).subarray(0, limit) }); };
      res.on("data", (chunk) => {
        if (done) return;
        chunks.push(chunk); size += chunk.length;
        if (maxBytes && size > maxBytes) {
          done = true; req.destroy();
          const e = new Error("M3U dosyası 2 MB sınırını aşıyor."); e.code = "ETOOLARGE"; return reject(e);
        }
        if (readBytes && !maxBytes && size >= readBytes) { finish(); req.destroy(); }
      });
      res.on("end", finish);
      res.on("error", (e) => { if (!done) { done = true; reject(e); } });
    });
    req.end();
  });
}

/* ---------- sağlayıcılar ---------- */

function providerRegistry(env) {
  const base = (key, def) => (envStr(env, key) || def).replace(/\/+$/, "");
  const cloud = (id, label, baseUrl, modelEnv, model, keyEnv) =>
    ({ id, label, tier: "cloud", baseUrl, defaultModel: envStr(env, modelEnv) || model, keyEnv, configured: !!envStr(env, keyEnv) });
  const local = (id, label, baseEnv, baseDef, modelEnv, model) =>
    ({ id, label, tier: "local-server", baseUrl: base(baseEnv, baseDef), defaultModel: envStr(env, modelEnv) || model, keyEnv: "", configured: true });
  const list = [
    cloud("gemini", "Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "GEMINI_MODEL", "gemini-3.8-flash", "GEMINI_API_KEY"),
    cloud("groq", "Groq", "https://api.groq.com/openai/v1", "GROQ_MODEL", "llama-3.3-70b-versatile", "GROQ_API_KEY"),
    cloud("openrouter", "OpenRouter", "https://openrouter.ai/api/v1", "OPENROUTER_MODEL", "google/gemini-2.5-flash", "OPENROUTER_API_KEY"),
    cloud("openai", "OpenAI", "https://api.openai.com/v1", "OPENAI_MODEL", "gpt-4o-mini", "OPENAI_API_KEY"),
    local("ollama", "Ollama (Yerel Sunucu)", "OLLAMA_BASE_URL", "http://127.0.0.1:11434/v1", "OLLAMA_MODEL", "qwen2.5:3b"),
    local("colibri", "Colibri MoE (Yerel Sunucu)", "COLIBRI_BASE_URL", "http://127.0.0.1:8081/v1", "COLIBRI_MODEL", "colibri-local"),
  ];
  return Object.fromEntries(list.map((p) => [p.id, p]));
}

function sanitizeContextFiles(raw) {
  if (!Array.isArray(raw)) return [];
  const out = []; let used = 0;
  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== "object") continue;
    const remaining = MAX_CONTEXT_BYTES - used;
    if (remaining <= 0) break;
    const name = String(item.name || "dosya.txt").slice(0, 120);
    let content = String(item.content || "");
    let buf = Buffer.from(content, "utf8");
    if (buf.length > remaining) {
      buf = buf.subarray(0, remaining);
      content = buf.toString("utf8").replace(/�+$/, "") + "\n... [kısaltıldı]";
    }
    used += buf.length;
    out.push({ name, content });
  }
  return out;
}

function buildSystemPrompt(userSystem, workflow, files) {
  const parts = ["Sen Class çalışma alanının asistanısın.", WORKFLOW_INSTRUCTIONS[workflow] || WORKFLOW_INSTRUCTIONS.chat];
  const sys = String(userSystem || "").trim();
  if (sys) parts.push("Kullanıcı sistem talimatı:\n" + sys.slice(0, 4000));
  if (files.length) parts.push("Eklenen proje bağlamı:\n" + files.map((f) => `--- DOSYA: ${f.name} ---\n${f.content}`).join("\n\n"));
  return parts.join("\n\n");
}

/* ---------- ağ geçidi ---------- */

/**
 * @param {object} [opts]
 * @param {object} [opts.env]        ortam değişkenleri (varsayılan process.env; her istekte yeniden okunur)
 * @param {Function} [opts.fetchImpl] sağlayıcı/Deepgram istekleri için fetch (testte değiştirilebilir)
 * @param {boolean} [opts.guard]     M3U isteklerinde özel ağ koruması (varsayılan açık; yalnız testte kapatılır)
 */
function createGateway({ env = process.env, fetchImpl = (...a) => globalThis.fetch(...a), guard = true } = {}) {
  const secrets = () => KEY_ENVS.map((k) => envStr(env, k)).filter(Boolean);
  const scrub = (t) => scrubSecrets(t, secrets());
  const timeoutMs = () => envInt(env, "GODMODE_TIMEOUT_SECONDS", 30, 2, 180) * 1000;
  const ALT = ["browser-gguf", "ollama"];

  function providers() {
    const reg = providerRegistry(env);
    return [200, {
      ok: true,
      providers: Object.values(reg).map(({ id, label, tier, defaultModel, configured }) => ({ id, label, tier, defaultModel, configured })),
      deepgram: { configured: !!envStr(env, "DEEPGRAM_API_KEY"), ttsModel: envStr(env, "DEEPGRAM_TTS_MODEL") || "aura-asteria-en" },
      retention: "stateless-backend",
    }];
  }

  async function chat(body, { signal } = {}) {
    const reg = providerRegistry(env);
    const id = String(body.provider || "").trim().toLowerCase();
    if (!id) return [400, { ok: false, code: "UNKNOWN_PROVIDER", message: "Sağlayıcı seçilmedi." }];
    const spec = reg[id];
    if (!spec) return [400, { ok: false, code: "UNKNOWN_PROVIDER", message: `Bilinmeyen sağlayıcı: ${id.slice(0, 40)}` }];
    const model = String(body.model || spec.defaultModel).trim().slice(0, 200);
    const workflow = WORKFLOW_INSTRUCTIONS[body.workflow] ? body.workflow : "chat";
    if (!Array.isArray(body.messages) || !body.messages.length) {
      return [400, { ok: false, code: "INVALID_MESSAGES", message: "En az bir mesaj gereklidir." }];
    }
    const files = sanitizeContextFiles(body.contextFiles);
    const messages = [{ role: "system", content: buildSystemPrompt(body.systemPrompt, workflow, files) }];
    let lastUser = "";
    for (const m of body.messages.slice(-24)) {
      if (!m || typeof m !== "object") continue;
      const role = m.role === "assistant" ? "assistant" : "user";
      const content = String(m.content ?? "").trim();
      if (!content) continue;
      messages.push({ role, content: content.slice(0, 16000) });
      if (role === "user") lastUser = content;
    }
    if (!lastUser) return [400, { ok: false, code: "EMPTY_USER_PROMPT", message: "Kullanıcı mesajı boş olamaz." }];

    const key = spec.keyEnv ? envStr(env, spec.keyEnv) : "";
    if (spec.keyEnv && !key) {
      return [400, { ok: false, code: "MISSING_API_KEY", message: `${spec.label} için sunucuda ${spec.keyEnv} tanımlı değil.`, alternatives: ALT }];
    }
    const headers = { "Content-Type": "application/json", Accept: "application/json" };
    if (key) headers.Authorization = `Bearer ${key}`;
    if (id === "openrouter") { headers["HTTP-Referer"] = "https://github.com/Aleyulala/class"; headers["X-Title"] = "Class"; }
    const temp = Number(body.temperature);
    const maxTok = Number(body.maxTokens);
    const payload = {
      model, messages,
      temperature: Number.isFinite(temp) ? Math.max(0, Math.min(2, temp)) : 0.4,
      max_tokens: Number.isInteger(maxTok) ? Math.max(1, Math.min(32768, maxTok)) : 1024,
    };
    const tmo = AbortSignal.timeout(timeoutMs());
    let res;
    try {
      res = await fetchImpl(`${spec.baseUrl}/chat/completions`, { method: "POST", headers, body: JSON.stringify(payload), signal: signal ? AbortSignal.any([signal, tmo]) : tmo });
    } catch (err) {
      if (tmo.aborted) return [504, { ok: false, code: "TIMEOUT", message: `${spec.label} yanıt vermedi (zaman aşımı: ${timeoutMs() / 1000} sn).`, alternatives: ["browser-gguf"] }];
      if (signal?.aborted) return [499, { ok: false, code: "ABORTED", message: "İstek iptal edildi." }];
      return [502, { ok: false, code: "NETWORK_ERROR", message: `${spec.label} sunucusuna ulaşılamadı: ${netReason(err)}.`, alternatives: spec.tier === "local-server" ? ["browser-gguf"] : ALT }];
    }
    let text = "";
    try { text = await res.text(); } catch (_) {}
    if (!res.ok) {
      const safe = scrub(text).slice(0, 300);
      if (res.status === 429 || /quota|rate_limit|resource_exhausted/i.test(safe)) {
        return [429, { ok: false, code: "QUOTA_EXCEEDED", message: `${spec.label} kota veya hız sınırına ulaştı (HTTP ${res.status}).`, alternatives: ALT }];
      }
      if (res.status === 401 || res.status === 403) {
        return [res.status, { ok: false, code: "AUTH_ERROR", message: `${spec.label} anahtarı kabul etmedi (HTTP ${res.status}). Sunucudaki ${spec.keyEnv || "ayarı"} denetleyin.`, alternatives: ["browser-gguf"] }];
      }
      if (res.status === 404 && spec.tier === "local-server") {
        return [502, { ok: false, code: "UPSTREAM_ERROR", message: `${spec.label} "${model}" modelini bulamadı (HTTP 404). Modeli yükleyin ya da adını denetleyin.` }];
      }
      return [502, { ok: false, code: "UPSTREAM_ERROR", message: `${spec.label} hata döndürdü (HTTP ${res.status})${safe ? `: ${safe}` : "."}` }];
    }
    let data;
    try { data = JSON.parse(text); } catch {
      return [502, { ok: false, code: "UPSTREAM_ERROR", message: `${spec.label} anlaşılır bir yanıt döndürmedi.` }];
    }
    const reply = String(data?.choices?.[0]?.message?.content ?? "");
    if (!reply.trim()) return [502, { ok: false, code: "EMPTY_RESPONSE", message: `${spec.label} boş yanıt döndürdü.` }];
    return [200, { ok: true, provider: id, model: data.model || model, text: reply, usage: data.usage || {} }];
  }

  /** Dönüş: [durum, içerik türü, gövde (Buffer ya da JSON nesnesi)] */
  async function tts(body, { signal } = {}) {
    const text = String(body.text ?? "").trim();
    if (!text) return [400, "json", { ok: false, code: "EMPTY_TEXT", message: "Seslendirilecek metin boş." }];
    const key = envStr(env, "DEEPGRAM_API_KEY");
    if (!key) {
      return [200, "json", { ok: true, mode: "browser-speech-fallback", notice: "DEEPGRAM_API_KEY tanımlı değil; tarayıcının kendi sesi kullanılacak." }];
    }
    const model = encodeURIComponent(String(body.model || envStr(env, "DEEPGRAM_TTS_MODEL") || "aura-asteria-en").slice(0, 80));
    const tmo = AbortSignal.timeout(timeoutMs());
    let res;
    try {
      res = await fetchImpl(`https://api.deepgram.com/v1/speak?model=${model}`, {
        method: "POST", headers: { Authorization: `Token ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, 2000) }), signal: signal ? AbortSignal.any([signal, tmo]) : tmo,
      });
    } catch (err) {
      if (tmo.aborted) return [504, "json", { ok: false, code: "TIMEOUT", message: "Deepgram seslendirme zaman aşımına uğradı." }];
      return [502, "json", { ok: false, code: "DEEPGRAM_TTS_ERROR", message: `Deepgram'a ulaşılamadı: ${netReason(err)}.` }];
    }
    if (!res.ok) {
      try { await res.arrayBuffer(); } catch (_) {}
      if (res.status === 429) return [429, "json", { ok: false, code: "QUOTA_EXCEEDED", message: "Deepgram seslendirme kotası doldu.", alternatives: ["browser-speech-fallback"] }];
      if (res.status === 401 || res.status === 403) return [res.status, "json", { ok: false, code: "AUTH_ERROR", message: `Deepgram anahtarı kabul etmedi (HTTP ${res.status}).` }];
      return [502, "json", { ok: false, code: "DEEPGRAM_TTS_ERROR", message: `Deepgram seslendirme hatası (HTTP ${res.status}).` }];
    }
    const audio = Buffer.from(await res.arrayBuffer());
    return [200, res.headers.get("content-type") || "audio/mpeg", audio];
  }

  async function checkOne(url, timeoutMs, signal) {
    const t0 = Date.now();
    const out = (o) => ({ url, ok: false, status: 0, latencyMs: Date.now() - t0, contentType: "", isHls: false, error: "", ...o });
    const isHls = (r, sample) => /mpegurl/i.test(r.contentType) || /\.m3u8?$/i.test(new URL(r.url).pathname) || (sample && sample.subarray(0, 64).includes("#EXTM3U"));
    const bad = guard ? checkPublicUrl(url) : checkHttpUrl(url);
    if (bad) return out({ latencyMs: 0, error: bad });
    const done = (r, sample) => out({
      ok: r.status >= 200 && r.status < 400, status: r.status,
      contentType: r.contentType.split(";")[0].trim(), isHls: !!isHls(r, sample),
      error: r.status >= 400 ? `HTTP ${r.status}` : "",
    });
    try {
      const r = await httpProbe(url, { method: "HEAD", timeoutMs, signal, guard });
      if (r.status < 400 || ![403, 405, 501].includes(r.status)) return done(r);
    } catch (err) {
      const code = err?.code;
      if (code === "EBLOCKED" || code === "ETIMEDOUT" || code === "ENOTFOUND" || code === "EAI_AGAIN" || signal?.aborted) return out({ error: netReason(err) });
      /* bazı yayın sunucuları HEAD'i kapatır ya da bağlantıyı keser: GET ile yeniden dene */
    }
    try {
      const r = await httpProbe(url, { method: "GET", headers: { Range: "bytes=0-1023" }, readBytes: 1024, timeoutMs, signal, guard });
      return done(r, r.body);
    } catch (err) {
      return out({ error: netReason(err) });
    }
  }

  async function m3uCheck(body, { signal } = {}) {
    if (!Array.isArray(body.urls) || !body.urls.length) {
      return [400, { ok: false, code: "EMPTY_URLS", message: "Denetlenecek en az bir kanal adresi gönderin." }];
    }
    const urls = body.urls.slice(0, MAX_M3U_BATCH).map((u) => String(u ?? "").trim()).filter(Boolean);
    if (!urls.length) return [400, { ok: false, code: "EMPTY_URLS", message: "Geçerli adres bulunamadı." }];
    const t = Number(body.timeout);
    const tmo = Math.round(Math.max(1, Math.min(12, Number.isFinite(t) && t > 0 ? t : 5)) * 1000);
    const w = parseInt(body.workers, 10);
    const workers = Math.min(urls.length, Math.max(1, Math.min(16, Number.isFinite(w) && w > 0 ? w : 10)));
    const results = new Array(urls.length);
    let next = 0;
    await Promise.all(Array.from({ length: workers }, async () => {
      while (next < urls.length) { const i = next++; results[i] = await checkOne(urls[i], tmo, signal); }
    }));
    const working = results.filter((r) => r.ok).length;
    return [200, { ok: true, total: results.length, working, broken: results.length - working, results }];
  }

  async function m3uFetch(body, { signal } = {}) {
    const url = String(body.url ?? "").trim();
    const bad = guard ? checkPublicUrl(url) : checkHttpUrl(url);
    if (bad) return [400, { ok: false, code: "INVALID_URL", message: bad }];
    try {
      const r = await httpProbe(url, { method: "GET", maxBytes: MAX_M3U_BYTES, timeoutMs: 10000, signal, guard });
      if (r.status < 200 || r.status >= 300) return [502, { ok: false, code: "FETCH_HTTP_ERROR", message: `Liste indirilemedi (HTTP ${r.status}).` }];
      return [200, { ok: true, url, text: r.body.toString("utf8"), bytes: r.body.length }];
    } catch (err) {
      if (err?.code === "EBLOCKED") return [400, { ok: false, code: "INVALID_URL", message: err.message }];
      if (err?.code === "ETOOLARGE") return [413, { ok: false, code: "PLAYLIST_TOO_LARGE", message: err.message }];
      if (err?.code === "ETIMEDOUT") return [504, { ok: false, code: "TIMEOUT", message: "Liste indirilirken zaman aşımı oldu." }];
      return [502, { ok: false, code: "FETCH_ERROR", message: `Liste indirilemedi: ${netReason(err)}.` }];
    }
  }

  /* ---------- HTTP katmanı ---------- */

  const ROUTES = {
    "GET /api/godmode/providers": async () => providers(),
    "POST /api/godmode/chat": chat,
    "POST /api/deepgram/tts": tts,
    "POST /api/m3u/check": m3uCheck,
    "POST /api/m3u/fetch": m3uFetch,
  };
  const PREFIX = /^\/api\/(godmode|deepgram|m3u)\//;

  function send(res, status, type, body) {
    if (res.headersSent) { if (!res.writableEnded) res.end(); return; }
    const isJson = type === "json";
    const buf = isJson ? Buffer.from(JSON.stringify(body)) : body;
    res.writeHead(status, { "Content-Type": isJson ? "application/json; charset=utf-8" : type, "Content-Length": buf.length, "Cache-Control": "no-store" });
    res.end(buf);
  }

  function readJson(req) {
    return new Promise((resolve) => {
      const chunks = []; let size = 0; let over = false;
      req.on("data", (c) => {
        size += c.length;
        if (size > MAX_JSON_BYTES) { over = true; return; }
        chunks.push(c);
      });
      req.on("end", () => {
        if (over) return resolve({ error: [413, { ok: false, code: "PAYLOAD_TOO_LARGE", message: `İstek çok büyük (en çok ${MAX_JSON_BYTES / 1024} KB).` }] });
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        if (!raw) return resolve({ body: {} });
        try {
          const v = JSON.parse(raw);
          if (v && typeof v === "object" && !Array.isArray(v)) return resolve({ body: v });
        } catch (_) {}
        resolve({ error: [400, { ok: false, code: "INVALID_JSON", message: "İstek gövdesi geçerli bir JSON nesnesi değil." }] });
      });
      req.on("error", () => resolve({ error: [400, { ok: false, code: "INVALID_JSON", message: "İstek okunamadı." }] }));
    });
  }

  /** serve.cjs'ten çağrılır; yol bu ağ geçidine aitse yanıtlar ve true döner. */
  async function handle(req, res) {
    const p = String(req.url || "").split("?")[0];
    if (!PREFIX.test(p)) return false;
    const fn = ROUTES[`${req.method} ${p}`];
    if (!fn) {
      const known = Object.keys(ROUTES).some((k) => k.endsWith(` ${p}`));
      send(res, known ? 405 : 404, "json", known
        ? { ok: false, code: "METHOD_NOT_ALLOWED", message: "Bu uç bu yöntemi desteklemiyor." }
        : { ok: false, code: "NOT_FOUND", message: "Bilinmeyen API uç noktası." });
      return true;
    }
    let body = {};
    if (req.method === "POST") {
      const r = await readJson(req);
      if (r.error) { send(res, r.error[0], "json", r.error[1]); return true; }
      body = r.body;
    }
    const ctl = new AbortController();
    res.on("close", () => { if (!res.writableFinished) ctl.abort(); });
    try {
      const out = await fn(body, { signal: ctl.signal });
      if (out.length === 3) send(res, out[0], out[1], out[2]);
      else send(res, out[0], "json", out[1]);
    } catch (err) {
      send(res, 500, "json", { ok: false, code: "INTERNAL_ERROR", message: `Beklenmeyen hata: ${scrub(err?.message || err).slice(0, 200)}` });
    }
    return true;
  }

  return { handle, providers, chat, tts, m3uCheck, m3uFetch };
}

module.exports = { createGateway, checkPublicUrl, isBlockedIp, scrubSecrets, sanitizeContextFiles, buildSystemPrompt, providerRegistry };
