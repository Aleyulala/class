/* Ana sayfa sadedir: sohbet kutusu yoktur, yalnız küçük "Genel sohbet" düğmesi sohbeti açar. Soru da iş de sohbetin kendi kutusuna yazılır.
   Genel sohbet'ten yazılan iş başka defterdeyse "Hangi defterde?" diye sorulur; silme hiçbir zaman başka deftere yönlendirilmez. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { open, phone, until, reply } from './appcmd-lib.mjs';

const opt = { skip: !pw && 'playwright yok', timeout: 240000 };
/** kutunun ekrandaki yeri: gizliyse boy ve en 0 */
const box = (page) => page.evaluate(() => { const c = document.querySelectorAll('#composer'), r = c[0].getBoundingClientRect(); return { n: c.length, yer: c[0].parentNode.id, gorunur: r.width > 0 && r.height > 0 }; });
const HOME = { n: 1, yer: 'panelChat', gorunur: false }, NB = { n: 1, yer: 'panelChat', gorunur: true };
const goHome = async (page) => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.defterApp.goHome(); }); await page.waitForFunction(() => !window.defterApp.current()); await page.waitForTimeout(120); };
const inNb = (page, title) => page.waitForFunction((x) => window.defterApp.current()?.title === x, title, { timeout: 15000 });
const idle = async (page) => { await page.waitForFunction(() => !window.defterApp.busy?.() && !document.querySelector('#msgs > .msg.live'), null, { timeout: 15000 }); await page.waitForTimeout(150); };
/** ana sayfadaki düğmeyle Genel sohbet'e girer */
const general = async (page) => { if (await page.evaluate(() => !!window.defterApp.current())) await goHome(page); await page.click('#chipChat'); await inNb(page, 'Genel sohbet'); await page.waitForTimeout(100); };
const until2 = async (fn, ms = 10000) => { const t0 = Date.now(); while (!(await fn())) { if (Date.now() - t0 > ms) throw new Error('beklenen olmadı: ' + fn); await new Promise((r) => setTimeout(r, 80)); } };

