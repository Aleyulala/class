/* Dosyayla gönderilen iş, bekleyen kart ve yanlış yerde iş yapmama (2.1.32).
   - "özetle" / "quiz hazırla" + dosya: iş yalnız o dosyayla yapılır, okunamayan dosyada neden yazılır, modele boş istek gitmez
   - onay kartı beklerken kutuya yazılan yazı ve eklenen dosya yerinde kalır; kart yalnız kendi dosyasını gönderir
   - dosya okunurken Durdur: soru gitmez, yazı ve dosya kutuya döner; başka deftere geçilirse kaynak başladığı deftere düşer
   - "X defterini aç ve son notu sil": defter açılamazsa hiçbir şey silinmez, kalan soru yanlış deftere gönderilmez
   - yazılar yalnız yerel modele gider: seslendirme, görsel, çeviri ve özet işinde internete tek kelime yazı çıkmaz; bağlam ayarı "Otomatik"
   Çalıştırma:  node --test tests/e2e/filesend.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/filesend.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw } from './helpers.mjs';
import { open, phone, reply, until, HUCRE, FOTO } from './appcmd-lib.mjs';

const txt = (name, body) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(body, 'utf8') });
const PNG = { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
const QUIZ = JSON.stringify({ title: 'Kısa quiz', questions: [{ q: 'Fotosentez nerede olur?', options: ['Kloroplast', 'Ribozom', 'Çekirdek', 'Zar'], answer: 0, explain: 'Metinde yazıyor.' }] });
const sent = (b) => JSON.stringify(b.messages);

async function setup(t, opt = {}) {
  const A = await open(t, opt); const { page } = A;
  const attach = async (...files) => { const n = await page.evaluate(() => document.querySelectorAll('#attList > *').length); await page.setInputFiles('#chatFile', files); await page.waitForFunction((k) => document.querySelectorAll('#attList > *').length === k, n + files.length); await page.evaluate(() => new Promise((r) => setTimeout(r, 120))); };
  const atts = () => page.evaluate(() => (document.querySelector('#attList').hidden ? [] : [...document.querySelectorAll('#attList > *')].map((x) => x.innerText.replace(/\s+/g, ' ').trim())));
  const box = () => page.inputValue('#q');
  const allSrc = () => page.evaluate(async () => { const N = Object.fromEntries(window.defterApp.notebooks().map((n) => [n.id, n.title])); return (await window.defterApp.db.all('sources')).map((s) => `${N[s.nbId]}/${s.title}`).sort(); });
  const idle = () => page.waitForFunction(() => document.querySelector('#genBar').hidden && !document.querySelector('#msgs > .msg.live'), null, { timeout: 15000 });
  /* yavaş okuma: hold(true) sonrası okunan dosyalar release() çağrılana dek bekler */
  await page.evaluate(() => {
    window.__bekle = [];
    for (const k of ['text', 'arrayBuffer']) { const eski = Blob.prototype[k]; Blob.prototype[k] = function (...a) { return window.__yavas ? new Promise((r) => window.__bekle.push(() => r(eski.apply(this, a)))) : eski.apply(this, a); }; }
  });
  page.setDefaultTimeout(10000);
  const nbId = (title) => page.evaluate((x) => window.defterApp.notebooks().find((n) => n.title === x).id, title);
  const unattach = async () => { await page.evaluate(() => { for (let i = 0; i < 9; i++) { const b = [...document.querySelectorAll('#attList button')].find((x) => /kaldır/i.test(x.getAttribute('aria-label') || x.title || '')); if (!b) break; b.click(); } }); await page.waitForFunction(() => !document.querySelector('#attList > *')); };
  const hold = (on) => page.evaluate((v) => { window.__yavas = v; if (!v) window.__bekle.splice(0).forEach((f) => f()); }, on);
  return { ...A, attach, unattach, atts, box, allSrc, idle, hold, nbId };
}

