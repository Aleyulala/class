/* Class yönlendirici — OmniRoute'un ana fikirleri Class'ın içinde, kurulum gerekmeden.
   İstek bu tarayıcıdan doğrudan sağlayıcılara gider (anahtarlar başka yere gönderilmez). DOM'a dokunmaz; Node'da test edilir
   (tests/router.test.mjs). Kart ve sohbet bağlantısı app.js'tedir; her şey sohbetten yazıyla yönetilir.

   Neler var (OmniRoute README v3.8.55'teki adlarla):
   - Otomatik rota: auto, auto/fast, auto/cheap, auto/coding, auto/smart, auto/free, auto/lkgp. Bağlı sağlayıcılardan canlı puanla
     sıralanır (sağlık, hız, fiyat, kalite). Kalite ve hız puanı model adından tahmindir; ölçüm biriktikçe ölçülen değer kullanılır.
   - Zincir (combo): ad + hedef listesi (sağlayıcı/model) + yöntem. 14 yöntem: priority, round-robin, weighted, least-used,
     cost-optimized, fastest, p2c, lkgp, context-optimized, random, strict-random, auto, fusion, pipeline.
     Kota/abonelik pencerelerine bakan yöntemler (quota-weighted, reset-aware, headroom…) yok: tarayıcı sağlayıcıların kota
     bilgisini göremez.
   - Dayanıklılık (3 katman): sağlayıcı devre kesici (408/5xx/ağ hatası, art arda 3 hata → 30 sn dışarıda, sonra tek deneme),
     anahtar soğuması (429 → 3 sn'den katlanarak, Retry-After varsa ona uyar; aynı sağlayıcının yedek anahtarı çalışmaya devam eder),
     model kilidi (404/403 → yalnız o model 15 dk). 401 (anahtar geçersiz) ve 402 (kredi bitti) kalıcıdır: kullanıcı düzeltene kadar.
     OmniRoute API anahtarlı sağlayıcıda 12 hatada açar; Class'ta istek az olduğu için eşik 3'tür.
   - Kullanım: hedef başına istek, başarı, ilk yanıt süresi (p50/p95), token (sağlayıcı bildirmezse tahmini), maliyet (fiyat
     biliniyorsa), günlük toplam ve tasarruf.
   - Tasarruf: geçmişi ve uzun çıktıları kısaltma (hafif / güçlü) + kısa yanıt kipi. Tahmini token farkı kaydedilir. */
import { fold } from './onboard.js';
import { estimateTokens } from './usage.js';
import { sendFit } from './fitreq.js';

export const ROUTER_ID = 'router';
export const ROUTER_BASE = 'class://router';
const LOCAL = new Set(['ollama', 'lmstudio']);
/* ücretsiz katmanı olan sağlayıcılar (anahtarla, kotalı; projede faturalandırma açıksa ücret çıkabilir) */
export const FREE_TIER = new Set(['gemini', 'groq', 'cerebras', 'mistral']);

export const AUTO_PROFILES = [
  { id: 'auto', name: 'Dengeli', sub: 'Sağlık, hız, fiyat ve kaliteyi birlikte tartar', w: { health: 0.35, speed: 0.2, cost: 0.2, quality: 0.25 } },
  { id: 'auto/fast', name: 'Hızlı', sub: 'En hızlı yanıt veren sağlıklı sağlayıcı önce', w: { health: 0.3, speed: 0.5, cost: 0.1, quality: 0.1 } },
  { id: 'auto/cheap', name: 'Ucuz', sub: 'Ücretsizler ve fiyatı en düşük olan önce', w: { health: 0.25, speed: 0.1, cost: 0.55, quality: 0.1 } },
  { id: 'auto/coding', name: 'Kodlama', sub: 'Kod için güçlü görünen model önce', w: { health: 0.25, speed: 0.1, cost: 0.1, quality: 0.55 }, task: 'coding' },
  { id: 'auto/smart', name: 'Akıllı', sub: 'En güçlü görünen model önce, %10 keşif', w: { health: 0.25, speed: 0.05, cost: 0.1, quality: 0.6 }, explore: 0.1 },
  { id: 'auto/free', name: 'Yalnız ücretsiz', sub: 'Yerel modeller ve ücretsiz katmanlar; ücretli modele gitmez', w: { health: 0.35, speed: 0.2, cost: 0.2, quality: 0.25 }, only: 'free' },
  { id: 'auto/lkgp', name: 'Son çalışan', sub: 'En son başarılı olan önce; bozulunca yeniden sıralar', w: { health: 0.35, speed: 0.2, cost: 0.2, quality: 0.25 }, lkgp: true },
];
export const profileOf = (id) => AUTO_PROFILES.find((p) => p.id === id) || null;

export const STRATEGIES = [
  { id: 'priority', name: 'Sırayla', sub: 'Yazdığın sırayla dener; ilki düşerse sonrakine geçer' },
  { id: 'round-robin', name: 'Dönüşümlü', sub: 'Her hedef 3 başarılı yanıttan sonra sırayı bir sonrakine verir' },
  { id: 'weighted', name: 'Ağırlıklı', sub: 'İlk hedefi ağırlığa göre çeker, diğerleri yedek' },
  { id: 'least-used', name: 'En az kullanılan', sub: 'Bu zincirde en az istek almış hedef önce' },
  { id: 'cost-optimized', name: 'En ucuz önce', sub: 'Ücretsizler ve bilinen fiyatı düşük olan önce' },
  { id: 'fastest', name: 'En hızlı önce', sub: 'Ölçülen ilk yanıt süresine göre' },
  { id: 'p2c', name: 'İkiden iyisi', sub: 'Rastgele iki hedef seçer, başarısı ve hızı iyi olan önce' },
  { id: 'lkgp', name: 'Son çalışan önce', sub: 'En son başarılı yanıt veren önce, sonra senin sıran' },
  { id: 'context-optimized', name: 'En geniş bağlam', sub: 'Uzun konuşmalar için bağlamı en geniş bilinen model önce' },
  { id: 'random', name: 'Rastgele', sub: 'Her istekte karıştırır' },
  { id: 'strict-random', name: 'Deste', sub: 'Karışık desteden dağıtır; her hedef bir kez öne geçmeden tekrar yok' },
  { id: 'auto', name: 'Otomatik puan', sub: 'Sağlık, hız, fiyat ve kaliteyle canlı puanlar' },
  { id: 'fusion', name: 'Kurul', sub: 'Soruyu hepsine aynı anda sorar, ilk hedef cevapları birleştirir (çok istek)' },
  { id: 'pipeline', name: 'Boru hattı', sub: 'Her hedef bir öncekinin taslağını düzeltir; son cevap gösterilir (çok istek)' },
];
export const strategyOf = (id) => STRATEGIES.find((s) => s.id === id) || null;

