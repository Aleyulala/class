/* Yarıda kalan cevap ve "Yeniden üret" (v2.1.32): bağlantı kopunca yazılan kısım silinmez; uzunluktan kesilen cevap "Yarım kaldı" diye görünür ve "Devam et"
   kaldığı yerden sürer; akışın içindeki hata kendi nedeniyle görünür; yarım, boş ya da durdurulan cevap nota yazılmaz.
   "Yeniden üret" yeni cevap gelene kadar eskisini korur, ekleri modele yeniden anlatır, "geri al" eskisini getirir.
   Yerel model sunucusu bu dosyadaki gerçek HTTP sunucusudur: akışın ortasında bağlantıyı koparmak ctx.route ile yapılamaz.
   Çalıştırma:  node --test tests/e2e/half.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/half.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { pw, serve, appContext, msgDo } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone', SHOTS = process.env.E2E_SHOTS;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 10000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error('beklenen olmadı: ' + fn); await wait(40); } };
const ch = (delta, fin = null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: fin }] })}\n\n`;
const uzun = (n, ad = 'Cümle') => Array.from({ length: n }, (_, i) => `${ad} ${i + 1}: İstanbul iki kıtada kurulu bir kenttir.`).join(' ');

/* st.next: sıradaki isteklerin nasıl biteceği — end: drop (bağlantı kopar) | length | silent (bitiş işareti yok) | error (akış içi hata) | hold (açık kalır) */
function provider() {
  const st = { next: [], bodies: [], open: new Set() };
  const srv = http.createServer(async (req, res) => {
    const J = { ...CORS, 'content-type': 'application/json' };
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS).end(); return; }
    if (req.url.endsWith('/models')) { res.writeHead(200, J).end('{"data":[{"id":"deneme"}]}'); return; }
    if (req.url === '/api/tags') { res.writeHead(404, CORS).end(); return; }
    let raw = ''; for await (const c of req) raw += c;
    st.bodies.push(JSON.parse(raw || '{}'));
    const s = st.next.shift() || { text: 'Olağan cevap.' };
    st.open.add(res); res.on('close', () => st.open.delete(res));
    if (s.status) { res.writeHead(s.status, J).end(JSON.stringify({ error: { message: s.msg || 'Rate limit reached for requests', code: s.status } })); return; }
    res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream' });
    res.write(ch({ role: 'assistant', content: '' }));
    for (const x of String(s.text || '').match(/[\s\S]{1,80}/g) || []) { res.write(ch({ content: x })); await wait(4); }
    if (s.end === 'hold') return;
    await wait(120);
    if (s.end === 'drop') { res.destroy(); return; }
    if (s.end === 'error') { res.end(`data: ${JSON.stringify({ error: { message: 'Rate limit reached for requests', code: 429 } })}\n\n`); return; }
    if (s.end !== 'silent') res.write(ch({}, s.end || 'stop') + 'data: [DONE]\n\n');
    res.end();
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, st, base: `http://127.0.0.1:${srv.address().port}/v1` })));
}