test('dosyayla gönderilen iş yalnız o dosyayla yapılır', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const A = await setup(t, { model: (b) => (/JSON/.test(sent(b)) ? reply(QUIZ) : reply('- Özet maddesi: fotosentez kloroplastta olur.')) });
  const { page, attach, atts, box, bodies, mk, addSrc, send, say, allSrc, idle, lastMsg } = A;
  await mk('Biyoloji'); await addSrc(['Hücre', HUCRE]);

  await t.test('"özetle" + dosya: modele yalnız eklenen dosya gider, dosya kaynak olur, mesajda görünür', async () => {
    await attach(txt('foto.txt', FOTO)); const n = bodies.length;
    await send('özetle'); await page.waitForSelector('.ccAsk'); assert.equal(bodies.length, n, 'sormadan başlamadı');
    await send('tamam'); await until(() => bodies.length > n); await idle();
    const m = sent(bodies.at(-1)); assert.match(m, /kloroplastta/); assert.doesNotMatch(m, /Ribozom protein/, 'öteki kaynak karışmadı');
    assert.deepEqual(await allSrc(), ['Biyoloji/Hücre', 'Biyoloji/foto.txt']);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg.me')].at(-1).innerText.includes('foto.txt')), 'dosya soruda görünüyor');
    assert.deepEqual(await atts(), []); assert.equal(await box(), '');
  });
  await t.test('dosyasız "özetle": bütün seçili kaynaklar', async () => {
    const n = bodies.length; await send('özetle'); await page.waitForSelector('.ccAsk'); await send('tamam'); await until(() => bodies.length > n); await idle();
    const m = sent(bodies.at(-1)); assert.match(m, /Ribozom protein/); assert.match(m, /kloroplastta/);
  });
  await t.test('"quiz hazırla" + dosya: quiz kartı yalnız o dosyadan', async () => {
    await attach(txt('atp.txt', 'ATP hücrenin enerji parasıdır. Kloroplast ve mitokondri ATP üretir.')); const n = bodies.length;
    await send('quiz hazırla'); await page.waitForSelector('.ccAsk'); await send('tamam'); await until(() => bodies.length > n); await idle();
    const m = sent(bodies.at(-1)); assert.match(m, /enerji parasıdır/); assert.doesNotMatch(m, /Ribozom protein/);
    await page.waitForFunction(() => /Kısa quiz/.test(document.querySelector('#msgs').innerText));
  });
  await t.test('iki noktadan sonra yapıştırılan yazı: yalnız o yazı', async () => {
    const n = bodies.length; await send('özetle: Osmanlı Devleti 1299 yılında Söğüt’te kuruldu ve altı yüzyıl yaşadı.'); await page.waitForSelector('.ccAsk'); await send('tamam'); await until(() => bodies.length > n); await idle();
    const m = sent(bodies.at(-1)); assert.match(m, /1299 yılında/); assert.doesNotMatch(m, /Ribozom protein/);
  });
  await t.test('okunamayan dosya: nedeni yazılır, modele istek gitmez, çöp kaynak oluşmaz', async () => {
    const before = await allSrc(); await attach({ name: 'bozuk.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('bu bir word dosyası değil') }); const n = bodies.length;
    await send('özetle'); await page.waitForSelector('.ccAsk'); await send('tamam');
    await page.waitForFunction(() => /okuyamadım, bu yüzden işe başlamadım/.test(document.querySelector('#msgs').innerText)); await idle();
    assert.match((await lastMsg()).text, /bozuk\.docx/); assert.equal(bodies.length, n, 'modele boş istek gitmedi'); assert.deepEqual(await allSrc(), before);
  });
  await t.test('yalnız fotoğraf: kaynak olarak eklenmez, soru olarak gider', async () => {
    const before = await allSrc(); await attach(PNG); const n = bodies.length;
    await send('özetle'); await page.waitForSelector('.ccAsk'); await send('tamam'); await until(() => bodies.length > n); await idle();
    assert.deepEqual(await allSrc(), before); assert.match(sent(bodies.at(-1)), /foto\.png/);
  });
  await t.test('yazısız gönderilen okunamayan dosya "eklendi" demez', async () => {
    await attach({ name: 'bozuk2.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('değil') }); const k = await page.evaluate(() => window.__notes.length);
    await page.click('#send'); await page.waitForFunction((k0) => window.__notes.slice(k0).some((x) => /okunamadı; kaynak olarak eklenemedi/.test(x)), k); await idle();
    assert.ok(!(await page.evaluate((k0) => window.__notes.slice(k0).join('|'), k)).includes('kaynak olarak eklendi'));
  });
  assert.deepEqual(A.errs, []);
});

test('onay kartı beklerken yazılan yazı ve eklenen dosya yerinde kalır', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const A = await setup(t); const { page, attach, atts, box, bodies, mk, addSrc, send, allSrc, idle } = A;
  await mk('Biyoloji'); await addSrc(['Hücre', HUCRE]);
  const opt = (rx) => page.evaluate((src) => { const b = [...[...document.querySelectorAll('.ccStep')].at(-1).querySelectorAll('.ccOpt')].find((x) => new RegExp(src).test(x.innerText)); if (!b) throw new Error('seçenek yok: ' + src); b.click(); }, rx.source);

  await t.test('"Hayır, sohbet et": kartın dosyası gider; sonradan yazılan ve eklenen kutuda durur', async () => {
    await attach(txt('kart.txt', 'KARTINDOSYASI fotosentez.')); await send('özetle'); await page.waitForSelector('.ccAsk');
    await page.fill('#q', 'yarım kalan yazım'); await attach(txt('sonradan.txt', 'SONRADANEKLENEN')); const n = bodies.length;
    await opt(/Hayır, sohbet et/); await until(() => bodies.length > n); await idle();
    const m = sent(bodies.at(-1)); assert.match(m, /KARTINDOSYASI/); assert.doesNotMatch(m, /SONRADANEKLENEN|yarım kalan/);
    assert.equal(await box(), 'yarım kalan yazım'); assert.equal((await atts()).length, 1); assert.match((await atts())[0], /sonradan\.txt/);
  });
  await t.test('"Tamam": iş kartın dosyasıyla başlar; kutudaki yazı ve dosya yine durur', async () => {
    await A.unattach(); await page.fill('#q', '');
    await attach(txt('ilk.txt', 'ILKDOSYA mitokondri enerji üretir.')); await send('özetle'); await page.waitForSelector('.ccAsk');
    await page.fill('#q', 'ikinci sorum'); await attach(txt('ikinci.txt', 'IKINCIDOSYA')); const n = bodies.length;
    await opt(/^\s*\d*\s*(?:Tamam|Evet)/); await until(() => bodies.length > n); await idle();
    const m = sent(bodies.at(-1)); assert.match(m, /ILKDOSYA/); assert.doesNotMatch(m, /IKINCIDOSYA|ikinci sorum/);
    assert.equal(await box(), 'ikinci sorum'); assert.match((await atts())[0], /ikinci\.txt/); assert.ok(!(await allSrc()).some((x) => /ikinci\.txt/.test(x)));
  });
  assert.deepEqual(A.errs, []);
});

test('dosya okunurken durdurma ve defter değiştirme', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const A = await setup(t); const { page, attach, atts, box, bodies, mk, send, allSrc, idle, hold, go } = A;
  await mk('Biyoloji'); await mk('Tarih'); const A1 = await A.nbId('Biyoloji'), B1 = await A.nbId('Tarih');

  await t.test('okuma sürerken Durdur: soru gitmez, yazı ve dosya kutuya döner; yeniden gönderince gider', async () => {
    await go(A1); await attach(txt('uzun.txt', 'UZUNDOSYA')); await hold(true); const n = bodies.length;
    await send('bu dosyada ne yazıyor'); await page.waitForFunction(() => /okunuyor/.test(document.querySelector('#genText')?.textContent || ''));
    assert.equal(await page.evaluate((k) => localStorage.getItem('class-draft:' + k), A1), 'bu dosyada ne yazıyor', 'okuma sürerken sayfa kapanırsa yazı kaybolmaz');
    await page.click('#genStop'); await idle();
    await page.waitForFunction(() => document.querySelector('#q').value === 'bu dosyada ne yazıyor');
    assert.match((await atts())[0], /uzun\.txt/); await hold(false); await page.waitForTimeout(200);
    assert.equal(bodies.length, n, 'durdurulan soru modele gitmedi'); assert.deepEqual(await allSrc(), [], 'durdurulan dosya eklenmedi');
    await page.press('#q', 'Enter'); await until(() => bodies.length > n); await idle(); assert.match(sent(bodies.at(-1)), /UZUNDOSYA/); assert.equal(await box(), '');
  });
  await t.test('Kaynaklar’dan eklenen dosya okunurken başka deftere geçilirse kaynak ilk deftere eklenir', async () => {
    await go(A1); await hold(true); await page.setInputFiles('#fileInput', [txt('gec.txt', 'Geç okunan dosya.')]); await page.waitForFunction(() => window.__bekle.length > 0);
    await go(B1); await hold(false); await page.waitForFunction(() => window.__notes.some((x) => /gec\.txt, “Biyoloji” defterine eklendi/.test(x)));
    assert.deepEqual((await allSrc()).filter((x) => /gec/.test(x)), ['Biyoloji/gec.txt']);
    assert.equal(await page.evaluate(() => window.defterApp.sources?.().length ?? 0), 0, 'açık defterin listesine karışmadı');
  });
  assert.deepEqual(A.errs, []);
});

test('gidilecek defter açılamazsa hiçbir şey silinmez, soru yanlış deftere gitmez', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const A = await setup(t); const { page, box, bodies, mk, say, send, notes, lastMsg, cur, addSrc } = A;
  await mk('Biyoloji'); await addSrc(['Hücre', HUCRE]);
  await say('not al: Birinci not'); await say('not al: İkinci not'); await page.waitForTimeout(200);

  await t.test('"Olmayan defterini aç ve son notu sil": not duruyor, kart bunu söylüyor', async () => {
    const before = await notes(); assert.equal(before.length, 2);
    await say('Zooloji defterini aç ve son notu sil', { wait: 'msg' });
    assert.deepEqual(await notes(), before); assert.equal((await cur()).title, 'Biyoloji');
    const m = (await lastMsg()).text; assert.match(m, /1\. adım olmadığı için sonraki 1 adım yapılmadı; hiçbir şey silinmedi/);
  });
  await t.test('"Olmayan defterini aç ve <soru>": soru gönderilmez, kutuda durur', async () => {
    const n = bodies.length; await say('Zooloji defterini aç ve mitoz bölünmenin evreleri nelerdir', { wait: 'msg' }); await page.waitForTimeout(400);
    assert.equal(bodies.length, n, 'soru yanlış deftere gitmedi'); assert.match(await box(), /mitoz bölünmenin evreleri/); assert.match((await lastMsg()).text, /kutuda duruyor/);
    await page.fill('#q', '');
  });
  await t.test('defter açılabiliyorsa plan sürer', async () => {
    await mk('Zooloji'); await say('not al: Zooloji notu'); await page.waitForTimeout(150);
    await say('Biyoloji defterini aç ve son notu sil', { wait: 'msg' }); assert.equal((await cur()).title, 'Biyoloji'); assert.deepEqual(await notes(), ['Birinci not']);
  });
  await t.test('"2. paragrafı sil" listeye dokunmaz, soru olarak gider', async () => {
    await say('yapılacaklara ekle: süt al'); await say('yapılacaklara ekle: ekmek al'); const n = bodies.length;
    await send('2. paragrafı sil'); await until(() => bodies.length > n); await A.idle();
    const L = (await page.evaluate(() => window.defterApp.db.get('todo:' + window.defterApp.current().id))) || []; assert.equal((L.items || L).length, 2, JSON.stringify(L).slice(0, 200));
  });
  assert.deepEqual(A.errs, []);
});

