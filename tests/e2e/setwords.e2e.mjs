/* Kart beklerken yazılan soru cevaplanır (seçenek sayılıp yutulmaz); "ses nedir?" ayarı bozmaz, "modeli sen seç" önerileni, "görsel modeli seç" kartı açar.
   Ağa çıkılmaz: Gemini taklit.  Çalıştırma:  node --test tests/e2e/setwords.e2e.mjs   (telefon: E2E_DEVICE=phone) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const KEY = 'AIzaTEST_not_a_real_key_000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const json = (o) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });

test('Sorular ayar sanılmaz', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((k) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: k, model: 'gemini-baska', provider: 'gemini' }, apiKeys: { gemini: k } })); }, KEY);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const asked = [];
  await ctx.route('https://generativelanguage.googleapis.com/**', (r) => {
    const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (q.method() === 'GET') return r.fulfill(json({ data: [{ id: 'gemini-3.5-flash-lite' }] }));
    const b = JSON.parse(q.postData() || '{}'); asked.push(b);
    return r.fulfill(json({ choices: [{ index: 0, message: { role: 'assistant', content: `Cevap ${asked.length} burada.` }, finish_reason: 'stop' }] }));
  });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterModels);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Sözler', quiet: true })); await page.waitForTimeout(300);
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const say = async (x) => { await page.fill('#q', x); await page.press('#q', 'Enter'); };
  const cfg = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));
  /* yazılan söz modele soru olarak gitti ve cevabı ekranda */
  const answered = async (x) => {
    const n = asked.length; await say(x);
    await page.waitForFunction((k) => new RegExp(`Cevap ${k} burada`).test(document.querySelector('#msgs').innerText), n + 1, { timeout: 8000 });
    assert.match(JSON.stringify(asked.at(-1).messages.at(-1)), new RegExp(x.slice(0, 12).replace('?', '\\?')));
  };

  await t.test('kurulum sorusu beklerken sorulan soru cevaplanır, görünüm değişmez', async () => {
    await page.evaluate(() => window.defterApp.setTheme('light'));
    await page.evaluate(() => window.defterApp.onboard.start({ again: true })); await page.waitForSelector('#msgs .ccOnb');
    await answered('siyah delik nedir?');
    assert.equal(await page.evaluate(() => window.defterApp.getTheme()), 'light');
    await page.evaluate(() => window.defterApp.onboard.start({ again: true })); await say('kurulumu bitir'); await page.waitForFunction(() => !document.querySelector('#msgs .ccOnb'));
  });

  await t.test('sağlayıcı kartı beklerken sorulan soru cevaplanır, sağlayıcı değişmez', async () => {
    await page.evaluate(() => window.defterApp.pickProvider()); await page.waitForSelector('#msgs .ccProv');
    await answered('google ne zaman kuruldu?'); await answered('bana başka bir örnek ver');
    assert.doesNotMatch(await page.innerText('#msgs'), /Sohbet artık|Sunucunun adresi ne/);
    assert.equal((await cfg()).api.model, 'gemini-baska');
  });

  await t.test('“ses nedir?” ve “görsel modeli hangisi?” soru olarak cevaplanır, ayar değişmez', async () => {
    await answered('ses nedir?'); await answered('görsel modeli hangisi?');
    const c = await cfg(); assert.equal(c.media?.voice || '', ''); assert.equal(c.media?.image || '', '');
  });

  await t.test('“modeli sen seç” önerilen modeli seçer; “seç / değiştir” seçim kartını açar', async () => {
    await say('modeli sen seç'); await page.waitForFunction(() => window.defterApp.CFG.api.model === 'gemini-3.5-flash-lite', null, { timeout: 8000 });
    assert.match(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), /gemini-3\.5-flash-lite oldu/);
    for (const [x, re] of [['görsel modeli seç', /Görsel/], ['modeli hızlı olsun', /Sohbet/], ['ses modelini değiştir', /Ses/]]) {
      await say(x); await page.waitForFunction((s) => window.defterModels.inChat() && new RegExp(s).test(document.querySelector('#msgs .ccPick')?.innerText || ''), re.source, { timeout: 8000 });
      await say('kapat'); await page.waitForFunction(() => !document.querySelector('#msgs .ccPick'));
    }
    const c = await cfg(); assert.equal(c.api.model, 'gemini-3.5-flash-lite'); assert.equal(c.media?.image || '', ''); assert.equal(c.media?.tts || '', '');
  });
  assert.deepEqual(errs, []);
});
