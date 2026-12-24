/* Sohbet veri kaybetmesin (v2.1.30): silinen mesaj geri alınır, "Sohbeti temizle" silmez (Konular'a taşır), arama süzgeci gönderimde temizlenir
   ve sonuç yokken boş ekran kalmaz, yazı kutusundaki taslak yenilemede korunur, hata veren cevap "Yeniden dene" ile yeniden sorulur,
   cevap gelirken ← düğmesine basınca soru ve cevap kaybolmaz, Konular'da silinen eski sohbet geri alınır.
   Ağa çıkılmaz: Gemini taklit edilir.
   Çalıştırma:  node --test tests/e2e/chatsafe.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/chatsafe.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { pw, serve, appContext, menuLabels } from './helpers.mjs';

const KEY = 'AIzaTEST_not_a_real_key_000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const json = (o, status = 200) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
const say = (text) => json({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } });
const sse = (text) => ({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ choices: [{ index: 0, delta: { role: 'assistant', content: text } }] })}\n\ndata: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } })}\n\ndata: [DONE]\n\n` });
const phone = process.env.E2E_DEVICE === 'phone';
const geminiCfg = { engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: KEY, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: KEY } };

async function openApp(t, { answer, cfg = geminiCfg }) {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((c) => { localStorage.setItem('defter-theme', 'dark'); if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify(c)); }, cfg);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const bodies = [];
  await ctx.route('https://generativelanguage.googleapis.com/**', async (r) => {
    const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (q.method() === 'GET') return r.fulfill(json({ data: [{ id: 'gemini-3.5-flash-lite' }] }));
    const b = JSON.parse(q.postData() || '{}'); bodies.push(b);
    const a = await answer?.(b, bodies.length);
    if (a && a.status) return r.fulfill(a).catch(() => {});
    return r.fulfill(b.stream ? sse(a) : say(a)).catch(() => {});
  });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  const ready = () => page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.compact);
  const toChat = async () => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); };
  await page.goto(`${base}/index.html?nocoi`); await ready();
  await page.evaluate(() => window.defterApp.createNb('Veri kaybı denemesi')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  await toChat();
  const nbId = await page.evaluate(() => window.defterApp.current().id);
  const count = () => page.evaluate(() => document.querySelectorAll('#msgs > .msg').length);
  const idle = () => page.waitForFunction(() => document.querySelector('#stop')?.hidden !== false && document.querySelector('#genBar')?.hidden !== false, null, { timeout: 60000 });
  const send = async (q, done) => {
    const n = await count(); await page.fill('#q', q); await page.press('#q', 'Enter');
    await page.waitForFunction(done || ((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2), n, { timeout: 60000 }); await idle(); await page.waitForTimeout(150);
  };
  const texts = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].filter((x) => !x.hidden).map((x) => (x.querySelector('.mBd')?.innerText || '').trim()));
  const stored = () => page.evaluate(async (id) => ((await window.defterApp.db.get('chat:' + id)) || []).map((m) => ({ id: m.id, role: m.role, text: m.text, err: !!m.err, stopped: !!m.stopped, live: !!m.live })), nbId);
  const hist = () => page.evaluate(async (id) => ((await window.defterApp.db.get('chats:' + id)) || []).map((h) => ({ title: h.title, n: h.n, msgs: (h.msgs || []).length, part: !!h.part, ids: (h.msgs || []).map((m) => m.id) })), nbId);
  const search = (v) => page.evaluate((x) => { const q = document.querySelector('#chSearch'); q.value = x; q.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  /* sohbete doğrudan soru-cevap ekler (model isteği olmadan): uzun sohbet kurmak için */
  const inject = (n, tag) => page.evaluate(([k, g]) => { for (let i = 1; i <= k; i++) { window.defterApp.say(`${g} soru ${i}: bunu açıklar mısın?`, '', { role: 'user' }); window.defterApp.say(`${g} cevap ${i}: kısa bir açıklama.`, ''); } }, [n, tag]);
  const fold = () => page.evaluate(() => { const r = document.querySelector('#msgs .foldRow'); return r ? { text: r.innerText.replace(/\s+/g, ' ').trim(), open: r.getAttribute('aria-expanded'), title: r.title } : null; });
  const reload = async (min = 1) => { await page.waitForTimeout(600); await page.reload(); await ready(); await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length >= k, min, { timeout: 20000 }); await toChat(); };
  return { page, errs, bodies, send, count, idle, texts, stored, hist, search, toChat, ready, nbId, base, inject, fold, reload };
}
/* gerçek akışlı sahte sağlayıcı: ilk parçayı yazar; st.hold açıksa bağlantıyı açık bırakır (cevap yarıda kalır) */
const ch = (delta, fin = null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: fin }] })}\n\n`;
function slowProvider() {
  const st = { hold: true, hits: 0, open: new Set() };
  /* bekletilen cevabı tamamlar (akış olağan biçimde biter) */
  st.finish = () => { for (const res of [...st.open]) { res.write(ch({ content: 'Büyük Patlama ile başladı.' }, 'stop')); res.end('data: [DONE]\n\n'); } };
  const srv = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS).end(); return; }
    if (req.url.endsWith('/models')) { res.writeHead(200, { ...CORS, 'content-type': 'application/json' }).end('{"data":[{"id":"yavas"}]}'); return; }
    for await (const c of req) void c;
    st.hits++; st.open.add(res); let closed = false; res.on('close', () => { closed = true; st.open.delete(res); });
    res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream' });
    if (st.delay) { await new Promise((r) => setTimeout(r, st.delay)); if (closed) return; } /* ilk sözcük gecikir */
    res.write(ch({ role: 'assistant', content: 'Evren yaklaşık 13,8 milyar yıl önce ' }));
    if (st.hold) return;
    await new Promise((r) => setTimeout(r, 60));
    if (!closed) { res.write(ch({ content: 'Büyük Patlama ile başladı.' }, 'stop')); res.end('data: [DONE]\n\n'); }
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, st, base: `http://127.0.0.1:${srv.address().port}/v1` })));
}

