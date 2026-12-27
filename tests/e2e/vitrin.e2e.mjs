/* Ana sayfa slaytı ortak görüntüleyicide (docs/panel/izle-1.js) açılır. Görüntüleyicinin kendisi panel.e2e.mjs'te ve viewer.e2e.mjs'te de sınanır; burada Class ile arasındaki bağ denenir.
   Unsplash'e çıkılmaz: slayt görselleri sayfa içinde üretilen SVG resimlerle taklit edilir (CORS izinli, indirilebilir).
   Bir slayt (Sistem) ve yedek görsel bilerek bozulur: "Resim açılamadı" + "Yeni sekmede aç" çıkmalı.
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
const IZ = '.iz:not([hidden])', SIMDI = `${IZ} .iz-simdi`;
const bitti = (page) => page.waitForFunction(() => document.querySelector('.iz').hidden && !window.classVitrin.state().open, null, { timeout: 4000 });
const say = (page) => page.evaluate(() => [document.querySelector('.iz-sy').textContent, document.querySelector('.iz-ad').textContent]);
const slayt = (page) => page.evaluate(() => document.querySelector('.okN').textContent.trim());

test('ana sayfa slaytı: ortak görüntüleyicide açılır, gezilir, kapanır', { skip: !pw && 'Playwright yok', timeout: 120000 }, async () => {
  const srv = await serve(); const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await pw.chromium.launch();
  try {
    const ctx = await appContext(browser, { phone }); await setup(ctx);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto(base); await page.waitForSelector('#sldW .sldZoom', { state: 'visible' });
    const vw = page.viewportSize();

    /* açılış */
    await page.click('#sldW .sldZoom'); await page.waitForSelector(`${SIMDI} img`, { state: 'visible' }); await page.waitForTimeout(500);
    let s = await st(page); assert.deepEqual([s.mode, s.count, s.index], ['fs', 10, 0], 'on fotoğrafın hepsi görüntüleyicide');
    assert.deepEqual(await say(page), ['1 / 10', 'Sinema']);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), 'hidden', 'arkadaki sayfa kaymaz');
    /* düğmeler ekranın içinde, parmakla basılacak boyda (48px) ve sitenin ortak köşesinde */
    const box = await page.$$eval(`${IZ} .iz-ust button`, (b) => b.filter((x) => x.getClientRects().length).map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(x).borderRadius, Math.round(r.right), Math.round(r.top)]; }));
    assert.ok(box.length >= 3); for (const [w, h, rad, right, topY] of box) { assert.deepEqual([w, h, rad], [48, 48, '12px']); assert.ok(right <= vw.width && topY >= 0, 'düğme ekranın içinde'); }
    /* altta bütün fotoğrafların şeridi */
    assert.equal(await page.locator(`${IZ} .iz-srd .iz-sd`).count(), 10);

    /* gezme: ok tuşu; arkadaki slayt aynı fotoğrafa gelir */
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500);
    assert.deepEqual(await say(page), ['2 / 10', 'NSONE']); assert.match(await slayt(page), /^2 \/ 10$/, 'arkadaki slayt da ikinci fotoğrafta');
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(500); assert.equal((await st(page)).index, 0);
    /* sitenin kısayolları ve kaydırma çalışmaz, odak görüntüleyicide kalır */
    const sc0 = await page.evaluate(() => [document.querySelector('#home')?.scrollTop || 0, document.scrollingElement.scrollTop, document.documentElement.getAttribute('data-theme')]);
    for (const k of ['d', 'h', 'ArrowDown', 'ArrowDown', 't']) await page.keyboard.press(k);
    assert.deepEqual(await page.evaluate(() => [document.querySelector('#home')?.scrollTop || 0, document.scrollingElement.scrollTop, document.documentElement.getAttribute('data-theme')]), sc0, 'tuşlar arkadaki sayfaya geçmez');
    for (let i = 0; i < 24; i++) { await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => !!document.activeElement?.closest('.iz')), 'Tab odağı görüntüleyicinin dışına çıkarmaz'); }

    /* indir: dosya gerçekten iner */
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.evaluate(() => [...document.querySelectorAll('.iz-ust button,.iz-ey button')].find((b) => b.getClientRects().length && (b.title === 'İndir' || b.textContent === 'İndir')).click())]);
    assert.match(dl.suggestedFilename(), /^Sinema\.\w+$/);

    /* bozuk fotoğraf: nedeni ve çıkış yolu yazar */
    await page.evaluate(() => window.plusIzle.git(3)); await page.waitForSelector(`${SIMDI} .iz-hta`, { timeout: 8000 });
    assert.match(await page.textContent(`${SIMDI} .iz-hta`), /Resim açılamadı.*Yeni sekmede aç/);

    /* oyun kolu: RB sonraki, sol yön tuşu önceki, B kapatır */
    const kol = async (i) => { await page.evaluate((i) => { window.__kol = i; }, i); await page.waitForTimeout(120); await page.evaluate(() => { window.__kol = -1; }); await page.waitForTimeout(450); };
    await page.evaluate(() => { window.__kol = -1; navigator.getGamepads = () => [{ connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: window.__kol === i, value: window.__kol === i ? 1 : 0 })) }]; });
    await kol(5); assert.equal((await st(page)).index, 4, 'RB: sonraki'); await kol(14); assert.equal((await st(page)).index, 3, 'sol yön tuşu: önceki');
    await kol(1); await bitti(page); await page.evaluate(() => { navigator.getGamepads = () => []; });

    /* Esc kapatır, odak slayt düğmesine döner; F açar; nav.js'in "geri"si yalnız görüntüleyiciyi kapatır */
    await page.click('#sldW .sldZoom'); await page.waitForSelector(IZ); await page.keyboard.press('Escape'); await bitti(page);
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'sldZoom');
    await page.focus('#sldW'); await page.keyboard.press('f'); await page.waitForSelector(IZ); assert.equal((await st(page)).open, true);
    assert.equal(await page.evaluate(() => window.defterNav.closeLayer()), true); await bitti(page);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow !== 'hidden'), true, 'sayfa yine kayar');
    assert.deepEqual(errs, []);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});
