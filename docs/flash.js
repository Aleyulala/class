/* Flash (SWF) dosyaları — saf, Node'da sınanır. Sohbetteki Flash oynatıcı (flash-ui.js) kullanır.
   Oynatma Ruffle ile yapılır (açık kaynak Flash oynatıcı, MIT / Apache-2.0; https://ruffle.rs). Ruffle ilk kullanımda
   sabit sürümlü adresten bir kez indirilir; sonra tarayıcı önbelleğinden açılır.
   Bu dosya: SWF tanıma, başlık bilgisi (sürüm, sıkıştırma, boyut, kare hızı, ActionScript türü), sohbet komutu ayrıştırma. */
import { fold } from './translate-chat.js';

export const RUFFLE_VER = '0.8.0';
export const RUFFLE_BASE = `https://cdn.jsdelivr.net/npm/@ruffle-rs/ruffle@${RUFFLE_VER}/`;
/** İndirilen yaklaşık boyut (ruffle.js + tarayıcının seçtiği tek WASM dosyası) */
export const RUFFLE_MB = 15;

const COMP = { F: 'yok', C: 'zlib', Z: 'LZMA' };

/** SWF mi? İlk üç bayt FWS / CWS / ZWS, dördüncüsü sürüm (1-50). Dönen: 'F' | 'C' | 'Z' | '' */
export function swfKind(u8) {
  if (!u8 || u8.length < 8) return '';
  const k = String.fromCharCode(u8[0]); const ok = 'FCZ'.includes(k) && u8[1] === 0x57 && u8[2] === 0x53 && u8[3] >= 1 && u8[3] <= 50;
  return ok ? k : '';
}
export const isSwf = (u8) => !!swfKind(u8);
export const isSwfName = (name) => /\.swf$/i.test(String(name || ''));

