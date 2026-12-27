/* Çeviri ajanı: sohbette yazıyla, internetsiz. Uçtan uca, gerçek tarayıcı; çevirmen, çeviri modeli ve sohbet modelleri TEST TAKLİDİ.
   Çalıştırma:  node --test tests/e2e/translate.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/translate.e2e.mjs
   - her çeviri isteğinde önce "Çeviri ajanını çağırayım mı?" onayı; "tamam" yazılarak sürer
   - tarayıcının cihazdaki çevirmeni (Translator API taklidi) varsa o çevirir: model çağrılmaz, ağa istek gitmez
   - Türkçe metin + dil yok → "Hangi dile çevireyim?" adım kartı; dil adı yazılarak seçilir
   - dil paketi ilk kez iniyorsa ilerleme gösterilir
   - çevirmen yoksa seçili yerel model (Ollama taklidi) çevirir: istemde yalnız çeviri kuralı, çıktı temizlenir
   - son cevabı / kaynağı çevir (kaynak çevirisi yeni kaynak olur), sözlük sorusu
   - çevirmen de yerel model de yoksa çeviri modeli (NLLB-200, işçi taklidi) onayla bir kez indirilir, sonra internetsiz çevirir
   - kaynak dil anlaşılamazsa "Metin hangi dilde?" sorulur; çeviri modelini indir / sil komutları
   - "PDF'e çevir" çeviriye gitmez; sayfa çevirisi çevrimiçi olduğu söylenerek sorulur; yardım; hata yok */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const reply = (text) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] }) });
const lastUser = (b) => String([...(b.messages || [])].reverse().find((m) => m.role === 'user')?.content || '');
const sysOf = (b) => String((b.messages || []).find((m) => m.role === 'system')?.content || (b.messages || [])[0]?.content || '');
const between = (u) => (u.match(/<text>\n([\s\S]*)\n<\/text>/) || [, u])[1];

