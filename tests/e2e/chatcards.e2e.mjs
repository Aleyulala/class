/* Sohbet içi kartlar ve tepki balonu (v2.1.5):
   - 😊 Tepki ekle düğmesi alt sayfa / menü değil, düğmenin hemen yanında küçük bir emoji balonu açar (Discord gibi)
   - Model seçimi tam ekran pencere değil, sohbette bir kart; “modelleri aç” komutu ve modelsiz gönderim de kartı açar
   - Bilim düğmesi kip seçimini sohbette kart olarak gösterir; seçim sohbete not olarak düşer
   - (v2.1.6) Alt çubukta yalnız +, mikrofon ve Gönder; Dosya / Kamera / Ekran / Model / Bilim + balonunda (Discord gibi)
   - (v2.1.30) Kutuya ataş (dosya ekle) düğmesi eklendi; (v2.1.33) telefonda kutu boşken mikrofon, yazınca onun yerinde Gönder durur
   Çalıştırma:  node --test tests/e2e/chatcards.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/chatcards.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext, msgDo } from './helpers.mjs';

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
  /* + balonundan bir seçenek seç */
  const plus = async (id) => { await page.click('#plusBtn'); await page.waitForSelector('#plusPop:not([hidden])'); await page.click(id); };

  await t.test('kutuda yalnız +, ataş (dosya ekle), mikrofon, Gönder; gerisi + balonunda', async () => {
    const vis = () => page.evaluate(() => [...document.querySelectorAll('#composer .cmpFoot > *')].filter((n) => n.getBoundingClientRect().width > 0).map((n) => n.id || n.className));
    assert.deepEqual(await vis(), ['plusWrap pu-add', 'clipBtn', 'micBtn', ...(phone ? [] : ['send'])], 'kutu boşken');
    await page.fill('#q', 'merhaba'); assert.deepEqual(await vis(), ['plusWrap pu-add', 'clipBtn', ...(phone ? [] : ['micBtn']), 'send'], 'yazı varken'); await page.fill('#q', '');
    assert.equal(await page.getAttribute('#plusBtn', 'aria-expanded'), 'false');
    await page.click('#plusBtn'); await page.waitForSelector('#plusPop:not([hidden])');
    const r = await page.evaluate(() => {
      const p = document.getElementById('plusPop').getBoundingClientRect(), b = document.getElementById('plusBtn').getBoundingClientRect();
      return { items: [...document.querySelectorAll('#plusPop .plusItem')].map((x) => x.querySelector('b').textContent), p: { l: p.left, r: p.right, t: p.top, btm: p.bottom, w: p.width }, b: { l: b.left, r: b.right, t: b.top },
        vw: innerWidth, vh: innerHeight, sx: document.documentElement.scrollWidth, exp: document.getElementById('plusBtn').getAttribute('aria-expanded'), menu: document.querySelectorAll('.menu,.menuScrim').length, dlg: document.querySelectorAll('dialog[open]').length };
    });
    assert.deepEqual(r.items, ['Dosya ekle', 'Kamera', 'Ekranı paylaş', 'Model seç', 'Bilimsel araştırma', 'Neler yapabilirim?']);
    assert.equal(r.exp, 'true'); assert.equal(r.menu, 0, 'ayrı menü / alt sayfa yok'); assert.equal(r.dlg, 0);
    assert.ok(r.p.l >= 0 && r.p.r <= r.vw && r.p.t >= 0, `balon ekranda (${JSON.stringify(r.p)})`);
    assert.ok(r.p.btm <= r.b.t && r.b.t - r.p.btm <= 16, 'balon + düğmesinin hemen üstünde');
    assert.ok(r.b.l + 4 >= r.p.l && r.b.l <= r.p.r, 'balon + hizasında');
    assert.ok(r.p.w < r.vw * (phone ? 0.9 : 0.4), 'küçük balon, tam genişlik sayfa değil');
    assert.ok(r.sx <= r.vw, 'yatay taşma yok');
    if (!phone) { /* klavye: ↓ ↑ seçenekler arasında gezer */
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'attBtn', 'odak ilk seçenekte');
      await page.keyboard.press('ArrowDown');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'camBtn', '↓ sonraki seçenek');
      await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'helpBtn', '↑ başa dönünce sona gider');
    }
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#plusPop').isHidden(), 'Esc kapatır');
    assert.ok(await page.evaluate(() => document.body.classList.contains('in-nb')), 'Esc not defterinden çıkarmaz');
    await page.click('#plusBtn'); await page.waitForSelector('#plusPop:not([hidden])');
    await page.mouse.click(5, Math.round(r.vh / 3));
    assert.ok(await page.locator('#plusPop').isHidden(), 'dışarı dokununca kapanır');
    await page.click('#plusBtn'); await page.click('#plusBtn');
    assert.ok(await page.locator('#plusPop').isHidden(), '+ ikinci dokunuşta kapanır');
  });

  await t.test('😊 düğmenin yanında emoji balonu açar (bilgisayarda mesajın üzerine gelince, telefonda ⋮ → Tepki ekle)', async () => {
    await send('konular');
    await page.waitForSelector('#msgs > .msg.me .rxBtn', { state: 'attached' });
    const msg = page.locator('#msgs > .msg.me').first();
    const open = async () => { if (phone) await msgDo(page, msg, 'Tepki ekle'); else { await msg.hover(); await msg.locator('button[title="Tepki Ekle"]').click(); } await page.waitForSelector('.rxBub'); };
    await open();
    const r = await page.evaluate(() => {
      const b = document.querySelector('.rxBub').getBoundingClientRect(); const t = document.querySelector('#msgs > .msg.me [aria-expanded="true"]').getBoundingClientRect();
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
    await open();
    await page.mouse.click(5, Math.round(r.vh / 2));
    assert.equal(await page.locator('.rxBub').count(), 0, 'dışarı dokununca kapanır');
    await open(); await page.locator('.rxBub .rxOpt', { hasText: '🔥' }).click();
    assert.equal(await page.locator('.rxBub').count(), 0, 'seçince kapanır');
    assert.equal((await page.locator('#msgs > .msg.me .rxPill .rxEmo').first().textContent()).trim(), '🔥');
    assert.ok(await page.locator('#msgs > .msg.me .rxPill').first().isVisible(), 'verilen tepki hep görünür');
  });

  await t.test('+ → Model seç, model seçimini sohbette kart olarak açar', async () => {
    await plus('#tuneBtn');
    await page.waitForSelector('#msgs .ccPick .msCard');
    assert.ok(await page.locator('#plusPop').isHidden(), 'seçince balon kapanır');
    const r = await page.evaluate(() => ({ dlg: [...document.querySelectorAll('dialog[open]')].map((d) => d.id), open: window.defterModels.isOpen(),
      title: document.querySelector('#msgs .ccPick .msTask b')?.textContent, search: !!document.querySelector('#msgs .ccPick .msQ'), chips: document.querySelectorAll('#msgs .ccPick .msChip').length }));
    assert.deepEqual(r.dlg, [], 'pencere açılmaz');
    assert.equal(r.open, true); assert.equal(r.title, 'Model seçimi'); assert.ok(r.search, 'arama kutusu kartta'); assert.ok(r.chips >= 5, 'kategoriler kartta');
    const w = await page.evaluate(() => { const c = document.querySelector('#msgs .ccPick').getBoundingClientRect(); const p = document.getElementById('panelChat').getBoundingClientRect(); return { c: [c.left, c.right], p: [p.left, p.right] }; });
    assert.ok(w.c[0] >= w.p[0] - 1 && w.c[1] <= w.p[1] + 1, 'kart sohbet panelinin içinde');
    await page.locator('#msgs .ccPick .msChip', { hasText: 'Tümü' }).click();
    assert.ok(await page.locator('#msgs .ccPick .msCard').count() > 4, 'Tümü daha çok model gösterir');
    await plus('#tuneBtn');
    assert.equal(await page.locator('#msgs .ccPick').count(), 1, 'ikinci kez açınca yine tek kart');
    await page.locator('#msgs .ccPick > .ccBtns button', { hasText: 'Kapat' }).click();
    assert.equal(await page.locator('#msgs .ccPick').count(), 0, 'Kapat kartı kaldırır');
    assert.equal(await page.evaluate(() => window.defterModels.isOpen()), false);
  });

  await t.test('Modelsiz gönderim ve “modelleri aç” komutu da kartı açar', async () => {
    await send('merhaba');
    await page.waitForSelector('#msgs .ccPick .msCard');
    await page.waitForFunction(() => /model seçimi sohbette açıldı/.test(window.defterApp.noteText()), null, { timeout: 5000 });
    assert.equal(await page.locator('.snack').count(), 0, 'bildirim sohbet kutusunda, açılır pencere yok');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    await page.evaluate(() => window.defterModels.close());
    await page.fill('#q', ''); await send('modelleri aç');
    await page.waitForSelector('#msgs .ccPick .msCard');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    await page.evaluate(() => window.defterModels.close());
  });

  await t.test('+ → Bilimsel araştırma, kip seçimini sohbette kart olarak gösterir; açıkken çubukta durum çipi', async () => {
    assert.ok(await page.locator('#sciChip').isHidden(), 'kapalıyken çip yok');
    await plus('#sciBtn');
    await page.waitForSelector('#msgs .ccSci .sciPick');
    assert.equal(await page.locator('.menu').count(), 0, 'ayrı menü açılmaz');
    assert.deepEqual(await page.locator('#msgs .ccSci .sciPick b').allTextContents(), ['Kapalı', 'Hızlı araştırma', 'Derin +']);
    assert.equal(await page.locator('#msgs .ccSci .sciPick.on b').textContent(), 'Kapalı');
    await page.locator('#msgs .ccSci .sciPick', { hasText: 'Derin +' }).click();
    assert.equal(await page.locator('#msgs .ccSci').count(), 0, 'seçince kart nota dönüşür');
    assert.ok(await page.locator('#sciChip').isVisible(), 'açıkken çubukta çip');
    assert.equal(await page.getAttribute('#sciChip', 'aria-pressed'), 'true');
    assert.equal((await page.locator('#sciChip span').textContent()).trim(), 'Derin +');
    assert.equal((await page.locator('#sciSub').textContent()).trim(), 'Açık · Derin +', '+ balonundaki satır da durumu gösterir');
    assert.match(await page.locator('#msgs > .msg').last().textContent(), /Bilimsel araştırma Derin \+ açık/);
    await page.click('#sciChip'); await page.waitForSelector('#msgs .ccSci .sciPick.on');
    assert.equal(await page.locator('#msgs .ccSci .sciPick.on b').textContent(), 'Derin +', 'açık kip işaretli');
    await page.locator('#msgs .ccSci .sciPick', { hasText: 'Kapalı' }).click();
    assert.ok(await page.locator('#sciChip').isHidden(), 'kapatınca çip gider');
    assert.equal((await page.locator('#sciSub').textContent()).trim(), 'Kapalı');
    assert.match(await page.locator('#msgs > .msg').last().textContent(), /Bilimsel araştırma kapalı/);
  });

  await t.test('sayfa hatası yok', () => { assert.deepEqual(errs, []); });
});