test('Sohbet: sil + geri al, arama süzgeci, taslak, yeniden dene, "Sohbeti temizle" silmez', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  let fail = false, n = 0, hang = false, release = null;
  const A = await openApp(t, { answer: async () => { if (hang) await new Promise((r) => { release = r; }); return fail ? json({ error: { message: 'Internal error', code: 500 } }, 500) : `Cevap ${++n}: su buharlaşır, yoğuşur ve yağış olarak döner.`; } });
  const { page, send } = A;
  await send('Soru 1: su döngüsü nedir?');
  await send('Soru 2: yoğuşma ne demek?');
  assert.deepEqual((await A.texts()).map((x) => x.slice(0, 7)), ['Soru 1:', 'Cevap 1', 'Soru 2:', 'Cevap 2']);

  await t.test('Mesajı sil: onay sormaz, "Geri al" mesajı eski yerine koyar ve kayıt da geri gelir', async () => {
    await page.locator('#msgs > .msg').nth(1).locator('.mMore').click(); await page.getByRole('menuitem', { name: /^Mesajı sil/ }).click();
    assert.deepEqual((await A.texts()).map((x) => x.slice(0, 7)), ['Soru 1:', 'Soru 2:', 'Cevap 2']);
    await page.waitForFunction(() => /Mesaj silindi/.test(document.querySelector('.cnT')?.textContent || ''));
    assert.equal((await A.stored()).length, 3, 'silme kaydedildi');
    await page.click('.cnA');
    assert.deepEqual((await A.texts()).map((x) => x.slice(0, 7)), ['Soru 1:', 'Cevap 1', 'Soru 2:', 'Cevap 2'], 'mesaj eski yerinde');
    await page.waitForTimeout(200);
    assert.deepEqual((await A.stored()).map((m) => m.text.slice(0, 7)), ['Soru 1:', 'Cevap 1', 'Soru 2:', 'Cevap 2']);
  });

  await t.test('Mesajlarda ara: sonuç yokken boş ekran yerine tek satır ve "Aramayı temizle"; mesaj gönderince süzgeç temizlenir', async () => {
    await A.search('böyle bir söz yok');
    assert.equal((await A.texts()).length, 0);
    assert.match(await page.locator('#msgs > .chNone').innerText(), /“böyle bir söz yok” için sonuç yok\./);
    await page.click('#msgs > .chNone button');
    assert.equal((await A.texts()).length, 4); assert.equal(await page.inputValue('#chSearch'), '');
    assert.equal(await page.locator('#msgs > .chNone').count(), 0);
    await A.search('yoğuşma'); assert.equal((await A.texts()).length, 1);
    await send('Soru 3: buharlaşma neden olur?');
    assert.equal(await page.inputValue('#chSearch'), '', 'gönderince arama kutusu boşaldı');
    assert.deepEqual((await A.texts()).map((x) => x.slice(0, 7)), ['Soru 1:', 'Cevap 1', 'Soru 2:', 'Cevap 2', 'Soru 3:', 'Cevap 3'], 'yeni soru ve cevabı görünüyor');
  });

  await t.test('Taslak: yazı kutusundaki yarım mesaj sayfa yenilenince geri gelir; gönderilince silinir', async () => {
    await page.fill('#q', 'yarım kalan bir soru: bulutlar nasıl');
    await page.reload(); await A.ready(); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 6, null, { timeout: 20000 }); await A.toChat();
    assert.equal(await page.inputValue('#q'), 'yarım kalan bir soru: bulutlar nasıl');
    await page.fill('#q', 'Soru 4: bulutlar nasıl oluşur?'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 8); await A.idle();
    assert.equal(await page.evaluate((id) => localStorage.getItem('class-draft:' + id), A.nbId), null, 'gönderilen mesaj taslak olarak kalmadı');
    await page.reload(); await A.ready(); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 8, null, { timeout: 20000 }); await A.toChat();
    assert.equal(await page.inputValue('#q'), '');
  });

  await t.test('Hata veren cevap: "Yeniden dene" düğmesi ve yazılan "tekrar dene" aynı soruyu yeniden gönderir', async () => {
    fail = true;
    await send('Soru 5: dolu nasıl oluşur?');
    assert.equal(await page.locator('#msgs > .msg.err').count(), 1);
    assert.equal(await page.locator('#msgs > .msg.err .errRetry').innerText(), 'Yeniden dene');
    const before = await A.count(); const sent = A.bodies.length;
    fail = false;
    await page.click('#msgs > .msg.err .errRetry');
    await page.waitForFunction(() => !document.querySelector('#msgs > .msg.err') && /Cevap \d+/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), null, { timeout: 30000 }); await A.idle();
    assert.equal(await A.count(), before, 'hata mesajı yerine cevap geldi; soru yinelenmedi');
    assert.ok(A.bodies.length > sent);
    assert.match(JSON.stringify(A.bodies.at(-1).messages.at(-1)), /Soru 5: dolu nasıl oluşur\?/);
    fail = true;
    await send('Soru 6: kırağı nedir?');
    assert.equal(await page.locator('#msgs > .msg.err').count(), 1);
    fail = false; const n2 = await A.count();
    await page.fill('#q', 'tekrar dene'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => !document.querySelector('#msgs > .msg.err') && /Cevap \d+/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), null, { timeout: 30000 }); await A.idle();
    assert.equal(await A.count(), n2, '"tekrar dene" sohbete yeni soru olarak eklenmedi');
    assert.ok(!(await A.texts()).some((x) => /^tekrar dene$/i.test(x)));
    assert.match(JSON.stringify(A.bodies.at(-1).messages.at(-1)), /Soru 6: kırağı nedir\?/);
    /* hata yokken "tekrar dene" sıradan bir mesajdır (modele gider) */
    const sent2 = A.bodies.length; await send('tekrar dene'); assert.ok(A.bodies.length > sent2);
  });

  await t.test('"Sohbeti temizle" menüde yok; yazılınca sohbet silinmez, Konular’a taşınır', async () => {
    const labels = await menuLabels(page);
    assert.ok(!labels.some((x) => /Sohbeti temizle/.test(x)), labels.join(' | '));
    assert.ok(labels.some((x) => /Yeni sohbet/.test(x)));
    const total = (await A.stored()).length;
    await page.fill('#q', 'sohbeti temizle'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => !document.querySelector('#msgs > .msg')); await page.waitForTimeout(300);
    const h = await A.hist();
    assert.equal(h.length, 1); assert.equal(h[0].msgs, total, 'bütün mesajlar Konular’da');
    /* az önce “yeniden dene” ile cevaplanan soru, gecikmeli denetimle bu boş sohbete geri konmamalı (2.1.32’ye kadar konuyordu) */
    await page.waitForTimeout(1600); assert.equal(await A.count(), 0, 'yeni sohbet boş kalır'); assert.equal((await A.stored()).length, 0);
  });

  await t.test('Durdurulan komutta "Yeniden dene": komut kendi yolundan yeniden çalışır (modele soru diye gitmez); kutudaki taslak yerinde kalır', async () => {
    await A.inject(5, 'Özetlik');
    hang = true; const n0 = A.bodies.length;
    await page.fill('#q', 'sohbeti sıkıştır'); await page.press('#q', 'Enter');
    for (let i = 0; i < 200 && A.bodies.length === n0; i++) await page.waitForTimeout(50);
    assert.ok(A.bodies.length > n0, 'özet için model çağrıldı');
    await page.click('#stop');
    await page.waitForFunction(() => /Sohbet sıkıştırma durduruldu\./.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), null, { timeout: 20000 }); await A.idle();
    hang = false; release?.();
    assert.equal(await page.locator('#msgs > .msg.err .errRetry').count(), 1, 'durdurulan komutta "Yeniden dene" var');
    await page.fill('#q', 'yarım kalan taslak');
    const n1 = A.bodies.length;
    await page.click('#msgs > .msg.err .errRetry');
    await page.waitForFunction(() => /Sohbet sıkıştırıldı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), null, { timeout: 30000 }); await A.idle();
    const raw = await page.evaluate(async (id) => (await window.defterApp.db.get('chat:' + id)) || [], A.nbId);
    assert.equal(raw.filter((m) => m.sum).length, 1, 'sohbet sıkıştırıldı');
    assert.equal(raw.filter((m) => m.role === 'user' && m.text === 'sohbeti sıkıştır').length, 1, 'komut balonu yinelenmedi');
    assert.ok(raw.filter((m) => m.role === 'user' && m.text === 'sohbeti sıkıştır').every((m) => m.cmd), 'komut sıradan soru olarak eklenmedi');
    assert.equal(A.bodies.length, n1 + 1, 'yalnız özet isteği gitti');
    assert.match(JSON.stringify(A.bodies.at(-1).messages), /Özetlik soru 1/, 'giden istek özet isteği');
    assert.equal(await page.locator('#msgs > .msg.err').count(), 0);
    assert.equal(await page.inputValue('#q'), 'yarım kalan taslak', 'kutudaki taslak yerinde');
    await page.fill('#q', '');
  });
  assert.deepEqual(A.errs, []);
});

