/* Class yönlendirici (OmniRoute özellikleri Class'ın içinde): her şey sohbetten yazıyla, adım adım. Uçtan uca, gerçek tarayıcı; ağ TEST TAKLİDİ.
   Çalıştırma:  node --test tests/e2e/router.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/router.e2e.mjs
   - kurulum: katılanlar → rota → tasarruf → gerçek deneme mesajı → "sohbet yönlendiriciyle mi?"
   - sohbet: yanıtın üstünde hangi sağlayıcının verdiği yazar; istek seçilen hedefin modeliyle gider
   - zincir: ad → modeller → yöntem; Gemini 429 → Groq yanıtlar (çip + bildirim), sonraki mesajda soğuyan atlanır
   - durum, kullanım raporu, kurul (iki model + birleştirme), yedek anahtar, fiyatlar, kapatınca önceki modele dönüş */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const GKEY = 'AIzaTEST_not_a_real_key_000000000000';
const QKEY = 'gsk_TESTabcdefghijklmnopqrstuvwxyz0123';
const QKEY2 = 'gsk_TEST2bcdefghijklmnopqrstuvwxyz9876';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-expose-headers': 'retry-after' };
const json = (status, obj, extra = {}) => ({ status, headers: { ...CORS, 'content-type': 'application/json', ...extra }, body: JSON.stringify(obj) });
const reply = (text) => json(200, { choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 40, completion_tokens: 6, total_tokens: 46 } });
const lastUser = (b) => String([...(b.messages || [])].reverse().find((m) => m.role === 'user')?.content || '');

