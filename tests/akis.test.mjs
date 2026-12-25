/* akis.js: dışarıdan gelen yazı ve forum listeleri güvenilmez veridir; bozuk, sahte ya da tehlikeli satırlar ekrana gelmez */
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { yazilar, konular, guvenli, kapak, SITELER } from '../docs/akis.js';

test('guvenli: yalnız https; kullanıcı adı taşıyan ve bozuk adres geçmez', () => {
  assert.equal(guvenli('https://negronshow.blogspot.com/a'), 'https://negronshow.blogspot.com/a');
  for (const u of ['javascript:alert(1)', 'http://a.com', 'data:text/html,x', 'https://a:b@c.com/', '//a.com', '', null, 5, {}]) assert.equal(guvenli(u), '', String(u));
});
test('yazilar: en yeni önce, en çok 12; bozuklar atılır; metin düz yazı kalır', () => {
  const y = (i, o = {}) => ({ blogId: i % 2 ? 'ali' : 'negron', baslik: 'Yazı ' + i, link: 'https://aleyulala.blogspot.com/' + i, tarih: 1000 + i, ozet: ' a\n\n b\u202e ', ...o });
  const r = yazilar({ blogYazilari: [...Array.from({ length: 20 }, (_, i) => y(i)), y(50, { link: 'javascript:alert(1)' }), y(51, { baslik: '' }), null, y(52, { baslik: '<img src=x onerror=alert(1)>' })] });
  assert.equal(r.length, 12); assert.equal(r[0].ad, '<img src=x onerror=alert(1)>'); assert.equal(r[1].ad, 'Yazı 19'); assert.equal(r[1].alt, 'ALİ YILDIZ'); assert.equal(r[2].alt, 'NSONE'); assert.equal(r[1].ozet, 'a b');
  for (const kotu of [null, {}, { blogYazilari: 'x' }, []]) assert.deepEqual(yazilar(kotu), []);
});
test('yazilar: "Konu dışı" (etiketi öneri) ayrılır, 12 sınırı ayrı ayrı uygulanır; kapak yalnız Blogger resim sunucusundan ve kırpılmamış hâliyle alınır', () => {
  const R = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVv/', y = (i, o = {}) => ({ baslik: 'Y' + i, link: 'https://aleyulala.blogspot.com/' + i, tarih: 1000 - i, etiketler: i < 14 ? ['bilim'] : ['Öneri'], resim: R + 'w640-h360-c/a.jpg', ...o }), L = Array.from({ length: 18 }, (_, i) => y(i));
  const a = yazilar({ blogYazilari: L }, false), k = yazilar({ blogYazilari: L }, true); assert.equal(a.length, 12); assert.ok(a.every((x) => x.et === 'bilim')); assert.deepEqual(k.map((x) => x.ad), ['Y14', 'Y15', 'Y16', 'Y17'], 'eski öneriler 12 sınırına takılmaz'); assert.equal(k[0].r, R + 'w640-rw/a.jpg');
  for (const [u, s] of [[R + 's1600/a.jpg', R + 'w640-rw/a.jpg'], [R + 'w600-h337-p-k-no-nu/wiH_f5-HD.jpg', R + 'w640-rw/wiH_f5-HD.jpg'], [R + 's150/w12-x.jpg', R + 'w640-rw/w12-x.jpg'], [R + 'a.jpg', R + 'a.jpg'], ['http://blogger.googleusercontent.com/img/a.jpg', ''], ['https://blogger.googleusercontent.com.kotu.com/img/a.jpg', ''], ['https://kotu.com/https://blogger.googleusercontent.com/img/a.jpg', ''], ['javascript:alert(1)', ''], [null, '']]) assert.equal(kapak(u), s, String(u));
  assert.deepEqual(yazilar({ blogYazilari: [y(1, { etiketler: 'öneri', resim: 5 })] }, false).map((x) => [x.et, x.r]), [['', '']]);
});
test('konular: baştaki # atılır, yalnız kendi forumumuzun adresi geçer', () => {
  const u = 'https://github.com/Aleyulala/saved/discussions/';
  const r = konular([{ title: '# 👋 Hoş geldin', html_url: u + 1, comments: 0, created_at: '2026-11-06T20:11:59Z' }, { title: 'Başka', html_url: 'https://github.com/baska/depo/discussions/2' }, { title: 'Cevaplı', html_url: u + 3, comments: 4 }, { title: 'x', html_url: 'javascript:1' }]);
  assert.deepEqual(r.map((x) => [x.ad, x.alt]), [['👋 Hoş geldin', 'Konu'], ['Cevaplı', '4 cevap']]); assert.ok(r[0].t > 0); assert.deepEqual(konular({ message: 'rate limit' }), []);
});
test('siteler: altı site, hepsi https; akis.js dışarıdan gelen metni HTML olarak yazmaz', () => {
  assert.deepEqual(SITELER.map((s) => s.ad), ['NSONE', 'ALİ YILDIZ', 'Saved', 'Feed', 'Chat', 'Class']); for (const s of SITELER) assert.ok(s.burada || guvenli(s.href), s.ad);
  const k = readFileSync(new URL('../docs/akis.js', import.meta.url), 'utf8'); assert.equal((k.match(/innerHTML/g) || []).length, 1, 'yalnız sabit ok simgesi'); assert.match(k, /innerHTML: OK\(y\)/); assert.doesNotMatch(k, /insertAdjacentHTML|outerHTML|document\.write|eval\(/);
});
