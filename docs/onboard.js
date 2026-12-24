/* İlk açılış soruları sohbette: yazılan cevabı seçeneğe çevirir (tarayıcısız, Node'da test edilir: tests/onboard.test.mjs).
   Kurallar:
   - Türkçe harfler katlanır (ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u); büyük/küçük harf ve noktalama fark etmez.
   - Kelime bütün olarak eşleşir; yaygın ekler kabul edilir ("koyuyu", "büyük olsun"), olumsuz ek kabul edilmez ("kurma" ≠ "kur").
   - Birden çok kelimeli ifade (ör. "çok büyük") tek kelimeden ("büyük") önce gelir.
   - Yalnız rakam ("2", "2.", "2)") ya da sıra sözcüğü ("ikinci") seçenek numarasıdır.
   - İki farklı seçenek aynı güçte eşleşirse cevap belirsiz sayılır (null): soru bekler, yazı sohbete gider.
   - Soru cümlesi ve seçenekle dolgu sözleri dışında söz taşıyan cümle ("siyah delik", "en büyük göl") cevap sayılmaz. */

const TR = { ç: 'c', ğ: 'g', ı: 'i', i̇: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export function fold(s) {
  return String(s || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]|i̇/g, (c) => TR[c] || c)
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9.+\s-]/g, ' ').replace(/(\d)\.(?=\s|$)/g, '$1').replace(/[.\s-]+/g, ' ').trim();
}
const toks = (s) => fold(s).split(' ').filter(Boolean);
/* kelimeye eklenebilen yaygın ekler (olumsuzluk "-ma/-me" yok) */
const SUF = ['', 'u', 'yu', 'i', 'yi', 'a', 'ya', 'e', 'ye', 'da', 'de', 'ta', 'te', 'dan', 'den', 'la', 'le', 'yla', 'yle', 'lar', 'ler', 'ini', 'unu', 'si', 'su', 'ki'];
const wordHit = (tok, w) => tok === w || (w.length >= 3 && tok.startsWith(w) && SUF.includes(tok.slice(w.length)));
/** ifade (bir ya da birkaç kelime) metnin kelimelerinde ardışık geçiyor mu */
function phraseAt(ts, phrase) {
  const ps = toks(phrase); if (!ps.length) return false;
  for (let i = 0; i + ps.length <= ts.length; i++) if (ps.every((p, k) => (k === ps.length - 1 ? wordHit(ts[i + k], p) : ts[i + k] === p))) return true;
  return false;
}
const ORD = ['birinci', 'ikinci', 'ucuncu', 'dorduncu', 'besinci', 'altinci', 'yedinci', 'sekizinci', 'dokuzuncu', 'onuncu'];
/** "2", "2.", "2)", "#2", "ikinci", "ikincisi" → 2 ; başka bir şey → 0 */
export function numberOf(text) {
  const t = fold(text).replace(/^#/, '');
  if (/^\d{1,3}$/.test(t)) return +t;
  const ts = t.split(' ');
  if (ts.length <= 2) { for (let i = 0; i < ORD.length; i++) if (ts.some((x) => wordHit(x, ORD[i]))) return i + 1; if (ts.some((x) => wordHit(x, 'ilk'))) return 1; }
  return 0;
}

/** Soru cümlesi mi? ("siyah delik nedir", "gemini mi chatgpt mi", "neden?") */
const ASK_RX = /^(ne|neyi|nedir|neler|nelerdir|neden|niye|nicin|nasil|nasildir|hangi|hangisi|hangileri|kim|kimdir|kimin|kac|kaci|kacinci|nerede|neresi|nereden|nereye|m[iu]|m[iu](dir|sin|yim|yiz|siniz))$/;
export const isQuestion = (text) => /\?\s*$/.test(String(text || '')) || toks(text).some((x) => ASK_RX.test(x));
/* Cevabın yanında anlam değiştirmeyen sözler ("koyu tema olsun lütfen"). Rakamlı söz ("gemma 3 1b") ve kesmeyle ayrılan ek ("gemini'yi") de dolgudur. */
const FILL_RX = /^((olsun|sec|kullan|istiyor|ister|calis|bagla|indir|yukle|tema|renk|gorunum|yazi|boyut|punto|harf|ayar|model|uygulama|saglayici|secenek|secenegi)\w*|yap|yapalim|kur|kuralim|ac|gec|gecelim|baslat|kalsin|olan|olani|olarak|gibi|gore|ayni|uyumlu|lutfen|tesekkurler|sagol|tamam|evet|olur|peki|hadi|haydi|bir|bu|su|o|an|onu|bunu|ben|benim|bana|bence|icin|ile|ve|de|da|daha|biraz|sadece|yalniz|yalnizca|hemen|simdi|sonra|bakariz|bakarim|yaparim|dusunurum|anahtari?m?|hesabim|apim|var|mod|modu|i|yi|u|yu|a|ya|e|ye|in|nin|un|nun)$/;
const filler = (x) => FILL_RX.test(x) || /\d/.test(x);
/** Seçeneğin kendi sözleri çıkınca geriye yalnız dolgu mu kalıyor? */
function onlyFill(ts, phrases, extra = null) {
  const used = new Set();
  for (const ph of phrases) { const ps = toks(ph); for (let i = 0; ps.length && i + ps.length <= ts.length; i++) if (ps.every((w, k) => (k === ps.length - 1 ? wordHit(ts[i + k], w) : ts[i + k] === w))) ps.forEach((_, k) => used.add(i + k)); }
  return ts.every((x, i) => used.has(i) || filler(x) || extra?.has(x));
}

/* Kontrol sözleri: bu soruyu atla / bütün kurulumu bitir */
export const isSkip = (text) => /^(atla|gec|pas|pas gec|bunu atla|soruyu atla|gecelim|siradaki|sonraki)$/.test(fold(text));
export const isFinish = (text) => /^(kurulumu (bitir|atla|gec|kapat)|hepsini (atla|gec)|bitir|kurulum yok|kurulumu istemiyorum)$/.test(fold(text));

/* Sorular: her seçeneğin değeri, düğme adı ve onu anlatan sözler */
export const STEPS = {
  theme: { title: 'Görünüm', options: [
    { v: 'dark', label: 'Koyu', words: ['koyu', 'karanlik', 'siyah', 'gece', 'dark', 'gece modu', 'koyu tema'] },
    { v: 'light', label: 'Açık', words: ['acik', 'aydinlik', 'beyaz', 'gunduz', 'light', 'acik tema', 'aydinlik tema'] },
    { v: 'system', label: 'Cihaz', words: ['cihaz', 'sistem', 'otomatik', 'oto', 'system', 'auto', 'cihaz gibi', 'cihazin', 'cihazin ayari', 'telefon gibi', 'bilgisayar gibi'] },
  ] },
  zoom: { title: 'Yazı boyutu', options: [
    { v: 0.9, label: 'Küçük', words: ['kucuk', 'ufak', 'small', 'daha kucuk', 'kucuk olsun'] },
    { v: 1, label: 'Normal', words: ['normal', 'orta', 'standart', 'varsayilan', 'boyle kalsin', 'ayni kalsin', 'degismesin'] },
    { v: 1.1, label: 'Büyük', words: ['buyuk', 'iri', 'large', 'buyut'] },
    { v: 1.2, label: 'Çok büyük', words: ['cok buyuk', 'en buyuk', 'daha buyuk', 'kocaman', 'dev', 'cok iri'] },
  ] },
  install: { title: 'Uygulama', options: [
    { v: 'yes', label: 'Kur', words: ['kur', 'kuralim', 'kurulsun', 'yukle', 'evet', 'olur', 'tamam', 'ekle', 'ana ekrana ekle', 'uygulama olarak kur'] },
    { v: 'no', label: 'Şimdi değil', words: ['hayir', 'simdi degil', 'sonra', 'istemiyorum', 'gerek yok', 'yok', 'kurma', 'yukleme', 'kalsin', 'tarayicida kalsin'] },
  ] },
  engine: { title: 'Yapay zekâ', options: [
    { v: 'device', label: 'Bu cihazda', words: ['bu cihazda', 'cihazda', 'cihazimda', 'tarayici', 'tarayicida', 'telefonda', 'telefonumda', 'indir', 'gguf', 'internetsiz', 'cevrimdisi', 'offline', 'yerel model', 'gemma', 'qwen', 'llama', 'smollm', 'phi'] },
    { v: 'api', label: 'Çevrimiçi', words: ['cevrimici', 'online', 'api', 'anahtar', 'anahtarla', 'bulut', 'internetten', 'gemini', 'openai', 'chatgpt', 'gpt', 'openrouter', 'groq', 'ollama', 'lm studio', 'lmstudio'] },
    { v: 'server', label: 'Yerel sunucu', words: ['sunucu', 'yerel sunucu', 'server', 'bilgisayarimdaki sunucu', 'baslatici', 'llama server', 'windows bat', 'linux sh', 'mac sh'] },
    { v: 'later', label: 'Sonra', words: ['sonra', 'sonra secerim', 'simdi degil', 'bilmiyorum', 'emin degilim', 'gerek yok', 'bos ver', 'bosver', 'demo'] },
  ] },
};

/** Yazılan cevap hangi seçenek? {v, label, how: 'number'|'word'} ya da null (anlaşılmadı / belirsiz). */
export function matchOption(step, text) {
  const S = typeof step === 'string' ? STEPS[step] : step; if (!S) return null;
  const n = numberOf(text), ts = toks(text);
  if (n && onlyFill(ts, [...ORD, 'ilk'])) return S.options[n - 1] ? { ...S.options[n - 1], how: 'number' } : null; /* "ilk insan", "ikinci Abdülhamid" numara değil */
  if (!ts.length || ts.length > 8 || isQuestion(text)) return null;
  /* her seçenek için en uzun eşleşen ifade; en uzun ifadeyi tek seçenek taşıyorsa o kazanır */
  const hits = S.options.map((o) => ({ o, len: Math.max(0, ...o.words.filter((w) => phraseAt(ts, w)).map((w) => toks(w).length)) })).filter((h) => h.len > 0);
  if (!hits.length) return null;
  const top = Math.max(...hits.map((h) => h.len)); const best = hits.filter((h) => h.len === top);
  return best.length === 1 && onlyFill(ts, best[0].o.words) ? { ...best[0].o, how: 'word' } : null;
}

/* Sağlayıcı adı: "gemini", "chatgpt", "lm studio"… → kimlik */
const PROV_WORDS = { gemini: ['gemini', 'google'], openai: ['openai', 'open ai', 'chatgpt', 'gpt'], openrouter: ['openrouter', 'open router'], groq: ['groq'], ollama: ['ollama'], lmstudio: ['lm studio', 'lmstudio'], omniroute: ['omniroute', 'omni route', 'omnieroute'], other: ['diger', 'baska', 'other', 'kendi sunucum', 'ozel adres'] };
const PROV_FILL = new Set(['api', 'ai', 'studio', 'pro', 'flash', 'ucretsiz', 'sunucu', 'sunucusu', 'adres', 'adresi', 'cevrimici', 'online', 'bulut', 'internetten', 'yerel', 'cevrimdisi', 'internetsiz', 'cihazda', 'bilgisayarimda', 'bilgisayarimdaki']);
export function providerFrom(text) {
  const ts = toks(text); if (!ts.length || ts.length > 8 || isQuestion(text)) return '';
  const ids = Object.entries(PROV_WORDS).filter(([, ws]) => ws.some((w) => phraseAt(ts, w))).map(([id]) => id);
  return ids.length === 1 && onlyFill(ts, PROV_WORDS[ids[0]], PROV_FILL) ? ids[0] : '';
}

/* Listeden yazıyla seçim (modeller): anlamsız sözler atılır, kalan her söz adın/kimliğin içinde geçmeli */
const STOP = new Set(['model', 'modeli', 'modelini', 'modelle', 'kullan', 'kullanalim', 'indir', 'indirelim', 'sec', 'secelim', 'secerim', 'olsun', 'istiyorum', 'isterim', 'lutfen', 'bu', 'su', 'o', 'bir', 'ile', 'icin', 've', 'yukle', 'ac', 'baslat', 'the', 'use', 'bana', 'onu', 'bunu']);
export function searchWords(text) { return toks(text).filter((x) => !STOP.has(x)); }
/** items: [{name, id, ...}] → { kind: 'one', item } | { kind: 'many', items } | { kind: 'none' } */
/** metin bu sözlerin hepsini içeriyor mu ("gemmayı" → "gemma" da sayılır) */
export function hasWords(hay, ws) { const h = fold(hay); const hs = h.split(' '); return ws.every((w) => h.includes(w) || hs.some((x) => wordHit(w, x))); }
export function pickByText(items, text, hay = (it) => `${it.name} ${it.id}`) {
  const ws = searchWords(text); if (!ws.length) return { kind: 'none' };
  const hit = items.filter((it) => hasWords(hay(it), ws));
  if (!hit.length) return { kind: 'none' };
  /* adı/kimliği tam olarak yazılmışsa (ör. dosya adı) yalnız o */
  const exact = hit.filter((it) => fold(it.name) === ws.join(' ') || fold(it.id) === ws.join(' '));
  if (exact.length === 1) return { kind: 'one', item: exact[0] };
  return hit.length === 1 ? { kind: 'one', item: hit[0] } : { kind: 'many', items: hit };
}
