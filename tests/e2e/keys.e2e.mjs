/* API anahtarı: bölünerek ya da öneksiz yapıştırılan anahtar sohbete / modele / kayda gitmez, "silindi" denen anahtar bir daha kullanılmaz,
   sağlayıcının reddettiği anahtar kaydedilmez ve çalışan anahtar korunur. Ağa çıkılmaz: Gemini ve Groq taklit.
   Çalıştırma:  node --test tests/e2e/keys.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/keys.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone', SHOTS = process.env.E2E_SHOTS || '';
const OLD = 'AIzaSyOLDuU5pP1sS8eE3yY6iI2oO9aA4dD7gG0', NEW = 'AIzaSyNEWk4Pq7Lw2Rt9Xb3Vn6Mc8Zj1Hf5QMn', BAD = 'AIzaSyBADtT1rR2wW3qQ4vV5bB6nN7mM8kK9jJ0'; /* uydurma; ortak parçaları yok */
const GROQ = 'gsk_a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6', RAW = 'k9Qw3Er7Ty1Ui5Op8As2Df6Gh4Jk0Lz';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const json = (o, status = 200) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
const reply = (text) => json({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 9, completion_tokens: 3 } });
const geminiCfg = (key = OLD) => ({ engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: key } });
/* anahtarın 8 harflik her parçası aranır */
const bits = (k) => Array.from({ length: k.length - 7 }, (_, i) => k.slice(i, i + 8));

async function open(t, browser, base, cfg) {
  const ctx = await appContext(browser, { phone }); t.after(() => ctx.close());
  await ctx.addInitScript((c) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify(c)); }, cfg);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/^http:\/\/(localhost|127\.0\.0\.1):(11434|1234)\//, (r) => r.abort('failed'));
  const net = [], st = { hang: false, good: { gemini: [OLD, NEW], groq: [GROQ] } };
  const mock = (name) => async (r) => {
    const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    const auth = (q.headers().authorization || '').replace('Bearer ', ''), body = q.postData() || '', list = q.method() === 'GET';
    net.push({ name, list, auth, body, url: q.url() });
    if (list && st.hang) return; /* hiç cevap gelmez */
    if (!st.good[name].includes(auth)) return r.fulfill(json({ error: { message: 'API key not valid. Please pass a valid API key.' } }, name === 'gemini' ? 400 : 401));
    return r.fulfill(list ? json({ data: [{ id: 'm1' }, { id: 'm2' }] }) : reply(/Yalnız "tamam" yaz/.test(body) ? 'tamam' : `${name} cevabı burada.`));
  };
  await ctx.route('https://generativelanguage.googleapis.com/**', mock('gemini')); await ctx.route('https://api.groq.com/**', mock('groq'));
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Anahtar', quiet: true })); await page.waitForTimeout(300);
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const say = async (x) => { await page.fill('#q', x); await page.press('#q', 'Enter'); };
  const waitCard = (re, sel = '.ccKey') => page.waitForFunction(([s, src]) => new RegExp(src).test([...document.querySelectorAll(`#msgs ${s}`)].at(-1)?.innerText || ''), [sel, re.source], { timeout: 15000 });
  const waitLast = (re, ms = 15000) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), re.source, { timeout: ms });
  const cfgNow = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));
  /* anahtarın izi: ekran, IndexedDB'nin her deposu, ayarlar dışındaki localStorage ve giden istek gövdeleri / adresleri. Ayarlar ayrıca döner. */
  const trace = async (key) => {
    await page.waitForTimeout(500);
    const w = await page.evaluate(async () => {
      let idb = '';
      for (const d of await indexedDB.databases()) await new Promise((done) => { const o = indexedDB.open(d.name); o.onerror = done; o.onsuccess = async () => { const db = o.result; for (const s of db.objectStoreNames) await new Promise((ok) => { const g = db.transaction(s).objectStore(s).getAll(); g.onsuccess = () => { try { idb += JSON.stringify(g.result); } catch {} ok(); }; g.onerror = ok; }); db.close(); done(); }; });
      const ls = Object.entries({ ...localStorage });
      return { ekran: document.body.innerText + [...document.querySelectorAll('input:not([type=password]),textarea')].map((x) => x.value).join(' '), idb, depo: ls.filter(([k]) => k !== 'class-cfg').map((x) => x.join('=')).join('\n'), ayar: localStorage.getItem('class-cfg') || '' };
    });
    w.istek = net.map((x) => x.body + x.url).join('\n');
    return Object.entries(w).filter(([, v]) => bits(key).some((b) => v.includes(b))).map(([k]) => k);
  };
  return { ctx, page, net, st, errs, say, waitCard, waitLast, cfgNow, trace };
}

