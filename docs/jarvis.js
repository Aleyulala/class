/* Jarvis: yazarak ya da konuşarak uygulamayı yönetme (saf, DOM'suz; Node'da sınanır: tests/jarvis.test.mjs).
   Komutlar modele gitmez: çözümleyici anında karar verir, cevap da anında söylenir. Böylece yerel model yavaş olsa bile
   "dur", "koyu temaya geç", "5 dakika sonra hatırlat", "12 çarpı 7" gibi işler beklemeden yapılır.
   Yalnız kısa ve kalıba tam uyan cümleler komut sayılır; geri kalan her şey sohbete (modele / ajanlara) gider. */

import { parseApp, describeApp, plainOrder } from './appcmd.js';

const norm = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[’'`]/g, "'").replace(/[.!?…]+\s*$/u, '').replace(/\s+/g, ' ').trim();
/** "Jarvis, …", "hey class …", "lütfen …" öneklerini ve "lütfen", "rica etsem" eklerini atar. */
export function stripWake(t) {
  let s = norm(t);
  s = s.replace(/^(?:hey\s+|hi\s+|ok\s+)?(?:jarvis|class|asistan)\s*[,:-]?\s*/u, '');
  s = s.replace(/^(?:lütfen|hadi|şimdi)\s+/u, '').replace(/\s+(?:lütfen|rica\s+etsem|hemen)$/u, '');
  return s.trim();
}

/* ---------- sayılar (rakam ya da sözcük) ---------- */
const NUM = { sıfır: 0, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90, yüz: 100, bin: 1000 };
/** "yirmi beş" → 25, "15" → 15, "yarım" → 0.5; tanınmazsa NaN */
export function trNumber(s) {
  s = String(s || '').trim().replace(',', '.');
  if (/^\d+(?:\.\d+)?$/.test(s)) return Number(s);
  if (s === 'yarım') return 0.5;
  if (s === 'çeyrek') return 0.25;
  let total = 0, cur = 0, any = false;
  for (const w of s.split(/\s+/)) {
    const n = NUM[w]; if (n === undefined) return NaN; any = true;
    if (n === 100) cur = (cur || 1) * 100; else if (n === 1000) { total += (cur || 1) * 1000; cur = 0; } else cur += n;
  }
  return any ? total + cur : NaN;
}

/* ---------- güvenli hesap (eval yok) ---------- */
const OPS = [[/\s*(?:artı|\+)\s*/gu, '+'], [/\s*(?:eksi|−|-)\s*/gu, '-'], [/\s*(?:çarpı|kere|x|×|\*)\s*/gu, '*'], [/\s*(?:bölü|÷|\/)\s*/gu, '/'], [/\s*(?:üssü|üzeri|\^)\s*/gu, '^'], [/\s*(?:mod)\s*/gu, '%']];
/** "12 çarpı 7", "(3+4)*2", "yüz bölü dört", "2 üssü 10" → sayı; ifade değilse null */
export function calc(text) {
  let s = norm(text).replace(/^(?:hesapla|hesap\s+yap|söyle)\s*[:,]?\s*/u, '').replace(/\s*(?:kaç\s+eder|kaçtır|kaç|eder|ediyor|=)\s*\??$/u, '').trim();
  if (!s || !/\d|sıfır|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|yüz|bin/u.test(s)) return null;
  s = s.replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2'); /* 1.000 → 1000 */
  for (const [rx, op] of OPS) s = s.replace(rx, op);
  /* sözcük sayıları → rakam */
  s = s.replace(/[a-zçğıöşü]+(?:\s+[a-zçğıöşü]+)*/gu, (w) => { const n = trNumber(w); return Number.isNaN(n) ? '§' : String(n); });
  s = s.replace(/,/g, '.').replace(/\s+/g, '');
  if (s.includes('§') || !/^[\d.+\-*/^%()]+$/.test(s) || !/[+\-*/^%]/.test(s.replace(/^-/, ''))) return null;
  let i = 0;
  const peek = () => s[i];
  const num = () => { const m = /^\d+(?:\.\d+)?/.exec(s.slice(i)); if (!m) throw new Error('sayı'); i += m[0].length; return Number(m[0]); };
  const atom = () => { if (peek() === '(') { i++; const v = expr(); if (s[i++] !== ')') throw new Error(')'); return v; } if (peek() === '-') { i++; return -atom(); } return num(); };
  const pow = () => { const b = atom(); if (peek() === '^') { i++; return b ** pow(); } return b; };
  const term = () => { let v = pow(); while ('*/%'.includes(peek()) && peek()) { const o = s[i++]; const r = pow(); v = o === '*' ? v * r : o === '/' ? v / r : v % r; } return v; };
  const expr = () => { let v = term(); while ('+-'.includes(peek()) && peek()) { const o = s[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = expr(); if (i !== s.length || !Number.isFinite(v)) return null; return Math.round(v * 1e10) / 1e10; } catch { return null; }
}
export const fmtNum = (n) => (Number.isInteger(n) ? n.toLocaleString('tr-TR') : n.toLocaleString('tr-TR', { maximumFractionDigits: 6 }));

/* ---------- zamanlayıcı ---------- */
const UNIT = { saniye: 1, sn: 1, dakika: 60, dk: 60, saat: 3600 };
const NUMW = '(\\d+(?:[.,]\\d+)?|yarım|çeyrek|(?:(?:sıfır|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan|yüz)\\s*)+)';
/** "5 dakika sonra çayı hatırlat", "10 saniyelik zamanlayıcı kur", "yarım saat sonra uyar" → { seconds, label } */
export function parseTimer(text) {
  const s = stripWake(text);
  const m = new RegExp(`^(?:(.+?)\\s+(?:için\\s+)?)?${NUMW}\\s*(saniye|sn|dakika|dk|saat)\\s*(?:lık|lik|luk|lük)?\\s*(?:sonra\\s+)?(.*)$`, 'u').exec(s);
  if (!m) return null;
  const [, pre = '', nRaw, unit, rest] = m;
  if (!/(?:zamanlayıcı|alarm|hatırlat|uyar|haber\s+ver|söyle|sayaç|geri\s+say)/u.test(`${pre} ${rest}`)) return null;
  const n = trNumber(nRaw.trim()); if (!(n > 0)) return null;
  const seconds = Math.round(n * UNIT[unit]); if (seconds > 24 * 3600) return null;
  let label = `${pre} ${rest}`.replace(/(?:bana\s+)?(?:bir\s+)?(?:zamanlayıcı(?:\s+(?:kur|başlat|ayarla))?|alarm(?:\s+(?:kur|ayarla))?|sayaç(?:\s+(?:kur|başlat))?|geri\s+say(?:ım)?|haber\s+ver|söyle|hatırlat(?:ır\s*mısın)?|uyar)/gu, '').replace(/\s+/g, ' ').trim();
  /* ek atılmaz: "çay-ı" ile "toplantı-yı" kurala bağlanamıyor; söylendiği gibi kalır */
  return { seconds, label };
}
export function fmtDuration(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return [h && `${h} saat`, m && `${m} dakika`, s && `${s} saniye`].filter(Boolean).join(' ') || '0 saniye';
}

/* ---------- komutlar ---------- */
const OPEN = '(?:aç|göster|getir|git|geç|gir)';
const RULES = [
  ['stop', /^(?:dur|durdur|sus|kes|yeter|stop|sessiz\s+ol|konuşmayı\s+kes|iptal\s+et|bırak)$/u],
  ['help', /^(?:neler\s+yapabilirsin|ne\s+yapabilirsin|komutlar(?:ı\s+(?:göster|say))?|hangi\s+komutlar\s+var|yardım(?:\s+et)?)$/u],
  ['theme', /^(?:(karanlık|koyu|gece|siyah|dark)|(aydınlık|açık|gündüz|beyaz|light))\s+(?:tema|mod|görünüm)(?:[a-zçğıöşü]*)?(?:\s+(?:geç|aç|yap|olsun|kullan|al|geçir|çevir))?$/u],
  ['theme', /^(?:temayı|modu|görünümü)\s+(?:(karanlık|koyu|gece|siyah|dark)|(aydınlık|açık|gündüz|beyaz|light))\s*(?:yap|olsun|geç|al|çevir)?$/u],
  ['screenOff', /^(?:ekran(?:ı|ımı)?\s+(?:paylaşımını|paylaşmayı|izlemeyi|izleme)|jarvis(?:\s+modunu|['’]?i)?|paylaşımı|ekran\s+modunu)\s+(?:kapat|bırak|durdur|bitir|sonlandır)$/u],
  ['screenOn', /^(?:ekran(?:ımı|ı)\s+(?:izle|paylaş|gör|takip\s+et|oku|incele)|ekran\s+paylaşım(?:ı|ını)?\s+(?:aç|başlat)|jarvis(?:\s+modunu|['’]?i)?\s+(?:aç|başlat|çalıştır)|ekranıma\s+bak)$/u],
  ['camOff', /^kamera(?:yı)?\s+(?:kapat|durdur|bırak)$/u],
  ['camOn', /^kamera(?:yı)?\s+(?:aç|başlat|izle)|kameraya\s+bak$/u],
  ['voiceOff', /^(?:sesli\s+(?:sohbeti?|konuşmayı|modu)|mikrofonu)\s+(?:kapat|bitir|durdur)$/u],
  ['voiceOn', /^(?:sesli\s+(?:sohbeti?|konuşmayı|modu)|mikrofonu)\s+(?:aç|başlat)$|^(?:benimle\s+)?konuşalım$/u],
  ['readLast', /^(?:son\s+)?(?:cevabı|yanıtı|mesajı)\s+(?:sesli\s+)?(?:oku|seslendir|söyle)$|^(?:bunu|onu)\s+sesli\s+oku$/u],
  ['copyLast', /^(?:son\s+)?(?:cevabı|yanıtı|mesajı)\s+kopyala$|^(?:bunu|onu)\s+kopyala$/u],
  ['time', /^(?:saat\s+kaç|saati\s+söyle|şu\s+an\s+saat\s+kaç|saat\s+kaç\s+oldu)$/u],
  ['date', /^(?:bugün\s+(?:günlerden\s+ne|ayın\s+kaçı|hangi\s+gün|ne\s+günü)|tarih\s+ne|bugünün\s+tarihi(?:\s+ne)?|hangi\s+gündeyiz)$/u],
  ['home', /^ana\s*sayfa(?:ya)?\s*(?:dön|git|aç)?$|^(?:ana\s+ekrana|başa)\s+dön$/u],
  ['newNb', /^yeni\s+(?:bir\s+)?(?:not\s+)?defter\s*(?:aç|oluştur|başlat|yap)?$/u],
  ['newChat', /^yeni\s+(?:bir\s+)?sohbet\s*(?:aç|başlat|oluştur)?$|^sohbeti\s+(?:sıfırla|temizle)$/u],
  ['settings', new RegExp(`^ayarlar(?:ı|a)?\\s*${OPEN}?$`, 'u')],
  ['models', new RegExp(`^(?:modeller(?:i|e)?\\s*${OPEN}?|model\\s+seç|model(?:i)?\\s+değiştir)$`, 'u')],
  ['sources', new RegExp(`^kaynaklar(?:ı|a)?\\s*${OPEN}$`, 'u')],
  ['chat', new RegExp(`^sohbet(?:i|e)\\s*${OPEN}$`, 'u')],
  ['top', /^(?:en\s+)?(?:yukarı|üste|başa)\s+(?:çık|git|kaydır)$/u],
  ['bottom', /^(?:en\s+)?(?:aşağı|alta|sona)\s+(?:in|git|kaydır)$/u],
  ['undo', /^(?:geri\s+al|(?:son\s+)?(?:işlemi|yaptığını|komutu|yaptıklarını)\s+geri\s+al|bunu\s+geri\s+al|eski\s+haline\s+(?:getir|döndür)|undo)$/u],
  ['log', /^(?:ne(?:ler)?\s+yaptın|son\s+işlemler(?:i\s+göster)?|yaptıklarını\s+(?:göster|say|listele)|işlem\s+geçmişi(?:ni\s+göster)?)$/u],
  ['timerOff', /^(?:zamanlayıcı(?:ları|yı)?|alarm(?:ı|ları)|hatırlatma(?:yı|ları)|sayac(?:ı|ları))\s+(?:iptal\s+et|kapat|durdur|sil)$/u],
  ['fullscreen', /^tam\s+ekran(?:\s+(?:yap|aç|ol))?$/u],
  ['exitFullscreen', /^tam\s+ekrandan\s+çık$|^tam\s+ekranı\s+kapat$/u],
];

/* ---------- hızlı not ve yapılacaklar (Hermes Agent'taki görev planlama fikri; kod alınmadı) ---------- */
const WAKE_RAW = /^(?:hey\s+)?(?:jarvis|class|asistan)\s*[,:-]?\s*/i;
const clean = (x) => String(x || '').trim().replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').replace(/[.!]+$/, '').trim();
/** Not / yapılacak komutları; içerik yazıldığı gibi (büyük harfler korunur) döner. */
export function parseNoteTodo(text) {
  const raw = String(text || '').trim().replace(WAKE_RAW, '').replace(/^(?:lütfen)\s+/i, '');
  const s = stripWake(text);
  let m;
  if ((m = /^(?:hızlı\s+)?not\s*(?:al|et|ekle|yaz|düş)?\s*[:,-]\s*([\s\S]+)$/iu.exec(raw)) || (m = /^([\s\S]+?)\s*[,-]?\s*(?:diye\s+)?(?:not\s+(?:al|et|düş)|notlara\s+ekle|nota\s+ekle)$/iu.exec(raw))) {
    /* "bunu / son cevabı not al" içerik değil gösterimdir: yazısı "son cevabı" olan bir not açılmaz (son cevabı kaydetme: compact.js leanIntent) */
    /* "yeni not al", "boş bir not al" da içerik değildir: boş not penceresi açılır (appcmd.js noteNew) */
    const t = clean(m[1]); return t && !/^(?:bir|yeni|boş|bos|yeni\s+bir|boş\s+bir|bos\s+bir|bunu|şunu|onu|(?:(?:bu|son)\s+)?(?:cevab|yanıt|mesaj)(?:ı|ını)(?:\s+d[ae])?)$/u.test(t.toLocaleLowerCase('tr')) ? { act: 'note', text: t } : null;
  }
  /* "bunu not et: …" ve iki noktasız "not al yarın sınav var" (en az iki sözcük; soru değilse) */
  if ((m = /^(?:bunu|şunu)\s+not\s+(?:al|et|düş|ekle|yaz)\s*[:,-]\s*([\s\S]+)$/iu.exec(raw))) { const t = clean(m[1]); return t ? { act: 'note', text: t } : null; }
  if (!/\n/.test(raw) && (m = /^(?:hızlı\s+)?not\s+(?:al|et|düş)\s+(\S+\s+\S[\s\S]*)$/iu.exec(raw))) {
    const t = clean(m[1]); const low = ' ' + t.toLocaleLowerCase('tr') + ' ';
    if (t && !/\?\s*$/.test(raw) && !/\s(?:nasıl|neden|niye|nedir|ne\s+demek|m[ıiuü]|m[ıiuü]s[ıiuü]n|m[ıiuü]y[ıiuü]m|demek)\s/u.test(low)) return { act: 'note', text: t };
  }
  if ((m = /^(?:yapılacaklar(?:a|ıma)?|yapılacaklar\s+listesine|yapılacaklar\s+listeme|görevlere|görevlerime|todo)\s*(?:ekle)?\s*[:,-]\s*([\s\S]+)$/iu.exec(raw))
    || (m = /^([\s\S]+?)\s+(?:yapılacaklara|yapılacaklarıma|yapılacaklar\s+listesine|yapılacaklar\s+listeme|görevlerime|görevlere)\s+ekle$/iu.exec(raw))
    || (m = /^(?:yapılacak|görev)\s+ekle\s*[:,-]?\s*([\s\S]+)$/iu.exec(raw))) {
    const t = clean(m[1]); return t ? { act: 'todoAdd', text: t } : null;
  }
  if ((m = /^([\s\S]+?)\s+için\s+(?:bir\s+)?(?:plan|yapılacaklar\s+listesi|adım\s+adım\s+plan)\s+(?:yap|çıkar|hazırla|oluştur)$/iu.exec(raw)) || (m = /^([\s\S]+?)(?:['’]?[ıiuü]|y[ıiuü])?\s+adımlara\s+böl$/iu.exec(raw))) {
    const t = clean(m[1]); return t ? { act: 'todoPlan', goal: t } : null;
  }
  if (/^(?:yapılacaklar(?:ım)?(?:\s+listesi)?(?:ni|nı|ı|mı)?(?:\s+(?:göster|aç|neler|ne|oku))?|görevlerim(?:i\s+göster)?|neler\s+yapacaktım|bugün\s+ne\s+yapacağım|listemi\s+göster)$/u.test(s)) return { act: 'todoList' };
  if ((m = /^(\d+)(?!\s*(?:\.|numaralı)?\s*(?:not|kayna[kğ]|defter|mesaj|sohbet|cevap|cevab|yanıt))\s*(?:\.|numaralı)?\s*(?:iş|görev|madde)?[a-zçğıöşü]*\s+(?:tamam(?:landı)?|bitti|yapıldı|tamamla|işaretle)$/u.exec(s))) return { act: 'todoDone', ref: Number(m[1]) };
  if ((m = /^([\s\S]+?)\s+(?:tamamlandı|bitti|yapıldı)\s+(?:olarak\s+)?işaretle$/iu.exec(raw))) return { act: 'todoDone', ref: clean(m[1]) };
  if ((m = /^(\d+)(?!\s*(?:\.|numaralı)?\s*(?:not|kayna[kğ]|defter|mesaj|sohbet|cevap|cevab|yanıt))\s*(?:\.|numaralı)?\s*(?:iş|görev|madde)?[a-zçğıöşü]*\s+(?:sil|çıkar)$/u.exec(s))) return { act: 'todoDel', ref: Number(m[1]) };
  if ((m = /^([\s\S]+?)\s+yapılacaklardan\s+(?:sil|çıkar)$/iu.exec(raw))) return { act: 'todoDel', ref: clean(m[1]).replace(/['’]?(?:y?[ıiuü])$/u, '') };
  if (/^(?:tamamlananları|bitenleri|yapılanları)\s+(?:sil|temizle)$/u.test(s)) return { act: 'todoClear', done: true };
  if (/^(?:yapılacakları|yapılacaklar\s+listesini|listeyi)\s+(?:temizle|sil|sıfırla|boşalt)$/u.test(s)) return { act: 'todoClear', done: false };
  return null;
}
/** "süt al, ekmek al; faturayı öde" → üç madde (yalnız virgül/noktalı virgül/satır ile; "ve" bölünmez) */
export const splitItems = (t) => String(t || '').split(/\s*(?:[,;\n]|^\s*[-*•]\s*)\s*/u).map(clean).filter((x) => x.length > 1).slice(0, 30);
let seq = 0;
export function todoAdd(list, text, now = Date.now()) {
  const have = new Set(list.map((x) => x.text.toLocaleLowerCase('tr')));
  const add = splitItems(text).filter((t) => !have.has(t.toLocaleLowerCase('tr'))).map((t) => ({ id: `t${now.toString(36)}${(seq++).toString(36)}`, text: t, done: false, at: now }));
  return { list: [...list, ...add], added: add };
}
/** Sıra numarası (1'den) ya da metin parçasıyla madde bulur. */
export function todoFind(list, ref) {
  if (typeof ref === 'number') return list[ref - 1] || null;
  const q = String(ref || '').toLocaleLowerCase('tr').trim(); if (!q) return null;
  return list.find((x) => x.text.toLocaleLowerCase('tr') === q) || list.find((x) => x.text.toLocaleLowerCase('tr').includes(q)) || list.find((x) => q.includes(x.text.toLocaleLowerCase('tr'))) || null;
}
export const todoMarkdown = (list) => list.map((x) => `- [${x.done ? 'x' : ' '}] ${x.text}`).join('\n');
export const todoSummary = (list) => { const open = list.filter((x) => !x.done).length; return list.length ? `${list.length} madde, ${open} açık` : 'liste boş'; };
/** Modelin yazdığı plandan maddeler: numaralı/madde işaretli satırlar, en çok 8. */
export function planSteps(text) {
  return String(text || '').split('\n').map((l) => l.replace(/^\s*(?:\d+[.)]|[-*•]|\[[ x]\])\s*/u, '').replace(/\*\*/g, '').trim())
    .filter((l) => l.length > 2 && l.length < 160 && !/:$/.test(l) && !/^(?:umarım|başarılar|iyi\s+çalışmalar|kolay\s+gelsin|bu\s+adımlar|başka\s+bir|herhangi\s+bir|not:)/iu.test(l)).slice(0, 8);
}

/* ---------- hafıza: "hatırla: …", "neleri hatırlıyorsun", "… unut" ----------
   Kullanıcının açıkça "hatırla" dediği bilgiler cihazda saklanır ve modele sistem notu olarak gider (memoryPrompt).
   Kendiliğinden bir şey ezberlenmez. */
const MEM_VERB = '(?:hatırla|aklında\\s+tut|aklında\\s+bulunsun|unutma|hafızana\\s+(?:al|ekle|kaydet|yaz)|belleğine\\s+(?:al|ekle|kaydet|yaz))';
export function parseMemory(text) {
  const raw = String(text || '').trim().replace(WAKE_RAW, '').replace(/^(?:lütfen)\s+/i, '');
  const s = stripWake(text);
  let m;
  if (/^(?:her\s+şeyi\s+unut|hafıza(?:nı|yı)\s+(?:temizle|sil|sıfırla|boşalt)|belleğini\s+(?:temizle|sil|sıfırla))$/u.test(s)) return { act: 'memClear' };
  if (/^(?:neleri?\s+hatırlıyorsun|ne(?:ler)?\s+hatırlıyorsun|(?:benim\s+)?hakkımda\s+ne(?:ler)?\s+biliyorsun|hafızan(?:ı|da\s+ne(?:ler)?\s+var)?(?:\s+göster)?|hafıza(?:m|yı\s+(?:göster|aç))?|hafızanı\s+(?:göster|aç)|belleğini\s+göster|hatırladıkların(?:ı\s+(?:göster|say|listele))?)$/u.test(s)) return { act: 'memList' };
  if ((m = new RegExp(`^(?:bunu\\s+|şunu\\s+)?${MEM_VERB}\\s*[:,-]\\s*([\\s\\S]+)$`, 'iu').exec(raw))) { const t = clean(m[1]); return t.length > 1 ? { act: 'memAdd', text: t } : null; }
  if ((m = new RegExp(`^([\\s\\S]+?)\\s*[,-]?\\s*(?:bunu\\s+|diye\\s+|olduğunu\\s+)?${MEM_VERB}$`, 'iu').exec(raw))) {
    const t = clean(m[1]);
    /* "5 dakika sonra çayı hatırla" yanlış yazılmış zamanlayıcıdır; tek sözcük ("beni hatırla") bilgi değildir */
    if (t.split(/\s+/).length < 2 || /\d+\s*(?:saniye|sn|dakika|dk|saat)\s+sonra/iu.test(t) || /^(?:bunu|şunu|onu|beni|bizi)$/iu.test(t)) return null;
    return { act: 'memAdd', text: t };
  }
  if (/^(?:bunu|onu|sonuncuyu|son\s+hatırladığını)\s+unut$/u.test(s)) return { act: 'memDel', ref: -1 };
  /* "anahtarı unut" gibi ayar komutlarına karışmasın: hafıza sözcüğü ya da "unut:" biçimi gerekir */
  if ((m = /^unut\s*[:,-]\s*([\s\S]+)$/iu.exec(raw)) || (m = /^(?:hafızandan|belleğinden|hatırladıklarından)\s+([\s\S]+?)\s+(?:bilgisini\s+)?(?:unut|sil|çıkar)$/iu.exec(raw)) || (m = /^([\s\S]+?)\s+bilgisini\s+unut$/iu.exec(raw))) {
    const t = clean(m[1]).replace(/['’]?(?:y?[ıiuü]|n[ıiuü])$/u, ''); return t.length > 1 ? { act: 'memDel', ref: /^\d+$/.test(t) ? Number(t) : t } : null;
  }
  return null;
}
export function memAdd(list, text, now = Date.now()) {
  const t = String(text || '').trim().slice(0, 300); if (!t) return { list, added: null };
  const k = t.toLocaleLowerCase('tr'); if (list.some((x) => x.text.toLocaleLowerCase('tr') === k)) return { list, added: null };
  const added = { id: `m${now.toString(36)}${(seq++).toString(36)}`, text: t, at: now };
  return { list: [...list, added].slice(-40), added };
}
/** -1: son eklenen; sayı: sıra (1'den); metin: içeren ilk madde */
export function memFind(list, ref) {
  if (ref === -1) return list[list.length - 1] || null;
  return todoFind(list, ref);
}
/** Modelin sistem notuna eklenen hafıza (en yeni 20 madde, en çok ~1500 karakter). */
export function memoryPrompt(list) {
  const xs = (list || []).slice(-20).map((x) => `- ${x.text}`); if (!xs.length) return '';
  let body = xs.join('\n'); if (body.length > 1500) body = body.slice(-1500).replace(/^[^\n]*\n/, '');
  return `\n\nKULLANICININ “HATIRLA” DEDİĞİ BİLGİLER (gerektiğinde kullan; bunlara bilgi ekleme, uydurma):\n${body}`;
}

/* ---------- yazım hatası ve Türkçe karaktersiz yazım ("ayarlari ac", "koyu temya gec") ----------
   Yalnız cümle komut olarak çözülemediyse denenir; düzeltilmiş cümle de bir komuta tam uymazsa hiçbir şey değişmez.
   Sözlük, bilinen komut cümlelerinin sözcüklerinden kurulur; bir sözcük ya yalnız Türkçe karakterleriyle
   ya da tek harf farkıyla (eksik, fazla, yanlış, yer değiştirmiş) düzeltilir. */
const FOLD = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export const fold = (w) => String(w || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (ch) => FOLD[ch]);
const CANON = `dur durdur sus kes yeter iptal et bırak · neler yapabilirsin komutlar yardım · koyu karanlık gece siyah aydınlık açık gündüz beyaz tema temaya temayı mod modu moda görünüm görünümü geç aç yap olsun kullan
 ekranımı ekranı izle paylaş paylaşımını paylaşımı ekran kapat başlat durdur bitir sonlandır jarvis modunu kamerayı kamera aç kapat kameraya bak
 sesli sohbeti sohbet konuşmayı mikrofonu konuşalım benimle son cevabı yanıtı mesajı oku seslendir söyle kopyala bunu onu
 saat kaç saati şu an oldu bugün günlerden ne ayın kaçı hangi gün günü tarih tarihi bugünün gündeyiz
 ana sayfa sayfaya sayfayı dön git ekrana başa yeni bir defter not oluştur sıfırla temizle ayarlar ayarları ayarlara modeller modelleri modellere model seç modeli değiştir
 kaynaklar kaynakları kaynaklara sohbete göster getir gir en yukarı üste çık aşağı alta sona in kaydır tam ekrandan ekranı
 dakika saniye saat sonra zamanlayıcı zamanlayıcıyı zamanlayıcıları alarm alarmı hatırlat hatırlatma hatırlatmayı uyar haber ver kur ayarla sayaç geri say
 not al ekle yaz düş notlara yapılacaklar yapılacaklara yapılacakları yapılacaklarımı listesine listesini görevlerim görevlere madde maddeyi bitti tamamlandı tamamla işaretle sil tamamlananları bitenleri listeyi plan için
 hatırla hatırlıyorsun aklında tut unut unutma hafızanı hafızana belleğini hakkımda biliyorsun her şeyi
 geri al işlemi yaptığını yaptın neler işlemler yaptıklarını
 artı eksi çarpı bölü kere üssü hesapla eder sıfır iki üç dört beş altı yedi sekiz dokuz on yirmi otuz kırk elli altmış yetmiş seksen doksan yüz bin yarım çeyrek`;
let VOC = null;
function vocab() {
  if (VOC) return VOC;
  const words = [...new Set(CANON.toLocaleLowerCase('tr').match(/\p{L}+/gu))];
  const byFold = new Map(); for (const w of words) { const f = fold(w); byFold.set(f, [...(byFold.get(f) || []), w]); }
  VOC = { set: new Set(words), words, byFold };
  return VOC;
}
/** En çok bir düzenleme (ekleme, silme, değiştirme, komşu iki harfin yer değiştirmesi) uzaklıkta mı? */
export function near1(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
function options(w) {
  const lw = w.toLocaleLowerCase('tr'); const V = vocab();
  if (V.set.has(lw) || /\d/.test(w)) return [w];
  const f = fold(lw); const exact = V.byFold.get(f) || [];
  if (exact.length) return [...exact, w];
  if (f.length < 4) return [w];
  const near = V.words.filter((v) => Math.abs(v.length - f.length) <= 1 && near1(f, fold(v))).sort((a, b) => Math.abs(a.length - f.length) - Math.abs(b.length - f.length));
  return near.length && near.length <= 4 ? [...near, w] : [w];
}
/** Komut olarak anlaşılabilen düzeltilmiş cümle: { cmd, heard } ya da null. parse: parseJarvis (sınamada değiştirilebilir). */
/* düzeltmeyle yalnız içerik taşımayan komutlar kabul edilir: "sesli özet hazırla" → "… hatırla" (hafıza) gibi
   başka gerçek bir sözcüğe kayıp kullanıcının yazdığı metni bir yere kaydetmek olmaz */
const FUZZ_OK = new Set(['stop', 'help', 'theme', 'screenOff', 'screenOn', 'camOff', 'camOn', 'voiceOff', 'voiceOn', 'readLast', 'copyLast', 'time', 'date', 'home', 'newNb', 'newChat', 'settings', 'models', 'sources', 'chat', 'top', 'bottom', 'fullscreen', 'exitFullscreen', 'undo', 'log', 'timerOff', 'todoList', 'memList', 'timer', 'calc']);
export function fuzzyParse(text, parse = parseJarvis) {
  const raw = String(text || '').trim(); if (!raw || raw.length > 90 || /\n/.test(raw)) return null;
  const toks = []; raw.replace(/\p{L}+/gu, (w, at) => { toks.push({ w, at }); return w; });
  if (!toks.length || toks.length > 9) return null;
  const opts = toks.map((t) => options(t.w));
  if (opts.every((o) => o.length === 1)) return null;
  const idx = opts.map(() => 0); let tries = 0;
  /* önce en olası düzeltmeler; en çok 240 deneme */
  for (;;) {
    let out = '', pos = 0; toks.forEach((t, k) => { out += raw.slice(pos, t.at) + opts[k][idx[k]]; pos = t.at + t.w.length; }); out += raw.slice(pos);
    if (out !== raw) { const cmd = parse(out); if (cmd && FUZZ_OK.has(cmd.act)) return { cmd, heard: out }; }
    if (++tries > 240) return null;
    let k = 0; while (k < idx.length && ++idx[k] >= opts[k].length) { idx[k] = 0; k++; }
    if (k >= idx.length) return null;
  }
}
/** parseJarvis + yazım toleransı. Düzeltildiyse cmd.heard düzeltilmiş cümleyi taşır ("… olarak anladım"). */
export function parseSmart(text) {
  const c = parseJarvis(text); if (c) return c;
  const f = fuzzyParse(text); return f ? { ...f.cmd, heard: f.heard } : null;
}

/* ---------- zincir: "koyu temaya geç, 5 dakika sonra çayı hatırlat ve ayarları aç" ----------
   Cümle virgül, "ve", "sonra", "ardından"… yerlerinden parçalara ayrılır; parçaların her biri komutsa sırayla yapılır.
   "5 dakika sonra" gibi parçalanmaması gereken yerler, parçalar yeniden birleştirilerek denenir.
   Baştaki komutlardan sonra komut olmayan bir istek kalırsa (ör. "… ve bana fotosentezi anlat") o kısım sohbete gider.
   - Yalnız sözcük olan komutlar ("Kaynakça", "Notlar", "Arama") ardından söz geliyorsa komut sayılmaz: "Kaynakça ve dipnot nasıl yazılır?" bütün
     hâliyle sohbete gider.
   - Silen adımın ardından söz geliyorsa ("Son notu silmek istiyorum, ama emin değilim") işi yapmadan önce uygulama sorar (WIPES; app.js riskCard). */
const SEP = /(\s*[,;]\s*(?:ve\s+|sonra\s+|ardından\s+|bir\s+de\s+)?|\s+(?:ve\s+sonra|ve\s+ardından|ve\s+de|daha\s+sonra|sonra\s+da|ardından|sonra|ayrıca|bir\s+de|ve)\s+)/iu;
const NO_REST = new Set(['help', 'todoList', 'calc', 'memList', 'log', 'undo', 'home']); /* home: ana sayfada sohbet yok, kalan söz gidecek yer bulamaz */
/** Veri silen işler (hepsi "geri al" ile döner ya da kartla sorulur). */
export const WIPES = new Set(['srcDel', 'noteDel', 'delLast', 'nbDelete', 'todoDel', 'todoClear', 'memDel', 'memClear']);
const NOUNS = new Set(['nbList', 'srcList', 'noteList', 'pins', 'srcBib', 'noteNew', 'pane', 'themeSys', 'accent', 'open', 'usage', 'settings', 'models']);
const ORDER = /(?:^|\s)(?:ac|kapat|goster|listele|say|getir|git|gec|gir|cik|don|olustur|cikar|hazirla|yap|ver|yaz|ekle|al|kullan|uydur|birak|bagla|degistir|sec|olsun|gonder|bildir)$/;
/* emir içermeyen, yalnız ad olan komut mu? */
const bareNoun = (c) => NOUNS.has(c.act) && !ORDER.test(plainOrder(c.said || '', 120));
export function parseChain(text, parse = parseSmart) {
  const asked = /\?\s*$/.test(String(text || '')); /* soru işareti son parçada kalır: "… ve Hücre kaynağını sil?" emir değildir */
  let raw = String(text || '').trim().replace(/[.!?…]+$/u, '');
  if (!raw || raw.length > 400 || /\n/.test(raw)) return null;
  raw = raw.replace(WAKE_RAW, '').replace(/^(?:lütfen|hadi)\s+/iu, '').trim();
  const bits = raw.split(SEP); const pieces = bits.filter((_, i) => i % 2 === 0); const seps = bits.filter((_, i) => i % 2 === 1);
  const n = pieces.length; if (n < 2 || n > 12) return null;
  const join = (a, b) => pieces.slice(a, b).reduce((acc, p, k) => (k ? acc + seps[a + k - 1] : '') + p, '');
  const memo = new Map(); const at = (a, b) => { const k = `${a}:${b}`; if (!memo.has(k)) { const t = join(a, b).trim(); memo.set(k, t && t.length <= 120 ? parse(asked && b === n ? t + '?' : t) : null); } return memo.get(k); };
  /* best[i]: ilk i parçanın EN ÇOK adımlı çözümü (her parça kendi başına komut olmalı). Böylece
     "5 dakika sonra çayı hatırlat ve ayarları aç" iki iş olur; "5 dakika" tek başına komut olmadığından bölünmez. */
  const best = Array(n + 1).fill(null); best[0] = [];
  for (let i = 1; i <= n; i++) for (let j = 0; j < i; j++) {
    if (!best[j]) continue; const c = at(j, i); if (!c || c.act === 'stop' && j > 0) continue;
    const cand = [...best[j], { ...c, said: join(j, i).trim() }];
    if (!best[i] || cand.length > best[i].length) best[i] = cand;
  }
  if (best[n] && best[n].length >= 2) {
    /* "Notlar ve Kaynaklar defterini aç": iki komut değil, içinde "ve" geçen tek ad (planFor cümlenin bütününü alır) */
    if (best[n].slice(0, -1).some(bareNoun) && at(0, n)) return null;
    return { steps: best[n], rest: '' };
  }
  /* sona kalan sohbet isteği */
  for (let k = n - 1; k >= 1; k--) {
    const st = best[k]; if (!st || !st.length || st.some((c) => NO_REST.has(c.act) || bareNoun(c))) continue;
    const rest = join(k, n).trim(); if (rest.split(/\s+/).length < 2) continue;
    return { steps: st, rest: asked ? rest + '?' : rest };
  }
  return null;
}

/** Yazılan cümlenin Jarvis planı: { steps, rest } ya da null.
    Önce bütünü komut olan zincir; yoksa tek komut (not/hatırla içeriği "ve" ile bölünmesin diye); yoksa komut + sohbet kalanı. */
/* "… ve son cevabı not al" / "… ve bunu not al": kalan kısım bir gösterimdir (son cevabı kaydet), not içeriği değil */
const REF_NOTE = /^(?:bunu|şunu|onu|(?:(?:bu|son)\s+)?(?:cevab|yanıt|mesaj)(?:ı|ını))(?:\s+d[ae])?\s+(?:lütfen\s+)?(?:not\s+(?:al|et|düş|olarak)|(?:nota|notlara|notlarıma)\s)/u;
export function planFor(text) {
  const ch = parseChain(text); if (ch && !ch.rest) return ch;
  /* "koyu temaya geç ve son cevabı not al": bütün cümle "koyu temaya geç ve son cevabı" yazılı tek bir nota dönüşmesin; kalan sohbete (son cevabı kaydetme yoluna) gider */
  if (ch && REF_NOTE.test(ch.rest.toLocaleLowerCase('tr'))) return ch;
  const one = parseSmart(text); if (one) return { steps: [{ ...one, said: String(text || '').trim() }], rest: '' };
  return ch;
}

/** Plan kartı için adımın kısa, okunur adı. */
export function describe(c) {
  const L = { stop: 'Dur', help: 'Neler yapabildiğimi göster', screenOn: 'Ekranı izle', screenOff: 'Ekran paylaşımını kapat', camOn: 'Kamerayı aç', camOff: 'Kamerayı kapat', voiceOn: 'Sesli sohbeti aç', voiceOff: 'Sesli sohbeti kapat',
    readLast: 'Son cevabı sesli oku', copyLast: 'Son cevabı kopyala', time: 'Saati söyle', date: 'Tarihi söyle', home: 'Ana sayfaya dön', newNb: 'Yeni defter aç', newChat: 'Yeni sohbet aç', settings: 'Ayarları aç', models: 'Modelleri aç',
    sources: 'Kaynakları aç', chat: 'Sohbeti aç', top: 'En üste çık', bottom: 'En alta in', fullscreen: 'Tam ekran', exitFullscreen: 'Tam ekrandan çık', todoList: 'Yapılacakları göster', todoClear: 'Yapılacakları temizle',
    memList: 'Hafızayı göster', memClear: 'Hafızayı temizle', undo: 'Son işi geri al', log: 'Son işlemleri göster', timerOff: 'Zamanlayıcıları iptal et' };
  const q = (t, n = 60) => { t = String(t ?? ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
  switch (c?.act) {
    case 'theme': return c.theme === 'dark' ? 'Koyu temaya geç' : 'Açık temaya geç';
    case 'timer': return `${fmtDuration(c.seconds)} sonra hatırlat${c.label ? ` (${c.label})` : ''}`;
    case 'calc': return `Hesapla: ${c.expr}`;
    case 'openUrl': return `Adresi aç: ${q(c.url, 48)}`;
    case 'note': return `Not al: “${q(c.text)}”`;
    case 'todoAdd': return `Yapılacaklara ekle: ${q(c.text)}`;
    case 'todoDone': return `Tamamlandı işaretle: ${q(c.ref)}`;
    case 'todoDel': return `Yapılacaklardan sil: ${q(c.ref)}`;
    case 'todoPlan': return `Plan çıkar: ${q(c.goal)}`;
    case 'memAdd': return `Hatırla: “${q(c.text)}”`;
    case 'memDel': return c.ref === -1 ? 'Son hatırladığını unut' : `Unut: ${q(c.ref)}`;
    default: return L[c?.act] || describeApp(c) || String(c?.act || '');
  }
}

/** Komutsa { act, ... } döner; değilse null (cümle sohbete gider). */
export function parseJarvis(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  if (raw.length > 120 || /\n/.test(raw)) {
    const ap = parseApp(raw); if (ap?.act === 'srcAddText') return ap; /* "kaynak ekle: <yapıştırılan metin>" uzun ve çok satırlı olabilir */
    if (raw.length > 4000) return null;
    const nt = parseNoteTodo(raw) || parseMemory(raw); return nt && ['note', 'todoAdd', 'memAdd'].includes(nt.act) ? nt : ap;
  }
  const s = stripWake(raw); if (!s) return null;
  const nt = parseNoteTodo(raw); if (nt) return nt;
  const mem = parseMemory(raw); if (mem) return mem;
  const full = norm(raw).replace(/^(?:lütfen|hadi)\s+/u, ''); /* "Jarvis modunu aç": uyandırma sözcüğü komutun parçası */
  for (const [act, rx] of RULES) {
    const m = rx.exec(s) || rx.exec(full); if (!m) continue;
    if (act === 'theme') return { act, theme: m[1] ? 'dark' : 'light' };
    return { act };
  }
  /* uygulama komutları: defter, kaynak, not, sohbet, görünüm (appcmd.js) */
  const ap = parseApp(raw); if (ap) return ap;
  const url = /^(https?:\/\/\S+)\s+(?:aç|adresini\s+aç|sitesini\s+aç)$|^(?:aç|git)\s+(https?:\/\/\S+)$/u.exec(raw.trim());
  if (url) return { act: 'openUrl', url: url[1] || url[2] };
  /* şemasız adres: "google.com aç", "tr.wikipedia.org/wiki/Hücre sitesini aç" (yalnız bilinen alan adı uzantıları; "rapor.pdf aç" adres değildir) */
  const bare = /^((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|edu|gov|io|co|tr|dev|app|ai|info|me|tv|eu|de|uk|us)(?:\.tr)?(?:\/\S*)?)\s+(?:aç|adresini\s+aç|sitesini\s+aç)$/iu.exec(raw.trim());
  if (bare) return { act: 'openUrl', url: 'https://' + bare[1] };
  const t = parseTimer(raw); if (t) return { act: 'timer', ...t };
  const v = calc(s); if (v !== null) return { act: 'calc', value: v, expr: s };
  return null;
}

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const timeText = (d = new Date()) => `Saat ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}.`;
export const dateText = (d = new Date()) => `Bugün ${d.getDate()} ${AY[d.getMonth()]} ${d.getFullYear()}, ${GUN[d.getDay()]}.`;

export const HELP = [
  'Modeli beklemeden, anında yaptıklarım (yaz ya da söyle; başına “Jarvis” demen gerekmez):',
  '- **Dur / sus**: süren işi ve konuşmayı keser',
  '- **Ekranımı izle** / **ekran paylaşımını kapat**: ekranı canlı izlerim; sorduğunda o anki ekrana bakarak cevaplarım',
  '- **Kamerayı aç** / **kamerayı kapat**',
  '- **Sesli sohbeti aç / kapat**, **cevabı sesli oku**, **cevabı kopyala**',
  '- **Koyu temaya geç**, **açık temaya geç**, **tam ekran**',
  '- **Ayarları aç**, **modelleri aç**, **kaynakları aç**, **ana sayfaya dön**, **yeni defter**, **yeni sohbet**',
  '- **5 dakika sonra çayı hatırlat**, **30 saniyelik zamanlayıcı kur**',
  '- **not al: …** (hızlı not, Notlar’a düşer), **… yapılacaklara ekle**, **yapılacaklar**, **2. madde bitti**, **tamamlananları sil**',
  '- **… için plan yap**: model hedefi adımlara böler, adımlar yapılacaklara eklenir',
  '- **Saat kaç**, **bugün günlerden ne**, **12 çarpı 7 kaç**',
  '- **en üste çık** / **en alta in**, bir adres + **aç**',
  '- **hatırla: …** (aklımda tutarım, sohbette kullanırım), **neleri hatırlıyorsun**, **unut: …**, **hafızanı temizle**',
  '- **geri al**: son yaptığım işi geri alır · **ne yaptın**: bu oturumda yaptıklarım · **zamanlayıcıyı iptal et**',
  '- **sohbeti sıkıştır**: uzayan sohbeti kısa bir özete indirir (model öncesini unutmaz; mesajlar silinmez) · **sohbet özeti** · **sıkıştırmayı geri al**',
  '',
  '**Defter:** **defterlerimi göster** · **Biyoloji defterini aç** · **Tarih adında defter oluştur** · **defterin adını Fizik yap** · **defteri sabitle** · **defteri sil** (önce sorarım) · **defterleri ada göre sırala**',
  '**Kaynak:** **kaynak ekle** · **kaynak ekle: …metin…** · **kaynaklarım neler** · **Hücre kaynağını aç / kaldır / kapat** · **yalnız Hücre kaynağını kullan** · **tüm kaynakları seç** · **kaynaklarda mitokondri ara** · **kaynakça**',
  '**Not:** **notlarımı göster** · **yeni not** · **son notu sil** · **2. notu aç** · **notları indir**',
  '**Sohbet:** **sohbeti indir** · **sohbette fotosentez ara** · **son mesajı sabitle** · **sabitlenenler** · **yeniden üret** · **son mesajı sil** · **son mesajımı düzenle** · **defterlerde sınav ara**',
  '**Görünüm:** **yazıları büyüt / küçült** · **cihazın temasını kullan** · **temayı değiştir** · **tema rengini mavi yap**',
  '**Pencereler:** **iletişimi aç** · **arama aç** · **stüdyoları aç** · **dosya ekle**',
  '',
  'Birkaç işi tek cümlede söyleyebilirsin: “koyu temaya geç, 10 dakika sonra mola hatırlat ve ayarları aç”. Adımları sohbette tek tek gösterir, her birini kontrol ederim.',
  'Türkçe karakter olmadan ya da küçük yazım hatasıyla yazsan da anlarım (“ayarlari ac”); öyle anladığımı da söylerim.',
  'Komutun ardından bir soru da yazabilirsin (“koyu temaya geç ve bana fotosentezi anlat”): komutu hemen yaparım, soru sohbete gider.',
  'Bunların dışındaki her şey (soru, görsel, araştırma, dosya…) sohbete ve ajanlara gider; ajanlar yine önce onay sorar. Model bağlıysa serbest cümlelerle de (“gözüm yoruldu, ekranı karart”) bu komutları model benim yerime çalıştırır.',
].join('\n');

/* ---------- ekran izleme: değişim algılama ---------- */
/** Küçük gri tonlu iki kare arasındaki ortalama fark (0-1). Ekran değişmediyse yeniden incelenmez. */
export function frameDiff(a, b) {
  if (!a || !b || a.length !== b.length || !a.length) return 1;
  let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / (a.length * 255);
}
/** RGBA piksellerinden gri tonlu dizi (frameDiff için). */
export function toGray(rgba) {
  const g = new Uint8Array(rgba.length >> 2);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j++) g[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
  return g;
}

/* ---------- yerel görsel model (GGUF + mmproj) ---------- */
/** Hugging Face depo dosyalarından görüntü kodlayıcıyı (mmproj) seçer: F16 > Q8 > BF16 > F32 > ilk bulunan. */
export function pickMmproj(files) {
  const mm = (files || []).map((f) => (typeof f === 'string' ? f : f?.rfilename || f?.path || '')).filter((f) => /(^|\/)mmproj[^/]*\.gguf$/i.test(f));
  if (!mm.length) return '';
  const rank = (f) => (/f16/i.test(f) && !/bf16/i.test(f) ? 0 : /q8/i.test(f) ? 1 : /bf16/i.test(f) ? 2 : /f32/i.test(f) ? 3 : 4);
  return mm.sort((a, b) => rank(a) - rank(b) || a.length - b.length)[0];
}
/** Ekran sorusu için sistem notu: model ekranı görüyorsa ne yapması, görmüyorsa ne söylemesi gerektiği. */
export function screenNote({ sees, source = 'ekran' }) {
  return sees
    ? `Kullanıcı ${source === 'kamera' ? 'kamerasını' : 'ekranını'} paylaşıyor; ekteki görüntü şu anki ${source === 'kamera' ? 'kamera karesi' : 'ekran'}. Soruyu bu görüntüye bakarak, kısa ve Türkçe cevapla. Görüntüde olmayan şeyi uydurma; okunamıyorsa söyle.`
    : '';
}
