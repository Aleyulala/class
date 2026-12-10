/* Sohbet içinde iç içe kayan kutu olmasın: kod kutusu, model listesi, M3U kanal listesi kendi içinde kaymaz; tekerlek ve
   parmak (telefonda ham dokunma olaylarıyla sürükleme) bu kutuların üstündeyken de sohbet kayar. Uzun içerik kısaltılmış
   gelir; "Tümünü göster" / "N daha göster" ile açılır, "Daralt" ile kapanır. Ağa çıkılmaz.
   Çalıştırma:  node --test tests/e2e/chatscroll.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/chatscroll.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';

/* #msgs içindeki, dikeyde kaydırılabilen her öğe (1 piksel bile) */
const scrollers = (page) => page.evaluate(() => [...document.querySelectorAll('#msgs *')].filter((e) => { const y = getComputedStyle(e).overflowY; return (y === 'auto' || y === 'scroll') && e.scrollHeight > e.clientHeight; }).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`));

test('Sohbette iç içe kayan kutu yok; tekerlek / parmak sohbeti kaydırır', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('Kaydırma'));
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  await page.evaluate(() => {
    const A = window.defterApp;
    A.say('Giriş. '.repeat(300), 'Test');
    A.say('İşte kod:\n\n```js\n' + Array.from({ length: 90 }, (_, i) => `const satir${i} = ${i}; // açıklama ${'x'.repeat((i % 7) * 14)}`).join('\n') + '\n```', 'Test');
    A.say('Ara metin. '.repeat(300), 'Test');
    const channels = Array.from({ length: 80 }, (_, i) => ({ id: `ch_${i + 1}`, idx: i + 1, name: `Kanal ${i + 1}`, group: 'Grup', url: `http://example.org/${i}.m3u8`, status: i % 3 ? 'ok' : 'bad', httpStatus: 200, latencyMs: 100 + i, error: '' }));
    A.say('M3U', 'M3U', { kind: 'm3u', m3u: { title: 'Liste', channels, duplicates: 0, checked: 80, running: false, timeout: 5, filterStatus: 'all', filterGroup: '', query: '', sortBy: 'idx', limit: 100 } });
    A.say('Son metin. '.repeat(300), 'Test');
  });
  await page.evaluate(() => window.defterModels.open('all'));
  await page.waitForSelector('#msgs .ccPick .msCard');
  await page.waitForFunction(() => !/yükleniyor/.test(document.querySelector('#msgs .ccPick .msList')?.innerText || ''));

  await t.test('sohbetin içinde dikeyde kayan hiçbir kutu yok', async () => {
    assert.deepEqual(await scrollers(page), []);
    assert.ok(await page.evaluate(() => { const m = document.getElementById('msgs'); return m.scrollHeight > m.clientHeight * 2; }), 'sohbetin kendisi kayıyor');
  });

  /* Kutunun ortasında tekerlek (PC) ya da gerçek dokunmatik kaydırma (telefon): sohbet yukarı kaymalı */
  const cdp = phone ? await ctx.newCDPSession(page) : null;
  async function swipeUpOver(sel) {
    await page.evaluate((s) => { const n = [...document.querySelectorAll(s)].at(-1); n.scrollIntoView({ block: 'center' }); }, sel);
    await page.waitForTimeout(250);
    const box = await page.evaluate((s) => { const r = [...document.querySelectorAll(s)].at(-1).getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 160), y: r.top + r.height / 2, top: r.top, bottom: r.bottom }; }, sel);
    const y = Math.max(box.top + 20, Math.min(box.y, (await page.evaluate(() => innerHeight)) - 260));
    const before = await page.evaluate(() => document.getElementById('msgs').scrollTop);
    if (phone) {
      /* Parmak: kutunun üstüne dokun, 200px aşağı sürükle (içerik yukarı gelir), bırak. synthesizeScrollGesture başsız
         Chromium'da hiçbir şeyi kaydırmadığı için ham dokunma olayları kullanılır. */
      const x = Math.round(box.x), y0 = Math.round(Math.max(box.top + 10, y - 100));
      assert.ok(await page.evaluate(([s, px, py]) => [...document.querySelectorAll(s)].at(-1).contains(document.elementFromPoint(px, py)), [sel, x, y0]), `${sel} dokunulan noktada değil`);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
      for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (200 * i) / 12 }] }); await page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      assert.ok(await page.evaluate(([s, px, py]) => [...document.querySelectorAll(s)].at(-1).contains(document.elementFromPoint(px, py)), [sel, box.x, y]), `${sel} fare noktasında değil`);
      await page.mouse.move(box.x, y); await page.mouse.wheel(0, -400);
    }
    await page.waitForTimeout(phone ? 700 : 500);
    const after = await page.evaluate(() => document.getElementById('msgs').scrollTop);
    return before - after;
  }
  for (const [name, sel] of [['kod kutusu', '#msgs .codeBlock pre'], ['M3U kanal listesi', '#msgs .m3uList'], ['model listesi', '#msgs .ccPick .msList']]) {
    await t.test(`${name} üstünde ${phone ? 'parmakla' : 'tekerlekle'} yukarı kaydırınca sohbet kayar`, async () => {
      const moved = await swipeUpOver(sel);
      assert.ok(moved > 40, `sohbet ${moved}px kaydı (en az 40 bekleniyor)`);
    });
  }

  await t.test('uzun kod kısaltılmış gelir; “Tümünü göster” açar, sohbet yeniden çizilince açık kalır, “Daralt” kapatır', async () => {
    const st = () => page.evaluate(() => { const b = document.querySelector('#msgs .codeBlock.long'); const pre = b.querySelector('pre'); return { open: b.classList.contains('open'), h: pre.clientHeight, full: pre.scrollHeight, btn: b.querySelector('.codeMore').textContent }; });
    let s = await st();
    assert.equal(s.open, false); assert.equal(s.btn, 'Tümünü göster (90 satır)'); assert.ok(s.h < 420 && s.full > 1500, JSON.stringify(s));
    if (SHOTS) { await page.evaluate(() => document.querySelector('#msgs .codeBlock.long').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/kod-kisaltilmis-${phone ? 'telefon' : 'pc'}.png` }); }
    await page.click('#msgs .codeBlock.long .codeMore');
    s = await st(); assert.equal(s.open, true); assert.equal(s.btn, 'Daralt'); assert.equal(s.h, s.full, 'açıkken tamamı görünür');
    await page.evaluate(() => window.defterApp.say('yeni mesaj', 'Test'));
    await page.waitForTimeout(200);
    s = await st(); assert.equal(s.open, true, 'yeni mesaj gelince açık kalır');
    await page.click('#msgs .codeBlock.long .codeMore');
    s = await st(); assert.equal(s.open, false);
    assert.deepEqual(await scrollers(page), []);
  });

  await t.test('model listesi: ilk 8 model, “daha göster” 12 ekler, “Daralt” geri alır', async () => {
    const n = () => page.locator('#msgs .ccPick .msCard').count();
    assert.equal(await n(), 8);
    if (SHOTS) { await page.evaluate(() => document.querySelector('#msgs .ccPick .msMore').scrollIntoView({ block: 'end' })); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/model-daha-${phone ? 'telefon' : 'pc'}.png` }); }
    const total = await page.evaluate(() => +document.querySelector('#msgs .ccPick .msMore').textContent.match(/\((\d+) kaldı\)/)[1] + 8);
    await page.click('#msgs .ccPick .msMore');
    assert.equal(await n(), Math.min(20, total));
    while (await page.locator('#msgs .ccPick .msMore', { hasText: 'daha göster' }).count()) await page.click('#msgs .ccPick .msMore');
    assert.equal(await n(), total);
    await page.click('#msgs .ccPick .msMore', { hasText: 'Daralt' });
    assert.equal(await n(), 8);
    assert.deepEqual(await scrollers(page), []);
  });

  await t.test('M3U: ilk 15 kanal, “daha göster” 30 ekler', async () => {
    const n = () => page.locator('#msgs .m3uList .m3uRow').count();
    assert.equal(await n(), 15);
    if (SHOTS) { await page.evaluate(() => document.querySelector('#msgs .m3uMore').scrollIntoView({ block: 'end' })); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/m3u-daha-${phone ? 'telefon' : 'pc'}.png` }); }
    await page.click('#msgs .m3uMore');
    assert.equal(await n(), 45);
    assert.deepEqual(await scrollers(page), []);
    assert.deepEqual(errs, []);
  });
});