test('Cevap gelirken ← düğmesi: iş durdurulur, soru kaybolmaz, defter yeniden açılınca sohbet yerinde', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  let slow = true;
  const A = await openApp(t, { answer: async () => { if (slow) await new Promise((r) => setTimeout(r, 6000)); return 'Geç gelen cevap.'; } });
  const { page } = A;
  await page.fill('#q', 'Uzun sürecek soru: evren nasıl oluştu?'); await page.press('#q', 'Enter');
  await page.waitForFunction(() => document.querySelector('#stop')?.hidden === false, null, { timeout: 15000 });
  await page.evaluate(() => document.querySelector('#backBtn').click());
  await page.waitForFunction(() => !location.hash && !window.defterApp.current(), null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => document.querySelector('#stop')?.hidden !== false), true, 'iş durdu');
  const st = await A.stored();
  assert.equal(st[0]?.text, 'Uzun sürecek soru: evren nasıl oluştu?', 'soru kaydedildi (önceden kayboluyordu)');
  slow = false;
  await page.evaluate((id) => window.defterApp.openNb(id), A.nbId); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 1); await A.toChat();
  assert.match((await A.texts())[0], /Uzun sürecek soru/);
  /* defter açılıyor ve yeniden soru sorulabiliyor (önceden ana sayfada Durdur'suz kilitli kalıyordu) */
  await A.send('Kısa soru: ay nedir?');
  assert.match((await A.texts()).at(-1), /Geç gelen cevap\./);
  assert.deepEqual(A.errs, []);
});

test('Konular: silinen eski sohbet satırındaki "Geri al" ile geri gelir', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  let n = 0;
  const A = await openApp(t, { answer: () => `Cevap ${++n}.` });
  const { page, send } = A;
  await send('Birinci sohbet: mitoz nedir?');
  await page.evaluate(() => window.defterApp.newChat()); await page.waitForFunction(() => !document.querySelector('#msgs > .msg'));
  await send('İkinci sohbet: mayoz nedir?');
  await page.evaluate(() => window.defterApp.newChat()); await page.waitForFunction(() => !document.querySelector('#msgs > .msg'));
  assert.deepEqual((await A.hist()).map((h) => h.title), ['İkinci sohbet: mayoz nedir?', 'Birinci sohbet: mitoz nedir?']);
  await send('konular', () => !!document.querySelector('#msgs .slideMsg button'));
  await page.locator('#msgs .slideMsg button', { hasText: 'Düzenle' }).click(); await page.waitForSelector('#histDlg[open]');
  await page.locator('#histDlg .histItem', { hasText: 'Birinci sohbet' }).locator('button.x').click();
  await page.waitForSelector('#histDlg .histItem.gone');
  assert.deepEqual((await A.hist()).map((h) => h.title), ['İkinci sohbet: mayoz nedir?']);
  assert.match(await page.locator('#histDlg .histItem.gone').innerText(), /Birinci sohbet: mitoz nedir\?\s*Silindi\s*Geri al/);
  await page.click('#histDlg .histItem.gone .histUndo');
  await page.waitForFunction(() => !document.querySelector('#histDlg .histItem.gone'));
  assert.deepEqual((await A.hist()).map((h) => h.title), ['İkinci sohbet: mayoz nedir?', 'Birinci sohbet: mitoz nedir?'], 'eski yerine döndü');
  assert.deepEqual(A.errs, []);
});

