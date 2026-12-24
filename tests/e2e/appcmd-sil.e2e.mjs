/* Yanlış anlamayla hiçbir şey silinmez (v2.1.31): onay kartı, soran cümleler, aynı adlı kayıtlar, numaralar.
   Ağa çıkılmaz; model taklit edilir.
   Çalıştırma:  node --test tests/e2e/appcmd-sil.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/appcmd-sil.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw } from './helpers.mjs';
import { open, phone, HUCRE, FOTO } from './appcmd-lib.mjs';

const DOKU = 'Doku, benzer hücrelerin oluşturduğu topluluktur. Epitel doku yüzeyleri örter, kas dokusu hareketi sağlar.';
const opt = { skip: !pw && 'playwright yok', timeout: 200000 };

test('Onay kartı: numara ve kısa söz silmez, araya mesaj girince kart kendiliğinden onaylanmaz', opt, async (t) => {
  const { page, errs, dialogs, bodies, mk, nbs, say, send, card, cards, asked, addSrc } = await open(t);
  await mk('Tarih'); await mk('Kimya'); await addSrc(['Hücre', HUCRE]);
  const need = () => page.waitForFunction(() => /evet defteri sil/.test([...document.querySelectorAll('.ccStep .ccNeed')].at(-1)?.textContent || ''), null, { timeout: 8000 });

  await t.test('“2”, “sil”, “evet” defteri silmez; ne yazılacağı kartta söylenir', async () => {
    await say('defteri sil', { wait: 'msg' }); assert.match((await card()).title, /“Kimya” not defteri silinsin mi\?/);
    for (const x of ['2', 'sil', 'evet']) { await send(x); await need(); await page.waitForTimeout(150); assert.deepEqual(await nbs(), ['Kimya', 'Tarih'], `“${x}” silmedi`); }
    assert.equal(bodies.length, 0, 'bu cevaplar modele gitmedi');
    await addSrc(['Fotosentez', FOTO]); await send('evet'); await need(); await page.waitForTimeout(200); assert.equal(bodies.length, 0, 'uygulamanın kendi haberi (“Kaynak eklendi”) kartı eskitmez');
  });

  await t.test('kart açıkken sorulan soru modele gider; ardından yazılan “2” de modele gider, silmez', async () => {
    await send('fotosentez nedir'); assert.match(await asked(1), /fotosentez nedir/);
    await send('2'); assert.match(await asked(2), /(^|\n)2$/); await send('evet sil'); await asked(3);
    assert.deepEqual(await nbs(), ['Kimya', 'Tarih']); assert.equal(await cards(), 1, 'kart yerinde duruyor');
  });

  await t.test('ikinci “defteri sil” yeni kart açar, eskisi kapanır; düğmenin tam adı yazılınca silinir', async () => {
    await say('defteri sil', { wait: 'msg' }); assert.equal(await cards(), 1, 'aynı anda tek onay kartı');
    assert.match(await page.evaluate(() => document.querySelector('#msgs').innerText), /Vazgeçildi; hiçbir şey silinmedi/); assert.deepEqual(await nbs(), ['Kimya', 'Tarih']);
    await send('Evet, defteri sil'); await page.waitForFunction(() => window.defterApp.notebooks().length === 1, null, { timeout: 8000 });
    assert.deepEqual(await nbs(), ['Tarih']); assert.equal(dialogs.length, 0, 'tarayıcı onay penceresi açılmadı');
  });

  await t.test('“tüm verileri sil”: numara ve “evet” yetmez', async () => {
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks()[0].id)); await page.waitForFunction(() => window.defterApp.current()?.title === 'Tarih'); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
    await say('tüm verileri sil', { wait: 'msg' }); const k = await cards();
    for (const x of ['2', 'evet']) { await send(x); await page.waitForFunction(() => /hepsini sil/.test([...document.querySelectorAll('.ccStep .ccNeed')].at(-1)?.textContent || ''), null, { timeout: 8000 }); await page.waitForTimeout(200); assert.deepEqual(await nbs(), ['Tarih'], x); }
    assert.equal(await cards(), k); await send('vazgeç'); await page.waitForFunction((n) => document.querySelectorAll('#msgs .ccStep').length < n, k, { timeout: 8000 });
    assert.deepEqual(await nbs(), ['Tarih']);
  });
  assert.deepEqual(errs, [], 'sayfa hatası yok');
});

test('Soran ve kararsız cümle silmez; aynı adda sorulur; numara gösterilen listeye bağlıdır', opt, async (t) => {
  const { page, errs, bodies, mk, nbs, srcs, notes, say, send, lastMsg, pick, card, cards, asked, go, closeDlgs, text, addSrc } = await open(t);
  const id = await mk('Biyoloji').then(() => page.evaluate(() => window.defterApp.current().id));
  await page.evaluate(async () => { for (const n of ['Birinci', 'İkinci', 'Üçüncü']) { await window.defterApp.saveNote(n, n + ' notun metni'); await new Promise((r) => setTimeout(r, 5)); } });
  await addSrc(['Hücre', HUCRE], ['Doku', DOKU]);
  const N3 = ['Birinci', 'İkinci', 'Üçüncü'];

  await t.test('“son notu silebilir miyim?” bir sorudur: modele gider, not durur', async () => {
    await send('son notu silebilir miyim?'); assert.match(await asked(1), /silebilir miyim/); assert.deepEqual(await notes(), N3);
    await send('Hücre kaynağını silebilir miyim'); await asked(2); assert.equal((await srcs()).length, 2);
  });

  await t.test('“… silmek istiyorum, ama emin değilim”: önce sorulur. Hayır → cümlenin tamamı modele; evet → silinir, kalanı modele', async () => {
    const say1 = 'Son notu silmek istiyorum, ama emin değilim';
    await say(say1, { wait: 'msg' }); let c = await card();
    assert.match(c.title, /Önce silme işini yapayım mı\?/); assert.deepEqual(c.opts, ['Hayır, silme', 'Evet, yap ve devam et']); assert.deepEqual(await notes(), N3, 'sormadan silinmedi'); assert.equal(bodies.length, 2);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/appcmd-risk-${phone ? 'phone' : 'pc'}.png` });
    await send('1'); assert.ok((await asked(3)).includes(say1), 'cümlenin tamamı gitti'); assert.deepEqual(await notes(), N3); assert.equal(await cards(), 0);
    assert.equal(await page.evaluate((x) => [...document.querySelectorAll('#msgs > .msg.me')].filter((m) => m.innerText.includes(x)).length, say1), 1, 'cümle sohbette bir kez yazıyor');
    await say(say1, { wait: 'msg' }); await send('2'); assert.match(await asked(4), /ama emin değilim/); assert.deepEqual(await notes(), ['Birinci', 'İkinci']);
    await say('geri al', { wait: 'msg' }); assert.deepEqual(await notes(), N3, 'silinen not geri geldi');
  });

  await t.test('ardında soru işareti olan zincir de sorulur', async () => {
    await say('Son notu sil ve Hücre kaynağını sil?', { wait: 'msg' }); assert.match((await card()).title, /Önce silme işini/); await send('hayır'); await asked(5);
    assert.deepEqual(await notes(), N3); assert.equal((await srcs()).length, 2);
  });

  await t.test('numaralı silme: liste görülmeden not silinmez; liste görülünce numaralar ona göre', async () => {
    await say('2. notu sil', { wait: 'msg' }); let m = await lastMsg();
    assert.match(m.text, /Hangi not\? Numaralar şöyle/); assert.match(m.text, /Henüz bir şey silinmedi/); assert.deepEqual(await notes(), N3); assert.deepEqual(m.picks, ['Üçüncü', 'İkinci', 'Birinci']);
    await say('1. notu sil', { wait: 'msg' }); assert.deepEqual(await notes(), ['İkinci', 'Üçüncü']);
    await say('2. notu sil', { wait: 'msg' }); assert.deepEqual(await notes(), ['Üçüncü'], 'sıra kaysa da listede görünen 2. not silindi');
    await say('1. notu sil', { wait: 'msg' }); assert.match((await lastMsg()).text, /Listedeki 1\. not artık yok/); assert.deepEqual(await notes(), ['Üçüncü']);
    await say('geri al', { wait: 'msg' }); await say('geri al', { wait: 'msg' }); assert.deepEqual(await notes(), N3, 'iki silme de sırayla geri geldi');
  });

  await t.test('“1. kaynağı sil ve 2. kaynağı sil” söylenen iki kaynağı siler; “2. kaynağı aç” doğru kaynağı açar', async () => {
    await addSrc(['Fotosentez', FOTO]);
    await say('2. kaynağı aç', { note: /“Doku” açıldı/ }); await page.waitForSelector('#citeDlg[open]'); assert.equal(await page.textContent('#citeTitle'), 'Doku'); await closeDlgs();
    await say('1. kaynağı sil ve 2. kaynağı sil', { wait: 'msg' }); await page.waitForFunction(() => [...document.querySelectorAll('.jPlan')].at(-1)?.querySelectorAll('.jp-ok').length === 2, null, { timeout: 8000 });
    assert.deepEqual((await srcs()).map((s) => s.title), ['Fotosentez']);
    await say('geri al', { wait: 'msg' }); assert.deepEqual((await srcs()).map((s) => s.title), ['Hücre', 'Doku', 'Fotosentez']);
  });

  await t.test('aynı adlı iki kaynak: hangisi diye sorulur, dokunulan silinir; geri al onu yerine koyar', async () => {
    await addSrc(['Hücre', 'İkinci hücre metni: ' + DOKU]);
    const texts = () => page.evaluate(async (nb) => (await window.defterApp.db.all('sources')).filter((s) => s.nbId === nb).sort((a, b) => a.addedAt - b.addedAt).map((s) => s.title + ':' + String(s.text).slice(0, 6)), id);
    const all = await texts(); assert.equal(all.length, 4);
    await say('Hücre kaynağını sil', { wait: 'msg' }); const m = await lastMsg();
    assert.match(m.text, /“Hücre” adında 2 kaynak var\. Hangisi\?/); assert.deepEqual(m.picks, ['Hücre (1. sırada)', 'Hücre (4. sırada)']); assert.deepEqual(await texts(), all, 'sorulmadan silinmedi');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/appcmd-ayniad-${phone ? 'phone' : 'pc'}.png` });
    await pick('Hücre (4. sırada)'); await page.waitForTimeout(200); assert.deepEqual(await texts(), all.slice(0, 3), 'dokunulan (ikinci) silindi');
    await say('geri al', { wait: 'msg' }); assert.deepEqual(await texts(), all);
  });

  await t.test('olmayan ad: hiçbir şey yapılmaz; cümle istenirse modele sorulur', async () => {
    const n = bodies.length; await say('yenilenebilir enerji kaynağını seç', { wait: 'msg' }); const m = await lastMsg();
    assert.match(m.text, /adında bir kaynak bulamadım/); assert.equal(m.picks.at(-1), 'Bunu modele sor'); assert.equal(bodies.length, n);
    await pick('Bunu modele sor'); assert.match(await asked(n + 1), /yenilenebilir enerji kaynağını seç/);
  });

  await t.test('aynı adlı iki defter: açarken en yenisi açılır, silerken sorulur ve kart hangisi olduğunu söyler', async () => {
    await mk('Kimya'); const a = await page.evaluate(() => window.defterApp.current().id); await page.waitForTimeout(30); await mk('Kimya'); const b = await page.evaluate(() => window.defterApp.current().id); assert.notEqual(a, b);
    await go(id); await say('Kimya defterini aç', { note: /“Kimya” defteri açıldı/ }); assert.equal(await page.evaluate(() => window.defterApp.current().id), b);
    await go(id); await say('Kimya defterini sil', { wait: 'msg' }); const m = await lastMsg();
    assert.match(m.text, /“Kimya” adında 2 not defteri var\. Hangisi\?/); assert.equal(m.picks.length, 2); assert.ok(m.picks.every((x) => /^Kimya \(.+\)$/.test(x)), m.picks.join(' | '));
    await page.evaluate(() => [...[...document.querySelectorAll('#msgs > .msg')].at(-1).querySelectorAll('.chRail.mSlide .cmdB')][0].click()); await page.waitForFunction(() => document.querySelector('.ccStep'), null, { timeout: 8000 });
    assert.match(await text(), /Aynı adlı başka defter de var/); assert.deepEqual(await nbs(), ['Biyoloji', 'Kimya', 'Kimya']);
    await send('vazgeç'); await page.waitForTimeout(200); assert.deepEqual(await nbs(), ['Biyoloji', 'Kimya', 'Kimya']);
  });
  assert.deepEqual(errs, [], 'sayfa hatası yok');
});