test('ana sayfada sohbet kutusu yok; Genel sohbet tek dokunuşla açılır', opt, async (t) => {
  const A = await open(t, { model: () => reply('Kısa cevap.') }); const { page } = A;

  await t.test('açılışta kutu, mikrofon, ataş görünmez; şeritten sonra slayt gelir; yana taşma yok', async () => {
    await page.waitForSelector('#sldW'); assert.deepEqual(await box(page), HOME);
    const r = await page.evaluate(() => {
      const vis = (s) => [...document.querySelectorAll(s)].some((n) => { const b = n.getBoundingClientRect(); return b.width > 0 && b.height > 0; });
      return { kutu: ['#q', '#attBtn', '#micBtn', '#plusBtn', '#send', '#homeBox', '#hq', '#home textarea'].filter(vis), sonra: document.querySelector('#ntf').nextElementSibling.id, tasma: document.documentElement.scrollWidth - innerWidth };
    });
    assert.deepEqual(r, { kutu: [], sonra: 'sldW', tasma: 0 });
    const c = await page.evaluate(() => { const b = document.querySelector('#chipChat'), r = b.getBoundingClientRect(), k = document.querySelector('#newPill').getBoundingClientRect(); return { yazi: b.textContent.trim(), boy: Math.round(r.height), alt: r.top >= k.bottom || r.left >= k.right, hiza: Math.abs(r.left - k.left) < 1 || Math.abs(r.top - k.top) < 1, sag: r.right <= innerWidth }; });
    assert.equal(c.yazi, 'Genel sohbet'); assert.ok(c.boy >= 44 && c.alt && c.hiza && c.sag, JSON.stringify(c));
  });

  await t.test('düğme sohbeti açar; soru sohbetin kutusuna yazılır, ikinci soru aynı sohbette sürer', async () => {
    await general(page); assert.deepEqual(await box(page), NB); assert.match(await page.getAttribute('#q', 'placeholder'), /^Sor ya da iş yaptır$/);
    assert.equal(await page.evaluate(() => document.activeElement?.id === 'q'), !phone, 'bilgisayarda yazmaya hazır; telefonda klavye kendiliğinden açılmaz');
    await A.send('fotosentez nedir?'); await idle(page); assert.equal(await A.count(), 2); assert.equal((await A.lastMsg()).text, 'Kısa cevap.');
    await general(page); await A.send('klorofil nedir?'); await idle(page); assert.equal(await A.count(), 4, 'yeni sohbet açılmadı'); assert.deepEqual(await A.nbs(), ['Genel sohbet']);
  });

  await t.test('yarım yazı kendi defterinde durur; ana sayfaya ve başka deftere taşınmaz', async () => {
    await page.fill('#q', 'yarım kalan soru'); await goHome(page); assert.deepEqual(await box(page), HOME);
    await A.mk('Biyoloji'); await A.closeDlgs(); assert.equal(await page.inputValue('#q'), ''); await page.fill('#q', 'hücre zarı hakkında');
    await general(page); assert.equal(await page.inputValue('#q'), 'yarım kalan soru'); await page.fill('#q', '');
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((x) => x.title === 'Biyoloji').id)); await inNb(page, 'Biyoloji'); assert.equal(await page.inputValue('#q'), 'hücre zarı hakkında'); await page.fill('#q', '');
  });

  await t.test('tarayıcının Geri / İleri tuşu: kutu tek, ana sayfada görünmez', async () => {
    await page.goBack(); await page.waitForTimeout(300); await goHome(page); assert.deepEqual(await box(page), HOME);
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((x) => x.title === 'Biyoloji').id)); await inNb(page, 'Biyoloji'); assert.deepEqual(await box(page), NB);
    await page.goBack(); await page.waitForFunction(() => !window.defterApp.current()); assert.deepEqual(await box(page), HOME);
    await page.goForward(); await inNb(page, 'Biyoloji'); assert.deepEqual(await box(page), NB); await goHome(page);
  });

  await t.test('Genel sohbet “Son Açılan” sayılmaz; adı değişirse düğmede yeni adı yazar', async () => {
    const r = await page.evaluate(() => ({ son: document.querySelector('#pxPinSec .pxTtl')?.textContent, yan: [...document.querySelectorAll('#homePopList .npBody b')].map((x) => x.textContent), liste: [...document.querySelectorAll('#nbGrid .pxTtl')].map((x) => x.textContent) }));
    assert.equal(r.son, 'Biyoloji'); assert.ok(!r.yan.includes('Genel sohbet'), r.yan.join()); assert.ok(r.liste.includes('Genel sohbet'), 'listede durur');
    await general(page); await A.say('defterin adını Günlük yap'); await inNb(page, 'Günlük'); await page.waitForTimeout(150); await goHome(page); /* Genel sohbette başlık kutusu yoktur; adı yazıyla ya da ⋮ › Diğer… ile değişir */
    await page.waitForFunction(() => document.querySelector('#chipChat').textContent.trim() === 'Günlük'); await page.click('#chipChat'); await inNb(page, 'Günlük'); await goHome(page);
    assert.deepEqual(await A.nbs(), ['Biyoloji', 'Günlük'], 'ikinci bir Genel sohbet açılmadı');
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});

