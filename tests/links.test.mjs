import test from 'node:test';
import assert from 'node:assert/strict';
import { pullLinks, trimUrl, LINK_MARK } from '../docs/links.js';

const urls = (s) => pullLinks(s).links.map((x) => x.url);
const back = (s) => { const r = pullLinks(s); return r.text.replace(LINK_MARK, (_, i) => `<${r.links[i].label || r.links[i].url}>`); };

test('işaretli, köşeli ve düz adres bulunur; çevresindeki yazı durur', () => {
  assert.equal(back('Bak: [kısa bağlantı](https://ornek.example.com/a?b=1&c=2) ve https://b.example.org/x_y_z.'), 'Bak: <kısa bağlantı> ve <https://b.example.org/x_y_z>.');
  assert.equal(back('<https://a.example>'), '<https://a.example>');
  assert.deepEqual(urls('[Foto](https://tr.wikipedia.org/wiki/Foto_(anlam)) son'), ['https://tr.wikipedia.org/wiki/Foto_(anlam)']);
  assert.deepEqual(urls('[x](https://a.example/b "başlık")'), ['https://a.example/b']);
});
test('sona yapışan noktalama, ayraç, kalın işareti ve Türkçe ek adresten sayılmaz', () => {
  assert.deepEqual(urls('(https://a.example/b).'), ['https://a.example/b']);
  assert.deepEqual(urls('**https://a.example/b**'), ['https://a.example/b']);
  assert.equal(back("https://ornek.com'u aç, https://ornek.com’da ara"), "<https://ornek.com>'u aç, <https://ornek.com>’da ara");
  assert.equal(trimUrl('https://a.example/(b)'), 'https://a.example/(b)'); assert.equal(trimUrl('https://a.example/b)]}.'), 'https://a.example/b');
  assert.ok(trimUrl('https://a.example/' + ')'.repeat(5000)).startsWith('https://a.example/'), 'uzun ayraç dizisinde takılmaz');
});
test('yalnız http(s): başka şema, kod içi ve kaynak rozeti bağlantı olmaz', () => {
  for (const s of ['[x](javascript:alert(1))', '[x](data:text/html,1)', 'javascript:alert(1)', '`https://a.example/kod`', 'iki kaynak [1] [2]', '[a](ftp://x.example)', 'https://']) assert.deepEqual(urls(s), [], s);
  assert.equal(pullLinks('\u00010\u0002 [x](https://a.example)').links.length, 1); assert.ok(!pullLinks('\u00015\u0002').text.includes('\u0001'), 'metindeki sahte işaret atılır');
});
test('yazısı başka bir siteyi gösteren bağlantıda gerçek adres yazılır', () => {
  assert.deepEqual(pullLinks('[https://banka.example/giris](https://kotu.example/x)').links, [{ url: 'https://kotu.example/x', label: '' }]);
  assert.deepEqual(pullLinks('[www.banka.example](https://banka.example/x)').links, [{ url: 'https://banka.example/x', label: 'www.banka.example' }]);
  assert.equal(pullLinks('[Banka girişi](https://banka.example)').links[0].label, 'Banka girişi');
});