test('gizlilik ve bağlam', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const A = await setup(t); const { page, mk, say, bodies, send, addSrc, asked, idle } = A;
  const all = []; page.context().on('request', (r) => all.push({ how: r.method(), url: r.url(), body: r.postData() || '' }));
  await t.test('soru, seslendirme, görsel, çeviri ve özet: yazı yalnız yerel modele gider, internete tek kelimesi çıkmaz', async () => {
    const cards = () => page.evaluate(() => [...document.querySelectorAll('.ccAsk .ccTitle')].map((x) => x.textContent)), wide = (r) => !/^(127\.0\.0\.1|localhost)$/.test(new URL(r.url).hostname);
    await mk('Masallar'); await addSrc(['Masal', `Zümrüdüanka kuşu Kafdağı ardında yaşar. ${HUCRE}`]);
    await send('Zümrüdüanka nerede yaşar?'); await asked(1);
    for (const s of ['bunu seslendir', 'zümrüdüanka kuşu resmi çiz', 'bunu ingilizceye çevir', 'özetle']) {
      await send(s); await page.waitForFunction(() => /çağırayım mı/.test(document.querySelector('.ccAsk .ccTitle')?.textContent || '')); await send('tamam'); await page.waitForTimeout(700);
      assert.ok(!(await cards()).some((x) => /çağırayım mı/.test(x)), `${s}: iş başladı`);
    }
    await idle();
    assert.ok(all.some((r) => r.url.startsWith('http://localhost:11434/') && /Kafdağı/.test(r.body)), 'kaynak yerel modele gitti (kayıt çalışıyor)');
    assert.deepEqual(all.filter((r) => wide(r) && (r.how !== 'GET' || /zümrüdüanka|kafdağı|mitokondri|fotosentez/i.test(decodeURIComponent(r.url) + r.body))).map((r) => `${r.how} ${r.url}`), []);
  });
  await t.test('bağlam "Otomatik": sunucudaki modele cihazın boyuna göre kaynak gider; kullanıcının seçtiği boy ezilmez', async () => {
    await mk('Biyoloji');
    await addSrc(['Uzun', Array.from({ length: 900 }, (_, i) => `Satır ${i}: hücre zarı seçici geçirgendir ve madde alışverişini düzenler.`).join('\n')]);
    const size = async () => { const n = bodies.length; await send('özetle'); await page.waitForSelector('.ccAsk'); await send('tamam'); await asked(n + 1); return sent(bodies.at(-1)).length; };
    const auto = await size(); await say('bağlamı 4k yap'); const small = await size(); await say('bağlamı otomatik yap'); const again = await size();
    /* otomatik boy bilgisayarda 8192 (4K'dan geniş), telefonda 2048 (4K'dan dar) */
    assert.ok(phone ? auto < small - 3000 : auto > small + 6000, `otomatik boy cihaza göre (${auto}, 4K: ${small})`); assert.ok(small < 10000, `4K seçilince dar (${small})`); assert.ok(Math.abs(again - auto) < 300, `yeniden otomatik (${again}, önce ${auto})`);
  });
  assert.deepEqual(A.errs, []);
});
