/* Model seçimi: Google AI Studio "Model selection" görünümü + Google Edge Gallery özellikleri
   (göreve göre kategoriler, boyut/durum, indir/kullan, ölçüm, kendi GGUF'unu içe aktar).
   Yalnız gerçekten bilinen bilgi gösterilir: fiyat ve çıkış tarihi yalnız sağlayıcı verirse (ör. OpenRouter),
   yetenek etiketleri yalnız doğrulanınca. Canlı ses adayları kaynaklı doğrulama durumuyla, seçilemez biçimde listelenir. */
import { serverLabel, plainModel } from './providers.js';
import { modelFetch, localModels } from './localonly.js';
import { fold, numberOf, pickByText, searchWords, hasWords } from './onboard.js';
import { pctOf, jobText } from './dlqueue.js';

const A = () => window.defterApp;
const SIDE_NAME = { local: 'Ajan', ai: 'Yapay zekâ' };
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'className') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e[k] = v; else if (k === 'value' || k === 'disabled') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return e;
};
const sv = (d, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  search: sv('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 16),
  star: sv('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  copy: sv('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  open: sv('<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'),
  info: sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', 15),
  size: sv('<path d="M4 7h16M4 12h16M4 17h10"/>', 15),
  speed: sv('<path d="M12 14l4-4"/><path d="M3.5 18a9 9 0 1 1 17 0"/>', 15),
  price: sv('<path d="M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/>', 15),
  date: sv('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>', 15),
  spark: sv('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>', 22),
  chip: sv('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>', 22),
  cloud: sv('<path d="M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.5 1.5A3.5 3.5 0 0 1 17.5 18z"/>', 22),
  mic: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', 22),
  bot: sv('<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01"/>', 22),
  media: sv('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>', 22),
  image: sv('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>', 22),
  dl: sv('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>', 16),
  check: sv('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 14),
};
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const FAV = 'class-model-favs', BENCH = 'class-model-bench', VERK = 'class-model-verified';
const isLocal = () => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(location.hostname);
const toast = (t) => A()?.toast?.(t);
const getJSON = async (url, opt = {}) => { const r = await fetch(url, opt); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error?.message || j.error || `HTTP ${r.status}`); return j; };

/* Canlı ses adayları: GOREVLER.md doğrulama matrisiyle aynı bilgiler (kaynaklı). Hiçbiri bu sürümde bağlı değil. */
const LIVE = [
  { name: 'MiniCPM-o 4.5', id: 'openbmb/MiniCPM-o-4_5', url: 'https://huggingface.co/openbmb/MiniCPM-o-4_5', desc: 'Tam çift yönlü ses + görüntü (Omni-Flow), 9B, Apache-2.0. Sesli sohbet yalnız İngilizce ve Çince; Türkçe konuşma yok. llama.cpp ses yolu doğrulanmadı.', badges: ['Tam çift yönlü', 'Türkçe konuşma yok'] },
  { name: 'Haru-4B', id: 'higurashi/Haru-4B', url: 'https://huggingface.co/hyperakrep/Haru-4B', desc: 'Tam çift yönlü konuşma temel modeli (Qwen3.5-4B tabanlı). Asistan değil, talimat izlemez; Türkçe desteği doğrulanmadı.', badges: ['Tam çift yönlü', 'Doğrulanmadı'] },
  { name: 'LFM3-Audio-2B', id: 'LiquidAI/LFM3-Audio-2B', url: 'https://huggingface.co/LiquidAI/LFM3-Audio-2B', desc: '2B ses modeli; 18 dilde konuşma tanıma, sentez ve çeviri. Dil listesi ve Türkçe doğrulanmadı. Lisans: LFM Open License v1.0.', badges: ['Ses giriş/çıkış', 'Doğrulanmadı'] },
  { name: 'Gemma 3n (ses)', id: 'google/gemma-3n', url: 'https://ai.google.dev/gemma/docs/gemma-3n/model_card', desc: 'Ses ve görüntü girişi (≤30 sn klip), yalnız metin çıkışı: çift yönlü değil. Türkçe ses kalitesi doğrulanmadı. Metin modeli olarak Tarayıcı / Yerel listesinde.', badges: ['Yalnız ses girişi', 'Doğrulanmadı'] },
];

const S = { d: null, body: null, card: null, list: null, chips: null, q: null, prog: null, cat: 'featured', side: '', items: [], loading: false, task: '', head: null, shown: 0, view: '', jobs: new Map(), gpuOk: false, webimgHave: false };
/* Sohbetteki kartta liste kendi içinde kaymaz (sohbeti kaydıran parmağı yakalıyordu): ilk STEP model görünür, altta "N model daha göster". */
const STEP = 8;

/* ---------- cihaz: telefon mu bilgisayar mı, ne kadar bellek (tarayıcının bildirdiği kadar) ---------- */
const DEV = (() => {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const short = Math.min(screen.width || innerWidth, screen.height || innerHeight);
  return { phone: coarse && short <= 820, mem: navigator.deviceMemory || 0, gpu: !!navigator.gpu };
})();
const devLine = () => `Bu cihaz: ${DEV.phone ? 'telefon' : 'bilgisayar'} · ${DEV.mem ? `≈${DEV.mem} GB bellek` : 'bellek bilinmiyor'}${DEV.gpu ? ' · WebGPU var' : ''}`;
const sizeGB = (t) => { const m = String(t || '').match(/([\d.,]+)\s*([MG])B/i); return m ? parseFloat(m[1].replace(',', '.')) / (m[2].toUpperCase() === 'M' ? 1024 : 1) : 0; };
/* Tarayıcıda çalışan model bu cihaza sığar mı: telefonda ≈1 GB'a kadar, bilgisayarda belleğin yarısına kadar (kaba sınır) */
function fits(gb) {
  if (!gb) return null;
  const mem = DEV.mem || (DEV.phone ? 4 : 8);
  return gb <= (DEV.phone ? Math.min(1.2, mem * 0.3) : Math.max(1.5, mem * 0.45));
}
const FIT_OK = () => (DEV.phone ? 'Telefonuna uygun' : 'Bilgisayarına uygun');
const fitBadge = (f) => (f === true ? FIT_OK() : f === false ? 'Bu cihaz için ağır' : '');
/* Sağlayıcıya bağlan (sohbette anahtar kartı ya da doğrudan geçiş) */
const connect = (id) => { close(); if (!A()?.connectProvider?.(id)) toast('Bir not defteri aç, sohbete “sağlayıcı seç” yaz.'); };
/* İşe göre yollar: o işi bu uygulamada gerçekten yapan seçenekler (API sağlayıcısı ya da yerel sunucu) */
function routeItems() {
  const C = A()?.CFG || {}; const keyed = (id) => !!(C.apiKeys?.[id] || (C.api?.provider === id && C.api?.key));
  const srv = isLocal() ? 'Bu bilgisayarda yerel sunucu açıkken çalışır.' : 'Class’ı bilgisayarında başlatıcıyla (windows.bat / linux.sh / mac.sh) açınca çalışır.';
  const swap = (id) => (C.api?.provider && C.api.provider !== id ? ' Sağlayıcı değişir: sohbet de bununla çalışır.' : '');
  const cloud = (key, cat, name, id, prov, desc) => ({ key: 'route:' + key, cat, side: 'ai', name, id, icon: IC.cloud, desc: desc + swap(prov), fit: true,
    badges: ['Yapay zekâ', FIT_OK(), C.api?.provider === prov ? 'Bağlı' : keyed(prov) ? 'Anahtar kayıtlı' : ''].filter(Boolean),
    act: C.api?.provider === prov ? null : { label: keyed(prov) ? 'Geç' : 'Bağla', run: () => connect(prov) } });
  const local = (key, cat, name, id, desc) => ({ key: 'route:' + key, cat, side: 'local', name, id, icon: IC.chip, desc: `${desc} ${srv}`, fit: !DEV.phone,
    badges: ['Ajan', 'Yerel sunucu', DEV.phone ? 'Telefonda çalışmaz' : 'Bilgisayarında'] });
  return [
    { ...cloud('gemini-chat', ['chat'], 'Gemini ile sohbet', 'gemini-3.5-flash-lite', 'gemini', 'Çevrimiçi çalışır, cihazı yormaz; telefonda büyük model gücü. Ücretsiz Gemini anahtarı yeter.'), featured: !C.api?.base },
    cloud('gemini-image', ['image'], 'Gemini ile görsel', 'gemini-3.1-flash-image', 'gemini', 'Görseli çevrimiçi üretir; telefonda en kolay yol.'),
    cloud('openai-image', ['image'], 'OpenAI ile görsel', 'gpt-image-1', 'openai', 'OpenAI anahtarıyla çevrimiçi görsel.'),
    local('sd', ['image'], 'Stable Diffusion', 'yerel sunucu · görsel', 'Bilgisayarının GPU’suyla, internetsiz görsel.'),
    cloud('openai-tts', ['audio'], 'OpenAI seslendirme', 'tts-1 · nova / onyx', 'openai', 'Metni iki sesle seslendirir; yazıya dökme için whisper-1.'),
    cloud('groq-stt', ['audio'], 'Groq ile yazıya dök', 'whisper-large-v3-turbo', 'groq', 'Ses kaydını hızlı yazıya döker.'),
    local('audio', ['audio'], 'Türkçe seslendirme + Whisper', 'yerel sunucu · ses', 'Seslendirme ve yazıya dökme bilgisayarında, internetsiz.'),
    local('music', ['music'], 'Müzik üretimi', 'yerel sunucu · müzik', 'Müzik yalnız yerel sunucuyla üretilir.'),
    local('video', ['video'], 'Video üretimi', 'yerel sunucu · video', 'Video yalnız yerel sunucuyla üretilir.'),
  ];
}
const favs = () => new Set(lsGet(FAV, []));
const toggleFav = (id) => { const f = favs(); if (f.has(id)) f.delete(id); else f.add(id); lsSet(FAV, [...f]); };

/* ---------- kaynaklar ---------- */
const busyJob = (j) => !!j && (j.state === 'queued' || j.state === 'downloading');
/* Tarayıcıda çalışan GGUF modelleri: "İndir" arka planda indirir (kartta çubuk), bitince "Kullan" önbellekten açar */
function browserItems() {
  const app = A(); const cur = app?.engine; const last = app?.lastModel?.(); const D = app?.downloads;
  return (app?.presets || []).map((p, i) => {
    const fit = fits(sizeGB(p.note));
    const using = cur?.kind === 'wllama' && cur.label?.includes(p.name.split(' (')[0]) && !p.vision === !/Görür/.test(cur.label || '');
    const jid = D?.job(p.id); const job = jid ? D.get(jid) : null;
    const have = !!D?.presetCached(p.id) || job?.state === 'done'; const busy = busyJob(job);
    return { fit, chat: true,
      key: 'wllama:' + p.file + (p.vision ? ':gorur' : ''), cat: ['chat'], side: 'local', name: p.name.replace(/\s*\(.*\)$/, ''), id: p.file, icon: IC.chip,
      desc: `${p.note}. Ajan olarak tarayıcıda (WebAssembly, GGUF) çalışır; bir kez indirilir, sonra çevrimdışı ve her açılışta kaldığı yerden açılır.`, size: (p.note.match(/≈[\d.,]+\s*[MG]B/) || [''])[0],
      badges: ['Ajan', i === 1 ? 'Önerilen' : '', p.vision ? 'Görür' : '', 'Tarayıcı · GGUF', fitBadge(fit), using ? 'Kullanılıyor' : have ? 'İndirildi' : last?.url?.endsWith('/' + p.file) ? 'Son model' : ''].filter(Boolean),
      link: `https://huggingface.co/${p.repo}`, featured: fit !== false && i <= 3, dl: jid, have, busy,
      act: using || busy ? null : have ? { label: 'Kullan', run: () => D.use(p.id) } : { label: job?.state === 'error' ? 'Yeniden dene' : 'İndir', icon: IC.dl, run: () => D.add(p.id) },
      /* yazıyla seçilince ("1", "gemma 270m"): indir ve kullan */
      pick: using ? null : { label: have ? 'Kullan' : busy ? 'İndiriliyor, bitince açılacak' : 'İndir ve kullan', run: () => D.use(p.id) },
    };
  });
}
/* Tarayıcıda görsel üretimi (WebGPU, Janus-Pro 1B): sunucusuz; ekran kartına ulaşılamayan tarayıcıda seçilemez */
function webImageItems() {
  const D = A()?.downloads; if (!D?.webImage) return [];
  const W = D.webImage; const job = D.get(W.job);
  const have = S.webimgHave || job?.state === 'done'; const busy = busyJob(job);
  const using = have && A()?.CFG?.imgEngine === 'browser'; const ok = S.gpuOk;
  return [{ key: 'webimg', cat: ['image'], side: 'local', name: 'Janus-Pro 1B · tarayıcıda görsel', id: 'onnx-community/Janus-Pro-1B-ONNX', icon: IC.image, fit: ok,
    desc: ok ? 'Görseli bu cihazda, tarayıcının içinde üretir (WebGPU): yerel sunucu, Ollama ya da API anahtarı gerekmez. Bir kez indirilir, sonra internetsiz çalışır. Görsel 384×384 olur. Ağırlıklar: DeepSeek Model License.'
      : 'Görseli tarayıcının içinde üretir ama ekran kartı (WebGPU) gerekir; bu tarayıcı WebGPU ile ekran kartına ulaşamıyor. Güncel Chrome / Edge (telefonda Android Chrome 121+) ile açınca seçilebilir.',
    size: '1 GB’tan büyük', link: 'https://huggingface.co/onnx-community/Janus-Pro-1B-ONNX', featured: ok && !DEV.phone, dl: W.job, have, busy,
    badges: ['Ajan', 'Tarayıcı · WebGPU', ok ? (DEV.phone ? 'Telefonda yavaş olabilir' : FIT_OK()) : 'Bu tarayıcıda çalışmaz', using ? 'Kullanılıyor' : have ? 'İndirildi' : ''].filter(Boolean),
    act: !ok || using || busy ? null : have ? { label: 'Kullan', run: () => W.use() } : { label: job?.state === 'error' ? 'Yeniden dene' : 'İndir', icon: IC.dl, run: () => W.add() },
    pick: !ok || using ? null : { label: have ? 'Kullan' : 'İndir ve kullan', run: () => (have ? W.use() : W.add({ use: true })) },
  }];
}
async function serverItems() {
  if (!isLocal()) return [];
  try {
    const st = await getJSON('/api/llm/status').catch(() => ({}));
    const cur = String(st.settings?.model || '').split(/[\\/]/).pop();
    const ms = localModels((await getJSON('/api/llm/models')).models);
    return ms.map((m) => { const f = typeof m === 'string' ? m : m.filename || m.name; const name = (m.displayName || f).replace(/\.gguf$/i, ''); return {
      key: 'server:' + f, cat: ['chat'], side: 'local', name, id: f, icon: IC.chip, desc: 'Ajan: bu bilgisayarda yerel sunucuda (llama-server, GGUF) çalışır; GPU kullanabilir.', size: m.size || '',
      badges: ['Ajan', 'Yerel sunucu', 'Yüklü', f.split(/[\\/]/).pop() === cur && st.ready && A().engine.kind === 'server' ? 'Kullanılıyor' : ''].filter(Boolean), featured: false,
      act: { label: 'Kullan', run: async () => { toast(`${name} başlatılıyor…`); await window.defterHub.chat.use(name, (t) => toast(t)); } },
    }; });
  } catch { return []; }
}
async function apiItems() {
  const C = A()?.CFG; const base = String(C?.api?.base || '').replace(/\/+$/, ''); if (!base || C?.api?.provider === 'router') return []; /* yönlendiricide model listesi yok: rota sohbetten seçilir */
  const host = (() => { try { return new URL(base).host; } catch { return base; } })();
  const side = 'local';
  try {
    const r = await modelFetch(base + '/models', { headers: C.api.key ? { Authorization: 'Bearer ' + C.api.key } : {} }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json(); const rows = localModels(j.data || j.models).slice(0, 400);
    return rows.map((m) => {
      const id = String(m.id || m.name || '').replace(/^models\//, ''); if (!id) return null;
      const pr = m.pricing && Number(m.pricing.prompt) >= 0 ? m.pricing : null;
      const per = (x) => `$${(Number(x) * 1e6).toFixed(2)}`;
      const cats = ['chat'];
      if (/image|dall-e|imagen|flux|sdxl/i.test(id)) cats.push('image');
      if (/tts|audio|whisper|speech|voice/i.test(id)) cats.push('audio');
      if (/video|veo|sora/i.test(id)) cats.push('video');
      if (/music|lyria/i.test(id)) cats.push('music');
      if (/live|realtime|native-audio/i.test(id)) cats.push('live');
      return {
        key: 'api:' + id, cat: cats, side, name: m.name || m.display_name || m.displayName || id, id, icon: side === 'local' ? IC.chip : IC.cloud,
        desc: m.description ? String(m.description).slice(0, 260) : side === 'local' ? `Ajan: ${host} üzerinden, bu cihazda / yerel ağda çalışır (Ollama / LM Studio).` : `Yapay zekâ: ${host} üzerinden çevrimiçi (OpenAI uyumlu API).`,
        price: pr ? `Girdi: ${per(pr.prompt)} / Çıktı: ${per(pr.completion)} (1M token)` : '',
        date: m.created ? new Date((m.created > 1e12 ? m.created : m.created * 1000)).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
        ctx: m.context_length ? `${Math.round(m.context_length / 1000)}K bağlam` : '',
        badges: [SIDE_NAME[side], side === 'local' ? 'Yerel API' : 'API', C.api.model === id && A().engine.kind === 'openai' ? 'Kullanılıyor' : '', /:free$/.test(id) ? 'Ücretsiz' : '', lsGet(VERK, {})[`openai:${id}`]?.image ? 'Görüntü girişi ✓' : ''].filter(Boolean),
        link: /openrouter\.ai/.test(base) ? `https://openrouter.ai/${id}` : '', featured: C.api.model === id,
        act: { label: 'Kullan', run: () => { C.engine = 'openai'; C.api.model = id; A().saveCfg(); A().setEngine('openai', serverLabel(C.api), C.ctx); toast(`Sohbet artık ${id} ile çalışıyor.`); } },
      };
    }).filter(Boolean);
  } catch (e) { return [{ key: 'api:err', cat: [], side, name: 'API modelleri alınamadı', id: host, icon: IC.cloud, desc: `${host}/models: ${e.message}. Anahtarı ve adresi sohbette denetle: “ayarlarımı göster”, “anahtarımı kaydet”.`, badges: ['Bağlantı yok'] }]; }
}
async function mediaItems() {
  if (!isLocal()) return [];
  const kinds = [['image', 'Görsel', '/api/models'], ['audio', 'Ses (TTS)', '/api/tts/models'], ['audio', 'Yazıya dökme', '/api/speech/models'], ['music', 'Müzik', '/api/music/models'], ['video', 'Video', '/api/video/models']];
  const out = [];
  await Promise.all(kinds.map(async ([cat, label, url]) => {
    try {
      const ms = localModels((await getJSON(url)).models);
      ms.slice(0, 20).forEach((m) => { const id = m.id || m.filename || m.name; out.push({ key: `media:${url}:${id}`, cat: [cat], side: 'local', name: m.name || id, id, icon: IC.media, desc: `${label} stüdyosunun yerel modeli. Sohbete yazarak kullanılır (ör. “${{ image: 'bir kedi resmi çiz', audio: 'seslendir: merhaba', music: 'sakin piyano müziği yap', video: 'gün batımı videosu oluştur' }[cat]}”).`, size: m.size || m.tierLabel || '', badges: ['Ajan', label, m.installed === false ? 'Yüklü değil' : 'Yüklü'], act: { label: 'Stüdyoyu aç', run: () => window.defterHub?.open({ image: 'image', audio: label.startsWith('Yazı') ? 'stt' : 'tts', music: 'music', video: 'video' }[cat]) } }); });
    } catch {}
  }));
  return out;
}
function agentItems() {
  const ps = window.defterAgents?.plugins?.() || [];
  return ps.map((p) => ({ key: 'agent:' + p.id, cat: ['agents'], name: p.name, id: p.id, icon: IC.bot, desc: p.description || '', badges: ['Görev', p.offline ? 'Çevrimdışı' : ''].filter(Boolean),
    act: (p.triggers?.any || [])[0] ? { label: 'Dene', run: () => { const q = document.getElementById('q'); if (q) { q.value = p.triggers.any[0] + ' '; q.dispatchEvent(new Event('input')); } close(); A().setTab?.('chat'); setTimeout(() => q?.focus(), 80); } } : null }));
}
function liveItems() {
  return [
    { key: 'live:modular', cat: ['live', 'audio'], name: 'Modüler sesli sohbet', id: 'whisper → model → ses', icon: IC.mic, featured: true,
      desc: 'Çalışan yol: mikrofon → Whisper (yerel sunucu ya da API) → seçili sohbet modeli → Türkçe ses (Ses stüdyosu / tarayıcı). Söz kesme var; gerçek zamanlı tam çift yönlü değil.', badges: ['Çalışıyor', 'Yarı çift yönlü'],
      act: { label: 'Başlat', run: () => { close(); window.defterVoice?.start(); } } },
    ...LIVE.map((m) => ({ key: 'live:' + m.id, cat: ['live'], name: m.name, id: m.id, icon: IC.mic, desc: m.desc, badges: ['Aday', ...m.badges], link: m.url, act: null })),
  ];
}

/* ---------- ölçüm (Edge Gallery "benchmark"): seçili modelle gerçek istek ---------- */
async function bench(btn) {
  const app = A(); if (!app || ['none', 'demo'].includes(app.engine.kind)) { toast('Önce bir model seç.'); return; }
  btn.disabled = true; btn.textContent = 'Ölçülüyor…'; const t0 = performance.now();
  try {
    const out = await app.complete([{ role: 'user', content: 'Türkçe olarak 1’den 30’a kadar sayıları virgülle yaz.' }], { maxTokens: 96, temperature: 0 });
    const sec = (performance.now() - t0) / 1000; const tok = app.usage?.estimate ? app.usage.estimate(out) : Math.round(String(out).length / 4);
    const all = lsGet(BENCH, {}); all[`${app.engine.kind}:${app.engine.label}`] = { tps: tok / Math.max(sec, 0.01), sec, tok, at: Date.now() }; lsSet(BENCH, all);
    const v = lsGet(VERK, {}); v[`${app.engine.kind}:${app.engine.kind === 'openai' ? (app.CFG.api.model || 'API modeli') : plainModel(app.engine.label)}`] = { text: Date.now(), ms: Math.round(sec * 1000) }; lsSet(VERK, v);
    toast(`≈ ${(tok / Math.max(sec, 0.01)).toFixed(1)} token/sn (${tok} token, ${sec.toFixed(1)} sn)`);
  } catch (e) { toast('Ölçüm başarısız: ' + (e.message || e)); }
  render();
}

/* Görüntü girişi testi (Edge Gallery "Ask Image" için ön koşul): bilinen bir sayı çizilir, model okursa doğrulanır */
async function visionTest(btn) {
  const app = A(); if (app?.engine.kind !== 'openai') { toast('Görüntü girişi testi yalnız API modellerinde yapılır.'); return; }
  btn.disabled = true; btn.textContent = 'Test ediliyor…';
  try {
    const c = document.createElement('canvas'); c.width = 240; c.height = 120; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 240, 120); x.fillStyle = '#000'; x.font = 'bold 84px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('73', 120, 64);
    const out = await app.complete([{ role: 'user', content: [{ type: 'text', text: 'Bu görselde yazan sayıyı yalnızca rakamlarla yaz.' }, { type: 'image_url', image_url: { url: c.toDataURL('image/png') } }] }], { maxTokens: 16, temperature: 0 });
    const key = `openai:${app.CFG.api.model || 'API modeli'}`; const v = lsGet(VERK, {});
    if (/\b73\b/.test(String(out))) { v[key] = { ...(v[key] || {}), image: Date.now() }; lsSet(VERK, v); toast('Görüntü girişi doğrulandı: görseller bu modele gönderilecek.'); }
    else { if (v[key]) { delete v[key].image; lsSet(VERK, v); } toast(`Model görseli okuyamadı (“${String(out).slice(0, 40)}”); görüntü girişi doğrulanmadı.`); }
  } catch (e) { toast('Görüntü girişi desteklenmiyor ya da hata: ' + (e.message || e)); }
  load();
}

/* ---------- arayüz ---------- */
const CATS = [['dl', 'İndirmeler'], ['all', 'Tümü'], ['featured', 'Öne çıkan'], ['chat', 'Sohbet'], ['gemma', 'Gemma'], ['live', 'Canlı'], ['image', 'Görsel'], ['video', 'Video'], ['audio', 'Ses'], ['music', 'Müzik'], ['agents', 'Görevler']];
/* Taraf: ajan = yerel (tarayıcıdaki GGUF, yerel sunucu, Ollama / LM Studio); yapay zekâ = çevrimiçi API. Kategoriyle birlikte süzer. */
const SIDES = [['', 'Hepsi', 'Ajan ve yapay zekâ'], ['local', 'Ajan', 'Yerel: GGUF (tarayıcı), yerel sunucu, Ollama / LM Studio — görsel, yazı ya da ses'], ['ai', 'Yapay zekâ', 'Çevrimiçi: Gemini, OpenAI, OpenRouter, Groq…']];
/* İndirme kutusu: çubuk, yüzde / boyut / kalan süre, Durdur. İndirme sürerken her yüzde değişiminde yalnız bu kutu güncellenir. */
function paintDl(box, j) {
  const p = pctOf(j); const stop = box.querySelector('.msDlX');
  box.dataset.state = j.state; box.dataset.total = j.total ? '1' : '';
  box.querySelector('.msDlFill').style.width = (j.state === 'queued' || j.state === 'cancelled' ? 0 : p) + '%';
  box.querySelector('.msDlTrack').setAttribute('aria-valuenow', String(p));
  box.querySelector('.msDlT').textContent = jobText(j);
  stop.hidden = !(j.state === 'queued' || (j.state === 'downloading' && j.cancelable));
}
function dlBox(it) {
  const D = A()?.downloads; const j = it.dl && D?.get(it.dl); if (!j) return null;
  const track = el('div', { className: 'msDlTrack', role: 'progressbar', 'aria-label': `${it.name} indirme`, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, el('i', { className: 'msDlFill' }));
  const box = el('div', { className: 'msDl', 'data-dl': j.id },
    track,
    el('div', { className: 'msDlRow' }, el('span', { className: 'msDlT' }),
      el('button', { type: 'button', className: 'msDlX', text: 'Durdur', onclick: () => D.cancel(j.id) })));
  paintDl(box, j);
  return box;
}
const STATUS = new Set(['Kullanılıyor', 'İndirildi']);
function card(it, i) {
  const f = favs().has(it.key);
  const bm = lsGet(BENCH, {}); const app = A(); const curKey = app ? `${app.engine.kind}:${app.engine.label}` : '';
  const isCur = (it.badges || []).includes('Kullanılıyor');
  const b = isCur && it.chat ? bm[curKey] : null;
  const tags = (it.badges || []).filter((x) => !STATUS.has(x));
  const status = isCur ? 'Kullanılıyor' : (it.badges || []).includes('İndirildi') && !it.busy ? 'İndirildi' : '';
  const sub = [it.size, it.ctx].filter(Boolean).join(' · ');
  return el('article', { className: 'msCard' + (isCur ? ' on' : '') + (it.side ? ' sd-' + it.side : ''), 'data-key': it.key },
    el('div', { className: 'msTop' },
      el('span', { className: 'msIc', html: it.icon || IC.spark }),
      el('div', { className: 'msName' },
        el('div', { className: 'msT' }, S.card?.alive() ? el('span', { className: 'msNo', 'aria-hidden': 'true', text: String(i + 1) }) : null, el('b', { text: it.name })),
        el('div', { className: 'msSub' }, el('code', { text: it.id, title: it.id }), sub ? el('span', { className: 'msSz', text: sub }) : null)),
      el('div', { className: 'msActs' },
        el('button', { type: 'button', className: 'msA' + (f ? ' on' : ''), title: f ? 'Yıldızı kaldır' : 'Yıldızla', 'aria-label': 'Yıldızla', 'aria-pressed': String(f), html: IC.star, onclick: () => { toggleFav(it.key); render(); } }),
        el('button', { type: 'button', className: 'msA', title: 'Kimliği kopyala', 'aria-label': 'Kimliği kopyala', html: IC.copy, onclick: async () => { try { await navigator.clipboard.writeText(it.id); toast('Kopyalandı: ' + it.id); } catch { toast(it.id); } } }),
        it.link ? el('a', { className: 'msA', href: it.link, target: '_blank', rel: 'noopener noreferrer', title: 'Model sayfası', 'aria-label': 'Model sayfası', html: IC.open }) : null)),
    tags.length ? el('div', { className: 'msTags' }, ...tags.map((x) => el('span', { className: 'msB' + (x === 'Ajan' ? ' sdL' : x === 'Yapay zekâ' ? ' sdA' : /Çalışıyor|Yüklü$|Önerilen|✓|uygun|Bağlı$|Son model/.test(x) ? ' ok' : /Doğrulanmadı|yok|Bağlantı|ağır|çalışmaz|yavaş/.test(x) ? ' warn' : ''), text: x }))) : null,
    it.desc ? el('p', { className: 'msD', text: it.desc }) : null,
    it.price ? el('p', { className: 'msL' }, el('span', { html: IC.price }), el('span', { text: it.price })) : null,
    it.date ? el('p', { className: 'msL' }, el('span', { html: IC.date }), el('span', { text: 'Çıkış: ' + it.date })) : null,
    b ? el('p', { className: 'msL' }, el('span', { html: IC.speed }), el('span', { text: `≈ ${b.tps.toFixed(1)} token/sn · ${b.tok} token ${b.sec.toFixed(1)} sn (bu cihazda ölçüldü)` })) : null,
    dlBox(it),
    it.act || status || (isCur && it.chat) ? el('div', { className: 'msRow' },
      status ? el('span', { className: 'msSt' + (isCur ? ' on' : '') }, el('span', { html: IC.check }), el('span', { text: status })) : null,
      it.act ? el('button', { type: 'button', className: 'btn primary sm msGo', onclick: async (e) => { e.currentTarget.disabled = true; try { await it.act.run(); } catch (er) { toast(er.message || String(er)); } refreshLocal(); } }, it.act.icon ? el('span', { className: 'msGoI', html: it.act.icon }) : null, el('span', { text: it.act.label })) : null,
      isCur && it.chat ? el('button', { type: 'button', className: 'btn sm', text: 'Hızı ölç', onclick: (e) => bench(e.currentTarget) }) : null,
      isCur && it.chat && A()?.engine.kind === 'openai' ? el('button', { type: 'button', className: 'btn sm', text: 'Görüntü girişini test et', onclick: (e) => visionTest(e.currentTarget) }) : null) : null);
}
/* cihaza uygun olan önde, ağır olan sonda; API listesi araya karışmasın diye yollar ve tarayıcı modelleri ondan önce */
const rank = (it) => (it.fit === true ? 2 : it.fit === false ? -1 : 0) + ((it.badges || []).includes('Önerilen') ? 1 : 0) + (String(it.key).startsWith('api:') ? -0.5 : 0);
/* İndirmeler süzgecinde: inenler önde, sonra sıradakiler, hatalılar, bitenler; aynı durumda basılma sırası */
const DL_ORDER = { downloading: 0, queued: 1, error: 2, cancelled: 3, done: 4 };
function dlSort(a, b) {
  const D = A()?.downloads; const L = D?.list?.() || []; const ja = D?.get(a.dl), jb = D?.get(b.dl);
  return ((DL_ORDER[ja?.state] ?? 9) - (DL_ORDER[jb?.state] ?? 9)) || (L.indexOf(ja) - L.indexOf(jb));
}
function filtered() {
  const ws = fold(S.q.value).split(' ').filter(Boolean); const f = favs();
  const rows = S.items.filter((it) => {
    if (S.cat === 'featured' && !(it.featured || f.has(it.key) || (it.badges || []).includes('Kullanılıyor'))) return false;
    if (S.cat === 'fav' && !f.has(it.key)) return false;
    if (S.cat === 'dl' && !(it.dl && A()?.downloads?.get(it.dl))) return false;
    if (S.cat === 'gemma' && !/gemma/i.test(it.name + it.id)) return false;
    if (S.side && it.side !== S.side) return false;
    if (!['all', 'featured', 'fav', 'gemma', 'dl'].includes(S.cat) && !(it.cat || []).includes(S.cat)) return false;
    return !ws.length || hasWords(`${it.name} ${it.id} ${it.desc}`, ws); /* Türkçe harf ve ek fark etmez: "gemmayı" → Gemma */
  });
  if (S.cat === 'dl') return rows.sort(dlSort);
  return rows.sort((a, b) => (f.has(b.key) - f.has(a.key)) || ((b.badges || []).includes('Kullanılıyor') - (a.badges || []).includes('Kullanılıyor'))
    || (rank(b) - rank(a)));
}
const dlCount = () => (A()?.downloads?.list?.() || []).filter((j) => j.state !== 'removed').length;
function render() {
  if (!S.body) return;
  const f = favs();
  S.chips.replaceChildren(
    el('button', { type: 'button', className: 'msChip msCount' + (S.cat === 'fav' ? ' on' : ''), title: 'Yıldızlılar', 'aria-label': `Yıldızlılar (${f.size})`, 'aria-pressed': String(S.cat === 'fav'), onclick: () => { S.cat = 'fav'; render(); } }, el('i', { 'aria-hidden': 'true', html: IC.star }), el('span', { text: String(f.size) })),
    ...CATS.filter(([id]) => id !== 'dl' || dlCount() || S.cat === 'dl').map(([id, label]) => el('button', { type: 'button', className: 'msChip' + (S.cat === id ? ' on' : '') + (id === 'dl' ? ' msDlChip' : ''), 'aria-pressed': String(S.cat === id), text: id === 'dl' ? `${label} (${dlCount()})` : label, onclick: () => { S.cat = id; render(); } })));
  const rows = filtered();
  const inChat = !!S.card?.alive();
  const view = `${S.cat}|${S.side}|${S.q.value}`; if (view !== S.view) { S.view = view; S.shown = STEP; } /* süzgeç değişince baştan */
  const vis = inChat ? rows.slice(0, S.shown) : rows; const rest = rows.length - vis.length;
  const what = S.side ? SIDE_NAME[S.side].toLocaleLowerCase('tr') : 'model';
  S.head.replaceChildren(el('b', { text: S.task ? `${S.task} için ${what} seç` : 'Model seçimi' }), el('small', { text: `${devLine()} — ${DEV.phone ? 'telefonuna' : 'bilgisayarına'} uygun olanlar önde.` }),
    S.card?.alive() ? el('small', { className: 'msHint', text: 'Numarasını ya da adını yazman yeter: “1”, “gemma 270m”, “önerilen”. “ajan”, “yapay zekâ”, “görsel”, “hepsi” listeyi değiştirir; “kapat” kapatır.' }) : null,
    el('div', { className: 'msSide', role: 'group', 'aria-label': 'Kim yapsın' }, ...SIDES.map(([id, label, tip]) => el('button', { type: 'button', className: 'msSideB' + (S.side === id ? ' on' : ''), 'aria-pressed': String(S.side === id), title: tip, text: label, onclick: () => { S.side = id; render(); } }))));
  S.list.replaceChildren(...(S.loading ? [el('p', { className: 'msEmpty', text: 'Modeller yükleniyor…' })] : []),
    ...vis.map((it, i) => card(it, i)),
    rest > 0 ? el('button', { type: 'button', className: 'msMore', text: `${Math.min(rest, 12)} model daha göster (${rest} kaldı)`, onclick: () => { S.shown += 12; render(); } }) : null,
    inChat && S.shown > STEP && !rest && rows.length > STEP ? el('button', { type: 'button', className: 'msMore', text: 'Daralt', onclick: () => { S.shown = STEP; render(); S.card?.show(); } }) : null,
    ...(!S.loading && !rows.length ? [el('p', { className: 'msEmpty', text: S.cat === 'fav' ? 'Henüz yıldızlı model yok.' : S.cat === 'dl' ? 'Henüz indirme yok. Bir modelin “İndir” düğmesine bas; birkaç model birden inebilir.' : S.side ? `Bu kategoride ${SIDE_NAME[S.side].toLocaleLowerCase('tr')} yok.` : 'Bu kategoride model yok.' })] : []),
    el('div', { className: 'msFoot' },
      el('button', { type: 'button', className: 'btn sm', text: 'Kendi GGUF dosyamı içe aktar', onclick: () => { close(); A().openModel?.(); setTimeout(() => { const d = document.querySelector('#modelDlg details'); if (d) d.open = true; document.getElementById('ggufFile')?.focus(); }, 80); } }),
      el('button', { type: 'button', className: 'btn sm', text: 'API sağlayıcısı ekle', onclick: () => { close(); if (!A().pickProvider?.()) toast('Bir not defteri aç, sohbete “sağlayıcı seç” yaz.'); } })));
}
/* indirilmiş modeller (tarayıcı önbelleği) ve ekran kartı (WebGPU) — kartlarda "İndirildi" / "Bu tarayıcıda çalışmaz" için */
async function prepLocal() {
  const D = A()?.downloads; if (!D) return;
  await Promise.all([D.cached(true).catch(() => null), (async () => { try { const wi = navigator.gpu ? await import('./webimage.js') : null; S.gpuOk = !!(wi && (await wi.webImageReady())); } catch { S.gpuOk = false; } })(),
    (async () => { try { S.webimgHave = !!(await D.webImage?.cached?.()); } catch { S.webimgHave = false; } })()]);
}
/* İndirme durumu değişince (sıraya girdi, başladı, bitti, hata) tarayıcı kartları yeniden çizilir; yalnız yüzde değişince sadece çubuk */
function onJob(j) {
  if (!S.body) return;
  const prev = S.jobs.get(j.id); S.jobs.set(j.id, j.state);
  if (prev === j.state) { S.list?.querySelectorAll(`[data-dl="${CSS.escape(j.id)}"]`).forEach((n) => paintDl(n, j)); return; }
  if (isOpen()) refreshLocal();
}
/* tarayıcıdaki modellerin kartları (indirme durumu, "Kullanılıyor") yeniden kurulur; liste sırası ve öteki kartlar değişmez */
function refreshLocal() {
  const fresh = new Map([...browserItems(), ...webImageItems()].map((it) => [it.key, it]));
  S.items = S.items.map((it) => fresh.get(it.key) || it);
  render();
}
function load() {
  S.loading = true; render();
  return (S.loadP = (async () => {
    await prepLocal();
    const parts = await Promise.all([routeItems(), browserItems(), webImageItems(), serverItems(), apiItems(), mediaItems(), agentItems(), liveItems()].map((p) => Promise.resolve(p).catch(() => [])));
    S.items = parts.flat(); S.loading = false; render();
  })());
}
function build() {
  if (S.body) return;
  S.q = el('input', { type: 'search', className: 'msQ', placeholder: 'Model ya da ajan ara', 'aria-label': 'Model ya da ajan ara' });
  S.q.oninput = () => render();
  S.chips = el('div', { className: 'msChips', role: 'toolbar', 'aria-label': 'Kategoriler' });
  /* Kategoriler tek satır: fareyle tutup yana sürükleyerek, tekerlekle ya da dokunarak kaydırılır; sürükleme tıklama sayılmaz */
  { let x0 = 0, s0 = 0, id = null, moved = false;
    S.chips.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; id = e.pointerId; x0 = e.clientX; s0 = S.chips.scrollLeft; moved = false; });
    S.chips.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const dx = e.clientX - x0; if (!moved && Math.abs(dx) > 4) { moved = true; S.chips.setPointerCapture(id); S.chips.classList.add('drag'); } if (moved) S.chips.scrollLeft = s0 - dx; });
    const end = (e) => { if (e.pointerId !== id) return; id = null; S.chips.classList.remove('drag'); };
    S.chips.addEventListener('pointerup', end); S.chips.addEventListener('pointercancel', end);
    S.chips.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    S.chips.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && S.chips.scrollWidth > S.chips.clientWidth) { S.chips.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); }
  S.list = el('div', { className: 'msList' });
  S.head = el('div', { className: 'msH msTask' });
  /* İndirme ilerlemesi (tarayıcı modeli): pencere açılmadan bu kutunun içinde görünür */
  const fill = el('i'); const ptx = el('span', { className: 'msPt' });
  S.prog = el('div', { className: 'msProg', role: 'status', 'aria-live': 'polite', hidden: '' }, el('div', { className: 'msPb' }, fill), ptx);
  S.prog.set = (text, pct) => { S.prog.hidden = !text; ptx.textContent = text || ''; if (pct != null) fill.style.width = pct + '%'; };
  S.body = el('div', { className: 'msBody' }, S.head, S.prog, el('div', { className: 'msSearch', role: 'search' }, el('span', { className: 'msSi', html: IC.search }), S.q), S.chips, S.list);
  /* Tarayıcı modeli indirilirken app.js ilerlemeyi buraya bildirir */
  A()?.onModelLoad?.((text, pct, done) => { S.prog.set(done && text === 'Hazır.' ? '' : text, pct); if (done && S.card?.alive()) load(); });
  A()?.downloads?.on?.((j) => onJob(j));
}
/* Not defteri açık değilse (ana sayfa) eski tam ekran pencere kullanılır */
function dialog() {
  if (S.d) return S.d;
  const d = el('dialog', { className: 'fs set msDlg', id: 'modelsDlg', 'data-title': '#Model seçimi', 'aria-label': 'Model seçimi' });
  const bar = el('div', { className: 'fsBar' }, el('b', { text: '#Model seçimi' }), el('button', { type: 'button', title: 'Kapat (Esc)', 'aria-label': 'Kapat (Esc)', html: sv('<path d="M18 6 6 18M6 6l12 12"/>'), onclick: () => close() }));
  d.append(el('div', { className: 'dlg msWrap' }), bar); document.body.append(d);
  d.addEventListener('click', (e) => { if (e.target === d) close(); });
  return (S.d = d);
}
function close() { const c = S.card; S.card = null; c?.drop(); if (S.d?.open) S.d.close(); }
const isOpen = () => !!(S.card?.alive() || S.d?.open);
/** Model seçimi (sohbette kart, not defteri yoksa pencere); cat verilirse o işin kategorisinde, task verilirse başlıkta "X için model seç" yazar;
    side ('local' ajan / 'ai' yapay zekâ) verilirse yalnız o taraf gösterilir (üstteki düğmelerle değişir). */