test('Cevap yarıdayken sayfa yenilenirse soru ve o ana dek gelen cevap kalır ("Yarım kaldı"); Durdur da aynı işareti koyar', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const P = await slowProvider(); t.after(() => { for (const r of P.st.open) r.destroy(); P.srv.close(); });
  const A = await openApp(t, { cfg: { engine: 'openai', api: { base: P.base, key: 'test-key', model: 'yavas', provider: 'openai' } } });
  const { page } = A;
  const partial = () => page.waitForFunction(() => /Evren yaklaşık/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.querySelector('.mBd')?.innerText || ''), null, { timeout: 20000 });
  await page.fill('#q', 'Evren nasıl oluştu?'); await page.press('#q', 'Enter');
  await partial(); await page.waitForTimeout(500);
  let st = await A.stored();
  assert.deepEqual(st.map((m) => [m.role, m.stopped, m.live]), [['user', false, false], ['assistant', true, false]], 'cevap sürerken soru ve yarım cevap kayıtta');
  assert.match(st[1].text, /^Evren yaklaşık 13,8 milyar yıl önce/);
  await page.reload(); await A.ready(); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 2, null, { timeout: 20000 }); await A.toChat();
  assert.deepEqual((await A.texts()).map((x) => x.slice(0, 14)), ['Evren nasıl ol', 'Evren yaklaşık']);
  assert.equal(await page.locator('#msgs > .msg').nth(1).locator('.mStop').innerText(), 'Yarım kaldı');
  assert.equal(await page.evaluate(() => document.querySelector('#stop')?.hidden !== false), true, 'yenilemeden sonra süren iş yok');

  await t.test('Durdur: o ana dek gelen cevap kalır ve "Yarım kaldı" diye işaretlenir', async () => {
    await page.fill('#q', 'Peki ya galaksiler?'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 4 && document.querySelector('#stop')?.hidden === false, null, { timeout: 20000 });
    await partial();
    await page.evaluate(() => document.querySelector('#stop').click()); await A.idle(); await page.waitForTimeout(300);
    assert.equal(await page.locator('#msgs > .msg').nth(3).locator('.mStop').count(), 1);
    st = await A.stored();
    assert.deepEqual(st.map((m) => [m.role, m.stopped]), [['user', false], ['assistant', true], ['user', false], ['assistant', true]]);
  });

  await t.test('tamamlanan cevapta işaret yok', async () => {
    P.st.hold = false;
    await A.send('Son soru: yıldızlar?');
    assert.match((await A.texts()).at(-1), /Büyük Patlama ile başladı\./);
    assert.equal(await page.locator('#msgs > .msg').nth(5).locator('.mStop').count(), 0);
    assert.equal((await A.stored()).at(-1).stopped, false);
  });
  assert.deepEqual(A.errs, []);
});

