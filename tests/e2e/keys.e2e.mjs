/* Sunucu anahtarı: bölünerek ya da öneksiz yapıştırılan anahtar sohbete / modele / kayda gitmez, "silindi" denen anahtar bir daha kullanılmaz,
   sunucunun reddettiği anahtar kaydedilmez ve çalışan anahtar korunur. İnternetteki servisin anahtarı hiç istenmez, yapıştırılırsa kalmaz. Ağa çıkılmaz: LM Studio taklit.
   Çalıştırma:  node --test tests/e2e/keys.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/keys.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone', SHOTS = process.env.E2E_SHOTS;
const OLD = 'AIzaSyOLDuU5pP1sS8eE3yY6iI2oO9aA4dD7gG0', NEW = 'AIzaSyNEWk4Pq7Lw2Rt9Xb3Vn6Mc8Zj1Hf5QMn', BAD = 'AIzaSyBADtT1rR2wW3qQ4vV5bB6nN7mM8kK9jJ0'; /* uydurma; ortak parçaları yok */
const RAW = 'k9Qw3Er7Ty1Ui5Op8As2Df6Gh4Jk0Lz';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const json = (o, status = 200) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
const reply = (text) => json({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 9, completion_tokens: 3 } });
const lmCfg = (key = OLD) => ({ engine: 'openai', api: { base: 'http://localhost:1234/v1', key, model: 'm1', provider: 'lmstudio' } });
const bits = (k) => Array.from({ length: k.length - 7 }, (_, i) => k.slice(i, i + 8));

async function open(t, browser, base, cfg) {
  const ctx = await appContext(browser, { phone }); t.after(() => ctx.close());
  await ctx.addInitScript((c) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify(c)); }, cfg);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const net = [], st = { hang: false, good: [OLD, NEW] }, log = [], all = []; /* net: sunucuya gidenler, all: hangi adrese olursa olsun bütün istekler */
  ctx.on('request', (r) => all.push(`${r.url()} ${r.postData() || ''}`));
  await ctx.route('http://localhost:1234/**', async (r) => {
    const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    const auth = (q.headers().authorization || '').replace('Bearer ', ''), body = q.postData() || '', list = q.method() === 'GET';
    net.push({ list, auth, body });
    if (list && st.hang) return;
    if (!st.good.includes(auth)) return r.fulfill(json({ error: { message: 'Incorrect API key provided' } }, 401));
    return r.fulfill(list ? json({ data: [{ id: 'm1' }, { id: 'm2' }] }) : reply('lm cevabı burada.'));
  });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => log.push(m.text()));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Anahtar', quiet: true })); await page.waitForTimeout(300);
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const say = async (x) => { await page.fill('#q', x); await page.press('#q', 'Enter'); };
  const waitCard = (re, sel = '.ccKey') => page.waitForFunction(([s, src]) => new RegExp(src).test([...document.querySelectorAll(`#msgs ${s}`)].at(-1)?.innerText || ''), [sel, re.source], { timeout: 15000 });
  const waitLast = (re, ms = 15000) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), re.source, { timeout: ms });
  const cfgNow = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));
  const trace = async (key) => {
    await page.waitForTimeout(500);
    const w = await page.evaluate(async () => {
      let idb = '';
      for (const d of await indexedDB.databases()) await new Promise((done) => { const o = indexedDB.open(d.name); o.onerror = done; o.onsuccess = async () => { const db = o.result; for (const s of db.objectStoreNames) await new Promise((ok) => { const g = db.transaction(s).objectStore(s).getAll(); g.onsuccess = () => { try { idb += JSON.stringify(g.result); } catch {} ok(); }; g.onerror = ok; }); db.close(); done(); }; });
      const ls = Object.entries({ ...localStorage });
      return { ekran: document.body.innerText + [...document.querySelectorAll('input:not([type=password]),textarea')].map((x) => x.value).join(' '), idb, depo: ls.filter(([k]) => k !== 'class-cfg').map((x) => x.join('=')).join('\n'), ayar: localStorage.getItem('class-cfg') || '' };
    });
    w.istek = all.join('\n'); w.konsol = log.join('\n');
    return Object.entries(w).filter(([, v]) => bits(key).some((b) => v.includes(b))).map(([k]) => k);
  };
  const last = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
  return { ctx, page, net, st, errs, say, waitCard, waitLast, last, cfgNow, trace };
}

