/* Class: kütüphanesiz belge ve medya okuyucu.
   - DOCX / PPTX / XLSX / ODT / ODP / EPUB: ZIP içinden XML okunur (DecompressionStream 'deflate-raw').
   - Ses / video: tarayıcıda çözülür, 16 kHz mono WAV'a çevrilir, yerel sunucunun Whisper motoruna gönderilir.
   - chunkText: kaynağın metnini arama parçalarına böler. */
import { chunkCode } from './code.js';

/* ---- ZIP (yalnızca okuma; merkezi dizinden) ---- */
const RAW_INFLATE = (() => { try { return !!new DecompressionStream('deflate-raw'); } catch { return false; } })();
const decodePath = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
async function unzip(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('ZIP dizini bulunamadı (dosya bozuk olabilir).');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const files = new Map(); const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    files.set(name, { method, csize, off }); p += 46 + nlen + xlen + clen;
  }
  return {
    names: () => [...files.keys()],
    async text(name) {
      const f = files.get(name); if (!f) return null;
      const lnl = dv.getUint16(f.off + 26, true), lxl = dv.getUint16(f.off + 28, true);
      const data = u8.subarray(f.off + 30 + lnl + lxl, f.off + 30 + lnl + lxl + f.csize);
      if (f.method === 0) return dec.decode(data);
      if (f.method !== 8) throw new Error('Desteklenmeyen sıkıştırma yöntemi');
      if (!RAW_INFLATE) throw new Error('Bu tarayıcı sıkıştırılmış belgeleri açamıyor (deflate-raw desteklenmiyor). Tarayıcıyı güncelleyin ya da Class yerel uygulamasını kullanın.');
      const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(ds).text();
    },
  };
}
const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
const tidy = (s) => s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
/* Word: paragraf (w:p) başına satır, sekme ve satır sonu korunur */
function wordText(doc) {
  const out = [];
  doc.querySelectorAll('p').forEach((p) => { let s = ''; p.querySelectorAll('t, tab, br').forEach((n) => { s += n.localName === 't' ? n.textContent : n.localName === 'tab' ? '\t' : '\n'; }); out.push(s); });
  return out.join('\n');
}
async function docx(z) { const t = await z.text('word/document.xml'); if (!t) throw new Error('word/document.xml yok'); return tidy(wordText(xml(t))); }
async function pptx(z) {
  const slides = z.names().filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
  const out = [];
  for (const [i, n] of slides.entries()) { const d = xml(await z.text(n)); const paras = [...d.getElementsByTagNameNS('*', 'p')].map((p) => [...p.getElementsByTagNameNS('*', 't')].map((t) => t.textContent).join('')).filter(Boolean); out.push(`## Slayt ${i + 1}\n${paras.join('\n')}`); }
  return tidy(out.join('\n\n'));
}
/* ---- Excel ----
   Düz taramayla okunur (DOMParser yüz bin hücrede yavaş ve bellek yer). Boş hücre yerini korur, tarih biçimli sayı tarih olarak yazılır,
   sayfa adı ve sırası workbook.xml'den gelir. Hücreler sekmeyle ayrılır (önizleme de buna bakar). */
