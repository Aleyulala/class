/* Sohbette hata: ham İngilizce API mesajı ya da "HTTP 400" gibi kod yerine ne olduğu + ne yapılacağı (Türkçe).
   Ham mesaj katlı "Teknik ayrıntı"da durur; anahtar ayrıntıda görünmez. Ağa çıkılmaz (Gemini taklit).
   Çalıştırma:  node --test tests/e2e/errors.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/errors.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const KEY = 'AIzaTEST_not_a_real_key_000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
const gemErr = (status, message, st) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify([{ error: { code: status, message, status: st } }]) });

test('Sohbet hatası: anlaşılır Türkçe açıklama, kod yalnız katlı ayrıntıda', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((k) => localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: k, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: k } })), KEY);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  let next = gemErr(400, 'API key not valid. Please pass a valid API key.', 'INVALID_ARGUMENT');
  await ctx.route('https://generativelanguage.googleapis.com/**', (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: CORS }) : next === 'abort' ? r.abort() : r.fulfill(next)));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('Hata denemesi')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const send = async (q) => {
    const n0 = await page.evaluate(() => document.querySelectorAll('#msgs > .msg').length);
    await page.fill('#q', q); await page.press('#q', 'Enter');
    await page.waitForFunction((n) => !document.querySelector('#msgs .mLive') && document.querySelectorAll('#msgs > .msg.err').length && document.querySelectorAll('#msgs > .msg').length >= n + 2, n0);
    return page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg.err')].at(-1); const d = m.querySelector('.mErrDet');
      return { shown: m.querySelector('.mBd').innerText, bold: m.querySelector('.mBd strong, .mBd b')?.textContent || '', det: d ? { open: d.open, text: d.textContent } : null }; });
  };

  const a = await send('merhaba');
  assert.equal(a.bold, 'Gemini anahtarı geçersiz, eksik ya da süresi dolmuş.');
  assert.match(a.shown, /“gemini anahtarımı kaydet”/);
  assert.doesNotMatch(a.shown, /Hata:|API key|HTTP|400|INVALID/, 'görünen metinde ham kod ve İngilizce yok');
  assert.ok(a.det && !a.det.open, 'teknik ayrıntı katlı');
  assert.match(a.det.text, /Teknik ayrıntı.*HTTP 400 · API key not valid/);
  assert.doesNotMatch(a.det.text, /AIzaTEST/, 'anahtar ayrıntıda da görünmez');

  next = gemErr(429, 'You exceeded your current quota, please check your plan and billing details.', 'RESOURCE_EXHAUSTED');
  const b = await send('fotosentez nedir?');
  assert.equal(b.bold, 'Gemini kullanım sınırı doldu.'); assert.doesNotMatch(b.shown, /quota|429|HTTP/);

  next = gemErr(404, 'models/gemini-3.5-flash-lite is not found for API version v1beta.', 'NOT_FOUND');
  const c = await send('mitoz nedir?');
  assert.match(c.bold, /“gemini-3\.5-flash-lite” ve yedek “gemini-3\.8-flash” modelleri Gemini tarafında bulunamadı\./, 'yedek de denendi ve dürüstçe söylendi');
  assert.match(c.shown, /modelleri listele/);
  assert.doesNotMatch(await page.evaluate(() => window.defterApp.noteText?.() || ''), /devam edildi/, 'yedek de başarısızsa "devam edildi" denmez');

  next = 'abort';
  const d = await send('ozmoz nedir?');
  assert.equal(d.bold, 'Gemini ile bağlantı kurulamadı.'); assert.doesNotMatch(d.shown, /Failed to fetch/);

  if (process.env.SHOT_DIR) { await page.evaluate(() => { const x = [...document.querySelectorAll('#msgs .mErrDet')].at(-1); if (x) x.open = true; x?.scrollIntoView({ block: 'end' }); }); await page.waitForTimeout(200); await page.screenshot({ path: `${process.env.SHOT_DIR}/errors-${phone ? 'phone' : 'pc'}.png` }); }
  assert.deepEqual(errs, []);
});

/* Yeni OpenAI modelleri "max_tokens" ve sıcaklığı 400 ile reddeder: istek kendiliğinden düzeltilir (docs/fitreq.js), kullanıcı hata görmez */
test('Model bir ayarı kabul etmezse istek düzeltilip yeniden gönderilir; cevap gelir', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone', bodies = [], J = (status, body) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const no = (message) => J(400, { error: { message, type: 'invalid_request_error' } });
  for (const agent of [true, false]) await t.test(agent ? 'asistan açık' : 'asistan kapalı', async () => {
    const ctx = await appContext(browser, { phone }); bodies.length = 0;
    await ctx.addInitScript((a) => localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', agent: a, api: { base: 'https://api.openai.com/v1', key: 'sk-test-not-a-real-key-0000', model: 'gpt-yeni', provider: 'openai' } })), agent);
    await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '404' }));
    await ctx.route('https://api.openai.com/**', (r) => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS }); if (!/chat\/completions/.test(r.request().url())) return r.fulfill(J(200, { data: [] }));
      const b = r.request().postDataJSON(); bodies.push(b);
      if (b.max_tokens != null) return r.fulfill(no("Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead."));
      if (b.temperature != null) return r.fulfill(no("Unsupported value: 'temperature' does not support 0.3 with this model. Only the default (1) value is supported."));
      return r.fulfill(J(200, { choices: [{ index: 0, message: { role: 'assistant', content: 'Mitoz iki hücre verir.' }, finish_reason: 'stop' }] }));
    });
    const page = await ctx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
    await page.evaluate(() => window.defterApp.createNb({ title: 'Uyum', quiet: true })); await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
    const ask = async (q) => { const n = await page.evaluate(() => document.querySelectorAll('#msgs > .msg:not(.me)').length); await page.fill('#q', q); await page.press('#q', 'Enter'); await page.waitForFunction((k) => !document.querySelector('#msgs .mLive') && document.querySelectorAll('#msgs > .msg:not(.me)').length > k, n); return page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); return { err: m.classList.contains('err'), text: m.querySelector('.mBd').innerText }; }); };
    const a = await ask('Mitoz kaç hücre verir?'); assert.equal(a.err, false); assert.match(a.text, /Mitoz iki hücre verir/);
    assert.equal(bodies.length, 3, 'iki düzeltme, sonra cevap'); assert.ok(bodies[2].max_completion_tokens >= 900); assert.equal(!!bodies[2].tools, agent, 'araçlar düzeltmede kaybolmaz');
    const b = await ask('Mayoz kaç hücre verir?'); assert.equal(b.err, false); assert.equal(bodies.length, 4, 'sonraki soru tek istekle gider'); assert.deepEqual(errs, []); await ctx.close();
  });
});
