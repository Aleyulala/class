/* Saatli hatırlatma (saf, DOM'suz; Node'da sınanır: tests/remind.test.mjs). İşi remind-ui.js yapar.
   "yarın saat 10'da toplantıyı hatırlat", "her gün sabah 9 ve akşam 9'da ilacımı hatırlat", "7'de uyandır", "salıları 18:30'da spor hatırlat",
   "2 saatte bir su içmeyi hatırlat", "yarın 10'daki toplantıyı 15 dakika önce hatırlat", "hatırlatmalarım", "toplantı hatırlatmasını 11'e al"…
   Kurallar:
   - "5 dakika sonra …" zamanlayıcıdır (jarvis.js parseTimer); burada tarih ya da saat aranır. Saati ve günü olmayan istek ("fotosentezi hatırlat") modele gider.
   - Türkçe karaktersiz yazım da anlaşılır; hatırlatılacak söz yazıldığı gibi kalır, eki atılmaz.
   - Belirsiz saat tahmin edilir ama cevap çözülen günü ve saati hep söyler: 1–6 öğleden sonradır, 7–12 sıradaki en yakın saattir. Geçmiş saat kurulmaz.
   - "toplantıyı hatırlatma" iptal ister; "hatırlatma kur" kurma ister. */
import { foldKeep } from './appcmd.js';

export const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const WD = GUN.map(foldKeep), MO = AY.map(foldKeep);
const DAYNAME = '(pazartesi|sali|carsamba|persembe|cumartesi|cuma|pazar)', MONTH = `(${MO.join('|')})`;

/* ---------- sayı ve saat sözcükleri (sade metinde) ---------- */
const UNITS = { bir: 1, iki: 2, uc: 3, dort: 4, dord: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 }, TENS = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50 };
const UW = 'bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz', NW = `(?:(?:on|yirmi|otuz|kirk|elli)\\s?(?:${UW})|on|yirmi|otuz|kirk|elli|${UW})`;
export function wordNum(s) {
  s = String(s || '').replace(/\s+/g, ''); if (/^\d+(?:[.,]\d+)?$/.test(s)) return Number(s.replace(',', '.'));
  if (s === 'yarim') return 0.5; if (s === 'ceyrek') return 15; if (s === 'bucuk') return 30;
  for (const [w, n] of Object.entries(TENS)) if (s.startsWith(w)) { const r = s.slice(w.length); return r ? (UNITS[r] ? n + UNITS[r] : NaN) : n; }
  return UNITS[s] ?? NaN;
}
/* saatin ekli hâli: "onda", "on birde", "yediye", "dokuzu" → sayı */
const HOUR = `(?:\\d{1,2}|(?:on\\s?|yirmi\\s?)?(?:${UW}|dord)|on|yirmi)`;
const LOC = "(?:'\\s?|\\s)?(?:s?[iu]nd[ae]|da|de|ta|te)", DAT = "'?(?:ya|ye|a|e)", ABOUT = '\\s+(?:gibi|civari(?:nda)?|sulari(?:nda)?)', SX = `(?:${LOC}|${DAT}|${ABOUT})`;
const MIN = `(?:\\d{1,2}|${NW}|ceyrek)`;
const SEC = { saniye: 1, sn: 1, dakika: 60, dk: 60, saat: 3600 }, UNIT = '(saniye|sn|dakika|dk|saat)';
const AMOUNT = `(?:\\d+(?:[.,]\\d+)?|yarim|${NW})(?:\\s+bucuk)?`;
/** "bir buçuk saat", "90 dakika", "1 saat 30 dakika" → saniye (sade metinde) ya da NaN */
export function amountSec(f) {
  let total = 0, rest = String(f || '').trim(), any = false;
  for (let m; (m = new RegExp(`^(${AMOUNT})\\s*${UNIT}(?:\\s+|$)`).exec(rest)); rest = rest.slice(m[0].length)) {
    const half = /\s+bucuk$/.test(m[1]), n = wordNum(m[1].replace(/\s+bucuk$/, '')); if (Number.isNaN(n)) return NaN;
    total += (n + (half ? 0.5 : 0)) * SEC[m[2]]; any = true;
  }
  return any && !rest.trim() ? Math.round(total) : NaN;
}
const SPAN = `${AMOUNT}\\s*(?:saniye|sn|dakika|dk|saat)(?:\\s+${AMOUNT}\\s*(?:saniye|sn|dakika|dk))?`;

/* ---------- fiiller ---------- */
const POL = 'm[iu]s[iu]n(?:[iu]z)?';
const say = (stem, aor, abil) => `${stem}(?:s[ae]n[ae]|[iu]n(?:[iu]z)?|[iu]ver)?|${aor}\\s+${POL}|${abil}\\s+${POL}`;
const SET = [say('kur', 'kurar', 'kurabilir'), say('ekle', 'ekler', 'ekleyebilir'), say('ayarla', 'ayarlar', 'ayarlayabilir'), say('olustur', 'olusturur', 'olusturabilir'), say('yap', 'yapar', 'yapabilir'), say('koy', 'koyar', 'koyabilir'), say('ver', 'verir', 'verebilir'), 'yaz', 'baslat', 'istiyorum', 'lazim'].join('|');
const NOUN = '(?:hatirlatma|hatirlatici|animsatici|alarm)';
/* [tür, kalıp]: hepsi sözcük sınırında aranır */
const VERBS = [
  ['takvim', `takvim(?:e|ime|de)\\s+(?:${[say('ekle', 'ekler', 'ekleyebilir'), say('kaydet', 'kaydeder', 'kaydedebilir'), 'yaz', 'koy', 'isle', 'isaretle'].join('|')})`],
  ['alarm', `(?:(?:bir|yeni)\\s+)*alarm(?:i|imi)?\\s+(?:${SET})`],
  ['kur', `(?:(?:bir|yeni)\\s+)*(?:hatirlatma|hatirlatici|animsatici)(?:si|yi|i)?\\s+(?:${SET})`],
  ['uyandir', `${say('uyandir', 'uyandirir', 'uyandirabilir')}|(?:beni\\s+kaldir|kaldir\\s+beni)`],
  ['hatirlat', `${say('hatirlat', 'hatirlatir', 'hatirlatabilir')}|${say('animsat', 'animsatir', 'animsatabilir')}|hatirlatman[iı]\\s+(?:istiyorum|rica\\s+ediyorum)|unutturma(?:y[iı]n)?`],
  ['haber', `haber\\s+(?:${say('ver', 'verir', 'verebilir')})|${say('uyar', 'uyarir', 'uyarabilir')}`],
];
const LEAD = /^(?:(?:hey\s+)?(?:jarvis|class|asistan)\s*[,:-]?\s*)?(?:(?:lutfen|hadi|peki|tamam|bana|beni|bize|bizi|bir)\s*,?\s+)*/;
/* soru ("yarın 10'da hatırlatır mı", "alarm nasıl kurulur") ve anlatım komut değildir */
const ASKS = /(?:^|\s)(?:nasil|neden|niye|nicin|nedir|m[iu]|m[iu]y[iu]m|m[iu]y[iu]z|m[iu]yd[iu]|m[iu]s[iu]n(?:[iu]z)?|demek|ne\s+zaman)(?:\s|$)/;
const PASTY = /[dt][iu]g[iu]?(?:m|n|miz|muz|niz|nuz|mi|ni)?(?:[iu]|a|e)?$/; /* "konuştuğumuz", "öğrendiğimi" */

/* ---------- gün parçaları ---------- */
const PART = [ /* [ad, kalıp, saat yazılmadıysa] — uzun olan önce */
  ['yari', 'gece\\s+yarisi(?:nda|na)?', 0], ['ikindi', 'ogleden\\s+sonra(?:ya)?|ikindi(?:de|yin|leyin|ye)?', 15], ['ustu', 'aksam\\s?(?:ustu(?:ne)?|uzeri)', 17], ['once', 'ogleden\\s+once', 10],
  ['karsi', 'sabaha\\s+karsi', 5], ['sabah', 'sabah(?:leyin|tan|ina|in|i|a)?', 9], ['ogle', 'ogl(?:en(?:leyin|e)?|e(?:yin|ye|si)?)', 12], ['aksam', 'aksam(?:leyin|ina|in|i|a)?', 19], ['gece', 'gece(?:leyin|sine|sinde|si|nin|ye)?', 22]];