/** zlib (CWS) gövdesinden en çok `max` bayt açar (tamamı gerekmez: başlık ve ilk etiketler yeter) */
async function inflateHead(u8, max) {
  if (typeof DecompressionStream !== 'function') return null;
  const ds = new DecompressionStream('deflate');
  const w = ds.writable.getWriter(); w.write(u8).catch(() => {}); w.close().catch(() => {});
  const r = ds.readable.getReader(); const parts = []; let n = 0;
  try {
    while (n < max) { const { value, done } = await r.read(); if (done) break; parts.push(value); n += value.length; }
  } catch { if (!n) return null; } finally { r.cancel().catch(() => {}); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Açık (sıkıştırılmamış) gövdeyi okur: sahne boyutu, kare hızı, kare sayısı, ActionScript 3, arka plan, başlık */
export function parseBody(b, version) {
  const out = {};
  if (!b || b.length < 2) return out;
  /* RECT: 5 bit uzunluk, sonra 4 işaretli değer (twip = 1/20 piksel) */
  const nb = b[0] >> 3; let bit = 5;
  const read = (n) => { let v = 0; for (let i = 0; i < n; i++, bit++) { const by = b[bit >> 3]; if (by === undefined) return NaN; v = (v << 1) | ((by >> (7 - (bit & 7))) & 1); } return v; };
  const sread = (n) => { const v = read(n); return n && v & (1 << (n - 1)) ? v - (1 << n) : v; };
  const xmin = sread(nb), xmax = sread(nb), ymin = sread(nb), ymax = sread(nb);
  let o = (bit + 7) >> 3;
  if ([xmin, xmax, ymin, ymax].some(Number.isNaN) || o + 4 > b.length) return out;
  out.width = Math.round((xmax - xmin) / 20); out.height = Math.round((ymax - ymin) / 20);
  out.fps = b[o + 1] + b[o] / 256; out.frames = b[o + 2] | (b[o + 3] << 8); o += 4;
  /* etiketler: ilk kareye kadar FileAttributes (69), SetBackgroundColor (9), Metadata (77) aranır */
  out.as3 = version >= 9 ? null : false;
  for (let k = 0; k < 64 && o + 2 <= b.length; k++) {
    const h = b[o] | (b[o + 1] << 8); let len = h & 0x3f; const code = h >> 6; o += 2;
    if (len === 0x3f) { if (o + 4 > b.length) break; len = (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; o += 4; }
    if (code === 0 || code === 1) break; /* End / ShowFrame */
    if (code === 69 && o < b.length) out.as3 = (b[o] & 0x08) !== 0;
    else if (code === 9 && o + 3 <= b.length) out.bg = '#' + [b[o], b[o + 1], b[o + 2]].map((x) => x.toString(16).padStart(2, '0')).join('');
    else if (code === 77 && o + len <= b.length) {
      const x = new TextDecoder().decode(b.subarray(o, o + Math.min(len, 8000)));
      const t = x.match(/<dc:title>(?:<rdf:Alt>\s*<rdf:li[^>]*>)?([^<]{1,120})</i); if (t) out.title = t[1].trim();
    }
    o += len;
  }
  return out;
}

/** SWF başlık bilgisi; SWF değilse null. LZMA (ZWS) gövdesi açılmaz: yalnız sürüm ve boyut döner. */
export async function swfInfo(u8) {
  const k = swfKind(u8); if (!k) return null;
  const version = u8[3]; const size = (u8[4] | (u8[5] << 8) | (u8[6] << 16) | (u8[7] << 24)) >>> 0;
  const info = { version, compression: COMP[k], size, packed: u8.length };
  let body = null;
  if (k === 'F') body = u8.subarray(8);
  else if (k === 'C') body = await inflateHead(u8.subarray(8), 256 * 1024);
  return Object.assign(info, parseBody(body, version));
}

const num = (n) => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
const mb = (b) => (b >= 1e6 ? `${num(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
/** Sohbette gösterilen tek satır: "SWF 9 · 550×400 · 24 kare/sn · 120 kare · ActionScript 3 · zlib sıkıştırılmış · 1,2 MB" */
export function infoLine(i) {
  if (!i) return '';
  const p = [`SWF ${i.version}`];
  if (i.width && i.height) p.push(`${i.width}×${i.height}`);
  if (i.fps) p.push(`${num(i.fps)} kare/sn`);
  if (i.frames) p.push(`${i.frames} kare`);
  p.push(i.as3 === true ? 'ActionScript 3' : i.as3 === false ? 'ActionScript 1/2' : 'ActionScript bilinmiyor');
  if (i.compression && i.compression !== 'yok') p.push(`${i.compression} sıkıştırılmış`);
  if (i.packed) p.push(mb(i.packed));
  return p.join(' · ');
}
/** Ruffle'ın uyumluluk notu (dürüst): AS1/2 içerik büyük ölçüde, AS3 içeriğin çoğu çalışır; bazıları eksik çalışabilir */
export function compatNote(i) {
  if (i?.as3 === false) return 'Eski (ActionScript 1/2) Flash içeriği Ruffle’da genellikle sorunsuz çalışır.';
  if (i?.as3 === true) return 'ActionScript 3 içeriğin çoğu Ruffle’da çalışır; bazı oyunlarda eksik özellik ya da hata olabilir.';
  return 'Ruffle çoğu Flash içeriğini oynatır; bazı oyunlarda eksik özellik ya da hata olabilir.';
}

/* ---------- sohbet komutu ---------- */
const URL_RX = /\bhttps?:\/\/[^\s<>"'`]+/i;
/* "gemini flash", "flash kart", "flaş bellek", "flaşı aç" (fener) gibi Flash oynatıcıyla ilgisiz cümleler */
const NOT_RX = /\b(gemini|model(i|ini|imi)?|kart(lar|lari|i)?|card|flashcard|bellek|usb|surucu|disk|fener|isik|kamera|bilgi kart)/;
const FL_RX = /\b(flash|swf|shockwave)\b|\bflas\s+(oyun|oynatici|player|animasyon|dosya)/;
const VERB_RX = /\b(oynat|oynatici|oynaticisi|ac|acar|baslat|calistir|oyna|oynamak|player|yukle|izle|goster|oyun|oyunu|oyunlari|animasyon)/;
const HELP_RX = /\b(nedir|nasil|ne ise yarar|yardim|destek|calisir mi|var mi)\b/;

/** Sohbet cümlesi Flash oynatıcı isteği mi?
    → { kind: 'url', url } | { kind: 'play' } (ekli .swf ile) | { kind: 'open' } | { kind: 'help' } | null */
export function flashIntent(t, { hasSwf = false } = {}) {
  const raw = String(t || '').trim(); const s = fold(raw).replace(/\s+/g, ' ');
  const u = raw.match(URL_RX)?.[0]?.replace(/[),.;!?]+$/, '');
  if (u && /\.swf(?:[?#]|$)/i.test(u)) return { kind: 'url', url: u };
  if (hasSwf && (!s || s.length <= 60 && (FL_RX.test(s) || VERB_RX.test(s)))) return { kind: 'play' };
  if (!s || s.length > 120 || NOT_RX.test(s) || !FL_RX.test(s)) return null;
  if (HELP_RX.test(s) && !u) return { kind: 'help' };
  if (u) return { kind: 'url', url: u };
  if (VERB_RX.test(s) || /^(flash|swf)( oynatici)?$/.test(s)) return { kind: 'open' };
  return null;
}
/** Adres yazılan cevaptan SWF adresi (yoksa '') */
export function swfUrlOf(t) { const u = String(t || '').match(URL_RX)?.[0]?.replace(/[),.;!?]+$/, ''); return u || ''; }
/** Adresten dosya adı */
export function swfNameOf(url) { try { const p = new URL(url).pathname.split('/').filter(Boolean).pop() || 'flash.swf'; return decodeURIComponent(p); } catch { return 'flash.swf'; } }
