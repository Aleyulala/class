/* Sürüm numarasını her yere aynı anda yazar.

   Neden: GitHub Pages dosyaları tarayıcıda 10 dakika "taze" sayılır. Yeni app.js, tarayıcının sakladığı eski bir modülle
   açılırsa ("does not provide an export named …") uygulama hiç başlamaz. Bu yüzden docs/index.html'deki bütün etiketler
   ve modül listesi (importmap: './jarvis.js' → './jarvis.js?v=241') aynı yapı numarasını taşır; yeni sürümde her dosyanın
   adresi değişir, eskisiyle yenisi karışmaz. tests/surum.test.mjs listenin eksiksiz olduğunu denetler.

   node scripts/build/surum.mjs 2.1.32 242   → version.json, docs/setchat.js, docs/coi-sw.js ve docs/index.html
   node scripts/build/surum.mjs              → yalnız docs/index.html (yeni modül eklenince) */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), DOCS = path.join(ROOT, 'docs');
const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');
const IMPORT_RX = /(?:\bfrom|\bimport)\s*\(?\s*['"`](\.{1,2}\/[^'"`?]+\.js)['"`]/g;

/** docs/ ve docs/agents/ içinde birbirini çağıran modüller (kitaplıklar hariç): ['agent.js', 'agents/util.js', …] */
export function modules() {
  const out = new Set();
  for (const dir of ['', 'agents']) for (const f of readdirSync(path.join(DOCS, dir)).filter((x) => x.endsWith('.js'))) {
    for (const [, spec] of readFileSync(path.join(DOCS, dir, f), 'utf8').matchAll(IMPORT_RX)) {
      const p = path.posix.normalize(path.posix.join(dir, spec));
      if (!p.startsWith('vendor/') && !p.startsWith('..') && existsSync(path.join(DOCS, p))) out.add(p);
    }
  }
  return [...out].sort();
}
/** importmap satırı: tarayıcı './x.js' yazan her içe aktarmayı sürüm numaralı adrese çevirir. */
export const importMap = (build) => JSON.stringify({ imports: Object.fromEntries(modules().map((m) => [`./${m}`, `./${m}?v=${build}`])) });
export const MAP_RX = /<script type="importmap">[^<]*<\/script>/;
/** index.html'deki yerel js/css etiketleri. coi-sw.js HARİÇ, numarası sabit kalır: service worker'ın içeriğini tarayıcı her
    açılışta kendisi denetler; adresi değişirse Chromium'da hemen ardından yenilenen sayfa takılı kalıyor (ölçüldü). */
export const TAG_RX = /((?:src|href)=")((?!https?:|data:|coi-sw\.js)[^"?]+\.(?:js|css))(?:\?v=(\d+))?(")/g;
export function stamp(html, build) {
  if (!MAP_RX.test(html)) throw new Error('docs/index.html içinde importmap satırı yok');
  return html.replace(MAP_RX, () => `<script type="importmap">${importMap(build)}</script>`).replace(TAG_RX, (_, a, f, v, z) => `${a}${f}?v=${build}${z}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [ver, no] = process.argv.slice(2), v = JSON.parse(read('version.json'));
  const put = (f, t) => { if (t !== read(f)) { writeFileSync(path.join(ROOT, f), t); console.log('yazıldı:', f); } };
  if (ver) {
    if (!/^\d+\.\d+\.\d+$/.test(ver) || !/^\d+$/.test(no || '')) { console.error('Kullanım: node scripts/build/surum.mjs 2.1.32 242'); process.exit(1); }
    if (Number(no) <= Number(v.buildNumber)) { console.error(`Yapı numarası ${v.buildNumber} sayısından büyük olmalı.`); process.exit(1); }
    put('version.json', read('version.json').replace(`"version": "${v.version}"`, `"version": "${ver}"`).replace(/("buildNumber":\s*"?)\d+/, `$1${no}`));
    put('docs/setchat.js', read('docs/setchat.js').replace(/(export const CLASS_VER = ')[\d.]+(')/, `$1${ver}$2`));
    put('docs/coi-sw.js', read('docs/coi-sw.js').replace(/defter-shell-v(\d+)/, (_, n) => `defter-shell-v${Number(n) + 1}`));
  }
  put('docs/index.html', stamp(read('docs/index.html'), JSON.parse(read('version.json')).buildNumber));
}
