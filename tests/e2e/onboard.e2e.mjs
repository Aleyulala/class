/* İlk açılış soruları sohbette: pencere (çerez / kurulum sihirbazı / kur alt sayfası) açılmaz; Class soruları sohbet
   mesajı olarak sorar, cevap yazılarak verilir. Model seçme kartı ve sağlayıcı kartı da yazıyla (numara / ad) çalışır.
   Hugging Face taklit edilir (ağa çıkılmaz); model bellekte üretilen küçücük test modelidir (tinygguf.mjs).
   Çalıştırma:  node --test tests/e2e/onboard.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/onboard.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve } from './helpers.mjs';
import { tinyGguf } from './tinygguf.mjs';

const SHOTS = process.env.E2E_SHOTS || '';
const phone = process.env.E2E_DEVICE === 'phone';

/* Açılış anahtarları önceden YAZILMAZ (appContext'ten farkı bu); yalnız istenirse "kurma" kararı yazılır. */
async function freshContext(browser, { declined = false } = {}) {
  const ctx = await browser.newContext({ ...(phone ? pw.devices['Pixel 7'] : { viewport: { width: 1366, height: 860 } }), permissions: ['clipboard-read', 'clipboard-write'] });
  if (declined) await ctx.addInitScript(() => { if (!localStorage.getItem('defter-install-no')) localStorage.setItem('defter-install-no', String(Date.now())); });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  return ctx;
}
async function mockHf(ctx) {
  const TINY = tinyGguf();
  await ctx.route(/(huggingface\.co|hf\.co)\//, (r) => {
    const u = new URL(r.request().url()); const H = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'accept-ranges': 'bytes', etag: '"tiny1"' };
    if (u.pathname.includes('/raw/')) return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'text/plain' }, body: 'version https://git-lfs.github.com/spec/v1\nsize ' + TINY.length + '\n' });
    if (!u.pathname.endsWith('.gguf')) return r.fulfill({ status: 404, headers: H, body: '' });
    if (r.request().method() === 'HEAD') return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'application/octet-stream', 'content-length': String(TINY.length) }, body: '' });
    const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || '');
    const a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : TINY.length - 1; const part = TINY.subarray(a, b + 1);
    return r.fulfill({ status: m ? 206 : 200, headers: { ...H, 'content-type': 'application/octet-stream', 'content-length': String(part.length), ...(m ? { 'content-range': `bytes ${a}-${b}/${TINY.length}` } : {}) }, body: part });
  });
}
function watch(page) {
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  return errs;
}
/* Sohbet kutusuna yazıp gönderir */
async function say(page, text) { await page.fill('#q', text); await page.press('#q', 'Enter'); }
const onbTitle = (page) => page.locator('#msgs .ccOnb .ccTitle').last().innerText().catch(() => '');
const waitTitle = (page, re) => page.waitForFunction((src) => { const t = [...document.querySelectorAll('#msgs .ccOnb .ccTitle')].at(-1)?.textContent || ''; return new RegExp(src).test(t); }, re.source, { timeout: 15000 });
const lastText = (page) => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
const chatText = (page) => page.evaluate(() => document.getElementById('msgs')?.innerText || '');
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'telefon' : 'pc'}.png` }); } };

test('İlk açılış soruları sohbette, cevaplar yazıyla', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());

  await t.test('yazıyla: koyu → büyük → (kur) → bu cihazda + model adı; pencere açılmaz', async () => {
    const ctx = await freshContext(browser); await mockHf(ctx);
    const page = await ctx.newPage(); const errs = watch(page);
    await page.goto(`${base}/index.html?nocoi`);
    await page.waitForSelector('#msgs .ccOnb', { timeout: 20000 });
    await page.waitForTimeout(600);
    assert.equal(await page.locator('dialog[open]').count(), 0, 'çerez / kurulum penceresi açılmaz');
    assert.equal(await page.locator('.sheetWrap').count(), 0, 'kur alt sayfası açılmaz');
    const txt = await chatText(page);
    assert.match(txt, /Merhaba, ben Class/);
    assert.match(txt, /çerez politikası/, 'gizlilik / çerez notu sohbette');
    assert.match(await onbTitle(page), /^1\/\d · Görünüm/);
    await shot(page, 'onb-1-karsilama');

    /* Tarayıcı "kurulabilir" derse (taklit olay) soru sorulara eklenir; "kur" yazınca tarayıcının kur penceresi istenir */
    await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.sheetWrap').count(), 0, 'kurulabilir olunca da alt sayfa değil, sohbette sorulur');

    await say(page, 'koyu olsun');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark' && localStorage.getItem('defter-theme') === 'dark');
    await waitTitle(page, /^2\/4 · Yazı boyutu/);
    assert.match(await chatText(page), /koyu olsun[\s\S]*Görünüm:\s*Koyu ✓/, 'önce yazılan cevap, sonra sonucu');

    await say(page, 'çerez politikası');
    await page.waitForFunction(() => /Çerez politikası:/.test(document.getElementById('msgs').innerText));
    assert.match(await onbTitle(page), /^2\/4 · Yazı boyutu/, 'soru beklemeye devam eder');

    await say(page, 'büyük');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('class-zoom') || '0') === 1.1);
    await waitTitle(page, /^3\/4 · Uygulama/);
    await say(page, 'kur');
    await page.waitForFunction(() => window.__prompted === 1);
    await waitTitle(page, /^4\/4 · Yapay zekâ/);
    await shot(page, 'onb-2-motor');

    await say(page, 'bu cihazda gemma 270m');
    await page.waitForSelector('#msgs .ccPick .msCard');
    assert.equal(await page.locator('#msgs .ccOnb').count(), 0, 'soru kartları kapandı (cevapları sohbette kaldı)');
    assert.ok(await page.evaluate(() => !!localStorage.getItem('class-setup-done')), 'kurulum bitti olarak işaretlendi');
    await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 });
    assert.match(await page.evaluate(() => window.defterApp.engine.label), /Gemma 3 270M IT/);
    assert.match(await chatText(page), /Gemma 3 270M IT\*{0,2} seçildi/);
    assert.ok(await page.locator('#msgs .ccPick .msNo').count() > 0, 'model kartlarında numara var');
    assert.equal(await page.locator('#msgs .ccPick .msHint').count(), 1, 'kartta "numarasını ya da adını yaz" notu');
    await shot(page, 'onb-3-model');

    await page.reload(); await page.waitForFunction(() => window.defterApp?.engine);
    await page.waitForTimeout(1200);
    assert.equal(await page.locator('#msgs .ccOnb').count(), 0, 'yenileyince sorular tekrar sorulmaz');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.deepEqual(errs, []);
    await ctx.close();
  });

  await t.test('atla, numara, yarıda yenileme, “çevrimiçi gemini” → anahtar kartı; sağlayıcı ve model kartı yazıyla', async () => {
    const ctx = await freshContext(browser, { declined: true });
    const page = await ctx.newPage(); const errs = watch(page);
    await page.goto(`${base}/index.html?nocoi`);
    await page.waitForSelector('#msgs .ccOnb', { timeout: 20000 });
    assert.match(await onbTitle(page), /^1\/3 · Görünüm/, '“kurma” kararı 7 gün geçerli: kurulum sorusu yok');
    await say(page, 'atla');
    await waitTitle(page, /^2\/3 · Yazı boyutu/);
    assert.match(await chatText(page), /Görünüm:\s*atlandı/);
    await say(page, '2');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('class-zoom') || '0') === 1);
    await waitTitle(page, /^3\/3 · Yapay zekâ/);

    await page.reload();
    await page.waitForSelector('#msgs .ccOnb', { timeout: 20000 });
    assert.match(await onbTitle(page), /^3\/3 · Yapay zekâ/, 'yenileyince kaldığı sorudan sürer');

    await say(page, 'merhaba nasılsın');
    await page.waitForTimeout(500);
    assert.match(await onbTitle(page), /^3\/3/, 'anlaşılmayan yazı soruyu kapatmaz');

    await say(page, 'çevrimiçi gemini');
    await page.waitForSelector('#msgs .ccKey', { timeout: 10000 });
    assert.match(await page.locator('#msgs .ccKey').last().innerText(), /Gemini/);
    assert.ok(await page.evaluate(() => !!localStorage.getItem('class-setup-done')));

    /* sağlayıcı kartı: numara (4 = Groq) */
    await page.evaluate(() => window.defterApp.pickProvider());
    await page.waitForSelector('#msgs .ccProv .ccNo');
    await shot(page, 'onb-4-saglayici');
    await say(page, '4');
    await page.waitForFunction(() => /Groq/.test([...document.querySelectorAll('#msgs .ccKey')].at(-1)?.innerText || ''));

    /* model kartı: kategori, taraf, sıra dışı numara, kapat */
    await page.evaluate(() => window.defterModels.open('chat', { side: 'local', task: 'Sohbet' }));
    await page.waitForSelector('#msgs .ccPick .msCard');
    const n = await page.locator('#msgs .ccPick .msCard').count();
    await say(page, '99');
    await page.waitForFunction((k) => new RegExp(`Listede ${k} model var`).test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), n);
    await say(page, 'yapay zekâ');
    await page.waitForFunction(() => /Yapay zekâ \(çevrimiçi\)/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.equal(await page.locator('#msgs .ccPick .msSideB.on').innerText(), 'Yapay zekâ');
    await say(page, 'görsel');
    await page.waitForFunction(() => /Görsel modelleri/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.match(await lastText(page), /Gemini ile görsel/);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).querySelectorAll('ol > li').length), 2, 'numaralı liste');
    await say(page, 'kapat');
    await page.waitForFunction(() => !document.querySelector('#msgs .ccPick'));
    assert.match(await lastText(page), /Model seçimi kapatıldı/);
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.deepEqual(errs, []);
    await ctx.close();
  });

  await t.test('kurulum bitmişken tarayıcı “kurulabilir” derse soru sohbette tek kart; “şimdi değil” 7 gün sormaz', async () => {
    const ctx = await freshContext(browser);
    await ctx.addInitScript(() => { localStorage.setItem('class-setup-done', '"25"'); });
    const page = await ctx.newPage(); const errs = watch(page);
    await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
    await page.evaluate(() => window.defterApp.createNb({ title: 'Kur testi', quiet: true })); await page.waitForTimeout(400);
    if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
    await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = 1; }; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); });
    await page.waitForSelector('#msgs .ccOnb', { timeout: 6000 });
    assert.match(await onbTitle(page), /^Uygulama$/, 'tek soruluk kart (sıra numarası yok)');
    assert.equal(await page.locator('.sheetWrap').count(), 0);
    await say(page, 'şimdi değil');
    await page.waitForFunction(() => !document.querySelector('#msgs .ccOnb'));
    assert.ok(await page.evaluate(() => Date.now() - JSON.parse(localStorage.getItem('defter-install-no')) < 60000));
    assert.equal(await page.evaluate(() => window.__prompted || 0), 0, 'tarayıcının kur penceresi istenmedi');
    assert.deepEqual(errs, []);
    await ctx.close();
  });
});
