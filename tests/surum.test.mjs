/* Sürüm numarası: index.html'deki bütün etiketler ve modül listesi (importmap) version.json'daki yapı numarasını taşır.
   Listede unutulan ya da eski numarayla kalan dosya, güncellemeden sonra tarayıcının sakladığı eski kopyayla karışır ve
   uygulama açılmaz. Düzeltmek için: node scripts/build/surum.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { modules, importMap, stamp, MAP_RX, TAG_RX } from '../scripts/build/surum.mjs';

const at = (f) => new URL('../' + f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8');
const html = read('docs/index.html'), build = String(JSON.parse(read('version.json')).buildNumber);
const FIX = 'çalıştır: node scripts/build/surum.mjs';

test('modül listesi eksiksiz ve güncel: birbirini çağıran her modül sürüm numarasıyla', () => {
  const map = JSON.parse(html.match(MAP_RX)[0].replace(/<[^>]+>/g, '')).imports, all = modules();
  assert.ok(all.length > 60, `modüller bulundu (${all.length})`);
  for (const m of ['jarvis.js', 'steps.js', 'chatsafe.js', 'appcmd.js', 'setchat.js', 'agents/util.js', 'wayback.js']) assert.ok(all.includes(m), m);
  assert.deepEqual(all.filter((m) => !map[`./${m}`]), [], `listede olmayan modül; ${FIX}`);
  for (const [k, v] of Object.entries(map)) { assert.equal(v, `${k}?v=${build}`, FIX); assert.ok(existsSync(at('docs/' + k.slice(2))), `${k} dosyası var`); }
});

test('index.html: js ve css etiketleri aynı yapı numarasını taşır; liste modüllerden önce gelir', () => {
  const tags = [...html.matchAll(TAG_RX)]; assert.ok(tags.length > 20);
  for (const [, , f, v] of tags) assert.equal(v, build, `${f} eski numarada; ${FIX}`);
  assert.ok(html.search(MAP_RX) < html.indexOf('type="module"'), 'importmap modüllerden önce okunur');
  /* adresi değişen service worker'dan sonra yenilenen sayfa Chromium'da takılıyor: numara artırılmaz */
  assert.match(html, /<script src="coi-sw\.js\?v=90"><\/script>/, 'coi-sw.js adresi sabit kalır; içeriği değiştirmek yeter');
});

test('surum.mjs: yeni numara her yere yazılır, ikinci çalıştırma bir şey değiştirmez', () => {
  const next = stamp(html, 999); assert.ok(!next.includes(`?v=${build}"`), 'eski numara kalmadı');
  assert.equal((next.match(/\?v=999/g) || []).length, [...html.matchAll(TAG_RX)].length + modules().length);
  assert.equal(stamp(next, build), html); assert.equal(stamp(html, build), html);
  assert.ok(importMap(7).startsWith('{"imports":{"./')); assert.throws(() => stamp('<html></html>', 1), /importmap/);
});
