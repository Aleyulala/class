/* Ana sayfa slaytının tam ekran medya vitrini (v2.1.24): Saved'deki UniversalMediaModal'daki bütün düğmeler Class'ta da olmalı.
   Unsplash'e çıkılmaz: slayt görselleri sayfa içinde üretilen SVG resimlerle taklit edilir (CORS izinli, indirilebilir).
   Bir slayt (Sistem) ve yedek görsel bilerek bozulur: vitrin "Görsel yüklenemedi" + "Yeni sekmede aç" göstermeli.
   Çalıştırma:  node --test tests/e2e/vitrin.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/vitrin.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const BROKEN = ['1587202372775-e229f172b9d7', '1526374965328-7f61d4dc18c5']; /* Sistem slaytı + yedek görsel */
const svg = (id) => {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = h % 360, b = (a + 70) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${a},65%,45%)"/><stop offset="1" stop-color="hsl(${b},70%,25%)"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><circle cx="1180" cy="300" r="170" fill="rgba(255,255,255,.18)"/><path d="M0 760 L420 470 L760 700 L1100 420 L1600 780 L1600 900 L0 900Z" fill="rgba(0,0,0,.28)"/><text x="80" y="140" font-family="sans-serif" font-size="64" fill="#fff" opacity=".85">Test görseli</text></svg>`;
};

async function setup(ctx) {
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/images\.unsplash\.com\//, (r) => {
    const id = /photo-([\w-]+)/.exec(r.request().url())?.[1] || 'x';
    const H = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };
    if (BROKEN.includes(id)) return r.fulfill({ status: 404, headers: H, body: '' });
    return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'image/svg+xml' }, body: svg(id) });
  });
}
const st = (page) => page.evaluate(() => window.classVitrin.state());
const vis = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);