const tag = (n, f = 'g') => new RegExp(`<(?:\\w+:)?${n}(?=[\\s/>])([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${n}>)`, f);
const unx = (s) => (s.includes('&') ? s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, h, n) => (d || h ? String.fromCodePoint(d ? +d : parseInt(h, 16)) : { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[n] ?? m)) : s);
const attr = (a, n) => { const m = new RegExp(`\\s(?:\\w+:)?${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(a); return m ? unx(m[1] ?? m[2]) : undefined; };
const [X_ROW, X_C, X_T, X_RPH] = ['row', 'c', 't', 'rPh'].map((n) => tag(n)), X_V = tag('v', ''), X_F = tag('f', '');
const cellClean = (s) => s.replace(/_x([\dA-F]{4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\s+/g, ' ').trim();
/* zengin metin parça parça durur (<r><t>…): hepsi birleştirilir, okunuş notu (rPh) alınmaz */
const richText = (x) => { let s = ''; for (const m of x.replace(X_RPH, '').matchAll(X_T)) s += m[2] || ''; return cellClean(unx(s)); };
const plainNum = (v) => { const n = +v; return v === '' || !Number.isFinite(n) ? v : String(+n.toPrecision(15)); };
/** Sayı biçimi → 'd' (tarih), 't' (saat), 's' (saniye) harfleri; tarih değilse ''. Tırnak, kaçış ve [Renk] parçaları tarih harfi sayılmaz ([h] süre biçimidir). */
export function dateKind(id, code) {
  if (code == null) return id === 22 ? 'dt' : (id >= 14 && id <= 17) || (id >= 27 && id <= 36) || (id >= 50 && id <= 58) ? 'd' : id >= 18 && id <= 21 ? 't' : id >= 45 && id <= 47 ? 'ts' : '';
  const c = code.replace(/"[^"]*"|\\.|[_*]./g, '').replace(/\[(?!(?:h+|m+|s+)\])[^\]]*\]/gi, '').split(';')[0].toLowerCase().trim();
  if (/^(?:general|standard|genel|@)?$/.test(c)) return '';
  const t = /[hs]/.test(c), d = /[dy]/.test(c) || (!t && c.includes('m'));
  return (d ? 'd' : '') + (t ? 't' : '') + (c.includes('s') ? 's' : '');
}
export function dateText(v, kind, d1904 = false) {
  let n = +v; const d = kind.includes('d'), t = kind.includes('t'), p = (x) => String(x).padStart(2, '0');
  if (d && d1904) n += 1462;
  if (!Number.isFinite(n) || n < 0 || n >= 2958466 || (n < 1 && !t)) return plainNum(v);
  const sec = Math.round(n * 86400), hms = (x) => `${p(Math.floor(x / 3600))}:${p(Math.floor(x / 60) % 60)}${kind.includes('s') ? ':' + p(x % 60) : ''}`;
  if (!d || n < 1) return hms(sec);
  const u = new Date(Date.UTC(1899, 11, 30) + (Math.floor(sec / 86400) + (n < 60 ? 1 : 0)) * 864e5); /* Excel 1900'ü artık yıl sanır: ilk 59 gün bir kayıktır */
  return `${p(u.getUTCDate())}.${p(u.getUTCMonth() + 1)}.${u.getUTCFullYear()}${t ? ' ' + hms(sec % 86400) : ''}`;
}
const colAt = (s) => { let n = 0; for (const c of s) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
async function xlsx(z) {
  const names = z.names(), read = async (rx) => { const n = names.find((x) => rx.test(x)); return (n && await z.text(n)) || ''; };
  const wbName = names.find((x) => /^xl\/workbook\d*\.xml$/i.test(x)), wb = (wbName && await z.text(wbName)) || '', rels = (wbName && await z.text(`xl/_rels/${wbName.slice(3)}.rels`)) || '';
  const shared = [...(await read(/^xl\/sharedStrings\d*\.xml$/i)).matchAll(tag('si'))].map((m) => richText(m[2] || ''));
  const st = await read(/^xl\/styles\d*\.xml$/i), codes = new Map([...(tag('numFmts', '').exec(st)?.[2] || '').matchAll(tag('numFmt'))].map((m) => [+attr(m[1], 'numFmtId'), attr(m[1], 'formatCode')]));
  const kinds = [...(tag('cellXfs', '').exec(st)?.[2] || '').matchAll(tag('xf'))].map((m) => { const id = +attr(m[1], 'numFmtId') || 0; return dateKind(id, codes.get(id)); });
  const d1904 = /^(?:1|true)$/.test(attr(tag('workbookPr', '').exec(wb)?.[1] || '', 'date1904') || '');
  const path = new Map([...rels.matchAll(tag('Relationship'))].map((m) => [attr(m[1], 'Id'), new URL(attr(m[1], 'Target') || '', 'http://x/xl/').pathname.slice(1)]));
  let sheets = [...wb.matchAll(tag('sheet'))].map((m) => [path.get(attr(m[1], 'id')), attr(m[1], 'name')]).filter(([f]) => /worksheets\//.test(f || '') && names.includes(f));
  if (!sheets.length) sheets = names.filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => (+a.match(/\d+/)?.[0] || 0) - (+b.match(/\d+/)?.[0] || 0)).map((n) => [n, n.split('/').pop().replace('.xml', '')]);
  const value = (a, x) => {
    const t = /\st=["'](\w+)/.exec(a)?.[1], v = X_V.exec(x); if (t === 'inlineStr') return richText(x);
    const s = (v?.[2] || '').trim(); if (!s && t !== 'str') { const f = X_F.exec(x)?.[2]; return f ? '=' + cellClean(unx(f)) : v ? '' : richText(x); } /* hesaplanmamış formül */
    if (t === 's') return shared[+s] ?? '';
    if (t === 'b') return s === '1' ? 'DOĞRU' : 'YANLIŞ';
    if (t === 'd') return s.replace(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d:\d\d))?.*$/, (_, y, m, d, h) => `${d}.${m}.${y}${h && h !== '00:00' ? ' ' + h : ''}`);
    if (t === 'str' || t === 'e') return cellClean(unx(s));
    const k = s && kinds[+/\ss=["'](\d+)/.exec(a)?.[1] || 0]; return k ? dateText(s, k, d1904) : plainNum(s);
  };
  const out = [];
  for (const [file, name] of sheets) {
    const rows = [], used = new Set(); let last = 0;
    for (const m of (await z.text(file)).matchAll(X_ROW)) {
      const no = +/\sr=["'](\d+)/.exec(m[1])?.[1] || last + 1, row = []; let col = -1;
      for (const c of (m[2] || '').matchAll(X_C)) { const a = /\sr=["']([A-Z]+)\d/.exec(c[1]); col = a ? colAt(a[1]) : col + 1; const v = value(c[1], c[2] || ''); if (v) { row[col] = v; used.add(col); } }
      if (rows.length && no > last + 1) rows.push(null); /* atlanan satır: altındaki ayrı bir tablo olabilir */
      last = no; rows.push(row.length ? row : null);
    }
    const cols = [...used].sort((a, b) => a - b); if (!cols.length) continue;
    out.push(`## ${name}\n${rows.map((r) => (r ? cols.map((c) => r[c] || '').join('\t') : '')).join('\n').replace(/^\n+/, '')}`);
  }
  return tidy(out.join('\n\n'));
}
async function odf(z) {
  const d = xml(await z.text('content.xml')); const out = [];
  d.querySelectorAll('h, p').forEach((p) => out.push(p.textContent));
  return tidy(out.join('\n'));
}
async function epub(z) {
  const c = xml(await z.text('META-INF/container.xml')); const opfPath = c.querySelector('rootfile')?.getAttribute('full-path'); if (!opfPath) throw new Error('EPUB içindekiler bulunamadı');
  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  const opf = xml(await z.text(opfPath)); const items = {}; opf.querySelectorAll('manifest > item').forEach((i) => (items[i.getAttribute('id')] = i.getAttribute('href')));
  const out = [];
  for (const ref of opf.querySelectorAll('spine > itemref')) {
    const href = items[ref.getAttribute('idref')]; if (!href) continue;
    const t = await z.text(decodePath(base + href)); if (!t) continue;
    const h = new DOMParser().parseFromString(t, 'text/html'); h.querySelectorAll('script,style').forEach((n) => n.remove()); h.body?.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,div,br,tr,blockquote').forEach((n) => n.append('\n'));
    out.push(h.body?.innerText || h.body?.textContent || '');
  }
  return tidy(out.join('\n\n'));
}
export const DOC_RX = /\.(docx|pptx|xlsx|odt|odp|ods|epub)$/i;
export const MEDIA_RX = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|webm|mp4|m4v|mov|mkv)$/i;
export async function readDoc(file) {
  const z = await unzip(await file.arrayBuffer()); const ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'docx') return docx(z);
  if (ext === 'pptx') return pptx(z);
  if (ext === 'xlsx') return xlsx(z);
  if (ext === 'epub') return epub(z);
  return odf(z);
}