test('"Son cevabı not al": web sonucu yazıyla kaydedilir; kart mesajı atlanır ve söylenir; konuda cevap yoksa sorunun ana akıştaki cevabı; alıntı temizlenir', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const A = await openApp(t, { answer: () => 'Model cevabı.' });
  const { page } = A;
  const notes = () => page.evaluate(async () => (await window.defterApp.db.all('notes')).map((n) => ({ id: n.id, title: n.title, text: n.text })));
  const added = async (b) => (await notes()).filter((x) => !b.some((y) => y.id === x.id));
  const last = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.querySelector('.mBd')?.innerText || '');
  const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  await page.evaluate(() => {
    const D = window.defterApp;
    D.say('Fotosentez nedir?', '', { role: 'user' });
    D.say('Fotosentez, bitkilerin ışıkla besin üretmesidir.', '');
    D.say('webde ara: fotosentez', '', { role: 'user', cmd: true });
    D.say('**“fotosentez”** için 2 sonuç', 'Web', { kind: 'web', web: [
      { title: 'Fotosentez - Vikipedi', url: 'https://tr.wikipedia.org/wiki/Fotosentez', snippet: 'Fotosentez,   bitkilerin ışık enerjisini\n kimyasal enerjiye çevirmesidir.', content: 'uzun içerik' },
      { title: '', url: 'https://example.org/foto', snippet: '' }] });
  });
  await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 4);

  await t.test('web araması sonucu nota başlık, adres ve özetle yazılır (önceden atlanıp eski cevap kaydediliyordu)', async () => {
    const b = await notes();
    await A.send('son cevabı notlara kaydet');
    assert.match(await last(), /^Son cevap notlara kaydedildi\.$/);
    const ns = await added(b); assert.equal(ns.length, 1);
    assert.equal(ns[0].text, '**“fotosentez”** için 2 sonuç\n\n1. Fotosentez - Vikipedi\n   https://tr.wikipedia.org/wiki/Fotosentez\n   Fotosentez, bitkilerin ışık enerjisini kimyasal enerjiye çevirmesidir.\n\n2. https://example.org/foto');
    assert.equal(A.bodies.length, 0, 'model isteği yok');
  });

  await t.test('en sondaki mesaj görsel kartıysa önceki yazılı cevap kaydedilir ve cevap bunu söyler', async () => {
    await page.evaluate((px) => { const D = window.defterApp; D.say('Kara delik nedir?', '', { role: 'user' }); D.say('Kara delik, çekimi çok güçlü bir gök cismidir.', ''); D.say('görsel üret: kara delik', '', { role: 'user', cmd: true }); D.say('Kara delik görseli', 'Görsel', { img: px }); }, PX);
    const b = await notes();
    await A.send('son cevabı notlara kaydet');
    const r = await last();
    assert.match(r, /En sondaki mesaj bir kart/); assert.match(r, /Ondan önceki yazılı cevap notlara kaydedildi\./);
    const ns = await added(b); assert.equal(ns.length, 1);
    assert.equal(ns[0].text, 'Kara delik, çekimi çok güçlü bir gök cismidir.');
  });

  await t.test('konu kullanıcının kendi sorusuna açılmış ve konuda cevap yoksa: o sorunun ana akıştaki cevabı kaydedilir', async () => {
    await page.evaluate(() => { const D = window.defterApp; D.say('Nötron yıldızı nedir?', '', { role: 'user' }); D.say('Nötron yıldızı, çökmüş bir yıldız çekirdeğidir.', ''); D.say('Peki kuasar nedir?', '', { role: 'user' }); D.say('Kuasar, çok parlak bir gökada çekirdeğidir.', ''); });
    await page.waitForTimeout(400);
    const q = (await A.stored()).find((m) => m.text === 'Nötron yıldızı nedir?');
    await page.evaluate((id) => window.defterApp.thread.open(id), q.id);
    await page.waitForFunction(() => document.querySelector('#msgs')?.classList.contains('inTopic'));
    const b = await notes();
    await A.send('son cevabı notlara kaydet', () => /notlara kaydedildi|Kaydedilecek bir cevap yok/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    const ns = await added(b); assert.equal(ns.length, 1, 'önceden: "Kaydedilecek bir cevap yok"');
    assert.equal(ns[0].text, 'Nötron yıldızı, çökmüş bir yıldız çekirdeğidir.', 'en sondaki (kuasar) cevabı değil, konunun sorusunun cevabı');
    await page.evaluate(() => window.defterApp.thread.close());
  });

  await t.test('"Yanıtla" ile gösterilen cevap kaydedilir; kayıttan sonra alıntı seçili kalmaz', async () => {
    const root = (await A.stored()).find((m) => m.text === 'Kuasar, çok parlak bir gökada çekirdeğidir.');
    await page.evaluate((id) => { const D = window.defterApp; D.thread.open(id); D.say('Kuasarlar kara deliklerden güç alır.', '', { th: id }); D.say('En uzak kuasarlar milyarlarca ışık yılı ötededir.', '', { th: id }); }, root.id);
    await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg.tpRep').length >= 2);
    await page.evaluate(() => { [...document.querySelectorAll('#msgs > .msg.tpRep')][0].querySelector('.acts button[title="Yanıtla"]').click(); });
    const quote = () => page.evaluate(() => document.querySelector('#replyBar:not([hidden]) .rqRef')?.textContent || '');
    assert.match(await quote(), /Kuasarlar kara deliklerden/, 'alıntı gösterilen yanıtta');
    const b = await notes();
    /* bu motorda (araç kullanabilen model) "bunu not al" modele gider; açık söyleyiş ("son cevabı") her motorda modelsiz çalışır ve gösterilen mesajı alır */
    await A.send('son cevabı notlara kaydet', () => /notlara kaydedildi|Kaydedilecek bir cevap yok/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    const ns = await added(b); assert.equal(ns.length, 1);
    assert.equal(ns[0].text, 'Kuasarlar kara deliklerden güç alır.', 'gösterilen yanıt kaydedildi (konunun son yanıtı değil)');
    assert.doesNotMatch(await quote(), /Kuasarlar kara deliklerden/, 'alıntı temizlendi: bir sonraki soruya yapışmaz');
    await page.evaluate(() => window.defterApp.thread.close());
  });

  await t.test('"Yanıtla" ile gösterilen mesaj bir kartsa onun yerine başka mesaj kaydedilmez; neden söylenir', async () => {
    const root = (await A.stored()).find((m) => m.text === 'Kuasar, çok parlak bir gökada çekirdeğidir.');
    await page.evaluate(([id, px]) => { const D = window.defterApp; D.thread.open(id); D.say('Kuasar görseli', 'Görsel', { img: px, th: id }); D.say('Bu görselden sonra yazılmış yanıt.', '', { th: id }); }, [root.id, PX]);
    await page.waitForFunction(() => [...document.querySelectorAll('#msgs > .msg.tpRep')].some((x) => /Bu görselden sonra/.test(x.innerText)));
    await page.evaluate(() => { [...document.querySelectorAll('#msgs > .msg.tpRep')].find((x) => /Kuasar görseli/.test(x.innerText)).querySelector('.acts button[title="Yanıtla"]').click(); });
    const b = await notes();
    await A.send('son cevabı notlara kaydet', () => /nota yazı olarak dökülemiyor|notlara kaydedildi|Kaydedilecek bir cevap yok/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.match(await last(), /^Gösterdiğin mesaj bir kart/); assert.match(await last(), /Bir şey kaydedilmedi\.$/);
    assert.equal((await added(b)).length, 0, 'gösterilen kartın yerine başka bir mesaj (ondan sonraki yanıt) kaydedilmedi');
    await page.evaluate(() => window.defterApp.thread.close());
  });

  await t.test('konunun mesajı bir kartsa ve yazılı yanıt yoksa "kaydedilecek cevap yok" yerine neden söylenir', async () => {
    await page.waitForFunction(() => !document.querySelector('#msgs')?.classList.contains('inTopic'));
    await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].find((x) => /Kara delik görseli/.test(x.innerText)); m.querySelector('.acts button[title="Yanıtla"]').click(); });
    await page.waitForFunction(() => document.querySelector('#msgs')?.classList.contains('inTopic'));
    const b = await notes();
    await A.send('son cevabı notlara kaydet', () => /nota yazı olarak dökülemiyor|notlara kaydedildi|Kaydedilecek bir cevap yok/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.match(await last(), /^Gösterdiğin mesaj bir kart/);
    assert.equal((await added(b)).length, 0);
    await page.evaluate(() => window.defterApp.thread.close());
  });
  assert.deepEqual(A.errs, []);
});

