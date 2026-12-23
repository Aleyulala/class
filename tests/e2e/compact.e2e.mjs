/* Sohbeti sıkıştır: uzayan sohbet kısa bir özete iner; özet sohbete tek mesaj olarak düşer, eski mesajlar tek satıra katlanır (silinmez),
   model bundan sonra özeti + yeni mesajları görür; "sıkıştırmayı geri al" özeti kaldırır. Ayrıca: uygulama komutları modelin penceresini
   doldurmaz, model yokken / özet yazamazken özet mesajların ilk cümlelerinden çıkar ve bu söylenir, tarayıcıdaki gerçek yerel
   çalıştırıcıda (wllama) uzun sohbet "bağlama sığmadı" hatası vermez.
   Ağa çıkılmaz: Gemini taklit edilir; yerel model bellekte üretilen küçücük test modelidir (tinygguf.mjs), cevabı anlamsızdır.
   Çalıştırma:  node --test tests/e2e/compact.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/compact.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { tinyGguf } from './tinygguf.mjs';

const KEY = 'AIzaTEST_not_a_real_key_000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const json = (o) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
const say = (text) => json({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } });
const sse = (text) => ({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ choices: [{ index: 0, delta: { role: 'assistant', content: text } }] })}\n\ndata: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } })}\n\ndata: [DONE]\n\n` });
const SUM = '- Kullanıcı fotosentezin aşamalarını sordu; Class ışığa bağlı tepkimeleri anlattı.\n- Klorofilin ışığı soğurduğu konuşuldu.\n- Kullanıcı sınav için kısa notlar istiyor.';
const phone = process.env.E2E_DEVICE === 'phone';

/* ortak: sayfayı aç, defter oluştur, sohbet sekmesine geç */
async function openApp(t, { cfg, route } = {}) {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((c) => { localStorage.setItem('defter-theme', 'dark'); if (c && !localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify(c)); }, cfg || null);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  if (route) await route(ctx);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.compact);
  await page.evaluate(() => window.defterApp.createNb('Sıkıştırma denemesi')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  const toChat = async () => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); };
  await toChat();
  const count = () => page.evaluate(() => document.querySelectorAll('#msgs > .msg').length);
  const idle = () => page.waitForFunction(() => document.querySelector('#stop')?.hidden !== false && document.querySelector('#genBar')?.hidden !== false, null, { timeout: 60000 });
  /* yazıp gönderir; varsayılan bekleme: iki yeni mesaj (soru + cevap) ve işin bitmesi */
  const send = async (q, done) => {
    const n = await count(); await page.fill('#q', q); await page.press('#q', 'Enter');
    await page.waitForFunction(done || ((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2), n, { timeout: 60000 }); await idle(); await page.waitForTimeout(150);
  };
  const last = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
  const fold = () => page.evaluate(() => { const r = document.querySelector('#msgs .foldRow'); return r ? { text: r.innerText.replace(/\s+/g, ' ').trim(), open: r.getAttribute('aria-expanded') } : null; });
  const summary = () => page.evaluate(() => window.defterApp.compact.summary());
  return { page, errs, send, count, last, fold, summary, toChat, idle };
}
const geminiCfg = { engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: KEY, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: KEY } };
const isSum = (b) => (b.messages || []).some((m) => m.role === 'user' && /^KONUŞMA:/.test(String(m.content)));

