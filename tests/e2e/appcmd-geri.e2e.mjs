/* "geri al" gerçekten geri getirir (v2.1.31): son mesaj, ayar, yeniden üret, başka defterdeki iş; dolu defter geri almayla silinmez.
   Model kullanıcının verisini silemez ve kullanıcının işini geri alamaz. Ders cümleleri komut sayılmaz.
   Çalıştırma:  node --test tests/e2e/appcmd-geri.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/appcmd-geri.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw } from './helpers.mjs';
import { open, phone, reply, tool, until, HUCRE, FOTO } from './appcmd-lib.mjs';

const opt = { skip: !pw && 'playwright yok', timeout: 200000 };
const chatTab = (page) => (phone ? page.evaluate(() => window.defterApp.setTab?.('chat')) : null);

test('“geri al” son işi geri getirir ve olmayan geri alma harcanmaz', opt, async (t) => {
  let k = 0;
  const { page, errs, mk, cur, nbs, srcs, notes, say, send, lastMsg, asked, go, text, count, addSrc } = await open(t, { model: () => reply(`Cevap ${++k}: fotosentez besin üretmektir.`) });
  await mk('Tarih'); const tarih = (await cur()).id; await mk('Biyoloji'); const biyo = (await cur()).id;
  await addSrc(['Hücre', HUCRE], ['Fotosentez', FOTO]);

  await t.test('son mesajı sil → geri al: mesaj yerine döner', async () => {
    await send('fotosentez nedir'); await asked(1); assert.match(await text(), /Cevap 1:/); const n = await count();
    await say('son mesajı sil', { note: /Mesaj silindi/ }); assert.doesNotMatch(await text(), /Cevap 1:/);
    await say('geri al', { wait: 'msg' }); assert.match(await text(), /Cevap 1:/); assert.match((await lastMsg()).text, /Geri aldım \(“son mesajı sil”\)/);
    assert.equal(await count(), n + 2, 'yalnız “geri al” ve cevabı eklendi');
  });

  await t.test('mesajın ⋮ menüsünden silme de “geri al” ile döner; daha eski iş geri alınmaz', async () => {
    await page.locator('#msgs > .msg.me').first().locator('.mMore').click(); await page.getByRole('menuitem', { name: /^Mesajı sil/ }).click();
    await page.waitForFunction(() => ![...document.querySelectorAll('#msgs > .msg.me')].some((m) => /fotosentez nedir/.test(m.innerText)));
    await say('geri al', { wait: 'msg' }); assert.ok(await page.evaluate(() => { const L = [...document.querySelectorAll('#msgs > .msg')].map((m) => m.innerText), i = L.findIndex((x) => /fotosentez nedir/.test(x)); return i >= 0 && /Cevap 1:/.test(L[i + 1]); }), 'soru cevabının önüne döndü'); assert.match((await lastMsg()).text, /Mesajı sil/);
  });

  await t.test('yeniden üret → geri al: eski cevap döner, yenisi kalkar', async () => {
    await page.evaluate(() => window.defterApp.newChat()); await page.waitForTimeout(150); await send('fotosentez nedir'); await asked(2); assert.match(await text(), /Cevap 2:/);
    await send('yeniden üret'); await asked(3); assert.match(await text(), /Cevap 3:/); assert.doesNotMatch(await text(), /Cevap 2:/);
    await say('geri al', { wait: 'msg' }); assert.match(await text(), /Cevap 2:/); assert.doesNotMatch(await text(), /Cevap 3:/);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg.me')].filter((m) => /fotosentez nedir/.test(m.innerText)).length), 1);
  });

  await t.test('tek cümleyle ayar → geri al: ayar eski hâline döner; bildirimdeki düğmeyle geri alınan iş ikinci kez sayılmaz', async () => {
    const zoom = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-zoom') || '1')), motion = () => page.evaluate(() => localStorage.getItem('class-motion') || '');
    await say('yazı boyutunu büyük yap', { note: /Büyük/ }); assert.equal(await zoom(), 1.1);
    const m0 = await motion(); await say('animasyonları kapat', { note: /Animasyonlar: Kapalı/ }); assert.match(await motion(), /off/);
    await page.evaluate(() => { const b = [...document.querySelectorAll('.cmpNote button, .snack button')].find((x) => /^Geri al$/.test(x.textContent.trim())); if (!b) throw new Error('bildirimde Geri al yok'); b.click(); }); await page.waitForTimeout(200);
    assert.ok([m0, '"auto"', 'auto', ''].includes(await motion()), 'düğme ayarı geri aldı: ' + await motion()); assert.equal(await zoom(), 1.1);
    await say('geri al', { wait: 'msg' }); assert.equal(await zoom(), 1, 'sıradaki iş (yazı boyutu) geri alındı');
  });

  await t.test('son cevabı not al → geri al: not kalkar', async () => {
    await say('son cevabı not al', { wait: 'msg' }); assert.equal((await notes()).length, 1); await say('geri al', { wait: 'msg' }); assert.equal((await notes()).length, 0);
  });

  await t.test('başka defterde yapılan iş: önce o defteri aç denir, iş sırasını kaybetmez', async () => {
    await say('Hücre kaynağını kaldır', { wait: 'msg' }); assert.deepEqual((await srcs()).map((s) => s.title), ['Fotosentez']);
    await go(tarih); await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /Geri alamadım.*“Biyoloji” defterinde yapılmıştı; önce o defteri aç.*Sonra yeniden “geri al” yaz/);
    await go(biyo); await say('geri al', { wait: 'msg' }); assert.deepEqual((await srcs()).map((s) => s.title), ['Hücre', 'Fotosentez'], 'o defter açılınca geri geldi');
  });

  await t.test('yeni açılan defter: içine bir şey girdiyse geri alma onu silmez; ikinci “geri al” ondan önceki işe geçer', async () => {
    await say('defteri sabitle', { wait: 'msg' }); assert.equal((await cur()).pinned, true);
    await say('yeni defter: Coğrafya'); await page.waitForFunction(() => window.defterApp.current()?.title === 'Coğrafya'); await chatTab(page);
    await addSrc(['İklim', FOTO]);
    await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /defterde artık içerik var; silmek için “defteri sil” yaz.*bundan önceki işe geçerim/); assert.ok((await nbs()).includes('Coğrafya'));
    await say('geri al', { wait: 'msg' }); assert.ok((await nbs()).includes('Coğrafya'), 'dolu defter durur');
    assert.equal(await page.evaluate((id) => !!window.defterApp.notebooks().find((n) => n.id === id).pinned, biyo), false, 'ondan önceki iş (sabitleme) geri alındı'); assert.match((await lastMsg()).text, /Geri aldım \(“defteri sabitle”\).*atladım/);
  });

  await t.test('yeni defterde eski sohbet Konular’a taşındıysa da silinmez; boş defter geri alınır', async () => {
    await say('yeni defter: Felsefe'); await page.waitForFunction(() => window.defterApp.current()?.title === 'Felsefe'); await chatTab(page);
    const n0 = k; await send('fotosentez nedir'); await until(() => k > n0); await page.waitForFunction(() => !document.querySelector('#msgs > .msg.live') && /Cevap \d+:/.test(document.querySelector('#msgs').innerText)); await page.waitForTimeout(200);
    await page.evaluate(() => window.defterApp.newChat()); await page.waitForTimeout(250);
    await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /defterde artık içerik var/); assert.ok((await nbs()).includes('Felsefe'));
    await say('yeni defter: Deneme'); await page.waitForFunction(() => window.defterApp.current()?.title === 'Deneme'); await chatTab(page);
    await send('geri al'); await page.waitForFunction(() => !window.defterApp.notebooks().some((n) => n.title === 'Deneme'), null, { timeout: 8000 }); assert.ok((await nbs()).includes('Felsefe'));
  });
  assert.deepEqual(errs, [], 'sayfa hatası yok');
});

test('Model kullanıcının verisini silemez, kullanıcının işini geri alamaz; ders cümleleri bütün hâliyle modele gider', opt, async (t) => {
  let cmd = '';
  const { page, errs, bodies, mk, say, send, asked, addSrc } = await open(t, { model: (b, last) => (last?.role === 'tool' ? reply('Tamam.') : cmd && /asistan işi/.test(String(last?.content)) ? tool(cmd) : reply('Bu bir ders cevabıdır.')) });
  await mk('Biyoloji'); await addSrc(['Hücre', HUCRE]);
  const db = (key) => page.evaluate(async (x) => (await window.defterApp.db.get(x)) || [], key), id = await page.evaluate(() => window.defterApp.current().id);
  /* modele aracı çağırtır; aracın döndürdüğü metni verir */
  const agent = async (c) => { cmd = c; const n = bodies.length; await send('asistan işi yap'); await until(() => bodies.slice(n).some((b) => (b.messages || []).at(-1)?.role === 'tool'), 15000); await page.waitForFunction(() => !document.querySelector('#msgs > .msg.live'), null, { timeout: 15000 }); await page.waitForTimeout(150); cmd = ''; return String(bodies.slice(n).flatMap((b) => b.messages || []).filter((x) => x.role === 'tool').at(-1).content); };

  await t.test('hafıza ve yapılacaklar: model silemez, temizleyemez', async () => {
    await say('hatırla: sınav haftası 12 Ocak', { wait: 'msg' }); await say('yapılacaklara ekle: süt al', { wait: 'msg' });
    for (const c of ['hafızanı temizle', 'unut: sınav haftası', 'yapılacakları temizle', '1. maddeyi sil', 'son notu sil', 'son mesajı sil', 'example.com aç']) assert.match(await agent(c), /Bunu sen yapamazsın/, c);
    assert.equal((await db('jarvis:memory')).length, 1); assert.equal((await db('todo:' + id)).length, 1);
    assert.equal(page.context().pages().length, 1, 'model yeni sekme açamadı');
  });

  await t.test('“geri al”: model yalnız kendi son işini geri alır', async () => {
    const zoom = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-zoom') || '1'));
    assert.match(await agent('geri al'), /Son iş kullanıcının kendi işi/); assert.equal((await db('todo:' + id)).length, 1, 'kullanıcının eklediği madde duruyor');
    await agent('yazıları büyüt'); assert.equal(await zoom(), 1.1); await agent('geri al'); assert.equal(await zoom(), 1, 'kendi yaptığını geri aldı');
    assert.match(await agent('geri al'), /Son iş kullanıcının kendi işi/); assert.equal((await db('jarvis:memory')).length, 1);
  });

  await t.test('ders cümleleri: ilk sözcük bir ekranın adı olsa da cümlenin tamamı modele gider', async () => {
    for (const x of ['İletişim, dil ve kültür konusunu anlat', 'Kaynakça ve dipnot nasıl yazılır?', 'Arama ve kurtarma nedir?', 'Başlık: İklim değişikliği. Bu konuda 3 paragraf yaz', 'kaynaklarda fotosentezin evrelerini bul', 'son mesajı silebilir miyim?']) {
      const n = bodies.length; await send(x); const got = await asked(n + 1); assert.ok(got.includes(x), x + ' → ' + got.slice(-120)); assert.equal(await page.locator('dialog[open]').count(), 0, x);
    }
    assert.equal(await page.evaluate(() => window.defterApp.current().title), 'Biyoloji', 'defterin adı değişmedi');
  });
  assert.deepEqual(errs, [], 'sayfa hatası yok');
});