test('Genel sohbet’ten iş yaptırma', opt, async (t) => {
  const A = await open(t, { model: () => reply('Hücre canlının en küçük birimidir.') }); const { page } = A;
  const note = (title, text) => page.evaluate(([a, b]) => window.defterApp.saveNote(a, b), [title, text]);
  const notesOf = (title) => page.evaluate(async (x) => { const ids = window.defterApp.notebooks().filter((k) => k.title === x).map((n) => n.id); return (await window.defterApp.db.all('notes')).filter((s) => ids.includes(s.nbId) && !s.todo).map((s) => s.title).sort(); }, title);
  const mkNote = async (nb, title) => { await A.mk(nb); await A.closeDlgs(); await note(title, 'Kısa bir not.'); await page.waitForTimeout(60); };
  const where = async () => { await page.waitForSelector('.ccStep .ccOpt'); const c = await A.card(); assert.equal(c.title, 'Hangi defterde?'); return c; };

  await t.test('hiç defter yokken: yeni defter kutucuğu durur, düğme yine sohbeti açar', async () => {
    assert.ok(await page.locator('#nbGrid .nbNew').isVisible()); assert.match(await page.textContent('#nbGrid .nbNew'), /İlk defterini aç/);
    await general(page); await A.say('koyu temaya geç', { note: /Koyu temaya|Zaten koyu/ }); await goHome(page);
    assert.ok(await page.locator('#nbGrid .nbNew').isVisible(), 'yalnız Genel sohbet varken de “Yeni not defteri” kutucuğu durur');
  });

  await t.test('“notlarımı göster”: not başka defterdeyse hangisi diye sorar; adı yazılınca ya da dokununca orada gösterir', async () => {
    await mkNote('Biyoloji', 'Hücre notu'); await mkNote('Tarih', 'Osmanlı'); await general(page);
    await A.send('notlarımı göster'); assert.deepEqual([...(await where()).opts].sort(), ['Biyoloji', 'Tarih']);
    await A.send('tarih'); await inNb(page, 'Tarih'); await page.waitForFunction(() => /Osmanlı/.test(document.querySelector('#msgs').innerText));
    await general(page); await A.send('notlarımı göster'); await where(); await page.locator('.ccStep .ccOpt', { hasText: 'Biyoloji' }).last().click(); await inNb(page, 'Biyoloji'); await page.waitForFunction(() => /Hücre notu/.test(document.querySelector('#msgs').innerText));
  });

  await t.test('araya başka bir soru girdiyse yazılan söz karta değil sohbete gider; kartın düğmesi çalışmayı sürdürür', async () => {
    await general(page); await A.send('notlarımı göster'); await where();
    for (const x of ['bana bir çarpma sorusu sor', '2', 'tarih']) { const n = A.bodies.length; await A.send(x); await until(() => A.bodies.length > n); await idle(page); assert.equal((await A.cur()).title, 'Genel sohbet', `“${x}” defter değiştirmedi`); }
    await page.locator('.ccStep .ccOpt', { hasText: 'Tarih' }).last().click(); await inNb(page, 'Tarih');
  });

  await t.test('aynı adlı iki defter: ad yazılınca biri seçilmez, numarası sorulur', async () => {
    await mkNote('Fizik', 'Kuvvet'); await mkNote('Fizik', 'Optik'); await general(page); await A.send('notlarımı göster'); const c = await where(); assert.deepEqual(c.opts.slice(0, 2), ['Fizik', 'Fizik']);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.ccStep .ccOpt small')].slice(-4, -2).every((x) => / · /.test(x.textContent))), 'satırda son kullanma zamanı da yazar');
    await A.send('fizik'); await page.waitForFunction(() => /Bu adda birden çok seçenek var/.test([...document.querySelectorAll('.ccStep')].at(-1)?.innerText || '')); assert.equal((await A.cur()).title, 'Genel sohbet');
    await A.send('1'); await inNb(page, 'Fizik'); await page.waitForFunction(() => /Optik/.test(document.querySelector('#msgs').innerText));
  });

  await t.test('“son notu sil” başka deftere yönlendirilmez', async () => {
    await general(page); await A.send('son notu sil'); await page.waitForTimeout(500); await idle(page); assert.equal((await A.cur()).title, 'Genel sohbet');
    assert.deepEqual([await notesOf('Biyoloji'), await notesOf('Tarih'), await notesOf('Fizik')], [['Hücre notu'], ['Osmanlı'], ['Kuvvet', 'Optik']]);
  });

  await t.test('“Tarih defterini sil”: yalın “evet” ve numara silmez, “evet defteri sil” siler; tarayıcı penceresi açılmaz', async () => {
    await general(page); await A.send('Tarih defterini sil'); await page.waitForSelector('.ccStep .ccOpt'); assert.match((await A.card()).title, /“Tarih” not defteri silinsin mi/);
    await A.send('evet'); await page.waitForTimeout(250); assert.ok((await A.nbs()).includes('Tarih'));
    await A.send('1'); await page.waitForTimeout(250); assert.ok((await A.nbs()).includes('Tarih'), 'numara yetmez / vazgeç önerilir');
    if (!(await page.locator('.ccStep .ccOpt').count())) { await A.send('Tarih defterini sil'); await page.waitForSelector('.ccStep .ccOpt'); }
    await A.send('evet defteri sil'); await until2(async () => !(await A.nbs()).includes('Tarih')); assert.deepEqual(await A.nbs(), ['Biyoloji', 'Fizik', 'Fizik', 'Genel sohbet']);
  });

  await t.test('defteri açıp ardından soru: kalanı o defterde', async () => {
    await general(page); const n = A.bodies.length; await A.send('Biyoloji defterini aç ve hücre nedir'); await inNb(page, 'Biyoloji'); await until(() => A.bodies.length > n); await idle(page);
    assert.match((await A.lastMsg()).text, /en küçük birimidir/); assert.match(JSON.stringify(A.bodies.at(-1).messages.at(-1)), /hücre nedir/);
  });

  await t.test('+ → “Neler yapabilirim?” yardım kartını açar; örnek kutuya gelir, yazılmış yazı ezilmez', async () => {
    await general(page); await page.click('#plusBtn'); await page.waitForSelector('#plusPop:not([hidden])');
    const r = await page.evaluate(() => { const b = document.querySelector('#plusPop').getBoundingClientRect(); return { b: [b.left, b.top, b.right, b.bottom], w: innerWidth, h: innerHeight }; });
    assert.ok(r.b[0] >= 0 && r.b[2] <= r.w && r.b[1] >= 0 && r.b[3] <= r.h, JSON.stringify(r));
    await page.click('#helpBtn'); await page.waitForSelector('#msgs .hpCard');
    const n = A.bodies.length, k = await A.count();
    await page.locator('#msgs .hpTab', { hasText: 'Görünüm' }).last().click(); await page.locator('#msgs .hpBtn', { hasText: 'koyu temaya geç' }).last().click();
    assert.equal(await page.inputValue('#q'), 'koyu temaya geç'); assert.equal(await A.count(), k, 'gönderilmedi'); assert.equal(A.bodies.length, n, 'modele gitmedi');
    await page.locator('#msgs .hpBtn', { hasText: 'yazıları büyüt' }).last().click(); assert.equal(await page.inputValue('#q'), 'yazıları büyüt', 'kartın koyduğu örnek değişir');
    await page.fill('#q', 'benim yazım'); await page.locator('#msgs .hpBtn', { hasText: 'tam ekran' }).last().click(); assert.equal(await page.inputValue('#q'), 'benim yazım', 'kullanıcının yazısı ezilmez'); await page.fill('#q', '');
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, [], 'tarayıcının kendi onay penceresi hiç açılmadı');
});

test('sesli sohbet ana sayfadayken: soru Genel sohbet’te sürer, silme sözü hiçbir şey silmez', opt, async (t) => {
  const A = await open(t, { model: () => reply('Hücre canlının en küçük birimidir.') }); const { page } = A;
  const say = (x) => page.evaluate((s) => window.defterApp.submitText(s, { voice: true }), x);
  const notes = () => page.evaluate(async () => (await window.defterApp.db.all('notes')).filter((s) => !s.todo).map((s) => s.title).sort());
  await general(page); await page.evaluate(() => window.defterApp.saveNote('Doktor randevusu', 'Cuma 14:00')); await A.mk('Biyoloji'); await A.closeDlgs(); await page.evaluate(() => window.defterApp.saveNote('Hücre notu', 'Kısa not'));
  await page.evaluate(() => window.defterApp.db.set('shortcuts', [{ id: 'k1', name: 'temizle', cmd: 'son notu sil', at: 1 }])); await page.reload(); await page.waitForFunction(() => window.defterApp?.submitText && window.defterJarvis?.runPlan); await goHome(page);

  await t.test('silme: açık defter yokken yapılmaz (kısayolla söylenince de)', async () => {
    for (const x of ['son notu sil', 'koyu temaya geç ve son notu sil', 'defteri sil', 'temizle']) { assert.match(await say(x), /Hiçbir şey silinmedi/, x); assert.equal(await A.cur(), null, x); }
    assert.deepEqual(await notes(), ['Doktor randevusu', 'Hücre notu']); assert.deepEqual(await A.nbs(), ['Biyoloji', 'Genel sohbet']);
  });
  await t.test('deftere bağlı olmayan iş yerinde yapılır, soru Genel sohbet’te cevaplanır', async () => {
    await say('açık temaya geç'); assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'light'); assert.equal(await A.cur(), null, 'ana sayfada kalınır'); await say('koyu temaya geç');
    assert.match(await say('hücre nedir'), /en küçük birimidir/); assert.equal((await A.cur()).title, 'Genel sohbet'); await goHome(page);
    await say('Biyoloji defterini aç'); assert.equal((await A.cur()).title, 'Biyoloji'); await goHome(page);
  });
  await t.test('mikrofon açıkken ana sayfaya dönülürse “Kapat” düğmeli satır da gelir; kapanınca ana sayfada bir şey kalmaz', async () => {
    await page.evaluate(() => { window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => this.onstart?.(), 0); } stop() { this.onend?.(); } abort() { this.onend?.(); } }; });
    await page.evaluate(() => window.defterVoice.start()); await inNb(page, 'Genel sohbet'); await page.waitForSelector('#panelChat > .vcBar:not([hidden])', { timeout: 8000 });
    await goHome(page); assert.ok(await page.locator('.homeMain > .vcBar').isVisible(), 'mikrofon satırı görünür'); assert.deepEqual(await box(page), HOME, 'yazı kutusu yine yok');
    await page.click('.homeMain > .vcBar .vcOff'); assert.equal(await page.locator('.vcBar').isVisible(), false);
    await general(page); assert.equal(await page.evaluate(() => document.querySelector('.vcBar').nextElementSibling.id), 'composer', 'satır sohbetteki yerine döner'); await goHome(page);
  });
  assert.deepEqual(A.errs, []);
});

test('model seçilmemişken: ana sayfa sade, soru sohbette kutuda bekler', opt, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone }); await ctx.addInitScript(() => localStorage.setItem('class-ntf-x', String(Date.now())));
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<p>404</p>' })); await ctx.route(/unsplash|googleusercontent/, (r) => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterModels?.open);
  await page.waitForSelector('#sldW'); assert.equal(await page.evaluate(() => document.querySelector('#sldW').nextElementSibling.className), 'pn pnHiz', 'şerit kapalıyken de slayt, ekrandaki yeri gibi "Hızlı işler"in yanında (Tab geri zıplamaz)'); assert.deepEqual(await box(page), HOME);
  await page.click('#chipChat'); await inNb(page, 'Genel sohbet'); await page.fill('#q', 'fotosentezi anlat'); await page.press('#q', 'Enter');
  await page.waitForSelector('#msgs .ccPick'); await page.waitForTimeout(200); assert.equal(await page.inputValue('#q'), 'fotosentezi anlat', 'soru kutuda bekler'); assert.deepEqual(errs, []);
});
