/* Kaynaklarda arama (BM25). Kaynak bir kez dizinlenir; soruda yalnız aranan sözcüklerin geçtiği parçalara bakılır.
   Önceden her soruda seçili kaynakların hepsi yeniden bölünüp sözcüklere ayrılıyordu: büyük defterde telefon iki saniye donuyordu.
   Dizin yalnız bellekte durur; kaynağın metni, adı ya da dili değişince yeniden kurulur. DOM'suz: Node'da sınanır (tests/srcsearch.test.mjs). */
import { chunkText } from './extract.js';
import { detectLanguage } from './code.js';

const STOP = new Set('ve veya ile için bir bu şu o da de mi mı mu mü ne nasıl neden hangi gibi daha çok en ki ise ama fakat ya the of and to in is a an'.split(' '));
export const norm = (s) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '');
export const tokens = (s) => norm(s).split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 1 && !STOP.has(t)).map((t) => t.slice(0, 5)); // Türkçe ekler için ön ek eşleşmesi

/* Dizin adım adım kurulur: boştayken azar azar ilerler, soru gelince kalanı bir kerede biter.
   at: sözcük → [parça, kaç kez, parça, kaç kez, …] */
function* build(s, x) {
  x.parts = chunkText(s.text, 900, /\.(?:csv|tsv|xlsx|ods)$/i.test(s.title) ? null : s.lang || detectLanguage(s.title, s.text)?.id); /* "class;import" sütunlu tablo kod sanılmasın */
  yield;
  for (let i = 0; i < x.parts.length; i++) {
    const tk = tokens(x.parts[i]), tf = new Map(); x.len.push(tk.length); x.sum += tk.length;
    for (const t of tk) tf.set(t, (tf.get(t) || 0) + 1);
    for (const [t, f] of tf) { const a = x.at.get(t); if (a) a.push(i, f); else x.at.set(t, [i, f]); }
    yield;
  }
}
const finish = (x) => { while (x.go && !x.go.next().done); x.go = null; return x; };

/** cap: dizini bellekte tutulan metnin toplam sınırı (karakter). Sığmayan kaynak yine aranır, yalnız dizini saklanmaz. */
export function createSearch({ cap = 4e6, now = () => performance.now() } = {}) {
  const have = new Map(); /* kaynak kimliği → dizin; başta en eski kullanılan */
  let held = 0, turn = 0, warming = 0;
  const drop = (id) => { const x = have.get(id); if (x) { held -= x.text.length; have.delete(id); } };
  /** Kaynağın dizini (yarım olabilir). Süren işin kullandığı dizinler yer açmak için atılmaz. */
  const of = (s) => {
    const old = s.id ? have.get(s.id) : null;
    if (old && old.text === s.text && old.title === s.title && old.lang === s.lang) { have.delete(s.id); have.set(s.id, old); old.turn = turn; return old; }
    if (old) drop(s.id);
    const x = { text: s.text, title: s.title, lang: s.lang, parts: [], len: [], sum: 0, at: new Map(), turn, go: null }; x.go = build(s, x);
    if (s.id) {
      for (const [id, y] of have) { if (held + x.text.length <= cap) break; if (y.turn !== turn) drop(id); }
      if (held + x.text.length <= cap) { have.set(s.id, x); held += x.text.length; }
    }
    return x;
  };

  /** Soruya en uygun k parça: [{ src, i, text, score }]. Eşleşme yoksa kaynakların başı (en çok 3). */
  function search(query, sources, k = 6) {
    turn++;
    const L = sources.map((src) => ({ src, x: finish(of(src)) })), N = L.reduce((n, { x }) => n + x.parts.length, 0); if (!N) return [];
    const qt = [...new Set(tokens(query))], avg = L.reduce((n, { x }) => n + x.sum, 0) / N, k1 = 1.4, b = 0.75;
    const idf = qt.map((t) => { const df = L.reduce((n, { x }) => n + (x.at.get(t)?.length || 0) / 2, 0); return Math.log(1 + (N - df + 0.5) / (df + 0.5)); });
    const out = []; let base = 0;
    for (const { src, x } of L) {
      const sc = new Map();
      qt.forEach((t, n) => { const a = x.at.get(t) || []; for (let j = 0; j < a.length; j += 2) { const i = a[j], f = a[j + 1]; sc.set(i, (sc.get(i) || 0) + idf[n] * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * x.len[i]) / avg)))); } });
      for (const [i, score] of sc) out.push({ src, i, text: x.parts[i], score, ord: base + i });
      base += x.parts.length;
    }
    if (out.length) return out.sort((p, q) => q.score - p.score || p.ord - q.ord).slice(0, k);
    for (const { src, x } of L) for (let i = 0; i < x.parts.length; i++) { if (out.length >= Math.min(k, 3)) return out; out.push({ src, i, text: x.parts[i], score: 0, ord: out.length }); }
    return out;
  }

  /** Dizini önden kurar: idle(iş) ile sıra aldıkça en çok slice ms çalışır, ekran donmaz. Yeni bir warm öncekini bırakır. Dönen söz: bitti mi. */
  function warm(sources, { idle = (fn) => setTimeout(fn, 0), slice = 8 } = {}) {
    const me = ++warming, list = sources.filter((s) => s.id && s.text); let j = 0;
    return new Promise((done) => {
      const go = () => {
        if (me !== warming) return done(false);
        for (const end = now() + slice; j < list.length;) {
          const x = of(list[j]); if (x.go && have.get(list[j].id) === x && !x.go.next().done) { if (now() < end) continue; idle(go); return undefined; }
          if (have.get(list[j].id) === x) x.go = null; j++;
        }
        return done(true);
      };
      turn++; idle(go);
    });
  }
  return { search, warm, stats: () => ({ sources: have.size, chars: held, ready: [...have.values()].filter((x) => !x.go).length }) };
}
