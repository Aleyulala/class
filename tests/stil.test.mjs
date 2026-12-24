/* Stil dosyası: sayfanın kökünde :has() olmaz. `body:has(#cols…) … *::before` yüzünden tarayıcı akan cevabın her sözcüğünde bütün sayfanın
   stilini yeniden hesaplıyordu (bilgisayarda sözcük başına 10 ms). Kökte durum gerekiyorsa gövdeye sınıf konur (app.js: inNb, inChat). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../docs/' + f, import.meta.url), 'utf8');
test('style.css: body / html / :root üzerinde :has() yok', () => {
  const css = read('style.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const bad = css.match(/(?:^|[\s,}{>+~])(?:html|body|:root|#cols|#panelChat|#msgs)(?:[.[#:][^\s,{>+~]*)?:has\([^{]*/gm) || [];
  assert.deepEqual(bad.map((x) => x.trim().slice(0, 120)), []);
});
test('gövde sınıfları: style.css kullanır, app.js koyar', () => {
  const css = read('style.css'), js = read('app.js');
  for (const c of ['inNb', 'inChat']) { assert.ok(css.includes('.' + c), c); assert.ok(js.includes(`classList.toggle('${c}'`), c); }
});
