/* Tek sohbet kutusu ana sayfada da durur: soru "Genel sohbet"e, defterin içindeki iş o deftere gider; cevap hep sohbette görünür.
   Taslak ve dosya karışmaz, silme hep sorar, kutu Geri tuşundan sonra da tektir. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { open, phone, until, reply } from './appcmd-lib.mjs';

const opt = { skip: !pw && 'playwright yok', timeout: 240000 };
const box = (page) => page.evaluate(() => { const c = document.querySelectorAll('#composer'); return { n: c.length, yer: c[0].parentNode.id, yazi: document.querySelector('#q').value, ek: document.querySelectorAll('#attList > *').length, ekYer: document.querySelector('#attList').parentNode.id }; });
const goHome = async (page) => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.defterApp.goHome(); }); await page.waitForFunction(() => !window.defterApp.current()); await page.waitForTimeout(120); };
const inNb = (page, title) => page.waitForFunction((x) => window.defterApp.current()?.title === x, title, { timeout: 15000 });
const idle = async (page) => { await page.waitForFunction(() => !window.defterApp.busy?.() && !document.querySelector('#msgs > .msg.live'), null, { timeout: 15000 }); await page.waitForTimeout(150); };
const FILE = { name: 'zumrut.txt', mimeType: 'text/plain', buffer: Buffer.from('Zümrütanka kuşu Kaf Dağı’nda yaşar. Zümrütanka yedi renklidir.\n'.repeat(4)) };

test('ana sayfadan soru, dosya ve taslak', opt, async (t) => {
  const A = await open(t, { model: () => reply('Kısa cevap.') }); const { page } = A;

  await t.test('açılışta tek kutu ana sayfada, slayttan önce; kendiliğinden odaklanmaz', async () => {
    assert.deepEqual(await box(page), { n: 1, yer: 'homeBox', yazi: '', ek: 0, ekYer: 'homeBox' });
    await page.waitForSelector('#sldW');
    const r = await page.evaluate(() => ({ odak: document.activeElement?.id || '', sonra: document.querySelector('#homeBox').nextElementSibling.id, b: document.querySelector('#composer').getBoundingClientRect().toJSON(), w: innerWidth, h: innerHeight }));
    assert.notEqual(r.odak, 'q', 'telefonda klavye kendiliğinden açılmasın'); assert.equal(r.sonra, 'sldW');
    assert.ok(r.b.left >= 0 && r.b.right <= r.w && r.b.bottom < r.h * 0.6, JSON.stringify(r.b));
    assert.match(await page.getAttribute('#q', 'placeholder'), /Bir şey sor ya da iş yaptır/);
  });

  await t.test('soru Genel sohbet’te cevaplanır; ikinci soru aynı sohbette sürer', async () => {
    await A.send('fotosentez nedir?'); await inNb(page, 'Genel sohbet'); await idle(page);
    assert.equal(await A.count(), 2); assert.equal((await A.lastMsg()).text, 'Kısa cevap.'); assert.equal((await box(page)).yer, 'panelChat');
    await goHome(page); await A.send('klorofil nedir?'); await inNb(page, 'Genel sohbet'); await idle(page);
    assert.equal(await A.count(), 4, 'yeni sohbet açılmadı'); assert.deepEqual(await A.nbs(), ['Genel sohbet']);
  });

  await t.test('yazı + dosya tek mesaj gider; Genel sohbet’in kendi taslağı durur', async () => {
    await page.fill('#q', 'yarım kalan soru'); await goHome(page);
    assert.deepEqual(await box(page), { n: 1, yer: 'homeBox', yazi: '', ek: 0, ekYer: 'homeBox' }, 'defterin taslağı ana sayfaya gelmez');
    await page.setInputFiles('#chatFile', FILE); await page.waitForFunction(() => document.querySelectorAll('#homeBox #attList > *').length === 1);
    const n = await page.evaluate(async () => { const g = window.defterApp.notebooks().find((x) => x.general); return (await window.defterApp.db.get('chat:' + g.id)).length; });
    await A.send('bu dosyada ne anlatılıyor?'); await inNb(page, 'Genel sohbet'); await idle(page);
    const m = await page.evaluate((k) => [...document.querySelectorAll('#msgs > .msg')].slice(k).map((x) => ({ ben: x.classList.contains('me'), t: x.querySelector('.mBd').innerText.replace(/\s+/g, ' ').trim(), ek: x.querySelectorAll('.atts > *').length })), n);
    const mine = m.filter((x) => x.ben); assert.equal(mine.length, 1, JSON.stringify(m)); assert.match(mine[0].t, /bu dosyada ne anlatılıyor\?/); assert.equal(mine[0].ek, 1);
    assert.match(JSON.stringify(A.bodies.at(-1)), /Zümrütanka/, 'dosya modele gitti');
    assert.equal(await page.inputValue('#q'), 'yarım kalan soru', 'defterin taslağı yerinde'); await page.fill('#q', '');
  });

  await t.test('önceki dosya, sonraki ilgisiz soruya karışmaz', async () => {
    await goHome(page); const n = A.bodies.length;
    await A.send('Ankara’nın plakası kaç?'); await inNb(page, 'Genel sohbet'); await until(() => A.bodies.length > n); await idle(page);
    const last = A.bodies.at(-1); assert.match(JSON.stringify(last), /plakası/); assert.doesNotMatch(JSON.stringify(last.messages), /yedi renklidir/, 'dosyanın metni bu soruda gönderilmedi');
  });

  await t.test('defterden taslak ve dosyayla çıkınca ana sayfa kutusu boştur; dönünce taslak yerinde. Ana sayfanın taslağı da ayrı durur', async () => {
    await A.mk('Biyoloji'); await A.closeDlgs(); await page.fill('#q', 'hücre zarı hakkında'); await page.setInputFiles('#chatFile', FILE); await page.waitForFunction(() => document.querySelectorAll('#attList > *').length === 1);
    await goHome(page); assert.deepEqual(await box(page), { n: 1, yer: 'homeBox', yazi: '', ek: 0, ekYer: 'homeBox' });
    await page.fill('#q', 'ana sayfada yarım'); await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((x) => x.title === 'Biyoloji').id)); await inNb(page, 'Biyoloji');
    assert.equal(await page.inputValue('#q'), 'hücre zarı hakkında'); await goHome(page); assert.equal(await page.inputValue('#q'), 'ana sayfada yarım');
    await page.reload(); await page.waitForFunction(() => window.defterApp?.createNb && window.defterJarvis?.runPlan && document.querySelector('#q').value); assert.equal(await page.inputValue('#q'), 'ana sayfada yarım', 'sayfa yenilenince de durur'); await page.fill('#q', '');
  });

  await t.test('tarayıcının Geri / İleri tuşu: kutu tek ve doğru yerde', async () => {
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((x) => x.title === 'Biyoloji').id)); await inNb(page, 'Biyoloji');
    await page.goBack(); await page.waitForFunction(() => !window.defterApp.current()); let b = await box(page); assert.equal(b.n, 1); assert.equal(b.yer, 'homeBox');
    await page.goForward(); await inNb(page, 'Biyoloji'); b = await box(page); assert.equal(b.n, 1); assert.equal(b.yer, 'panelChat'); await page.fill('#q', ''); await goHome(page);
  });

  await t.test('Genel sohbet “Son Açılan” sayılmaz', async () => {
    const r = await page.evaluate(() => ({ son: document.querySelector('#pxPinSec .pxTtl')?.textContent, yan: [...document.querySelectorAll('#homePopList .npBody b')].map((x) => x.textContent), liste: [...document.querySelectorAll('#nbGrid .pxTtl')].map((x) => x.textContent) }));
    assert.equal(r.son, 'Biyoloji'); assert.ok(!r.yan.includes('Genel sohbet'), r.yan.join()); assert.ok(r.liste.includes('Genel sohbet'), 'listede durur');
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});

test('ana sayfadan iş yaptırma', opt, async (t) => {
  const A = await open(t, { model: () => reply('Hücre canlının en küçük birimidir.') }); const { page } = A;
  const note = (title, text) => page.evaluate(([a, b]) => window.defterApp.saveNote(a, b), [title, text]);
  const notesOf = (title) => page.evaluate(async (x) => { const n = window.defterApp.notebooks().find((k) => k.title === x); return (await window.defterApp.db.all('notes')).filter((s) => s.nbId === n?.id && !s.todo).map((s) => s.title); }, title);

  await t.test('hiç defter yokken: kısa iş yerinde yapılır, defter işi ne yapılacağını söyler', async () => {
    assert.ok(await page.locator('#nbGrid .nbNew').isVisible()); assert.match(await page.textContent('#nbEmpty'), /Henüz not defterin yok/);
    await A.say('açık temaya geç', { note: /Açık temaya/ }); assert.equal(await A.cur(), null, 'ana sayfada kalınır'); assert.deepEqual(await A.nbs(), []);
    assert.equal(await page.locator('.snack').count(), 0, 'bildirim kutunun içinde');
    await page.click('#cmpNote .cnA'); await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark'); /* bildirimdeki Geri al */
    await idle(page); if (await A.cur()) await goHome(page);
    await A.send('kaynaklarım neler'); await inNb(page, 'Genel sohbet'); assert.match((await A.lastMsg()).text, /Hiçbir defterde kaynak yok/); await goHome(page);
    assert.ok(await page.locator('#nbGrid .nbNew').isVisible(), 'yalnız Genel sohbet varken de “Yeni not defteri” kutucuğu durur');
  });

  await t.test('tek uygun defter varsa doğrudan orada; birden çoksa hangisi diye sorar', async () => {
    await A.mk('Biyoloji'); await A.closeDlgs(); await note('Hücre notu', 'Mitokondri enerji üretir.'); await goHome(page);
    await A.send('notlarımı göster'); await inNb(page, 'Biyoloji'); await page.waitForFunction(() => /Hücre notu/.test(document.querySelector('#msgs').innerText)); await goHome(page);
    await A.mk('Tarih'); await A.closeDlgs(); await note('Osmanlı', 'Kuruluş 1299.'); await goHome(page);
    await A.send('notlarımı göster'); await inNb(page, 'Genel sohbet'); await page.waitForSelector('.ccStep .ccOpt');
    let c = await A.card(); assert.equal(c.title, 'Hangi defterde?'); assert.deepEqual([...c.opts].sort(), ['Biyoloji', 'Tarih']);
    await A.send('tarih'); await inNb(page, 'Tarih'); await page.waitForFunction(() => /Osmanlı/.test(document.querySelector('#msgs').innerText)); await goHome(page);
    /* dokunarak da seçilir */
    await A.send('notlarımı göster'); await inNb(page, 'Genel sohbet'); await page.waitForSelector('.ccStep .ccOpt'); await page.locator('.ccStep .ccOpt', { hasText: 'Biyoloji' }).last().click(); await inNb(page, 'Biyoloji'); await goHome(page);
  });

  await t.test('“son notu sil” hangi defterde olduğunu hep sorar; vazgeçilince hiçbir şey silinmez', async () => {
    await A.send('son notu sil'); await inNb(page, 'Genel sohbet'); await page.waitForSelector('.ccStep .ccOpt'); const c = await A.card(); assert.equal(c.title, 'Hangi defterde silinsin?');
    await A.send('evet'); await page.waitForFunction(() => /adıyla ya da numarasıyla yaz/.test([...document.querySelectorAll('.ccStep')].at(-1)?.innerText || ''), null, { timeout: 5000 }); /* yalın “evet” yetmez */ assert.deepEqual(await notesOf('Biyoloji'), ['Hücre notu']);
    await A.send('vazgeç'); await page.waitForFunction(() => /hiçbir şey silinmedi/.test(document.querySelector('#msgs').innerText)); assert.deepEqual(await notesOf('Biyoloji'), ['Hücre notu']); assert.deepEqual(await notesOf('Tarih'), ['Osmanlı']); await goHome(page);
    /* notu olan tek defter kalsa bile sorulur */
    await A.send('son notu sil'); await inNb(page, 'Genel sohbet'); await page.waitForSelector('.ccStep .ccOpt'); await A.send('Tarih'); await inNb(page, 'Tarih'); await until2(async () => !(await notesOf('Tarih')).length); assert.deepEqual(await notesOf('Biyoloji'), ['Hücre notu']); await goHome(page);
    await A.send('son notu sil'); await inNb(page, 'Genel sohbet'); await page.waitForSelector('.ccStep .ccOpt'); assert.deepEqual((await A.card()).opts, ['Biyoloji'], 'tek defter olsa da sorulur'); assert.deepEqual(await notesOf('Biyoloji'), ['Hücre notu']); await A.send('vazgeç'); await goHome(page);
  });

  await t.test('“Tarih defterini sil”: yalın “evet” silmez, “evet defteri sil” siler; tarayıcı penceresi açılmaz', async () => {
    await A.send('Tarih defterini sil'); await inNb(page, 'Genel sohbet'); await page.waitForSelector('.ccStep .ccOpt'); assert.match((await A.card()).title, /“Tarih” not defteri silinsin mi/);
    await A.send('evet'); await page.waitForTimeout(250); assert.ok((await A.nbs()).includes('Tarih'));
    await A.send('1'); await page.waitForTimeout(250); assert.ok((await A.nbs()).includes('Tarih'), 'numara yetmez / vazgeç önerilir');
    if (!(await page.locator('.ccStep .ccOpt').count())) { await goHome(page); await A.send('Tarih defterini sil'); await inNb(page, 'Genel sohbet'); await page.waitForSelector('.ccStep .ccOpt'); }
    await A.send('evet defteri sil'); await until2(async () => !(await A.nbs()).includes('Tarih')); assert.deepEqual(await A.nbs(), ['Biyoloji', 'Genel sohbet']); await goHome(page);
  });

  await t.test('defteri açıp ardından soru: kalanı o defterde', async () => {
    const n = A.bodies.length; await A.send('Biyoloji defterini aç ve hücre nedir'); await inNb(page, 'Biyoloji'); await until(() => A.bodies.length > n); await idle(page);
    assert.match((await A.lastMsg()).text, /en küçük birimidir/); assert.match(JSON.stringify(A.bodies.at(-1).messages.at(-1)), /hücre nedir/); await goHome(page);
  });

  await t.test('+ balonu ekranda; “Neler yapabilirim?” yardım kartını açar; örnek kutuya gelir, yazılmış yazı ezilmez', async () => {
    await page.click('#plusBtn'); await page.waitForSelector('#plusPop:not([hidden])');
    const r = await page.evaluate(() => { const b = document.querySelector('#plusPop').getBoundingClientRect(); return { b: [b.left, b.top, b.right, b.bottom], w: innerWidth, h: innerHeight, dokun: [...document.querySelectorAll('#plusPop .plusItem')].filter((x) => !x.hidden).every((x) => { const k = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2)); }) }; });
    assert.ok(r.b[0] >= 0 && r.b[2] <= r.w && r.b[1] >= 0 && r.b[3] <= r.h, JSON.stringify(r)); assert.ok(r.dokun, 'hiçbir satırın üstü kapalı değil');
    await page.click('#helpBtn'); await inNb(page, 'Genel sohbet'); await page.waitForSelector('#msgs .hpCard'); assert.equal((await A.cur()).title, 'Genel sohbet');
    const n = A.bodies.length, k = await A.count();
    await page.locator('#msgs .hpTab', { hasText: 'Görünüm' }).last().click(); await page.locator('#msgs .hpBtn', { hasText: 'koyu temaya geç' }).last().click();
    assert.equal(await page.inputValue('#q'), 'koyu temaya geç'); assert.equal(await A.count(), k, 'gönderilmedi'); assert.equal(A.bodies.length, n, 'modele gitmedi');
    await page.locator('#msgs .hpBtn', { hasText: 'yazıları büyüt' }).last().click(); assert.equal(await page.inputValue('#q'), 'yazıları büyüt', 'kartın koyduğu örnek değişir');
    await page.fill('#q', 'benim yazım'); await page.locator('#msgs .hpBtn', { hasText: 'tam ekran' }).last().click(); assert.equal(await page.inputValue('#q'), 'benim yazım', 'kullanıcının yazısı ezilmez'); await page.fill('#q', ''); await goHome(page);
  });

  await t.test('sesle: ana sayfada söylenen iş yerini bulur, soru söylenir', async () => {
    await A.mk('Tarih'); await A.closeDlgs(); await note('Osmanlı', 'Kuruluş 1299.'); await goHome(page);
    const say = (x) => page.evaluate((s) => window.defterApp.submitText(s, { voice: true }), x);
    assert.match(await say('saat kaç'), /Saat \d\d:\d\d/); if (await A.cur()) await goHome(page);
    assert.match(await say('notlarımı göster'), /Hangi defterde\?.*Tarih/); assert.equal((await A.cur()).title, 'Genel sohbet');
    assert.match(await say('Tarih'), /Notlar|Osmanlı/); assert.equal((await A.cur()).title, 'Tarih'); await goHome(page);
    assert.match(await say('hücre nedir'), /en küçük birimidir/); assert.equal((await A.cur()).title, 'Genel sohbet'); await goHome(page);
  });

  await t.test('aşağı kaydırınca bildirim yine görünür (açılır bildirim); “kaynak ekle” yeni defterde pencereyi açar', async () => {
    await page.evaluate(() => { document.querySelector('#home').scrollTop = 1e6; document.scrollingElement.scrollTop = 1e6; }); await page.waitForTimeout(150);
    if (await page.evaluate(() => document.querySelector('#composer').getBoundingClientRect().bottom < 60)) { await page.evaluate(() => window.defterApp.toast('Deneme bildirimi')); await page.waitForSelector('.snack'); await page.evaluate(() => document.querySelectorAll('.snack .snackX').forEach((b) => b.click())); }
    await page.evaluate(() => { document.querySelector('#home').scrollTop = 0; document.scrollingElement.scrollTop = 0; });
    await A.send('kaynak ekle'); await page.waitForFunction(() => window.defterApp.current()); await page.waitForTimeout(200);
    if ((await A.cur()).title === 'Genel sohbet') { await page.waitForSelector('.ccStep .ccOpt'); assert.ok((await A.card()).opts.includes('Yeni defter')); await page.locator('.ccStep .ccOpt', { hasText: 'Biyoloji' }).last().click(); await inNb(page, 'Biyoloji'); }
    await page.waitForSelector('#srcDlg[open]'); await A.closeDlgs(); await goHome(page);
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, [], 'tarayıcının kendi onay penceresi hiç açılmadı');
});
/* zaman aşımlı bekleme (async koşul) */
async function until2(fn, ms = 10000) { const t0 = Date.now(); while (!(await fn())) { if (Date.now() - t0 > ms) throw new Error('beklenen olmadı: ' + fn); await new Promise((r) => setTimeout(r, 80)); } }

test('model seçilmemişken yazı kaybolmaz; üst şerit kapalıyken kutu en üstte', opt, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone }); await ctx.addInitScript(() => localStorage.setItem('class-ntf-x', String(Date.now())));
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<p>404</p>' })); await ctx.route(/unsplash|googleusercontent/, (r) => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterModels?.open);
  await page.waitForSelector('#sldW');
  assert.equal(await page.evaluate(() => document.querySelector('.homeMain').firstElementChild.id), 'homeBox', 'şerit yokken kutu ilk sırada');
  assert.equal(await page.evaluate(() => document.querySelector('#homeBox').nextElementSibling.id), 'sldW');
  await page.fill('#q', 'fotosentezi anlat'); await page.press('#q', 'Enter');
  await page.waitForFunction(() => window.defterApp.current()?.title === 'Genel sohbet'); await page.waitForSelector('#msgs .ccPick'); await page.waitForTimeout(200);
  assert.equal(await page.inputValue('#q'), 'fotosentezi anlat', 'soru kutuda bekler');
  assert.equal(await page.evaluate(() => document.querySelectorAll('#composer').length), 1); assert.deepEqual(errs, []);
});
