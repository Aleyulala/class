/* Sohbette Ayarlar — saf parça (Node'da sınanır). Kart: setchat-ui.js.
   Ayarlar düğmesi kalktı; "ayarlar" yazınca (ya da komut şeridinden) sohbette adım adım kart açılır:
   bölüm → ayar → değer. Her adımda numara, ad ya da kısa cümle ("tema koyu", "yazı boyutu büyük") yeter. */
import { fold } from './translate-chat.js';
import { plainOrder } from './appcmd.js';

/** Uygulama sürümü (Hakkında). version.json ile aynı olmalı — Node testi denetler. */
export const CLASS_VER = '2.1.32';

export const SECTIONS = [
  { id: 'look', label: 'Görünüm', sub: 'tema, yazı boyutu, animasyonlar', say: ['gorunum', 'gorunus', 'tema ayarlari', 'gorunum ayarlari'] },
  { id: 'engine', label: 'Yapay zekâ motoru', sub: 'model, API sağlayıcısı, yerel sunucu', say: ['motor', 'yapay zeka', 'yapay zeka motoru', 'model ayarlari', 'motor ayarlari', 'yapay zeka ayarlari'] },
  { id: 'chat', label: 'Sohbet', sub: 'yaratıcılık, cevap uzunluğu, ek talimat', say: ['sohbet', 'sohbet ayarlari', 'cevap ayarlari'] },
  { id: 'data', label: 'Veri ve yedek', sub: 'yedek indir / yükle, depolama, silme', say: ['veri', 'yedek', 'veri ve yedek', 'yedek ayarlari', 'veri ayarlari', 'depolama', 'depolama ayarlari'] },
  { id: 'about', label: 'Hakkında ve cihaz', sub: 'sürüm, uygulama olarak kur, tanılama', say: ['hakkinda', 'cihaz', 'surum', 'tanilama', 'cihaz bilgisi', 'hakkinda ve cihaz'] },
];

const norm = (s) => fold(s).replace(/[^\p{L}\p{N}.,]+/gu, ' ').replace(/\s+/g, ' ').trim();
const OPEN = '(?:\\s+(?:ac|acar misin|goster|menusu|sayfasi|ekrani|bolumu|degistir|duzenle))?';

/** "ayarlar", "ayarları aç", "görünüm ayarları", "veri ve yedek" … → { section: '' | id } ; değilse null */
export function settingsIntent(t) {
  const s = norm(t).replace(/[.,]+$/g, '').trim(); if (!s || s.length > 40) return null;
  if (new RegExp(`^(?:ayarlar|ayarlari|ayarlara git|ayar menusu|ayarlar menusu|tercihler|secenekler)${OPEN}$`).test(s)) return { section: '' };
  const m = s.match(new RegExp(`^(.+?)\\s+ayarlari${OPEN}$`));
  const head = m ? m[1] : s;
  for (const sec of SECTIONS) {
    if (m && sec.say.some((w) => w === head || w === `${head} ayarlari`)) return { section: sec.id };
    if (!m && sec.say.some((w) => w === s && (w.includes(' ') || /^(gorunum|hakkinda|tanilama)$/.test(w)))) return { section: sec.id };
  }
  return null;
}

