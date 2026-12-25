/* İlk açılış soruları sohbette: yazılan cevabı seçeneğe çevirir (tarayıcısız, Node'da test edilir: tests/onboard.test.mjs).
   Kurallar:
   - Türkçe harfler katlanır (ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u); büyük/küçük harf ve noktalama fark etmez.
   - Kelime bütün olarak eşleşir; yaygın ekler kabul edilir ("ollamayı", "kuralım"), olumsuz ek kabul edilmez ("kurma" ≠ "kur").
   - Birden çok kelimeli ifade (ör. "şimdi değil") tek kelimeden önce gelir.
   - Yalnız rakam ("2", "2.", "2)") ya da sıra sözcüğü ("ikinci") seçenek numarasıdır.
   - İki farklı seçenek aynı güçte eşleşirse cevap belirsiz sayılır (null): soru bekler, yazı sohbete gider.
   - Soru cümlesi ve seçenekle dolgu sözleri dışında söz taşıyan cümle ("olur mu öyle şey", "bu dosyayı indir") cevap sayılmaz. */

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
/* sıra sözcüğünün yanında yalnız seçme sözü olabilir: "ikinci olsun" numaradır; "ilk insan", "birinci Selim", "ikinciyi indirme" değildir */
const NUM_FILL = /^(olsun|olan|olani|sec|secelim|seciyorum|secenek|secenegi|kullan|kullanalim|indir|indirelim|yukle|ac|ver|goster|baslat|model|modeli|modelini|lutfen|evet|tamam|olur|peki|hadi|bu|o|numara|numarali|siradaki)$/;
/* "defteri" ~ "defterde", "kaynak" ~ "kaynağı"; "çağ" ~ "çağırayım" değil */
const sameRoot = (a, b) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n > 2 && a.length - n < 4 && b.length - n < 4; };
/** "2", "2.", "2)", "#2", "ikinci", "ikincisi" → 2 ; başka bir şey → 0. about: sorulan soru ("Hangi defterde?" → "ikinci defter" de 2'dir) */
export function numberOf(text, about = '') {
  const t = fold(text).replace(/^#/, '');
  if (/^\d{1,3}$/.test(t)) return +t;
  const ts = t.split(' '); if (ts.length > 2) return 0;
  const n = (x) => (wordHit(x, 'ilk') ? 1 : ORD.findIndex((w) => wordHit(x, w)) + 1), at = ts.findIndex((x) => n(x)); if (at < 0) return 0;
  const by = ts[1 - at]; return !by || NUM_FILL.test(by) || toks(about).some((x) => sameRoot(x, by)) ? n(ts[at]) : 0;
}

/** Soru cümlesi mi? ("siyah delik nedir", "gemini mi chatgpt mi", "neden?") */
const ASK_RX = /^(ne|neyi|nedir|neler|nelerdir|neden|niye|nicin|nasil|nasildir|hangi|hangisi|hangileri|kim|kimdir|kimin|kac|kaci|kacinci|nerede|neresi|nereden|nereye|m[iu]|m[iu](dir|sin|yim|yiz|siniz))$/;
export const isQuestion = (text) => /\?\s*$/.test(String(text || '')) || toks(text).some((x) => ASK_RX.test(x));
/* Cevabın yanında anlam değiştirmeyen sözler ("tamam indir lütfen"). Rakamlı söz ("gemma 3 1b") ve kesmeyle ayrılan ek ("gemini'yi") de dolgudur. */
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
  model: { title: 'Sana uygun model', options: [
    { v: 'get', label: 'İndir ve başla', words: ['indir', 'indir ve basla', 'evet', 'tamam', 'olur', 'basla', 'baslat', 'baslayalim', 'hadi', 'ok', 'okey', 'tamamdir', 'yukle', 'indirelim', 'onayla', 'onayliyorum'] },
    { v: 'pick', label: 'Başka model seç', words: ['baska', 'baska model', 'baska model sec', 'model sec', 'model indir', 'diger', 'diger modeller', 'modeller', 'farkli', 'farkli model'] },
    { v: 'server', label: 'Bilgisayarımdaki Ollama / LM Studio', words: ['ollama', 'lm studio', 'lmstudio', 'sunucu', 'sunucum', 'yerel sunucu', 'bilgisayarimdaki', 'bilgisayarimda', 'bilgisayarimdaki sunucu', 'bilgisayarimdaki model'] },
    { v: 'later', label: 'Şimdi değil', words: ['hayir', 'simdi degil', 'sonra', 'daha sonra', 'istemiyorum', 'gerek yok', 'yok', 'bos ver', 'bosver', 'vazgec', 'indirme', 'olmaz', 'simdi olmaz', 'sonra indir', 'sonra indirelim', 'sonra yukle', 'yukleme'] },
  ] },
  install: { title: 'Uygulama', options: [
    { v: 'yes', label: 'Kur', words: ['kur', 'kuralim', 'kurulsun', 'yukle', 'evet', 'olur', 'tamam', 'ekle', 'ana ekrana ekle', 'uygulama olarak kur'] },
    { v: 'no', label: 'Şimdi değil', words: ['hayir', 'simdi degil', 'sonra', 'istemiyorum', 'gerek yok', 'yok', 'kurma', 'yukleme', 'kalsin', 'tarayicida kalsin'] },
  ] },
};

/** Yazılan cevap hangi seçenek? {v, label, how: 'number'|'word'} ya da null (anlaşılmadı / belirsiz). */
export function matchOption(step, text) {
  const S = typeof step === 'string' ? STEPS[step] : step; if (!S) return null;
  const n = numberOf(text), ts = toks(text);
  if (n) return S.options[n - 1] ? { ...S.options[n - 1], how: 'number' } : null;
  if (!ts.length || ts.length > 8 || isQuestion(text)) return null;
  /* her seçenek için en uzun eşleşen ifade; en uzun ifadeyi tek seçenek taşıyorsa o kazanır */
  const hits = S.options.map((o) => ({ o, len: Math.max(0, ...o.words.filter((w) => phraseAt(ts, w)).map((w) => toks(w).length)) })).filter((h) => h.len > 0);
  if (!hits.length) return null;
  const top = Math.max(...hits.map((h) => h.len)); const best = hits.filter((h) => h.len === top);
  return best.length === 1 && onlyFill(ts, best[0].o.words) ? { ...best[0].o, how: 'word' } : null;
}

/* Bilgisayardaki sunucunun adı: "ollama", "lm studio", "başka bir adres"… → kimlik */
const PROV_WORDS = { ollama: ['ollama'], lmstudio: ['lm studio', 'lmstudio'], other: ['diger', 'baska', 'other', 'kendi sunucum', 'ozel adres'] };
const PROV_FILL = new Set(['api', 'studio', 'sunucu', 'sunucusu', 'adres', 'adresi', 'yerel', 'cevrimdisi', 'internetsiz', 'cihazda', 'bilgisayarimda', 'bilgisayarimdaki']);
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
