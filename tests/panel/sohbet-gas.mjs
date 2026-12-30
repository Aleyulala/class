// Sahte Apps Script ortamı: dış ağa hiç çıkmaz. gas({dosyalar:[...]}) -> {cagir(fn,arg), props, onbellek, posta, istekler, saat}
import vm from 'node:vm'; import fs from 'node:fs'; import crypto from 'node:crypto';
// Google'ın köprüsü tarih, işlev ve sonsuz sayı taşımaz: öyle bir cevap burada da düşer
const tasinir = (x, yol) => { const t = Object.prototype.toString.call(x); if (t === '[object Date]' || typeof x === 'function' || typeof x === 'number' && !Number.isFinite(x)) throw new TypeError('taşınamayan değer: ' + yol + ' ' + t); if (x && typeof x === 'object') for (const k in x) tasinir(x[k], yol + '.' + k); };
export function gas({ dosyalar, gemini, props = {}, saat = null } = {}) {
  const P = { ...props }, C = new Map(), posta = [], istekler = [], sayac = { oku: 0, yaz: 0, onb: 0 };
  let kayma = 0, kilit = false;
  const simdi = () => (saat ?? Date.now()) + kayma;
  const boy = (v) => Buffer.byteLength(String(v), 'utf8');
  const PS = { getProperty: (k) => { sayac.oku++; return k in P ? P[k] : null; }, setProperty: (k, v) => { sayac.yaz++; if (boy(v) > 9216) throw new Error('Argument too large: value'); P[k] = String(v); return PS; }, setProperties: (o) => { for (const k in o) PS.setProperty(k, o[k]); return PS; }, deleteProperty: (k) => { sayac.yaz++; delete P[k]; return PS; }, getProperties: () => { sayac.oku++; return { ...P }; }, getKeys: () => { sayac.oku++; return Object.keys(P); } };
  const CS = { get: (k) => { sayac.onb++; const x = C.get(k); if (!x || x.son < simdi()) return null; return x.v; }, put: (k, v, s = 600) => { sayac.onb++; if (String(k).length > 250) throw new Error('key'); if (boy(v) > 102400) throw new Error('Argument too large: value'); C.set(k, { v: String(v), son: simdi() + s * 1000 }); }, remove: (k) => C.delete(k), getAll: (ks) => { sayac.onb++; const o = {}; for (const k of ks) { const x = C.get(k); if (x && x.son >= simdi()) o[k] = x.v; } return o; }, putAll: (o, s) => { for (const k in o) CS.put(k, o[k], s); }, removeAll: (ks) => ks.forEach((k) => C.delete(k)) };
  const cikti = (t) => ({ t, setMimeType() { return this; }, getContent: () => t });
  const imzali = (b) => [...b].map((x) => (x > 127 ? x - 256 : x));
  const D = Date; class SahteDate extends D { constructor(...a) { a.length ? super(...a) : super(simdi()); } static now() { return simdi(); } }
  const g = {
    console, Date: SahteDate, JSON, Math, String, Number, Array, Object, RegExp, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, Error, Promise, Map, Set, URL: undefined,
    Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => PS }, CacheService: { getScriptCache: () => CS },
    LockService: { getScriptLock: () => ({ tryLock: () => { if (kilit) return false; kilit = true; return true; }, waitLock: () => { kilit = true; }, releaseLock: () => { kilit = false; }, hasLock: () => kilit }) },
    Utilities: { DigestAlgorithm: { MD5: 'md5', SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, s) => imzali(crypto.createHash(a).update(String(s), 'utf8').digest()), base64Encode: (b) => Buffer.from(b.map ? b.map((x) => x & 255) : b).toString('base64'), base64EncodeWebSafe: (b) => Buffer.from(b.map ? b.map((x) => x & 255) : b).toString('base64url') , base64Decode: (s) => imzali(Buffer.from(s, 'base64')), getUuid: () => crypto.randomUUID(), sleep() {}, formatDate: (d, tz, f) => d.toISOString().slice(0, 10), newBlob: (s) => ({ getBytes: () => imzali(Buffer.from(s, 'utf8')), getDataAsString: () => s }) },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: cikti },
    HtmlService: { XFrameOptionsMode: { ALLOWALL: 1 }, createHtmlOutput: (t) => { const o = { t, setTitle() { return o; }, addMetaTag(a, b) { (o.meta ||= []).push([a, b]); return o; }, setXFrameOptionsMode() { return o; }, getContent: () => t }; return o; }, createTemplateFromFile: (ad) => { const T = { evaluate() { const src = fs.readFileSync(g.__html[ad], 'utf8'); return g.HtmlService.createHtmlOutput(src.replace(/<\?!?=([\s\S]*?)\?>/g, (_, k) => String(vm.runInContext('(function(' + Object.keys(T).filter((x) => x !== 'evaluate').join(',') + '){return (' + k.trim().replace(/;$/, '') + ')})', cx)(...Object.keys(T).filter((x) => x !== 'evaluate').map((x) => T[x])) ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'))); } }; return T; } },
    MailApp: { sendEmail: (...a) => posta.push(a), getRemainingDailyQuota: () => 100 - posta.length }, GmailApp: { sendEmail: (...a) => posta.push(a) },
    UrlFetchApp: { fetch: (u, o) => { istekler.push([u, o]); const r = gemini ? gemini(u, o) : { kod: 404, metin: '{}' }; return { getResponseCode: () => r.kod, getContentText: () => r.metin, getBlob: () => ({}) }; } },
    FormApp: { create: (b) => { const f = { b, m: [], setDescription() { return f; }, setAcceptingResponses() { return f; }, getPublishedUrl: () => 'https://docs.google.com/forms/d/e/1FAIpQLSdeneme/viewform' }; const it = (t) => () => { const x = { t, setTitle(s) { x.s = s; return x; }, setChoiceValues(c) { x.c = c; return x; }, setRequired() { return x; } }; f.m.push(x); return x; }; f.addMultipleChoiceItem = it('secim'); f.addTextItem = it('kisa'); f.addParagraphTextItem = it('uzun'); return f; } },
    __html: {}
  };
  g.globalThis = g; const cx = vm.createContext(g);
  for (const d of dosyalar) { let s = fs.readFileSync(d, 'utf8'); s = s.replace(/AIza[\w-]{20,}|AQ\.[\w-]{20,}/g, 'SAHTE'); s = s.replace(/(GEMINI_API_KEY\s*:\s*)(['"])[^'"]*\2/, "$1'SAHTE'"); vm.runInContext(s, cx, { filename: d }); }
  return { g, P, C, posta, istekler, sayac, ilerle: (ms) => { kayma += ms; }, cagir: (fn, arg) => { if (/_$/.test(fn) || typeof cx[fn] !== 'function') throw new TypeError('google.script.run.' + fn + ' is not a function'); const r = arg === undefined ? cx[fn]() : cx[fn](JSON.parse(JSON.stringify(arg))); tasinir(r, fn); return r === undefined ? null : JSON.parse(JSON.stringify(r)); } };
}
