/* Class yalnız yerel modelle çalışır.
   Yapay zekâya giden her istek modelFetch'ten geçer: adres bu cihaz ya da kendi ağın değilse istek hiç gönderilmez.
   "Yerel adres nedir" ve "hangi kayıtlı ayar kalır" soruları yalnız burada cevaplanır; başka dosyada adres denetimi yazılmaz.
   DOM'a dokunmaz, Node'da sınanır (tests/localonly.test.mjs). */

const V4 = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/;
/* Tarayıcı adresi önce kendisi düzeltir (new URL): "0x7f.1" 127.0.0.1 olur, büyük harf küçülür. */
function localHost(host) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (h === 'localhost' || h.endsWith('.localhost')) return true;
  const m = V4.exec(h);
  if (m) {
    const a = +m[1], b = +m[2];
    return h === '0.0.0.0' || a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127); /* 100.64/10: Tailscale gibi özel ağlar */
  }
  if (h.startsWith('[')) return /^\[(?:::1\]|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/.test(h);
  return /^[a-z0-9_-]{3,}$/.test(h) || /\.(?:local|lan|internal|home\.arpa|ts\.net)$/.test(h); /* ev ağındaki bilgisayar adları ("masaustu", "pc.local"); noktasız ad internette yoktur (iki harflileri ülke uzantısıdır: "ai"). ts.net: Tailscale'in kendi cihazlarına verdiği ad */
}
/* OmniRoute bilgisayarda çalışır ama soruyu buluttaki sağlayıcılara dağıtır */
const RELAY_PORT = '20128', RELAYS = ['router', 'omniroute'];

/** Adres bu cihaz ya da kendi ağın mı? from: göreli adresin ("/api/…") çözüleceği sayfa */
export function localAddress(url, from) {
  const s = String(url || '').trim(); if (!s) return false;
  let u; try { u = new URL(s, from || undefined); } catch { return false; }
  /* "http://192.168.1.5@site.com": görünen ad kullanıcı adıdır, istek site.com'a gider */
  return /^https?:$/.test(u.protocol) && !u.username && !u.password && u.port !== RELAY_PORT && localHost(u.hostname);
}
/** Bilgisayardaki sunucuda görünse de internette çalışan model: Ollama "gpt-oss:120b-cloud", "glm-4.6:cloud"; Class sunucusu "cloud:gemini:…" */
export const cloudModel = (name) => /^cloud:|:(?:[^/:]*-)?cloud$/i.test(String(name || '').trim());

export const LOCAL_ONLY = 'Class yalnız yerel modelle çalışıyor: ';
const notLocal = (why) => Object.assign(new Error(LOCAL_ONLY + why), { code: 'NOT_LOCAL' });
const pageUrl = () => (typeof location === 'undefined' ? '' : location.href);

/** Yapay zekâ isteği. Yerel olmayan adrese ya da internette çalışan modele hiç istek gitmez; yerel sunucu isteği dışarı yönlendirirse izlenmez. */
export async function modelFetch(url, init = {}, model = '') {
  if (!localAddress(url, pageUrl())) throw notLocal('bu adres internette, istek gönderilmedi.');
  if (cloudModel(model)) throw notLocal(`“${model}” internette çalışan bir model, istek gönderilmedi.`);
  return fetch(url, { ...init, redirect: 'error' });
}
/** Class'ın kendi sunucusunda (serve.cjs) etkin model bulut modeli olabilir: sohbetten önce sorulur. Öğrenilemezse sohbet gönderilmez. */
export async function ownServerLocal(signal) {
  const r = await modelFetch('/api/llm/status', { signal, cache: 'no-store' });
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  const s = (await r.json().catch(() => null))?.settings || {};
  if (s.isCloud || cloudModel(s.model)) throw notLocal('sunucuda internette çalışan bir model seçili, istek gönderilmedi. “model seç” yazıp yerel bir model seç.');
  return s;
}
/** Listeden internette çalışanları çıkarır (metin ya da { id | filename | name, isCloud }) */
export const localModels = (list) => (Array.isArray(list) ? list : []).filter((m) => m && !m.isCloud && !cloudModel(typeof m === 'string' ? m : m.id || m.filename || m.name));

const GONE = ['apiKeys', 'keyPool', 'router', 'omniBase', 'route'];
const blank = (api) => Object.values(api || {}).every((v) => !v);
/**
 * Kayıtlı ayarları yalnız yerel hâle getirir: her açılışta ve yedek yüklenince çalışır; ikinci çalıştırma hiçbir şeyi değiştirmez.
 * Kendi ağındaki sunucunun adresi, modeli ve (varsa) anahtarı kalır; çevrimiçi sağlayıcının her şeyi silinir.
 * → { cfg, changed, keys: silinen anahtar sayısı, online: sohbet çevrimiçi bir modeldeydi }
 */
export function localizeCfg(c = {}, def = {}) {
  const o = { ...c }, api = { ...(c.api || {}) }, saved = c.apiKeys || {}, prev = c.router?.prev || {};
  const okApi = (a) => !!a?.base && !RELAYS.includes(a.provider) && localAddress(a.base);
  const keep = okApi(api) ? api : api.provider === 'router' && okApi(prev.api) ? { ...prev.api } : null; /* yönlendirici açılmadan önceki yerel model geri gelir */
  const online = c.engine === 'openai' && !blank(api) && !okApi(api);
  const dead = new Set([...Object.entries(saved).filter(([id]) => !keep || id !== keep.provider).map(([, k]) => k), ...Object.values(c.keyPool || {}).flat(), okApi(api) ? '' : api.key].filter((k) => k && typeof k === 'string'));
  for (const k of GONE) delete o[k];
  if (keep) {
    keep.key = keep.key || saved[keep.provider] || ''; if (cloudModel(keep.model)) keep.model = '';
    o.api = { ...def.api, ...keep }; if (keep !== api) { o.engine = prev.engine || 'openai'; o.media = { ...def.media }; }
  } else {
    o.api = { ...def.api }; if (!blank(api)) o.media = { ...def.media };
    if (o.engine === 'openai') o.engine = ['wllama', 'server'].includes(prev.engine) ? prev.engine : def.engine;
  }
  return { cfg: o, changed: JSON.stringify(o) !== JSON.stringify(c), keys: dead.size, online };
}