test('Cevap akarken yukarıda okuyan kullanıcı en alta çekilmez; alttaysa akışı izler', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const P = await slowProvider(); t.after(() => { for (const r of P.st.open) r.destroy(); P.srv.close(); });
  const A = await openApp(t, { cfg: { engine: 'openai', api: { base: P.base, key: 'test-key', model: 'yavas', provider: 'openai' } } });
  const { page } = A;
  await A.inject(14, 'Kaydırma'); await page.waitForTimeout(200);
  const pos = () => page.evaluate(() => { const b = document.querySelector('#msgs'); return { top: Math.round(b.scrollTop), max: Math.round(b.scrollHeight - b.clientHeight) }; });
  assert.ok((await pos()).max > 400, 'liste kaydırılacak kadar uzun');
  const partial = () => page.waitForFunction(() => /Evren yaklaşık/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.querySelector('.mBd')?.innerText || ''), null, { timeout: 20000 });

  await page.fill('#q', 'Evren nasıl oluştu?'); await page.press('#q', 'Enter'); await partial();
  await page.evaluate(() => { document.querySelector('#msgs').scrollTop = 0; }); await page.waitForTimeout(150);
  P.st.finish(); await A.idle(); await page.waitForTimeout(400);
  assert.match((await A.texts()).at(-1), /Büyük Patlama ile başladı\./, 'cevap tamamlandı');
  let p = await pos();
  assert.ok(p.top < 60, `cevap bitince görünüm yukarıda kaldı (scrollTop ${p.top} / ${p.max}); önceden en alta atlıyordu`);

  await t.test('alttayken gönderilen soruda görünüm cevabın sonunu izler', async () => {
    await page.evaluate(() => { const b = document.querySelector('#msgs'); b.scrollTop = b.scrollHeight; }); await page.waitForTimeout(150);
    P.st.hold = false;
    await A.send('Peki ya galaksiler?');
    p = await pos();
    assert.ok(p.max - p.top < 60, `görünüm sonda (scrollTop ${p.top} / ${p.max})`);
  });
  assert.deepEqual(A.errs, []);
});

test('Uzun sohbet: 60 mesajdan sonrası da saklanır; ekranda son mesajlar çizilir, öncekiler tek satırın ardında; arama hepsinde arar', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const A = await openApp(t, { answer: () => 'Kısa cevap.' });
  const { page } = A;
  await A.inject(45, 'Uzun'); /* 90 mesaj */
  assert.equal(await A.count(), 60, 'ekranda son 60 mesaj');
  const f = await A.fold();
  assert.equal(f.text, '30 eski mesaj Göster'); assert.equal(f.open, 'false'); assert.match(f.title, /Sohbet uzun olduğu için eski mesajlar gizlendi\. Mesajlar silinmedi\./);
  await page.click('#msgs .foldRow');
  assert.equal(await A.count(), 90); assert.equal((await A.fold()).text, '30 eski mesaj Gizle');
  await A.reload(60);
  assert.equal((await A.stored()).length, 90, 'yenilemeden sonra 90 mesajın hepsi kayıtta (önceden 60)');
  assert.equal(await A.count(), 60);
  assert.match((await A.texts())[0], /^Uzun soru 16:/);
  await A.search('soru 2:');
  assert.deepEqual(await A.texts(), ['Uzun soru 2: bunu açıklar mısın?'], 'arama gizlenen eski mesajı da buldu');
  await A.search(''); assert.equal(await A.count(), 60);
  assert.deepEqual(A.errs, []);
});

test('Saklama sınırı: önceki özet de Konular’a taşındıysa "geri al" onu kayıp saymaz; önceki özet hiç yoksa (eski sürümden kalan sohbet) önce sorar', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  for (const withPrev of [true, false]) {
    await t.test(withPrev ? 'önceki özet taşan bölümle Konular’a gitti: özet sormadan kaldırılır, nerede durduğu söylenir' : 'önceki özet hiç yok: taşma olsa da özet sormadan kaldırılmaz', async (tt) => {
      const A = await openApp(tt, { answer: () => 'Kısa cevap.' });
      const { page } = A;
      await page.evaluate(async ([id, prev]) => {
        const sum = (sid, n, extra = {}) => ({ id: sid, role: 'assistant', via: 'Sıkıştırma', sum: true, sumText: '- Su döngüsü konuşuldu.', sumN: n, sumBy: 'model', text: `**Sohbet sıkıştırıldı** · ${n} mesaj\n\n- Su döngüsü konuşuldu.`, ...extra });
        const msgs = [];
        for (let i = 0; i < 304; i++) msgs.push({ ...(i === 104 && prev ? sum('ozet-1', 104) : i === 112 ? sum('ozet-2', 7, { sumPrev: true }) : { id: 'm' + i, role: i % 2 ? 'assistant' : 'user', text: `${i % 2 ? 'Cevap' : 'Soru'} ${i}: su döngüsü üzerine bir cümle.` }), at: 1000 + i });
        await window.defterApp.db.set('chat:' + id, msgs);
      }, [A.nbId, withPrev]);
      await page.reload(); await A.ready(); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 60, null, { timeout: 20000 }); await A.toChat();
      /* tek mesaj eklenir (305): taşma tam bu anda olur, ilk 105 mesaj (0–104) Konular’a gider; önceki özet (104) onların sonuncusudur,
         son özetin anlattığı mesajlar (105–111) ve son özet (112) açık sohbette kalır */
      await page.evaluate(() => window.defterApp.say('Taşıran soru: bunu açıklar mısın?', '', { role: 'user' }));
      await page.waitForFunction(() => /Sohbet uzadı: en eski \d+ mesaj Konular’a taşındı \(silinmedi\)\./.test(document.querySelector('.cnT')?.textContent || ''), null, { timeout: 15000 });
      await page.waitForTimeout(500);
      const h = await A.hist();
      assert.equal(h.length, 1); assert.equal(h[0].msgs, 105); assert.equal(h[0].ids.includes('ozet-1'), withPrev, 'önceki özet (varsa) eski bölümle birlikte taşındı');
      assert.ok(!h[0].ids.includes('m105'), 'son özetin anlattığı mesajlar taşınmadı');
      assert.ok((await A.stored()).some((m) => m.id === 'ozet-2'), 'son özet açık sohbette kaldı');
      await A.send('sıkıştırmayı geri al', () => /Özet kaldırıldı|tek kaydı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
      if (withPrev) {
        assert.match((await A.texts()).at(-1), /Özet kaldırıldı\. Ondan önceki özet ve anlattığı mesajlar Konular’daki “Eski bölüm”de duruyor \(silinmedi\)/);
        assert.ok(!(await A.stored()).some((m) => m.sum), 'özet kaldırıldı');
      } else {
        assert.match((await A.texts()).at(-1), /Bu özet, bu cihazda artık durmayan daha eski mesajların tek kaydı/);
        assert.ok((await A.stored()).some((m) => m.id === 'ozet-2'), 'özet yerinde duruyor');
      }
      assert.deepEqual(A.errs, []);
    });
  }
});