test('Sunucu anahtarı sızmaz, reddedilen kaydedilmez', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());

  await t.test('kutuya yazılıp gönderilmeyen anahtar taslakta kalmaz; düz yazının taslağı kalır', async (s) => {
    const A = await open(s, browser, base, lmCfg()); await A.page.fill('#q', `anahtarım ${NEW}`); assert.ok(!(await A.trace(NEW)).includes('depo'));
    await A.page.fill('#q', 'yarım kalan sorum'); assert.ok(await A.page.evaluate(() => Object.entries({ ...localStorage }).some(([k, v]) => k.startsWith('class-draft:') && v === 'yarım kalan sorum')));
  });

  await t.test('ortasında boşluk olan anahtar kart beklerken sohbet kutusuna yapıştırılır: anahtar olur, iz bırakmaz', async (s) => {
    const A = await open(s, browser, base, lmCfg());
    await A.say('sunucu anahtarı kaydet'); await A.waitCard(/LM Studio anahtarını yapıştır/);
    await A.say(`${NEW.slice(0, 20)} ${NEW.slice(20)}`);
    await A.waitLast(/Sunucu anahtarı kaydedildi/);
    assert.deepEqual((await A.trace(NEW)).filter((x) => x !== 'ayar'), [], 'ekranda, kayıtta ve istek gövdesinde yok');
    assert.equal((await A.cfgNow()).api.key, NEW, 'boşluk silinerek kaydedildi'); assert.deepEqual(A.errs, []);
  });

  await t.test('anahtar + söz: kart yeniden sorar, hiçbir şey gitmez ve kaydedilmez; sıradan soru sohbete gider', async (s) => {
    const A = await open(s, browser, base, lmCfg());
    await A.say('sunucu anahtarı kaydet'); await A.waitCard(/LM Studio anahtarını yapıştır/);
    await A.say(`${NEW.slice(0, 20)} ${NEW.slice(20)} bunu kaydet`);
    await A.waitCard(/Yalnız anahtarı yapıştır/);
    assert.deepEqual(await A.trace(NEW), []); assert.equal((await A.cfgNow()).api.key, OLD);
    await A.say('fotosentez nedir, kısaca anlat'); await A.waitLast(/lm cevabı burada/);
    assert.match(A.net.at(-1).body, /fotosentez nedir/);
  });

  await t.test('kart açık değilken yapıştırılan, öneki tanınmayan anahtar da sohbete gitmez', async (s) => {
    const A = await open(s, browser, base, lmCfg());
    await A.say(RAW); await A.waitLast(/anahtar gerekmiyor\. Yazdığın anahtar sohbete yazılmadı ve kaydedilmedi\.[\s\S]*sunucu anahtarı kaydet/);
    assert.deepEqual(await A.trace(RAW), []);
    assert.equal(A.net.filter((x) => !x.list).length, 0, 'modele istek gitmedi');
  });

  await t.test('kısa sunucu anahtarı ve LM Studio anahtarı (sk-lm-…) komutla ya da tek başına yazılınca sohbete gitmez; onaylanınca kaydedilir', async (s) => {
    const LM = 'sk-lm-fuA8a3yg:u01ctkW1DlIF4IB0EGlH', A = await open(s, browser, base, lmCfg()); A.st.good.push('lms-abc12345', LM);
    for (const [x, k, ok] of [['sunucu anahtarı kaydet lms-abc12345', 'lms-abc12345', 'evet'], [LM, LM, 'tamam']]) {
      await A.say(x); await A.waitCard(/LM Studio anahtarını yapıştır[\s\S]*Mesajındaki anahtar sohbete yazılmadı, modele gönderilmedi\. Kaydetmek istersen onayla\./); assert.deepEqual(await A.trace(k), [], x); assert.notEqual((await A.cfgNow()).api.key, k, 'onaysız kaydedilmez');
      await A.say(ok); await A.waitLast(/Sunucu anahtarı kaydedildi/); assert.equal((await A.cfgNow()).api.key, k); assert.deepEqual((await A.trace(k)).filter((y) => y !== 'ayar'), []);
    }
    await A.say('sunucu anahtarı kaydet'); await A.waitCard(/LM Studio anahtarını yapıştır/); await A.say(OLD); await A.waitLast(/Sunucu anahtarı kaydedildi/); assert.equal((await A.cfgNow()).api.key, OLD);
    await A.say('sunucu anahtarı kaydet'); await A.waitCard(/LM Studio anahtarını yapıştır/); await A.say(LM); await A.page.waitForFunction((k) => JSON.parse(localStorage.getItem('class-cfg')).api.key === k, LM); assert.deepEqual((await A.trace(LM)).filter((y) => y !== 'ayar'), []);
    await A.say('cevap anahtarını sil'); await A.waitLast(/lm cevabı burada/); assert.equal((await A.cfgNow()).api.key, LM, 'başka bir anahtardan söz edince kayıtlı anahtar silinmez'); assert.deepEqual(A.errs, []);
  });

  await t.test('bağlantı kartı: LM Studio anahtarı (sk-lm-…) sohbet kutusundan verilir', async (s) => {
    const LM = 'sk-lm-fuA8a3yg:u01ctkW1DlIF4IB0EGlH', A = await open(s, browser, base, { engine: 'none' }); A.st.good.push(LM);
    await A.say('lm studio kullan'); await A.waitCard(/LM Studio anahtar istiyor/, '.ccProv'); await A.say(LM); await A.waitCard(/Hangi modelle çalışsın/, '.ccProv'); await A.say('1'); await A.waitLast(/Sohbet artık LM Studio · m1 ile çalışıyor/);
    assert.equal((await A.cfgNow()).api.key, LM); assert.deepEqual((await A.trace(LM)).filter((x) => x !== 'ayar'), []); assert.deepEqual(A.errs, []);
  });

  await t.test('sunucu gelen anahtarı hata yazısında yankılarsa ekranda görünmez', async (s) => {
    const A = await open(s, browser, base, lmCfg('evdeki-sunucu42')); await A.ctx.route('http://localhost:1234/v1/chat/completions', (r) => (r.request().method() === 'OPTIONS' ? r.fallback() : r.fulfill(json({ error: { message: 'rejected request, key evdeki-sunucu42 has no quota' } }, 500))));
    await A.say('fotosentez nedir?'); await A.page.waitForFunction(() => !document.querySelector('#msgs .msg.live') && document.querySelectorAll('#msgs .msg').length > 1); await A.page.waitForTimeout(500);
    assert.deepEqual((await A.trace('evdeki-sunucu42')).filter((x) => x !== 'ayar'), []); assert.deepEqual(A.errs, []);
  });

  await t.test('“anahtarımı sil” sonrası silinen anahtarla istek gitmez', async (s) => {
    const A = await open(s, browser, base, lmCfg());
    await A.say('fotosentez nedir?'); await A.waitLast(/lm cevabı burada/);
    await A.say('anahtarımı sil'); await A.waitLast(/LM Studio \(localhost:1234\) için kayıtlı anahtar silindi\. Kayıtlı anahtar yok\./);
    assert.deepEqual(await A.trace(OLD), [], 'hiçbir yerde, ayarlarda da yok');
    const n = A.net.length; await A.say('mitoz nedir?'); await A.page.waitForTimeout(1500);
    assert.ok(A.net.length > n); assert.deepEqual(A.net.slice(n).filter((x) => x.auth), [], 'silinen anahtarla istek gitmez');
    assert.match(await A.last(), /LM Studio anahtarı eksik ya da yanlış[\s\S]*sunucu anahtarı kaydet/); assert.deepEqual(await A.trace(OLD), []);
  });

  await t.test('eski sürümden kalan kopyalar açılışta temizlenir', async (s) => {
    const gem = { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: OLD, model: 'gemini-3.5-flash-lite', provider: 'gemini' };
    const A = await open(s, browser, base, { engine: 'openai', api: { base: 'class-router', key: '', model: 'auto', provider: 'router' }, apiKeys: { gemini: OLD }, keyPool: { gemini: [NEW] }, router: { route: 'auto', members: ['gemini'], configured: true, prev: { api: gem, engine: 'openai', kind: 'openai' } } });
    assert.deepEqual(await A.trace(OLD), []); assert.deepEqual(await A.trace(NEW), []); const c = await A.cfgNow(); assert.deepEqual([c.router, c.apiKeys, c.keyPool, c.api.base], [undefined, undefined, undefined, '']);
  });

  await t.test('reddedilen anahtar kaydedilmez, eskisi durur; aynı kartta doğrusu istenir', async (s) => {
    const A = await open(s, browser, base, lmCfg());
    await A.say('sunucu anahtarı kaydet'); await A.waitCard(/LM Studio anahtarını yapıştır/);
    await A.say(BAD); await A.waitCard(/kabul etmedi; kaydedilmedi/); assert.equal((await A.cfgNow()).api.key, OLD); assert.deepEqual((await A.trace(BAD)), []);
    if (SHOTS) await A.page.screenshot({ path: `${SHOTS}/anahtar-red-${phone ? 'telefon' : 'pc'}.png` });
    assert.doesNotMatch(await A.page.textContent('#msgs'), /anahtarı kaydedildi|ile çalışıyor/);
    await A.page.fill('#msgs .ccKey input[type=password]', ` ${NEW.slice(0, 12)} ${NEW.slice(12)}`); await A.page.press('#msgs .ccKey input[type=password]', 'Enter');
    await A.waitLast(/Sunucu anahtarı kaydedildi/); assert.equal((await A.cfgNow()).api.key, NEW); assert.deepEqual((await A.trace(NEW)).filter((x) => x !== 'ayar'), []);
  });

  await t.test('401 dönen sunucuda anahtar kartta sorulur; vazgeçilen kart bir şey kaydetmez', async (s) => {
    const A = await open(s, browser, base, { engine: 'none' });
    await A.say('lm studio kullan'); await A.waitCard(/LM Studio anahtar istiyor/, '.ccProv');
    await A.say(BAD); await A.waitCard(/Sunucu bu anahtarı kabul etmedi/, '.ccProv'); assert.ok(!(await A.cfgNow()).api?.key); assert.deepEqual(await A.trace(BAD), []);
    A.st.hang = true; await A.say(NEW); await A.waitCard(/aranıyor/, '.ccProv'); await A.page.locator('#msgs .ccProv').last().getByRole('button', { name: 'Vazgeç' }).click(); await A.page.waitForTimeout(9500);
    assert.ok(!(await A.cfgNow()).api?.key); assert.deepEqual(await A.trace(NEW), []);
    A.st.hang = false; await A.say('lm studio kullan'); await A.waitCard(/LM Studio anahtar istiyor/, '.ccProv'); await A.say(NEW); await A.waitCard(/Hangi modelle çalışsın/, '.ccProv'); await A.say('1'); await A.waitLast(/Sohbet artık LM Studio · m1 ile çalışıyor/);
    assert.equal((await A.cfgNow()).api.key, NEW); assert.deepEqual((await A.trace(NEW)).filter((x) => x !== 'ayar'), []); assert.deepEqual(A.errs, []);
  });

  await t.test('doğrulama hiç cevap vermezse kart takılmaz: ~10 saniyede kaydedilir ve denenemediği yazar', async (s) => {
    const A = await open(s, browser, base, lmCfg()); A.st.hang = true;
    await A.say('sunucu anahtarı kaydet'); await A.waitCard(/LM Studio anahtarını yapıştır/); await A.say(NEW);
    await A.waitLast(/Sunucu anahtarı kaydedildi[\s\S]*denenmedi/, 13000);
    assert.equal((await A.cfgNow()).api.key, NEW);
  });

  await t.test('internetteki servisin anahtarı istenmez; tek başına ya da söz içinde yapıştırılsa da kalmaz', async (s) => {
    const A = await open(s, browser, base, { engine: 'none' });
    for (const x of ['gemini anahtarımı kaydet', 'openai anahtarı', 'api anahtarımı kaydet']) { await A.say(x); await A.waitLast(/Class artık yalnız yerel modelle çalışıyor; anahtar gerekmiyor\.$/); }
    await A.say(NEW); await A.waitLast(/Yazdığın anahtar sohbete yazılmadı ve kaydedilmedi\./); assert.deepEqual(await A.trace(NEW), []);
    await A.say(`gemini anahtarım ${BAD.slice(0, 18)} ${BAD.slice(18)} bunu kaydeder misin`); await A.page.waitForTimeout(900); assert.match(await A.last(), /Yazdığın anahtar sohbete yazılmadı ve kaydedilmedi\./); assert.deepEqual(await A.trace(BAD), []);
    assert.equal(await A.page.locator('#msgs .ccKey, #msgs input[type=password]').count(), 0, 'anahtar kutusu açılmadı'); assert.deepEqual(A.net, []); assert.deepEqual(A.errs, []);
  });
});