/** Sayı: "0,5", "0.7", "1200 token" → sayı (aralıkta değilse null) */
export function numIn(t, min, max) {
  const m = String(t || '').match(/-?\d+(?:[.,]\d+)?/); if (!m) return null;
  const n = Number(m[0].replace(',', '.')); return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/* ayar cümlesindeki dolgu sözcükleri ("tema koyu olsun", "yazı boyutunu büyük yap lütfen") */
const FILL = new Set(['yap', 'yapalim', 'yapar', 'misin', 'olsun', 'olacak', 'ayarla', 'ayari', 'ayarini', 'sec', 'hale', 'getir', 'olarak', 'lutfen', 'bunu', 'su', 'ile', 'da', 'de', 'mi', 'mu', 'simdi', 'artik', 'degistir', 'degeri', 'deger', 'bir', 've', 'icin', 'olmali', 'gecir', 'gec']);
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* sözcük başından eşleşir; Türkçe ek payı ("temayı", "animasyonları", "boyutunu") için sonda en çok 4 harf */
const hit = (s, w) => { const m = s.match(new RegExp(` (${esc(w)}\\p{L}{0,4}) `, 'u')); return m ? m[1] : ''; };
export const normSet = norm;

/** Cümlede hangi ayar ve hangi değer? items: [{ id, label, say, choices: [[v, label, say[]]], num?: [min, max] }]
    → { item, choice, left } ; ayar yoksa null. En uzun eşleşen ayar adı ve en uzun eşleşen değer kazanır.
    left: ayar adı ve değer dışında kalan (dolgu olmayan) sözcük sayısı — sohbet cümlesini ayar sanmamak için. */
export function findSetting(t, items) {
  const s = ` ${norm(t)} `; let best = null;
  for (const it of items) {
    for (const w of [it.label, ...(it.say || [])].map(norm).filter(Boolean)) {
      const m = hit(s, w); if (m && (!best || w.length > best.w.length)) best = { it, w, m };
    }
  }
  if (!best) return null;
  let rest = s.replace(` ${best.m} `, ' ');
  let choice = null, used = '', wl = 0;
  for (const c of best.it.choices || []) {
    for (const w of [c[1], ...(c[2] || [])].map(norm).filter(Boolean)) { const m = hit(rest, w); if (m && w.length > wl) { choice = c; used = m; wl = w.length; } }
  }
  if (!choice && best.it.num) {
    const m = rest.match(/-?\d+(?:[.,]\d+)?/); const n = numIn(rest, best.it.num[0], best.it.num[1]);
    if (n != null) { choice = [n, String(n).replace('.', ','), []]; used = m[0]; }
  }
  if (!choice && best.it.step) { const m = / (artir|arttir|yukselt|azalt|dusur) /.exec(rest); if (m) { const v = best.it.step(/^[ay]r?[tu]/.test(m[1]) ? 1 : -1); choice = [v, String(v).replace('.', ','), []]; used = m[1]; } } /* "yaratıcılığı artır": bugünkü değerden bir basamak */
  if (used) rest = rest.replace(used, ' ');
  const left = rest.split(' ').filter((w) => w && !FILL.has(w) && !/^[.,]+$/.test(w)).length;
  return { item: best.it, choice, left, word: best.w };
}
/** Kart açıkken yazılan cümle bir ayar mı? Değerli: en çok 1 fazla sözcük; değersiz (ayarı açmak): fazla sözcük yok. */
export function strictSetting(t, items) {
  if (String(t || '').length > 60) return null;
  const f = findSetting(t, items); if (!f) return null;
  return f.left <= (f.choice ? 1 : 0) ? f : null;
}

/* ---------- kart açmadan, tek cümleyle (v2.1.31) ---------- */
/* Yalnız cümlenin tamamı bu sözlerden biriyse: [bölüm, ayar, sözler] */
const QUICK = [
  ['data', 'down', 'yedek al|yedegi al|yedegi indir|yedek indir|yedekle|yedegini al|her seyi yedekle|verilerimi yedekle|verileri yedekle|defterlerimi yedekle|defterleri yedekle|verilerimi indir|verilerimi disa aktar'],
  ['data', 'up', 'yedegi yukle|yedek yukle|yedegi geri yukle|yedekten don|yedekten geri yukle|verilerimi ice aktar|verilerimi geri yukle'],
  ['data', 'usage', 'depolama|depolama durumu|depolama alani|kullanilan alan|ne kadar yer kapliyorsun|class ne kadar yer kapliyor|uygulama ne kadar yer kapliyor|verilerim ne kadar yer kapliyor|defterlerim ne kadar yer kapliyor'],
  ['data', 'wipe', 'tum verileri sil|butun verileri sil|tum verilerimi sil|her seyi sil|verilerimi sil'],
  ['about', 'ver', 'surum|surumu goster|surum kac|surumun kac|surumun ne|surum numarasi|surum numaran kac|hangi surumdesin|hangi surumu kullaniyorum|class surumu|class surumu kac|versiyon'],
  ['about', 'install', 'uygulama olarak kur|uygulamayi kur|ana ekrana ekle|uygulamayi yukle|telefona kur|bilgisayara kur'],
  ['about', 'setup', 'kurulum sihirbazi|kurulum sihirbazini ac|kurulumu yeniden baslat|ilk kurulum|kurulumu baslat'],
  ['about', 'keys', 'klavye kisayollari|klavye kisayollarini goster|kisayol tuslari|kisayol tuslarini goster|oyun kolu tuslari'],
  ['about', 'diag', 'tanilama|cihaz bilgisi|cihaz bilgileri|cihaz bilgisini goster|ekran bilgisi'],
].map(([sec, id, w]) => ({ sec, id, say: w.split('|') }));
const INFO = new Set(['usage', 'ver', 'keys', 'diag']); /* bilgi gösterenler soru işaretiyle de sorulabilir: "sürüm kaç?" */
/** "yedek al", "yedeği indirir misin", "sürüm kaç?" → { sec, id }; değilse null. */
export function quickItem(t) {
  const raw = String(t || '').trim(); if (!raw || raw.length > 60 || /\n/.test(raw)) return null;
  const find = (x) => { const r = x && QUICK.find((k) => k.say.includes(x)); return r ? { sec: r.sec, id: r.id } : null; };
  const a = find(norm(raw).replace(/[.,]+$/g, '').replace(/^(?:lutfen|hadi|simdi)\s+|\s+(?:lutfen|hemen)$/g, '').trim());
  if (a) return /\?\s*$/.test(raw) && !INFO.has(a.id) ? null : a;
  return find(plainOrder(raw));
}
/* tek başına başka anlama da gelebilen adlar: değer yetmez, "yap / olsun / aç / kapat" gibi açık bir istek ya da sayı da gerekir */
const WEAK = new Set(['yazi', 'yazilar', 'buyukluk', 'renk modu', 'hareket', 'gecisler', 'paneller', 'pencereler', 'calisma alani', 'serit', 'ust serit', 'class saved', 'class saved seridi', 'sicaklik', 'sicakligi', 'sicakligini', 'temperature', 'token', 'baglam', 'context', 'enter', 'ayna']);
const ASKS = /(?:^| )(?:yap|yapar|olsun|ayarla|ac|kapat|gec|gecir|sec|getir|degistir)(?: |$)/;
const HINT = /(?:^| )(?:tema|renk modu|yazi|yazilar|arayuz|buyukluk|zoom|pencere duzen|pencereler|calisma alani|paneller|telefonda paneller|kayan|animasyon|hareket|gecisler|ayna|sagdan sola|rtl|serit|bildirim serid|ust serit|class saved|sicakli|yaraticili[kg]|temperature|cevap uzunlu|yanit uzunlu|en uzun cevap|token|max token|baglam|context|enter)/;
/** Ucuz ön denetim: kart kodu yalnız gerekebilecekse yüklensin. */
export const maybeSetting = (t) => { const s = norm(t); return !!s && s.length <= 60 && HINT.test(s) && (!/\?\s*$/.test(String(t)) || !!plainOrder(t)); };
/** Kart kapalıyken yazılan "ayar + değer" cümlesi ("animasyonları kapat", "yazı boyutu büyük olsun"). Karttakinden sıkı: değer şart, fazladan sözcük yok. */
export function quickSetting(t, items) {
  if (!maybeSetting(t)) return null;
  const s = plainOrder(t); if (!s) return null;
  const f = findSetting(s, items); if (!f || !f.choice || f.left) return null;
  if (WEAK.has(f.word) && !ASKS.test(s) && !/\d/.test(s)) return null;
  return f;
}

/* açık / kapalı seçenekleri: "aç", "açık", "kapat", "kapalı" */
export const ONOFF = [['on', 'Açık', ['acik', 'ac', 'evet']], ['off', 'Kapalı', ['kapali', 'kapat', 'hayir', 'olmasin']]];