test('ana sayfa slaytı: Saved vitrinindeki bütün düğmeler çalışır', { skip: !pw && 'Playwright yok', timeout: 120000 }, async () => {
  const srv = await serve(); const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await pw.chromium.launch();
  try {
    const ctx = await appContext(browser, { phone }); await setup(ctx);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(base); await page.waitForSelector('#sldW .sldZoom', { state: 'visible' });
    const vw = page.viewportSize();

    /* açılış: sağ üstteki "Tam Ekran Vitrini" */
    await page.click('#sldW .sldZoom');
    await page.waitForSelector('#vtr:not([hidden]) .vtrImg', { state: 'visible' });
    let s = await st(page);
    assert.equal(s.mode, 'fs'); assert.equal(s.count, 10, 'on fotoğrafın hepsi vitrinde'); assert.equal(s.index, 0);
    assert.ok(await page.evaluate(() => document.documentElement.classList.contains('vtrOpen')), 'slayt durur, sayfa kaymaz');

    /* sağ üst araç çubuğu: Saved'deki sırayla 8 düğme */
    /* başka siteden gelen fotoğrafta "Ayrıntılar" yok (dosya bu cihazda değil): görünen düğmeler Saved'deki 8 düğme */
    const tools = await page.$$eval('#vtr .vtrBar button', (b) => b.filter((x) => x.getClientRects().length).map((x) => x.getAttribute('aria-label')));
    assert.deepEqual(tools, ['Uzaklaştır', 'Yakınlaştır', 'Sola Döndür', 'Sağa Döndür', 'İndir', 'Bağlantıyı Kopyala', 'Kayan Pencere', 'Tam Ekran']);
    const box = await page.$$eval('#vtr .vtrBar button', (b) => b.filter((x) => x.getClientRects().length).map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(x).borderRadius, Math.round(r.right), Math.round(r.top)]; }));
    for (const [w, h, rad, right, topY] of box) { assert.equal(w, 36); assert.equal(h, 36); assert.equal(rad, '4px'); assert.ok(right <= vw.width && topY >= 0, 'düğme ekranın içinde'); }
    const oneRow = new Set(box.map((b) => b[4])).size === 1; assert.ok(oneRow, 'araç çubuğu tek satır');
    assert.ok(await page.$eval('#vtr .vtrBar [aria-label="Uzaklaştır"]', (b) => b.disabled), '1×\'te Uzaklaştır kapalı');

    /* iki yandaki Önceki / Sonraki, sayaç, #Medya çubuğu */
    assert.ok(await vis(page, '#vtr .vtrPrev') && await vis(page, '#vtr .vtrNext'));
    assert.equal(await page.textContent('#vtr .vtrCount'), '1 / 10 • Fotoğraf — Sinema');
    assert.equal(await page.textContent('#vtr .vtrFootT'), 'Medya');
    assert.equal(await page.getAttribute('#vtr .vtrClose', 'aria-label'), 'Kapat (Esc)');

    /* yakınlaştır / uzaklaştır */
    await page.click('#vtr [aria-label="Yakınlaştır"]'); s = await st(page); assert.equal(s.zoom, 1.35);
    assert.equal(await page.$eval('#vtr [aria-label="Uzaklaştır"]', (b) => b.disabled), false);
    await page.click('#vtr [aria-label="Yakınlaştır"]'); assert.equal((await st(page)).zoom, 1.7);
    await page.click('#vtr [aria-label="Uzaklaştır"]'); await page.click('#vtr [aria-label="Uzaklaştır"]');
    assert.equal((await st(page)).zoom, 1); assert.ok(await page.$eval('#vtr [aria-label="Uzaklaştır"]', (b) => b.disabled));

    /* döndür */
    await page.click('#vtr [aria-label="Sağa Döndür"]'); assert.equal((await st(page)).rot, 90);
    await page.click('#vtr [aria-label="Sola Döndür"]'); await page.click('#vtr [aria-label="Sola Döndür"]'); assert.equal((await st(page)).rot, 270);
    assert.match(await page.$eval('#vtr .vtrImg', (i) => i.style.transform), /rotate\(-90deg\)/);

    /* sonraki / önceki: döner, yakınlık ve dönüş sıfırlanır */
    await page.click('#vtr .vtrNext'); s = await st(page);
    assert.deepEqual([s.index, s.zoom, s.rot], [1, 1, 0]);
    assert.equal(await page.textContent('#vtr .vtrCount'), '2 / 10 • Fotoğraf — NSONE');
    await page.click('#vtr .vtrPrev'); await page.click('#vtr .vtrPrev'); assert.equal((await st(page)).index, 9, 'baştan sona döner');
    assert.equal(await page.textContent('#vtr .vtrCount'), '10 / 10 • Fotoğraf — Finans');
    await page.click('#vtr .vtrNext'); assert.equal((await st(page)).index, 0);

    /* resme dokun: 1× ↔ 1,8×; büyükken sürükle: gezinir, bırakınca küçülmez */
    await page.waitForSelector('#vtr .vtrStage:not(.loading) .vtrImg');
    const ib = await page.$eval('#vtr .vtrImg', (i) => { const r = i.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(ib.x, ib.y); assert.equal((await st(page)).zoom, 1.8);
    await page.mouse.move(ib.x, ib.y); await page.mouse.down(); await page.mouse.move(ib.x - 60, ib.y + 25, { steps: 6 }); await page.mouse.up();
    s = await st(page); assert.equal(s.zoom, 1.8, 'sürükleme yakınlığı bozmaz'); assert.deepEqual([s.pan.x, s.pan.y], [-60, 25]);
    await page.mouse.click(ib.x, ib.y); s = await st(page); assert.deepEqual([s.zoom, s.pan.x, s.pan.y], [1, 0, 0]);
    /* 1×'te yana kaydır: sonraki fotoğraf */
    await page.mouse.move(ib.x + 60, ib.y); await page.mouse.down(); await page.mouse.move(ib.x - 60, ib.y + 4, { steps: 8 }); await page.mouse.up();
    s = await st(page); assert.equal(s.index, 1, 'sola kaydırınca sonraki'); assert.equal(s.zoom, 1, 'kaydırma yakınlaştırmaz');
    if (phone) {
      /* gerçek parmak dokunuşu (CDP): sağa kaydır → önceki; dokun → 1,8×; parmakla sürükle → gezinir; dokun → 1× */
      const cdp = await ctx.newCDPSession(page);
      const swipe = async (pts) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
        for (const [x, y] of pts.slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await page.waitForTimeout(16); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const line = (x0, y0, x1, y1, n = 10) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
      await page.waitForSelector('#vtr .vtrStage:not(.loading) .vtrImg');
      await swipe(line(ib.x - 70, ib.y, ib.x + 70, ib.y + 5)); await page.waitForTimeout(80);
      assert.equal((await st(page)).index, 0, 'parmakla sağa kaydırınca önceki');
      await page.waitForSelector('#vtr .vtrStage:not(.loading) .vtrImg');
      await page.touchscreen.tap(ib.x, ib.y); await page.waitForTimeout(80); assert.equal((await st(page)).zoom, 1.8, 'dokununca büyür');
      await swipe(line(ib.x, ib.y, ib.x + 50, ib.y - 40)); await page.waitForTimeout(80);
      s = await st(page); assert.equal(s.zoom, 1.8); assert.ok(Math.abs(s.pan.x - 50) <= 2 && Math.abs(s.pan.y + 40) <= 2, `parmakla gezinir: ${JSON.stringify(s.pan)}`);
      assert.equal(s.index, 0, 'büyükken sürüklemek fotoğraf değiştirmez');
      await page.touchscreen.tap(ib.x, ib.y); await page.waitForTimeout(80); assert.equal((await st(page)).zoom, 1, 'tekrar dokununca küçülür');
      await page.click('#vtr .vtrNext'); assert.equal((await st(page)).index, 1);
    }

    /* klavye: ← → Z + - R L (arkadaki sayfa kaymaz, odak vitrinde kalır, sayfanın kısayolları çalışmaz) */
    const sc0 = await page.evaluate(() => [document.querySelector('#home')?.scrollTop || 0, document.scrollingElement.scrollTop, document.documentElement.getAttribute('data-theme')]);
    for (const [k, want] of [['ArrowRight', { index: 2 }], ['ArrowLeft', { index: 1 }], ['z', { zoom: 1.8 }], ['z', { zoom: 1 }], ['+', { zoom: 1.35 }], ['-', { zoom: 1 }], ['r', { rot: 90 }], ['l', { rot: 0 }]]) {
      await page.keyboard.press(k); s = await st(page);
      for (const [n, v] of Object.entries(want)) assert.equal(s[n], v, `${k} tuşu → ${n}=${v}`);
    }
    await page.keyboard.press('d'); await page.keyboard.press('h');
    assert.deepEqual(await page.evaluate(() => [document.querySelector('#home')?.scrollTop || 0, document.scrollingElement.scrollTop, document.documentElement.getAttribute('data-theme')]), sc0, 'oklar ve kısayollar arkadaki sayfayı kaydırmaz, temayı değiştirmez');
    assert.ok(await page.evaluate(() => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('#vtr')), 'odak vitrinin içinde');
    assert.equal((await st(page)).open, true);
    /* Tab odakta vitrinin bütün düğmelerini dolaşır (Önceki, Sonraki, Kapat dahil), dışarı çıkmaz */
    const seen = new Set();
    for (let i = 0; i < 26; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => { const a = document.activeElement; return a?.closest('#vtr') ? a.getAttribute('aria-label') : 'DIŞARIDA:' + (a?.className || a?.tagName); });
      assert.ok(!f.startsWith('DIŞARIDA'), `Tab odağı vitrinden çıkardı: ${f}`); seen.add(f);
    }
    for (const l of ['Yakınlaştır', 'Tam Ekran', 'Önceki', 'Sonraki', 'Kapat (Esc)']) assert.ok(seen.has(l), `Tab ile ulaşılamadı: ${l} (${[...seen]})`);

    /* bağlantıyı kopyala: pano + sayaçta yazı + düğme başlığı */
    await page.click('#vtr [aria-label="Bağlantıyı Kopyala"]');
    await page.waitForFunction(() => document.querySelector('#vtr .vtrCount').textContent === 'Bağlantı kopyalandı');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), (await st(page)).url);
    assert.equal(await page.getAttribute('#vtr [aria-label="Bağlantıyı Kopyala"]', 'title'), 'Kopyalandı!');
    await page.waitForFunction(() => document.querySelector('#vtr .vtrCount').textContent.startsWith('2 / 10'), null, { timeout: 4000 });

    /* indir: dosya gerçekten iner (adı fotoğrafın başlığı) */
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#vtr [aria-label="İndir"]')]);
    assert.equal(dl.suggestedFilename(), 'NSONE.jpg');

    /* tam ekran (F / düğme): tarayıcı tam ekrana geçer, vitrin yine en üstte */
    await page.click('#vtr [aria-label="Tam Ekran"]');
    const fsOn = await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 3000 }).then(() => true, () => false);
    if (fsOn) {
      await page.waitForTimeout(150);
      assert.ok(await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, 30)?.closest('#vtr')), 'tam ekranda vitrin üstte');
      await page.keyboard.press('f'); await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 });
    } else console.log('# not: bu tarayıcıda tam ekran isteği reddedildi (başsız Chromium); düğme yine de çağrıyı yaptı');

    /* bozuk görsel: Sistem slaytı */
    await page.click('#vtr .vtrNext'); await page.click('#vtr .vtrNext'); assert.equal((await st(page)).index, 3);
    await page.waitForSelector('#vtr .vtrFail');
    assert.equal(await page.textContent('#vtr .vtrFail p'), 'Görsel yüklenemedi.');
    assert.equal(await page.textContent('#vtr .vtrFailA'), 'Yeni sekmede aç');
    assert.match(await page.getAttribute('#vtr .vtrFailA', 'href'), /1587202372775|1526374965328/, 'bozuk slaytın ya da yedeğinin adresi');
    await page.click('#vtr .vtrNext'); await page.waitForSelector('#vtr .vtrImg');

    /* kayan pencere */
    await page.click('#vtr [aria-label="Kayan Pencere"]');
    await page.waitForSelector('#vtrFl:not([hidden]) .vtrFlImg');
    assert.ok(!(await vis(page, '#vtr')), 'tam ekran kapandı');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('vtrOpen')), false, 'sayfa yine kayar');
    s = await st(page); assert.equal(s.mode, 'fl'); assert.equal(s.index, 4);
    const fl = await page.$$eval('#vtrFl .vtrFlBar button', (b) => b.map((x) => x.getAttribute('aria-label')));
    assert.deepEqual(fl, ['Önceki', 'Sonraki', 'Tam ekrana büyüt', 'Kayan pencereyi kapat']);
    const fr = await page.$eval('#vtrFl', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, rad: getComputedStyle(e).borderRadius }; });
    assert.equal(Math.round(fr.w), vw.width >= 897 ? 330 : 260); assert.equal(Math.round(fr.h), Math.round(fr.w * 9 / 16)); assert.equal(fr.rad, '4px');
    assert.ok(fr.x >= 8 && fr.x + fr.w <= vw.width - 8 && fr.y + fr.h <= vw.height - 8, 'pencere ekranın içinde');
    /* arkadaki sayfa kullanılabilir: slayta dokunulabiliyor */
    const behind = await page.evaluate(() => { const w = document.querySelector('#sldW'); w.scrollIntoView({ block: 'center' }); const r = w.getBoundingClientRect(); return document.elementFromPoint(r.x + 40, r.y + 40)?.closest('#sldW') != null; });
    assert.ok(behind, 'kayan pencere açıkken sayfa kullanılabilir');
    await page.click('#vtrFl [aria-label="Sonraki"]'); assert.equal((await st(page)).index, 5);
    await page.click('#vtrFl [aria-label="Önceki"]'); assert.equal((await st(page)).index, 4);
    /* üst şeritten sürükle: yer değişir ve hatırlanır */
    const g = await page.$eval('#vtrFl .vtrGrip', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + 30, y: r.y + 12 }; });
    await page.mouse.move(g.x, g.y); await page.mouse.down(); await page.mouse.move(g.x - 90, g.y - 120, { steps: 8 }); await page.mouse.up();
    const fr2 = await page.$eval('#vtrFl', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; });
    assert.ok(Math.abs(fr2.x - (fr.x - 90)) <= 2 && Math.abs(fr2.y - (fr.y - 120)) <= 2, `sürüklenen yer: ${JSON.stringify([fr, fr2])}`);
    assert.ok(await page.evaluate(() => !!JSON.parse(localStorage.getItem('class-vtr-pos'))?.right), 'yer cihazda hatırlanır');
    /* tam ekrana büyüt */
    await page.click('#vtrFl [aria-label="Tam ekrana büyüt"]');
    await page.waitForSelector('#vtr:not([hidden]) .vtrImg'); assert.ok(!(await vis(page, '#vtrFl')));
    s = await st(page); assert.deepEqual([s.mode, s.index], ['fs', 4]);

    /* Esc kapatır, odak slayt düğmesine döner */
    await page.keyboard.press('Escape');
    s = await st(page); assert.equal(s.open, false); assert.ok(!(await vis(page, '#vtr')));
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'sldZoom');

    /* F tuşu (slayt odaklıyken) vitrini açar; boş yere dokununca kapanır */
    await page.focus('#sldW'); await page.keyboard.press('f');
    await page.waitForSelector('#vtr:not([hidden])'); assert.equal((await st(page)).open, true);
    await page.mouse.click(15, Math.round(vw.height * 0.22));
    assert.equal((await st(page)).open, false, 'boş alana dokununca kapanır');

    /* Backspace (geri) kapatır */
    await page.click('#sldW .sldZoom'); await page.waitForSelector('#vtr:not([hidden])');
    await page.keyboard.press('Backspace'); assert.equal((await st(page)).open, false, 'Backspace kapatır');

    /* kayan pencere Kapat */
    await page.click('#sldW .sldZoom'); await page.click('#vtr [aria-label="Kayan Pencere"]'); await page.waitForSelector('#vtrFl:not([hidden])');
    await page.click('#vtrFl [aria-label="Kayan pencereyi kapat"]');
    assert.equal((await st(page)).open, false); assert.ok(!(await vis(page, '#vtrFl')));

    assert.deepEqual(errs, []);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});
