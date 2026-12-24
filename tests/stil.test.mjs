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
test('telefon / yatay / bilgisayar ayrımı her yerde aynı koşulla yapılır (ekran.js, style.css, plusui.css)', () => {
  const land = read('ekran.js').match(/LAND_Q = '([^']+)'/)[1], sq = (x) => x.replace(/\s+/g, '');
  assert.ok(sq(read('plusui.css')).includes(`@media${sq(land)}{`), 'plusui.css yatay telefonu aynı koşulla tanır');
  for (const f of ['style.css', 'hizala.css']) {
    const qs = [...read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@media([^{]+)\{/g)].map((m) => sq(m[1]));
    /* 900 px sınırı yalnız başına kullanılmaz: yan çevrilmiş telefon 932 px olabilir, bilgisayar düzenine düşmesin */
    const bad = qs.filter((x) => (/\(max-width:900px\)/.test(x) && !/min-width/.test(x) && !x.includes(sq(land)) && !/max-height/.test(x) && !/,\(pointer:coarse\)$/.test(x)) || (/\(min-width:901px\)/.test(x) && !x.includes('not(' + sq(land))));
    assert.deepEqual(bad, [], f);
  }
  /* betikler sınırı kendileri yazmaz, ekran.js'e sorar */
  for (const f of ['app.js', 'shell.js', 'sheet.js', 'slide.js', 'hub.js', 'dock.js', 'setchat-ui.js']) assert.doesNotMatch(read(f), /matchMedia\([^)]*(?:900|901)px/, f);
});