/* eksiz yazılan sayının saat sayılması için gün parçasına uyması gerekir: "akşam 8 toplantı" saattir, "akşam 2 ilaç" değildir */
const FITS = { yari: () => false, ikindi: (h) => h <= 6, ustu: (h) => h >= 4 && h <= 7, once: (h) => h >= 7 && h <= 11, karsi: (h) => h >= 3 && h <= 6, sabah: (h) => h >= 4 && h <= 11, ogle: (h) => h >= 11 || h <= 2, aksam: (h) => (h >= 5 && h <= 11) || h >= 17, gece: (h) => h >= 9 || h <= 4 };
/* yazılan saat + gün parçası → [24 saatlik, ertesi güne sarkar mı]; bilinemiyorsa null */
function clock(h, exact, part) {
  if (h === 24) return [0, 1];
  if (h >= 13) return [h, 0];
  if (h === 0) return [0, part === 'gece' || part === 'aksam' ? 1 : 0];
  if (exact && !part) return [h, 0];
  switch (part) {
    case 'sabah': case 'karsi': case 'once': return [h, 0];
    case 'ogle': return [h < 5 ? h + 12 : h, 0];
    case 'ikindi': case 'ustu': return [h < 12 ? h + 12 : 12, 0];
    case 'aksam': return h === 12 ? [0, 1] : [h + 12, 0];
    case 'gece': return h === 12 ? [0, 1] : h < 6 ? [h, 1] : [h + 12, 0];
    default: return null;
  }
}

/* ---------- tarama: bulunan yerler hem metinden hem etiketten düşer ---------- */
const GAP = '\u0001';
function scanner(f) {
  let t = f; const cut = [];
  return {
    cut, text: () => t,
    take(s, e) { cut.push([s, e]); t = t.slice(0, s) + GAP.repeat(e - s) + t.slice(e); },
    /** Yeri etikete geri verir (zaman sayılmadı ya da adın parçası: "cuma namazını"). */
    give(s, e) { const i = cut.findIndex((c) => c[0] === s && c[1] === e); if (i >= 0) cut.splice(i, 1); },
    /** İlk uyan yer. fn boş dönerse o yer atlanır, aramaya devam edilir. Değer: { v, s, e } */
    hit(src, fn = () => true) {
      const rx = new RegExp(`(^|[^a-z0-9])(${src})(?=$|[^a-z0-9])`, 'g');
      for (let m; (m = rx.exec(t));) {
        const s = m.index + m[1].length, e = s + m[2].length, half = (/\d/.test(t[s]) && /\d[.,:/]$/.test(t.slice(Math.max(0, s - 2), s))) || (/\d/.test(t[e - 1]) && /^[.,:/]\d/.test(t.slice(e))); /* "9.5", "25:00": sayının yarısı saat değildir */
        const v = half || /^\s+kadar(?=$|[^a-z0-9])/.test(t.slice(e)) ? null : fn(m.slice(3), m[2], s, e); /* "cumaya kadar", "5'e kadar" zaman değil sınırdır */
        if (v !== null && v !== undefined && v !== false) { this.take(s, e); return { v, s, e }; }
        rx.lastIndex = s + 1;
      }
      return null;
    },
  };
}

