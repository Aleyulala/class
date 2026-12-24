/* Kendiliğinden yap: açık istek sorulmadan başlar, soru cümlesi iş başlatmaz, veri ilk kez cihazdan çıkacaksa sorulur, kaynak yokken konu yeter.
   Uçtan uca, gerçek tarayıcı; ağ TEST TAKLİDİ (dışarı çıkılmaz). Kararların kendisi: tests/autopilot.test.mjs
   Çalıştırma:  node --test tests/e2e/auto.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/auto.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext, noAsk } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const opt = { skip: !pw && 'playwright yok', timeout: 200000 };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const QUIZ = JSON.stringify({ title: 'Mini quiz', questions: Array.from({ length: 6 }, (_, i) => ({ q: `Soru ${i + 1}?`, options: ['a', 'b', 'c', 'd'], answer: 0, explanation: 'Çünkü a.' })) });
const cfgOf = (o) => ({ api: { base: 'http://localhost:11434/v1', key: '', model: 'gemma3:1b', provider: 'ollama' }, engine: 'openai', ...o });

async function open(browser, base, cfg, { sources = [] } = {}) {
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((c) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify(c)); }, cfg);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const local = [], cloud = [];
  const answer = (r, box) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    const u = new URL(r.request().url()); let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch {}
    box.push({ path: u.pathname, text: JSON.stringify(b) });
    if (/generateContent/.test(u.pathname)) return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: PNG } }] } }] }) });
    if (/\/models$/.test(u.pathname)) return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: '{"data":[]}' });
    const text = /soru hazırla/.test(b.messages?.at(-1)?.content || '') ? QUIZ : `Cevap ${box.length}: tamam.`;
    return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] }) });
  };
  await ctx.route('http://localhost:11434/**', (r) => answer(r, local));
  await ctx.route('https://generativelanguage.googleapis.com/**', (r) => answer(r, cloud));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS|Access-Control|net::ERR|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Otomatik', quiet: true })); await page.waitForTimeout(300);
  for (const [a, b] of sources) await page.evaluate(([x, y]) => window.defterApp.addSource(x, y), [a, b]);
  if (sources.length) await page.waitForFunction(() => /Kaynak eklendi/.test(document.querySelector('#msgs')?.innerText || ''));
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const say = async (t) => { await page.fill('#q', t); await page.press('#q', 'Enter'); };
  const idle = () => page.waitForFunction(() => !window.defterApp.busy?.() && !document.querySelector('#msgs .mLiveSec'), null, { timeout: 15000 });
  const last = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
  const until = (re) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), re.source, { timeout: 15000 });
  const conf = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));
  const title = () => page.evaluate(() => [...document.querySelectorAll('#msgs .ccAsk .ccTitle')].at(-1)?.textContent || '');
  const waitTitle = (re) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs .ccAsk .ccTitle')].at(-1)?.textContent || ''), re.source, { timeout: 15000 });
  return { ctx, page, errs, local, cloud, say, idle, last, until, conf, title, waitTitle };
}

test('Kendiliğinden yap', opt, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());

  await t.test('açık istek kart açılmadan başlar; soru cümlesi iş başlatmaz', async () => {
    const A = await open(browser, base, cfgOf({}), { sources: [['Fotosentez notu', 'Fotosentez: bitkiler ışıkla glikoz üretir. Klorofil ışığı soğurur.']] });
    await A.say('quiz hazırla'); await noAsk(A.page); await A.until(/Mini quiz/); await A.idle();
    assert.match(A.local.at(-1).text, /bitkiler ışıkla glikoz/, 'kaynak modele gitti');
    assert.equal((await A.conf()).route, undefined, 'kendiliğinden seçim kullanıcının seçimi gibi kaydedilmez');
    let n = A.local.length;
    await A.say('ana fikir ne demek?'); await noAsk(A.page); await A.until(/Cevap \d+/); await A.idle();
    assert.equal(A.local.length, n + 1, 'bilgi sorusu sohbete gider'); assert.match(A.local.at(-1).text, /ana fikir ne demek/);
    n = A.local.length;
    await A.say('müzik yapabiliyor musun?'); await A.waitTitle(/Müzik ajanını çağırayım mı\?/);
    assert.equal(A.local.length, n, 'yetenek sorusu bir şey başlatmaz');
    await A.say('hayır'); await A.until(/Cevap \d+/); await A.idle();
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('kaynak yokken: konu yazıldıysa hemen, yazılmadıysa "Hangi konuda?"; kaynakta geçen konu kaynaktan', async () => {
    const A = await open(browser, base, cfgOf({}));
    await A.say('fotosentez hakkında quiz hazırla'); await noAsk(A.page); await A.until(/Mini quiz/); await A.idle();
    assert.match(A.local.at(-1).text, /Konu: fotosentez\./); assert.doesNotMatch(A.local.at(-1).text, /KAYNAKLAR/);
    assert.match(await A.last(), /Kaynak eklemedin: modelin genel bilgisiyle hazırlandı/);
    await A.say('zihin haritası çıkar'); await A.waitTitle(/Hangi konuda zihin haritası hazırlayayım\?/);
    const n = A.local.length;
    await A.say('koyu temaya geç'); await A.page.waitForFunction(() => document.documentElement.dataset.theme === 'dark' || document.documentElement.classList.contains('dark') || /Koyu/.test(document.querySelector('#msgs').innerText));
    assert.equal(A.local.length, n, 'başka bir komut konu sanılmaz');
    await A.say('quiz hazırla'); await A.waitTitle(/Hangi konuda quiz hazırlayayım\?/);
    await A.say('hücre solunumu'); await A.until(/Mini quiz/); await A.idle();
    assert.match(A.local.at(-1).text, /Konu: hücre solunumu\./);
    await A.page.evaluate(() => window.defterApp.addSource('Tarih notu', 'Osmanlı Devleti 1299 yılında kuruldu. Kurucusu Osman Bey kabul edilir.')); await A.page.waitForTimeout(700);
    await A.say('Osmanlı Devleti hakkında quiz hazırla'); await A.until(/Mini quiz/); await A.idle();
    assert.match(A.local.at(-1).text, /1299 yılında/, 'konu kaynakta geçiyorsa kaynağa dayanır'); assert.doesNotMatch(await A.last(), /genel bilgisiyle/);
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('"bunu özetle": son cevap özetlenir, kaynaklar değil', async () => {
    const A = await open(browser, base, cfgOf({}), { sources: [['Tarih notu', 'Osmanlı Devleti 1299 yılında kuruldu.']] });
    await A.say('merhaba, bana bir şey anlat'); await A.until(/Cevap \d+: tamam/); await A.idle(); const said = (await A.last()).match(/Cevap \d+: tamam/)[0];
    await A.say('bunu özetle'); await noAsk(A.page); await A.page.waitForTimeout(200); await A.idle();
    assert.match(A.local.at(-1).text, new RegExp(said)); assert.doesNotMatch(A.local.at(-1).text, /1299/);
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('sohbet cihazda, görsel çevrimiçi: ilk kez sorulur; onaydan sonra sorulmaz', async () => {
    const A = await open(browser, base, cfgOf({ api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: 'AIzaTEST_not_a_real_key_000000000000', model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: 'AIzaTEST_not_a_real_key_000000000000' } }));
    /* sohbet cihazda çalışıyormuş gibi: motor yerel, anahtar kayıtlı */
    await A.page.evaluate(() => window.defterApp.setEngine('wllama', 'Gemma 3 270M', 2048));
    await A.say('kedi resmi çiz'); await A.waitTitle(/Görsel ajanını çağırayım mı\?/);
    assert.match(await A.page.locator('#msgs .ccAsk').last().innerText(), /ilk kez cihazından çıkacak/); assert.equal(A.cloud.filter((x) => /generateContent/.test(x.path)).length, 0);
    await A.say('tamam'); await A.page.waitForFunction(() => document.querySelector('#msgs img[src^="data:image/png"], #msgs img[src^="blob:"]'), null, { timeout: 15000 }); await A.idle();
    assert.equal((await A.conf()).route?.image, 'ai', 'kullanıcının onayı hatırlanır');
    const n = A.cloud.filter((x) => /generateContent/.test(x.path)).length; assert.ok(n >= 1);
    await A.say('köpek resmi çiz'); await noAsk(A.page); await A.page.waitForTimeout(400); await A.idle();
    assert.ok(A.cloud.filter((x) => /generateContent/.test(x.path)).length > n, 'ikinci görsel sorulmadan başladı');
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('"işlerden önce sor" / "sormadan yap"; kart beklerken yazılan yarım yazı ve eklenen dosya kaybolmaz', async () => {
    const A = await open(browser, base, cfgOf({}), { sources: [['Not', 'Işık hem dalga hem parçacıktır.']] });
    await A.say('işlerden önce sor'); await A.until(/her işten önce sorarım/); assert.equal((await A.conf()).askFirst, true);
    await A.say('quiz hazırla'); await A.waitTitle(/Quiz ajanını çağırayım mı\?/);
    await A.page.fill('#q', 'yarım kalan yazı');
    await A.page.locator('.ccAsk button', { hasText: 'Tamam' }).click(); await A.until(/Mini quiz/); await A.idle();
    assert.equal(await A.page.inputValue('#q'), 'yarım kalan yazı'); await A.page.fill('#q', '');
    await A.say('sormadan yap'); await A.until(/sormadan yaparım/); assert.equal((await A.conf()).askFirst, false);
    const n = A.local.length; await A.say('quiz hazırla'); await noAsk(A.page); await A.page.waitForTimeout(300); await A.idle(); assert.equal(A.local.length, n + 1);
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });
});
