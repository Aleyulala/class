/* Cihaz yöneticisi (saf, Node'da sınanır): sohbet komutları, bellek profilleri (yumuşak sınır), boşta model boşaltma planı.
   Tarayıcı NPU/GPU yük yüzdesini vermez; burada yalnız ölçülebilen şeyler hesaplanır:
   - Class'ın bu sekmede açtığı modeller (sohbet modeli, çeviri modeli, görsel modeli), yaklaşık boyutları, son kullanım zamanları.
   - Bellek profili: modellerin toplamı için bir bütçe (yumuşak sınır) ve "şu kadar dakika boşta kalan model boşaltılır" süresi.
   Boşaltma = modeli bellekten atmak; indirilen dosya silinmez, bir dahaki kullanımda önbellekten yeniden açılır. */
import { fold } from './translate-chat.js';

export const MEM_PROFILES = {
  4: { id: '4', label: '4 GB', budgetMb: 1229, idleMin: 3, note: 'Telefon ya da küçük bellekli cihaz: modeller 3 dakika boşta kalınca boşaltılır.' },
  6: { id: '6', label: '6 GB', budgetMb: 2048, idleMin: 5, note: 'Orta bellek: 5 dakika boşta kalan model boşaltılır.' },
  8: { id: '8', label: '8 GB ve üstü', budgetMb: 3584, idleMin: 10, note: 'Geniş bellek: 10 dakika boşta kalan model boşaltılır.' },
};

/** Tarayıcının bildirdiği bellek (navigator.deviceMemory: 2'nin kuvvetine aşağı yuvarlanır; tarayıcıya göre üst sınır 8 ya da daha fazla) → profil.
    6 GB'lık telefon 4 bildirir; bu yüzden telefonda 8 ve üstü bildirilirse 6 GB profili seçilir. Bilinmiyorsa telefonda temkinli (4). */
export function autoProfileId(deviceMemory, mobile = false) {
  const gb = Number(deviceMemory) || 0;
  if (!gb) return mobile ? '4' : '8';
  if (gb <= 4) return '4';
  return mobile ? '6' : '8';
}
/** choice: '4' | '6' | '8' | 'auto' (ya da boş) */
export function memProfile(choice, deviceMemory, mobile = false) {
  const set = MEM_PROFILES[choice] ? String(choice) : '';
  const id = set || autoProfileId(deviceMemory, mobile);
  return { ...MEM_PROFILES[id], auto: !set };
}

/** Boşaltma planı. items: [{ id, name, loaded, busy, pinned, mb, lastUsed }]
    - Meşgul model hiç boşaltılmaz; az önce (1 dk içinde) kullanılan model sınır yüzünden boşaltılmaz.
    - Sabit olmayan (yardımcı) model, profildeki süre kadar boşta kaldıysa boşaltılır.
    - Toplam bütçeyi aşıyorsa en uzun süredir kullanılmayandan başlayarak boşaltılır (sabit model ancak süreyi doldurduysa).
    - force: elle temizlik; meşgul olmayan tüm yardımcı modeller (all: sohbet modeli dahil). */
export function planCleanup(items, prof, now = Date.now(), { force = false, all = false } = {}) {
  const idleMs = (prof?.idleMin || 5) * 60000;
  const live = (items || []).filter((x) => x && x.loaded);
  const cand = live.filter((x) => !x.busy);
  const out = [];
  const add = (x, why) => out.push({ id: x.id, name: x.name, mb: x.mb || 0, why });
  if (force) { for (const x of cand) if (all || !x.pinned) add(x, 'elle'); return out; }
  for (const x of cand) if (!x.pinned && now - (x.lastUsed || 0) >= idleMs) add(x, 'boşta');
  let total = live.reduce((n, x) => n + (x.mb || 0), 0) - out.reduce((n, x) => n + x.mb, 0);
  const rest = cand.filter((x) => !out.some((o) => o.id === x.id)).sort((a, b) => (a.lastUsed || 0) - (b.lastUsed || 0));
  for (const x of rest) {
    if (total <= (prof?.budgetMb || Infinity)) break;
    const idle = now - (x.lastUsed || 0);
    if (idle < 60000) continue;
    if (x.pinned && idle < idleMs) continue;
    add(x, 'sınır'); total -= x.mb || 0;
  }
  return out;
}
/** Açık modellerin toplamı ve bütçe durumu */
export function memTotals(items, prof) {
  const used = (items || []).filter((x) => x && x.loaded).reduce((n, x) => n + (x.mb || 0), 0);
  const budget = prof?.budgetMb || 0;
  return { usedMb: used, budgetMb: budget, over: !!budget && used > budget, pct: budget ? Math.round((used / budget) * 100) : 0 };
}

