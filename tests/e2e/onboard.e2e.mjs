/* İlk açılış sohbette: pencere (çerez / kurulum sihirbazı / kur alt sayfası) açılmaz; karşılamanın altında tek kart durur: "cihazına uygun model — indireyim mi?".
   Cevap yazılarak ya da dokunarak verilir; onay verilmeden hiçbir model inmez; kart beklerken komutlar çalışır, yenileyince aynı kart gelir.
   Model listesi ve "uygulama olarak kur" kartı da yazıyla çalışır. Hugging Face, Ollama ve Class sunucusu taklittir (yerel-lib.mjs); model küçücük test modelidir.
   Çalıştırma:  node --test tests/e2e/onboard.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/onboard.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve } from './helpers.mjs';
import { phone, fresh, mockHf, mockSrv, openRoom, talk, json, OLLAMA } from './yerel-lib.mjs';

const ls = (page, k) => page.evaluate((x) => localStorage.getItem(x), k), noWindow = (page) => page.locator('dialog[open], .sheetWrap').count();
/* tarayıcı "bu site uygulama olarak kurulabilir" der */
const installable = (page) => page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });

test('İlk açılış sohbette: tek kart, cevap yazıyla', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const url = `http://127.0.0.1:${srv.address().port}/index.html?nocoi`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const first = async (ctx) => { const T = talk(await ctx.newPage()); await T.page.goto(url); await T.title('.ccOnb', /^Sana uygun model$/, 20000); await T.has(/(İndireyim|Başlatayım) mi\?|Başlatayım mı\?/); return T; };

  await t.test('karşılama ve tek kart; beklerken komutlar çalışır; adı yazılan model iner ve açılır; yenileyince sorulmaz', async () => {
    const ctx = await fresh(browser, { install: true }), hf = await mockHf(ctx, { slow: 200 }), T = await first(ctx), { page } = T; await page.waitForTimeout(600);
    assert.equal(await noWindow(page), 0, 'çerez / kurulum penceresi ve kur alt sayfası açılmaz');
    const txt = await T.chat(); assert.match(txt, /Merhaba, ben Class/); assert.match(txt, /çerez politikası/, 'gizlilik / çerez notu sohbette');
    assert.equal(await page.textContent('#genName b'), 'Merhaba, ben Class.', 'üstteki ad kısa ve yıldızsız');
    assert.deepEqual(await T.opts('.ccOnb'), ['İndir ve başla', 'Başka model seç', 'Bilgisayarımdaki Ollama / LM Studio', 'Şimdi değil']);
    const kenar = await page.evaluate(() => { document.activeElement?.blur(); return [...document.querySelectorAll('.ccOnb .ccOpt:not(:hover)')].map((e) => { const c = getComputedStyle(e); return { onerilen: e.classList.contains('rec'), gorunur: !/^(transparent|rgba\(.*, 0\)|color\(.*\/ 0\))$/.test(c.borderTopColor), zemin: c.backgroundColor }; }); });
    assert.ok(kenar.length === 4 && kenar.every((x) => !x.gorunur), 'kart seçeneklerinde duran kenar çizgisi yok: ' + JSON.stringify(kenar)); assert.ok(kenar[0].onerilen && kenar[0].zemin !== kenar[1].zemin, 'önerilen seçenek dolgusuyla ayrılır');
    await T.shot('onb-1-karsilama');

    await installable(page); await page.waitForTimeout(300);
    assert.equal(await noWindow(page), 0, 'kurulabilir olunca da alt sayfa açılmaz'); assert.equal(await T.count('.ccOnb'), 1, 'soru beklerken ikinci soru çıkmaz');

    await T.say('koyu temaya geç');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark' && localStorage.getItem('defter-theme') === 'dark');
    await T.say('çerez politikası'); await T.has(/Çerez politikası:/);
    assert.equal(await T.count('.ccOnb'), 1, 'soru beklemeye devam eder'); assert.equal(hf.hits, 0, 'onaysız indirme yok');

    await T.say('gemma 270m'); await T.title('.ccOnb', /270M hazırlanıyor/); await T.shot('onb-2-iniyor');
    await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 }); await T.has(/Hazırsın\./);
    assert.match(await page.evaluate(() => window.defterApp.engine.label), /Gemma 3 270M IT/); assert.ok(hf.hits > 0);
    assert.equal(await T.count('.ccOnb'), 0, 'kart sonuç mesajına döndü'); await T.has(/Model: Gemma 3 270M IT ✓/);
    assert.ok(await ls(page, 'class-setup-done'), 'kurulum bitti olarak işaretlendi'); assert.equal(await ls(page, 'class-setup-step'), null);

    await page.reload(); await page.waitForFunction(() => window.defterApp?.engine); await page.waitForTimeout(1200);
    assert.equal(await T.count('.ccOnb'), 0, 'yenileyince soru tekrar sorulmaz'); assert.equal(await noWindow(page), 0);
    assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('yarıda yenileyince aynı kart gelir; anlaşılmayan yazı kapatmaz; “şimdi değil” bitirir, sonraki soru model listesini açar', async () => {
    const ctx = await fresh(browser), hf = await mockHf(ctx), T = await first(ctx), { page } = T;
    await page.reload(); await T.title('.ccOnb', /^Sana uygun model$/, 20000); await T.has(/İndireyim mi\?/);
    assert.equal((await T.chat()).split('Merhaba, ben Class').length - 1, 1, 'karşılama yinelenmez'); assert.equal(await T.count('.ccOnb'), 1);
    await T.say('merhaba nasılsın'); await page.waitForTimeout(500);
    assert.equal(await T.count('.ccOnb'), 1, 'anlaşılmayan yazı soruyu kapatmaz'); assert.equal(await page.inputValue('#q'), 'merhaba nasılsın', 'yazdığı kaybolmaz');
    await T.say('şimdi değil'); await T.has(/Hazırsın\.[\s\S]*Model seçmedin/); assert.equal(await T.count('.ccOnb'), 0); assert.ok(await ls(page, 'class-setup-done'));
    await T.say('merhaba nasılsın'); await page.waitForSelector('#msgs .ccPick .msCard'); assert.equal(hf.hits, 0, 'hiçbir şey inmedi');
    assert.equal(await page.locator('dialog[open]').count(), 0); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('bilgisayardaki Ollama: kapalıysa nedeni yazar ve geri dönülür; açıksa modelini seçtirir', async () => {
    const ctx = await fresh(browser), hf = await mockHf(ctx), oll = await mockSrv(ctx, OLLAMA, { down: true }), T = await first(ctx), { page } = T;
    await T.say('ollama'); await T.title('.ccOnb', /Ollama’ya bağlanılamadı/); await T.shot('onb-3-ollama-kapali');
    await T.say('geri'); await T.title('.ccOnb', /^Sana uygun model$/); oll.down = false;
    await page.locator('#msgs .ccOnb .ccOpt', { hasText: 'Bilgisayarımdaki Ollama / LM Studio' }).click(); await T.title('.ccOnb', /^Bilgisayarındaki sunucu$/);
    assert.deepEqual(await T.opts('.ccOnb'), ['Ollama', 'LM Studio', 'Başka adres']);
    await T.say('1'); await T.title('.ccOnb', /Hangi modelle çalışsın\?/); await T.say('qwen'); await T.has(/Hazırsın\./);
    const c = await T.cfg(); assert.equal(c.engine, 'openai'); assert.deepEqual(c.api, { base: 'http://localhost:11434/v1', key: '', model: 'qwen2.5:3b', provider: 'ollama' });
    assert.equal(await page.evaluate(() => window.defterApp.engine.label), 'Ollama · qwen2.5:3b');
    await T.say('merhaba'); await T.has(/ben yerel model/); assert.equal(hf.hits, 0); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('Class sunucusu açıksa oradaki yerel model önerilir (bulut modeli ve görüntü dosyası sayılmaz); “evet” başlatır', async () => {
    const started = []; let run = '';
    const ctx = await fresh(browser, { api: {
      '/api/health': (r) => r.fulfill(json({ ok: true, build: 'test', checks: [] })),
      '/api/llm/status': (r) => r.fulfill(json({ ok: true, ready: !!run, running: !!run, settings: { model: run, isCloud: false } })),
      '/api/llm/models': (r) => r.fulfill(json({ ok: true, models: [{ filename: 'cloud:gemini-3', name: 'Gemini', isCloud: true, sizeBytes: 1 }, { filename: 'mmproj-x.gguf', name: 'mmproj-x.gguf', sizeBytes: 2, isProjector: true }, { filename: 'gemma-3-4b-it-Q4_K_M.gguf', name: 'gemma-3-4b-it-Q4_K_M.gguf', sizeBytes: 2.5e9, size: '2.3 GB' }, { filename: 'gemma-3-270m-it-Q4_K_M.gguf', name: 'gemma-3-270m-it-Q4_K_M.gguf', sizeBytes: 2.4e8, size: '230 MB' }] })),
      '/api/llm/start': (r) => { const b = r.request().postDataJSON(); started.push(b.model); run = `/models/${b.model}`; return r.fulfill(json({ ok: true })); },
      '/api/llm/chat': (r) => r.fulfill({ status: 200, contentType: 'text/event-stream', body: `data: ${JSON.stringify({ choices: [{ delta: { content: 'Class sunucusundan merhaba.' } }] })}\n\ndata: [DONE]\n\n` }),
    } }), hf = await mockHf(ctx), T = await first(ctx);
    assert.match(await T.card('.ccOnb'), /gemma-3-270m-it-Q4_K_M · 230 MB\. Class sunucusunda hazır\. Başlatayım mı\?/);
    await T.say('evet'); await T.has(/Hazırsın\./); assert.deepEqual(started, ['gemma-3-270m-it-Q4_K_M.gguf']);
    await T.say('merhaba'); await T.has(/Class sunucusundan merhaba/); assert.equal(hf.hits, 0); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('model listesi yazıyla: olmayan numara, kategori, kapat', async () => {
    const ctx = await fresh(browser, { done: true }); await mockHf(ctx); const T = await openRoom(ctx, url), { page } = T;
    await T.say('model seç'); await page.waitForSelector('#msgs .ccPick .msCard'); const n = await T.count('.ccPick .msCard');
    assert.ok(await T.count('.ccPick .msNo') > 0, 'model kartlarında numara var'); assert.equal(await T.count('.ccPick .msHint'), 1, 'kartta "numarasını ya da adını yaz" notu'); await T.shot('onb-4-liste');
    await T.say('99'); await T.lastHas(new RegExp(`Listede ${n} model var`));
    await T.say('görsel'); await T.lastHas(/Görsel modelleri/); assert.match(await T.last(), /Janus-Pro 1B/);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).querySelectorAll('ol > li').length) > 0, 'numaralı liste');
    await T.say('kapat'); await page.waitForFunction(() => !document.querySelector('#msgs .ccPick')); assert.match(await T.last(), /Model seçimi kapatıldı/);
    assert.equal(await page.locator('dialog[open]').count(), 0); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('kurulum bitmişken tarayıcı “kurulabilir” derse soru sohbette tek kart; “kur” tarayıcının penceresini ister, “şimdi değil” 7 gün sormaz', async () => {
    for (const yes of [true, false]) {
      const ctx = await fresh(browser, { done: true, install: true }), T = await openRoom(ctx, url), { page } = T;
      await installable(page); await T.title('.ccOnb', /^Uygulama$/); assert.equal(await T.count('.ccOnb'), 1); assert.equal(await noWindow(page), 0);
      if (yes) { await T.say('kur'); await page.waitForFunction(() => window.__prompted === 1); } else await T.say('şimdi değil');
      await page.waitForFunction(() => !document.querySelector('#msgs .ccOnb'));
      if (!yes) { assert.ok(Date.now() - JSON.parse(await ls(page, 'defter-install-no')) < 60000); assert.equal(await page.evaluate(() => window.__prompted || 0), 0, 'tarayıcının kur penceresi istenmedi'); }
      assert.deepEqual(T.errs, []); await ctx.close();
    }
  });
});