/* ---------------- dayanıklılık ayarları ---------------- */
export const TRIP = 3, OPEN_MS = 30_000, REOPEN_MS = 60_000, COOL_BASE = 3_000, COOL_MAX = 300_000, LOCK_MS = 15 * 60_000;
export const PANEL_MAX = 5, RR_RUN = 3, LAT_KEEP = 20;

export const blankState = () => ({ v: 1, prov: {}, conn: {}, lock: {}, stats: {}, combo: {}, lkgp: {}, days: {}, saved: 0 });
export function loadState(raw) {
  const s = { ...blankState(), ...(raw && typeof raw === 'object' ? raw : {}) };
  for (const k of ['prov', 'conn', 'lock', 'stats', 'combo', 'lkgp', 'days']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  return s;
}
const tkey = (t) => `${t.provider}/${t.model || ''}`;
export { tkey as targetKey };

/** Anahtarın kendisi saklanmaz: sağlayıcı + kısa özet (FNV-1a) */
export function connId(provider, key) {
  let h = 0x811c9dc5; const s = String(key || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${provider}:${s ? h.toString(36) : '-'}`;
}

/* ---------------- model bilgisi (tahmin + fiyat tablosu) ---------------- */
const SPEED = { groq: 9, cerebras: 10, gemini: 7, openai: 6, mistral: 6, openrouter: 5, deepseek: 5, omniroute: 6, ollama: 4, lmstudio: 4, other: 5 };
function sizeB(m) { const x = /(\d+(?:\.\d+)?)\s*([bm])\b/i.exec(m.replace(/[-_:]/g, ' ')); if (!x) return 0; return x[2].toLowerCase() === 'm' ? +x[1] / 1000 : +x[1]; }
export function modelInfo(provider, model, prices = {}) {
  const m = String(model || '').toLowerCase();
  const local = LOCAL.has(provider);
  let q = 6;
  const b = sizeB(m);
  if (b) q = b >= 200 ? 9 : b >= 60 ? 8 : b >= 25 ? 7 : b >= 7 ? 5 : b >= 3 ? 4 : 3;
  if (/\b(pro|opus|ultra|large|max)\b|gpt-5|gpt-4\.1(?!-mini|-nano)|gpt-4o(?!-mini)|o3\b|o4\b|sonnet|deepseek-(r1|v3|chat|reasoner)/.test(m)) q = Math.max(q, 8);
  if (/\b(lite|mini|nano|small|instant|tiny)\b|-mini|-nano|-lite|-instant|flash-8b/.test(m)) q = Math.min(q, b >= 60 ? 7 : 5);
  if (/\bflash\b|-flash/.test(m) && !/lite/.test(m)) q = Math.max(q, 6);
  const coding = Math.min(10, q + (/coder|code|codestral|devstral|deepseek|qwen.*coder/.test(m) ? 2 : 0));
  let speed = SPEED[provider] ?? 5;
  if (/\b(pro|opus|large|ultra)\b|-pro|405b|235b/.test(m) || b >= 60) speed -= 2;
  if (/lite|mini|nano|instant|flash/.test(m) || (b && b <= 8)) speed += 1;
  speed = Math.max(1, Math.min(10, speed));
  let ctx = null;
  if (/gemini/.test(m)) ctx = 1_000_000; else if (/gpt-4\.1|gpt-5/.test(m)) ctx = 1_000_000; else if (/gpt-4o|o3|o4/.test(m)) ctx = 128_000;
  else if (/llama.?3\.[13]|llama-?4|qwen|deepseek|mistral|gemma.?3/.test(m)) ctx = /gemma.?3.?(1b|270m)/.test(m) ? 32_000 : 128_000;
  const own = prices[`${provider}/${model}`] || prices[model];
  let price = own ? { in: +own.in, out: +own.out, src: own.src || 'sen' } : null;
  const freeModel = local || /:free$/.test(m);
  if (!price && freeModel) price = { in: 0, out: 0, src: local ? 'yerel' : 'ücretsiz model' };
  const free = freeModel || (price && price.in === 0 && price.out === 0) || (FREE_TIER.has(provider) && !price);
  return { quality: q, coding, speed, ctx, price, free: !!free, freeTier: FREE_TIER.has(provider) && !freeModel };
}
export const costOf = (info, tin, tout) => (info?.price ? ((tin || 0) * info.price.in + (tout || 0) * info.price.out) / 1e6 : null);

/** OpenRouter /models (herkese açık) → fiyat tablosu. Dolar / 1M token. Google ve OpenAI modelleri kendi sağlayıcı adlarıyla da yazılır
    (OpenRouter'daki liste fiyatıdır; sağlayıcının kendi fiyatı farklı olabilir). */
export function pricesFromOpenRouter(json) {
  const out = {};
  for (const x of json?.data || []) {
    const pin = Number(x?.pricing?.prompt), pout = Number(x?.pricing?.completion);
    if (!x?.id || !Number.isFinite(pin) || !Number.isFinite(pout) || pin < 0 || pout < 0) continue;
    const p = { in: +(pin * 1e6).toFixed(4), out: +(pout * 1e6).toFixed(4), src: 'OpenRouter' };
    out[`openrouter/${x.id}`] = p;
    const [vendor, ...rest] = String(x.id).split('/'); const name = rest.join('/');
    if (!name || /:/.test(name)) continue;
    if (vendor === 'google') out[`gemini/${name}`] = p;
    if (vendor === 'openai') out[`openai/${name}`] = p;
    if (vendor === 'mistralai') out[`mistral/${name}`] = p;
    if (vendor === 'deepseek') out[`deepseek/${name}`] = p;
  }
  return out;
}

/* ---------------- durum: sağlık ---------------- */
const pct = (arr, p) => { if (!arr?.length) return null; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))]; };
export const p50 = (arr) => pct(arr, 50);
export const p95 = (arr) => pct(arr, 95);

/** Bir hedef şimdi ne durumda? 'ok' | 'half' (devre kesici tek deneme bekliyor) | 'open' | 'locked' | 'cool' (tüm anahtarlar soğumada) | 'dead' (tüm anahtarlar kalıcı hatalı) */
export function targetHealth(state, t, conns = [], now = Date.now()) {
  const lk = state.lock[tkey(t)]; if (lk && lk.until > now) return 'locked';
  const pv = state.prov[t.provider];
  if (pv?.open > now) return 'open';
  const cs = conns.map((c) => state.conn[c] || {});
  if (cs.length && cs.every((c) => c.dead)) return 'dead';
  if (cs.length && cs.every((c) => c.dead || c.until > now)) return 'cool';
  if (pv?.open && pv.open <= now) return 'half';
  return 'ok';
}

/** Hata durumu → ne yapılacak */
export function classify(status) {
  if (!status) return 'breaker'; /* ağ hatası / CORS */
  if (status === 401) return 'auth';
  if (status === 402) return 'credits';
  if (status === 429) return 'cooldown';
  if (status === 403 || status === 404) return 'lockout';
  if (status === 408 || status >= 500) return 'breaker';
  return 'next'; /* 400 vb.: bu hedefe ceza yok, sıradakini dene */
}
export const WHY = {
  breaker: 'sağlayıcı yanıt vermedi', auth: 'anahtar geçersiz', credits: 'kredi bitti', cooldown: 'kota / hız sınırı',
  lockout: 'model kullanılamıyor', next: 'istek kabul edilmedi', open: 'geçici olarak devre dışı', locked: 'model kilitli',
  cool: 'anahtar soğumada', dead: 'anahtar hatalı', nokey: 'anahtar yok',
};

export function recordFailure(state, { provider, model, conn, status, retryAfter, now = Date.now(), msg = '' }) {
  const kind = classify(status);
  const k = tkey({ provider, model });
  const st = (state.stats[k] ||= { n: 0, ok: 0, fail: 0, lat: [], tin: 0, tout: 0, cost: 0 });
  st.n++; st.fail++; st.lastErr = { at: now, status: status || 0, kind, msg: String(msg).slice(0, 160) };
  const pv = (state.prov[provider] ||= { fails: 0, open: 0, trips: 0 });
  if (kind === 'breaker') {
    pv.fails++;
    const wasHalf = pv.open && pv.open <= now;
    if (wasHalf) { pv.open = now + REOPEN_MS; pv.trips++; }
    else if (pv.fails >= TRIP) { pv.open = now + OPEN_MS; pv.trips++; }
  }
  if (conn) {
    const c = (state.conn[conn] ||= { until: 0, n429: 0, dead: '' });
    if (kind === 'cooldown') {
      c.n429++;
      const back = Math.min(COOL_MAX, COOL_BASE * 2 ** (c.n429 - 1));
      const ra = Number(retryAfter) > 0 ? Math.min(600_000, Number(retryAfter) * 1000) : 0;
      c.until = now + Math.max(back, ra);
    }
    if (kind === 'auth' || kind === 'credits') c.dead = kind;
  }
  if (kind === 'lockout') state.lock[k] = { until: now + LOCK_MS, why: status };
  const day = (state.days[dayKey(now)] ||= { n: 0, ok: 0, tin: 0, tout: 0, cost: 0, saved: 0 });
  day.n++;
  return kind;
}
export function recordSuccess(state, { provider, model, conn, latency, now = Date.now(), route = '', combo = '' }) {
  const k = tkey({ provider, model });
  const st = (state.stats[k] ||= { n: 0, ok: 0, fail: 0, lat: [], tin: 0, tout: 0, cost: 0 });
  st.n++; st.ok++; st.lastOk = now;
  if (Number.isFinite(latency)) st.lat = [...(st.lat || []), Math.round(latency)].slice(-LAT_KEEP);
  const pv = (state.prov[provider] ||= { fails: 0, open: 0, trips: 0 });
  pv.fails = 0; pv.open = 0;
  if (conn && state.conn[conn]) { state.conn[conn].until = 0; state.conn[conn].n429 = 0; }
  if (route) state.lkgp[route] = k;
  if (combo) { const c = (state.combo[combo] ||= {}); c.used = { ...(c.used || {}), [k]: (c.used?.[k] || 0) + 1 }; }
  const day = (state.days[dayKey(now)] ||= { n: 0, ok: 0, tin: 0, tout: 0, cost: 0, saved: 0 });
  day.n++; day.ok++;
  trimDays(state);
}
/** Yanıt bitince token ve maliyet */
export function recordTokens(state, { provider, model, tin = 0, tout = 0, est = false, cost = null, now = Date.now() }) {
  const st = (state.stats[tkey({ provider, model })] ||= { n: 0, ok: 0, fail: 0, lat: [], tin: 0, tout: 0, cost: 0 });
  st.tin += tin; st.tout += tout; if (est) st.est = true;
  if (cost != null) st.cost += cost; else if (tin || tout) { st.costUnknown = true; st.tinU = (st.tinU || 0) + tin; st.toutU = (st.toutU || 0) + tout; } /* fiyatı sonra öğrenilirse raporda hesaplanır */
  const day = (state.days[dayKey(now)] ||= { n: 0, ok: 0, tin: 0, tout: 0, cost: 0, saved: 0 });
  day.tin += tin; day.tout += tout; if (cost != null) day.cost += cost;
}
export function recordSaved(state, tokens, now = Date.now()) {
  if (!(tokens > 0)) return;
  state.saved = (state.saved || 0) + tokens;
  const day = (state.days[dayKey(now)] ||= { n: 0, ok: 0, tin: 0, tout: 0, cost: 0, saved: 0 });
  day.saved += tokens;
}
export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function trimDays(state) { const ks = Object.keys(state.days).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 30))) delete state.days[k]; }
/** Devre kesici, soğuma ve kilitleri temizler (istatistik kalır) */
export function resetHealth(state) { state.prov = {}; state.conn = {}; state.lock = {}; }

/* ---------------- sıralama ---------------- */
function health01(state, t) {
  const s = state.stats[tkey(t)] || {}; const n = s.n || 0, ok = s.ok || 0;
  let h = (ok + 1) / (n + 2);
  if ((state.prov[t.provider]?.fails || 0) > 0) h *= 0.7;
  return h;
}
function speed01(state, t, info) {
  const lat = state.stats[tkey(t)]?.lat || [];
  if (lat.length >= 2) return Math.max(0, 1 - p50(lat) / 8000);
  return info.speed / 10;
}
function cost01(info) { if (info.free && !info.freeTier) return 1; if (info.price) return 1 / (1 + info.price.in + info.price.out / 4); return info.freeTier ? 0.8 : 0.3; }
export function scoreTarget(state, t, prof, prices = {}) {
  const info = modelInfo(t.provider, t.model, prices);
  const q = (prof?.task === 'coding' ? info.coding : info.quality) / 10;
  const w = prof?.w || AUTO_PROFILES[0].w;
  return w.health * health01(state, t) + w.speed * speed01(state, t, info) + w.cost * cost01(info) + w.quality * q;
}
const shuffle = (arr, rand) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * Bu istek için hedeflerin deneme sırası.
 *  route: 'auto…' ya da zincir adı · combos: [{ name, strategy, targets: [{ provider, model, weight? }], judge? }]
 *  pool: auto için bağlı adaylar [{ provider, model }] · conns(t): hedefin bağlantı kimlikleri (anahtar başına) · peek: durumu değiştirmeden bak
 *  → { strategy, targets: [{ provider, model, health }], skipped: [{ provider, model, why }], combo?, multi? }
 */
export function planRoute({ route = 'auto', combos = [], pool = [], state, prices = {}, conns = () => [], now = Date.now(), rand = Math.random, tools = false, peek = false } = {}) {
  state ||= blankState();
  const combo = combos.find((c) => c.name === route) || null;
  const prof = combo ? null : profileOf(route) || profileOf('auto');
  let list = (combo ? combo.targets : pool).filter((t) => t?.provider).map((t) => ({ provider: t.provider, model: t.model || '', weight: Number(t.weight) || 1 }));
  const skipped = [];
  if (prof?.only === 'free') list = list.filter((t) => { const ok = modelInfo(t.provider, t.model, prices).free; if (!ok) skipped.push({ ...t, why: 'ücretli' }); return ok; });
  let strategy = combo ? combo.strategy || 'priority' : 'auto';
  if (tools && (strategy === 'fusion' || strategy === 'pipeline')) strategy = 'priority'; /* araç çağrılı istek tek modelle */
  const sc = (t) => scoreTarget(state, t, prof || profileOf('auto'), prices);
  const cs = combo ? (state.combo[combo.name] ||= {}) : null;
  switch (strategy) {
    case 'auto': {
      list = [...list].sort((a, b) => sc(b) - sc(a));
      if (prof?.explore && list.length > 1 && rand() < prof.explore) { const j = 1 + Math.floor(rand() * (list.length - 1)); [list[0], list[j]] = [list[j], list[0]]; }
      const lk = state.lkgp[route];
      if ((prof?.lkgp || combo?.lkgp) && lk) { const i = list.findIndex((t) => tkey(t) === lk); if (i > 0) list.unshift(...list.splice(i, 1)); }
      break;
    }
    case 'round-robin': {
      const rr = (cs.rr ||= { i: 0, c: 0 });
      const i = list.length ? rr.i % list.length : 0;
      list = [...list.slice(i), ...list.slice(0, i)];
      break;
    }
    case 'weighted': {
      const tot = list.reduce((s, t) => s + Math.max(0, t.weight), 0);
      if (tot > 0) { let r = rand() * tot, i = 0; for (; i < list.length - 1; i++) { r -= Math.max(0, list[i].weight); if (r < 0) break; } list = [list[i], ...list.filter((_, k) => k !== i)]; }
      break;
    }
    case 'least-used': { const used = cs.used || {}; list = [...list].map((t, i) => ({ t, i })).sort((a, b) => (used[tkey(a.t)] || 0) - (used[tkey(b.t)] || 0) || a.i - b.i).map((x) => x.t); break; }
    case 'cost-optimized': {
      const c = (t) => { const f = modelInfo(t.provider, t.model, prices); return f.price ? f.price.in : f.free ? 0.0001 : Infinity; };
      list = [...list].map((t, i) => ({ t, i })).sort((a, b) => c(a.t) - c(b.t) || a.i - b.i).map((x) => x.t); break;
    }
    case 'fastest': {
      const l = (t) => { const a = state.stats[tkey(t)]?.lat; return a?.length ? p50(a) : 10_000 - modelInfo(t.provider, t.model, prices).speed * 500; };
      list = [...list].map((t, i) => ({ t, i })).sort((a, b) => l(a.t) - l(b.t) || a.i - b.i).map((x) => x.t); break;
    }
    case 'p2c': {
      if (list.length >= 2) {
        const i = Math.floor(rand() * list.length); let j = Math.floor(rand() * (list.length - 1)); if (j >= i) j++;
        const good = (t) => health01(state, t) * 0.7 + speed01(state, t, modelInfo(t.provider, t.model, prices)) * 0.3;
        const first = good(list[i]) >= good(list[j]) ? i : j;
        list = [list[first], ...list.filter((_, k) => k !== first)];
      }
      break;
    }
    case 'lkgp': { const lk = state.lkgp[route]; const i = list.findIndex((t) => tkey(t) === lk); if (i > 0) list.unshift(...list.splice(i, 1)); break; }
    case 'context-optimized': { const cx = (t) => modelInfo(t.provider, t.model, prices).ctx || 0; list = [...list].map((t, i) => ({ t, i })).sort((a, b) => cx(b.t) - cx(a.t) || a.i - b.i).map((x) => x.t); break; }
    case 'random': list = shuffle(list, rand); break;
    case 'strict-random': {
      const keys = list.map(tkey);
      let deck = (cs.deck || []).filter((k) => keys.includes(k));
      if (!deck.length) deck = shuffle(keys, rand);
      const lead = deck.shift(); if (!peek) cs.deck = deck; /* peek: durum kartı sırayı yalnız gösterir, desteyi harcamaz */
      const i = list.findIndex((t) => tkey(t) === lead); if (i > 0) list.unshift(...list.splice(i, 1));
      break;
    }
    default: break; /* priority, fusion, pipeline: senin sıran */
  }
  /* sağlığa göre ayıkla: kilitli / kalıcı hatalı çıkar; devre dışı ve soğumadakiler en sona (başka çare yoksa denenir) */
  const ok = [], later = [];
  for (const t of list) {
    const h = targetHealth(state, t, conns(t), now);
    if (h === 'locked' || h === 'dead') { skipped.push({ ...t, why: WHY[h] }); continue; }
    (h === 'open' || h === 'cool' ? later : ok).push({ ...t, health: h });
  }
  return { strategy, targets: [...ok, ...later], skipped, combo: combo?.name || '', multi: strategy === 'fusion' || strategy === 'pipeline', judge: combo?.judge || '' };
}
/** round-robin: başarılı yanıttan sonra sayaç */
export function afterSuccess(state, combo, strategy, targets, used) {
  if (strategy !== 'round-robin' || !combo) return;
  const cs = (state.combo[combo] ||= {}); const rr = (cs.rr ||= { i: 0, c: 0 });
  rr.c++; if (rr.c >= RR_RUN) { rr.c = 0; rr.i = (rr.i + 1) % Math.max(1, targets.length); }
  void used;
}

/* ---------------- tasarruf ---------------- */
export const SAVE_LEVELS = [
  { id: 'off', name: 'Kapalı', sub: 'Mesajlar olduğu gibi gider' },
  { id: 'light', name: 'Hafif', sub: 'Boşlukları sıkıştırır, tekrar eden satırları birleştirir, eski uzun mesajları kısaltır' },
  { id: 'strong', name: 'Güçlü', sub: 'Hafif + yalnız son 6 mesajı gönderir, uzun çıktıları daha çok kısaltır' },
];
export const TERSE = 'Kısa yanıt kipi: giriş, tekrar ve kapanış cümlesi olmadan, doğrudan ve kısa cevap ver. Kod ve sayılar eksiksiz kalsın.';
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (p?.type === 'text' ? p.text || '' : '')).join('\n') : '');
const tokOf = (msgs) => msgs.reduce((s, m) => s + estimateTokens(textOf(m.content)) + (m.tool_calls ? estimateTokens(JSON.stringify(m.tool_calls)) : 0), 0);
function squeeze(s) {
  let x = String(s).replace(/[ \t]+$/gm, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n');
  /* art arda aynı satır (günlük çıktıları): bir kez + (×N) */
  const lines = x.split('\n'), out = [];
  for (let i = 0; i < lines.length;) { let j = i + 1; while (j < lines.length && lines[j] === lines[i] && lines[i].trim()) j++; out.push(j - i >= 3 ? `${lines[i]} (×${j - i})` : lines.slice(i, j).join('\n')); i = j; }
  return out.join('\n');
}
function cut(s, head, tail) { if (s.length <= head + tail + 200) return s; return `${s.slice(0, head)}\n… [Class tasarruf: ${s.length - head - tail} karakter kısaltıldı] …\n${s.slice(-tail)}`; }
const mapText = (m, f) => (typeof m.content === 'string' ? { ...m, content: f(m.content) } : Array.isArray(m.content) ? { ...m, content: m.content.map((p) => (p?.type === 'text' ? { ...p, text: f(p.text || '') } : p)) } : m);
/**
 * Gönderilecek mesajları kısaltır. Araç çağrısı grupları bozulmaz; sistem mesajı yalnız boşluk sıkıştırması alır; son 2 mesaja dokunulmaz (boşluk hariç).
 * → { messages, before, after, saved } (token tahmini)
 */
export function compressMessages(messages, { level = 'off', terse = false } = {}) {
  let msgs = Array.isArray(messages) ? messages.map((m) => ({ ...m })) : [];
  const before = tokOf(msgs);
  if (level === 'light' || level === 'strong') {
    const strong = level === 'strong';
    if (strong) {
      const idx = msgs.map((m, i) => (m.role === 'system' ? -1 : i)).filter((i) => i >= 0);
      if (idx.length > 6) {
        let start = idx[idx.length - 6];
        while (start > 0 && msgs[start].role !== 'user') start--; /* araç sonucunun ya da yanıtın ortasından başlama */
        msgs = msgs.filter((m, i) => m.role === 'system' || i >= start);
      }
    }
    const n = msgs.length;
    msgs = msgs.map((m, i) => {
      if (m.role === 'system') return mapText(m, squeeze);
      const recent = i >= n - 2;
      let lim = null;
      if (!recent) lim = m.role === 'tool' ? (strong ? [700, 400] : [1200, 600]) : strong ? [900, 500] : [1500, 800];
      else if (m.role === 'tool') lim = strong ? [1500, 700] : [2500, 1000];
      return mapText(m, (s) => (lim ? cut(squeeze(s), lim[0], lim[1]) : squeeze(s)));
    });
  }
  if (terse) {
    const i = msgs.findIndex((m) => m.role === 'system');
    if (i >= 0 && typeof msgs[i].content === 'string') msgs[i] = { ...msgs[i], content: `${msgs[i].content}\n\n${TERSE}` };
    else msgs.unshift({ role: 'system', content: TERSE });
  }
  const after = tokOf(msgs);
  return { messages: msgs, before, after, saved: Math.max(0, before - after) };
}

/* ---------------- istek döngüsü ---------------- */
/** Yanıt gövdesinin tamamı → metin (SSE ya da JSON) */
export async function readText(res) {
  const ct = res.headers?.get?.('content-type') || '';
  const raw = await res.text();
  if (/event-stream/i.test(ct) || /^data:/m.test(raw)) {
    let t = '';
    for (const ev of raw.split(/\r?\n\r?\n/)) {
      const data = ev.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n').trim();
      if (!data || data === '[DONE]') continue;
      try { const c = JSON.parse(data).choices?.[0]; t += c?.delta?.content ?? c?.message?.content ?? ''; } catch {}
    }
    return t;
  }
  try { const j = JSON.parse(raw); return j?.choices?.[0]?.message?.content ?? j?.choices?.[0]?.text ?? ''; } catch { return raw; }
}
const jsonRes = (text) => new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content: text } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
const errText = async (res) => { try { const t = await res.text(); try { let j = JSON.parse(t); if (Array.isArray(j)) j = j[0]; const e = j?.error; return String((typeof e === 'string' ? e : e?.message) || j?.message || t).slice(0, 240); } catch { return t.replace(/\s+/g, ' ').slice(0, 240); } } catch { return ''; } };

/**
 * Bir hedef listesini sırayla dener; ilk başarılı yanıtı döndürür.
 *  resolve(t) → { base, keys: [k…], name } | null (bağlı değil) · prep(t, body) → hedefe özel gövde (ör. yerel modelde sistem mesajı katlanır)
 *  → { res, target, latency, tried: [{ provider, model, name, status, kind, msg }], conn }
 *  Hepsi başarısızsa Error (status: son durum, tried, routed: true).
 */
export async function tryTargets({ targets, body, resolve, fetchImpl = fetch, state, now = Date.now, signal, route = '', combo = '', strategy = '', prep = null }) {
  const tried = [];
  for (const t of targets) {
    const r = resolve(t);
    if (!r?.base) { tried.push({ ...t, name: r?.name || t.provider, status: 0, kind: 'nokey', msg: WHY.nokey }); continue; }
    const keys = r.keys?.length ? r.keys : [''];
    const order = keys.map((k) => ({ k, c: connId(t.provider, k) })).sort((a, b) => (state.conn[a.c]?.dead ? 2 : (state.conn[a.c]?.until || 0) > now() ? 1 : 0) - (state.conn[b.c]?.dead ? 2 : (state.conn[b.c]?.until || 0) > now() ? 1 : 0));
    for (const { k, c } of order) {
      if (state.conn[c]?.dead) continue;
      if (signal?.aborted) throw new DOMException('İptal edildi', 'AbortError');
      const t0 = now();
      let res;
      try {
        const url = r.base.replace(/\/+$/, '') + '/chat/completions', model = t.model || body.model || undefined;
        res = await sendFit(`${url}|${model || ''}`, { ...(prep ? prep(t, body) : body), model }, (b) => fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(k ? { Authorization: 'Bearer ' + k } : {}) }, body: JSON.stringify(b), signal }));
      } catch (e) {
        if (e?.name === 'AbortError' || signal?.aborted) throw e;
        const kind = recordFailure(state, { provider: t.provider, model: t.model, conn: c, status: 0, now: now(), msg: e?.message });
        tried.push({ ...t, name: r.name || t.provider, status: 0, kind, msg: WHY.breaker });
        break; /* ağ hatası sağlayıcının tamamını etkiler: yedek anahtarı denemeye gerek yok */
      }
      if (res.ok) {
        const latency = now() - t0;
        recordSuccess(state, { provider: t.provider, model: t.model, conn: c, latency, now: now(), route, combo });
        afterSuccess(state, combo, strategy, targets, t);
        return { res, target: { ...t, name: r.name || t.provider }, latency, tried, conn: c };
      }
      const msg = await errText(res);
      const kind = recordFailure(state, { provider: t.provider, model: t.model, conn: c, status: res.status, retryAfter: res.headers?.get?.('retry-after'), now: now(), msg });
      tried.push({ ...t, name: r.name || t.provider, status: res.status, kind, msg });
      if (kind !== 'cooldown' && kind !== 'auth' && kind !== 'credits') break; /* yalnız anahtara özgü hatada yedek anahtar denenir */
    }
  }
  const last = tried.at(-1);
  const e = new Error(failText(tried));
  return Promise.reject(Object.assign(e, { status: last?.status || 0, tried, routed: true }));
}
export function failText(tried) {
  if (!tried.length) return 'Yönlendiricide kullanılabilir hedef yok: en az bir sağlayıcının anahtarını kaydet ya da yerel bir model ekle.';
  return 'Yönlendirici: hiçbir hedef yanıt vermedi. ' + tried.map((x) => `${x.name}${x.model ? ' · ' + x.model : ''}: ${x.status ? 'HTTP ' + x.status + ', ' : ''}${WHY[x.kind] || x.kind}`).join('; ') + '.';
}

const JUDGE = (answers) => 'Aşağıda aynı soruya farklı yapay zekâ modellerinin cevapları var. Karşılaştır; doğru ve tutarlı kısımları birleştirerek tek, en iyi cevabı yaz. Cevaplar çelişiyorsa bunu açıkça belirt. Cevapları kimin verdiğinden söz etme.\n\n' +
  answers.map((a, i) => `--- Cevap ${i + 1} ---\n${a}`).join('\n\n');
export const REFINE = 'Yukarıdaki taslak cevabı gözden geçir: hataları düzelt, eksikleri tamamla ve son cevabı yaz. Yalnız son cevabı yaz; taslaktan söz etme.';

/**
 * Yönlendirilmiş istek (tek giriş noktası). body: OpenAI gövdesi (messages, stream…).
 *  plan: planRoute sonucu · → tryTargets ile aynı biçim (+ panel: fusion/pipeline'da kullanılanlar)
 */
export async function routeChat({ plan, body, resolve, fetchImpl = fetch, state, now = Date.now, signal, route = '', prep = null }) {
  const common = { resolve, fetchImpl, state, now, signal, route, combo: plan.combo, strategy: plan.strategy, prep };
  if (!plan.multi || plan.targets.length < 2) return tryTargets({ ...common, targets: plan.targets, body });
  const quiet = { ...body, stream: false };
  if (plan.strategy === 'fusion') {
    const panel = plan.targets.slice(0, PANEL_MAX);
    const got = await Promise.allSettled(panel.map((t) => tryTargets({ ...common, targets: [t], body: quiet }).then(async (r) => ({ t: r.target, text: (await readText(r.res)).trim(), tried: r.tried }))));
    const ok = got.filter((g) => g.status === 'fulfilled' && g.value.text).map((g) => g.value);
    const tried = got.flatMap((g) => (g.status === 'fulfilled' ? g.value.tried : g.reason?.tried || []));
    if (signal?.aborted) throw new DOMException('İptal edildi', 'AbortError');
    if (!ok.length) return Promise.reject(Object.assign(new Error(failText(tried)), { status: tried.at(-1)?.status || 0, tried, routed: true }));
    if (ok.length === 1) return { res: jsonRes(ok[0].text), target: ok[0].t, latency: 0, tried, panel: [ok[0].t] };
    const ji = Math.max(0, plan.targets.findIndex((t) => tkey(t) === plan.judge || t.provider === plan.judge));
    const judgeOrder = [plan.targets[ji], ...plan.targets.filter((_, i) => i !== ji)];
    const msgs = [...body.messages.filter((m) => m.role === 'system'), ...body.messages.filter((m) => m.role !== 'system'), { role: 'user', content: JUDGE(ok.map((x) => x.text)) }];
    try {
      const r = await tryTargets({ ...common, targets: judgeOrder, body: { ...body, messages: msgs } });
      return { ...r, tried: [...tried, ...r.tried], panel: ok.map((x) => x.t), judge: r.target };
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
      return { res: jsonRes(ok[0].text), target: ok[0].t, latency: 0, tried: [...tried, ...(e.tried || [])], panel: ok.map((x) => x.t) };
    }
  }
  /* pipeline */
  let draft = '', tried = [], used = [];
  for (let i = 0; i < plan.targets.length; i++) {
    const t = plan.targets[i], last = i === plan.targets.length - 1;
    const msgs = draft ? [...body.messages, { role: 'assistant', content: draft }, { role: 'user', content: REFINE }] : body.messages;
    try {
      const r = await tryTargets({ ...common, targets: [t], body: { ...(last ? body : quiet), messages: msgs } });
      tried = [...tried, ...r.tried]; used.push(r.target);
      if (last) return { ...r, tried, panel: used };
      const text = (await readText(r.res)).trim(); if (text) draft = text;
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
      tried = [...tried, ...(e.tried || [])];
    }
  }
  if (draft) return { res: jsonRes(draft), target: used.at(-1), latency: 0, tried, panel: used };
  return Promise.reject(Object.assign(new Error(failText(tried)), { status: tried.at(-1)?.status || 0, tried, routed: true }));
}

/* ---------------- rapor ---------------- */
/** Kullanım tablosu: hedef başına satırlar (en çok kullanılan önce) ve toplamlar */
export function usageRows(state, prices = {}) {
  const rows = Object.entries(state.stats || {}).map(([k, s]) => {
    const i = k.indexOf('/'); const provider = k.slice(0, i), model = k.slice(i + 1);
    /* istek anında fiyatı bilinmeyen tokenler: fiyat şimdi biliniyorsa bugünkü fiyatla hesaplanır (costLater: tahmin) */
    const later = s.costUnknown && (s.tinU || s.toutU) ? costOf(modelInfo(provider, model, prices), s.tinU, s.toutU) : null;
    return { key: k, provider, model, n: s.n || 0, ok: s.ok || 0, fail: s.fail || 0, rate: s.n ? (s.ok || 0) / s.n : 0, p50: p50(s.lat), p95: p95(s.lat), tin: s.tin || 0, tout: s.tout || 0, cost: (s.cost || 0) + (later || 0), costLater: later != null, costUnknown: !!s.costUnknown && later == null, est: !!s.est, lastErr: s.lastErr || null };
  }).sort((a, b) => b.n - a.n);
  const tot = rows.reduce((t, r) => ({ n: t.n + r.n, ok: t.ok + r.ok, tin: t.tin + r.tin, tout: t.tout + r.tout, cost: t.cost + r.cost }), { n: 0, ok: 0, tin: 0, tout: 0, cost: 0 });
  return { rows, tot, saved: state.saved || 0, today: state.days?.[dayKey(Date.now())] || null };
}

/* ---------------- sohbet: yazılan cümle bir yönlendirici isteği mi? ---------------- */
const RW = String.raw`(yonlendirici|yonlendirme|akilli yonlendirme|class yonlendirici|otomatik yedek|yedekli (sohbet|model)|fallback|omni ?e? ?route ozellik|omni ?e? ?route gibi)`;
const SETUP_V = /\b(kur|kurul|ac|ayarla|ayarlay|baslat|etkinlestir|etkin|olustur|yap|kullan|calistir|istiyorum|aktif)/;
/**
 * → null | { kind: 'setup'|'off'|'status'|'health'|'usage'|'combo-new'|'combos'|'combo-del'|'combo-edit'|'use'|'save'|'terse'|'price'|'prices'|'reset'|'key-add', … }
 *  on: yönlendirici şu an açık mı (yalnız "auto/fast yap" gibi kısa cümleler için)
 */
export function routerIntent(text, { on = false, combos = [] } = {}) {
  const raw = String(text || '').trim();
  if (!raw || raw.length > 300) return null;
  const t = fold(raw.replace(/\//g, ' / '));
  const has = (rx) => rx.test(t);
  const words = t.split(' ').length;
  const asks = /\b(nedir|ne demek|ne ise yarar|neye yarar|nasil calisir|anlat|aciklar misin)\b/.test(t);
  /* fiyat */
  let m = /^(?:fiyat|fiyati)\s+(\S+)\s+([\d.,]+)\s+([\d.,]+)/.exec(raw.toLocaleLowerCase('tr'));
  if (m) return { kind: 'price', model: m[1], in: +m[2].replace(',', '.'), out: +m[3].replace(',', '.') };
  if (/\bfiyat(lari|larini)?\b.*\b(guncelle|getir|yenile|indir|goster|listele)\b/.test(t) && words <= 6) return { kind: 'prices', refresh: /guncelle|getir|yenile|indir/.test(t) };
  /* kullanım raporu */
  if (!asks && (/\b(kullanim|harcama|maliyet|token|istatistik)\w* (rapor|istatistik|ozet|durum)/.test(t) || /\bne kadar (harcadim|token|para)/.test(t) || /\b(yonlendirici|yonlendirme) (raporu|istatistik)/.test(t))) return { kind: 'usage' };
  /* sağlık kontrolü */
  if (/\b(saglayicilari|modelleri|hedefleri) (dene|test et|kontrol et|yokla)\b|\bsaglik kontrol|\bsaglayici sagligi/.test(t)) return { kind: 'health' };
  /* tasarruf ve kısa yanıt */
  if (/\b(kisa yanit|kisa cevap) (kipi|modu)?\s*(ac|kapat|acik|kapali)/.test(t) || /^(kisa yanit|kisa cevap) (kipini|modunu) (ac|kapat)/.test(t)) return { kind: 'terse', on: !/kapat|kapali/.test(t) };
  if (/\b(token )?tasarruf\w*/.test(t) && !asks) {
    const level = /\bguclu|\bsiki|\bmaksimum|\bfazla\b/.test(t) ? 'strong' : /\bhafif|\bnormal|\bbiraz/.test(t) ? 'light' : /\bkapat|\bkapali|\bistemiyorum/.test(t) ? 'off' : '';
    if (words <= 6) return { kind: 'save', level };
  }
  /* zincirler */
  const CW = String.raw`(zincir|kombo|combo|model zinciri|yedek zinciri)`;
  if (new RegExp(String.raw`^(yeni )?${CW}\w* (olustur|kur|yap|ekle|tanimla)`).test(t) || new RegExp(String.raw`^yeni ${CW}\w*$`).test(t)) return { kind: 'combo-new' };
  m = new RegExp(String.raw`^(.+?) ${CW}\w* (sil|kaldir)$`).exec(t) || new RegExp(String.raw`^${CW}\w* (sil|kaldir) (.+)$`).exec(t);
  if (m) { const name = (m[0].startsWith('zincir') || m[0].startsWith('kombo') || m[0].startsWith('combo') ? m[m.length - 1] : m[1]).trim(); return { kind: 'combo-del', name: matchCombo(name, combos) || name }; }
  m = new RegExp(String.raw`^(.+?) ${CW}\w* (duzenle|degistir)$`).exec(t);
  if (m) return { kind: 'combo-edit', name: matchCombo(m[1], combos) || m[1] };
  if (new RegExp(String.raw`^(zincirler|zincirlerim|kombolar|combolar|zincirleri (goster|listele)|zincir listesi)$`).test(t)) return { kind: 'combos' };
  m = new RegExp(String.raw`^(.+?) ${CW}\w* (kullan|ac|sec)$`).exec(t);
  if (m && matchCombo(m[1], combos)) return { kind: 'use', route: matchCombo(m[1], combos) };
  /* yedek anahtar */
  m = /\b(gemini|openai|openrouter|groq|mistral|cerebras|deepseek)\b.*\b(yedek|ikinci|ucuncu|ek|baska bir) anahtar/.exec(t) || /\b(yedek|ikinci|ucuncu|ek) anahtar\w* (ekle|kaydet)/.exec(t);
  if (m && /anahtar/.test(t) && /(ekle|kaydet|gir|yaz)/.test(t)) return { kind: 'key-add', provider: /\b(gemini|openai|openrouter|groq|mistral|cerebras|deepseek)\b/.exec(t)?.[1] || '' };
  /* sıfırla */
  if (/\b(yonlendirici|yonlendirme|devre kesici|soguma|kilit)\w* (sifirla|temizle)/.test(t)) return { kind: 'reset', what: 'health' };
  if (/\b(kullanim|istatistik)\w* (sifirla|temizle)/.test(t)) return { kind: 'reset', what: 'stats' };
  /* rota seç: "auto/fast yap", "yönlendiriciyi ucuz yap" */
  const prof = /\bauto (fast|cheap|coding|smart|free|lkgp)\b/.exec(t)?.[1];
  const named = { hizli: 'fast', ucuz: 'cheap', kodlama: 'coding', akilli: 'smart', ucretsiz: 'free', dengeli: '' };
  if (new RegExp(RW).test(t)) {
    if (/\b(kapat|kapali|durdur|birak|iptal)\b/.test(t) && !asks) return { kind: 'off' };
    if (/\b(durum|durumu|ne durumda|goster)\b/.test(t)) return { kind: 'status' };
    if (prof) return { kind: 'use', route: 'auto/' + prof };
    const nk = Object.keys(named).find((k) => new RegExp(`\\b${k}\\b`).test(t));
    if (nk != null && /\b(yap|olsun|sec|kullan|gec)\b/.test(t)) return { kind: 'use', route: named[nk] ? 'auto/' + named[nk] : 'auto' };
    if (asks && !SETUP_V.test(t)) return null;
    if (SETUP_V.test(t) || words <= 3) return { kind: 'setup' };
    return null;
  }
  if (prof && on && words <= 4) return { kind: 'use', route: 'auto/' + prof };
  if (/^auto$/.test(t) && on) return { kind: 'use', route: 'auto' };
  return null;
}
function matchCombo(name, combos) { const f = fold(name).replace(/\b(adli|isimli|zincir\w*)\b/g, '').trim(); return combos.find((c) => fold(c.name) === f)?.name || ''; }

/** Zincir hedefleri yazıyla: "1 3 2", "groq, gemini", "groq/llama-3.3-70b-versatile, openrouter/x:free"
    opts: [{ provider, model, name }] (numaralı liste) → [{ provider, model }] (sıra korunur, tekrar yok) */
export function parseTargets(text, opts = [], providers = []) {
  const s = String(text || '').trim(); const out = [];
  const add = (t) => { if (t && !out.some((x) => x.provider === t.provider && x.model === t.model)) out.push({ provider: t.provider, model: t.model || '' }); };
  for (const part of s.split(/[\s,;]+|\s+ve\s+/u).filter(Boolean)) {
    if (/^\d{1,2}$/.test(part)) { add(opts[+part - 1]); continue; }
    const sl = part.indexOf('/');
    const p = fold(sl > 0 ? part.slice(0, sl) : part).replace(/\s+/g, '');
    const prov = providers.find((x) => x === p) || ({ google: 'gemini', gpt: 'openai', chatgpt: 'openai', lm: 'lmstudio', lmstudio: 'lmstudio' })[p];
    if (!prov) continue;
    if (sl > 0) add({ provider: prov, model: part.slice(sl + 1) });
    else add(opts.find((o) => o.provider === prov) || { provider: prov, model: '' });
  }
  return out;
}