test('Sohbeti sıkıştır: özet, katlama, modele giden bağlam, geri al, kalıcılık', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const bodies = []; let sumMode = 'ok', answers = 0;
  const A = await openApp(t, { cfg: geminiCfg, route: (ctx) => ctx.route('https://generativelanguage.googleapis.com/**', (r) => {
    const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (q.method() === 'GET') return r.fulfill(json({ data: [{ id: 'gemini-3.5-flash-lite' }] }));
    const b = JSON.parse(q.postData() || '{}'); bodies.push(b);
    const text = isSum(b) ? (sumMode === 'ok' ? SUM : 'Tamam.') : `Cevap ${++answers}: ışık enerjisi kimyasal enerjiye çevrilir.`;
    return r.fulfill(b.stream ? sse(text) : say(text));
  }) });
  const { page, send } = A;
  const flat = (b) => JSON.stringify(b.messages);

  await t.test('uygulama komutları modelin 6 mesajlık penceresini doldurmaz', async () => {
    for (let i = 1; i <= 4; i++) await send(`Soru ${i}: fotosentezin ${i}. aşamasını anlat`);
    await send('saat kaç'); await send('12 çarpı 7 kaç'); /* modelsiz anlık komutlar: her biri sohbete soru + cevap düşürür */
    assert.equal(await A.count(), 12);
    await send('Soru 5: fotosentez nerede olur?');
    const b = bodies.at(-1); assert.ok(!isSum(b));
    assert.match(flat(b), /Soru 2: fotosentezin/, 'araya iki komut girse de önceki üç soru-cevap modele gider');
    assert.match(flat(b), /Soru 4: fotosentezin/);
    assert.doesNotMatch(flat(b), /Soru 1: fotosentezin/, 'pencere son altı içerik mesajıyla sınırlı');
    assert.doesNotMatch(flat(b), /ÖNCEKİ KONUŞMANIN ÖZETİ/, 'sıkıştırılmamış sohbette özet notu yok');
    assert.match(String(b.messages[0].content), /ÇALIŞMA KURALLARI[\s\S]*Bilmediğini uydurma/, 'asistanın çalışma kuralları sistem notunda');
  });

  await t.test('sohbet uzayınca ipucu çıkar; ipucundaki düğme sohbeti sıkıştırır', async () => {
    await send('Soru 6: klorofil nedir?');
    const note = page.locator('.cmpNote'); await note.waitFor({ state: 'visible', timeout: 5000 });
    assert.match(await note.innerText(), /Sohbet uzadı: model yalnız son mesajları görüyor\./);
    const before = bodies.length;
    await note.locator('.cnA').click();
    await page.waitForSelector('#msgs > .msg.sumMsg'); await A.idle();
    assert.equal(bodies.length - before, 1, 'özet için tek model isteği');
    const sb = bodies[before]; assert.ok(isSum(sb));
    const tr = String(sb.messages.at(-1).content);
    assert.match(tr, /Kullanıcı: Soru 1: fotosentezin 1\. aşamasını anlat\nClass: Cevap 1:/);
    assert.match(tr, /Kullanıcı: Soru 6: klorofil nedir\?/);
    assert.doesNotMatch(tr, /saat kaç|çarpı|84/, 'uygulama komutları özete girmez');
    const txt = await A.last();
    assert.match(txt, /Sohbet sıkıştırıldı · 12 mesaj \([\d.]+ karakter\) → \d+ karakterlik özet/);
    assert.match(txt, /Klorofilin ışığı soğurduğu konuşuldu\./);
    assert.match(txt, /Eski mesajlar silinmedi/);
    assert.deepEqual(await A.fold(), { text: '16 eski mesaj Göster', open: 'false' });
    assert.equal(await A.count(), 1, 'ekranda yalnız özet mesajı; öncekiler katlı');
    assert.match(await A.summary(), /Kullanıcı sınav için kısa notlar istiyor\./);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/compact-ozet-${phone ? 'phone' : 'pc'}.png` });
  });

  await t.test('sonraki soruda model özeti ve yalnız yeni mesajları görür', async () => {
    await send('Peki klorofil ne işe yarar?');
    const b = bodies.at(-1); const sys = String(b.messages[0].content);
    assert.match(sys, /ÖNCEKİ KONUŞMANIN ÖZETİ[\s\S]*Klorofilin ışığı soğurduğu konuşuldu\./);
    assert.doesNotMatch(flat(b), /Soru 1: fotosentezin|Soru 4: fotosentezin/, 'özetlenen eski mesajlar artık gönderilmez');
    assert.match(flat(b), /Soru 6: klorofil nedir\?/, 'özetten önceki son soru-cevap kelimesi kelimesine taşınır');
    assert.doesNotMatch(JSON.stringify(b.messages.slice(1)), /Sohbet sıkıştırıldı/, 'özet mesajı geçmişte ayrıca yinelenmez');
    assert.equal(b.messages.at(-1).role, 'user'); assert.match(String(b.messages.at(-1).content), /Peki klorofil ne işe yarar\?/);
  });

  await t.test('katlanan mesajlar açılır / kapanır (dokunarak ve yazarak); durum sorulur', async () => {
    await page.click('#msgs .foldRow');
    assert.deepEqual(await A.fold(), { text: '16 eski mesaj Gizle', open: 'true' });
    assert.equal(await A.count(), 20, '16 eski + komut balonu yok (düğmeyle sıkıştırıldı) + özet + yeni soru-cevap');
    await page.click('#msgs .foldRow'); assert.equal(await A.count(), 3);
    await send('eski mesajları göster', () => document.querySelector('#msgs .foldRow')?.getAttribute('aria-expanded') === 'true');
    assert.equal(await A.count(), 20);
    await send('eski mesajları gizle', () => document.querySelector('#msgs .foldRow')?.getAttribute('aria-expanded') === 'false');
    await send('sohbet özeti');
    const st = await A.last();
    assert.match(st, /Sohbet durumu/); assert.match(st, /Sıkıştırıldı: 12 mesaj \d+ karakterlik özete indi \(özeti model yazdı\)\. Özetten sonra 2 yeni mesaj var\./);
    assert.match(st, /Otomatik sıkıştırma kapalı/);
  });

  await t.test('sayfa yenilenince özet ve katlama kalır', async () => {
    await page.reload(); await page.waitForFunction(() => window.defterApp?.compact && document.querySelector('#msgs .foldRow'), null, { timeout: 20000 });
    await A.toChat();
    assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./);
    assert.equal((await A.fold()).open, 'false');
  });

  await t.test('sıkıştırmayı geri al: özet gider, eski mesajlar açılır, model yine son mesajları görür', async () => {
    await send('sıkıştırmayı geri al');
    assert.match(await A.last(), /Sıkıştırma geri alındı: özet kaldırıldı, eski mesajlar yeniden açık\./);
    assert.equal(await A.fold(), null); assert.equal(await A.summary(), '');
    assert.equal(await page.locator('#msgs > .msg.sumMsg').count(), 0);
    await send('Soru 7: ışık olmazsa ne olur?');
    assert.doesNotMatch(flat(bodies.at(-1)), /ÖNCEKİ KONUŞMANIN ÖZETİ/);
  });

  await t.test('kısa sohbette gerek yok der; model özet yazamazsa ilk cümlelerden çıkarır ve bunu söyler', async () => {
    await page.evaluate(() => window.defterApp.newChat()); await page.waitForFunction(() => !document.querySelector('#msgs > .msg'));
    await send('Soru A: mitoz nedir?');
    const before = bodies.length;
    await send('sohbeti sıkıştır');
    assert.match(await A.last(), /Sohbet henüz kısa \(2 mesaj\): model hepsini zaten görüyor, sıkıştırmaya gerek yok\./);
    assert.equal(bodies.length, before, 'kısa sohbette model isteği harcanmaz');
    await send('Soru B: mayoz nedir?'); await send('Soru C: aralarındaki fark ne?');
    sumMode = 'bad';
    await send('sohbeti sikistir', () => !!document.querySelector('#msgs > .msg.sumMsg'));
    const txt = await A.last();
    assert.match(txt, /Sohbet sıkıştırıldı · 6 mesaj/);
    assert.match(txt, /Model özet yazamadı; özet, mesajların ilk cümlelerinden çıkarıldı\./);
    assert.match(await A.summary(), /Soru A: mitoz nedir\?/);
    assert.deepEqual(await A.fold(), { text: '8 eski mesaj Göster', open: 'false' });
  });

  assert.deepEqual(A.errs, []);
});

test('Sohbeti sıkıştır: model yokken (Demo) özet ilk cümlelerden çıkar, ağ isteği yok', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  let calls = 0;
  const A = await openApp(t, { route: (ctx) => ctx.route(/generativelanguage|openai\.com|huggingface/, (r) => { calls++; return r.abort(); }) });
  const { page, send } = A;
  await page.evaluate(() => document.querySelector('#demoBtn').click());
  for (let i = 1; i <= 3; i++) await send(`Deneme sorusu ${i}: bu bir denemedir.`);
  await send('sohbeti sıkıştır', () => !!document.querySelector('#msgs > .msg.sumMsg'));
  const txt = await A.last();
  assert.match(txt, /Sohbet sıkıştırıldı · 6 mesaj/);
  assert.match(txt, /Model yüklü olmadığı için özet, mesajların ilk cümlelerinden çıkarıldı\./);
  assert.match(await A.summary(), /Deneme sorusu 1/);
  assert.equal(calls, 0);
  assert.deepEqual(A.errs, []);
});

test('Yerel model (wllama): uzun sohbet bağlama sığdırılır, "sığmadı" hatası çıkmaz', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const TINY = tinyGguf();
  const A = await openApp(t);
  const { page, send } = A;
  const logs = []; page.on('console', (m) => { if (/exceed|context size/i.test(m.text())) logs.push(m.text().slice(0, 200)); });
  /* modeli diskten yükle: Model penceresi → dosya seç, bağlam 2048 */
  await page.evaluate(() => { document.querySelector('#modelDlg').showModal(); for (const d of document.querySelectorAll('#modelDlg details')) d.open = true; });
  await page.setInputFiles('#ggufFile', { name: 'tiny.gguf', mimeType: 'application/octet-stream', buffer: TINY });
  await page.selectOption('#nctx', '2048');
  await page.evaluate(() => { const g = document.querySelector('#useGpu'); if (g?.checked) g.click(); document.querySelector('#loadBtn').click(); });
  await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 120000 });
  await A.toChat();
  const long = (k) => `Soru ${k}: ` + 'Bu konuda ayrıntılı bilgi verir misin, özellikle kaynakların ve modelin nasıl kullanılacağı ile ilgili bölümü merak ediyorum. '.repeat(11);
  let cut = 0;
  for (let k = 1; k <= 4; k++) {
    await send(long(k));
    const err = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg.err')].at(-1)?.innerText || '');
    assert.equal(err, '', `${k}. uzun mesajda hata çıkmamalı`);
    const f = await page.evaluate(() => window.defterApp.compact.lastFit());
    assert.ok(f && f.limit > 0 && f.tokens <= f.limit, `istek bağlama sığdırıldı (${f?.tokens} ≤ ${f?.limit})`);
    cut += f.dropped + f.clipped;
  }
  assert.ok(cut > 0, 'bu kadar uzun sohbette en az bir kez eski mesaj atıldı ya da uzun parça kırpıldı');
  assert.deepEqual(logs, [], 'çalıştırıcı "bağlam aşıldı" demedi');
  assert.equal(await A.count(), 8);
  assert.deepEqual(A.errs, []);
});