/* ---- Metin → arama parçaları ----
   Düz yazı paragraf ve cümle sonundan bölünür. Uzun tabloda bölme satır sonundandır ve başlık satırı her parçaya yazılır:
   aranan satır listenin sonunda da olsa sütun adlarıyla birlikte modele gider. */
const some = (a, n = 400) => (a.length > n ? a.filter((_, i) => i % Math.ceil(a.length / n) === 0) : a);
const oneLine = (s) => s.replace(/[ \t]+/g, ' ').trim();
const PIPE = / \| |^\s*\|.+\|\s*$/, RULE = /^\s*\|?\s*:?-{2,}[\s:|-]*$/, HEADING = /^#{1,6} .+/;
const cells = (l, sep) => (sep === '|' ? l.trim().replace(/^\||\|$/g, '') : sep !== '\t' && l.includes('"') ? l.replace(/"[^"]*"/g, (q) => q.replaceAll(sep, ' ')) : l).split(sep).map((c) => c.trim());
const cellKind = (c) => (!c ? 0 : /^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}(?: [\d:]+)?$/.test(c) ? 2 : /\d/.test(c) && !/\p{L}/u.test(c.replace(/\s*(?:TL|USD|EUR)$/i, '')) ? 1 : 3);
/* Satır başlık mı? 2 kesin, 1 olabilir, 0 veri: altındaki satırla aynı sütunda sayı/tarih taşıyorsa veridir (2024, 2025 ya da 1, 2, 3 sütun adı olabilir) */
function headRank(h, next) {
  if (h.filter(Boolean).length < 2) return 0;
  const k = h.map(cellKind), m = h.map((_, i) => cellKind(next[i] || '')), row = (i) => /^(?:19|20)\d\d$/.test(h[i]) || Math.abs(h[i] - h[i - 1]) === 1 || Math.abs(h[i + 1] - h[i]) === 1;
  if (k.some((x, i) => (x === 1 || x === 2) && x === m[i] && !row(i))) return 0;
  return k.some((x, i) => x === 3 && (m[i] === 1 || m[i] === 2)) ? 2 : 1;
}
/* Blok tablo mu? Sekme ve " | " satırların çoğundaysa; virgül ve noktalı virgül düz yazıda da olduğundan yalnız uzun blokta ve sütun sayısı tutarlıysa */
function tableSep(raw, max, tab) {
  if (!tab && !raw.includes('\t') && !raw.includes('|') && (raw.length <= max || !/[;,]/.test(raw))) return '';
  const lines = raw.split('\n').filter((l) => l.trim());
  if (!lines.length) return '';
  if (tab && lines.every((l) => (tab.sep === '\t' ? l.trim().includes('\t') : tab.sep === '|' ? PIPE.test(l) : cells(l, tab.sep).length === tab.w))) return tab.sep;
  const few = some(lines), most = (f, k) => { const n = few.filter(f).length; return n > 1 && n >= few.length * k; };
  if (raw.includes('\t') && most((l) => l.trim().includes('\t'), 0.4)) return '\t';
  if (raw.includes('|') && most((l) => PIPE.test(l), 0.6)) return '|';
  if (raw.length > max && few.length > 2) for (const sep of [';', ',']) {
    if (!raw.includes(sep)) continue;
    const n = few.map((l) => cells(l, sep).length), w = [...n].sort((a, b) => a - b)[n.length >> 1];
    if (w > 1 && n.filter((x) => x === w).length >= n.length * 0.9 && !/[{}]/.test(few[n.indexOf(w)]) && new RegExp(`(?:^|\\D)${sep}|${sep}(?:\\D|$)`).test(few[n.indexOf(w)])) return sep; /* "Ali 12,5" tablo değildir */
  }
  return '';
}
/* max'tan uzun parça: satır sonundan, olmazsa boşluktan, o da yoksa düz (harf ortasından değil) */
function cut(s, max) {
  const out = [];
  while (s.length > max) {
    const w = s.slice(0, max + 1); let e = w.lastIndexOf('\n'); if (e < max / 3) e = w.lastIndexOf(' '); if (e < max / 3) e = /[\uD800-\uDBFF]/.test(s[max - 1]) ? max - 1 : max;
    out.push(s.slice(0, e)); s = s.slice(e).trimStart();
  }
  return s ? [...out, s] : out;
}
export function chunkText(text, max = 900, language = null) {
  if (language) return chunkCode(text, max, language);
  const out = []; let cur = '', tab = null, sheet = '';
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  const table = (raw, sep) => {
    const lines = raw.split('\n').filter((l) => l.trim()), show = (l) => oneLine(sep === '\t' ? l.replace(/\t/g, ' | ') : l), at = (i) => cells(lines[i] || '', sep), full = (i) => at(i).filter(Boolean).length;
    if (HEADING.test(lines[0])) { sheet = lines[0].slice(0, 120); tab = null; }
    const mid = some(lines).map((l) => cells(l, sep).filter(Boolean).length).sort((a, b) => a - b); let h = lines.findIndex((_, i) => i < 12 && full(i) >= Math.max(2, mid[mid.length >> 1] * 0.6)); if (h < 0) h = 0;
    const rule = RULE.test(lines[h + 1] || '') ? 1 : 0, rank = rule ? 2 : headRank(at(h), at(h + 1)), w = at(h).length;
    const goesOn = tab?.sep === sep && rank < 2 && (w === tab.w || (w < tab.w && !rank));
    if (!goesOn) {
      const two = rank === 1 && headRank(at(h + 1), at(h + 2)) === 2 ? 1 : 0; /* iki satırlık başlık */
      const pre = [...(HEADING.test(lines[0]) || !sheet ? [] : [sheet]), ...lines.slice(0, Math.min(h, 3)).map((l) => show(l).slice(0, 120)), ...(rank ? lines.slice(h, h + 1 + rule + two).map(show) : [])].join('\n');
      tab = { sep, w, pre: pre.length > 600 ? pre.slice(0, pre.lastIndexOf(' ', 600)) + ' …' : pre };
    }
    const body = lines.map(show), all = body.join('\n'), pre = goesOn ? tab.pre + '\n' : '';
    if (all.length <= max) { if ((cur + '\n\n' + all).length > max) push(); cur = cur ? `${cur}\n\n${all}` : pre + all; return; }
    if (cur.length > 300) push();
    cur = cur ? cur + '\n' : pre; const lim = max + tab.pre.length; let n = cur.length;
    for (const l of body) for (const r of l.length > max ? cut(l, max) : [l]) {
      if (cur.length + r.length > lim && cur.length > n) { push(); cur = tab.pre ? tab.pre + '\n' : ''; n = cur.length; }
      cur += r + '\n';
    }
    push();
  };
  for (const raw of text.replace(/\r/g, '').split(/\n{2,}/)) {
    const sep = tableSep(raw, max, tab);
    if (sep) { for (const part of raw.split(/\n(?=#{1,6} )/)) table(part, sep); continue; } /* eski kayıtlarda sayfalar arasında boş satır yok */
    const p = oneLine(raw); if (!p) continue;
    if (p.includes('# ')) { const h = p.split('\n').filter((l) => HEADING.test(l)).pop(); if (h) { sheet = h.slice(0, 120); tab = null; } } else if (p.length > 200) tab = null;
    if (p.length > max) {
      push();
      for (const s of p.split(/(?<=[.!?…])\s+/)) for (const x of s.length > max ? cut(s, max) : [s]) { if ((cur + ' ' + x).length > max) push(); cur += (cur ? ' ' : '') + x; }
      push(); continue;
    }
    if ((cur + '\n\n' + p).length > max) push();
    cur += (cur ? '\n\n' : '') + p;
  }
  push();
  return out;
}

/* ---- Ses / video → 16 kHz mono WAV ---- */
export async function toWav16k(blob) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw new Error('Bu tarayıcı sesi çözemiyor.');
  const ctx = new AC(); let audio;
  try { audio = await ctx.decodeAudioData(await blob.arrayBuffer()); } catch { throw new Error('Ses/video çözülemedi (biçim desteklenmiyor olabilir).'); } finally { ctx.close?.(); }
  const rate = 16000, len = Math.ceil(audio.duration * rate);
  const off = new OfflineAudioContext(1, len, rate); const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start();
  const out = await off.startRendering(); return encodeWav([out.getChannelData(0)], rate);
}
export function encodeWav(channels, rate) {
  const n = channels[0].length, ch = channels.length, buf = new ArrayBuffer(44 + n * ch * 2), v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * ch * 2, true);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, channels[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return new Blob([buf], { type: 'audio/wav' });
}
/* Birden çok ses dosyasını (URL) arka arkaya, aralarında kısa sessizlikle tek WAV'a birleştirir */
export async function joinAudio(urls, gapSec = 0.35, onStep) {
  const AC = window.AudioContext || window.webkitAudioContext; const ctx = new AC(); const bufs = [];
  try { for (const [i, u] of urls.entries()) { onStep?.(i); const r = await fetch(u); if (!r.ok) throw new Error(`Ses alınamadı (${r.status})`); bufs.push(await ctx.decodeAudioData(await r.arrayBuffer())); } } finally { ctx.close?.(); }
  const rate = bufs[0]?.sampleRate || 24000, gap = Math.round(gapSec * rate);
  const total = bufs.reduce((n, b) => n + Math.round(b.duration * rate) + gap, 0); const out = new Float32Array(total); let p = 0;
  for (const b of bufs) {
    const d = b.sampleRate === rate ? b.getChannelData(0) : (() => { const src = b.getChannelData(0), k = b.sampleRate / rate, m = Math.round(src.length / k), r = new Float32Array(m); for (let i = 0; i < m; i++) r[i] = src[Math.min(src.length - 1, Math.round(i * k))]; return r; })();
    out.set(d, p); p += d.length + gap;
  }
  return encodeWav([out.subarray(0, p)], rate);
}
if (typeof window !== 'undefined') window.ClassExtract = { readDoc, toWav16k, joinAudio, encodeWav, DOC_RX, MEDIA_RX };
