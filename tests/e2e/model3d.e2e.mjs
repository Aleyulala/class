/* 3D model (sand3d) uçtan uca: gerçek tarayıcı; yerel sunucu ve dil modeli sahte, 3D dosyası gerçek sand3d çıktısı (fixtures/masa.glb).
   Çalıştırma:  node --test tests/e2e/model3d.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/model3d.e2e.mjs
   - Yerel sunucu yoksa: uydurma model yok, "yerel sunucu gerekiyor" denir
   - "masa 3D modeli yap" → onay kartı → model programı yazar → ilk program hata verir → hata modele geri verilir →
     düzeltilmiş program → 3D kart (küçük resim, ölçüler, parça sayısı, İndir, Programı göster)
   - "3D görüntüle" → tam ekran önizlemede döndürülebilir 3D görüntüleyici (WebGL tuvali, parça / üçgen bilgisi)
   - sand3d kurulu değilse "3D motorunu kur" düğmesi; basınca kurulum başlar, bitince mesaj güncellenir */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const GLB = readFileSync(new URL('./fixtures/masa.glb', import.meta.url));
const sse = (text) => ({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n` });
const BAD = '```python\nimport sand3d as s3d\ntop = s3d.box("top", 800, 500)\nmodel = top\n```';
const GOOD = 'İşte program:\n```python\nimport sand3d as s3d\ntop = s3d.at(s3d.box("top", 800, 500, 25), z=700)\nlegs = s3d.at(s3d.box("leg", 45, 45, 700), on=s3d.grid(2, 2, 700, 400))\nmodel = s3d.group("table", top, *legs)\n```';

test('3D model: sohbetten sand3d ile model, görüntüleyici, kurulum', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript(() => localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'http://localhost:8080/v1', key: 'test', model: 'test-coder' } })));
  const S = { server: false, status: { ok: true, available: true, python: 'python3.13', version: '1.7.0', bpy: '5.2.5 LTS' }, llm: [], builds: [], installs: 0 };
  await ctx.route('**/api/**', (r) => {
    const u = new URL(r.request().url()); const p = u.pathname;
    if (!S.server) return r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' });
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/health') return json({ ok: true, app: 'Class' });
    if (p === '/api/3d/status') return json(S.status);
    if (p === '/api/3d/install') { S.installs++; S.status = { ok: true, available: false, installing: true, installLog: ['Collecting sand3d', 'Collecting bpy'] }; setTimeout(() => { S.status = { ok: true, available: true, python: 'venv', version: '1.7.0', bpy: '5.2.5 LTS' }; }, 2500); return json({ ok: true, started: true }); }
    if (p === '/api/3d/build') {
      const b = JSON.parse(r.request().postData() || '{}'); S.builds.push(b);
      if (/box\("top", 800, 500\)\n/.test(b.code)) return json({ ok: false, kind: 'runtime', error: "Program çalışırken hata verdi: line 2: TypeError: box() missing 1 required positional argument: 'h'", detail: "line 2: TypeError: box() missing 1 required positional argument: 'h'" });
      return json({ ok: true, glb: GLB.toString('base64'), name: b.name, bytes: GLB.length, parts: 5, triangles: 108, size: [800, 500, 725], unit: 'mm', seconds: 0.78, version: '1.7.0' });
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{"ok":false}' });
  });
  await ctx.route('http://localhost:8080/**', async (r) => { if (/\/api\/tags$/.test(r.request().url())) return r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }); const body = JSON.parse(r.request().postData() || '{}'); S.llm.push(body); await r.fulfill(sse(S.llm.length === 1 ? BAD : GOOD)); });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterHub?.refreshServer);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Atölye' }));
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  const send = async (text) => { if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const approve = async () => { await page.waitForSelector('.ccAsk .ccTitle'); await page.click('.ccAsk button:has-text("Tamam")'); };
  const lastText = () => page.evaluate(() => [...document.querySelectorAll('#msgs .msg:not(.me) .mBd')].at(-1)?.innerText || '');

  await t.test('yerel sunucu yokken dürüst mesaj, model çağrılmaz', async () => {
    await send('masa 3D modeli yap'); await approve();
    await page.waitForFunction(() => /Class sunucusu gerekiyor/.test([...document.querySelectorAll('#msgs .msg:not(.me) .mBd')].at(-1)?.innerText || ''));
    assert.equal(S.llm.length, 0); assert.equal(S.builds.length, 0);
    assert.equal(await page.locator('#msgs .m3dPrev').count(), 0, 'uydurma 3D kart yok');
  });

  await t.test('sunucu varken: hatalı ilk program modele geri verilir, düzeltilmiş program 3D kart olur', async () => {
    S.server = true; await page.evaluate(() => window.defterHub.refreshServer());
    await send('masa 3D modeli yap'); await approve();
    await page.waitForSelector('#msgs .m3dMsg .m3dPrev', { timeout: 30000 });
    assert.equal(S.llm.length, 2, 'model iki kez çağrıldı');
    assert.match(S.llm[0].messages[0].content, /sand3d/); assert.match(S.llm[0].messages.at(-1).content, /Object to model: masa/);
    assert.match(S.llm[1].messages.at(-1).content, /TypeError: box\(\) missing/, 'hata metni modele geri verildi');
    assert.equal(S.builds.length, 2); assert.equal(S.builds[1].name, 'masa'); assert.match(S.builds[1].code, /^import sand3d as s3d/);
    const card = await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs .m3dMsg')].at(-1); const img = m.querySelector('.m3dPrev img'); return { text: m.innerText, img: !!img, w: img?.naturalWidth || 0, dl: m.querySelector('a[download]')?.getAttribute('download') }; });
    assert.match(card.text, /masa · 3D model hazır \(2\. denemede\)/);
    assert.match(card.text, /80 × 50 × 72,5 cm · 5 parça · 108 üçgen · sand3d 1\.7\.0/);
    assert.equal(card.dl, 'masa.glb');
    assert.ok(card.img && card.w > 100, 'küçük resim çizildi (WebGL)');
    await page.click('#msgs .m3dMsg .m3dCodeBtn');
    assert.match(await page.locator('#msgs .m3dMsg .m3dCode').innerText(), /s3d\.grid\(2, 2, 700, 400\)/);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/3d-kart-${phone ? 'telefon' : 'pc'}.png` });
  });

  await t.test('3D görüntüle: medya vitrininde döndürülebilir görüntüleyici; ayrıntılar, kayan pencere', async () => {
    await page.locator('#msgs .m3dMsg .m3dAct button:has-text("3D görüntüle")').last().click();
    const V = '#vtr .vtrDoc';
    await page.waitForSelector(`${V} .pv3D canvas.v3dCanvas`, { timeout: 20000 });
    assert.deepEqual(await page.$$eval('dialog[open]', (a) => a.map((d) => d.id)), [], 'alttan açılan pencere açılmadı');
    assert.match(await page.textContent('#vtr .vtrCount'), /^\d+ \/ \d+ • 3D model — masa$/);
    const tools = await page.$$eval('#vtr .vtrBar button', (b) => b.filter((x) => x.getClientRects().length).map((x) => x.getAttribute('aria-label')));
    assert.deepEqual(tools, ['Ayrıntılar', 'İndir', 'Bağlantıyı Kopyala', 'Kayan Pencere', 'Tam Ekran'], '3D: yakınlaştırma / döndürme modelin kendisinde (sürükle, tekerlek)');
    await page.click('#vtr [aria-label="Ayrıntılar"]');
    await page.waitForFunction((v) => /Parça\s*5/.test(document.querySelector(`${v} details.pvInfo[open] .pvSide`)?.innerText || ''), V);
    const side = await page.locator(`${V} .pvSide`).innerText();
    assert.match(side, /Üçgen\s*108/); assert.match(side, /80 cm × 50 cm × 72,5 cm/);
    await page.click('#vtr [aria-label="Ayrıntılar"]');
    assert.equal(await page.$eval(`${V} details.pvInfo`, (d) => d.open), false);
    const box = await page.locator(`${V} .pv3D`).boundingBox();
    assert.ok(box.width > 300 && box.height >= 280, `görüntüleyici büyük (${Math.round(box.width)}×${Math.round(box.height)})`);
    const before = await page.locator(`${V} .pv3D`).screenshot();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 20, { steps: 8 }); await page.mouse.up();
    await page.waitForTimeout(600);
    const after = await page.locator(`${V} .pv3D`).screenshot();
    assert.ok(before.length > 6000, 'model çizildi (boş tuval değil)');
    assert.notDeepEqual(before, after, 'sürükleyince model döndü');
    assert.ok((await page.evaluate(() => window.classVitrin.state())).open, 'sürüklemek vitrini kapatmadı');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/3d-goruntuleyici-${phone ? 'telefon' : 'pc'}.png` });
    /* kayan pencerede model kartı; dokununca tam ekrana döner, model yerinde */
    await page.click('#vtr [aria-label="Kayan Pencere"]');
    await page.waitForSelector('#vtrFl:not([hidden]) .vtrFlDoc');
    assert.match(await page.textContent('#vtrFl .vtrFlDoc'), /GLB.*masa.*3D model/);
    await page.click('#vtrFl .vtrFlDoc');
    await page.waitForSelector(`#vtr:not([hidden]) ${V.slice(5)} .pv3D canvas.v3dCanvas`);
    await page.click('#vtr .vtrClose');
    await page.waitForFunction(() => !window.classVitrin.state().open && getComputedStyle([...document.querySelectorAll('#msgs .m3dMsg .m3dPrev')].at(-1)).display !== 'none');
    assert.equal(await page.evaluate(() => window.defterApp.thread.current()), null, 'konu sayfası açılmadı');
  });

  await t.test('sand3d kurulu değilse "3D motorunu kur" düğmesi; kurulum bitince mesaj güncellenir', async () => {
    S.status = { ok: true, available: false, canInstall: true, installPython: 'python3 (3.13.2)', reason: 'sand3d kurulu değil. Bilgisayarında Python 3.13.2 var; “3D motorunu kur” dersen indirip kurarım (yaklaşık 400 MB).' };
    const n = S.llm.length;
    await send('3D model yap: kupa'); await approve();
    await page.waitForSelector('#msgs .m3dMsg button:has-text("3D motorunu kur")');
    assert.equal(S.llm.length, n, 'model çağrılmadı');
    await page.click('#msgs .m3dMsg button:has-text("3D motorunu kur")');
    await page.waitForFunction(() => /3D motoru kuruldu \(sand3d 1\.7\.0/.test([...document.querySelectorAll('#msgs .msg:not(.me) .mBd')].at(-1)?.innerText || ''), null, { timeout: 20000 });
    assert.equal(S.installs, 1);
    assert.match(await lastText(), /masa 3D modeli yap/);
  });

  await t.test('sayfa hatası yok', () => { assert.deepEqual(errs, []); });
});
