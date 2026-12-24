/* Jarvis: birleşik komutlar (plan kartı), Türkçe karaktersiz yazım, geri al, işlem geçmişi, hafıza ve modelin
   uygulamayı app_control aracıyla yönetmesi. Ağa çıkılmaz (Gemini taklit; sahte cevap kullanıcıya gösterilmez, yalnız testte).
   Çalıştırma:  node --test tests/e2e/jarvis.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/jarvis.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext, pickMenu, menuLabels } from './helpers.mjs';

const KEY = 'AIzaTEST_not_a_real_key_000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
const json = (o) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
const say = (text) => json({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] });
const tool = (command) => json({ choices: [{ index: 0, message: { role: 'assistant', content: null, tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'app_control', arguments: JSON.stringify({ command }) } }] }, finish_reason: 'tool_calls' }] });

test('Jarvis: plan kartı, geri al, hafıza ve modelin uygulamayı yönetmesi', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((k) => { localStorage.setItem('defter-theme', 'light'); localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: k, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: k } })); }, KEY);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const bodies = [];
  await ctx.route('https://generativelanguage.googleapis.com/**', (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    const b = JSON.parse(r.request().postData() || '{}'); bodies.push(b);
    const msgs = b.messages || []; const last = msgs.at(-1);
    if (last?.role === 'tool') return r.fulfill(say('Ekranı kararttım ve 2 saniye sonra su içmeni hatırlatacağım.'));
    if (/gözüm yoruldu/.test(String(last?.content))) return r.fulfill(tool('koyu temaya geç, 2 saniye sonra su içmeyi hatırlat'));
    if (/hepsini yap/.test(String(last?.content))) return r.fulfill(tool('dur ve yeni sohbet aç'));
    return r.fulfill(say('Fotosentez, bitkilerin ışıkla besin üretmesidir.'));
  });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterJarvis?.runPlan);
  await page.evaluate(() => window.defterApp.createNb('Jarvis denemesi')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  const timers = () => page.evaluate(() => window.defterJarvis.timers());
  const lastJarvis = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].filter((m) => /Jarvis/.test(m.querySelector('.mHd, header, .head')?.textContent || m.textContent)).at(-1)?.querySelector('.mBd')?.innerText || '');
  const send = async (q, done) => { const n = await page.evaluate(() => document.querySelectorAll('#msgs > .msg').length); await page.fill('#q', q); await page.press('#q', 'Enter'); await page.waitForFunction(done, n, { timeout: 15000 }); };

  /* 1) Türkçe karaktersiz, üç işlik cümle → plan kartında üç adım, hepsi yapıldı ve kontrol edildi */
  await send('koyu temaya gec, 3 saniye sonra cayi hatirlat ve yapılacaklara ekle: süt al', () => document.querySelectorAll('.jPlan .jp-ok').length === 3);
  const card = await page.evaluate(() => { const p = [...document.querySelectorAll('.jPlan')].at(-1); return { head: p.querySelector('.jpHead').innerText, rows: [...p.querySelectorAll('.jpList > li')].map((li) => li.className + ' | ' + li.querySelector('.jpTx > b').textContent) }; });
  assert.deepEqual(card.rows, ['jp-ok | Koyu temaya geç', 'jp-ok | 3 saniye sonra hatırlat (cayi)', 'jp-ok | Yapılacaklara ekle: süt al']);
  assert.match(card.head, /3 işin hepsi yapıldı\. .*olarak anladım\. Geri almak için “geri al” yaz\./);
  assert.equal(await theme(), 'dark'); assert.equal(await timers(), 1);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/jarvis-plan-${phone ? 'phone' : 'pc'}.png` });

  /* 2) üstteki ⋮ menüsünde Geri al → üç iş de geri alınır (tema, zamanlayıcı, madde); taslak yazı korunur */
  await page.fill('#q', 'yarım kalan taslak');
  await page.click('#moreBtn');
  assert.match(await page.getByRole('menuitem', { name: /^Geri al/ }).innerText(), /“koyu temaya gec/, 'ne geri alınacağı yazıyor');
  await pickMenu(page, 'Geri al');
  await page.waitForFunction(() => /Geri aldım/.test(document.querySelector('#msgs').innerText));
  assert.equal(await page.inputValue('#q'), 'yarım kalan taslak', 'yazı kutusundaki taslak silinmedi');
  assert.ok((await menuLabels(page)).includes('[kapalı] Geri al'), 'geri alınacak iş kalmadı');
  await page.fill('#q', '');
  assert.equal(await theme(), 'light'); assert.equal(await timers(), 0);
  await send('yapılacaklar', () => /liste boş/i.test([...document.querySelectorAll('.todoMsg')].at(-1)?.innerText || ''));

  /* 3) ⋮ → Son işlemler: işlem geçmişi, geri alınan iş işaretli */
  const items = await menuLabels(page);
  const k = items.indexOf('Yapılacaklar');
  assert.deepEqual(items.slice(k, k + 3), ['Yapılacaklar', 'Hafıza', 'Son işlemler']); assert.ok(items.includes('Neler yapabilirim?'), items.join(' / '));
  const first = await menuLabels(page, { first: true }); assert.ok(first.length <= 10, `ilk menü kısa (${first.join(' / ')})`); assert.ok(!first.includes('Hafıza'), 'az kullanılanlar “Diğer…” altında');
  await page.click('#moreBtn');
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/jarvis-more-${phone ? 'phone' : 'pc'}.png` });
  await pickMenu(page, 'Son işlemler');
  await page.waitForFunction(() => /Son yaptıklarım/.test(document.querySelector('#msgs').innerText));
  assert.match(await lastJarvis(), /✓ Koyu temaya geç, ✓ 3 saniye sonra hatırlat \(cayi\), ✓ Yapılacaklara ekle: süt al \(geri alındı\)/);

  /* 4) hafıza: model her mesajda görür; komut + soru: komut hemen, soru modele */
  await send('hatırla: en sevdiğim renk mavi', () => /Aklımda: “en sevdiğim renk mavi”/.test(document.querySelector('#msgs').innerText));
  const n0 = bodies.length;
  await send('koyu temaya geç ve bana fotosentezi anlat', () => /Fotosentez, bitkilerin/.test(document.querySelector('#msgs').innerText) && !document.querySelector('#msgs .live, #msgs .mLive'));
  assert.equal(await theme(), 'dark');
  const asked = bodies.slice(n0)[0];
  assert.equal(asked.messages.at(-1).content, 'bana fotosentezi anlat', 'modele yalnız soru kısmı gitti');
  assert.match(asked.messages[0].content, /HATIRLA[\s\S]*en sevdiğim renk mavi/, 'hafıza sistem notunda');
  assert.ok(asked.tools?.some((x) => x.function?.name === 'app_control'), 'model app_control aracını görüyor');

  /* 5) serbest cümle: model app_control ile iki iş yaptırır; adımlar cevabın üstünde görünür */
  await page.evaluate(() => window.defterApp.setTheme('light'));
  await send('gözüm yoruldu biraz, bir de su içmeyi unutuyorum', () => /Ekranı kararttım/.test(document.querySelector('#msgs').innerText) && !document.querySelector('#msgs .live, #msgs .mLive'));
  assert.equal(await theme(), 'dark'); assert.equal(await timers(), 1);
  const chips = await page.evaluate(() => [...document.querySelectorAll('#msgs .agStep')].map((x) => x.textContent));
  assert.ok(chips.includes('Koyu temaya geç') && chips.includes('2 saniye sonra hatırlat (su içmeyi)'), chips.join(' / '));
  await page.waitForFunction(() => /Süre doldu: 2 saniye \(su içmeyi\)/.test(document.querySelector('#msgs').innerText), null, { timeout: 6000 });
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/jarvis-model-${phone ? 'phone' : 'pc'}.png` });

  /* 6) model "dur" ya da "yeni sohbet" gibi kullanıcıya ait işleri yapamaz; hiçbir adım çalışmaz */
  const nb0 = bodies.length; const tm0 = await timers();
  await send('hepsini yap', (n) => document.querySelectorAll('#msgs > .msg').length > n + 1 && !document.querySelector('#msgs .live, #msgs .mLive'));
  for (let i = 0; i < 50 && !bodies.slice(nb0).some((b) => b.messages?.at(-1)?.role === 'tool'); i++) await page.waitForTimeout(100);
  const toolOut = bodies.slice(nb0).find((b) => b.messages?.at(-1)?.role === 'tool')?.messages.at(-1).content || '';
  assert.match(toolOut, /Bunu sen yapamazsın/); assert.match(toolOut, /Hiçbir adım yapılmadı/);
  assert.equal(await page.evaluate(() => document.querySelector('#msgs .jPlan') !== null), true, 'aynı sohbette kalındı (yeni sohbet açılmadı)');
  assert.equal(await timers(), tm0);

  assert.deepEqual(errs, []);
});
