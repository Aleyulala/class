/* Kaynaklarda arama: dizinli arama, dizinsiz eski hesapla birebir aynı sonucu verir; kaynak değişince dizin yenilenir; önden kurma ekranı dondurmaz. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearch, tokens } from '../docs/srcsearch.js';
import { chunkText } from '../docs/extract.js';
import { detectLanguage } from '../docs/code.js';

/* 2.1.31'deki hesap (her soruda baştan): doğruluk ölçütü */
function plain(query, sources, k = 6) {
  const chunks = [];
  for (const s of sources) { const lang = /\.(?:csv|tsv|xlsx|ods)$/i.test(s.title) ? null : s.lang || detectLanguage(s.title, s.text)?.id; chunkText(s.text, 900, lang).forEach((t, i) => chunks.push({ src: s, i, text: t })); }
  const qt = [...new Set(tokens(query))]; if (!chunks.length) return [];
  const N = chunks.length; let avg = 0;
  chunks.forEach((c) => { const tk = tokens(c.text); c.len = tk.length; avg += c.len; const tf = new Map(); for (const t of tk) if (qt.includes(t)) tf.set(t, (tf.get(t) || 0) + 1); c.tf = tf; });
  avg /= N || 1;
  const df = new Map(); qt.forEach((t) => df.set(t, chunks.reduce((n, c) => n + (c.tf.has(t) ? 1 : 0), 0)));
  const k1 = 1.4, b = 0.75;
  chunks.forEach((c) => { c.score = qt.reduce((sc, t) => { const f = c.tf.get(t) || 0; if (!f) return sc; const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5)); return sc + idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * c.len) / avg))); }, 0); });
  let ranked = chunks.filter((c) => c.score > 0).sort((a, b2) => b2.score - a.score).slice(0, k);
  if (!ranked.length) ranked = chunks.slice(0, Math.min(k, 3));
  return ranked;
}
const bare = (L) => L.map((h) => [h.src.id, h.i, h.text, h.score]);
const W = 'Fotosentez kloroplast hücresi enerjisi bitkilerin ışık karbondioksit tarih savaşı antlaşması Osmanlı devletinin deney kuvvet hız ivme madde atomu molekül sıcaklık basınç çözelti denklemi fonksiyon türev integral olasılık İstanbul ırmak şehir çağ'.split(' ');
let z = 11; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
const sen = () => Array.from({ length: 6 + Math.floor(rnd() * 12) }, () => pick(W)).join(' ') + '. ', text = (n) => { let s = ''; while (s.length < n) s += sen() + (rnd() < 0.2 ? '\n\n' : ''); return s; };
const src = (i, n) => ({ id: 's' + i, title: 'Kaynak ' + i, text: text(n), lang: '' });

test('dizinli arama eski hesapla birebir aynı: parçalar, sıra, puan', () => {
  const S = createSearch({ now: () => 0 });
  const L = [...Array.from({ length: 9 }, (_, i) => src(i, 300 + i * 2500)), { id: 'csv', title: 'not.csv', text: 'class;import;puan\nAli;5;enerji\nVeli;7;tarih', lang: '' }, { id: 'js', title: 'kod.js', text: 'function enerji(x) {\n  return x * 2;\n}\n'.repeat(60), lang: 'javascript' }, { id: 'bos', title: 'Boş', text: '', lang: '' }];
  for (let r = 0; r < 60; r++) { const q = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => pick(W)).join(' ') + (r % 7 ? '' : ' nedir?'), some = L.filter(() => rnd() < 0.7), k = 1 + (r % 9); assert.deepEqual(bare(S.search(q, some, k)), bare(plain(q, some, k)), q); }
  for (const q of ['zürafa', '', 'nedir', 've ile']) assert.deepEqual(S.search(q, L, 8).map((h) => [h.src.id, h.i]), plain(q, L, 8).map((h) => [h.src.id, h.i]), 'eşleşme yoksa kaynakların başı');
  assert.deepEqual(S.search('enerji', [], 6), []); assert.deepEqual(S.search('enerji', [L.at(-1)], 6), []);
  assert.equal(S.search('enerji', [{ title: 'Yapıştırılan', text: 'enerji nedir' }], 6)[0].text, 'enerji nedir'); assert.equal(S.stats().sources, L.length, 'kimliği olmayan yazı saklanmaz');
});

test('metni, adı ya da dili değişen kaynağın dizini yenilenir; aynı kaynak yeniden okunmaz', () => {
  const S = createSearch({ now: () => 0 }), a = { id: 'a', title: 'A', text: 'Kedi süt içer.', lang: '' };
  assert.match(S.search('kedi', [a])[0].text, /Kedi/);
  a.text = 'Köpek kemik yer.'; assert.match(S.search('köpek', [a])[0].text, /Köpek/); assert.equal(S.search('köpek', [a])[0].score > 0, true); assert.equal(S.search('kedi', [a])[0].score, 0);
  const copy = { ...a }; assert.equal(S.search('köpek', [copy])[0].src, copy, 'sonuç verilen kaydı gösterir (defter yeniden açılınca kayıtlar yenidir)'); assert.equal(S.stats().sources, 1);
  const csv = { ...a, title: 'tablo.csv', text: 'ad;puan\nAli;5' }; S.search('ali', [csv]); assert.equal(S.stats().chars, csv.text.length, 'eski dizin bellekten düşer');
});

test('sınır: sığmayan kaynak da aranır, bellekte sınırdan fazlası tutulmaz; en eski kullanılan atılır', () => {
  const S = createSearch({ cap: 6000, now: () => 0 }), L = Array.from({ length: 5 }, (_, i) => ({ ...src(i, 2000), text: text(2000).slice(0, 2000) })), big = src('dev', 20000);
  assert.deepEqual(bare(S.search('enerji tarih', [...L, big], 8)), bare(plain('enerji tarih', [...L, big], 8))); assert.equal(S.stats().sources, 3); assert.equal(S.stats().chars, 6000);
  S.search('enerji', [L[4]]); assert.equal(S.stats().sources, 3); assert.equal(S.stats().chars, 6000);
  assert.deepEqual(bare(S.search('ışık', L, 5)), bare(plain('ışık', L, 5)));
});

test('önden kurma: azar azar ilerler, soru gelince yarım kalanla doğru sonuç verir, yenisi eskisini bırakır', async () => {
  let clock = 0; const S = createSearch({ now: () => (clock += 3) }), L = Array.from({ length: 6 }, (_, i) => src('w' + i, 9000)), queue = [], idle = (f) => queue.push(f);
  const p = S.warm(L, { idle, slice: 8 }); let turns = 0;
  for (let i = 0; i < 4; i++) { queue.shift()(); turns++; }
  assert.ok(S.stats().ready < 6, 'hepsi bir kerede kurulmaz'); assert.deepEqual(bare(S.search('enerji tarih ışık', L, 8)), bare(plain('enerji tarih ışık', L, 8))); assert.equal(S.stats().ready, 6);
  while (queue.length && turns++ < 500) queue.shift()(); assert.equal(await p, true);
  const M = Array.from({ length: 3 }, (_, i) => src('m' + i, 5000)), p1 = S.warm(M, { idle }), p2 = S.warm(M, { idle }); while (queue.length) queue.shift()(); assert.equal(await p1, false); assert.equal(await p2, true); assert.equal(S.stats().ready, 9);
});

test('önden kurma: sınıra sığmayan kaynakta takılmaz', async () => {
  const S = createSearch({ cap: 1000 }); assert.equal(await S.warm([src('x', 5000), src('y', 400)]), true); assert.equal(S.stats().sources, 1);
});
