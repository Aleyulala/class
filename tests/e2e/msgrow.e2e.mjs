/* Senin mesajının alt satırı (rozet · tarih · ⋮ · tepkiler) dar ekranda üst üste binmez; sohbetin solunda dikey düğme yok.
   Kullanıcının telefon ekran görüntüsündeki hata: eski tarihli "Komut" mesajı + 👍 tepkisi → "Komut" ile tarih çakışıyordu. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, pw, appContext, msgDo } from './helpers.mjs';

test('mesaj alt satırı taşmaz, çakışmaz', { skip: !pw && 'playwright yok', timeout: 90000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript(() => localStorage.setItem('defter-theme', 'dark'));
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<p>404</p>' }));
  await ctx.route(/unsplash|googleusercontent/, (r) => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.clock.install({ time: new Date('2026-12-05T03:53:00') });
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('Çizgi roman'));
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  await page.fill('#q', 'konular'); await page.press('#q', 'Enter');
  await page.waitForSelector('#msgs .slideMsg');
  await page.clock.setSystemTime(new Date('2026-12-09T16:51:00'));
  await page.evaluate(() => window.defterApp.thread.close?.());
  { const m = page.locator('#msgs > .msg.me').first(); if (phone) await msgDo(page, m, 'Tepki ekle'); else { await m.hover(); await m.locator('button[title="Tepki Ekle"]').click(); } }
  await page.locator('.rxOpt:visible').first().click();
  await page.waitForSelector('#msgs > .msg.me .rxPill');
  const r = await page.evaluate(() => {
    const m = document.querySelector('#msgs > .msg.me'); const box = (s) => m.querySelector(s).getBoundingClientRect();
    const b = box('.mBadge'), ti = box('.mTi'), mo = box('.mMore'), p = document.getElementById('panelChat').getBoundingClientRect();
    const kids = [...m.querySelectorAll('.mHd, .acts')].map((x) => x.getBoundingClientRect());
    return { date: m.querySelector('.mTi').textContent, badgeTime: b.right <= ti.left + 0.5, timeMore: ti.right <= mo.left + 0.5 || ti.top >= mo.bottom - 0.5 || ti.bottom <= mo.top + 0.5,
      inside: kids.every((k) => k.left >= p.left - 0.5 && k.right <= p.right + 0.5), pkr: !!document.getElementById('chPkr') };
  });
  assert.match(r.date, /5 Ara 2026/, 'eski tarih uzun biçimde');
  assert.ok(r.badgeTime, '“Komut” rozeti tarihin üstüne binmez');
  assert.ok(r.timeMore, 'tarih ⋮ düğmesinin üstüne binmez');
  assert.ok(r.inside, 'satır panelin dışına taşmaz');
  assert.equal(r.pkr, false, 'sohbetin solunda dikey düğme yok');
  assert.deepEqual(errs, [], 'sayfa hatası yok');
});