test('Sohbette yazıyla çeviri', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  /* sohbet: Ollama (bu bilgisayarda, yerel) */
  await ctx.addInitScript(() => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'http://localhost:11434/v1', key: '', model: 'gemma3:1b', provider: 'ollama' } })); });
  /* Chrome'un yerleşik çevirmeni (Translator API) ve dil algılayıcısı: taklit. window.__mtOff = true → çevirmen yok sayılır */
  await ctx.addInitScript(() => {
    window.__mtCalls = [];
    const ok = { 'en>tr': 'available', 'tr>en': 'available', 'tr>de': 'available', 'de>tr': 'downloadable', 'fr>tr': 'available' };
    window.Translator = {
      availability: async ({ sourceLanguage: s, targetLanguage: d }) => (window.__mtOff ? 'unavailable' : ok[`${s}>${d}`] || 'unavailable'),
      create: async (o) => {
        window.__mtCalls.push(['create', o.sourceLanguage, o.targetLanguage]);
        if (ok[`${o.sourceLanguage}>${o.targetLanguage}`] === 'downloadable') {
          const fns = []; o.monitor?.({ addEventListener: (ev, fn) => { if (ev === 'downloadprogress') fns.push(fn); } });
          for (const p of [0.25, 0.75, 1]) { await new Promise((r) => setTimeout(r, 250)); fns.forEach((fn) => fn({ loaded: p })); }
        }
        return { translate: async (x) => { window.__mtCalls.push(['translate', x]); return `[${o.targetLanguage}] ${x}`; }, destroy() {} };
      },
    };
  });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const seen = []; /* yerel sohbet modeline giden istekler */
  const DICT = { 'Merhaba dünya': 'Translation: Hello world', 'Hello world': 'Hallo Welt', 'Bonjour tout le monde': '"Merhaba herkese"', 'Bonne nuit': 'İyi geceler', 'Hola': 'Merhaba' };
  await ctx.route('http://localhost:11434/**', (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (/\/api\/tags$/.test(r.request().url())) return r.fulfill({ status: 404, headers: CORS });
    if (new URL(r.request().url()).pathname.endsWith('/models')) return r.fulfill(reply('x'));
    const b = JSON.parse(r.request().postData() || '{}'); seen.push(b);
    const u = between(lastUser(b)); return r.fulfill(reply(DICT[u] || `<think>düşünüyorum</think>Yerel çeviri: ${u}`));
  });
  /* NLLB-200 çeviri modeli işçisi: TEST TAKLİDİ (gerçek model ~yüzlerce MB, bu ortamdan indirilemez).
     load: iki dosya için ilerleme bildirir ve önbelleğe sahte dosyalar yazar; translate: "[hedef_kod] metin" döner */
  const MOCK_WORKER = `
    const FILES = ['config.json','tokenizer.json','tokenizer_config.json','generation_config.json','onnx/encoder_model_quantized.onnx','onnx/decoder_model_merged_quantized.onnx'];
    const URL0 = 'https://huggingface.co/Xenova/nllb-200-distilled-600M/resolve/main/';
    self.onmessage = async (e) => {
      const { id, type } = e.data; const post = (m) => self.postMessage({ id, ...m });
      if (type === 'load') {
        for (const [f, total] of [['onnx/encoder_model_quantized.onnx', 4e8], ['onnx/decoder_model_merged_quantized.onnx', 5e8]]) {
          post({ type: 'progress', status: 'initiate', file: f, loaded: 0, total: 0 });
          for (const k of [0.3, 0.7, 1]) { await new Promise((r) => setTimeout(r, 120)); post({ type: 'progress', status: 'progress', file: f, loaded: total * k, total }); }
          post({ type: 'progress', status: 'done', file: f, loaded: 0, total: 0 });
        }
        const c = await caches.open('transformers-cache'); for (const f of FILES) await c.put(URL0 + f, new Response('x'));
        self.__loads = (self.__loads || 0) + 1; return post({ type: 'done' });
      }
      if (type === 'translate') return post({ type: 'done', text: '[' + e.data.tgt + '] ' + e.data.text });
      post({ type: 'error', message: 'bilinmeyen ' + type });
    };`;
  /* internet yokken ilk indirme: işçinin ilk 'load' isteği kitaplığı alamaz (gerçek işçide dinamik import hatası), ikincisi olur */
  const MOCK_WORKER_FAIL = MOCK_WORKER.replace("if (type === 'load') {", "if (type === 'load' && !self.__failed) { self.__failed = true; return post({ type: 'error', message: 'Failed to fetch dynamically imported module: https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1' }); }\n      if (type === 'load') {");
  let workerHits = 0, failWorker = false;
  await ctx.route('**/mt-worker.js*', (r) => { workerHits++; return r.fulfill({ status: 200, contentType: 'text/javascript', body: failWorker ? MOCK_WORKER_FAIL : MOCK_WORKER }); });
  const outside = [];
  /* cihazda çeviride sayfa dışına istek gitmemeli (Google Çeviri bileşeni dâhil) */
  ctx.on('request', (q) => { const u = q.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u)) outside.push(u); });

  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS|Access-Control|net::ERR|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Çeviri', quiet: true })); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const say = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const msgs = () => page.$$eval('#msgs > .msg', (a) => a.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  const lastMsg = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
  const waitLast = (re, ms = 20000) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), re.source, { timeout: ms });
  const waitTitle = (re) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs .ccStep .ccTitle')].at(-1)?.textContent || ''), re.source, { timeout: 15000 });
  const calls = () => page.evaluate(() => window.__mtCalls.slice());
  const shot = async (name) => {
    if (!SHOTS) return; await page.waitForTimeout(300);
    await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); m?.scrollIntoView({ block: 'end' }); });
    await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'telefon' : 'pc'}.png` });
  };
  /* çeviri isteği → önce ajan onayı → "tamam" */
  const agent = async (text) => {
    await say(text);
    await waitTitle(/Çeviri ajanını çağırayım mı\?/);
    await say('tamam');
  };
  const noHScroll = () => page.evaluate(() => [document.documentElement, document.querySelector('#msgs')].every((e) => !e || e.scrollWidth <= e.clientWidth + 1));

  await t.test('yardım: komutlar ve bu cihazda hazır motorlar', async () => {
    await say('çeviri ajanı');
    await waitLast(/Çeviri ajanı — yazıyla, internetsiz/);
    const m = await lastMsg();
    assert.match(m, /Tarayıcının çevirmeni: hazır/);
    assert.match(m, /Çeviri modeli \(NLLB-200, 200 dil\): indirilmedi/);
    assert.match(m, /Yerel sohbet modeli: gemma3:1b/);
    assert.match(m, /Motor ayarı: otomatik \(tarayıcı → çeviri modeli → yerel model\)/);
    assert.match(m, /çevir: Good morning/);
    assert.match(m, /Metin internete gönderilmez/);
  });

  await t.test('cihazdaki çevirmen: İngilizce → Türkçe, model çağrılmaz', async () => {
    await say('çevir: Good morning, how are you?');
    await waitTitle(/Çeviri ajanını çağırayım mı\?/);
    await page.waitForFunction(() => /tarayıcının çevirmeni \(bu cihazda\) · metin internete gitmez/.test([...document.querySelectorAll('#msgs .ccStep .ccWho')].at(-1)?.textContent || ''));
    assert.equal(await page.inputValue('#q'), '', 'yazı kutusu boşaldı');
    await shot('cev-0-ajan-onay');
    await say('tamam');
    await waitLast(/\[tr\] Good morning, how are you\?/);
    const m = await lastMsg();
    assert.match(m, /Çeviri · İngilizce → Türkçe/);
    assert.match(m, /Çeviren: tarayıcının yerleşik çevirmeni · bu cihazda, internetsiz/);
    assert.match(m, /Çeviri ajanı/, 'mesajı çeviri ajanı yazdı');
    assert.equal(await page.locator('#msgs .ccStep').count(), 0, 'onay kartı kalktı');
    assert.deepEqual((await calls()).filter((c) => c[0] === 'create').at(-1), ['create', 'en', 'tr']);
    assert.equal(seen.length, 0, 'model çağrılmadı');
    await shot('cev-1-cihazda');
  });

  await t.test('Türkçe metin, dil yok → "Hangi dile?" kartı, dil adı yazılarak', async () => {
    await agent('çevir: Bugün hava çok güzel, dışarı çıkalım mı?');
    await waitTitle(/Metin Türkçe\. Hangi dile çevireyim\?/);
    const opts = await page.$$eval('#msgs .ccStep .ccOpt b', (a) => a.map((x) => x.firstChild.textContent.trim()));
    assert.deepEqual(opts, ['İngilizce', 'Almanca', 'Fransızca', 'İspanyolca', 'Arapça', 'Rusça']);
    assert.equal(await page.locator('#msgs .ccStep .ccOpt.rec').count(), 1);
    await shot('cev-2-hangi-dil');
    await say('Almanca');
    await waitLast(/\[de\] Bugün hava çok güzel, dışarı çıkalım mı\?/);
    assert.match(await lastMsg(), /Çeviri · Türkçe → Almanca/);
    assert.equal(await page.locator('#msgs .ccStep').count(), 0, 'kart kalktı');
  });

  await t.test('dil paketi ilk kez iniyor: ilerleme gösterilir', async () => {
    await agent('Almancadan Türkçeye çevir: Guten Morgen');
    await waitLast(/Dil paketi iniyor \(Almanca → Türkçe, bir kez\)… %\d+/, 10000);
    await waitLast(/\[tr\] Guten Morgen/);
    assert.match(await lastMsg(), /Çeviri · Almanca → Türkçe/);
  });

  await t.test('çevirmen yoksa yerel model çevirir (istem ve temizlik)', async () => {
    await page.evaluate(() => { window.__mtOff = true; });
    const before = (await calls()).length;
    await agent('Merhaba dünya İngilizceye çevir');
    await waitLast(/Çeviri · Türkçe → İngilizce/);
    await waitLast(/Çeviren: yerel model/);
    const m = await lastMsg();
    assert.match(m, /Hello world/);
    assert.doesNotMatch(m, /Translation:/, '"Translation:" etiketi temizlendi');
    assert.match(m, /yerel model gemma3:1b · bu bilgisayarda/);
    const b = seen.at(-1);
    assert.match(sysOf(b), /translation engine/i);
    assert.match(sysOf(b) + lastUser(b), /from Turkish into English/);
    assert.match(lastUser(b), /<text>\nMerhaba dünya\n<\/text>/);
    assert.ok(b.temperature <= 0.3, 'düşük sıcaklık');
    assert.equal((await calls()).length, before, 'tarayıcı çevirmeni çağrılmadı');
    await shot('cev-3-yerel-model');
  });

  await t.test('son cevabı çevir: hangi mesaj olduğu alıntıyla görünür', async () => {
    await agent('son cevabı Almancaya çevir');
    await waitLast(/Hallo Welt/);
    assert.match(await lastMsg(), /Çeviri · İngilizce → Almanca/);
    assert.equal(between(lastUser(seen.at(-1))), 'Hello world', 'önceki çevirinin yalnız metni gitti (başlık ve dipnot değil)');
    const q = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-2)?.querySelector('.rqRef')?.textContent || '');
    assert.match(q, /Hello world/);
  });

  await t.test('sözlük sorusu ve düşünce bloğu temizliği', async () => {
    await agent('elma İngilizcede ne demek');
    await waitLast(/Çeviri · Türkçe → İngilizce/);
    const m = await lastMsg();
    assert.match(m, /elma → Yerel çeviri: elma/);
    assert.doesNotMatch(m, /düşünüyorum|<think>/);
  });

  await t.test('kaynak çevirisi yeni kaynak olur', async () => {
    await page.evaluate(() => { window.__mtOff = false; });
    await page.evaluate(() => window.defterApp.addSource('Fizik notları', 'Işık hem dalga hem parçacık gibi davranır.\n\nBuna dalga-parçacık ikiliği denir.', 'Metin', '', { silent: true }));
    await agent('Fizik notları kaynağını İngilizceye çevir');
    await waitLast(/Çevirisi yeni kaynak olarak eklendi/);
    const m = await lastMsg();
    assert.match(m, /Fizik notları \(İngilizce çeviri\)/);
    assert.match(m, /\[en\] Işık hem dalga/);
    const src = await page.evaluate(() => window.defterApp.enabledSources().map((s) => [s.title, s.text]));
    const tr = src.find(([title]) => title === 'Fizik notları (İngilizce çeviri)');
    assert.ok(tr, 'yeni kaynak eklendi');
    assert.equal(tr[1], '[en] Işık hem dalga hem parçacık gibi davranır.\n\nBuna dalga-parçacık ikiliği denir.', 'paragraflar korundu (kısa metin tek parçada gider)');
    await shot('cev-4-kaynak');
  });

  await t.test('belge ekleyip "Türkçeye çevir": belge kaynak olur, çevirisi yeni kaynak', async () => {
    await page.setInputFiles('#chatFile', [{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Light behaves both as a wave and as a particle.') }]);
    await page.waitForFunction(() => !document.querySelector('#attList')?.hidden);
    await say('Türkçeye çevir');
    await waitTitle(/Çeviri ajanını çağırayım mı\?/);
    assert.match(await page.locator('#msgs .ccStep').last().innerText(), /1 ek: notes\.txt/);
    await say('tamam');
    await waitLast(/notes \(Türkçe çeviri\)/);
    const m = await lastMsg();
    assert.match(m, /Çeviri · İngilizce → Türkçe · “notes\.txt”/);
    assert.match(m, /notes \(Türkçe çeviri\)/);
    const titles = await page.evaluate(() => window.defterApp.enabledSources().map((s) => s.title));
    assert.ok(titles.includes('notes.txt'), 'belge kaynak olarak okundu');
    assert.ok(titles.includes('notes (Türkçe çeviri)'), 'çevirisi yeni kaynak');
    const u = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-2)?.innerText || '');
    assert.match(u, /notes\.txt/, 'kullanıcı mesajında ek görünür');
    assert.equal(await page.evaluate(() => document.querySelector('#attList').hidden), true, 'ek listesi boşaldı');
  });

  let n1 = 0;
  await t.test('çevirmen de yerel model de yok: çeviri modeli sorularak bir kez iner ve internetsiz çevirir', async () => {
    await page.evaluate(() => { window.__mtOff = true; });
    await say('yapay zeka ayarları'); await waitTitle(/^Yapay zekâ motoru$/); await say('demo kipi'); await page.waitForFunction(() => window.defterApp.engine.kind === 'demo');
    await say('kapat'); await page.waitForFunction(() => !document.querySelector('#msgs .ccStep'));
    n1 = seen.length;
    await agent('çevir: Bonjour tout le monde');
    await waitTitle(/Çeviri ajanı internetsiz çalışır\. Bu cihazda hazır çevirmen yok; NLLB-200 çeviri modelini bir kez indireyim mi\?/);
    const card = await page.locator('#msgs .ccStep').last().innerText();
    assert.match(card, /metnin hiçbir yere gitmez/); assert.doesNotMatch(card, /çevrimiçi|bulut|sağlayıcı/i);
    const opts = await page.$$eval('#msgs .ccStep', (cs) => [...cs.at(-1).querySelectorAll('.ccOpt b')].map((x) => x.firstChild.textContent.trim()));
    assert.deepEqual(opts, ['Çeviri modelini indir ve çevir', 'Yerel sohbet modeli seç']);
    assert.equal(workerHits, 0, 'sormadan indirme başlamadı');
    await shot('cev-5-model-indir');
    await say('1');
    await waitLast(/Çeviri modeli iniyor \(NLLB-200, bir kez\)… [\d.]+ (MB|KB) \/ [\d.]+ MB · %\d+/, 10000);
    await shot('cev-6-iniyor');
    await waitLast(/\[tur_Latn\] Bonjour tout le monde/);
    const m = await lastMsg();
    assert.match(m, /Çeviri · Fransızca → Türkçe/);
    assert.match(m, /Çeviren: NLLB-200 çeviri modeli · bu cihazda, internetsiz/);
    await shot('cev-7-nllb-sonuc');
    /* ikinci istek: indirme kartı yok, model hazır */
    await agent('Türkçeye çevir: Good night\n- first line\n- second line');
    await waitLast(/\[tur_Latn\] second line/);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).querySelectorAll('li').length), 2, 'liste satırları korundu');
    assert.match(await lastMsg(), /\[tur_Latn\] Good night/);
    assert.equal(seen.length, n1, 'sohbet modeline istek gitmedi');
    assert.equal(workerHits, 1, 'işçi bir kez yüklendi');
  });

  await t.test('kaynak dil anlaşılamazsa "Metin hangi dilde?" sorulur', async () => {
    await agent('Türkçeye çevir: Kia ora');
    await waitTitle(/Metin hangi dilde\?/);
    await say('İngilizce');
    await waitLast(/\[tur_Latn\] Kia ora/);
    assert.match(await lastMsg(), /Çeviri · İngilizce → Türkçe/);
  });

  await t.test('çeviri modelini sil / indir komutları (onay kartı yok, silmede onay var)', async () => {
    await say('çeviri modelini indir');
    await waitLast(/NLLB-200 çeviri modeli zaten bu cihazda/);
    await say('çeviri modelini sil');
    await waitTitle(/NLLB-200 çeviri modeli bu cihazdan silinsin mi\?/);
    await say('1');
    await waitLast(/Çeviri modeli silindi \(6 dosya\)/);
    const left = await page.evaluate(async () => (await (await caches.open('transformers-cache')).keys()).length);
    assert.equal(left, 0, 'önbellek boşaldı');
    failWorker = true;
    await say('çeviri modelini indir');
    await waitLast(/Çeviri modeli indirilemedi: ilk indirme için internet gerekir/);
    assert.doesNotMatch(await lastMsg(), /Failed to fetch|dynamically/, 'ham İngilizce hata gösterilmedi');
    failWorker = false;
    await say('çeviri modelini indir');
    await waitLast(/Çeviri modeli hazır · NLLB-200/);
    assert.match(await lastMsg(), /çeviri modelini sil/);
    await say('çeviri ajanı');
    await waitLast(/Çeviri ajanı — yazıyla/);
    assert.match(await lastMsg(), /Çeviri modeli \(NLLB-200, 200 dil\): bu cihazda · internetsiz hazır/);
    assert.match(await lastMsg(), /Yerel sohbet modeli: deneme motoru \(çeviri yapmaz\)/);
  });

  await t.test('motor ayarı: yalnız tarayıcı, yoksa otomatiğe alma seçeneği', async () => {
    await say('çeviri motoru');
    await waitTitle(/Çeviriyi kim yapsın\?/);
    const eng = await page.$$eval('#msgs .ccStep', (cs) => [...cs.at(-1).querySelectorAll('.ccOpt b')].map((x) => x.firstChild.textContent.trim()));
    assert.deepEqual(eng, ['Otomatik', 'Tarayıcının çevirmeni', 'Çeviri modeli (NLLB-200)', 'Yerel sohbet modeli']);
    await say('2');
    await waitLast(/Çeviri motoru: Tarayıcının çevirmeni/);
    await agent('çevir: Hola');
    await waitTitle(/Bu cihazda çeviri yapabilecek bir motor yok/);
    const opts = await page.$$eval('#msgs .ccStep', (cs) => [...cs.at(-1).querySelectorAll('.ccOpt b')].map((x) => x.firstChild.textContent.trim()));
    assert.equal(await page.locator('#msgs .ccStep').count(), 1, 'önceki kartlar kapandı');
    assert.deepEqual(opts, ['Yerel sohbet modeli seç', 'Motoru otomatiğe al']);
    await say('2');
    await waitLast(/Çeviri motoru: otomatik/);
    const cfg = await page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));
    assert.equal(cfg.mt, 'auto');
  });

  await t.test('çeviri olmayanlar: "PDF\'e çevir" çeviriye gitmez; sayfa çevirisi sorulur', async () => {
    await page.evaluate(() => window.defterApp.setEngine('openai', 'Ollama · gemma3:1b')); /* sohbet yeniden yerel modelde */
    const n0 = (await msgs()).length;
    await say("bunu PDF'e çevir");
    await page.waitForTimeout(800);
    const after = (await msgs()).slice(n0).join(' | ');
    assert.doesNotMatch(after, /Çeviri ·|Hangi dile çevireyim/);
    await page.evaluate(() => { for (const b of document.querySelectorAll('#msgs .ccStep .ccBtns button')) b.click(); });
    await page.waitForTimeout(300);
    await say('sayfayı İngilizceye çevir');
    await waitTitle(/Sayfanın menüleri ve düğmeleri İngilizceye çevrilsin mi\?/);
    assert.match(await page.locator('#msgs .ccStep .ccWho').last().innerText(), /çevrimiçi çalışır: menü ve düğme yazıları Google’a gider; sohbetin, kaynakların ve notların çevrilmez\./);
    await say('vazgeç');
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#msgs .ccStep').count(), 0);
    assert.equal(await page.evaluate(() => !!document.querySelector('#google-translate-script')), false, 'Google Çeviri yüklenmedi');
  });

  await t.test('hata yok, yana kayma yok, cihazda çeviride dışarı istek yok', async () => {
    assert.ok(await noHScroll(), 'yana kayma yok');
    const bad = outside.filter((u) => !/localhost:11434|images\.unsplash\.com|blogger\.googleusercontent\.com|fonts\.(googleapis|gstatic)\.com|^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\?format=json$|^https:\/\/script\.googleusercontent\.com\/macros\/echo\?|^https:\/\/api\.github\.com\/repos\/Aleyulala\/saved\/discussions\?/.test(u)); /* ana sayfanın herkese açık yazı ve forum listesi çeviri değildir */
    assert.deepEqual(bad, []);
    /* çeviri modeli indikten sonra sohbet modeline giden tek istek "bunu PDF'e çevir" mesajı (çeviri değil, normal sohbet) */
    const later = seen.slice(n1); assert.equal(later.length, 1); assert.match(lastUser(later[0]), /bunu PDF'e çevir\s*$/);
    assert.ok(seen.slice(0, n1).some((b) => /translation engine/i.test(JSON.stringify(b))), 'çeviri istemi yerel modele gitmişti'); assert.doesNotMatch(JSON.stringify(later), /translation engine/i, 'bu istek çeviri değil');
    assert.deepEqual(errs, []);
  });

  await t.test('“Dili Çevir” menüsü: onaysız Google betiği yüklenmez; onaylanınca sohbet, kaynak ve notlar çeviri dışında kalır; yeniden açılınca kendiliğinden gelmez', async () => {
    const hits = []; await ctx.route('https://translate.google.com/**', (r) => { hits.push(r.request().url()); return r.fulfill({ contentType: 'text/javascript', body: 'window.googleTranslateElementInit && void 0' }); });
    const item = (n) => page.locator('.popTrans .popItem', { hasText: n });
    await page.click('#transBtn'); await item('English').click(); await page.waitForTimeout(300);
    assert.match(await page.locator('.popTrans').innerText(), /Sayfadaki menü ve düğme yazıları çeviri için Google’a gider\. Sohbetin, kaynakların ve notların çevrilmez\./); if (SHOTS) await page.screenshot({ path: `${SHOTS}/ceviri-onay-${phone ? 'telefon' : 'pc'}.png` });
    await item('Vazgeç').click(); assert.equal(await page.locator('.popTrans').count(), 0); assert.deepEqual(hits, []);
    await page.click('#transBtn'); await item('English').click(); await item('Çevir').click(); await page.waitForFunction(() => document.querySelector('#google-translate-script')); await page.waitForTimeout(300); assert.equal(hits.length, 1);
    for (const s of ['#msgs', '#composer', '#srcList', '#noteList', '#outList', '#nbTitle']) assert.equal(await page.evaluate((x) => { const e = document.querySelector(x); return e.getAttribute('translate') === 'no' && e.classList.contains('notranslate'); }, s), true, s);
    /* sonradan açılan pencereler ve menü başlığı da: içinde defterin, sohbetin, dosyanın adı olabilir; menünün düğmeleri çevrilir */
    const off = (s) => page.evaluate((x) => { const e = [...document.querySelectorAll(x)].at(-1); return e ? !!e.closest('[translate="no"].notranslate') : null; }, s);
    await page.evaluate(() => { const d = document.createElement('dialog'); d.id = 'sonradan'; d.textContent = 'Sohbet adı'; document.body.append(d); }); await page.waitForTimeout(100); for (const s of ['#sonradan', 'title', '#vwDlg', '#srcDlg']) assert.equal(await off(s), true, s);
    await page.evaluate(() => document.querySelector('#srcList .x, #srcList [aria-label$="seçenekler"]').click()); await page.waitForSelector('.menu [role=menuitem]'); await page.waitForTimeout(100); assert.equal(await off('.menu .cHead'), true, 'menü başlığı: kaynağın adı'); assert.equal(await off('.menu [role=menuitem] .ml'), false, 'menü düğmesi çevrilir'); await page.evaluate(() => window.defterApp.closeMenu());
    /* Genel sohbet: sohbetin adı (ilk sorusudur) ve sohbet listesi de çevrilmez */
    await page.evaluate(() => window.defterApp.general()); await page.waitForSelector('#genTop'); await page.waitForTimeout(300); for (const s of ['#genName b', '#genSide .gsList', '#genSide .gsHd']) assert.equal(await off(s), true, s);
    const p2 = await ctx.newPage(); await p2.goto(page.url().split('#')[0]); await p2.waitForSelector('#transBtn'); await p2.waitForTimeout(800); assert.equal(hits.length, 1, 'eski çerez betiği kendiliğinden getirmez'); assert.equal(await p2.getAttribute('#transBtn', 'title'), 'Dili Çevir'); await p2.close(); assert.deepEqual(errs, []);
  });
});