test('Saklama sınırı: 300 mesajı aşınca en eski bölüm silinmez, Konular’a taşınır; özetin geri alınması bunu kayıp saymaz', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const A = await openApp(t, { answer: () => 'Kısa cevap.' });
  const { page } = A;
  await page.evaluate(async (id) => {
    const msgs = [];
    for (let i = 0; i < 304; i++) msgs.push(i === 20
      ? { id: 'ozet', role: 'assistant', via: 'Sıkıştırma', sum: true, sumText: '- İlk yirmi mesajda su döngüsü konuşuldu.', sumN: 20, sumBy: 'model', text: '**Sohbet sıkıştırıldı** · 20 mesaj\n\n- İlk yirmi mesajda su döngüsü konuşuldu.', at: 1000 + i }
      : { id: 'm' + i, role: i % 2 ? 'assistant' : 'user', text: `${i % 2 ? 'Cevap' : 'Soru'} ${i}: su döngüsü üzerine bir cümle.`, at: 1000 + i });
    await window.defterApp.db.set('chat:' + id, msgs);
  }, A.nbId);
  await page.reload(); await A.ready(); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 60, null, { timeout: 20000 }); await A.toChat();
  assert.equal((await A.hist()).length, 0);
  await A.inject(1, 'Taşıran'); /* 306 mesaj: sınır aşıldı */
  await page.waitForFunction(() => /Sohbet uzadı: en eski \d+ mesaj Konular’a taşındı \(silinmedi\)\./.test(document.querySelector('.cnT')?.textContent || ''), null, { timeout: 15000 });
  await page.waitForTimeout(500);
  const st = await A.stored(); const h = await A.hist();
  assert.equal(h.length, 1); assert.equal(h[0].part, true); assert.match(h[0].title, /^Eski bölüm · Soru 0: su döngüsü/);
  assert.equal(h[0].n, h[0].msgs);
  assert.ok(st.length <= 210, `açık sohbet kısaldı (${st.length})`);
  assert.equal(st.length + h[0].msgs, 306, 'hiçbir mesaj kaybolmadı');
  assert.equal(new Set([...st.map((m) => m.id), ...h[0].ids]).size, 306, 'aynı mesaj iki yerde değil');
  assert.equal(st[0].id, 'ozet', 'özet açık sohbette kaldı (model eski bölümü ondan hatırlar)');
  assert.ok(h[0].ids.includes('m0') && h[0].ids.includes('m19') && !h[0].ids.includes('ozet'));

  await t.test('yenilemeden sonra da aynı; ikinci kez taşınmaz', async () => {
    await A.reload(60);
    assert.equal((await A.stored()).length, st.length); assert.equal((await A.hist()).length, 1);
  });

  await t.test('"sıkıştırmayı geri al": özetlenen mesajlar Konular’da olduğu için kayıp sayılmaz', async () => {
    await A.send('sıkıştırmayı geri al', () => /Özet kaldırıldı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.match((await A.texts()).at(-1), /Özet kaldırıldı\. Özetlenen eski mesajların 20 tanesi Konular’daki “Eski bölüm”de duruyor \(silinmedi\)/);
  });

  await t.test('Konular’dan eski bölüm açılır: ilk mesajlar yerinde', async () => {
    await A.send('konular', () => !!document.querySelector('#msgs .slideMsg button'));
    await page.locator('#msgs .slideMsg button', { hasText: 'Eski bölüm' }).click();
    await page.waitForFunction(() => /Cevap 105|Soru 104|Cevap 103/.test(document.querySelector('#msgs').textContent), null, { timeout: 15000 });
    const now = await A.stored();
    assert.equal(now[0].id, 'm0'); assert.equal(now.length, h[0].msgs);
    assert.equal((await A.hist()).length, 1, 'açık sohbet Konular’a gitti, eski bölüm oradan çıktı');
  });
  assert.deepEqual(A.errs, []);
});

test('Konu görünümünde sorulan soru daha ilk kayıtta konusuyla saklanır (cevap gelmeden sayfa kapansa da konunun içinde kalır)', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const P = await slowProvider(); t.after(() => { for (const r of P.st.open) r.destroy(); P.srv.close(); });
  const A = await openApp(t, { cfg: { engine: 'openai', api: { base: P.base, key: 'test-key', model: 'yavas', provider: 'openai' } } });
  const { page } = A;
  P.st.hold = false;
  await A.send('Evren nasıl oluştu?');
  const root = (await A.stored()).find((m) => m.role === 'assistant');
  await page.evaluate((id) => window.defterApp.thread.open(id), root.id);
  await page.waitForFunction(() => document.querySelector('#msgs')?.classList.contains('inTopic'));
  P.st.delay = 2500;
  await page.fill('#q', 'Peki ondan önce ne vardı?'); await page.press('#q', 'Enter');
  await page.waitForTimeout(900);
  const st = await page.evaluate(async (id) => ((await window.defterApp.db.get('chat:' + id)) || []).map((m) => ({ text: m.text, th: m.th || null })), A.nbId);
  const qm = st.find((m) => /Peki ondan önce/.test(m.text));
  assert.ok(qm, 'soru cevap gelmeden kayıtta');
  assert.equal(qm.th, root.id, 'soru konusunun etiketiyle saklandı');
  await A.idle();
  assert.deepEqual(A.errs, []);
});

