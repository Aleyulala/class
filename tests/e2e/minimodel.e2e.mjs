/* Mini model (tarayıcıda GGUF, wllama) zinciri bozulmasın: Modeller → "İndir" (model açık değilse inince kendiliğinden açılır) → yüklenir → sohbette yanıt
   → sayfa yenilenince indirmeden önbellekten açılır. Hugging Face taklit edilir (ağa çıkılmaz); model bellekte üretilen
   küçücük test modelidir (tinygguf.mjs), yanıtı anlamsızdır — denenen yalnız zincirin çalışması.
   Çalıştırma:  node --test tests/e2e/minimodel.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/minimodel.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { tinyGguf } from './tinygguf.mjs';

test('Mini model: indir → yükle → sohbette yanıt → yenileyince önbellekten', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const TINY = tinyGguf();
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  const model = []; let served = 0;
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/(huggingface\.co|hf\.co)\//, (r) => {
    const u = new URL(r.request().url()); const H = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'accept-ranges': 'bytes', etag: '"tiny1"' };
    /* /raw/ : Git LFS işaretçisi (gerçek sitede birkaç yüz bayt; modelin kendisi değil) */
    if (u.pathname.includes('/raw/')) return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'text/plain' }, body: 'version https://git-lfs.github.com/spec/v1\nsize ' + TINY.length + '\n' });
    if (!u.pathname.endsWith('.gguf')) return r.fulfill({ status: 404, headers: H, body: '' });
    if (r.request().method() === 'HEAD') return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'application/octet-stream', 'content-length': String(TINY.length) }, body: '' });
    const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || '');
    const a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : TINY.length - 1; const part = TINY.subarray(a, b + 1);
    model.push(u.pathname.split('/').pop()); served += part.length;
    return r.fulfill({ status: m ? 206 : 200, headers: { ...H, 'content-type': 'application/octet-stream', 'content-length': String(part.length), ...(m ? { 'content-range': `bytes ${a}-${b}/${TINY.length}` } : {}) }, body: part });
  });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  const kind = () => page.evaluate(() => window.defterApp?.engine?.kind).catch(() => '');
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('Mini model')); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));

  await t.test('Sohbetteki model kartında “İndir” → çubuk → tarayıcıda yüklenir, model bir kez iner', async () => {
    await page.click('#plusBtn'); await page.click('#tuneBtn');
    await page.waitForSelector('#msgs .ccPick .msCard');
    assert.equal(await page.locator('dialog[open]').count(), 0, 'model seçimi pencere değil, sohbette kart');
    const card = page.locator('#msgs .ccPick .msCard').filter({ has: page.locator('.msName b', { hasText: /^Gemma 3 270M IT$/ }) }).last();
    await card.locator('button.msGo', { hasText: /^İndir$/ }).click();
    await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 });
    assert.match(await page.evaluate(() => window.defterApp.engine.label), /Gemma 3 270M IT/);
    assert.deepEqual([...new Set(model)], ['gemma-3-270m-it-Q4_K_M.gguf']);
    assert.equal(served, TINY.length, 'model dosyası bir kez iner (iki kez değil)');
    assert.equal(await page.locator('dialog[open]').count(), 0, 'indirme ilerlemesi kartta; pencere açılmaz');
    await page.waitForSelector('#msgs .ccPick .msCard.on');
    assert.equal(await card.locator('.msDl').getAttribute('data-state'), 'done', 'bitince çubuk “Hazır” durumunda');
    assert.equal(await card.locator('.msSt').textContent(), 'Kullanılıyor');
  });

  await t.test('sohbete yazınca yerel model yanıt üretir (hata yok)', async () => {
    await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.defterModels.close(); });
    await page.fill('#q', 'merhaba'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => !document.querySelector('#msgs .mLive') && document.querySelectorAll('#msgs > .msg').length >= 2, null, { timeout: 60000 });
    const last = await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); return { err: m.classList.contains('err'), me: m.classList.contains('me'), text: m.querySelector('.mBd')?.innerText.trim() || '' }; });
    assert.equal(last.me, false); assert.ok(!last.err || /Model boş cevap döndürdü/.test(last.text), `yanıt hata olmamalı: ${last.text}`); /* rastgele ağırlıklı model hiç sözcük yazmayabilir */
    assert.ok(last.text.length > 0, 'yanıt boş değil');
  });

  await t.test('sayfa yenilenince model indirilmeden önbellekten açılır', async () => {
    const before = served;
    await page.reload(); await page.waitForFunction(() => window.defterApp?.engine?.kind === 'wllama', null, { timeout: 60000 });
    assert.equal(await kind(), 'wllama'); assert.equal(served, before, 'yeniden indirme yok');
  });
  assert.deepEqual(errs, []);
});
