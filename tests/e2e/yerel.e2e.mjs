/* Class yalnız yerel modelle çalışır: uçtan uca, gerçek tarayıcı. Model sunucuları, model dosyası ve eski kullanıcı profili taklittir (yerel-lib.mjs); anahtarlar uydurmadır.
   Çalıştırma:  node --test tests/e2e/yerel.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/yerel.e2e.mjs
   - 2.1.32'den kalan çevrimiçi ayar, anahtar ve yönlendirici kaydı silinir; bir kez söylenir; defterler ve sohbetler durur
   - çevrimiçi servis ve anahtar cümleleri kısa cevap alır; yapıştırılan anahtar hiçbir yerde kalmaz; "gemini nedir?" sorudur, modele gider
   - internetteki adres ve internette çalışan model reddedilir, istek gönderilmez; eski yedek bunları geri getirmez
   - ilk açılışta tek soru; onay verilmeden hiçbir şey inmez; "model indir" listeyi açar
   Ayrıca helpers.mjs guard(): bu testlerin tamamında bilinen çevrimiçi yapay zekâ servislerine istek giderse test kalır. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve } from './helpers.mjs';
import { phone, KEY, OLLAMA, LMSTUDIO, onOllama, fresh, json, mockHf, mockSrv, openRoom, requests, talk, traces } from './yerel-lib.mjs';

const GROQ = 'gsk_a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6', GROQ2 = 'gsk_Q9w8E7r6T5y4U3i2O1p0A9s8D7f6G5h4', OPENAI = 'sk-proj-Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z'; /* uydurma */
const NOTE = /Class artık yalnız yerel modelle çalışıyor\. Çevrimiçi yapay zekâ kaldırıldı; yazdıkların internetteki bir modele gönderilmez\./;
const NO_KEY = /Class artık yalnız yerel modelle çalışıyor; anahtar gerekmiyor\./, KEY_GONE = /anahtar gerekmiyor\. Yazdığın anahtar sohbete yazılmadı ve kaydedilmedi\./;
const NO_CLOUD = /Class artık yalnız yerel modelle çalışıyor; çevrimiçi yapay zekâya bağlanmaz\. Cihazında çalışacak bir model için “model seç” yaz\./;
const FAR = /Bu adres internette\. Class yalnız bu cihazdaki ya da kendi ağındaki modele bağlanır\./;
const GONE = ['apiKeys', 'keyPool', 'router', 'omniBase', 'route'];
/* 2.1.32'nin kaydettiği ayar */
const GEMINI = { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: KEY, model: 'gemini-3.5-flash-lite', provider: 'gemini' };
const ROUTER = { route: 'auto', members: ['gemini', 'groq'], save: 'light', combos: [{ name: 'Yedekli', strategy: 'priority', targets: [{ provider: 'gemini', model: 'gemini-3.5-flash-lite' }, { provider: 'groq', model: 'llama-3.1-8b-instant' }] }] };
const oldCfg = (o = {}) => ({ temperature: 0.7, sys: 'Kısa yaz.', enterSend: true, ctx: 8192, agent: true, engine: 'openai', api: GEMINI, media: { image: 'gemini-3.1-flash-image', tts: '', voice: 'Kore', voice2: '', stt: '' }, apiKeys: { gemini: KEY, groq: GROQ }, keyPool: { groq: [GROQ2] }, router: ROUTER, omniBase: 'http://localhost:20128/v1', route: { image: 'ai', text: 'ai' }, ...o });

