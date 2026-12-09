/* Sohbet içi kartlar ve tepki balonu (v2.1.5):
   - 😊 Tepki ekle düğmesi alt sayfa / menü değil, düğmenin hemen yanında küçük bir emoji balonu açar (Discord gibi)
   - Model seçimi tam ekran pencere değil, sohbette bir kart; “modelleri aç” komutu ve modelsiz gönderim de kartı açar
   - Bilim düğmesi kip seçimini sohbette kart olarak gösterir; seçim sohbete not olarak düşer
   Çalıştırma:  node --test tests/e2e/chatcards.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/chatcards.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

test('Sohbet içi kartlar ve tepki balonu', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('Kartlar'));
  await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const send = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); };

  await t.test('😊 düğmesi düğmenin yanında emoji balonu açar (menü / alt sayfa değil)', async () => {
    await send('konular');
    await page.waitForSelector('#msgs > .msg.me .rxBtn');
    const trig = page.locator('#msgs > .msg.me .rxBtn').first();
    await trig.click();
    await page.waitForSelector('.rxBub');
    const r = await page.evaluate(() => {
      const b = document.querySelector('.rxBub').getBoundingClientRect(); const t = document.querySelector('.rxBtn[aria-expanded="true"]').getBoundingClientRect();
      return { b: { l: b.left, t: b.top, r: b.right, btm: b.bottom, w: b.width }, t: { l: t.left, t: t.top, r: t.right, btm: t.bottom }, vw: innerWidth, vh: innerHeight,
        n: document.querySelectorAll('.rxBub .rxOpt').length, menu: document.querySelectorAll('.menu,.menuScrim').length };
    });
    assert.equal(r.menu, 0, 'ayrı menü ya da alt sayfa açılmaz');
    assert.equal(r.n, 8, '8 emoji');
    assert.ok(r.b.l >= 0 && r.b.r <= r.vw && r.b.t >= 0 && r.b.btm <= r.vh, `balon ekranda (${JSON.stringify(r.b)})`);
    assert.ok(r.b.btm <= r.t.t || r.b.t >= r.t.btm, 'balon düğmenin üstünde ya da altında, üzerine binmez');
    assert.ok(Math.min(Math.abs(r.b.btm - r.t.t), Math.abs(r.b.t - r.t.btm)) <= 16, 'balon düğmeye yapışık');
    const cx = (r.t.l + r.t.r) / 2; assert.ok(cx >= r.b.l && cx <= r.b.r, 'balon düğmenin hizasında');
    assert.ok(r.b.w < r.vw * (phone ? 0.97 : 0.5), 'küçük balon, tam genişlik sayfa değil');
    if (!phone) { /* klavye: ← → emojiler arasında gezer */
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), '👍', 'odak ilk emojide');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), '❤️', '→ sonraki emoji');
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.rxBub').count(), 0, 'Esc kapatır');
    assert.ok(await page.evaluate(() => document.body.classList.contains('in-nb')), 'Esc not defterinden çıkarmaz (yalnız balonu kapatır)');
    await trig.click(); await page.waitForSelector('.rxBub');
    await page.mouse.click(5, Math.round(r.vh / 2));
    assert.equal(await page.locator('.rxBub').count(), 0, 'dışarı dokununca kapanır');
    await trig.click(); await page.locator('.rxBub .rxOpt', { hasText: '🔥' }).click();
    assert.equal(await page.locator('.rxBub').count(), 0, 'seçince kapanır');
    assert.equal((await page.locator('#msgs > .msg.me .rxPill .rxEmo').first().textContent()).trim(), '🔥');
  });

  await t.test('Model düğmesi model seçimini sohbette kart olarak açar', async () => {
    await page.click('#tuneBtn');
    await page.waitForSelector('#msgs .ccPick .msCard');
    const r = await page.evaluate(() => ({ dlg: [...document.querySelectorAll('dialog[open]')].map((d) => d.id), open: window.defterModels.isOpen(),
      title: document.querySelector('#msgs .ccPick .msTask b')?.textContent, search: !!document.querySelector('#msgs .ccPick .msQ'), chips: document.querySelectorAll('#msgs .ccPick .msChip').length }));
    assert.deepEqual(r.dlg, [], 'pencere açılmaz');
    assert.equal(r.open, true); assert.equal(r.title, 'Model seçimi'); assert.ok(r.search, 'arama kutusu kartta'); assert.ok(r.chips >= 5, 'kategoriler kartta');
    const w = await page.evaluate(() => { const c = document.querySelector('#msgs .ccPick').getBoundingClientRect(); const p = document.getElementById('panelChat').getBoundingClientRect(); return { c: [c.left, c.right], p: [p.left, p.right] }; });
    assert.ok(w.c[0] >= w.p[0] - 1 && w.c[1] <= w.p[1] + 1, 'kart sohbet panelinin içinde');
    await page.locator('#msgs .ccPick .msChip', { hasText: 'Tümü' }).click();
    assert.ok(await page.locator('#msgs .ccPick .msCard').count() > 4, 'Tümü daha çok model gösterir');
    await page.click('#tuneBtn');
    assert.equal(await page.locator('#msgs .ccPick').count(), 1, 'ikinci kez açınca yine tek kart');
    await page.locator('#msgs .ccPick > .ccBtns button', { hasText: 'Kapat' }).click();
    assert.equal(await page.locator('#msgs .ccPick').count(), 0, 'Kapat kartı kaldırır');
    assert.equal(await page.evaluate(() => window.defterModels.isOpen()), false);
  });

  await t.test('Modelsiz gönderim ve “modelleri aç” komutu da kartı açar', async () => {
    await send('merhaba');
    await page.waitForSelector('#msgs .ccPick .msCard');
    assert.match(await page.locator('#ctxInfo').textContent(), /model seçimi sohbette açıldı/);
    assert.equal(await page.locator('dialog[open]').count(), 0);
    await page.evaluate(() => window.defterModels.close());
    await page.fill('#q', ''); await send('modelleri aç');
    await page.waitForSelector('#msgs .ccPick .msCard');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    await page.evaluate(() => window.defterModels.close());
  });

  await t.test('Bilim düğmesi kip seçimini sohbette kart olarak gösterir', async () => {
    await page.click('#sciBtn');
    await page.waitForSelector('#msgs .ccSci .sciPick');
    assert.equal(await page.locator('.menu').count(), 0, 'ayrı menü açılmaz');
    assert.deepEqual(await page.locator('#msgs .ccSci .sciPick b').allTextContents(), ['Kapalı', 'Hızlı araştırma', 'Derin +']);
    assert.equal(await page.locator('#msgs .ccSci .sciPick.on b').textContent(), 'Kapalı');
    await page.locator('#msgs .ccSci .sciPick', { hasText: 'Derin +' }).click();
    assert.equal(await page.locator('#msgs .ccSci').count(), 0, 'seçince kart nota dönüşür');
    assert.equal(await page.getAttribute('#sciBtn', 'aria-pressed'), 'true');
    assert.equal((await page.locator('#sciBtn span').textContent()).trim(), 'Derin +');
    assert.match(await page.locator('#msgs > .msg').last().textContent(), /Bilimsel araştırma Derin \+ açık/);
    await page.click('#sciBtn'); await page.waitForSelector('#msgs .ccSci .sciPick.on');
    assert.equal(await page.locator('#msgs .ccSci .sciPick.on b').textContent(), 'Derin +', 'açık kip işaretli');
    await page.locator('#msgs .ccSci .sciPick', { hasText: 'Kapalı' }).click();
    assert.equal(await page.getAttribute('#sciBtn', 'aria-pressed'), 'false');
    assert.match(await page.locator('#msgs > .msg').last().textContent(), /Bilimsel araştırma kapalı/);
  });

  await t.test('sayfa hatası yok', () => { assert.deepEqual(errs, []); });
});