export function fmtMb(mb) {
  const n = Number(mb) || 0;
  if (n >= 1024) return `${(n / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} GB`;
  return `${Math.max(0, Math.round(n))} MB`;
}
export function agoText(ms) {
  const s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  if (s < 45) return 'az önce';
  const m = Math.round(s / 60); if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60); if (h < 48) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
}

/** Önbellek adreslerini modele göre gruplar: Hugging Face "kullanıcı/depo", yoksa site + klasör. sizes: url → bayt */
export function groupCacheUrls(urls, sizes = {}) {
  const g = new Map();
  for (const u of urls || []) {
    let key = '', host = '';
    const hf = String(u).match(/huggingface\.co\/([^/?#]+\/[^/?#]+)\/resolve\//);
    if (hf) key = hf[1];
    else { try { const x = new URL(u); host = x.host; key = x.host + x.pathname.replace(/\/[^/]*$/, ''); } catch { key = String(u); } }
    const e = g.get(key) || { key, files: 0, bytes: 0, urls: [], hf: !!hf };
    e.files++; e.bytes += Number(sizes[u]) || 0; e.urls.push(u); g.set(key, e);
  }
  return [...g.values()].sort((a, b) => b.bytes - a.bytes);
}

/* ---------- sohbet komutları ---------- */
const STATUS_RX = /^(?:(?:npu|gpu|ram|bellek|cihazim|ekran karti|ekran kartim)\s*(?:yoneticisi|yonetici|durumu|kullanimi|bilgisi|ne durumda|manager)|npu|gpu|ram|bellek|cihazim|cihaz (?:yoneticisi|durumu|bilgisi)|(?:npu|gpu|ekran kartim?)\s+var\s*mi|npu\s*[/,]\s*gpu(?:\s*[/,]\s*ram)?|gpu\s*[/,]\s*npu(?:\s*[/,]\s*ram)?|(?:npu|gpu|ram)\s+manager)$/;
const CLEAN_RX = /^(?:(?:bellegi|ram'?i|hafizayi)\s+(?:temizle|bosalt|rahatlat)|(?:bellek|ram)\s+(?:temizle|temizligi|bosalt)|(?:bosta(?:\s+kalan)?|kullanilmayan|acik)\s+modelleri\s+(?:kapat|bosalt|kaldir|bellekten\s+(?:at|bosalt|cikar))|modelleri\s+(?:bellekten\s+)?(?:bosalt|kapat|at))$/;
const AUTO_RX = /^(?:otomatik\s+(?:bellek\s+)?temizle(?:me|meyi)?|bellek\s+temizligini|otomatik\s+bosaltma(?:yi)?)\s+(ac|kapat|acik|kapali)$/;
const PROF_RX = /^(?:(?:bellek|ram)\s+(?:profili|profilini|siniri|sinirini|limiti|limitini)|(\d)\s*gb\s+(?:profili|profiline|profilini))(?:\s+(?:(\d)\s*gb|otomatik|oto)['’]?\s*(?:ye|ya|e|a)?)?(?:\s+(?:yap|sec|olsun|ayarla|gec))?$/;
const MODELS_RX = /^(?:indirilen|indirdigim|kayitli|onbellekteki)\s+modeller(?:im)?(?:\s+(?:neler|ne kadar yer kapliyor|listesi|goster|listele))?$|^modeller(?:im)?\s+ne\s+kadar\s+yer\s+kapliyor$|^(?:depolama|disk)\s+(?:durumu|kullanimi)$/;

/** "cihaz yöneticisi", "npu", "gpu durumu", "belleği temizle", "bellek profili 6 gb yap", "otomatik temizlemeyi kapat", "indirilen modeller" */
export function devIntent(t) {
  const s = fold(t).replace(/[.!?…]+$/g, '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > 80) return null;
  if (CLEAN_RX.test(s)) return { kind: 'clean' };
  let m = s.match(AUTO_RX); if (m) return { kind: 'auto', on: /^ac/.test(m[1]) };
  m = s.match(PROF_RX);
  if (m) { const v = m[1] || m[2] || (/\b(?:otomatik|oto)\b/.test(s) ? 'auto' : ''); return { kind: 'profile', set: MEM_PROFILES[v] || v === 'auto' ? v : '' }; }
  if (MODELS_RX.test(s)) return { kind: 'models' };
  if (STATUS_RX.test(s)) return { kind: 'status', focus: /npu/.test(s) ? 'npu' : /gpu|ekran/.test(s) ? 'gpu' : /ram|bellek/.test(s) ? 'ram' : '' };
  return null;
}
