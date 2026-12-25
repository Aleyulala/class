/* yer.mjs — Kod.gs'i Google olmadan çalıştırır (yalnız deneme): tablo, önbellek, kilit ve özellikler bellekte.
   Gerçek Apps Script gibi davranır: /exec cevabı önce başka adrese yönlendirir (302), ön isteğe (OPTIONS) cevap vermez,
   tabloya yazılan metin baştaki ' işaretini yer, "=" ile başlayanı formül sayar, sayı ve tarihe benzeyeni çevirir. */
import vm from 'node:vm'; import fs from 'node:fs'; import http from 'node:http'; import crypto from 'node:crypto';
const KOD = new URL('../../docs/panel/Kod.gs', import.meta.url);
export function apps({ sifre = '', kaynak = fs.readFileSync(KOD, 'utf8') } = {}) {
  const tablolar = new Map(), prop = new Map(), cache = new Map(), kanca = { okudu: null, yazilamaz: false }, say = { okuma: 0, satir: 0, ozellik: 0 }; let saat = null; const now = () => saat ?? Date.now(); /* say: Google'da yavaş ve sınırlı olan çağrılar; kanca.okudu: tablo okunurken araya giren iş; yazilamaz: depolama alanı dolu */
  const hucre = (v) => { if (typeof v !== 'string') return v; if (v.startsWith("'")) return v.slice(1); if (v.startsWith('=')) return '#FORMÜL!'; if (/^\d+$/.test(v)) return Number(v); if (/^\d{1,2}[./]\d{1,2}$/.test(v)) return new Date(0); if (/^(true|false)$/i.test(v)) return /^t/i.test(v); return v; };
  const yazilir = () => { if (kanca.yazilamaz) throw new Error('Service error: Spreadsheets'); };
  const sheet = () => { const r = [], s = { r, ad: 'Sayfa1', gizli: 0, setName(x) { s.ad = x; return s; }, getName: () => s.ad, appendRow(x) { yazilir(); r.length = s.getLastRow(); r.push(x.map(hucre)); return s; }, setFrozenRows() {}, hideColumns(n) { s.gizli = n; }, getLastRow: () => { let n = r.length; while (n && r[n - 1].every((x) => x === '')) n--; return n; }, getRange: (a, b, n = 1, m = 1) => ({ getValues: () => { say.okuma++; say.satir += n; const v = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => r[a - 1 + i]?.[b - 1 + j] ?? '')), is = kanca.okudu; kanca.okudu = null; is?.(); return v; }, setValue: (v) => { yazilir(); r[a - 1][b - 1] = hucre(v); } }) }; return s; };
  const tablo = (id) => { const S = [sheet()]; return { getId: () => id, getSheets: () => S, getSheetByName: (n) => S.find((x) => x.ad === n) || null }; };
  class Tarih extends Date { constructor(...a) { super(...(a.length ? a : [now()])); } static now() { return now(); } }
  const g = {
    console: { error() {}, log() {} }, Date: Tarih,
    SpreadsheetApp: { create: () => { const id = 't' + (tablolar.size + 1), t = tablo(id); tablolar.set(id, t); return t; }, openById: (id) => { const t = tablolar.get(id); if (!t) throw new Error('yok'); return t; }, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => { say.ozellik++; return prop.get(k) ?? null; }, setProperty: (k, v) => void prop.set(k, String(v)), deleteProperty: (k) => void prop.delete(k) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => { const x = cache.get(k); return x && x.t > now() ? x.v : null; }, put: (k, v, s = 600) => { if (typeof v !== 'string') throw new Error('metin değil'); if (Buffer.byteLength(v) > 100 * 1024) throw new Error('Argument too large: value'); if (k.length > 250) throw new Error('Argument too large: key'); cache.set(k, { v, t: now() + s * 1000 }); }, remove: (k) => void cache.delete(k), removeAll: (l) => l.forEach((k) => cache.delete(k)) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (_, s) => [...crypto.createHash('sha256').update(s, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)) },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: (t) => ({ t, setMimeType(m) { this.m = m; return this; } }) },
  };
  vm.createContext(g); vm.runInContext(kaynak.replace("const SAHIP_SIFRE = '';", `const SAHIP_SIFRE = ${JSON.stringify(sifre)};`) + '\nthis.doGet = doGet; this.doPost = doPost; this.yeniTablo = yeniTablo;', g);
  const A = { tablolar, cache, prop, say, kanca, yeniTablo: () => g.yeniTablo(), saatKur: (t) => { saat = t; }, sayfa: () => [...tablolar.values()][0]?.getSheets()[0], al: (p) => JSON.parse(g.doGet({ parameter: p }).t), gonder: (b) => JSON.parse(g.doPost({ postData: { contents: typeof b === 'string' ? b : JSON.stringify(b) } }).t), ham: g };
  return A;
}
/** Google'ın yaptığı gibi: /exec → 302 → /echo (izin başlığı yalnız orada). bozuk(): 'kop' istek düşer, 'yazkop' kaydolur ama cevabı düşer, 'html' JSON yerine sayfa gelir, 'gec' 1,2 sn oyalanır, 'geckop' oyalanıp düşer. */
export async function sunucu(A, { gecikme = 0 } = {}) {
  const hazir = new Map(), S = { istekler: [], bozuk: () => '' };
  const srv = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'); let g = ''; for await (const c of q) g += c; if (gecikme) await new Promise((x) => setTimeout(x, gecikme));
    if (u.pathname === '/echo') { const v = hazir.get(u.searchParams.get('k')); r.writeHead(v ? 200 : 404, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' }); return r.end(v || ''); }
    if (u.pathname !== '/exec') { r.writeHead(404); return r.end(); }
    S.istekler.push({ m: q.method, tur: q.headers['content-type'] || '', govde: g, sorgu: Object.fromEntries(u.searchParams), kurabiye: q.headers.cookie || '', geldigi: q.headers.referer || '' });
    if (q.method === 'OPTIONS') { r.writeHead(405); return r.end(); }
    const b = S.bozuk(q.method, g); if (/^gec/.test(b)) await new Promise((x) => setTimeout(x, 1200)); if (/kop$/.test(b) && b !== 'yazkop') return q.socket.destroy(); if (b === 'html') { r.writeHead(200, { 'content-type': 'text/html', 'access-control-allow-origin': '*' }); return r.end('<!doctype html><title>Hata</title>'); }
    const o = q.method === 'POST' ? A.gonder(g) : A.al(Object.fromEntries(u.searchParams)), k = crypto.randomUUID(); hazir.set(k, JSON.stringify(o)); if (b === 'yazkop') return q.socket.destroy();
    r.writeHead(302, { location: '/echo?k=' + k, 'access-control-allow-origin': '*' }); r.end();
  });
  await new Promise((x) => srv.listen(0, '127.0.0.1', x)); S.adres = `http://127.0.0.1:${srv.address().port}/exec`; S.kapat = () => new Promise((x) => { srv.closeAllConnections?.(); srv.close(x); }); return S;
}