export function open(cat, { task = '', side = '' } = {}) {
  build(); S.cat = cat || 'featured'; S.task = task; S.side = side || ''; S.q.value = '';
  const inChat = S.card?.alive() ? S.card.show() : (S.card = A()?.modelPickCard?.(S.body, () => { S.card = null; }) || null);
  if (!inChat) { S.card = null; const d = dialog(); d.querySelector('.msWrap').append(S.body); if (!d.open) d.showModal(); }
  else if (S.d?.open) S.d.close();
  load(); setTimeout(() => { if (!DEV.phone && !inChat) S.q.focus(); }, 60);
}
/* ---------- sohbette yazıyla seçim ----------
   Kart sohbetteyken yazılan cevap: numara ("2", "ikinci"), ad ("gemma 270m"), "önerilen" / "sen seç",
   taraf ("ajan", "yapay zekâ"), kategori ("görsel", "ses"…), "hepsi", "kapat". Anlaşılmayan yazı null döner ve sohbete gider. */
const inChat = () => !!S.card?.alive();
const listText = (rows) => rows.slice(0, 8).map((it, i) => `${i + 1}. ${it.name}${it.size ? ` (${it.size.replace(/^≈\s*/, '≈')})` : ''}`).join('\n') + (rows.length > 8 ? `\n… ve ${rows.length - 8} tane daha (kartta)` : '');
function choose(it) {
  if ((it.badges || []).includes('Kullanılıyor')) return `**${it.name}** zaten kullanılıyor.`;
  if (it.busy && it.pick) { setTimeout(() => { it.pick.run(); }, 30); return `**${it.name}** zaten iniyor; bitince açılacak.`; }
  const act = it.pick || it.act;
  if (!act) return `**${it.name}** buradan seçilemiyor: ${it.desc || 'bilgi kartı'}`;
  /* cevap önce sohbete yazılsın, iş (indirme, anahtar kartı) sonra başlasın */
  setTimeout(async () => { try { await act.run(); } catch (e) { toast(e.message || String(e)); } if (S.card?.alive()) refreshLocal(); }, 30);
  return `**${it.name}** seçildi — ${act.label.toLocaleLowerCase('tr')}…`;
}
const viewNote = (what) => { const rows = filtered(); return rows.length ? `${what} (${rows.length}):\n${listText(rows)}\n\nNumarasını ya da adını yaz.` : `${what}: bu süzgeçte model yok. “hepsi” yaz.`; };
async function answer(text) {
  if (!inChat()) return null;
  const t = fold(text); if (!t || t.length > 80) return null;
  if (/^(kapat|vazgec|iptal|bosver|model secme|simdi degil|sonra)$/.test(t)) { close(); return 'Model seçimi kapatıldı. İstediğinde “model seç” yaz.'; }
  if (S.loading) await S.loadP?.catch(() => {});
  if (!inChat()) return null;
  if (/^(ajan(lar)?|yerel|cevrimdisi|bu cihazda)$/.test(t)) { S.side = 'local'; render(); return viewNote('Ajanlar (yerel)'); }
  if (/^(yapay zeka|cevrimici|online|api|bulut)$/.test(t)) { S.side = 'ai'; render(); return viewNote('Yapay zekâ (çevrimiçi)'); }
  if (/^(hepsi|tumu|hepsini goster|tumunu goster|hepsini|tum modeller)$/.test(t)) { S.side = ''; S.cat = 'all'; S.q.value = ''; render(); return viewNote('Bütün modeller'); }
  const cat = CATS.find(([id, label]) => id !== 'all' && (fold(label) === t || fold(label) + ' modelleri' === t));
  if (cat) { S.cat = cat[0]; S.q.value = ''; render(); return viewNote(`${cat[1]} modelleri`); }
  const n = numberOf(text);
  if (n) { const rows = filtered(); const it = rows[n - 1]; return it ? choose(it) : `Listede ${rows.length} model var; 1–${rows.length} arası bir numara yaz.`; }
  if (/^(onerilen(i)?|onerilen model|sen sec|sen karar ver|fark etmez|farketmez|en uygun(u)?|uygun olan(i)?)$/.test(t)) {
    const rows = filtered().filter((x) => (x.pick || x.act) && x.fit !== false);
    const it = rows.find((x) => (x.badges || []).includes('Önerilen')) || rows.find((x) => x.fit === true) || rows[0];
    return it ? choose(it) : 'Bu listede önerebileceğim model yok; “hepsi” yaz.';
  }
  const view = filtered().filter((x) => x.pick || x.act);
  let r = pickByText(view, text); if (r.kind === 'none') r = pickByText(S.items.filter((x) => x.pick || x.act), text);
  if (r.kind === 'one') return choose(r.item);
  if (r.kind === 'many') { S.cat = 'all'; S.side = ''; S.q.value = searchWords(text).join(' '); render(); return viewNote(`“${S.q.value}” için birden çok model var`); }
  return null;
}
/** Yalnız adla seçim (ilk açılışta "gemma 270m" gibi): tek model bulunursa seçer, yoksa null — liste değişmez. */
async function pick(text) {
  if (!inChat()) return null;
  await S.loadP?.catch(() => {});
  const items = S.items.filter((x) => (x.pick || x.act) && x.side === 'local');
  /* "bu cihazda gemma 270m": hiçbir modelde geçmeyen sözler ("cihazda") atılır, kalanla aranır */
  const ws = searchWords(text).filter((w) => items.some((it) => hasWords(`${it.name} ${it.id}`, [w])));
  const r = ws.length ? pickByText(items, ws.join(' ')) : { kind: 'none' };
  return r.kind === 'one' ? choose(r.item) : null;
}
window.defterModels = { open, close, isOpen, inChat, answer, pick, reload: load, device: () => ({ ...DEV }), fits };
/* Sohbet kutusundaki "Model" düğmesi bu ekranı açar (alttaki "API sağlayıcısı ekle" sohbette sağlayıcı kartını açar).
   settings.js düğmeye sonradan kendi işleyicisini bağladığı için tıklama belge düzeyinde, yakalama aşamasında alınır. */
document.addEventListener('click', async (e) => {
  if (!e.target?.closest?.('#tuneBtn')) return;
  e.preventDefault(); e.stopPropagation();
  if (!A()?.current?.()) await A()?.room?.();
  open();
}, true);