async function openApp(t, { agent = true } = {}) {
  const P = await provider(); t.after(() => { for (const r of P.st.open) r.destroy(); P.srv.close(); });
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((c) => { localStorage.setItem('defter-theme', 'dark'); if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify(c)); },
    { engine: 'openai', agent, api: { base: P.base, key: 'test-key', model: 'deneme', provider: 'other' } });
  await ctx.route((u) => u.origin === base && u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  const ready = () => page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.compact);
  const toChat = async () => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); };
  await page.goto(`${base}/index.html?nocoi`); await ready();
  await page.evaluate(() => window.defterApp.createNb('Yarım cevap denemesi')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {}); await toChat();
  await page.setInputFiles('#fileInput', [{ name: 'hucre.txt', mimeType: 'text/plain', buffer: Buffer.from('Mitokondri hücrenin enerji santralidir; ATP üretir. Ribozom protein sentezler.') }]);
  await page.waitForFunction(() => document.querySelectorAll('#srcList > li').length === 1); await toChat();
  const nbId = await page.evaluate(() => window.defterApp.current().id);
  const idle = () => page.waitForFunction(() => document.querySelector('#stop')?.hidden !== false && document.querySelector('#genBar')?.hidden !== false, null, { timeout: 15000 });
  const type = async (q) => { await page.fill('#q', q); await page.press('#q', 'Enter'); };
  const ask = async (q) => { const n = P.st.bodies.length; await type(q); await until(() => P.st.bodies.length > n); await wait(60); await idle(); await wait(150); return last(); };
  const last = () => page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); return { err: m.classList.contains('err'), text: m.querySelector('.mBd')?.innerText || '', stop: m.querySelector('.mStop')?.innerText || '', btns: [...m.querySelectorAll('.mBd button.btn')].map((b) => b.innerText.trim()) }; });
  const count = () => page.evaluate(() => document.querySelectorAll('#msgs > .msg').length);
  const press = async (label) => { const n = P.st.bodies.length; await page.locator('#msgs > .msg').last().locator('.mBd button.btn', { hasText: label }).click({ timeout: 4000 }); await until(() => P.st.bodies.length > n); await wait(60); await idle(); await wait(150); return last(); };
  const stored = () => page.evaluate(async (id) => ((await window.defterApp.db.get('chat:' + id)) || []).map((m) => ({ role: m.role, text: m.text, err: !!m.err })), nbId);
  const reload = async () => { await wait(500); await page.reload(); await ready(); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length >= 1, null, { timeout: 15000 }); await toChat(); };
  const notes = () => page.evaluate(async () => (await window.defterApp.db.all('notes')).map((n) => n.text));
  /* onay kartı: sahte sağlayıcı bu bilgisayarda durduğundan "ajan" tarafıdır */
  const okay = async () => { await page.waitForFunction(() => { const w = document.querySelector('.ccAsk .ccWho'); return w && !/bakılıyor/.test(w.textContent); }, null, { timeout: 15000 }); await type('ajan'); };
  const shot = async (name) => { if (SHOTS) { await wait(250); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'tel' : 'pc'}.png` }); } };
  await page.evaluate(() => window.defterApp.newChat()); await wait(250); /* "Kaynak eklendi" bildirimi eski sohbette kalsın */
  return { P, page, errs, ask, last, count, press, stored, reload, notes, type, idle, okay, shot };
}

for (const agent of [true, false]) test(`Yarım kalan cevap (${agent ? 'asistan açık' : 'asistan kapalı'})`, { skip: !pw && 'playwright yok', timeout: 170000 }, async (t) => {
  const A = await openApp(t, { agent }); const { P, page } = A;
  const fresh = () => page.evaluate(() => window.defterApp.newChat()).then(() => wait(200));

  await t.test('bağlantı koparsa yazılan kısım kalır, nedeni ve düğmeleri görünür; yenilemeden sonra da', async () => {
    P.st.next = [{ text: uzun(40), end: 'drop' }];
    let m = await A.ask('İstanbul hakkında uzun bir kompozisyon yaz');
    for (const again of [false, true]) {
      if (again) { await A.reload(); m = await A.last(); }
      assert.match(m.text, /Cümle 1:/); assert.match(m.text, /Cümle 40:/); assert.equal(m.err, false);
      assert.equal(m.stop, 'Yarım kaldı'); assert.match(m.text, /bağlantı koptu/); assert.doesNotMatch(m.text, /---/); assert.deepEqual(m.btns, ['Devam et', 'Yeniden dene']);
    }
    await A.shot('yarim-koptu');
    const st = (await A.stored()).at(-1); assert.match(st.text, /Cümle 40:.*kenttir\.$/); assert.equal(st.err, false);
    P.st.next = [{ text: 'Baştan yazılan tam cevap.' }];
    m = await A.press('Yeniden dene');
    assert.match(m.text, /Baştan yazılan tam cevap/); assert.equal(m.stop, ''); assert.deepEqual(m.btns, []); assert.equal(await A.count(), 2, 'soru bir kez durur');
    assert.match(P.st.bodies.at(-1).messages.at(-1).content, /kompozisyon yaz/);
  });

  await t.test('uzunluktan kesilen cevap: "Yarım kaldı" + "Devam et"; istek kaldığı yeri ve aynı kaynağı taşır', async () => {
    await fresh();
    P.st.next = [{ text: uzun(60) + ' Sonra vapura binip karşıya', end: 'length' }, { text: 'geçtik ve çay içtik.' }];
    let m = await A.ask('Mitokondri hakkında uzun bir öykü yaz');
    assert.equal(m.stop, 'Yarım kaldı'); assert.deepEqual(m.btns, ['Devam et']);
    await A.shot('yarim-uzunluk');
    m = await A.press('Devam et');
    const b = P.st.bodies.at(-1), son = b.messages.at(-1).content;
    assert.match(son, /^Devam et/); assert.match(son, /Sonra vapura binip karşıya/, 'modele cevabın sonu gider'); assert.match(JSON.stringify(b.messages), /hücrenin enerji santralidir/, 'ilk sorunun kaynağı yine gider');
    assert.match(m.text, /çay içtik/); assert.equal(m.stop, ''); assert.equal(await A.count(), 4);
    assert.deepEqual((await A.stored()).map((x) => x.role), ['user', 'assistant', 'user', 'assistant']); assert.equal((await A.stored())[2].text, 'Devam et', 'eklenen açıklama sohbete yazılmaz');
    /* yazıyla da aynı */
    P.st.next = [{ text: uzun(60, 'Bölüm') + ' ve kapıyı', end: 'length' }, { text: 'açtı.' }];
    await A.ask('Bir öykü daha yaz'); await A.ask('devam et');
    assert.match(P.st.bodies.at(-1).messages.at(-1).content, /^devam et[\s\S]*ve kapıyı/);
    /* araya uygulama komutu girse de yarım cevap sürer */
    P.st.next = [{ text: uzun(8, 'Sayfa') + ' ve pencereyi', end: 'length' }, { text: 'kapattı.' }];
    await A.ask('Son bir öykü yaz'); await page.evaluate(() => { window.defterApp.say('koyu temaya geç', '', { role: 'user', cmd: true }); window.defterApp.say('Görünüm: Koyu', 'Jarvis'); }); await A.ask('devam et');
    assert.match(P.st.bodies.at(-1).messages.at(-1).content, /^devam et[\s\S]*ve pencereyi/);
  });

  await t.test('bitiş işareti gelmeden kapanan akış yarım sayılır; akış içindeki hata kendi nedeniyle görünür', async () => {
    await fresh();
    P.st.next = [{ text: 'Fotosentez, bitkilerin güneş', end: 'silent' }];
    let m = await A.ask('fotosentez nedir'); assert.match(m.text, /bitkilerin güneş/); assert.equal(m.stop, 'Yarım kaldı');
    P.st.next = [{ text: 'Solunum, hücrenin', end: 'error' }];
    m = await A.ask('solunum nedir'); assert.match(m.text, /Solunum, hücrenin/); assert.match(m.text, /şu an meşgul/); assert.equal(m.stop, 'Yarım kaldı'); assert.deepEqual(m.btns, ['Devam et', 'Yeniden dene']);
    P.st.next = [{ end: 'error' }];
    m = await A.ask('mayoz nedir'); assert.match(m.text, /şu an meşgul/); assert.doesNotMatch(m.text, /boş cevap/); assert.deepEqual(m.btns, ['Yeniden dene']);
    P.st.next = [{ end: 'silent' }];
    m = await A.ask('mitoz nedir'); assert.doesNotMatch(m.text, /boş cevap/); assert.deepEqual(m.btns, ['Yeniden dene']);
  });

  await t.test('boş cevap: nedeni ve "Yeniden dene"; "(Durduruldu.)" ve boş cevap modele geçmiş olarak gitmez', async () => {
    await fresh();
    P.st.next = [{ end: 'stop' }, { text: 'Bu kez geldi.' }];
    let m = await A.ask('ribozom nedir'); assert.match(m.text, /boş cevap/); assert.deepEqual(m.btns, ['Yeniden dene']);
    m = await A.press('Yeniden dene'); assert.match(m.text, /Bu kez geldi/); assert.equal(await A.count(), 2);
    P.st.next = [{ end: 'hold' }]; const n = P.st.bodies.length;
    await A.type('lizozom nedir'); await until(() => P.st.bodies.length > n); await wait(200); await page.evaluate(() => document.querySelector('#stop').click()); await A.idle(); await wait(200);
    assert.equal((await A.last()).text.trim(), '(Durduruldu.)');
    await A.ask('koful nedir'); assert.doesNotMatch(JSON.stringify(P.st.bodies.at(-1).messages), /Durduruldu|boş cevap/);
  });

  await t.test('durdurulan yarım cevapta "Devam et"; yenilemeden sonra da çalışır', async () => {
    await fresh();
    P.st.next = [{ text: uzun(5) + ' Gemi limandan', end: 'hold' }]; const n = P.st.bodies.length;
    await A.type('gemi öyküsü yaz'); await until(() => P.st.bodies.length > n); await page.waitForFunction(() => /Gemi limandan/.test(document.querySelector('#msgs').innerText));
    await page.evaluate(() => document.querySelector('#stop').click()); await A.idle(); await A.reload();
    let m = await A.last(); assert.equal(m.stop, 'Yarım kaldı'); assert.deepEqual(m.btns, ['Devam et']);
    P.st.next = [{ text: 'ayrıldı.' }]; m = await A.press('Devam et');
    assert.match(P.st.bodies.at(-1).messages.at(-1).content, /Gemi limandan/); assert.match(m.text, /ayrıldı/);
  });

  await t.test('uzunluk sınırı: ayara dokunulmadıysa geniş, elle seçilince aynen', async () => {
    await A.ask('kısa soru'); assert.equal(P.st.bodies.at(-1).max_tokens, 2048);
    await A.type('cevap uzunluğu 1024'); await wait(400);
    await A.ask('kısa soru daha'); assert.equal(P.st.bodies.at(-1).max_tokens, 1024);
  });
  assert.deepEqual(A.errs, []);
});

test('Stüdyo: durdurulan, boş ve yarım cevap not olmaz; modelsiz özet nedenini söyler', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const A = await openApp(t); const { P, page } = A;
  const job = async (s, stop) => {
    P.st.next = [s]; const n = P.st.bodies.length;
    await A.type('çalışma rehberi hazırla'); await A.okay(); await until(() => P.st.bodies.length > n);
    if (stop) { await wait(250); await page.evaluate(() => document.querySelector('#stop').click()); }
    await wait(60); await A.idle(); await wait(400); return A.last();
  };
  await t.test('cevap gelmeden Durdur', async () => { await job({ end: 'hold' }, true); assert.deepEqual(await A.notes(), []); });
  await t.test('boş cevap', async () => { await job({ end: 'stop' }); assert.deepEqual(await A.notes(), []); });
  await t.test('uzunluktan kesilen cevap: ekranda yarım durur, nota yazılmaz ve söylenir', async () => {
    const m = await job({ text: '- Mitokondri: enerji üre', end: 'length' });
    assert.deepEqual(await A.notes(), []); assert.match(m.text, /enerji üre/); assert.equal(m.stop, 'Yarım kaldı'); assert.match(m.text, /nota yazılmadı/); assert.ok(m.btns.includes('Devam et'));
  });
  await t.test('bağlantı koparsa: yarım durur, nota yazılmaz', async () => { const m = await job({ text: '- Ribozom: protein', end: 'drop' }); assert.match(m.text, /Ribozom: protein/); assert.deepEqual(await A.notes(), []); });
  await t.test('tamamlanan cevap nota yazılır', async () => { await job({ text: '- Mitokondri: enerji üretir.' }); const n = await A.notes(); assert.equal(n.length, 1); assert.match(n[0], /enerji üretir/); });
  await t.test('"özet çıkar": uzunluktan kesilen özet bitmiş gibi verilmez, nota yazılmaz; istek geniş sınırla gider', async () => {
    P.st.next = [{ text: '- Mitokondri ATP', end: 'length' }]; const n = P.st.bodies.length, k = (await A.notes()).length;
    await A.type('özet çıkar'); await A.okay(); await until(() => P.st.bodies.length > n); await wait(300); await A.idle(); await wait(500);
    const m = await A.last(); assert.equal(m.stop, 'Yarım kaldı'); assert.match(m.text, /nota yazılmadı/); assert.equal((await A.notes()).length, k); assert.equal(P.st.bodies[n].max_tokens, 2048);
  });
  await t.test('"özet çıkar": model hata verirse nedeni yazar; uydurma özet çıkmaz, nota bir şey yazılmaz', async () => {
    P.st.next = [{ status: 429 }, { status: 429 }]; const n = P.st.bodies.length, k = (await A.notes()).length;
    await A.type('özet çıkar'); await A.okay(); await until(() => P.st.bodies.length > n); await wait(300); await A.idle(); await wait(500);
    const m = await A.last(); assert.equal(m.err, true); assert.match(m.text, /şu an meşgul/); assert.ok(m.btns.includes('Yeniden dene')); assert.equal((await A.notes()).length, k);
    await A.shot('ozet-modelsiz');
  });
  assert.deepEqual(A.errs, []);
});

test('"Yeniden üret": yeni cevap gelene kadar eskisi durur; ekler korunur ve modele yeniden anlatılır; "geri al" eskisini getirir', { skip: !pw && 'playwright yok', timeout: 170000 }, async (t) => {
  const A = await openApp(t); const { P, page } = A;
  const fresh = () => page.evaluate(() => window.defterApp.newChat()).then(() => wait(200));
  const seen = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].filter((m) => !m.hidden).map((m) => (m.querySelector('.mBd')?.innerText || '').trim()));
  const again = async (then = () => A.idle()) => { const n = P.st.bodies.length; await msgDo(page, page.locator('#msgs > .msg:not(.me)').last(), 'Yeniden üret'); await until(() => P.st.bodies.length > n); await wait(120); await then(); await wait(250); };
  const FILES = /EKLEDİĞİ DOSYALAR[\s\S]*manzara\.png[\s\S]*liste\.txt[\s\S]*süt, ekmek/;

  await t.test('yeni cevap gelmezse eskisi yerinde kalır', async () => {
    P.st.next = [{ text: 'Birinci cevap: bitkiler besin üretir.' }]; await A.ask('fotosentez nedir');
    for (const bad of [{ status: 500, msg: 'Internal error' }, { end: 'drop' }, { end: 'stop' }]) {
      P.st.next = [bad]; await again();
      assert.deepEqual((await seen()).map((x) => x.slice(0, 15)), ['fotosentez nedi', 'Birinci cevap: '], JSON.stringify(bad));
      assert.deepEqual((await A.stored()).map((m) => m.text), ['fotosentez nedir', 'Birinci cevap: bitkiler besin üretir.']);
    }
    assert.match(await page.evaluate(() => document.body.innerText), /eskisi duruyor/);
  });

  await t.test('yazılırken eskisi görünür, soru yinelenmez; tamamlanınca yerine geçer; modele eski cevap gitmez', async () => {
    let on = null; P.st.next = [{ text: 'İkinci cevap: ışıkla ', end: 'hold' }];
    await again(async () => { await page.waitForFunction(() => /İkinci cevap/.test(document.querySelector('#msgs').innerText)); on = await seen(); for (const r of P.st.open) { r.write(ch({ content: 'şeker yapılır.' }, 'stop')); r.end('data: [DONE]\n\n'); } await A.idle(); });
    assert.deepEqual(on.map((x) => x.slice(0, 13)), ['fotosentez ned', 'Birinci cevap', 'İkinci cevap:'].map((x) => x.slice(0, 13)));
    assert.deepEqual(await seen(), ['fotosentez nedir', 'İkinci cevap: ışıkla şeker yapılır.']);
    assert.doesNotMatch(JSON.stringify(P.st.bodies.at(-1).messages), /Birinci cevap/);
    await A.type('geri al'); await page.waitForFunction(() => /Birinci cevap/.test(document.querySelector('#msgs').innerText)); assert.doesNotMatch((await seen()).join(' '), /İkinci cevap/);
    assert.equal((await A.stored())[1].text, 'Birinci cevap: bitkiler besin üretir.');
  });

  await t.test('yeni cevap yarım kalırsa ikisi de durur', async () => {
    await fresh(); P.st.next = [{ text: 'Eski tam cevap.' }]; await A.ask('solunum nedir');
    P.st.next = [{ text: 'Yeni ama yarım', end: 'drop' }]; await again();
    const s = await seen(); assert.equal(s.length, 4); assert.match(s[1], /Eski tam cevap/); assert.match(s[3], /Yeni ama yarım/);
  });

  await t.test('ekli soru: yeniden üretince ve hatadan sonra "Yeniden dene"de dosyalar modele yine anlatılır, mesajda kalır', async () => {
    await fresh();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await page.setInputFiles('#chatFile', [{ name: 'manzara.png', mimeType: 'image/png', buffer: png }, { name: 'liste.txt', mimeType: 'text/plain', buffer: Buffer.from('Alışveriş listesi: süt, ekmek, peynir.') }]);
    await page.waitForFunction(() => document.querySelectorAll('#pending .pfile, #pending > *').length >= 2, null, { timeout: 5000 }).catch(() => {});
    P.st.next = [{ status: 500, msg: 'Internal error' }]; let m = await A.ask('ekteki dosyalar ne');
    assert.match(JSON.stringify(P.st.bodies.at(-1).messages).replace(/\\n/g, '\n'), FILES); assert.deepEqual(m.btns, ['Yeniden dene']);
    P.st.next = [{ text: 'Bir fotoğraf ve bir liste.' }]; m = await A.press('Yeniden dene');
    assert.match(m.text, /Bir fotoğraf ve bir liste/); assert.match(JSON.stringify(P.st.bodies.at(-1).messages).replace(/\\n/g, '\n'), FILES, '"Yeniden dene" dosyaları yeniden anlatır');
    P.st.next = [{ text: 'İkinci anlatım.' }]; await again();
    assert.match(JSON.stringify(P.st.bodies.at(-1).messages).replace(/\\n/g, '\n'), FILES, 'menüden "Yeniden üret"');
    P.st.next = [{ text: 'Üçüncü anlatım.' }]; await A.ask('yeniden üret');
    assert.match(JSON.stringify(P.st.bodies.at(-1).messages).replace(/\\n/g, '\n'), FILES, 'yazılan "yeniden üret"');
    assert.match((await A.last()).text, /Üçüncü anlatım/); assert.equal(await page.locator('#msgs > .msg.me').count(), 1, 'soru bir kez durur'); assert.match(await page.locator('#msgs > .msg.me').innerText(), /manzara\.png[\s\S]*liste\.txt/, 'ekler soruda kalır');
  });

  await t.test('model yüklü değilken (tarayıcı modeli, yenilemeden sonra) eski cevap durur, model seçimi açılır', async () => {
    const n = P.st.bodies.length, me = await page.locator('#msgs > .msg.me').count(), son = (await A.stored()).at(-1).text;
    await page.evaluate(() => { window.defterApp.engine.kind = 'none'; });
    await msgDo(page, page.locator('#msgs > .msg:not(.me)').last(), 'Yeniden üret'); await wait(700);
    assert.equal(P.st.bodies.length, n); assert.equal(await page.locator('#msgs > .msg.me').count(), me); assert.match(await page.evaluate(() => document.querySelector('#msgs').innerText), new RegExp(son.slice(0, 15)));
    assert.match(await page.evaluate(() => document.body.innerText), /[Mm]odel seç/);
  });
  assert.deepEqual(A.errs, []);
});
