/* Fotoğraf bilgisi (EXIF) okuma ve yeniden kodlamadan silme — saf, Node'da sınanır. Dönüştürücü (convert.js) ve sohbet kullanır.
   Okunan: konum (GPS), yükseklik, çekim zamanı, cihaz, lens, seri no, yazılım, sanatçı, telif.
   Silme: JPEG'de EXIF/XMP (APP1), IPTC (APP13), yorum ve diğer uygulama blokları; PNG'de metin/EXIF/zaman; WEBP'de EXIF/XMP.
   Görüntü yeniden kodlanmaz (kalite kaybı yok). JPEG'de fotoğrafın yönü (dik/yan) kaybolmasın diye yalnız "Yön" bilgisi
   küçük, yeni bir EXIF bloğu olarak geri yazılır; konum, cihaz, zaman ve seri no gider. */
import { fold } from './translate-chat.js';

const str = (u8, a, b) => String.fromCharCode(...u8.subarray(a, b));
const view = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);

/** TIFF bloğu → { i0, ex, gps } (etiket numarası → değer) */
export function tiff(u8) {
  const dv = view(u8); const le = dv.getUint16(0) === 0x4949; const g16 = (o) => dv.getUint16(o, le), g32 = (o) => dv.getUint32(o, le);
  const SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const ifd = (o) => {
    const out = {}; if (!o || o + 2 > u8.length) return out; const n = g16(o);
    for (let i = 0; i < n; i++) {
      const e = o + 2 + i * 12; if (e + 12 > u8.length) break; const tag = g16(e), type = g16(e + 2), cnt = g32(e + 4), size = (SZ[type] || 1) * cnt; const vo = size > 4 ? g32(e + 8) : e + 8; if (vo + size > u8.length) continue;
      if (type === 2) out[tag] = new TextDecoder().decode(u8.subarray(vo, vo + cnt)).replace(/\0+$/, '').trim();
      else if (type === 3) out[tag] = cnt === 1 ? g16(vo) : [...Array(cnt)].map((_, j) => g16(vo + 2 * j));
      else if (type === 4) out[tag] = cnt === 1 ? g32(vo) : [...Array(cnt)].map((_, j) => g32(vo + 4 * j));
      else if (type === 5 || type === 10) out[tag] = [...Array(cnt)].map((_, j) => { const a = type === 5 ? g32(vo + 8 * j) : dv.getInt32(vo + 8 * j, le), b = type === 5 ? g32(vo + 8 * j + 4) : dv.getInt32(vo + 8 * j + 4, le); return b ? a / b : 0; });
    }
    return out;
  };
  const i0 = ifd(g32(4)); const ex = i0[0x8769] ? ifd(i0[0x8769]) : {}; const gps = i0[0x8825] ? ifd(i0[0x8825]) : {};
  return { i0, ex, gps };
}
/** JPEG / PNG / WEBP içindeki TIFF (EXIF) bloğu; yoksa null */
export function exifBlock(u8) {
  if (!u8 || u8.length < 12) return null;
  const dv = view(u8);
  if (dv.getUint16(0) === 0xffd8) { /* JPEG */
    let o = 2; while (o + 4 < u8.length && u8[o] === 0xff) { const m = u8[o + 1], len = dv.getUint16(o + 2); if (m === 0xda) break; if (m === 0xe1 && str(u8, o + 4, o + 8) === 'Exif') return u8.subarray(o + 10, o + 2 + len); o += 2 + len; }
  } else if (dv.getUint32(0) === 0x89504e47) { /* PNG eXIf */
    let o = 8; while (o + 8 < u8.length) { const len = dv.getUint32(o), type = str(u8, o + 4, o + 8); if (type === 'eXIf') return u8.subarray(o + 8, o + 8 + len); o += 12 + len; }
  } else if (str(u8, 0, 4) === 'RIFF' && str(u8, 8, 12) === 'WEBP') {
    let o = 12; while (o + 8 < u8.length) { const id = str(u8, o, o + 4), len = dv.getUint32(o + 4, true); if (id === 'EXIF') { const b = u8.subarray(o + 8, o + 8 + len); return str(b, 0, 4) === 'Exif' ? b.subarray(6) : b; } o += 8 + len + (len & 1); }
  }
  return null;
}
/** Okunabilir satırlar: [ad, değer, kişisel mi]; EXIF yoksa null */
export function exifInfo(u8) {
  const b = exifBlock(u8); if (!b) return null; let t; try { t = tiff(b); } catch { return null; }
  const { i0, ex, gps } = t; const rows = [];
  const dms = (v, ref) => (Array.isArray(v) && v.length >= 3 ? (v[0] + v[1] / 60 + v[2] / 3600) * (/[SW]/.test(ref || '') ? -1 : 1) : null);
  const lat = dms(gps[2], gps[1]), lon = dms(gps[4], gps[3]);
  if (lat != null && lon != null) rows.push(['Konum', `${lat.toFixed(5)}, ${lon.toFixed(5)}`, true]);
  if (gps[6]) rows.push(['Yükseklik', `${Math.round(gps[6][0])} m`, true]);
  const when = ex[0x9003] || i0[0x0132]; if (when) rows.push(['Çekim zamanı', when, true]);
  const dev = [i0[0x010f], i0[0x0110]].filter(Boolean).join(' '); if (dev) rows.push(['Cihaz', dev, true]);
  if (ex[0xa434]) rows.push(['Lens', ex[0xa434], false]);
  if (ex[0xa431]) rows.push(['Seri no', ex[0xa431], true]);
  if (i0[0x0131]) rows.push(['Yazılım', i0[0x0131], false]);
  if (i0[0x013b]) rows.push(['Sanatçı', i0[0x013b], true]);
  if (i0[0x8298]) rows.push(['Telif', i0[0x8298], false]);
  return rows;
}
/** Konum (GPS) bilgisi; yoksa null */
export function exifGps(u8) {
  const r = (exifInfo(u8) || []).find((x) => x[0] === 'Konum'); if (!r) return null;
  const [lat, lon] = r[1].split(',').map(Number); return { lat, lon };
}
/** JPEG yönü (1 = düz; 6 = 90° sağa…); yoksa 1 */
export function exifOrientation(u8) {
  const b = exifBlock(u8); if (!b) return 1; try { const o = tiff(b).i0[0x0112]; return o >= 1 && o <= 8 ? o : 1; } catch { return 1; }
}
/** Yalnız "Yön" etiketi olan en küçük EXIF bloğu (APP1, büyük uçlu) */
export function orientationApp1(o) {
  const u = new Uint8Array(36); const dv = view(u);
  u.set([0xff, 0xe1]); dv.setUint16(2, 34);
  u.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4); /* "Exif\0\0" */
  u.set([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8], 10); /* "MM", 42, IFD0 @ 8 */
  dv.setUint16(18, 1); dv.setUint16(20, 0x0112); dv.setUint16(22, 3); dv.setUint32(24, 1); dv.setUint16(28, o); dv.setUint32(32, 0);
  return u;
}
/** Yeniden kodlamadan meta veri siler → { blob, how, kind }; desteklenmeyen biçimde null. JPEG'de yön korunur. */
export function stripMeta(u8) {
  const dv = view(u8); const parts = [];
  if (dv.getUint16(0) === 0xffd8) {
    const orient = exifOrientation(u8);
    parts.push(u8.subarray(0, 2)); let o = 2, putOrient = orient !== 1;
    while (o + 4 <= u8.length) {
      if (u8[o] !== 0xff) throw new Error('JPEG yapısı okunamadı.');
      const m = u8[o + 1]; if (m === 0xda) { if (putOrient) { parts.push(orientationApp1(orient)); putOrient = false; } parts.push(u8.subarray(o)); break; }
      if (m === 0xff) { o++; continue; }
      if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { parts.push(u8.subarray(o, o + 2)); o += 2; continue; }
      const len = dv.getUint16(o + 2); const drop = m === 0xe1 || m === 0xed || m === 0xfe || (m >= 0xe3 && m <= 0xef && m !== 0xee);
      if (!drop) parts.push(u8.subarray(o, o + 2 + len));
      if (putOrient && m === 0xe0) { parts.push(orientationApp1(orient)); putOrient = false; } /* JFIF (APP0) en başta kalır, yön hemen ardından */
      else if (putOrient && m !== 0xe0 && !drop) { parts.splice(parts.length - 1, 0, orientationApp1(orient)); putOrient = false; }
      o += 2 + len;
    }
    return { blob: new Blob(parts, { type: 'image/jpeg' }), kind: 'jpeg', how: 'JPEG: konum, cihaz, zaman (EXIF), XMP, IPTC ve yorumlar silindi; görüntü yeniden kodlanmadı' + (orient !== 1 ? ', fotoğrafın yönü korundu.' : '.') };
  }
  if (dv.getUint32(0) === 0x89504e47) {
    parts.push(u8.subarray(0, 8)); let o = 8;
    while (o + 8 <= u8.length) { const len = dv.getUint32(o), type = str(u8, o + 4, o + 8); if (!['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(type)) parts.push(u8.subarray(o, o + 12 + len)); o += 12 + len; if (type === 'IEND') break; }
    return { blob: new Blob(parts, { type: 'image/png' }), kind: 'png', how: 'PNG: metin, EXIF ve zaman blokları silindi; görüntü yeniden kodlanmadı.' };
  }
  if (str(u8, 0, 4) === 'RIFF' && str(u8, 8, 12) === 'WEBP') {
    const chunks = []; let o = 12;
    while (o + 8 <= u8.length) { const id = str(u8, o, o + 4), len = dv.getUint32(o + 4, true), end = o + 8 + len + (len & 1); if (id !== 'EXIF' && id !== 'XMP ') { const c = u8.slice(o, Math.min(end, u8.length)); if (id === 'VP8X') c[8] &= ~0x0c; chunks.push(c); } o = end; }
    const size = 4 + chunks.reduce((n, c) => n + c.length, 0); const h = new Uint8Array(12); h.set(u8.subarray(0, 12)); new DataView(h.buffer).setUint32(4, size, true);
    return { blob: new Blob([h, ...chunks], { type: 'image/webp' }), kind: 'webp', how: 'WEBP: EXIF ve XMP silindi; görüntü yeniden kodlanmadı.' };
  }
  return null;
}
/** Kişisel bilgi var mı (konum, zaman, cihaz, seri no, sanatçı) */
export const hasPersonal = (rows) => !!(rows || []).some((r) => r[2]);

/* ---------- sohbet komutları ----------
   Ekli fotoğrafla: "konum bilgisini sil", "exif sil", "meta veriyi temizle" → temiz kopya; "konum bilgisini göster", "exif göster",
   "fotoğraf nerede çekilmiş" → bilgiler. Eksiz: "konum gizliliği", "konum gizliliğini aç / kapat". */
const META_WORD = String.raw`(?:konum(?:\s+bilgi(?:si|sini|leri|lerini)?)?|konumu(?:nu)?|gps(?:\s+bilgisini)?|exif(?:\s+bilgi(?:si|sini|lerini)?)?|exifi|meta\s*veri(?:yi|si|sini|leri|lerini)?|metadata(?:yi|sini)?|fotograf\s+bilgi(?:si|sini|lerini)|cihaz\s+bilgisini|kisisel\s+bilgileri)`;
const STRIP_RX = new RegExp(String.raw`^(?:(?:bu\s+)?(?:fotograf(?:taki|in|lardaki|larin)?|resim(?:deki|in)?|gorsel(?:deki|in)?)\s+)?${META_WORD}\s+(?:sil|temizle|kaldir|at|yok\s+et)$`);
const SHOW_RX = new RegExp(String.raw`^(?:(?:bu\s+)?(?:fotograf(?:taki|in|lardaki|larin)?|resim(?:deki|in)?|gorsel(?:deki|in)?)\s+)?${META_WORD}\s+(?:goster|oku|ne|neler|nedir|var\s*mi)$|^(?:bu\s+)?(?:fotograf|resim)\s+nerede\s+cekil(?:mis|di)$`);
const PRIV_RX = /^(?:konum|exif|fotograf|foto|gorsel)\s+gizlili(?:gi|gini|k)(?:\s+(ac|kapat|acik|kapali|ne durumda|durumu))?$/;

export function mediaIntent(t, { hasImage = false } = {}) {
  const s = fold(t).replace(/[.!?…]+$/g, '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > 90) return null;
  const p = s.match(PRIV_RX);
  if (p) return { kind: 'privacy', on: p[1] ? (/^ac/.test(p[1]) ? true : /^kapa/.test(p[1]) ? false : null) : null };
  if (!hasImage) return null;
  if (STRIP_RX.test(s)) return { kind: 'meta', mode: 'strip' };
  if (SHOW_RX.test(s)) return { kind: 'meta', mode: 'show' };
  return null;
}