test('API anahtarı sızmaz, reddedilen kaydedilmez', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());

  await t.test('kutuya yazılıp gönderilmeyen anahtar taslakta kalmaz; düz yazının taslağı kalır', async (s) => {
    const A = await open(s, browser, base, geminiCfg()); await A.page.fill('#q', `anahtarım ${NEW}`); assert.ok(!(await A.trace(NEW)).includes('depo'));
    await A.page.fill('#q', 'yarım kalan sorum'); assert.ok(await A.page.evaluate(() => Object.entries({ ...localStorage }).some(([k, v]) => k.startsWith('class-draft:') && v === 'yarım kalan sorum')));
  });

  await t.test('ortasında boşluk olan anahtar kart beklerken sohbet kutusuna yapıştırılır: anahtar olur, iz bırakmaz', async (s) => {
    const A = await open(s, browser, base, geminiCfg());
    await A.say('gemini anahtarımı değiştir'); await A.waitCard(/Gemini anahtarını yapıştır/);
    const href = await A.page.locator('#msgs .ccKey a').first().getAttribute('href', { timeout: 2000 }).catch(() => '');
    await A.say(`${NEW.slice(0, 20)} ${NEW.slice(20)}`);
    await A.page.waitForTimeout(1200);
    assert.deepEqual((await A.trace(NEW)).filter((x) => x !== 'ayar'), [], 'ekranda, kayıtta ve istek gövdesinde yok');
    await A.waitCard(/zaten bir anahtar var/); await A.say('yerine');
    await A.waitLast(/Gemini anahtarı kaydedildi/);
    assert.equal((await A.cfgNow()).apiKeys.gemini, NEW, 'boşluk silinerek kaydedildi');
    assert.equal(href, 'https://aistudio.google.com/apikey', 'anahtarın alınacağı adres dokunulabilir');
    assert.deepEqual(A.errs, []);
  });

  await t.test('anahtar + söz: kart yeniden sorar, hiçbir şey gitmez ve kaydedilmez; sıradan soru sohbete gider', async (s) => {
    const A = await open(s, browser, base, geminiCfg());
    await A.say('gemini anahtarımı değiştir'); await A.waitCard(/Gemini anahtarını yapıştır/);
    await A.say(`${NEW.slice(0, 20)} ${NEW.slice(20)} bunu kaydet`);
    await A.waitCard(/Yalnız anahtarı yapıştır/);
    assert.deepEqual(await A.trace(NEW), []); assert.equal((await A.cfgNow()).apiKeys.gemini, OLD);
    await A.say('fotosentez nedir, kısaca anlat'); await A.waitLast(/gemini cevabı burada/);
    assert.match(A.net.at(-1).body, /fotosentez nedir/);
  });

  await t.test('kart açık değilken yapıştırılan, öneki tanınmayan anahtar da sohbete gitmez', async (s) => {
    const A = await open(s, browser, base, geminiCfg());
    await A.say(RAW); await A.page.waitForTimeout(1500);
    assert.deepEqual(await A.trace(RAW), []);
    await A.waitCard(/Hangi sağlayıcının anahtarını/);
    assert.equal(A.net.filter((x) => !x.list).length, 0, 'modele istek gitmedi');
  });

  await t.test('“silindi” denen anahtar yönlendirici kapanınca geri gelmez', async (s) => {
    const A = await open(s, browser, base, geminiCfg());
    const R = (re) => A.waitCard(re, '.ccRoute');
    await A.say('yönlendirici kur'); await R(/Hangi sağlayıcılar katılsın/); await A.say('devam'); await R(/Nasıl yönlendireyim/); await A.say('1'); await R(/Token tasarrufu/); await A.say('hafif');
    await R(/Sohbet yönlendiriciyle çalışsın mı/); await A.say('evet'); await A.waitLast(/Class yönlendirici açık/);
    await A.say('gemini anahtarımı sil'); await A.waitLast(/bu tarayıcıdan silindi/);
    assert.deepEqual(await A.trace(OLD), [], 'hiçbir yerde, ayarlarda da yok');
    const n = A.net.length;
    await A.say('yönlendiriciyi kapat'); await A.waitLast(/Yönlendirici kapandı/);
    await A.say('fotosentez nedir?'); await A.page.waitForTimeout(1500);
    assert.deepEqual(A.net.slice(n).filter((x) => x.auth === OLD), [], 'silinen anahtarla istek gitmez');
    assert.deepEqual(await A.trace(OLD), []);
  });

  await t.test('eski sürümden kalan kopya açılışta temizlenir', async (s) => {
    const A = await open(s, browser, base, { ...geminiCfg(), api: { base: 'class-router', key: '', model: 'auto', provider: 'router' }, apiKeys: {}, router: { route: 'auto', members: ['gemini'], configured: true, prev: { api: geminiCfg().api, engine: 'openai', kind: 'openai' } } });
    assert.deepEqual(await A.trace(OLD), []); assert.equal((await A.cfgNow()).router.prev.api.provider, 'gemini', 'dönülecek model unutulmaz');
  });

  await t.test('reddedilen anahtar kaydedilmez, eskisi durur; aynı kartta doğrusu istenir', async (s) => {
    const A = await open(s, browser, base, geminiCfg());
    await A.say('gemini anahtarımı değiştir'); await A.waitCard(/Gemini anahtarını yapıştır/);
    await A.say(BAD); await A.waitCard(/kabul etmedi/);
    if (SHOTS) await A.page.screenshot({ path: `${SHOTS}/anahtar-red-${phone ? 'telefon' : 'pc'}.png` });
    let c = await A.cfgNow(); assert.equal(c.apiKeys.gemini, OLD); assert.equal(c.api.key, OLD);
    assert.doesNotMatch(await A.page.textContent('#msgs'), /anahtarı kaydedildi|ile çalışıyor/);
    await A.page.fill('#msgs .ccKey input[type=password]', ` ${NEW.slice(0, 12)} ${NEW.slice(12)}\n`); await A.page.press('#msgs .ccKey input[type=password]', 'Enter');
    await A.waitCard(/zaten bir anahtar var/); await A.say('yerine'); await A.waitLast(/Gemini anahtarı kaydedildi/);
    c = await A.cfgNow(); assert.equal(c.apiKeys.gemini, NEW); assert.equal(c.api.key, NEW);
  });

  await t.test('ilk anahtar yanlışsa “zaten bir anahtar var” sorulmaz; vazgeçilen kart bir şey kaydetmez', async (s) => {
    const A = await open(s, browser, base, { engine: 'none' });
    await A.say('gemini anahtarımı kaydet'); await A.waitCard(/Gemini anahtarını yapıştır/);
    await A.say(BAD); await A.waitCard(/kabul etmedi/);
    await A.say(NEW); await A.waitLast(/Gemini anahtarı kaydedildi[\s\S]*Anahtar doğrulandı: 2 model/);
    assert.equal((await A.cfgNow()).api.key, NEW);
    A.st.hang = true;
    await A.say('groq anahtarımı kaydet'); await A.waitCard(/Groq anahtarını yapıştır/); await A.say(GROQ); await A.waitCard(/deneniyor/);
    await A.page.locator('#msgs .ccKey').last().getByRole('button', { name: 'Vazgeç' }).click(); await A.page.waitForTimeout(9500);
    assert.equal((await A.cfgNow()).apiKeys.groq, undefined);
  });

  await t.test('Gemini adımına yapıştırılan Groq anahtarı Groq’a kaydedilir', async (s) => {
    const A = await open(s, browser, base, geminiCfg());
    await A.say('gemini anahtarımı değiştir'); await A.waitCard(/Gemini anahtarını yapıştır/);
    await A.say(GROQ); await A.waitCard(/Sohbet de Groq ile çalışsın mı/); await A.say('hayır'); await A.waitLast(/Groq anahtarı kaydedildi[\s\S]*Yapıştırdığın anahtar Groq anahtarıydı/);
    const c = await A.cfgNow(); assert.equal(c.apiKeys.gemini, OLD); assert.equal(c.apiKeys.groq, GROQ); assert.equal(c.api.provider, 'gemini');
    assert.ok(!A.net.some((x) => x.name === 'gemini' && x.auth === GROQ), 'başka sağlayıcıya gönderilmedi');
  });

  await t.test('doğrulama hiç cevap vermezse kart takılmaz: ~10 saniyede kaydedilir ve denenemediği yazar', async (s) => {
    const A = await open(s, browser, base, { engine: 'none' }); A.st.hang = true;
    await A.say('gemini anahtarımı kaydet'); await A.waitCard(/Gemini anahtarını yapıştır/); await A.say(NEW);
    await A.waitLast(/Gemini anahtarı kaydedildi[\s\S]*denenemedi/, 13000);
    assert.equal((await A.cfgNow()).apiKeys.gemini, NEW);
  });
});