test('Yalnız yerel model', { skip: !pw && 'playwright yok', timeout: 380000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const base = `http://127.0.0.1:${srv.address().port}`, url = base + '/index.html?nocoi';
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const times = (s, x) => s.split(x).length - 1, ready = (T) => T.page.waitForFunction(() => !document.querySelector('#msgs .msg.live') && document.getElementById('stop')?.hidden !== false);
  /* eski sürümün kaydı, uygulama açık değilken (aynı kökenden boş bir sayfada) bir kez yazılır */
  const plant = async (ctx, ls) => { await ctx.route('**/bos.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>boş</title>' })); const p = await ctx.newPage(); await p.goto(base + '/bos.html'); await p.evaluate((o) => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); }, ls); await p.close(); };

  await t.test('eski profil: anahtarlar ve çevrimiçi ayarlar silinir, bir kez söylenir; defterler, sohbetler ve öteki ayarlar durur', async () => {
    const ctx = await fresh(browser, { done: true, cfg: onOllama() }), all = requests(ctx), oll = await mockSrv(ctx, OLLAMA); let T = await openRoom(ctx, url);
    await T.say('Fotosentez nedir?'); await T.has(/ben yerel model/); await ready(T);
    const id = await T.page.evaluate(async () => { await window.defterApp.createNb({ title: 'Biyoloji', quiet: true }); return window.defterApp.current().id; }); if (phone) await T.page.evaluate(() => window.defterApp.setTab?.('chat'));
    await T.say('Hücre nedir?'); await T.has(/ben yerel model/); await ready(T); await T.page.waitForTimeout(500); await T.page.close();
    await plant(ctx, { 'class-cfg': JSON.stringify(oldCfg()), 'class-router-state': JSON.stringify({ use: { gemini: 4 }, last: KEY }), 'class-router-prices': '{"at":1}', 'class-task-cfg': '{"reviewer":"gpt-4o","compare":"gpt-4o-mini","testCommand":"npm test"}' });

    T = await openRoom(ctx, url); await T.has(NOTE); await T.shot('yerel-1-eski-profil');
    assert.match(await T.chat(), /Kayıtlı 3 API anahtarı bu tarayıcıdan silindi\./); assert.match(await T.chat(), /Sohbet için bir model gerekiyor: “model seç” yaz\./);
    const c = await T.cfg(); for (const k of GONE) assert.ok(!(k in c), k + ' ayarda kalmaz');
    assert.deepEqual([c.engine, c.api, c.media.image, c.media.voice], ['wllama', { base: '', key: '', model: '', provider: '' }, '', '']); assert.deepEqual([c.sys, c.temperature], ['Kısa yaz.', 0.7], 'öteki ayarlar durur');
    for (const k of [KEY, GROQ, GROQ2]) assert.deepEqual(await traces(T, k, all), [], 'anahtar hiçbir yerde kalmaz: ' + k.slice(0, 6));
    assert.equal(await T.page.evaluate(() => Object.keys(localStorage).filter((k) => /router|local-note/.test(k)).length), 0, 'yönlendirici kaydı ve bir kerelik not işareti silindi');
    assert.deepEqual(await T.page.evaluate(() => JSON.parse(localStorage.getItem('class-task-cfg'))), { reviewer: '', compare: '', testCommand: 'npm test' }, 'görevlerin eski çevrimiçi modeli de silinir');
    assert.match(await T.chat(), /Fotosentez nedir\?[\s\S]*ben yerel model/, 'eski sohbet durur');

    for (let i = 0; i < 2; i++) { await T.page.close(); T = await openRoom(ctx, url); await T.has(/Fotosentez nedir\?/); await T.page.waitForTimeout(700); assert.equal(times(await T.chat(), 'Çevrimiçi yapay zekâ kaldırıldı'), 1, 'not yinelenmez'); }
    await T.page.close(); T = await openRoom(ctx, url, id); await T.has(/Hücre nedir\?[\s\S]*ben yerel model/); await T.page.waitForTimeout(500); assert.doesNotMatch(await T.chat(), /Çevrimiçi yapay zekâ kaldırıldı/, 'öteki defterde yinelenmez');

    /* model yokken yazılan soru hiçbir yere gitmez: model listesi açılır */
    const n = oll.asked(), far = all.far().length; await T.say('merhaba'); await T.page.waitForSelector('#msgs .ccPick .msCard'); assert.equal(oll.asked(), n); assert.deepEqual(all.far().slice(far).filter((r) => r.how !== 'GET'), []); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('eski profil, yönlendirici açık: ondan önceki yerel model geri gelir ve sohbet onunla sürer', async () => {
    const ctx = await fresh(browser, { done: true }), all = requests(ctx), oll = await mockSrv(ctx, OLLAMA);
    await plant(ctx, { 'class-cfg': JSON.stringify(oldCfg({ api: { base: 'class://router', key: '', model: 'auto', provider: 'router' }, router: { ...ROUTER, prev: { engine: 'openai', api: { base: OLLAMA + '/v1', model: 'gemma3:1b', provider: 'ollama' } } } })) });
    const T = await openRoom(ctx, url); await T.has(NOTE); assert.doesNotMatch(await T.chat(), /bir model gerekiyor/, 'yerel model var');
    await T.page.waitForFunction(() => window.defterApp.engine.kind === 'openai'); assert.equal(await T.page.evaluate(() => window.defterApp.engine.label), 'Ollama · gemma3:1b');
    await T.say('merhaba'); await T.has(/ben yerel model/); assert.equal(oll.asked(), 1); assert.ok(oll.seen.every((x) => !x.auth)); assert.deepEqual(await traces(T, KEY, all), []); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('Ollama’da internette çalışan model seçiliymiş: bir kez söylenir, o modele istek gitmez; “modelleri listele” yerel olanları gösterir', async () => {
    const ctx = await fresh(browser, { done: true, cfg: { engine: 'openai', api: { base: OLLAMA + '/v1', key: '', model: 'gpt-oss:120b-cloud', provider: 'ollama' } } }), oll = await mockSrv(ctx, OLLAMA, { models: ['gpt-oss:120b-cloud', 'gemma3:1b', 'qwen2.5:3b'], needModel: true });
    let T = await openRoom(ctx, url); await T.has(NOTE); assert.doesNotMatch(await T.chat(), /API anahtarı/, 'silinen anahtar yoksa anahtardan söz edilmez'); assert.deepEqual((await T.cfg()).api, { base: OLLAMA + '/v1', key: '', model: '', provider: 'ollama' });
    await T.cmd('merhaba', /Sohbete “modelleri listele” yaz, listeden birini seç\./); await ready(T);
    await T.say('modelleri listele'); await T.page.waitForSelector('#msgs .ccModels .ccOpt'); assert.doesNotMatch(await T.card('.ccModels'), /cloud/i); await T.page.locator('#msgs .ccModels .ccOpt', { hasText: 'gemma3:1b' }).click(); await T.has(/Sohbet modeli gemma3:1b oldu/);
    await T.cmd('merhaba', /ben yerel model/); assert.ok(!oll.seen.some((x) => /gpt-oss/.test(x.body)), 'internette çalışan modele hiç sorulmadı');
    await T.page.close(); T = await openRoom(ctx, url); await T.page.waitForTimeout(700); assert.equal(times(await T.chat(), 'Çevrimiçi yapay zekâ kaldırıldı'), 1); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('Ollama’da adı değiştirilmiş internet modeli: seçili gelse de soru gönderilmez, listede yoktur, adıyla da seçilmez', async () => {
    const ctx = await fresh(browser, { done: true, cfg: { engine: 'openai', api: { base: OLLAMA + '/v1', key: '', model: 'asistanim', provider: 'ollama' } } }), oll = await mockSrv(ctx, OLLAMA, { models: ['asistanim:latest', 'gemma3:1b', 'qwen2.5:3b'], remote: ['asistanim:latest'] }), T = await openRoom(ctx, url);
    await T.page.waitForFunction(() => window.defterApp.engine.kind === 'openai'); await T.cmd('merhaba', /“asistanim” internette çalışan bir model/); await ready(T); assert.equal(oll.asked(), 0, 'soru gönderilmedi'); await T.shot('yerel-8-ad-degismis');
    await T.cmd('modeli asistanim yap', /“asistanim[^”]*” internette çalışan bir model/); await T.say('modelleri listele'); await T.page.waitForSelector('#msgs .ccModels .ccOpt'); assert.doesNotMatch(await T.card('.ccModels'), /asistanim/);
    await T.cmd('qwen kullan', /Sohbet modeli qwen2\.5:3b oldu \(Ollama\)\./); const tags = () => oll.seen.filter((x) => x.path === '/api/tags').length, n = tags();
    for (const s of ['merhaba', 'nasılsın']) { await T.cmd(s, /ben yerel model/); await ready(T); } assert.equal(oll.asked(), 2); assert.equal(tags(), n, 'her mesajda yeniden sorulmaz'); assert.deepEqual(oll.seen.filter((x) => x.body).map((x) => JSON.parse(x.body).model), ['qwen2.5:3b', 'qwen2.5:3b']); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('“gemma 3 1b indir” boyutuyla sorar, “class sunucusuna geç” ve “demo kipi” cevapsız kalmaz; kart beklerken “ilk çağ” seçenek sayılmaz', async () => {
    const ctx = await fresh(browser, { done: true }), hf = await mockHf(ctx), T = await openRoom(ctx, url), kart = () => T.page.waitForSelector('#msgs .ccPick .msCard');
    await T.say('gemma 3 1b indir'); await T.has(/Gemma 3 1B[\s\S]*≈750 MB · bir kez iner, sonra internetsiz çalışır\. İndireyim mi\?/); await T.shot('yerel-9-adiyla'); await T.say('şimdi değil'); await T.page.waitForTimeout(400); assert.equal(hf.hits, 0, 'onaysız inmez');
    await T.say('deepseek kullan'); await T.has(/“deepseek” adında bir model bulamadım; aşağıdaki listeden seç\./); await kart();
    for (const s of ['ilk çağ', 'ikinci mahmut', 'üçüncü selim']) { await T.say(s); await T.page.waitForTimeout(500); assert.equal(hf.hits, 0, s); assert.equal(await T.page.evaluate(() => window.defterApp.downloads.list().length), 0, s); }
    await T.page.fill('#q', ''); await T.page.evaluate(() => window.defterModels.close());
    await T.cmd('class sunucusuna geç', /Class sunucusu bağlı değil\. Başlatıcının açık olduğuna bak, sonra yeniden dene\. Ollama ya da LM Studio için “sunucu seç” yaz\./);
    await T.cmd('sunucu anahtarı kaydet lms-abc12345', /Önce bilgisayarındaki sunucuyu bağla: “sunucu seç” yaz\. Sunucu anahtar isterse aynı kartta sorarım\. Yazdığın anahtar sohbete yazılmadı ve kaydedilmedi\./); assert.deepEqual(await traces(T, 'lms-abc12345'), []);
    await T.cmd('demo kipi', /Demo kipi açıldı: cevaplar örnektir, model çalışmaz\. Gerçek cevap için “model seç” yaz\./); assert.equal(await T.page.evaluate(() => window.defterApp.engine.kind), 'demo');
    assert.equal(hf.hits, 0); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('çevrimiçi servis ve anahtar cümleleri kısa cevap alır, modele gitmez; “gemini nedir?” sorudur, modele gider', async () => {
    const ctx = await fresh(browser, { done: true, cfg: onOllama() }), all = requests(ctx), oll = await mockSrv(ctx, OLLAMA), T = await openRoom(ctx, url); await T.page.waitForFunction(() => window.defterApp.engine.kind === 'openai');
    const was = JSON.stringify(await T.cfg());
    for (const s of ['gemini anahtarımı kaydet', 'api anahtarımı kaydet', 'openai anahtarı']) { await T.cmd(s, NO_KEY); assert.equal(await T.count('.ccCard'), 0, s + ': kart açılmaz'); }
    for (const s of ['sağlayıcıyı openrouter yap', "gemini'ye geç", 'yapay zekâ ile devam et', 'çevrimiçine geç', 'omniroute kullan']) { await T.cmd(s, NO_CLOUD); assert.equal(await T.count('.ccCard'), 0, s + ': kart açılmaz'); }
    await T.cmd('yerel modele geç', /Zaten yerel: sohbet Ollama · gemma3:1b ile çalışıyor; yazdıkların internetteki bir modele gitmez\./); await T.shot('yerel-2-cumleler');
    assert.equal(oll.asked(), 0, 'komutlar modele gitmez'); assert.equal(JSON.stringify(await T.cfg()), was, 'ayar değişmez');
    let n = 0; for (const s of ['gemini nedir?', 'openai ne iş yapar?']) { await T.cmd(s, /ben yerel model/); await ready(T); assert.equal(oll.asked(), ++n, s + ' bir kez sorulur'); assert.ok(JSON.parse(oll.seen.at(-1).body).messages.at(-1).content.includes(s)); }
    assert.deepEqual(all.far().filter((r) => r.how !== 'GET'), []); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('yapıştırılan anahtar: kutuda, taslakta, sohbette, kayıtta, istekte ve konsolda iz bırakmaz', async () => {
    const ctx = await fresh(browser, { done: true, cfg: onOllama() }), all = requests(ctx), oll = await mockSrv(ctx, OLLAMA); let T = await openRoom(ctx, url); await T.page.waitForFunction(() => window.defterApp.engine.kind === 'openai');
    const paste = async (s) => { await T.page.evaluate((x) => navigator.clipboard.writeText(x), s); await T.page.click('#q'); await T.page.keyboard.press('Control+V'); await T.page.waitForFunction((x) => document.getElementById('q').value.includes(x.trim().slice(0, 12)), s); };
    await paste(KEY); await T.page.waitForTimeout(1200); assert.deepEqual((await traces(T, KEY, all)).filter((x) => x !== 'alan:q'), [], 'gönderilmemiş anahtar yalnız kutuda durur, taslağa yazılmaz');
    await T.page.reload(); await T.page.waitForFunction(() => window.defterApp?.room); await T.page.evaluate(() => window.defterApp.room()); await T.page.waitForSelector('#q'); await T.page.waitForTimeout(500); assert.equal(await T.page.inputValue('#q'), '', 'yenileyince geri gelmez');
    await T.page.fill('#q', 'yarım kalan sorum'); await T.page.waitForTimeout(1000); assert.match(await T.page.evaluate(() => JSON.stringify({ ...localStorage })), /yarım kalan sorum/, 'denetim: olağan yazı taslakta durur'); await T.page.fill('#q', '');
    await paste(KEY); await T.page.keyboard.press('Enter'); await T.lastHas(KEY_GONE); assert.equal(await T.page.inputValue('#q'), ''); await T.shot('yerel-3-anahtar');
    for (const [s, k] of [[`gemini anahtarım ${KEY} bunu kaydet`, KEY], [`openai anahtarım ${OPENAI} kaydet`, OPENAI], [GROQ, GROQ]]) { await T.cmd(s, KEY_GONE); assert.equal(await T.page.inputValue('#q'), ''); assert.deepEqual(await traces(T, k, all), [], s.slice(0, 14)); }
    assert.match(await T.page.evaluate((k) => window.defterApp.submitText(k, { voice: true }), KEY), KEY_GONE, 'sesli yol da aynı'); await T.page.waitForTimeout(900);
    assert.deepEqual(await traces(T, KEY, all), []); assert.equal(oll.asked(), 0, 'modele hiçbir şey gitmedi'); assert.ok(!JSON.stringify(await T.page.evaluate(() => window.defterApp.exportAll())).includes(KEY.slice(4, 16)), 'yedekte de yok');
    /* aramanın kendisi sınanır: bile bile bırakılan izler bulunur */
    await T.page.evaluate(async (k) => { localStorage.setItem('deneme', k); await window.defterApp.db.put('kv', { key: 'deneme', value: [{ x: 'a' + k }] }); document.getElementById('q').value = k; console.log(k); }, KEY);
    assert.deepEqual((await traces(T, KEY, [{ url: 'http://x/', body: KEY }])).sort(), ['alan:q', 'idb:kv', 'istek', 'konsol', 'localStorage:deneme']); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('internetteki adres: sunucu kartı ve komut reddeder, hiçbir istek gitmez; kendi ağındaki adres bağlanır', async () => {
    const ctx = await fresh(browser, { done: true, cfg: onOllama() }), all = requests(ctx); await mockSrv(ctx, OLLAMA); const lan = await mockSrv(ctx, 'http://192.168.1.7:8080', { models: ['mistral-7b', 'gpt-oss:120b-cloud'] }), T = await openRoom(ctx, url); await T.page.waitForFunction(() => window.defterApp.engine.kind === 'openai');
    const was = JSON.stringify(await T.cfg()), hosts = ['openrouter.ai', '8.8.8.8', 'model.ornek.com', 'site.ornek.net', 'ollama.com', '20128'];
    await T.say('sunucu seç'); await T.title('.ccProv', /^Bilgisayarındaki sunucu$/);
    for (const s of ['https://openrouter.ai/api/v1', 'http://8.8.8.8:11434', 'model.ornek.com:8080', 'http://192.168.1.5@site.ornek.net/v1', 'http://localhost:20128/v1']) {
      await T.say(s); await T.title('.ccProv', /^Sunucunun adresi ne\?$/); await T.lastHas(FAR); assert.equal(await T.page.inputValue('#q'), '', 'adres sohbete gitmez'); assert.deepEqual(await T.done('.ccProv'), [], 'reddedilen adres ✓ olmaz');
    }
    await T.shot('yerel-4-adres'); assert.equal(JSON.stringify(await T.cfg()), was, 'ayar değişmez');
    await T.say('192.168.1.7:8080'); await T.has(/Sohbet artık Yerel sunucu · mistral-7b ile çalışıyor/); assert.deepEqual((await T.cfg()).api, { base: 'http://192.168.1.7:8080/v1', key: '', model: 'mistral-7b', provider: 'other' }, 'internette çalışan “-cloud” model önerilmez, tek yerel model seçilir');
    for (const s of ['ollama adresini https://ollama.com yap', 'lm studio adresini http://8.8.8.8:1234 yap']) await T.cmd(s, FAR); assert.equal((await T.cfg()).api.base, 'http://192.168.1.7:8080/v1');
    await T.cmd('modeli gpt-oss:120b-cloud yap', /internet/); assert.equal((await T.cfg()).api.model, 'mistral-7b');
    await T.say('merhaba'); await T.has(/ben yerel model/); assert.equal(lan.asked(), 1); assert.equal(JSON.parse(lan.seen.at(-1).body).model, 'mistral-7b');
    assert.deepEqual(all.filter((r) => hosts.some((h) => r.url.split('/')[2]?.includes(h))), [], 'reddedilen adreslere hiç istek gitmedi'); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('ilk açılış: tek soru, cihaza uygun model; onay verilmeden hiçbir şey inmez, “evet” başlatır', async () => {
    const ctx = await fresh(browser, { install: true }), all = requests(ctx), hf = await mockHf(ctx, { slow: 200 }), T = talk(await ctx.newPage()), { page } = T; await page.goto(url);
    await T.title('.ccOnb', /^Sana uygun model$/, 20000); await T.has(phone ? /Gemma 3 270M · ≈240 MB\. İndireyim mi\?/ : /Gemma 3 1B · ≈750 MB\. İndireyim mi\?/); await page.waitForTimeout(2500); await T.shot('yerel-5-ilk-acilis');
    assert.equal(await T.count('.ccCard'), 1, 'tek soru kartı'); assert.equal(await page.locator('dialog[open], .sheetWrap').count(), 0, 'pencere yok'); assert.doesNotMatch(await T.card('.ccOnb'), /anahtar|API|sağlayıcı|Gemini|çevrimiçi|ajan/i);
    for (const s of ['bu ne işe yarıyor', 'hangisi daha iyi', 'ilk insan', 'ilk çağ', 'birinci selim', 'ikinci mahmut', 'altıncı his']) { await T.say(s); await page.waitForTimeout(500); } await page.fill('#q', ''); assert.equal(await T.count('.ccOnb'), 1); assert.equal(hf.hits, 0, 'onaysız indirme yok'); assert.equal(await page.evaluate(() => window.defterApp.downloads.list().length), 0);
    assert.deepEqual(all.far().filter((r) => r.how !== 'GET'), [], 'dışarı bir şey gönderilmez');
    await T.say('evet'); await T.title('.ccOnb', /hazırlanıyor$/); await T.has(/Hazırsın\./, 60000); assert.ok(hf.hits > 0); assert.match(await page.evaluate(() => window.defterApp.engine.label), phone ? /Gemma 3 270M/ : /Gemma 3 1B/); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('Class sunucusunda internette çalışan model seçiliyse sohbet gönderilmez, ne yapılacağı yazar; yerel modele dönünce çalışır', async () => {
    const st = { chats: 0, status: 200, settings: { model: '/models/gemma-3-4b-it-Q4_K_M.gguf', isCloud: false } };
    const ctx = await fresh(browser, { done: true, cfg: { engine: 'server' }, api: {
      '/api/health': (r) => r.fulfill(json({ ok: true, build: 'test', checks: [] })),
      '/api/llm/status': (r) => r.fulfill(json({ ok: true, ready: true, running: true, settings: st.settings }, st.status)),
      '/api/llm/models': (r) => r.fulfill(json({ ok: true, models: [{ filename: 'cloud:gemini:gemini-3.5-flash-lite', name: 'Gemini', isCloud: true }, { filename: 'gemma-3-4b-it-Q4_K_M.gguf', name: 'gemma-3-4b-it-Q4_K_M.gguf', sizeBytes: 2.5e9, size: '2.3 GB' }] })),
      '/api/llm/chat': (r) => { st.chats++; return r.fulfill({ status: 200, contentType: 'text/event-stream', body: `data: ${JSON.stringify({ choices: [{ delta: { content: 'Class sunucusundan merhaba.' } }] })}\n\ndata: [DONE]\n\n` }); },
    } }); const T = await openRoom(ctx, url); await T.page.waitForFunction(() => window.defterApp.engine.kind === 'server');
    await T.say('merhaba'); await T.has(/Class sunucusundan merhaba/); await ready(T); assert.equal(st.chats, 1, 'denetim: yerel modelle sohbet çalışır');
    /* sunucunun modeli bu sırada başka bir yerden değiştirildi */
    for (const s of [{ model: 'cloud:gemini:gemini-3.5-flash-lite', isCloud: true }, { model: 'glm-4.6:cloud' }]) {
      st.settings = s; await T.cmd('nasılsın', /sunucuda internette çalışan bir model seçili, istek gönderilmedi\. “model seç” yazıp yerel bir model seç\./); await ready(T); assert.equal(st.chats, 1, 'sohbet isteği gitmedi: ' + s.model);
    }
    await T.shot('yerel-6-sunucu'); st.status = 500; await T.say('orada mısın'); await ready(T); await T.page.waitForTimeout(400); assert.equal(st.chats, 1, 'hangi model olduğu öğrenilemezse de gönderilmez');
    st.status = 200; st.settings = { model: '/models/gemma-3-4b-it-Q4_K_M.gguf', isCloud: false }; await T.say('merhaba yeniden'); await ready(T); assert.equal(st.chats, 2);
    /* sayfa açılırken bulut modeli seçiliyse sunucuya bağlanılmaz */
    st.settings = { model: 'cloud:gemini:gemini-3.5-flash-lite', isCloud: true }; await T.page.close(); const B = await openRoom(ctx, url); await B.page.waitForTimeout(1500); assert.equal(await B.page.evaluate(() => window.defterApp.engine.kind), 'none');
    await B.say('merhaba'); await B.page.waitForSelector('#msgs .ccPick .msCard'); assert.equal(await B.page.locator('#msgs .ccPick .msCard').first().getAttribute('data-key'), 'server:gemma-3-4b-it-Q4_K_M.gguf', 'sunucuda yüklü model indirilecek olanlardan önce'); await B.shot('yerel-10-sunucu-listede'); await B.say('hepsi'); await B.has(/Bütün modeller \(\d+\):/); assert.doesNotMatch(await B.page.locator('#msgs .ccPick').innerText(), /gemini/i); await B.page.fill('#msgs .ccPick .msQ', 'sunucusunda gguf');
    assert.deepEqual(await B.page.$$eval('#msgs .ccPick .msCard', (a) => a.map((x) => x.dataset.key)), ['server:gemma-3-4b-it-Q4_K_M.gguf'], 'sunucunun yerel modeli listede, bulut modeli değil'); assert.equal(st.chats, 2);
    /* "class sunucusuna geç": yerel model yeniden seçilince */
    st.settings = { model: '/models/gemma-3-4b-it-Q4_K_M.gguf', isCloud: false }; await B.page.evaluate(() => window.defterModels.close()); await B.cmd('class sunucusuna geç', /Sohbet artık Class sunucusu · gemma-3-4b-it-Q4_K_M ile çalışıyor\./); await B.cmd('class sunucusu', /Zaten Class sunucusundasın: Class sunucusu · gemma-3-4b-it-Q4_K_M\./); await B.cmd('merhaba', /Class sunucusundan merhaba/); assert.equal(st.chats, 3); assert.deepEqual([...T.errs, ...B.errs], []); await ctx.close();
  });

  await t.test('Class sunucusuna eski sürümün yazdığı çevrimiçi anahtarlar silinir ve söylenir; Hugging Face anahtarı kalır; tarayıcı modelli yedek çalışan sunucu bağlantısını silmez', async () => {
    const K = { keys: { gemini: 'AIza…gizli', groq: 'gsk_…gizli' }, posts: [], hfDel: 0 };
    const ctx = await fresh(browser, { done: true, cfg: onOllama(), api: {
      '/api/health': (r) => r.fulfill(json({ ok: true, build: 'test', checks: [] })), '/api/hf-token': (r) => { if (r.request().method() === 'DELETE') K.hfDel++; return r.fulfill(json({ ok: true, hasToken: true })); },
      '/api/providers/config': (r) => { if (r.request().method() === 'POST') { K.posts.push(r.request().postData()); K.keys = JSON.parse(r.request().postData()).keys; } return r.fulfill(json({ ok: true, keys: K.keys, customModels: {} })); } } });
    await mockSrv(ctx, OLLAMA); const T = await openRoom(ctx, url); await T.has(/Class sunucusunda kayıtlı 2 eski çevrimiçi API anahtarı da silindi/); assert.deepEqual(K.posts, ['{"keys":{}}']); assert.equal(K.hfDel, 0);
    K.keys = { openai: 'sk-…' }; await T.cmd('anahtarımı sil', /Class sunucusunda kalan 1 eski çevrimiçi anahtar silindi/); assert.deepEqual(K.keys, {});
    await T.page.evaluate(() => window.defterApp.importAll(JSON.stringify({ app: 'Class', version: 1, at: new Date().toISOString(), settings: { sys: 'Telefondan.', engine: 'wllama', api: { base: '', model: '', provider: '' } }, notebooks: [], sources: [], notes: [], outputs: [], kv: [] })));
    const c = await T.cfg(); assert.equal(c.engine, 'openai'); assert.equal(c.api.base, OLLAMA + '/v1'); assert.equal(c.api.model, 'gemma3:1b'); assert.equal(c.sys, 'Telefondan.'); assert.deepEqual(T.errs, []); await ctx.close();
  });
  await t.test('mikrofon: ses tarayıcının internetteki hizmetine gidecekse ilk seferinde söylenir, “Kabul et ve konuş” ile başlar; cihazda çalışabiliyorsa sorulmaz', async () => {
    for (const local of [false, true]) {
      const ctx = await fresh(browser, { done: true, cfg: onOllama() }); await mockSrv(ctx, OLLAMA);
      await ctx.addInitScript((yerel) => { localStorage.setItem('class-speech-ok', '1'); /* eski sürüm soruyu gösterince yazardı: onay değildir */ window.__ses = []; const C = class { start() { window.__ses.push(!!this.processLocally); } stop() { this.onend?.(); } abort() { this.onend?.(); } }; if (yerel) C.available = async () => 'available'; window.SpeechRecognition = window.webkitSpeechRecognition = C; }, local);
      const T = await openRoom(ctx, url), bar = () => T.page.locator('.vcBar').innerText(), ses = () => T.page.evaluate(() => window.__ses); const satir = async () => { await T.page.click('#plusBtn'); await T.page.click('#micBtn'); await T.page.waitForTimeout(500); }, go = T.page.locator('.vcBar .vcGo'), alt = () => T.page.locator('#micBtn small').textContent(); await satir();
      if (!local) { assert.deepEqual(await ses(), [], 'önce söylenir'); assert.match(await bar(), /internetteki konuşma hizmetine gider[\s\S]*Kabul et ve konuş/); await T.shot('yerel-12-mikrofon');
        /* + satırına yeniden dokunmak ya da Kapat onay sayılmaz: yine sorulur, ses gitmez */ await satir(); assert.deepEqual(await ses(), []); await T.page.click('.vcBar .vcOff'); assert.equal(await T.page.locator('.vcBar').isVisible(), false); await satir(); assert.deepEqual(await ses(), []); assert.equal(await go.innerText(), 'Kabul et ve konuş');
        if (phone) { const r = await go.boundingBox(), o = await T.page.locator('.vcBar .vcOff').boundingBox(); assert.ok(r.height >= 44 && o.height >= 44, 'parmakla basılır'); } await go.click(); await T.page.waitForTimeout(500); }
      assert.equal(await go.isVisible(), false); assert.match(await alt(), /Açık · kapatmak için dokun/);
      assert.deepEqual(await ses(), [local]); await satir(); assert.equal(await T.page.locator('.vcBar').isVisible(), false, '+ satırı açık sohbeti kapatır'); assert.match(await alt(), /Konuş, sesli cevap al/); assert.deepEqual(T.errs, []); await ctx.close();
    }
  });
  await t.test('kamera açıkken konuşma onayı: “Kabul et ve konuş” kamera kutusunun altında kalmaz', async () => {
    const ctx = await fresh(browser, { done: true, cfg: onOllama() }); await mockSrv(ctx, OLLAMA);
    await ctx.addInitScript(() => { window.__ses = 0; window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__ses++; } stop() { this.onend?.(); } abort() { this.onend?.(); } }; const c = document.createElement('canvas'); c.width = 320; c.height = 240; let n = 0; setInterval(() => { const x = c.getContext('2d'); x.fillStyle = n++ % 2 ? '#123' : '#321'; x.fillRect(0, 0, 320, 240); }, 100); /* kare değişmezse video başlamaz */ navigator.mediaDevices.getUserMedia = async () => c.captureStream(10); });
    const T = await openRoom(ctx, url); await T.say('kamerayı aç'); await T.page.waitForSelector('#jvBox'); await T.page.locator('#jvBox button', { hasText: 'Konuş' }).click(); const go = T.page.locator('.vcBar .vcGo'); await go.waitFor(); await T.page.waitForTimeout(400);
    const a = await go.boundingBox(), k = await T.page.locator('#jvBox').boundingBox(); assert.ok(k.y + k.height <= a.y + 1, `kutu ${Math.round(k.y + k.height)}, düğme ${Math.round(a.y)}`); assert.equal(await T.page.evaluate(() => window.__ses), 0); await T.shot('yerel-13-kamera-onay');
    await go.click(); await T.page.waitForTimeout(500); assert.equal(await T.page.evaluate(() => window.__ses), 1); assert.deepEqual(T.errs, []); await ctx.close();
  });
  await t.test('sesli sohbet: uzun sessizlikten sonra çubuktaki “Devam et” yeniden dinler; çubuk yazı kutusuyla aynı hizada', async () => {
    const ctx = await fresh(browser, { done: true, cfg: onOllama() }); await mockSrv(ctx, OLLAMA);
    await ctx.addInitScript(() => { window.__ses = 0; window.__sus = true; const C = class { start() { window.__ses++; if (window.__sus) setTimeout(() => this.onend?.(), 10); } stop() { this.onend?.(); } abort() { this.onend?.(); } }; C.available = async () => 'available'; window.SpeechRecognition = window.webkitSpeechRecognition = C; });
    const T = await openRoom(ctx, url), p = T.page, go = p.locator('.vcBar .vcGo'); await p.click('#plusBtn'); await p.click('#micBtn'); await go.waitFor({ timeout: 30000 }); assert.equal(await go.innerText(), 'Devam et'); assert.match(await p.locator('.vcBar').innerText(), /Bir süredir ses duyulmadı\. Sürdürmek için “Devam et”e bas/); assert.doesNotMatch(await p.locator('.vcBar').innerText(), /mikrofona/);
    const [a, b] = await p.evaluate(() => ['.vcBar', '#composer'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; })); assert.deepEqual(a, b, 'aynı hiza');
    const n = await p.evaluate(() => { window.__sus = false; return window.__ses; }); await go.click(); await p.waitForFunction((n) => window.__ses > n, n); assert.equal(await p.locator('.vcBar').getAttribute('data-s'), 'listening'); assert.equal(await go.isVisible(), false); await p.click('.vcBar .vcOff'); assert.equal(await p.locator('.vcBar').isVisible(), false); assert.deepEqual(T.errs, []); await ctx.close();
  });
  await t.test('komut cevabında “Yeniden üret” yok, sorunun cevabında var; sunucuda görsel modeli yokken kart bunu söyler', async () => {
    const ctx = await fresh(browser, { done: true, cfg: onOllama(), api: { '/api/health': (r) => r.fulfill(json({ ok: true, build: 'test', checks: [] })), '/api/models': (r) => r.fulfill(json({ ok: true, models: [] })) } }); const oll = await mockSrv(ctx, OLLAMA), T = await openRoom(ctx, url);
    const again = () => T.page.evaluate(() => !![...document.querySelectorAll('#msgs > .msg')].at(-1).querySelector('button[title="Yeniden üret"], button[aria-label="Yeniden üret"]'));
    await T.cmd('merhaba', /ben yerel model/); await ready(T); assert.equal(await again(), true); const n = oll.asked();
    for (const [x, rx] of [['çerez politikası', /Çerez politikası:/], ['ollama adresini http://localhost:11434 yap', /ile çalışıyor|11434/]]) { await T.cmd(x, rx); await ready(T); assert.equal(await again(), false, x); } await T.cmd('yeniden üret', /Yeniden üretilecek bir cevap yok/); assert.equal(oll.asked(), n, 'komut modele soru diye gitmez');
    await T.say('bir kedi resmi çiz'); await T.has(/Class sunucusunda görsel modeli yok/); await T.say('tamam'); await T.has(/Görsel modeli yok[\s\S]*Model Merkezi/); assert.doesNotMatch(await T.page.locator('#msgs').innerText(), /sunucusu bağlı değil/); assert.deepEqual(T.errs, []); await ctx.close();
  });
  await t.test('“model indir” ve “model seç” tek liste açar, hiçbir şey indirmez; listede çevrimiçi bir şey yok', async () => {
    const ctx = await fresh(browser, { done: true }), hf = await mockHf(ctx), T = await openRoom(ctx, url), jobs = () => T.page.evaluate(() => window.defterApp.downloads.list().length);
    for (const s of ['model indir', 'bir model indir', 'model seç', 'model indirmek istiyorum']) {
      await T.say(s); await T.page.waitForSelector('#msgs .ccPick .msCard'); await T.page.waitForTimeout(500);
      assert.equal(await T.count('.ccPick'), 1, s); assert.equal(await T.count('.ccAsk'), 0, s); assert.equal(hf.hits, 0, s); assert.equal(await jobs(), 0, s);
      assert.doesNotMatch(await T.page.locator('#msgs .ccPick').innerText(), /null|undefined|sağlayıcı|\bAPI\b|çevrimiçi|Gemini|OpenAI|Groq/i, s);
    }
    const rec = T.page.locator('#msgs .ccPick .msCard', { hasText: 'Önerilen' }); assert.equal(await rec.count(), 1); assert.match(await rec.innerText(), phone ? /Gemma 3 270M/ : /Gemma 3 1B/, 'ilk açılış kartıyla aynı öneri'); await T.shot('yerel-7-liste');
    for (const s of ['yapay zekâ', 'gemini']) { await T.page.evaluate(() => window.defterModels.close()); await T.say('model seç'); await T.page.waitForSelector('#msgs .ccPick .msCard'); await T.say(s); await T.has(/Class artık yalnız yerel modelle çalışıyor; çevrimiçi yapay zekâya bağlanmaz\. Bu listeden bir model seç/); assert.equal(await T.count('.ccPick'), 1); }
    assert.equal(hf.hits, 0); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('eski yedek (2.1.32): anahtar, yönlendirici ve çevrimiçi motor geri gelmez; defter, sohbet ve öteki ayarlar gelir', async () => {
    const now = Date.now(), nb = 'nbEskiYedek', bak = { app: 'Class', version: 1, at: new Date(now).toISOString(), settings: oldCfg({ sys: 'Yedekten gelen talimat.' }),
      notebooks: [{ id: nb, title: 'Yedekteki defter', at: now, updated: now }], sources: [], notes: [], outputs: [], kv: [{ key: 'chat:' + nb, value: [{ id: 'm1', role: 'user', at: now, text: 'Yedekteki soru' }, { id: 'm2', role: 'assistant', at: now + 1, text: 'Yedekteki cevap' }] }] };
    for (const [cfg, api] of [[onOllama('ev-anahtari-7'), { base: OLLAMA + '/v1', key: 'ev-anahtari-7', model: 'gemma3:1b', provider: 'ollama' }], [null, { base: '', key: '', model: '', provider: '' }]]) {
      const ctx = await fresh(browser, { done: true, ...(cfg ? { cfg } : {}) }), all = requests(ctx), oll = await mockSrv(ctx, OLLAMA), T = await openRoom(ctx, url); await T.page.waitForTimeout(400);
      assert.match(await T.page.evaluate((b) => window.defterApp.importAll(b), JSON.stringify(bak)), /geri al/);
      const c = await T.cfg(); for (const k of GONE) assert.ok(!(k in c), k + ' geri gelmez'); assert.deepEqual(c.api, api, 'bu cihazdaki motor durur'); assert.equal(c.engine, cfg ? 'openai' : 'wllama'); assert.equal(c.sys, 'Yedekten gelen talimat.'); assert.doesNotMatch(JSON.stringify(c), /gemini|groq|20128/i);
      for (const k of [KEY, GROQ, GROQ2]) assert.deepEqual(await traces(T, k, all), [], 'yedekteki anahtar hiçbir yerde kalmaz');
      const out = JSON.stringify(await T.page.evaluate(() => window.defterApp.exportAll())); assert.match(out, /Yedekteki soru/); assert.ok(!out.includes('ev-anahtari-7'), 'yeni yedekte sunucu anahtarı yok');
      await T.page.close(); const B = await openRoom(ctx, url, nb); await B.has(/Yedekteki soru[\s\S]*Yedekteki cevap/); await B.say('merhaba');
      if (cfg) { await B.has(/ben yerel model/); assert.ok(oll.seen.filter((x) => /completions/.test(x.path)).every((x) => x.auth === 'Bearer ev-anahtari-7' && JSON.parse(x.body).model === 'gemma3:1b')); } else { await B.page.waitForSelector('#msgs .ccPick .msCard'); assert.equal(oll.asked(), 0); }
      assert.deepEqual(B.errs, []); await ctx.close();
    }
    /* Ollama'nın "-cloud" modeliyle alınmış yedek de çalışan yerel modeli ezmez */
    const ctx = await fresh(browser, { done: true, cfg: onOllama() }); await mockSrv(ctx, OLLAMA); const T = await openRoom(ctx, url);
    await T.page.evaluate((b) => window.defterApp.importAll(b), JSON.stringify({ ...bak, settings: { sys: 'Kısa.', engine: 'openai', api: { base: OLLAMA + '/v1', model: 'gpt-oss:120b-cloud', provider: 'ollama' } } }));
    const c = await T.cfg(); assert.equal(c.api.model, 'gemma3:1b'); assert.equal(c.sys, 'Kısa.'); await ctx.close();
  });
});
