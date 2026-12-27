import test from 'node:test';
import assert from 'node:assert/strict';
import { pullLinks, trimUrl, LINK_MARK, mediaLink, mediaLinks } from '../docs/links.js';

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
test('görüntüleyicide açılan bağlantı: YouTube videosu ve doğrudan resim / video / ses dosyası; yalnız https', () => {
  const k = (u) => mediaLink(u)?.kind || null;
  for (const u of ['https://www.youtube.com/watch?v=abcdefghijk&t=10', 'https://youtu.be/abcdefghijk?si=x', 'https://m.youtube.com/shorts/abcdefghijk', 'https://www.youtube.com/live/abcdefghijk']) assert.equal(k(u), 'youtube', u);
  { const { yt, dik, basla } = mediaLink('https://youtu.be/abcdefghijk?t=95s'); assert.deepEqual([yt, dik, basla], ['abcdefghijk', false, 95]); } assert.equal(mediaLink('https://www.youtube.com/shorts/abcdefghijk').dik, true);
  assert.equal(k('https://a.example/x.PNG?w=1'), 'image'); assert.equal(k('https://a.example/f.mp4#t'), 'video'); assert.equal(k('https://a.example/f.mp3'), 'audio');
  assert.equal(mediaLink('https://a.example/k%C4%B1%C5%9F%20g%C3%BCn%C3%BC.jpg').name, 'kış günü.jpg'); assert.equal(mediaLink('https://a.example/%E0%A4%A.jpg').name, '%E0%A4%A.jpg');
  for (const u of ['https://www.youtube.com/@kanal', 'https://www.youtube.com/playlist?list=PL1', 'http://a.example/x.png', 'https://ad:sifre@a.example/x.png', 'https://youtube.com.kotu.example/watch?v=abcdefghijk', 'https://a.example/sayfa', 'https://a.example/x.svg', 'javascript:alert(1)', 'bozuk']) assert.equal(k(u), null, u);
});
test('mesajdaki açılabilen bağlantılar: kod içindeki ve yinelenen sayılmaz, bağlantının yazısı ad olur', () => {
  assert.deepEqual(mediaLinks('bak [Klip](https://youtu.be/abcdefghijk) ve https://a.example/a.png.\n```\nhttps://a.example/kod.png\n```\n`https://a.example/k.png` https://a.example/a.png https://a.example/sayfa').map((x) => [x.kind, x.name]), [['youtube', 'Klip'], ['image', 'a.png']]);
  assert.equal(mediaLinks(Array.from({ length: 40 }, (_, i) => `https://a.example/${i}.png`).join(' ')).length, 12); assert.deepEqual(mediaLinks(null), []);
});
