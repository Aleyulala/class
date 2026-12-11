/* Sohbette Ayarlar — saf parça (Node'da sınanır). Kart: setchat-ui.js.
   Ayarlar düğmesi kalktı; "ayarlar" yazınca (ya da komut şeridinden) sohbette adım adım kart açılır:
   bölüm → ayar → değer. Her adımda numara, ad ya da kısa cümle ("tema koyu", "yazı boyutu büyük") yeter. */
import { fold } from './translate-chat.js';

/** Uygulama sürümü (Hakkında). version.json ile aynı olmalı — Node testi denetler. */
export const CLASS_VER = '2.1.22';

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
  if (used) rest = rest.replace(used, ' ');
  const left = rest.split(' ').filter((w) => w && !FILL.has(w) && !/^[.,]+$/.test(w)).length;
  return { item: best.it, choice, left };
}
/** Kart açıkken yazılan cümle bir ayar mı? Değerli: en çok 1 fazla sözcük; değersiz (ayarı açmak): fazla sözcük yok. */
export function strictSetting(t, items) {
  if (String(t || '').length > 60) return null;
  const f = findSetting(t, items); if (!f) return null;
  return f.left <= (f.choice ? 1 : 0) ? f : null;
}

/* açık / kapalı seçenekleri: "aç", "açık", "kapat", "kapalı" */
export const ONOFF = [['on', 'Açık', ['acik', 'ac', 'evet']], ['off', 'Kapalı', ['kapali', 'kapat', 'hayir', 'olmasin']]];