/** Sade metinden gün, saat ve yineleme. raw: aynı uzunlukta ham metin (Beste / beşte ayrımı). loose: "7'ye", "yarın 7" gibi eksiz yazımlar da saattir (alarm, uyandır). */
function parseWhen(S, raw, { loose = false } = {}) {
  const out = { times: [], date: null, every: null, before: 0, bad: '', today: false };
  const turkish = /[çğıöşüÇĞİÖŞÜ]/.test(raw), f0 = S.text();
  /* aralık ve yineleme */
  { const m = S.hit(`(?:her\\s+)?(${AMOUNT})\\s*(dakika|dk|saat)(?:'?[dt][ae])\\s+bir`, ([n, u]) => { const s = amountSec(`${n} ${u}`); return s >= 60 && s <= 86400 && { n: Math.round(s / 60) }; })
      || S.hit("(?:her\\s+)?(?:saat\\s+basi(?:nda)?|saatte\\s+bir)|her\\s+saat(?!\\s*\\d)", (_, x) => ({ n: 60, top: /basi/.test(x) })) || S.hit('her\\s+(dakika|yarim\\s+saat)(?:\\s+bir)?', ([x]) => ({ n: x === 'dakika' ? 1 : 30 }));
    if (m) { out.every = { type: 'min', n: m.v.n }; out.top = !!m.v.top; return out; } }
  { const m = S.hit(`(?:her\\s+)?(?:(${NW}|\\d{1,2})\\s+)?(gun|hafta|ay)d[ae]\\s+bir(?:\\s+(?:kez|kere|defa))?|(gun\\s+asiri)`, ([n, u, g]) => { const k = g ? 2 : n ? wordNum(n) : 1; return k >= 1 && k <= 60 && (u === 'ay' ? k === 1 && { type: 'month', day: 0 } : { type: 'day', n: k * (u === 'hafta' ? 7 : 1) }); }); if (m) out.every = m.v.n === 1 ? { type: 'day' } : m.v; }
  if (S.hit(`(?:gunde|haftada|ayda)\\s+(?:${NW}|\\d{1,2})\\s+(?:kez|kere|defa|sefer|kat)`)) out.bad ||= 'kez';
  /* "… 15 dakika önce": bulunan saatten geri */
  { const m = S.hit(`(${SPAN})\\s+(?:once(?:den|sinden|sinde)?|evvel(?:den)?)`, ([x]) => amountSec(x) || null); if (m) out.before = m.v; }
  const D = (v) => { if (out.date || out.every) out.bad ||= 'gun'; else out.date = v; };
  const E = (v) => { if (out.every || out.date) out.bad ||= 'gun'; else out.every = v; };
  /* yineleme */
  { const m = S.hit(`her\\s+(?:yil|sene)\\s+(\\d{1,2})\\s+${MONTH}(?:'?[dt][ae])?|(\\d{1,2})\\s+${MONTH}(?:'?[dt][ae])?\\s+her\\s+(?:yil|sene)`, ([a, b, c, d]) => { const day = Number(a || c), mon = MO.indexOf(b || d); return day >= 1 && day <= 31 && { day, mon }; }); if (m) E({ type: 'year', ...m.v }); }
  { const m = S.hit("her\\s+ay(?:in)?\\s+(\\d{1,2})(?:'?(?:s?[iu]n?|y[iu])?(?:n?[dt][ae]|n?[ae])?)?", ([d]) => { const n = Number(d); return n >= 1 && n <= 31 && n; }) || S.hit('her\\s+ay(?:in)?\\s+(?:basi(?:nda)?|sonu(?:nda)?|son\\s+gunu)', (_, x) => (/basi/.test(x) ? 1 : 31)); if (m) E({ type: 'month', day: m.v }); }
  { const days = [], one = (x) => { const m = S.hit(x, ([d]) => { const k = WD.indexOf(d); return k >= 0 && k + 1; }); if (m) days.push(m.v - 1); return m; };
    const first = one(`her\\s+(?:hafta\\s+)?${DAYNAME}(?:\\s+gunu)?(?:leri|lari)?`) || one(`${DAYNAME}(?:leri|lari)`) || one(`${DAYNAME}\\s+gunleri`);
    if (first) while (one(`${DAYNAME}(?:leri|lari)?(?:\\s+gun(?:u|leri))?`)); /* "her salı ve perşembe" */
    if (days.length) E({ type: 'week', days: [...new Set(days)] }); }
  if (S.hit('(?:her\\s+)?hafta\\s?(?:ici|arasi)(?:\\s+(?:her\\s+)?gun(?:leri)?)?|(?:her\\s+)?is\\s+gun(?:leri|u)')) E({ type: 'week', days: [1, 2, 3, 4, 5] });
  if (S.hit('her\\s+hafta\\s?sonu|hafta\\s?sonlari')) E({ type: 'week', days: [6, 0] });
  if (S.hit('her\\s?gun|gunluk\\s+olarak')) E({ type: 'day' });
  { const m = S.hit('her\\s+(sabah|ogle(?:n|yin)?|aksam|gece)|(sabah|ogle(?:n)?|aksam|gece)(?:lari|leri)', ([a, b]) => (a || b).replace(/^ogle.*/, 'ogle')); if (m) { if (!out.every) E({ type: 'day' }); out.part = m.v; } }
  /* belli gün */
  { const m = S.hit('yilbasi(?:nda|(?=\\s+(?:gece|aksam)))', (_, x) => (/nda/.test(x) ? { k: 'abs', day: 1, mon: 0, year: 0 } : { k: 'abs', day: 31, mon: 11, year: 0 })); if (m) D(m.v); }
  { const m = S.hit(`(\\d{1,2})\\s+${MONTH}(?:'?(?:[dt][ae]|y?[ae]|[iu]n))?(?:\\s+(20\\d{2})(?:'?[dt][ae])?)?`, ([d, mo, y]) => { const day = Number(d); return day >= 1 && day <= 31 && { k: 'abs', day, mon: MO.indexOf(mo), year: Number(y) || 0 }; }); if (m) D(m.v); }
  { const m = S.hit("(\\d{1,2})[./](\\d{1,2})[./](20\\d{2}|\\d{2})(?:'?[dt][ae])?|(\\d{1,2})/(\\d{1,2})(?:'?[dt][ae])?", ([d, mo, y, d2, mo2]) => { const day = Number(d || d2), mon = Number(mo || mo2) - 1; return day >= 1 && day <= 31 && mon >= 0 && mon < 12 && { k: 'abs', day, mon, year: y ? Number(y.length === 2 ? '20' + y : y) : 0 }; }); if (m) D(m.v); }
  { const m = S.hit("(?:gelecek|onumuzdeki|oteki)\\s+ay(?:in)?\\s+(\\d{1,2})(?:'?(?:s?[iu]n?|y[iu])?(?:n?[dt][ae]|n?[ae])?)?", ([d]) => { const n = Number(d); return n >= 1 && n <= 31 && { k: 'mday', day: n, skip: 1 }; }) || S.hit('(?:gelecek|onumuzdeki|oteki)\\s+ay(?:a)?', () => ({ k: 'mon', n: 1 })) || S.hit('seneye|(?:gelecek|onumuzdeki)\\s+(?:yil|sene)', () => ({ k: 'mon', n: 12 })); if (m) D(m.v); }
  { const m = S.hit("(?:bu\\s+)?ayin\\s+(\\d{1,2})(?:'?(?:s?[iu]n?|y[iu])?(?:n?[dt][ae]|n?[ae])?)?", ([d]) => { const n = Number(d); return n >= 1 && n <= 31 && { k: 'mday', day: n }; }) || S.hit('ay\\s?(?:sonu(?:nda|na)?|basi(?:nda|na)?)', (_, x) => ({ k: 'mday', day: /basi/.test(x) ? 1 : 31 })); if (m) D(m.v); }
  { const m = S.hit(`(\\d{1,3}|${NW})\\s+(gun|hafta|ay)\\s+sonra(?:ya|si(?:na)?)?`, ([n, u]) => { const k = wordNum(n); return k >= 1 && k <= 400 && (u === 'ay' ? { k: 'mon', n: k } : { k: 'off', n: u === 'hafta' ? k * 7 : k }); }); if (m) D(m.v); }
  { const m = S.hit(`(haftaya|(?:gelecek|onumuzdeki|oteki)\\s+hafta(?:ya)?)\\s+(?:(bugun)|${DAYNAME}(?:\\s+gunu)?(?:'?(?:y[ae]|[ae]))?)`, ([, b, d]) => (b ? { k: 'off', n: 7 } : { k: 'nextweek', wd: WD.indexOf(d) })) || S.hit('haftaya|(?:gelecek|onumuzdeki)\\s+hafta(?:ya)?', () => ({ k: 'off', n: 7 })); if (m) D(m.v); }
  { const m = S.hit('yarindan\\s+sonra(?:ki\\s+gun)?|(?:obur|oteki)\\s?gun(?:e)?', () => ({ k: 'off', n: 2 })) || S.hit('yarin(?:a)?', () => ({ k: 'off', n: 1 })) || S.hit('bugun(?:e)?', () => ({ k: 'off', n: 0, today: true })); if (m) D(m.v); }
  { const m = S.hit('(?:bu\\s+)?hafta\\s?sonu(?:nda|na)?', () => ({ k: 'wd', wd: 6 })); if (m) D(m.v); }
  { const one = () => { const m = S.hit(`((?:bu|onumuzdeki|gelecek)\\s+)?${DAYNAME}(?:\\s+gunu(?:ne)?)?(?:'?(?:y[ae]|[ae]))?`, ([w, d], x, s, e) => (/pazara$/.test(x) && /^\s+(?:git|gid|cik|ugra)/.test(S.text().slice(e)) ? null : { k: 'wd', wd: WD.indexOf(d), later: /gelecek|onumuz/.test(w || '') })); /* "pazara gitmeyi" gün değildir */
      if (m && /^\s+[a-z]+[iu]n[iuae](?=\s|$)/.test(S.text().slice(m.e)) && !/gunu?n?e?$/.test(f0.slice(m.s, m.e))) S.give(m.s, m.e); return m; }; /* "cuma namazını": gün hem tarihtir hem adın parçası */
    const a = one(); if (a) { const b = !out.date && !out.every && one(); if (b) { const days = [a.v.wd, b.v.wd]; for (let c; (c = one());) days.push(c.v.wd); E({ type: 'week', days: [...new Set(days)] }); } else D(a.v); } }
  /* saat */
  const T = (h, m, exact, s, e) => { out.times.push({ h, m, exact, s, e }); };
  const hm = (h, m) => h >= 0 && h <= 24 && m >= 0 && m <= 59 && !(h === 24 && m);
  const each = (src, fn) => { while (S.hit(src, (g, x, s, e) => { const v = fn(g, x, s, e); if (!v) return null; T(v[0], v[1], !!v[2], s, e); return true; })); };
  const HX = (x) => wordNum(String(x).replace(/\s+/g, '').replace(/^(\d+).*/, '$1'));
  if (/(?:^|[^a-z])(?:\d|on|uc|bes|alti|yedi)\S*\s*(?:-|–|ile|ila)\s*\S+\s+aras[iı]/.test(S.text())) out.bad ||= 'aralik';
  each(`(?:saat\\s+)?(\\d{1,2})[:.](\\d{2})(?:${SX})?`, ([h, m]) => hm(Number(h), Number(m)) && [Number(h), Number(m), h.length === 2]);
  each(`saat\\s+(\\d{1,2})\\s+([0-5]\\d)(?:${SX})?`, ([h, m]) => hm(Number(h), Number(m)) && [Number(h), Number(m), h.length === 2 && h[0] === '0']);
  each(`(?:saat\\s+)?(${HOUR})'?(?:y[iu]|[iu])?\\s+(${MIN})\\s+gece(?:ye)?`, ([h, m], x) => { const a = HX(h.replace(/^dord$/, 'dort')), b = wordNum(m); return /(?:\d'?(?:y?[iu])|[a-z](?:y[iu]|[iu]))\s+\S/.test(x) && hm(a, b) && a > 0 && a < 24 && [a, b]; });
  each(`(?:saat\\s+)?(${HOUR})'?(?:y[ae]|[ae])\\s+(${MIN})\\s+(?:kala(?:ya)?|var(?:ken)?)`, ([h, m]) => { const a = HX(h), b = wordNum(m); return a > 0 && a <= 24 && b > 0 && b < 60 && [a === 1 ? 12 : a - 1, 60 - b]; });
  each(`(?:saat\\s+)?(${HOUR})\\s+bucu(?:k(?:ta|da)?|ga)`, ([h]) => { const a = HX(h); return hm(a, 30) && [a, 30]; });
  each(`saat\\s+yarim(?:da|a)?`, () => [12, 30]);
  each(`saat\\s+(${HOUR})(?:${SX})?(?!\\s*(?:saat|dakika|dk|kisi|tane|adet))`, ([h]) => { const a = HX(h); return hm(a, 0) && [a, 0, /^0\d$/.test(h)]; });
  each(`(\\d{1,2})(?:${LOC}|${ABOUT})(?!\\s+bir(?:\\s|$))`, ([h]) => hm(Number(h), 0) && [Number(h), 0, /^0\d$/.test(h)]);
  each(`((?:on|yirmi)\\s?(?:birde|ikide|ucte|dortte|beste)|on\\s?(?:altida|yedide|sekizde|dokuzda)|ikide|ucte|dortte|beste|altida|yedide|sekizde|dokuzda|onda|yirmide)(?!\\s+bir(?:\\s|$))`, ([w], x, s, e) => {
    if (turkish && /beste$/.test(w) && !/ş/i.test(raw.slice(s, e))) return null; /* "Beste ile" */
    if (w === 'onda' && !loose && !out.date && !out.every && !out.part) return null; /* "onda" = onun yanında */
    const a = HX(w.replace(/(?:de|da|te|ta)$/, '')); return hm(a, 0) && [a, 0]; });
  if (loose) each(`(${HOUR})${DAT}`, ([h], x) => { const a = HX(h); return (/\d/.test(x) || /^(?:(?:on|yirmi)\s?)?(?:bire|ikiye|uce|dorde|bese|altiya|yediye|sekize|dokuza)$|^ona$/.test(x)) && hm(a, 0) && [a, 0]; });
  /* gün parçaları: her saat kendinden önceki (yoksa yanındaki) parçayı alır */
  const parts = [];
  for (const [k, src] of PART) for (;;) {
    const m = S.hit(`(bu\\s+)?(?:${src})(?:\\s+(?:saat\\s+)?(\\d{1,2})(?!\\s*(?:[:.]?\\d|kisi|tane|adet|saat|dakika|dk|gun|hafta)))?`, ([bu, h], x, s, e) => ({ k, bu: !!bu, h: h === undefined ? -1 : Number(h), len: h === undefined ? 0 : h.length, s, e })); if (!m) break;
    const p = m.v; if (p.h >= 0) { if (p.h <= 24 && FITS[k](p.h) && !out.times.some((t) => t.s >= p.e && t.s - p.e < 3)) T(p.h, 0, false, p.e - p.len, p.e); else S.cut[S.cut.length - 1][1] -= p.len; }
    parts.push(p);
  }
  if (out.part && !parts.length) parts.push({ k: out.part, s: -1, e: -1 });
  parts.sort((a, b) => a.s - b.s); out.times.sort((a, b) => a.s - b.s);
  for (const t of out.times) { const p = [...parts].reverse().find((q) => q.s <= t.s && !out.times.some((o) => o !== t && o.s > q.s && o.s < t.s)) || (out.times.length === 1 ? parts[0] : null); if (p) { t.part = p.k; p.used = true; } }
  /* "her gün 9, 15 ve 21'de": ekli saatin önündeki eksiz sayılar da saattir */
  for (let k = 0; out.times.length && k < 5; k++) { const t0 = out.times[0], m = /(^|[^a-z0-9:.,'])(\d{1,2})\s*(?:,|\s(?:ve|ile))\s*$/.exec(S.text().slice(0, t0.s).replace(/saat\s*$/, (x) => ' '.repeat(x.length))); if (!m || t0.part || Number(m[2]) > 24) break; const s = m.index + m[1].length, e = s + m[2].length; S.take(s, e); out.times.unshift({ h: Number(m[2]), m: 0, exact: false, s, e }); }
  /* "yarın 7 uyandır": sona ya da fiile bitişik eksiz sayı */
  if (!out.times.length && (loose || out.date || out.every || parts.length)) { const m = S.hit(`(\\d{1,2})(?=\\s*(?:[${GAP},.]|$))`, ([h]) => { const n = Number(h); return n >= 1 && n <= 24 && n; }); if (m) { T(m.v, 0, false, m.s, m.e); const p = parts[0]; if (p) { out.times[0].part = p.k; p.used = true; } } }
  /* saati yazılmayan gün parçası: "yarın akşam", "her gün sabah akşam". Yanında saat varsa ve ona bağlı değilse ("akşam 8'de sabah gazetesini") adın parçasıdır */
  { const real = out.times.length, ends = [...out.times]; for (const p of parts) if (!p.used) {
    const before = ends.filter((x) => x.s < p.s).sort((a, b) => b.e - a.e)[0], tied = !real || (before && /^\s*(?:,|ve|ile)\s*$/.test(f0.slice(before.e, p.s).replace(new RegExp(LOC.replace('(?:\'\\s?|\\s)?', '^\\s*\'?')), '')));
    if (!tied) { if (p.s >= 0) S.give(p.s, p.e); continue; }
    const [, , h] = PART.find((x) => x[0] === p.k); out.times.push({ h, m: 0, exact: true, def: p.k !== 'yari' && p.k !== 'ogle', part: '', plus: p.k === 'yari' ? 1 : 0, s: p.s }); ends.push(p);
  } }
  if (parts.some((p) => p.bu)) { if (!out.date && !out.every) out.date = { k: 'off', n: 0, today: true }; }
  if (!out.date && !out.every) { const m = S.hit("(\\d{1,2})\\.(\\d{1,2})(?:'?[dt][ae])?", ([d, mo], x, s) => { const day = Number(d), mon = Number(mo) - 1; return !/saat\s*$/.test(S.text().slice(0, s)) && day >= 1 && day <= 31 && mon >= 0 && mon < 12 && { k: 'abs', day, mon, year: 0 }; }); if (m) out.date = m.v; } /* "31.12": saat olamıyorsa tarihtir */
  return out;
}

/* ---------- çözme: gün + saat → an ---------- */
const at = (y, mo, d, h, m) => new Date(y, mo, d, h, m, 0, 0);
const lastDay = (y, mo) => new Date(y, mo + 1, 0).getDate();
/** Yineleyen işin `after`dan sonraki ilk anı (ms). x: { every, h, mi, at } */
export function nextAt(x, after = Date.now()) {
  const E = x.every, a = new Date(after); if (!E) return x.at;
  if (E.type === 'min') { const step = E.n * 60000, from = x.at || after; return from > after ? from : from + (Math.floor((after - from) / step) + 1) * step; }
  const Y = a.getFullYear(), M = a.getMonth(), T = a.getDate();
  if (E.type === 'day' && E.n > 1) { const b = new Date(x.at || after); for (let k = 0; k < 4000; k++) { const d = at(b.getFullYear(), b.getMonth(), b.getDate() + k * E.n, x.h, x.mi); if (+d > after) return +d; } return NaN; }
  if (E.type === 'day' || E.type === 'week') for (let i = 0; i < 9; i++) { const d = at(Y, M, T + i, x.h, x.mi); if (+d > after && (E.type === 'day' || E.days.includes(d.getDay()))) return +d; }
  if (E.type === 'month') for (let i = 0; i < 3; i++) { const y = Y + Math.floor((M + i) / 12), mo = (M + i) % 12, d = at(y, mo, Math.min(E.day, lastDay(y, mo)), x.h, x.mi); if (+d > after) return +d; }
  if (E.type === 'year') for (let i = 0; i < 9; i++) { if (E.day > lastDay(Y + i, E.mon)) continue; const d = at(Y + i, E.mon, E.day, x.h, x.mi); if (+d > after) return +d; }
  return NaN;
}
/** { at, past } — tek saat için. wake: uyandırma / alarm ("6'da uyandır" sabahtır) */
function resolve(W, t, now, wake) {
  const Y = now.getFullYear(), M = now.getMonth(), T = now.getDate(), D = W.date, NOW = +now;
  const c = t.plus ? [t.h, 1] : clock(t.h, t.exact, t.part || '');
  const sure = (h) => (h === 12 ? 12 : h >= 7 || wake ? h : h + 12); /* günü belli, dilimi yazılmamış saat */
  const [h, plus] = c || [sure(t.h), 0];
  if (W.every) { if (W.every.type === 'month' && !W.every.day) W.every.day = T; const d = at(Y, M, T, h, t.m); return { h, mi: t.m, at: W.every.n > 1 ? +(+d > NOW ? d : at(Y, M, T + 1, h, t.m)) : nextAt({ every: W.every, h, mi: t.m }, NOW) }; }
  const put = (d) => ({ h, mi: t.m, at: +d });
  /* "bu gece 2'de": saat gece yarısını geçtiyse bugündür */
  const base = (n) => { const d = at(Y, M, T + n + plus, h, t.m); if (plus && !n && now.getHours() < 6) { const e = at(Y, M, T, h, t.m); if (+e > NOW) return e; } return d; };
  if (!D || D.today) {
    if (c) { const d = base(0); return +d > NOW ? put(d) : D ? { ...put(d), past: true } : put(base(1)); }
    const hs = t.h === 12 ? (now.getHours() >= 18 || D ? [12, 24] : [12]) : t.h >= 7 || wake ? [t.h, t.h + 12] : [t.h + 12];
    const hit = hs.map((x) => at(Y, M, T, x, t.m)).find((d) => +d > NOW);
    if (hit) return { h: hit.getHours(), mi: t.m, at: +hit };
    return D ? { h, mi: t.m, at: +at(Y, M, T, hs[hs.length - 1], t.m), past: true } : put(at(Y, M, T + 1, h, t.m));
  }
  if (D.k === 'off') return put(at(Y, M, T + D.n + plus, h, t.m));
  if (D.k === 'mon') { const mo = M + D.n, y = Y + Math.floor(mo / 12); return put(at(y, mo % 12, Math.min(T, lastDay(y, mo % 12)) + plus, h, t.m)); }
  if (D.k === 'wd') { let n = (D.wd - now.getDay() + 7) % 7; if (!n && (D.later || +at(Y, M, T + plus, h, t.m) <= NOW)) n = 7; return put(at(Y, M, T + n + plus, h, t.m)); }
  if (D.k === 'nextweek') { const mon = T - ((now.getDay() + 6) % 7) + 7; return put(at(Y, M, mon + ((D.wd + 6) % 7) + plus, h, t.m)); }
  if (D.k === 'mday') { for (let i = D.skip || 0; i < 14; i++) { const y = Y + Math.floor((M + i) / 12), mo = (M + i) % 12, last = lastDay(y, mo); if (D.day > last && D.day !== 31) continue; const d = at(y, mo, Math.min(D.day, last) + plus, h, t.m); if (+d > NOW) return put(d); } }
  if (D.k === 'abs') { for (let i = 0; i < 9; i++) { const y = D.year || Y + i; if (D.day > lastDay(y, D.mon)) { if (D.year) return { h, mi: t.m, at: NaN }; continue; } const d = at(y, D.mon, D.day + plus, h, t.m); if (+d > NOW) return put(d); if (D.year) return { ...put(d), past: true }; } }
  return { h, mi: t.m, at: NaN };
}

/* ---------- etiket ---------- */
const EDGE_L = /^(?:(?:bana|beni|bize|bizi|lutfen|hadi|icin|diye|saat|de|da|ve|ile|gunu|bir)(?=\s|$)|[\s,;:.\-–—'"“”·])+/, EDGE_R = /(?:(?:^|\s)(?:bana|beni|bize|bizi|lutfen|icin|diye|saat|gunu|ve|bir)|[\s,;:.\-–—'"“”·?!])+$/;
function labelOf(raw, cuts) {
  let r = '', f = ''; const F = foldKeep(raw); for (let i = 0; i < raw.length; i++) { const gone = cuts.some(([s, e]) => i >= s && i < e); r += gone ? ' ' : raw[i]; f += gone ? ' ' : F[i]; }
  r = r.replace(/\s/g, ' '); let a = 0, b = r.length;
  const L = EDGE_L.exec(f); if (L) a = L[0].length;
  const R = EDGE_R.exec(f.slice(a)); if (R) b = a + R.index;
  return r.slice(a, b).replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
}
/** "toplantıyı", "ilaç içmeyi", "gideceğimi": cümlede "… hatırlatacağım" diye okunur */
export const isObj = (t) => /(?:[iu]|n[iu]|y[iu])$/.test(foldKeep(t).trim()) && !/(?:gibi|simdi|yeni|iki|alti|yedi|hangi|kendi|di|ti|du|tu|mi|mu|misti|yordu|li|lu|ci|cu|cu)$/.test(foldKeep(t).trim());

/** Cümle saatli bir hatırlatmaysa:
    { items: [{ at, h, mi, every }], label, verb, def, dated, dateText, before, cal } · kurulamıyorsa { bad: 'saat' | 'gecti' | 'gun' | 'aralik', label, verb, … } · değilse null */
export function parseReminder(text, now = new Date()) {
  let raw = String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim(); if (!raw || raw.length > 260) return null;
  const asked = /\?\s*$/.test(raw); raw = raw.replace(/[\s.!?…]+$/u, '');
  let f = foldKeep(raw).replace(/[’‘`´]/g, "'"); if (f.length !== raw.length) return null;
  if (!/hatirla|animsat|unutturma|alarm|uyandir|uyar|haber\s+ver|takvim|kaldir/.test(f)) return null;
  /* "çevir: …", "not al: …": iki noktanın önü başka bir iştir */
  { const c = /^([^:]*[a-z')])\s*:\s/.exec(f); if (c && !new RegExp(`${NOUN}|hatirlat|unutturma|uyandir`).test(c[1])) return null; }
  const S = scanner(f), lead = LEAD.exec(f)[0].length; if (lead) S.cut.push([0, lead]);
  let verb = '', vs = 0, ve = 0;
  for (const [k, src] of VERBS) { let last = null; const rx = new RegExp(`(^|[^a-z0-9])(${src})(?=$|[^a-z0-9])`, 'g'); for (let m; (m = rx.exec(f));) { last = m; rx.lastIndex = m.index + m[0].length; } if (last) { verb = k; vs = last.index + last[1].length; ve = vs + last[2].length; break; } }
  let nouns = null; /* "alarmı yarın 7'ye kur": ad ile fiil ayrı */
  if (!verb) { const m = new RegExp(`(^|[^a-z0-9])((alarm|hatirlatma|hatirlatici)(?:imi|yi|i))(?=\\s)(.+\\s)(${say('kur', 'kurar', 'kurabilir')}|${say('ayarla', 'ayarlar', 'ayarlayabilir')})$`).exec(f); if (m) { verb = m[3] === 'alarm' ? 'alarm' : 'kur'; nouns = [m.index + m[1].length, m.index + m[1].length + m[2].length]; vs = m.index + m[1].length + m[2].length + m[4].length; ve = f.length; } }
  if (!verb) { /* "hatırlatma: yarın 10'da toplantı" ve yazım hatası: "yarın 10'da toplantıyı hatırla" */
    const n = new RegExp(`^${NOUN}\\s*[:,-]\\s*`).exec(f); if (n) { verb = 'kur'; ve = n[0].length; } else { const h = /(^|\s)hatirla$/.exec(f); if (!h) return null; verb = 'hatirla'; vs = h.index + h[1].length; ve = f.length; }
  }
  const polite = new RegExp(`${POL}$`).test(f.slice(vs, ve)); if (asked && !polite) return null;
  const loose = ['alarm', 'uyandir', 'kur'].includes(verb);
  S.cut.push([vs, ve]); let hide = f.slice(0, vs) + GAP.repeat(ve - vs) + f.slice(ve);
  if (nouns) { S.cut.push(nouns); hide = hide.slice(0, nouns[0]) + GAP.repeat(nouns[1] - nouns[0]) + hide.slice(nouns[1]); }
  const S2 = scanner(hide); S2.cut.push(...S.cut);
  if (ASKS.test(hide) || /(?:^|\s)(?:dun(?:ku)?|evvelsi|gecen\s+(?:gun|hafta|ay|yil|sene))(?:\s|$)/.test(hide)) return null;
  /* göreli süre zamanlayıcınındır ("10 dakika sonra"); tarih de varsa ("yarın 2 saat sonra") anlaşılmaz */
  if (new RegExp(`(?:^|[^a-z0-9])${SPAN}\\s*(?:sonra(?:ya|si(?:na)?)?|icinde|l[iu]k(?=\\s+(?:zamanlayici|sayac|alarm|geri|${GAP}))|'?(?:ya|ye|a|e))(?=$|[^a-z0-9])`).test(hide)) return null;
  /* "yarın 10'daki toplantıyı 15 dakika önce": -ki eki yalnız "önce" varken saat sayılır */
  if (new RegExp(`${SPAN}\\s+(?:once|evvel)`).test(hide)) { const g = hide.replace(/([dt][ae]|yarin|bugun|aksam|sabah|cuma|sali|pazar|pazartesi|cumartesi|carsamba|persembe)ki(?=\s|$)/g, (x, a, i) => { S2.cut.push([i + a.length, i + x.length]); return a + GAP + GAP; }); return finish(scanWith(g, S2.cut), g); }
  return finish(S2, hide);

  function refer(x) { return /^(?:bunu|sunu|onu|bu\s+konuyu|bu\s+mesaji|bunlari)$/.test(foldKeep(x)); }
  /* birden çok saatin her birinin kendi sözü varsa: { saatin yeri → söz }; hiçbiri yoksa null; karışıksa false */
  function labelsPer(times, cuts) {
    const ts = times.filter((x) => x.e); if (ts.length < 2) return null;
    const part = (a, b) => labelOf(raw, [...cuts, [0, a], [b, raw.length]]), mid = ts.slice(1).map((x, i) => part(ts[i].e, x.s)); if (mid.every((x) => !x)) return null;
    const head = part(0, ts[0].s), tail = part(ts[ts.length - 1].e, raw.length);
    if (mid.every(Boolean) && !head && tail) return new Map(ts.map((x, i) => [x, i < mid.length ? mid[i] : tail]));
    if (mid.every(Boolean) && head && !tail) return new Map(ts.map((x, i) => [x, i ? mid[i - 1] : head]));
    return false;
  }
  function scanWith(g, cuts) { const s = scanner(g); s.cut.push(...cuts); return s; }
  function finish(Sx, src) {
    const W = parseWhen(Sx, raw, { loose }), label = labelOf(raw, Sx.cut), clocked = W.times.some((t) => !t.def), any = clocked || W.times.length || W.date || W.every;
    if (vs > 0 && ve < f.length && f.slice(ve).trim()) { /* fiil ortada: ardında yalnız zaman, iki nokta ya da nesne olabilir */
      const tail = labelOf(raw, [...Sx.cut, [0, ve]]), sep = /^\s*[:,]/.test(f.slice(ve)); if (tail && !sep && !(tail.split(' ').length < 4 && isObj(tail))) return null;
    }
    const own = labelsPer(W.times, Sx.cut); if (own === false) return { label, verb, bad: 'iki' };
    const base = { label: refer(label) ? '' : label, verb, ...(refer(label) || (!label && ['hatirlat', 'haber', 'takvim', 'hatirla'].includes(verb)) ? { ref: true } : {}), ...(W.before ? { before: W.before } : {}), ...(verb === 'takvim' ? { cal: true } : {}) };
    if (verb === 'hatirla') { if (!clocked || !isObj(label)) return null; base.verb = 'hatirlat'; }
    if (verb === 'haber' && ((!W.times.length && W.every?.type !== 'min') || /(?:[rs]s[ae]|ys[ae]|[iu]nc[ae]|[dt][iu]g[iu]nd[ae])(?:\s|$)/.test(foldKeep(label)))) return null;
    if (!any) {
      /* yapılacak bir iş söylenmiş, zamanı söylenmemiş: "ilacımı içmeyi hatırlat", "alarm kur" · bilgi isteği ("türevi hatırlat") modele gider */
      if (W.bad) return ['haber', 'hatirla'].includes(verb) ? null : { ...base, bad: W.bad };
      if (['alarm', 'kur'].includes(verb) || (verb === 'hatirlat' && (!label || refer(label) || /(?:^|\s)saat\s+\d/.test(f))) || (['hatirlat', 'uyandir'].includes(verb) && (verb === 'uyandir' || /(?:m[ae]y[iu]|m[ae]m[iu]|[ae]cag[iu]m[iu]|[ae]ceg[iu]m[iu])$/.test(foldKeep(label)) || /(?:^|\s)(?:yarin|bugun|aksam|sabah|cuma|sali|pazar|persembe|carsamba|pazartesi|cumartesi)ki\s|(?:^|\s)\S+[iu]nc[ae]\s|\skadar\s/.test(f)))) return { ...base, bad: 'saat' };
      return null;
    }
    if (W.bad) return { ...base, bad: W.bad };
    if (!clocked && /(?:^|\s)(?:ezan|iftar|sahur|imsak|gun(?:es)?\s?(?:bat|dog))/.test(f)) return { ...base, bad: 'saat' }; /* vakti hesaplanmaz, uydurulmaz */
    if (W.every?.type === 'week' && /^\d{1,2}\s+(?:ve|ile)(?:\s|$)/.test(foldKeep(label))) return { ...base, bad: 'gun' }; /* "cuma 9 ve cumartesi 10'da": her güne ayrı saat */
    if (W.before && !clocked) return { ...base, bad: 'saat' }; /* "yarınki toplantıyı 1 saat önce": toplantının saati belli değil */
    if (!W.times.length && !(W.every?.type === 'min')) {
      if (verb === 'hatirlat' && foldKeep(label).split(/\s+/).some((w) => PASTY.test(w))) return null; /* "pazartesi konuştuğumuz konuyu hatırlat" */
      if (W.date?.today) return ['hatirlat', 'takvim'].includes(verb) && !/(?:m[ae]y[iu]|m[ae]m[iu]|[ae]c[ae]g[iu]m[iu])$/.test(foldKeep(label)) && verb !== 'takvim' ? null : { ...base, bad: 'saat', dateText: 'bugün' };
      W.times.push({ h: 9, m: 0, exact: true, def: true });
    }
    if (!label && !W.times.length) return { ...base, bad: 'saat' };
    if (W.every?.type === 'min') { const n = +now, step = W.every.n * 60000; let first = n + step; if (W.top) { const d = new Date(n); d.setMinutes(60, 0, 0); first = +d; } return { ...base, items: [{ at: first, h: new Date(first).getHours(), mi: new Date(first).getMinutes(), every: W.every }] }; }
    if (W.times.length > 6) return { ...base, bad: 'gun' };
    const wake = verb === 'uyandir' || verb === 'alarm', items = [], seen = new Set(); let past = 0;
    for (const t of W.times) {
      const r = resolve(W, t, now, wake); if (!Number.isFinite(r.at)) return { ...base, bad: 'gun' };
      let when = r.at - (W.before || 0) * 1000, h = r.h, mi = r.mi; if (W.before) { const d = new Date(when); h = d.getHours(); mi = d.getMinutes(); if (W.every) when = nextAt({ every: W.every, h, mi }, +now); }
      if (r.past || when <= +now) { past ||= when; continue; }
      if (!seen.has(when) || own) { seen.add(when); items.push({ at: when, h, mi, ...(W.every ? { every: W.every } : {}), ...(own ? { label: own.get(t) } : {}) }); }
    }
    if (!items.length) return { ...base, bad: 'gecti', at: past };
    items.sort((a, b) => a.at - b.at);
    /* gün sözü: "yarın 10'da X'i hatırlat, 12'de Y'yi hatırlat" zincirinde ikinci işe taşınır (jarvis.js) */
    const dated = !!(W.date || W.every);
    return { ...base, items, ...(W.times.some((t) => t.def) ? { def: true } : {}), ...(dated ? { dated: true } : {}) };
  }
}

/* ---------- zamanlayıcı: "5 dakika sonra çayı hatırlat", "1 saat 30 dakika sonra uyar", "10 dakikaya alarm kur" ---------- */
const TIMER_MAX = 31 * 86400, RING = `(?:zamanlayici|sayac|alarm|hatirlatma|hatirlatici)(?:yi|i)?(?:\\s+(?:${SET}))?|geri\\s+say(?:im)?|${say('hatirlat', 'hatirlatir', 'hatirlatabilir')}|${say('animsat', 'animsatir', 'animsatabilir')}|${say('uyandir', 'uyandirir', 'uyandirabilir')}|${say('uyar', 'uyarir', 'uyarabilir')}|haber\\s+(?:${say('ver', 'verir', 'verebilir')})|${say('soyle', 'soyler', 'soyleyebilir')}`;
/** → { seconds, label, again? } ya da null. again: "10 dakika sonra tekrar hatırlat" (son çalanın sözü) */
export function parseTimer(text) {
  let raw = String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().replace(/[\s.!?…]+$/u, ''); if (!raw || raw.length > 160) return null;
  const f = foldKeep(raw).replace(/[’‘`´]/g, "'"); if (f.length !== raw.length) return null;
  const S = scanner(f), lead = LEAD.exec(f)[0].length; if (lead) S.cut.push([0, lead]);
  let sec = NaN, tail = '';
  if (!S.hit(`(${SPAN})\\s*(sonraya|sonra|icinde|l[iu]k|'?(?:ya|ye|a|e))?`, ([x, y]) => { const n = amountSec(x); if (!(n > 0)) return null; sec = n; tail = y || ''; return true; })) return null;
  if (sec > TIMER_MAX || /^\s*(?:once|evvel)/.test(S.text().split(GAP).pop())) return null;
  const v = S.hit(RING, () => true); if (!v) return null;
  while (S.hit(RING.replace(/\|haber.*$/, ''), () => true)); /* "zamanlayıcı kur ve hatırlat" */
  const label = labelOf(raw, S.cut), k = foldKeep(label);
  if (ASKS.test(S.text()) || ((!tail || /^l/.test(tail)) && !/zamanlayici|sayac|alarm|geri\s+say/.test(f))) return null; /* "5 dakika toplantıyı hatırlat": süre mi iş mi belli değil */
  return /^(?:tekrar|yine|yeniden|gene|bir\s+daha)$/.test(k) ? { seconds: sec, label: '', again: true } : { seconds: sec, label };
}

/* ---------- söz ---------- */
const p2 = (n) => String(n).padStart(2, '0');
export const clockText = (d) => { const x = new Date(d); return `${p2(x.getHours())}:${p2(x.getMinutes())}`; };
const LAST = ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'], TEN = { 1: 'da', 2: 'de', 3: 'da', 4: 'ta', 5: 'de' };
/** "10:00" → "10:00’da", "14:15" → "14:15’te" */
export function clockLoc(d) { const x = new Date(d), n = x.getMinutes() || x.getHours(); return `${clockText(d)}’${n % 10 ? LAST[n % 10] : n ? TEN[n / 10] : 'da'}`; }
const dayGap = (a, now) => { const x = new Date(a), y = new Date(now); return Math.round((Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) - Date.UTC(y.getFullYear(), y.getMonth(), y.getDate())) / 864e5); };
/** Günü okunur yazar: "bugün", "yarın", "25 Aralık Cuma"; full: "yarın (25 Aralık Cuma)" */
export function dayText(a, now = Date.now(), full = false) {
  const x = new Date(a), g = dayGap(a, now), long = `${x.getDate()} ${AY[x.getMonth()]}${x.getFullYear() !== new Date(now).getFullYear() ? ' ' + x.getFullYear() : ''} ${GUN[x.getDay()]}`;
  const near = g === 0 ? 'bugün' : g === 1 ? 'yarın' : g === -1 ? 'dün' : '';
  return near ? (full && g ? `${near} (${long})` : near) : long;
}
const join = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ve ${xs[xs.length - 1]}`);
/** "her gün", "hafta içi her gün", "her salı ve perşembe", "her ayın 5’i", "2 saatte bir"… */
export function everyText(E) {
  if (!E) return '';
  if (E.type === 'day') return !(E.n > 1) ? 'her gün' : E.n % 7 ? `${E.n} günde bir` : E.n === 7 ? 'haftada bir' : `${E.n / 7} haftada bir`;
  if (E.type === 'week') { const d = [...E.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); return d.join() === '1,2,3,4,5' ? 'hafta içi her gün' : d.join() === '6,0' ? 'hafta sonları' : d.length === 7 ? 'her gün' : `her ${join(d.map((x) => GUN[x].toLocaleLowerCase('tr')))}`; }
  if (E.type === 'month') return E.day === 31 ? 'her ayın son günü' : `her ayın ${E.day}. günü`;
  if (E.type === 'year') return `her yıl ${E.day} ${AY[E.mon]}`;
  return E.n === 60 ? 'saatte bir' : E.n % 60 ? `${E.n} dakikada bir` : `${E.n / 60} saatte bir`;
}
/** Listede ve kartta: "yarın 10:00", "her gün 09:00" */
export const whenText = (x, now = Date.now()) => (x.every ? (x.every.type === 'min' ? `${everyText(x.every)} (sıradaki ${clockText(x.at)})` : `${everyText(x.every)} ${p2(x.h)}:${p2(x.mi)}`) : `${dayText(x.at, now)} ${clockText(x.at)}`);
/** Kurulunca söylenen cümle. R: parseReminder sonucu */
export function sayReminder(R, now = Date.now()) {
  const it = R.items, a = it[0], E = a.every, name = String(R.label || ''), obj = name && isObj(name);
  const times = join([...new Set(it.map((x) => clockText(x.at)))].map((t, i, all) => (i === all.length - 1 ? clockLoc(it.find((x) => clockText(x.at) === t).at) : t)));
  const days = [...new Set(it.map((x) => dayText(x.at, now, true)))];
  const when = E ? (E.type === 'min' ? `**${everyText(E)}** (ilki ${clockLoc(a.at)})` : `**${everyText(E)} ${times}**`) : days.length === 1 ? `**${days[0]} saat ${times}**` : join(it.map((x) => `**${dayText(x.at, now, true)} ${clockLoc(x.at)}**`));
  const verb = R.verb === 'uyandir' ? 'uyandıracağım' : R.verb === 'alarm' ? 'alarm çalacak' : 'hatırlatacağım';
  if (it.some((x) => x.label)) return `Tamam, ${it.length} hatırlatma kurdum:\n${it.map((x) => `- **${whenText(x, now)}** · ${x.label}`).join('\n')}`;
  const first = E && E.type !== 'min' ? ` İlki ${dayText(a.at, now)} ${clockText(a.at)}.` : '';
  return `Tamam: ${when} ${obj && verb === 'hatırlatacağım' ? `${name} ${verb}.` : `${verb}${name ? `: ${name}` : ''}.`}${first}`;
}
/** Çalınca söylenen cümle */
export const ringText = (x) => (x.sec ? `Süre doldu${x.label ? `: ${x.label}` : ''}.` : x.label ? (isObj(x.label) && x.verb !== 'alarm' && x.verb !== 'uyandir' ? `${x.label[0].toLocaleUpperCase('tr')}${x.label.slice(1)} hatırlatmamı istemiştin.` : `${x.label[0].toLocaleUpperCase('tr')}${x.label.slice(1)}`) : x.verb === 'uyandir' ? 'Uyanma vakti.' : x.verb === 'alarm' ? 'Alarm.' : 'Hatırlatma zamanı.');

/* ---------- liste işlemleri (kayıt: kv "jarvis:reminders") ---------- */
export const REM_MAX = 100;
let seq = 0;
/** Yeni kayıtlar: her saat ayrı kayıttır, hepsi aynı gruba yazılır (geri al ve iptal birlikte çalışır) */
export function makeReminders(R, now = Date.now()) { const g = `h${now.toString(36)}${(seq++).toString(36)}`; return R.items.map((x, i) => ({ id: `${g}-${i}`, g, at: x.at, h: x.h, mi: x.mi, ...(x.every ? { every: x.every } : {}), label: String(x.label ?? R.label ?? '').slice(0, 200), verb: R.verb || 'hatirlat', made: now })); }
export const makeTimer = (sec, label = '', now = Date.now()) => ({ id: `s${now.toString(36)}${(seq++).toString(36)}`, at: now + sec * 1000, sec, label: String(label).slice(0, 200), made: now });
export const sortReminders = (list) => [...list].sort((a, b) => a.at - b.at || (a.made || 0) - (b.made || 0));
/** Vakti gelenleri ayırır: { list: kalan kayıt, fired: [{ …kayıt, late }] }. Yineleyen iş bir sonraki vaktine geçer; kaçırılanlardan yalnız sonuncusu söylenir. */
export function claimDue(list, now = Date.now()) {
  const keep = [], fired = [];
  for (const x of list || []) {
    if (!x || !Number.isFinite(x.at)) continue;
    if (x.at > now) { keep.push(x); continue; }
    if (!x.every) { fired.push({ ...x, late: now - x.at }); continue; }
    const next = nextAt(x, now); let last = x.at;
    if (x.every.type !== 'min') for (let k = 0; k < 400; k++) { const n = nextAt(x, last); if (!(n <= now) || n <= last) break; last = n; }
    if (Number.isFinite(next)) keep.push({ ...x, at: next });
    if (x.every.type !== 'min' || now - x.at < 9e4) fired.push({ ...x, at: last, late: now - last });
  }
  return { list: keep, fired };
}
/* "toplantı", "10:00", "yarınki", "ilaç" ("ilacımı"): sözün her sözcüğü kaydın adında, gününde ya da saatinde geçmeli */
const softIn = (hay, w) => hay.includes(w) || (w.length > 3 && hay.includes(w.slice(0, -1)));
export function matchReminders(list, name, now = Date.now()) {
  const ws = foldKeep(name).replace(/[^a-z0-9:.]+/g, ' ').trim().split(/\s+/).map((w) => w.replace(/^(\d{1,2})[.:](\d{2})$/, '$1:$2').replace(/ki$/, '')).filter((w) => w && !/^(?:saat|icin|olan|gunu|bir|kurdugum|kurulan)$/.test(w));
  if (!ws.length) return [];
  const hit = (list || []).filter((x) => { const hay = ` ${foldKeep(`${x.label || ''} ${whenText(x, now)} ${dayText(x.at, now, true)} ${GUN[new Date(x.at).getDay()]} ${new Date(x.at).getHours() < 12 ? 'sabah' : new Date(x.at).getHours() >= 17 ? 'aksam' : 'ogleden sonra'} ${x.sec ? `${x.sec / 60} dakika` : ''}`)} `; return ws.every((w) => (/^\d{1,2}$/.test(w) ? new RegExp(`(?:^|\\D)0?${w}(?::00|\\s|\\.)`).test(hay) : softIn(hay, w))); });
  const exact = hit.filter((x) => foldKeep(x.label || '').trim() === foldKeep(name).trim()); return exact.length ? exact : hit;
}

/* ---------- komutlar: liste, iptal, erteleme, takvim ---------- */
const N1 = '(?:hatirlatma|hatirlatici|animsatici|alarm|zamanlayici|sayac)', OFF = '(?:iptal\\s+et|sil|kaldir|kapat|durdur|temizle|bitir|sustur|cikar|iptal)';
const OFFQ = `(?:${OFF}|iptal\\s+eder\\s+${POL}|iptal\\s+edebilir\\s+${POL}|siler\\s+${POL}|silebilir\\s+${POL}|kaldirir\\s+${POL}|kapatir\\s+${POL}|kapatabilir\\s+${POL}|durdurur\\s+${POL})`;
/** "hatırlatmalarım", "alarmı iptal et", "2. hatırlatmayı sil", "toplantı hatırlatmasını 11'e al", "10 dakika ertele", "takvime ekle" → { act, … } ya da null */
export function parseRemindCmd(text, now = new Date()) {
  let raw = String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim(); if (!raw || raw.length > 120) return null;
  const asked = /\?\s*$/.test(raw); raw = raw.replace(/[\s.!?…]+$/u, '');
  let f = foldKeep(raw).replace(/[’‘`´]/g, "'"); if (f.length !== raw.length) return null;
  { const m = /^(?:(?:hey\s+)?(?:jarvis|class|asistan)\s*[,:-]?\s+)?(?:(?:lutfen|hadi|simdi|bana)\s+)*/.exec(f)[0].length; raw = raw.slice(m); f = f.slice(m); { const e = /\s+(?:lutfen|hemen|artik)$/.exec(f); if (e) { f = f.slice(0, e.index); raw = raw.slice(0, e.index); } } }
  const of = (w) => (/^(?:zamanlayici|sayac)/.test(w) ? { of: 'timer' } : {}); let m;
  if (new RegExp(`^(?:kurulu\\s+|acik\\s+|benim\\s+|tum\\s+)?${N1}l[ae]r(?:im|imi|i|imiz)?(?:\\s+(?:neler|ne|listesi|goster(?:ir\\s+${POL})?|listele|ac|var\\s+mi|getir))?$`).test(f)
    || new RegExp(`^(?:hangi|kac|ne)\\s+(?:tane\\s+)?${N1}(?:l[ae]r)?(?:im)?\\s+(?:var|kurulu)$`).test(f) || new RegExp(`^(?:kurulu\\s+)?${N1}(?:im)?\\s+(?:var|kurulu)\\s+m[iu]$`).test(f)
    || /^(?:bana\s+)?ne(?:y?i|ler[iı])?\s+hatirlatacaksin$/.test(f) || /^bugun\s+(?:ne|neler|hangi)\s+hatirlatma(?:lar)?(?:im)?\s+var$/.test(f)) return { act: 'remindList' };
  if (asked && !new RegExp(`${POL}$`).test(f)) return null;
  /* iptal */
  if ((m = new RegExp(`^(?:kurulu\\s+|butun\\s+|tum\\s+)*(${N1})l[ae]r(?:i|imi|imin\\s+hepsini|in\\s+hepsini|in\\s+tumunu)?\\s+(?:hepsini\\s+)?${OFFQ}$`).exec(f))) return { act: 'timerOff', all: true, ...of(m[1]) };
  if ((m = new RegExp(`^(?:(son|en\\s+son|son\\s+kurdugum)\\s+|bu\\s+|su\\s+)?(${N1})(?:yi|i|mi|imi)?\\s+${OFFQ}$`).exec(f))) return { act: 'timerOff', ...(m[1] ? { last: true } : {}), ...of(m[2]) };
  if ((m = new RegExp(`^(\\d{1,2})\\s*(?:\\.|numarali)?\\s*(${N1})(?:yi|i|mi|imi)?\\s+${OFFQ}$`).exec(f)) && /^\d{1,2}\s*(?:\.|numarali)/.test(f)) return { act: 'timerOff', n: Number(m[1]), ...of(m[2]) };
  if ((m = new RegExp(`^(.+?)\\s+(${N1})(?:sini|ini|yi|i|(larini|lerini|larimi|lari|leri))\\s+${OFFQ}$`).exec(f))) { const name = nameFor(raw.slice(0, m[1].length)); return name ? { act: 'timerOff', name, ...(m[3] ? { all: true } : {}), ...of(m[2]) } : null; }
  if ((m = /^(.+?)(?:\s+(?:bana|bir\s+daha|artik))*\s+hatirlatma(?:yin|na\s+gerek\s+yok)?$/.exec(f)) && isObj(m[1])) { const name = nameFor(raw.slice(0, m[1].length)); return name && !/^(?:bunu|sunu|onu|beni|bizi)$/.test(foldKeep(name)) ? { act: 'timerOff', name: name.replace(/['’]?[yn]?[ıiuüIİUÜ]$/u, '') } : null; }
  /* takvim: kurulu olanı takvim dosyası yapar */
  if ((m = new RegExp(`^(?:(?:(bu|son|su)\\s+)?(${N1})(l[ae]r)?(?:i|yi|imi|mi)?\\s+|(bunu|sunu|onu|hepsini)\\s+)?(?:da\\s+|de\\s+)?takvim(?:e|ime)\\s+(?:ekle|aktar|kaydet|yaz|koy|ekler\\s+${POL}|ekleyebilir\\s+${POL})$`).exec(f))) return { act: 'remindIcs', ...(m[3] || m[4] === 'hepsini' ? { all: true } : {}) };
  /* erteleme ve saat değiştirme */
  const span = `(?:(${SPAN})\\s+)?(?:daha\\s+|sonraya\\s+)?ertele(?:r\\s+${POL}|yebilir\\s+${POL}|sene)?`;
  if ((m = new RegExp(`^${span}$`).exec(f))) return { act: 'remindMove', sec: m[1] ? amountSec(m[1]) : 600 };
  if ((m = new RegExp(`^(?:(.+?)\\s+)?(${N1})(?:sini|ini|yi|i|mi|imi)?\\s+${span}$`).exec(f))) { const name = m[1] ? nameFor(raw.slice(0, m[1].length)) : ''; return { act: 'remindMove', sec: m[3] ? amountSec(m[3]) : 600, ...refOf(name) }; }
  if ((m = new RegExp(`^(?:(.+?)\\s+)?(${N1})(?:sini|ini|yi|i|mi|imi|sinin\\s+(?:saatini|zamanini)|nin\\s+(?:saatini|zamanini)|in\\s+(?:saatini|zamanini))\\s+(.+?)\\s+(?:al|ertele|cek|yap|degistir|kaydir|tasi|alir\\s+${POL}|erteler\\s+${POL}|yapar\\s+${POL})$`).exec(f))) {
    const name = m[1] ? nameFor(raw.slice(0, m[1].length)) : '', from = f.lastIndexOf(m[3], f.length - 1), S = scanner(f.slice(from, from + m[3].length)), W = parseWhen(S, raw.slice(from, from + m[3].length), { loose: true });
    const left = labelOf(raw.slice(from, from + m[3].length), S.cut); if (left || W.bad || W.every || W.before || W.times.length > 1 || (!W.times.length && !W.date)) return null;
    return { act: 'remindMove', when: { date: W.date, time: W.times[0] || null }, ...refOf(name) };
  }
  return null;
}
const nameFor = (s) => String(s || '').trim().replace(/^(?:kurduğum|kurulan|benim)\s+/iu, '').replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').replace(/\s+için$/iu, '').trim().slice(0, 80);
const refOf = (name) => { if (!name) return {}; const m = /^(\d{1,2})\s*(?:\.|numaral[ıi])$/iu.exec(name); return m ? { n: Number(m[1]) } : /^(?:bu|şu|son)$/iu.test(name) ? {} : { name }; };
/** Kurulu kaydın yeni vakti. when.time yoksa saat, when.date yoksa gün korunur. → { at, h, mi } ya da { past } */
export function movedTo(x, when, now = new Date()) {
  const d = new Date(x.at), t = when.time || { h: d.getHours(), m: d.getMinutes(), exact: true };
  if (x.every && x.every.type !== 'min') { const r = resolve({ date: null, every: x.every }, t, now, x.verb === 'uyandir' || x.verb === 'alarm'); return Number.isFinite(r.at) ? { at: r.at, h: r.h, mi: r.mi } : { past: true }; }
  if (when.date) { const r = resolve({ date: when.date }, t, now, x.verb === 'uyandir' || x.verb === 'alarm'); return r.past || !Number.isFinite(r.at) ? { past: true } : { at: r.at, h: r.h, mi: r.mi }; }
  /* yalnız saat: kaydın kendi günü; gün içinde öğleden önce/sonra belli değilse eski saate yakın olan */
  const c = clock(t.h, t.exact, t.part || ''), hs = c ? [c[0]] : [t.h % 12, (t.h % 12) + 12], old = d.getHours() * 60 + d.getMinutes();
  const h = hs.sort((a, b) => Math.abs(a * 60 + t.m - old) - Math.abs(b * 60 + t.m - old))[0], n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (c ? c[1] : 0), h, t.m, 0, 0);
  return +n > +now ? { at: +n, h, mi: t.m } : { past: true };
}

/* ---------- takvim dosyası (.ics): Class kapalıyken telefonun takvimi çalar ---------- */
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/* satır en çok 75 bayt; devamı bir boşlukla başlar (UTF-8 harfi bölünmez) */
function fold75(line) { const out = []; let cur = '', n = 0; for (const ch of line) { const b = new TextEncoder().encode(ch).length; if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; } out.push(cur); return out.join('\r\n '); }
const stamp = (d) => `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
export function toIcs(list, now = new Date()) {
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], utc = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const rule = (E) => (E.type === 'day' ? `FREQ=DAILY${E.n > 1 ? `;INTERVAL=${E.n}` : ''}` : E.type === 'week' ? `FREQ=WEEKLY;BYDAY=${E.days.map((d) => BY[d]).join(',')}` : E.type === 'month' ? `FREQ=MONTHLY;BYMONTHDAY=${E.day === 31 ? -1 : E.day}` : E.type === 'year' ? 'FREQ=YEARLY' : `FREQ=MINUTELY;INTERVAL=${E.n}`);
  const rows = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Class//Hatirlatma//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const x of list) {
    const name = x.label ? x.label[0].toLocaleUpperCase('tr') + x.label.slice(1) : x.verb === 'uyandir' ? 'Uyanma vakti' : 'Hatırlatma';
    rows.push('BEGIN:VEVENT', `UID:${x.id}@class`, `DTSTAMP:${utc}`, `DTSTART:${stamp(new Date(x.at))}`, 'DURATION:PT15M', `SUMMARY:${esc(name)}`, ...(x.every ? [`RRULE:${rule(x.every)}`] : []),
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(name)}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
  }
  rows.push('END:VCALENDAR'); return rows.map(fold75).join('\r\n') + '\r\n';
}