test('Sesli soru: tur sonunda eski bölüm Konular’a taşınsa da cevap söylenir', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const A = await openApp(t, { answer: () => 'Sesli cevap: su buharlaşır ve yağış olarak döner.' });
  const { page } = A;
  await page.evaluate(async (id) => {
    await window.defterApp.db.set('chat:' + id, Array.from({ length: 300 }, (_, i) => ({ id: 'm' + i, role: i % 2 ? 'assistant' : 'user', text: `${i % 2 ? 'Cevap' : 'Soru'} ${i}: su döngüsü üzerine bir cümle.`, at: 1000 + i })));
  }, A.nbId);
  await page.reload(); await A.ready(); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 20, null, { timeout: 20000 }); await A.toChat();
  const said = await page.evaluate(() => window.defterApp.submitText('Su döngüsü nedir?', { voice: true }));
  assert.match(String(said), /Sesli cevap: su buharlaşır/);
  await page.waitForTimeout(600);
  const h = await A.hist();
  assert.equal(h.length, 1, 'bu turda eski bölüm Konular’a taşındı'); assert.ok(h[0].part);
  assert.deepEqual(A.errs, []);
});

test('Saklama sınırı: Konular’daki eski bölüm silinirse özet yine tek kayıt sayılır; kesim komut balonunun ardına gelse de sayım şaşmaz; Konular dolunca düşen sohbet aynı bildirimde söylenir', { skip: !pw && 'playwright yok', timeout: 420000 }, async (t) => {
  const CASES = [
    { name: 'kesim komut balonunun hemen ardında, Konular dolu: mesajlar eksiksiz sayılır (özet sormadan kaldırılır); düşen sohbet taşıma bildiriminde söylenir', cmdAt: 104, full: true },
    { name: 'eski bölüm Konular’dan silindi: özetlediği mesajların tek kaydı özettir, sormadan kaldırılmaz', wipe: true },
    { name: 'önceki özetin taşındığı eski bölüm Konular’dan silindi: özet sormadan kaldırılmaz', wipe: true, prev: true },
  ];
  for (const c of CASES) {
    await t.test(c.name, async (tt) => {
      const A = await openApp(tt, { answer: () => 'Kısa cevap.' });
      const { page } = A;
      await page.evaluate(async ([id, c]) => {
        const sum = (sid, n, extra = {}) => ({ id: sid, role: 'assistant', via: 'Sıkıştırma', sum: true, sumText: '- Su döngüsü konuşuldu.', sumN: n, sumBy: 'model', text: `**Sohbet sıkıştırıldı** · ${n} mesaj\n\n- Su döngüsü konuşuldu.`, ...extra });
        const msgs = [];
        for (let i = 0; i < 304; i++) {
          let m = { id: 'm' + i, role: i % 2 ? 'assistant' : 'user', text: `${i % 2 ? 'Cevap' : 'Soru'} ${i}: su döngüsü üzerine bir cümle.` };
          if (c.prev) { if (i === 104) m = sum('ozet-1', 104); else if (i === 112) m = sum('ozet-2', 7, { sumPrev: true }); }
          else if (i === 260) m = sum('ozet-2', 260);
          else if (i === c.cmdAt) m = { id: 'm' + i, role: 'user', cmd: true, text: 'Özet' };
          else if (c.cmdAt != null && i === c.cmdAt + 1) m = { id: 'm' + i, role: 'assistant', via: 'Özet', text: 'Kaynak özeti: su buharlaşır, yoğuşur, yağar.' };
          msgs.push({ ...m, at: 1000 + i });
        }
        await window.defterApp.db.set('chat:' + id, msgs);
        if (c.full) await window.defterApp.db.set('chats:' + id, Array.from({ length: 100 }, (_, j) => ({ id: 'h' + j, title: `Eski sohbet ${j}`, at: 900 - j, n: 2, msgs: [{ id: `h${j}a`, role: 'user', text: `Eski soru ${j}` }, { id: `h${j}b`, role: 'assistant', text: `Eski cevap ${j}` }] })));
      }, [A.nbId, c]);
      await page.reload(); await A.ready(); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 20, null, { timeout: 20000 }); await A.toChat();
      /* tek mesaj eklenir (305): ilk 105 mesaj (0–104) Konular’a gider */
      await page.evaluate(() => window.defterApp.say('Taşıran soru: bunu açıklar mısın?', '', { role: 'user' }));
      await page.waitForFunction(() => /Sohbet uzadı: en eski 105 mesaj Konular’a taşındı \(silinmedi\)\./.test(document.querySelector('.cnT')?.textContent || ''), null, { timeout: 15000 });
      await page.waitForTimeout(500);
      if (c.full) {
        assert.match(await page.evaluate(() => document.querySelector('.cnT').textContent), /taşındı \(silinmedi\)\. Konular en çok 100 eski sohbet tutar: en eski 1 sohbet listeden çıktı \(“Eski sohbet 99/, 'Konular dolduğu için düşen sohbet aynı bildirimde söylendi');
        const h = await A.hist(); assert.equal(h.length, 100); assert.equal(h[0].msgs, 105); assert.ok(h[0].part);
      }
      if (c.wipe) await page.evaluate((id) => window.defterApp.db.set('chats:' + id, []), A.nbId);
      await A.send('sıkıştırmayı geri al', () => /Özet kaldırıldı|tek kaydı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
      const last = (await A.texts()).at(-1);
      if (c.wipe) {
        assert.match(last, c.prev ? /Bu özet, bu cihazda artık durmayan daha eski mesajların tek kaydı/ : /Bu özet, bu cihazda artık durmayan 105 eski mesajın tek kaydı/);
        assert.ok((await A.stored()).some((m) => m.id === 'ozet-2'), 'özet yerinde duruyor');
      } else {
        assert.match(last, /Özet kaldırıldı\. Özetlenen eski mesajların 105 tanesi Konular’daki “Eski bölüm”de duruyor \(silinmedi\)/);
        assert.ok(!(await A.stored()).some((m) => m.id === 'ozet-2'), 'özet kaldırıldı');
      }
      assert.deepEqual(A.errs, []);
    });
  }
});