test('Class yönlendirici sohbetten adım adım', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  /* sohbet: Gemini; Gemini ve Groq anahtarları kayıtlı (yönlendiriciye katılabilirler) */
  await ctx.addInitScript(([g, q]) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: g, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: g, groq: q } })); }, [GKEY, QKEY]);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  /* yereller kapalı (Ollama / LM Studio) */
  await ctx.route(/^http:\/\/(localhost|127\.0\.0\.1):(11434|1234)\//, (r) => r.abort('failed'));
  const P = { gemini: { mode: 'ok', chats: [], label: 'Gemini', model: 'gemini-3.5-flash-lite' }, groq: { mode: 'ok', chats: [], label: 'Groq', model: 'llama-3.1-8b-instant' } };
  const mock = (name) => (r) => {
    const req = r.request(); const p = P[name];
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (new URL(req.url()).pathname.endsWith('/models')) return r.fulfill(json(200, { data: [{ id: p.model }] }));
    const b = JSON.parse(req.postData() || '{}'); p.chats.push({ ...b, auth: req.headers().authorization || '' });
    if (p.mode === '429') return r.fulfill(json(429, { error: { message: 'Rate limit reached' } }, { 'retry-after': '30' }));
    if (p.mode === '503') return r.fulfill(json(503, { error: { message: 'Service unavailable' } }));
    const u = lastUser(b);
    if (/^Aşağıda aynı soruya/.test(u)) return r.fulfill(reply(`${p.label} kurul özeti: iki cevap birleştirildi.`));
    if (/Yalnız "tamam" yaz/.test(u)) return r.fulfill(reply('tamam'));
    return r.fulfill(reply(`${p.label} cevabı burada.`));
  };
  await ctx.route('https://generativelanguage.googleapis.com/**', mock('gemini'));
  await ctx.route('https://api.groq.com/**', mock('groq'));
  let orHits = 0;
  await ctx.route('https://openrouter.ai/api/v1/models', (r) => { orHits++; return r.fulfill(json(200, { data: [{ id: 'google/gemini-3.5-flash-lite', pricing: { prompt: '0.0000001', completion: '0.0000004' } }, { id: 'meta-llama/llama-3.1-8b-instruct', pricing: { prompt: '0.00000002', completion: '0.00000005' } }] })); });

  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS|Access-Control|net::ERR|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Yönlendirici', quiet: true })); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const say = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const waitTitle = (sel, re) => page.waitForFunction(([s, src]) => new RegExp(src).test([...document.querySelectorAll(`${s} .ccTitle`)].at(-1)?.textContent || ''), [sel, re.source], { timeout: 15000 });
  const doneLines = (sel) => page.$$eval(`${sel} .ccDone li`, (a) => a.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  const lastMsg = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
  const waitLast = (re, ms = 20000) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), re.source, { timeout: ms });
  const chip = () => page.evaluate(() => { const c = [...document.querySelectorAll('#msgs > .msg')].at(-1)?.querySelector('.mRoute'); return c ? { text: c.textContent, title: c.title, fell: c.classList.contains('fell') } : null; });
  const shot = async (name, sel) => { if (!SHOTS) return; await page.waitForTimeout(300); const c = page.locator(sel).last(); await c.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'telefon' : 'pc'}.png` }); };
  const cfg = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));
  const state = () => page.evaluate(() => localStorage.getItem('class-router-state') || '');

  await t.test('kurulum: katılanlar → rota → tasarruf → deneme → sohbet yönlendiriciyle', async () => {
    await say('yönlendirici kur');
    await waitTitle('.ccRoute', /Hangi sağlayıcılar katılsın\?/);
    await page.waitForFunction(() => /kapalı görünüyor/.test(document.querySelector('.ccRoute')?.innerText || ''), null, { timeout: 10000 });
    const on = await page.$$eval('.ccRoute .ccOpt.on b', (a) => a.map((x) => x.firstChild.textContent.trim()));
    assert.deepEqual(on, ['Gemini', 'Groq'], 'anahtarı kayıtlı olanlar seçili gelir');
    await shot('yon-1-katilanlar', '.ccRoute');
    await say('gemini, groq');
    await waitTitle('.ccRoute', /Nasıl yönlendireyim\?/);
    assert.deepEqual(await doneLines('.ccRoute'), ['Katılanlar: Gemini, Groq']);
    assert.equal(await page.locator('.ccRoute .ccOpt').count(), 8, '7 otomatik profil + kendi zincirim');
    await shot('yon-2-rota', '.ccRoute');
    await say('1');
    await waitTitle('.ccRoute', /Token tasarrufu açılsın mı\?/);
    await say('hafif');
    await waitTitle('.ccRoute', /Sohbet yönlendiriciyle çalışsın mı\?/);
    const dl = await doneLines('.ccRoute');
    assert.deepEqual(dl.slice(0, 3), ['Katılanlar: Gemini, Groq', 'Rota: auto', 'Tasarruf: Hafif']);
    assert.match(dl[3], /^Deneme: (Gemini · gemini-3\.5-flash-lite|Groq · llama-3\.1-8b-instant) yanıt verdi \(\d+ ms\)$/);
    assert.match(await page.textContent('.ccRoute .ccWho'), /Şu an sohbet: .*Gemini|gemini-3\.5-flash-lite/);
    await say('evet');
    await waitLast(/Class yönlendirici açık/);
    const txt = await lastMsg();
    assert.match(txt, /Sohbet artık auto \(Dengeli\) ile çalışıyor/);
    assert.match(txt, /Deneme sırası şu an: 1\. .* · 2\. /);
    assert.match(txt, /Sohbet: Evet ✓/);
    assert.equal(txt.split('yanıt verdi').length - 1, 1, 'deneme sonucu bir kez yazılır');
    await shot('yon-3-acik', '#msgs > .msg:last-child');
    const c = await cfg();
    assert.deepEqual([c.engine, c.api.provider, c.api.model], ['openai', 'router', 'auto']);
    assert.deepEqual(c.router.members, ['gemini', 'groq']); assert.equal(c.router.save, 'light'); assert.equal(c.router.prev.api.provider, 'gemini');
    await page.waitForFunction(() => (localStorage.getItem('class-router-state') || '').length > 10, null, { timeout: 5000 });
    const st = await state(); assert.ok(!st.includes(GKEY) && !st.includes(QKEY), 'durum dosyasında anahtar yok');
  });

  await t.test('sohbet yönlendiriciden: yanıtın üstünde kim verdi, istek hedefin modeliyle', async () => {
    const n = P.gemini.chats.length + P.groq.chats.length;
    await say('Merhaba, nasılsın?');
    await waitLast(/(Gemini|Groq) cevabı burada/);
    const ch = await chip();
    assert.ok(ch, 'yönlendirici çipi var');
    assert.match(ch.text, /^(Gemini · gemini-3\.5-flash-lite|Groq · llama-3\.1-8b-instant)$/);
    assert.equal(ch.fell, false);
    const sent = [...P.gemini.chats, ...P.groq.chats].slice(n);
    assert.equal(sent.length, 1, 'tek istek');
    assert.ok([P.gemini.model, P.groq.model].includes(sent[0].model), `model: ${sent[0].model}`);
    assert.ok(Array.isArray(sent[0].tools) && sent[0].tools.length > 0, 'asistan araçlarıyla (tek model)');
  });

  await t.test('zincir: ad → modeller → yöntem; Gemini 429 → Groq yanıtlar, sonra Gemini atlanır', async () => {
    await say('zincir oluştur');
    await waitTitle('.ccRoute', /Zincirin adı ne olsun\?/);
    await say('Yedekli');
    await waitTitle('.ccRoute', /Hangi modeller, hangi sırayla\?/);
    await say('gemini, groq');
    await waitTitle('.ccRoute', /Hangi yöntemle\?/);
    assert.equal(await page.locator('.ccRoute .ccOpt').count(), 14, '14 yöntem');
    await shot('yon-4-yontem', '.ccRoute');
    await say('sırayla');
    await waitTitle('.ccRoute', /Sohbet Yedekli zinciriyle çalışsın mı\?/);
    assert.deepEqual(await doneLines('.ccRoute'), ['Ad: Yedekli', 'Modeller: Gemini · gemini-3.5-flash-lite → Groq · llama-3.1-8b-instant', 'Yöntem: Sırayla (priority)']);
    await say('evet');
    await waitLast(/Yedekli zinciri kaydedildi · Sırayla · sohbet artık bu zincirle çalışıyor/);
    assert.equal((await cfg()).api.model, 'Yedekli');

    P.gemini.mode = '429';
    const g0 = P.gemini.chats.length;
    await say('Bir soru daha: fotosentez nedir?');
    await waitLast(/Groq cevabı burada/);
    const ch = await chip();
    assert.equal(ch.text, '↪ Groq · llama-3.1-8b-instant'); assert.equal(ch.fell, true, 'yedeğe geçildi işareti');
    assert.match(ch.title, /✗ Gemini · gemini-3\.5-flash-lite: HTTP 429/);
    await page.waitForFunction(() => /^Gemini: kota \/ hız sınırı → Groq · llama-3\.1-8b-instant yanıtladı\.$/.test(window.defterApp.noteText()), null, { timeout: 5000 });
    assert.equal(P.gemini.chats.length, g0 + 1, 'Gemini bir kez denendi (tek anahtar)');
    await shot('yon-5-yedege-gecti', '#msgs > .msg:last-child');

    const g1 = P.gemini.chats.length;
    await say('Peki klorofil ne işe yarar?');
    await waitLast(/Groq cevabı burada/);
    assert.equal(P.gemini.chats.length, g1, 'kota bekleyen Gemini atlandı');
    assert.equal((await chip()).fell, false, 'atlanan hedef yedeğe geçiş sayılmaz');
  });

  await t.test('durum tablosu ve kullanım raporu', async () => {
    await say('yönlendirici durumu');
    await waitTitle('.ccRoute', /Ne yapalım\?/);
    const md = await page.locator('.ccRoute .ccMd').last().innerText();
    assert.match(md, /rota: Yedekli zinciri \(Sırayla\)/);
    assert.match(md, /Groq · llama-3\.1-8b-instant\s+✓ hazır/);
    assert.match(md, /Gemini · gemini-3\.5-flash-lite\s+⏸ kota bekliyor \(\d+ sn\)/);
    await shot('yon-6-durum', '.ccRoute');
    await say('2');
    await waitLast(/Kullanım raporu/);
    const u = await lastMsg();
    assert.match(u, /Groq · llama-3\.1-8b-instant\s+\d+ · %100\s+\d+ \/ \d+ ms\s+[\d.]+ \/ [\d.]+ · /);
    assert.match(u, /Gemini · gemini-3\.5-flash-lite\s+1 · %0\s+—/);
    assert.equal(await page.evaluate(() => { const t = [...document.querySelectorAll('#msgs > .msg')].at(-1).querySelector('.mdTbl'); return t.scrollWidth - t.clientWidth; }) <= 1, true, 'tablo yana kaymaz: ' + await page.evaluate(() => { const t = [...document.querySelectorAll('#msgs > .msg')].at(-1).querySelector('.mdTbl'); return [t.scrollWidth, t.clientWidth, [...t.querySelectorAll('th')].map((x) => x.offsetWidth).join(',')].join(' '); }));
    assert.match(u, /Toplam: \d+ istek/); assert.match(u, /Bugün: \d+ istek/);
    await shot('yon-7-kullanim', '#msgs > .msg:last-child');
  });

  await t.test('kurul: iki modele aynı anda sorulur, ilki birleştirir', async () => {
    await say('yönlendiriciyi sıfırla');
    await waitLast(/Yönlendirici sıfırlandı/);
    P.gemini.mode = 'ok';
    await say('zincir oluştur');
    await waitTitle('.ccRoute', /Zincirin adı ne olsun\?/);
    await say('Kurul');
    await waitTitle('.ccRoute', /Hangi modeller, hangi sırayla\?/);
    await say('1 2');
    await waitTitle('.ccRoute', /Hangi yöntemle\?/);
    await say('kurul');
    await waitTitle('.ccRoute', /Sohbet Kurul zinciriyle çalışsın mı\?/);
    await say('evet');
    await waitLast(/Kurul zinciri kaydedildi · Kurul/);
    const g = P.gemini.chats.length, q = P.groq.chats.length;
    await say('Işık tepkimesi nerede olur?');
    await waitLast(/Gemini kurul özeti/);
    const gs = P.gemini.chats.slice(g), qs = P.groq.chats.slice(q);
    assert.equal(qs.length, 1, 'Groq panelde bir kez');
    assert.equal(gs.length, 2, 'Gemini: panel + birleştirme');
    assert.match(lastUser(gs[1]), /^Aşağıda aynı soruya/);
    assert.match(lastUser(gs[1]), /Groq cevabı burada/, 'birleştirme diğer cevabı görür');
    assert.ok(!gs[0].tools && !qs[0].tools, 'kurulda araçlar yazıyla (birden çok model)');
    assert.equal((await chip()).text, 'Kurul · 2 model');
    await shot('yon-8-kurul', '#msgs > .msg:last-child');
  });

  await t.test('yedek anahtar: sohbet kutusuna yapıştırılır, sohbette görünmez', async () => {
    await say('groq için yedek anahtar ekle');
    await waitTitle('.ccKey', /Groq için yedek anahtarı yapıştır/);
    await say(QKEY2);
    await waitLast(/Groq için yedek anahtar eklendi · toplam 2 anahtar/);
    assert.doesNotMatch(await page.textContent('#msgs'), new RegExp(QKEY2));
    const c = await cfg(); assert.equal(c.apiKeys.groq, QKEY); assert.deepEqual(c.keyPool.groq, [QKEY2]);
  });

  await t.test('fiyatlar ve maliyet, kapatınca önceki modele dönüş', async () => {
    await say('fiyatları güncelle');
    await waitLast(/model fiyatı güncellendi/);
    assert.equal(orHits, 1);
    await say('kullanım raporu');
    await waitLast(/Kullanım raporu/);
    const rep = await lastMsg();
    assert.match(rep, /Gemini · gemini-3\.5-flash-lite[^\n]*≈(\$0\.\d+|<\$0\.0001)/, 'Gemini maliyeti sonradan öğrenilen fiyatla (≈): ' + rep);
    await say('yönlendiriciyi kapat');
    await waitLast(/Yönlendirici kapandı; sohbet yeniden Gemini · gemini-3\.5-flash-lite ile çalışıyor/);
    const c = await cfg(); assert.deepEqual([c.api.provider, c.api.model, c.api.key], ['gemini', 'gemini-3.5-flash-lite', GKEY]);
    const n = P.gemini.chats.length;
    await say('Teşekkürler');
    await waitLast(/Gemini cevabı burada/);
    assert.equal(P.gemini.chats.at(-1).model, 'gemini-3.5-flash-lite'); assert.ok(P.gemini.chats.length > n);
    assert.equal(await chip(), null, 'yönlendirici kapalıyken çip yok');
    const over = await page.evaluate(() => ({ cards: [...document.querySelectorAll('#msgs .ccCard, #msgs .msg')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className), page: document.documentElement.scrollWidth - innerWidth }));
    assert.deepEqual(over.cards, [], 'yatay taşma yok'); assert.ok(over.page <= 1, 'sayfa yatay kaymaz');
    assert.deepEqual(errs, []);
  });
});
