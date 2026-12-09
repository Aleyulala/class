/* Kaynak balonu: sohbetteki kaynak çipleri (araştırma cevabının yazar-yıl çipleri, +N ve [n]) alttan sayfa yerine
   çipin hemen yanında küçük bir balon açar (Discord'daki gibi). Gerçek tarayıcı; ağa çıkılmaz (araştırma mesajı hazır veriyle).
   Çalıştırma:  node --test tests/e2e/citebub.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/citebub.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const ABS = 'Bu çalışma yaprakta ışık tutma verimini ölçer. '.repeat(30).trim();
const P = (i, last, year, extra = {}) => ({ title: `Makale ${i}: fotosentez ve ışık verimi üzerine bir inceleme`, authors: [`Ayşe ${last}`, 'Mehmet Kaya'], last: [last, 'Kaya'], year, venue: 'Bitki Bilimi Dergisi', doi: `10.1234/test.${i}`, url: `https://example.org/makale-${i}`, pdfUrl: '', oa: true, cited: 12 * i, type: 'article', abstract: ABS, dbs: ['OpenAlex'], ...extra });
const PAPERS = [P(1, 'Demir', 2021), P(2, 'Yılmaz', 2019), P(3, 'Şahin', 2023)];
const TEXT = 'Klorofil ışığı yakalar ve bitki glikoz üretir [1][2]. Yüksek ışıkta verim düşebilir [3].\n\n' + 'Ek açıklama satırı. '.repeat(40);

test('Kaynak çipleri sohbet içi balonda açılır', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('Balon denemesi'));
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  await page.evaluate(({ text, papers }) => window.defterApp.say(text, 'Bilim', { kind: 'research', sci: { mode: 'fast', question: 'Fotosentez ışık verimi', steps: [], papers, wrote: true, model: 'Test', used: [1, 2, 3] } }), { text: TEXT, papers: PAPERS });
  await page.waitForSelector('#msgs .sciMsg .sciChip');
  const vw = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const box = () => page.evaluate(() => { const b = document.querySelector('.chatBub'); if (!b) return null; const r = b.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, up: b.classList.contains('up'), inner: b.querySelector('.chatBubIn').scrollHeight > b.querySelector('.chatBubIn').clientHeight }; });
  const inView = (b) => b && b.l >= 0 && b.t >= 0 && b.r <= vw.w + 0.5 && b.b <= vw.h + 0.5;
  const noSheet = async () => assert.equal(await page.locator('.menu, .menuScrim').count(), 0, 'alttan sayfa / menü açılmaz');

  await t.test('yazar-yıl çipi: makale kartı balonda, alttan sayfa yok', async () => {
    const chip = page.locator('#msgs .sciMsg .sciChip').first();
    await chip.scrollIntoViewIfNeeded();
    assert.equal((await chip.textContent()).trim(), 'Demir ve Kaya, 2021');
    await chip.click();
    await page.waitForSelector('.chatBub.sciBub .sciCard');
    await noSheet();
    assert.match(await page.textContent('.chatBub .sciTitle'), /^Makale 1:/);
    assert.equal(await chip.getAttribute('aria-expanded'), 'true');
    const b = await box(); assert.ok(inView(b), `balon ekranın içinde: ${JSON.stringify(b)} / ${JSON.stringify(vw)}`);
    const c = await chip.boundingBox();
    assert.ok(b.up ? b.b <= c.y + 1 && c.y - b.b < 20 : b.t >= c.y + c.height - 1 && b.t - (c.y + c.height) < 20, 'balon çipin hemen yanında');
    if (process.env.SHOT_DIR) await page.waitForTimeout(250), await page.screenshot({ path: `${process.env.SHOT_DIR}/citebub-${phone ? 'phone' : 'pc'}-kart.png` });
  });

  await t.test('Atıf: kartın içinde APA/BibTeX/RIS satırı, kopyalar; Özet açılınca balon ekranda kalır', async () => {
    await page.click('.chatBub .sciAct[aria-label="Atıf"]');
    await page.waitForSelector('.chatBub .sciCiteRow');
    await noSheet();
    await page.click('.chatBub .sciCiteOpt:has-text("APA 7")');
    await page.waitForFunction(async () => /Demir, A\..*\(2021\)/.test(await navigator.clipboard.readText()));
    assert.ok(await page.locator('.chatBub').isVisible(), 'kopyalayınca balon açık kalır');
    await page.click('.chatBub .sciAbs > summary');
    await page.waitForTimeout(150);
    const b = await box(); assert.ok(inView(b), `Özet açıkken de ekranın içinde: ${JSON.stringify(b)}`);
    if (b.b - b.t >= vw.h - 40) assert.ok(b.inner, 'çok uzunsa balonun içinde kayar');
    if (process.env.SHOT_DIR) await page.waitForTimeout(250), await page.screenshot({ path: `${process.env.SHOT_DIR}/citebub-${phone ? 'phone' : 'pc'}-atif.png` });
  });

  await t.test('Esc yalnız balonu kapatır (defter açık kalır), aynı çipe ikinci dokunuş da kapatır', async () => {
    await page.keyboard.press('Escape');
    await page.waitForSelector('.chatBub', { state: 'detached' });
    assert.ok(await page.evaluate(() => !!window.defterApp.current()), 'defter kapanmadı');
    const chip = page.locator('#msgs .sciMsg .sciChip').first();
    assert.equal(await chip.getAttribute('aria-expanded'), 'false');
    await chip.click(); await page.waitForSelector('.chatBub');
    await chip.click(); await page.waitForSelector('.chatBub', { state: 'detached' });
  });

  await t.test('+1: iki makale aynı balonda; dışarı dokununca kapanır', async () => {
    const more = page.locator('#msgs .sciMsg .sciMore').first();
    assert.equal((await more.textContent()).trim(), '+1');
    await more.click();
    await page.waitForSelector('.chatBub .sciCardList');
    assert.equal(await page.locator('.chatBub .sciCard').count(), 2);
    await noSheet();
    assert.ok(inView(await box()));
    await page.mouse.click(5, Math.round(vw.h / 2));
    await page.waitForSelector('.chatBub', { state: 'detached' });
  });

  await t.test('[n] çipi: cevapta kullanılan parça balonda; konu görünümü açılmaz; sohbet kayınca kapanır', async () => {
    await page.evaluate(() => window.defterApp.say('Bitkiler ışıkla glikoz üretir [1].', 'Test', { cites: [{ n: 1, title: 'fotosentez.txt', text: 'Fotosentez: bitkiler ışık enerjisiyle su ve karbondioksitten glikoz üretir. Klorofil ışığı yakalar.' }] }));
    const chip = page.locator('#msgs > .msg:not(.me) .cite-chip').last();
    await chip.scrollIntoViewIfNeeded();
    await chip.click();
    await page.waitForSelector('.chatBub.citeBub');
    await noSheet();
    assert.equal(await page.evaluate(() => document.getElementById('citeDlg').open), false, 'büyük pencere açılmaz');
    assert.equal(await page.evaluate(() => window.defterApp.thread.current()), null, 'konu görünümü açılmaz');
    assert.equal(await page.textContent('.chatBub .cbNum'), '1');
    assert.equal(await page.textContent('.chatBub .cbTitle'), 'fotosentez.txt');
    assert.match(await page.textContent('.chatBub .cbTx'), /Klorofil ışığı yakalar/);
    assert.equal(await page.locator('.chatBub .cbActs').count(), 0, 'defterde bu kaynak yoksa "Kaynağın tamamı" gösterilmez');
    assert.ok(inView(await box()));
    if (process.env.SHOT_DIR) await page.waitForTimeout(250), await page.screenshot({ path: `${process.env.SHOT_DIR}/citebub-${phone ? 'phone' : 'pc'}-n.png` });
    await page.evaluate(() => { const m = document.getElementById('msgs'); m.scrollTop = 0; m.dispatchEvent(new Event('scroll')); });
    await page.waitForSelector('.chatBub', { state: 'detached' });
  });

  await t.test('sayfa hatası yok', () => assert.deepEqual(errs, []));
});
