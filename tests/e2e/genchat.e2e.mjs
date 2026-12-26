/* Genel sohbet: sade sohbet uygulaması ekranı (docs/genchat.js). Üstte sohbetin adı ve model, solda sohbet listesi, ortada yalnız konuşma.
   Kullanıcının istediği: "Claude gibi olsun, her şey yazıyla halledilsin"; telefon yan çevrilince menü solda.
   - Boş ekran: selam ve başlatan düğmeler; düğme cümleyi kutuya yazar, göndermez
   - Mesaja dokununca konu ekranı açılmaz; düğmeler son cevapta açık, ötekilerde üzerine gelince ya da dokununca
   - Sohbete ad verilir, silinir; ikisi de geri alınır; silme deftere, dosyaya, nota dokunmaz
   - Telefonun geri tuşu açık listeyi kapatır, sohbetten çıkarmaz
   - Sıradan defterin ekranı aynı kalır
   Çalıştırma:  node --test tests/e2e/genchat.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/genchat.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pw } from './helpers.mjs';
import { open, phone, reply, FOTO } from './appcmd-lib.mjs';

const opt = { skip: !pw && 'playwright yok', timeout: 300000 };
const vis = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && Number(c.opacity) > 0.5 && r.right > 1 && r.left < innerWidth - 1; }, sel);
const wait = (page, ms = 260) => page.waitForTimeout(ms);

async function gen(t, o) {
  const A = await open(t, o), { page } = A;
  await page.evaluate(() => window.defterApp.general()); await page.waitForSelector('#genTop'); await wait(page);
  const X = {
    title: () => page.textContent('#genName b'),
    /** liste açık değilse açar (bilgisayarda hep yanda durur) */
    list: async () => { if (!(await vis(page, '#genSide'))) { await page.click('#genList'); await wait(page, 320); } },
    /** listedeki satırlar: ['Bugün', '• açık sohbet', 'başka sohbet', …] */
    rows: () => page.evaluate(() => [...document.querySelectorAll('#genSide .gsList > *')].map((e) => (e.tagName === 'H3' ? e.textContent : e.classList.contains('gsGone') ? '[silindi] ' + e.querySelector('span').textContent : (e.classList.contains('on') ? '• ' : '') + (e.querySelector('.pu-go > span')?.textContent ?? e.textContent)))),
    ask: async (q) => { await A.say(q, { wait: 'msg' }); await page.waitForFunction(() => !window.defterApp.busy?.() && !document.querySelector('#msgs > .msg.live'), null, { timeout: 15000 }); await wait(page, 120); },
    fresh: async () => { await page.click('#genNew'); await wait(page); },
    menu: async (btn, name) => { await page.click(btn); await page.getByRole('menuitem', { name }).first().click(); await wait(page, 200); },
    rowMenu: async (title, name) => { const r = page.locator('#genSide .pu-row', { hasText: title }).first(); await r.hover(); await r.locator('.gsMo').click(); await page.getByRole('menuitem', { name }).first().click(); await wait(page, 300); },
    db: (k) => page.evaluate(async (k) => window.defterApp.db.get(k + ':' + window.defterApp.current().id), k),
  };
  return Object.assign(A, X);
}

test('Genel sohbet: boş ekran ve mesajlar sade', opt, async (t) => {
  const A = await gen(t, { model: () => reply('Kısa cevap.') }); const { page } = A;

  await t.test('boş ekran: selam, düğmeler, kutu; eski üst çubuk ve alt menü yok; yana taşma yok', async () => {
    const r = await page.evaluate(() => ({ h: document.querySelector('.pu-empty h2').innerText, chips: [...document.querySelectorAll('.pu-chip')].map((b) => b.textContent), tasma: document.documentElement.scrollWidth - innerWidth, gen: document.body.classList.contains('gen') }));
    assert.match(r.h, /^(İyi geceler|Günaydın|İyi günler|İyi akşamlar),\nne yapalım\?$/); assert.deepEqual(r.chips, ['Konu anlat', 'Yazı yaz', 'Plan yap', 'Dosya özetle', 'Neler yapabilirsin?']); assert.equal(r.tasma, 0); assert.equal(r.gen, true);
    assert.equal(await A.title(), 'Yeni sohbet'); assert.equal(await vis(page, '#top'), false, 'eski üst çubuk yok'); assert.equal(await vis(page, '#mobM'), false, 'dik telefonda alt menü yok'); assert.equal(await vis(page, '#composer'), true);
    assert.equal(await vis(page, '#genSide'), !phone, 'liste bilgisayarda yanda, telefonda kapalı'); assert.equal(await vis(page, '#panelSources'), false, 'boş kaynak sütunu yok');
    if (phone) assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'q', 'telefonda klavye kendiliğinden açılmaz');
  });

  await t.test('“Neler yapabilirsin?”: yarım yazı kutuda durur, gönderilmez; yardım gelir', async () => {
    const n = A.bodies.length; await page.fill('#q', 'yarım kalan yazı'); await page.locator('.pu-empty .pu-chip', { hasText: 'Neler yapabilirsin' }).click(); await page.waitForSelector('#msgs .hpCard'); assert.equal(await page.inputValue('#q'), 'yarım kalan yazı'); assert.equal(A.bodies.length, n);
    await page.fill('#q', ''); await A.fresh();
  });
  await t.test('düğme cümleyi kutuya yazar, göndermez', async () => {
    await page.locator('.pu-chip', { hasText: 'Plan yap' }).click(); assert.equal(await page.inputValue('#q'), 'Şunun için adım adım plan yap: '); assert.equal(await A.count(), 0); assert.equal(A.bodies.length, 0); await page.fill('#q', '');
  });

  await t.test('soru ve cevap: ad ve saat görünmez, son cevabın düğmeleri açık; mesaja dokununca konu ekranı açılmaz', async () => {
    await A.ask('fotosentez nedir?'); await A.ask('klorofil nedir?'); assert.equal(await A.count(), 4); assert.equal(await A.title(), 'fotosentez nedir?', 'sohbetin adı ilk sorudan');
    const r = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].map((m) => ({ ad: m.querySelector('.mNm b').getBoundingClientRect().width, saat: m.querySelector('.mTi').getBoundingClientRect().width, okur: m.querySelector('.mNm b').textContent, acts: Number(getComputedStyle(m.querySelector('.acts')).opacity) })));
    assert.ok(r.every((x) => x.ad <= 1 && x.saat <= 1), 'ad ve saat yer kaplamaz'); assert.deepEqual(r.map((x) => x.okur), ['Sen', 'Class', 'Sen', 'Class'], 'ekran okuyucu duyar'); assert.deepEqual(r.map((x) => x.acts), [0, 0, 0, 1]);
    const ilk = page.locator('#msgs > .msg').first();
    if (phone) await ilk.locator('.mBd').tap(); else await ilk.hover();
    await wait(page, 220); assert.equal(await page.evaluate(() => document.querySelector('#panelChat').classList.contains('inTopic')), false, 'konu ekranı açılmadı'); assert.equal(await A.count(), 4);
    assert.equal(await ilk.evaluate((m) => Number(getComputedStyle(m.querySelector('.acts')).opacity)), 1, 'düğmeler belirdi'); assert.deepEqual(await ilk.locator('.acts button').evaluateAll((a) => a.map((b) => b.title)), ['Kopyala', 'Düzenle', 'Mesaj işlemleri']);
    const b = await ilk.locator('.acts button').first().boundingBox(); assert.ok(b.width >= (phone ? 40 : 32) && b.height >= (phone ? 40 : 32), `dokunma alanı ${b.width}×${b.height}`);
    await ilk.locator('.mMore').click(); const items = await page.locator('.menu [role="menuitem"]').allTextContents(); assert.ok(['Yanıtla', 'Kopyala', 'Tepki ekle', 'Düzenle', 'Mesajı sil'].every((x) => items.some((y) => y.startsWith(x))), items.join()); await page.keyboard.press('Escape'); await wait(page);
  });

  await t.test('Yanıtla: düz alıntı, konu açılmaz; Düzenle yazıyı kutuya getirir', async () => {
    await page.locator('#msgs > .msg').nth(3).locator('.mMore').click(); await page.getByRole('menuitem', { name: /^Yanıtla/ }).click(); await wait(page); assert.equal(await vis(page, '#replyBar'), true);
    await A.ask('biraz daha aç'); assert.equal(await A.count(), 6); const c = await A.db('chat'); assert.ok(c[4].reply?.text, 'alıntı kaydedildi'); assert.ok(!c[4].th, 'konuya bağlanmadı');
    const m = page.locator('#msgs > .msg').nth(2); if (phone) await m.locator('.mBd').tap(); else await m.hover(); await wait(page, 200); await m.locator('button[title="Düzenle"]').click(); await wait(page); assert.equal(await page.inputValue('#q'), 'klorofil nedir?'); await page.fill('#q', ''); await page.keyboard.press('Escape'); await wait(page);
  });

  await t.test('uygulama komutu “Komut” etiketi taşımaz; sıradan defterde ekran eskisi gibi', async () => {
    await A.ask('yapılacaklara süt ekle'); assert.ok(!(await page.locator('#msgs .mBadge').allTextContents()).includes('Komut'));
    await A.mk('Biyoloji'); await A.closeDlgs(); await wait(page); const r = await page.evaluate(() => ({ gen: document.body.classList.contains('gen'), ad: document.querySelector('#nbTitle').value }));
    assert.deepEqual(r, { gen: false, ad: 'Biyoloji' }); assert.equal(await vis(page, '#genTop'), false); assert.equal(await vis(page, '#genSide'), false); assert.equal(await vis(page, '#top'), true); assert.equal(await vis(page, '#mobM'), phone);
    if (!phone) assert.equal(await vis(page, '#panelSources'), true); assert.ok(!(await page.locator('#msgs .pu-empty').count()));
    await page.evaluate(() => window.defterApp.general()); await wait(page); assert.equal(await vis(page, '#genTop'), true); assert.equal(await A.title(), 'fotosentez nedir?');
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});

test('Genel sohbet: sohbet listesi, ad, silme, arama', opt, async (t) => {
  let n = 0; const A = await gen(t, { model: () => reply(`Cevap ${++n}: ${n === 2 ? 'Mercimeği yıkayıp haşla.' : 'tamam.'}`) }); const { page } = A;
  await A.ask('hız ile ivme farkı nedir?'); await A.fresh(); await A.ask('akşama hangi çorba?'); await A.fresh(); await A.ask('haftalık program yaz');

  await t.test('yeni sohbet eskisini listeye koyar; bildirim çıkmaz; listeden açılan sohbet geri gelir', async () => {
    assert.ok(!/Yeni sohbet başladı/.test((await page.evaluate(() => window.__notes)).join('|')), 'boş ekran zaten gösterir');
    await A.list(); assert.deepEqual(await A.rows(), ['Bugün', '• haftalık program yaz', 'akşama hangi çorba?', 'hız ile ivme farkı nedir?']);
    await page.locator('#genSide .pu-go', { hasText: 'hız ile ivme' }).click(); await wait(page, 400); assert.equal(await A.title(), 'hız ile ivme farkı nedir?'); assert.match(await A.text(), /Cevap 1/); assert.equal(await vis(page, '#genSide'), !phone, 'telefonda liste kapandı');
    await A.list(); assert.deepEqual((await A.rows()).sort(), ['akşama hangi çorba?', 'haftalık program yaz', '• hız ile ivme farkı nedir?', 'Bugün'].sort(), 'hiçbiri kaybolmadı');
  });

  await t.test('ad değiştirme: menüden, yerinde; Esc vazgeçer; yenilenince durur; “geri al” eski adı getirir', async () => {
    if (phone) { await page.goBack(); await wait(page, 350); }
    await A.menu('#genName', /^Adını değiştir/); await page.locator('#genTop .pu-in').fill('  “Fizik   çalışması” '); await page.keyboard.press('Enter'); await wait(page); assert.equal(await A.title(), 'Fizik çalışması');
    await A.menu('#genName', /^Adını değiştir/); await page.locator('#genTop .pu-in').fill('olmasın'); await page.keyboard.press('Escape'); await wait(page); assert.equal(await A.title(), 'Fizik çalışması');
    await page.reload(); await page.waitForFunction(() => document.querySelector('#genName b')?.textContent === 'Fizik çalışması', null, { timeout: 15000 }); await A.closeDlgs();
    await A.list(); await A.rowMenu('akşama hangi çorba?', /^Adını değiştir/); await page.locator('#genSide .pu-in').fill('Yemek'); await page.keyboard.press('Enter'); await wait(page, 350); assert.ok((await A.rows()).includes('Yemek'));
    const h = await A.db('chats'); assert.equal(h.find((x) => x.title === 'Yemek').msgs[0].chatName, 'Yemek', 'ad sohbetin kendisinde durur');
    await page.locator('#genSide .pu-go', { hasText: 'Yemek' }).click(); await wait(page, 400); assert.equal(await A.title(), 'Yemek', 'açılınca adı duruyor');
    await A.say('geri al'); await wait(page, 400); assert.equal(await A.title(), 'akşama hangi çorba?', 'sohbet açılmış olsa da adı geri geldi');
  });

  await t.test('açık sohbet silinir ve geri gelir; dosyalara ve notlara dokunulmaz', async () => {
    await page.evaluate(async (f) => { await window.defterApp.addSource('Fotosentez', f, 'Metin', '', { silent: true }); await window.defterApp.saveNote('Not 1', 'metin'); }, FOTO);
    const once = await A.text(); await A.menu('#genName', /^Sohbeti sil/); await wait(page, 300); assert.equal(await A.count(), 0); assert.equal(await A.title(), 'Yeni sohbet'); assert.deepEqual(await A.nbs(), ['Genel sohbet'], 'defter durur');
    assert.deepEqual([(await A.srcs()).length, (await A.notes()).length], [1, 1]); await A.list(); assert.ok(!(await A.rows()).some((x) => x === 'akşama hangi çorba?')); assert.ok((await A.rows())[0].startsWith('[silindi] “akşama hangi çorba?”'));
    await page.locator('#genSide .gsGone button').click(); await wait(page, 500); assert.equal(await A.title(), 'akşama hangi çorba?', 'silindiğinde açıktı, yine açık'); assert.equal(await A.text(), once); assert.equal((await A.rows()).filter((x) => /akşama hangi çorba/.test(x)).length, 1, 'iki kez listelenmez');
  });

  await t.test('eski sohbet listeden silinir; yazılı “geri al” da getirir', async () => {
    await A.list(); await A.rowMenu('haftalık program yaz', /^Sil/); assert.ok(!(await A.rows()).includes('haftalık program yaz')); assert.equal(await A.title(), 'akşama hangi çorba?', 'açık sohbete dokunulmadı');
    if (phone) { await page.goBack(); await wait(page, 350); } await A.say('geri al'); await wait(page, 300); await A.list(); assert.ok((await A.rows()).includes('haftalık program yaz'));
  });

  await t.test('arama: bütün sohbetlerin mesajlarında; sonuç o mesajı açar', async () => {
    await A.list(); await page.locator('#genSide .pu-go', { hasText: 'Fizik çalışması' }).click(); await wait(page, 400); await A.list();
    await page.fill('.gsFind input', 'mercimeği yıka'); await wait(page, 450); assert.deepEqual(await A.rows(), ['akşama hangi çorba?']); assert.match(await page.textContent('#genSide .pu-go small'), /Mercimeği yıkayıp haşla/);
    await page.locator('#genSide .pu-go').first().click(); await wait(page, 500); assert.equal(await A.title(), 'akşama hangi çorba?'); assert.ok(await page.locator('#msgs > .msg', { hasText: 'Mercimeği yıkayıp' }).isVisible());
    if (!phone) await page.fill('.gsFind input', ''); await A.list(); await page.fill('.gsFind input', 'zzz yok'); await wait(page, 450); assert.match((await A.rows()).join(), /hiçbir sohbette geçmiyor/); await page.fill('.gsFind input', ''); await wait(page, 350); assert.equal((await A.rows())[0], 'Bugün');
  });

  await t.test('arama açıkken başka sohbet açılınca satırlar tazelenir: “Sil” yazan satırdakini siler; silinen “Geri al” ile döner', async () => {
    await A.list(); await page.fill('.gsFind input', 'cevap'); await wait(page, 450); const all = (await A.rows()).map((x) => x.replace(/^• /, '')).sort(); assert.equal(all.length, 3, all.join(' | '));
    const to = all.find((x) => x !== 'akşama hangi çorba?'); await page.locator('#genSide .pu-go', { hasText: to }).click(); await wait(page, 600); assert.equal(await A.title(), to);
    if (phone) { await A.list(); await page.fill('.gsFind input', 'cevap'); await wait(page, 450); }
    assert.deepEqual((await A.rows()).filter((x) => x.startsWith('•')), ['• ' + to], 'seçili satır yeni açılan sohbet');
    await A.rowMenu('akşama hangi çorba?', /^Sil/); await wait(page, 400); assert.equal(await A.title(), to, 'açık sohbete dokunulmadı'); let r = await A.rows();
    assert.ok(r[0].startsWith('[silindi] “akşama hangi çorba?”'), r.join(' | ')); assert.ok(!r.includes('akşama hangi çorba?'), 'silinen satır sonuçlardan çıktı'); await page.locator('#genSide .gsGone button').click(); await wait(page, 500); r = await A.rows(); assert.ok(r.includes('akşama hangi çorba?'), r.join(' | '));
    /* eskimiş satır başka sohbete iş yaptıramaz */
    assert.match(await page.evaluate(() => window.defterApp.gen.remove('', { fid: 'eski-satir' }).then(() => 'silindi', (e) => e.message)), /eskimiş/); assert.equal(await A.title(), to);
    await page.fill('.gsFind input', ''); await wait(page, 350); await page.locator('#genSide .pu-go', { hasText: 'akşama hangi çorba?' }).click(); await wait(page, 500); assert.equal(await A.title(), 'akşama hangi çorba?');
  });

  await t.test('sohbet açılırken başka yere dokunulsa da hiçbir sohbet kaybolmaz ve iki kez görünmez', async () => {
    const G = 'akşama hangi çorba?', hepsi = () => page.evaluate(async () => { const A = window.defterApp, id = A.notebooks().find((n) => n.general).id, T = (m) => m.find((x) => x.chatName)?.chatName || m.find((x) => x.role === 'user')?.text || ''; return [T((await A.db.get('chat:' + id)) || []), ...((await A.db.get('chats:' + id)) || []).map((h) => T(h.msgs))].sort(); });
    const once = await hepsi(); assert.equal(new Set(once).size, once.length); const ids = () => page.evaluate(() => window.defterApp.gen.list().map((x) => ({ id: x.id, title: x.title, at: x.at })));
    let L = await ids(); assert.deepEqual(await page.evaluate(([b, c]) => Promise.all([window.defterApp.gen.open(b), window.defterApp.gen.open(c)]), [L[0], L[1]]), [true, false], 'ikinci dokunuş sayılmaz'); await wait(page, 400); assert.deepEqual(await hepsi(), once, 'iki sohbete art arda dokunma'); assert.equal(await A.title(), L[0].title);
    L = await ids(); await page.evaluate(([b]) => { window.defterApp.gen.open(b); window.defterApp.goHome(); }, [L[0]]); await wait(page, 700); assert.deepEqual(await hepsi(), once, 'açılırken ana sayfaya dönme');
    await page.evaluate(() => window.defterApp.general()); await page.waitForSelector('#genTop'); await wait(page, 400); L = await ids();
    await page.evaluate(([b]) => { window.defterApp.gen.open(b); return window.defterApp.newChat(); }, [L[0]]); await wait(page, 500); assert.deepEqual((await hepsi()).filter(Boolean), once, 'açılırken yeni sohbet'); assert.equal(await A.title(), 'Yeni sohbet');
    const g = (await ids()).find((x) => x.title === G); await page.evaluate((x) => window.defterApp.gen.open(x), g); await wait(page, 500); assert.equal(await A.title(), G); assert.deepEqual(await hepsi(), once);
  });

  await t.test('indir: sohbetin adıyla, bütün mesajlarıyla', async () => {
    if (phone && (await vis(page, '#genSide'))) { await page.evaluate(() => window.defterGen.back()); await wait(page, 350); }
    await page.click('#genName'); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /^İndir/ }).click()]); assert.match(d.suggestedFilename(), /^aks?ama-hangi-corba\.md$|^akşama hangi çorba/i); const s = await readFile(await d.path(), 'utf8'); assert.match(s, /^# akşama hangi çorba\?/); assert.match(s, /\*\*Sen:\*\* akşama hangi çorba\?/); assert.match(s, /Mercimeği yıkayıp haşla/);
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, [], 'tarayıcı penceresiyle soru sorulmaz');
});

test('Genel sohbet: sohbet işleri yazıyla', opt, async (t) => {
  let n = 0; const A = await gen(t, { model: () => reply(`Cevap ${++n}: ${n === 2 ? 'Mercimeği yıkayıp haşla.' : 'tamam.'}`) }); const { page } = A;
  await A.ask('hız ile ivme farkı nedir?'); await A.fresh(); await A.ask('akşama hangi çorba?'); await A.fresh(); await A.ask('haftalık program yaz');
  await page.evaluate(async (f) => { await window.defterApp.addSource('Fotosentez', f, 'Metin', '', { silent: true }); await window.defterApp.saveNote('Not 1', 'metin'); }, FOTO);
  /* telefonda liste sohbetin üstüne açılır: yazmadan önce kapatılır */
  const shut = async () => { if (phone && (await vis(page, '#genSide'))) { await page.evaluate(() => window.defterGen.back()); await wait(page, 320); } };
  const yaz = async (x, note) => { await shut(); const r = await A.say(x, note ? { note } : {}); await wait(page, 320); return r; };
  const adlar = async () => (await A.db('chats')).map((x) => x.title).sort((a, b) => a.localeCompare(b, 'tr'));
  const sakin = async (ad, say) => { assert.equal(await A.title(), ad); assert.equal(await A.count(), say, 'sohbete komut yazılmadı'); assert.deepEqual([(await A.srcs()).length, (await A.notes()).length, (await A.nbs()).length], [1, 1, 1], 'dosya, not, defter duruyor'); };
  const HIZ = 'hız ile ivme farkı nedir?', CORBA = 'akşama hangi çorba?', PLAN = 'haftalık program yaz';

  await t.test('“sohbetlerim” listeyi açar', async () => {
    await yaz('sohbetlerim', /2 eski sohbetin var/); assert.equal(await vis(page, '#genSide'), true); assert.deepEqual(await A.rows(), ['Bugün', '• ' + PLAN, CORBA, HIZ]); await sakin(PLAN, 2);
  });
  await t.test('açma: adıyla, “önceki sohbete dön” ve “geri al” ile', async () => {
    await yaz('çorba sohbetini aç', /“akşama hangi çorba\?” sohbeti açıldı/); await sakin(CORBA, 2); await yaz('önceki sohbete dön', /haftalık program yaz” sohbeti açıldı/); await sakin(PLAN, 2);
    await yaz('hız sohbetini aç', /sohbeti açıldı/); await yaz('geri al', /Geri aldım/); assert.equal(await A.title(), PLAN); assert.deepEqual(await adlar(), [CORBA, HIZ]);
    await yaz('hız ile ivme sohbetini aç'); await yaz('hız sohbetini aç', /zaten açık/); await sakin(HIZ, 2); await yaz('önceki sohbete dön'); assert.equal(await A.title(), PLAN);
  });
  await t.test('ad: yazıyla verilir, geri alınır; ad yazılmadıysa yerinde kutu açılır', async () => {
    await yaz('bu sohbetin adını Planlarım yap', /adı “Planlarım” oldu/); await sakin('Planlarım', 2); await yaz('geri al', /Geri aldım/); assert.equal(await A.title(), PLAN);
    await yaz('çorba sohbetinin adını Yemek yap', /adı “Yemek” oldu/); assert.deepEqual(await adlar(), [HIZ, 'Yemek']); await yaz('geri al'); assert.deepEqual(await adlar(), [CORBA, HIZ]);
    await yaz('sohbetin adını değiştir', /Yeni adı yukarıya yaz/); await wait(page, 500); assert.equal(await page.evaluate(() => document.activeElement?.matches('#genTop .pu-in')), true, 'ad kutusu açık ve odakta'); await page.keyboard.type('Ders planı'); await page.keyboard.press('Enter'); await wait(page); await sakin('Ders planı', 2);
  });
  await t.test('arama: hepsinde ve bu sohbette', async () => {
    await yaz('sohbetlerde mercimeği ara', /1 sohbette geçiyor/); await wait(page, 300); assert.equal(await vis(page, '#genSide'), true); assert.equal(await page.inputValue('.gsFind input'), 'mercimeği'); assert.deepEqual(await A.rows(), [CORBA]); await page.fill('.gsFind input', ''); await wait(page, 300);
    await yaz('mercimeği geçen sohbeti aç', /akşama hangi çorba\?” sohbeti açıldı/); await sakin(CORBA, 2); await yaz('sohbetlerde zebra ara', /hiçbir sohbette geçmiyor/); await page.fill('.gsFind input', ''); await wait(page, 300);
    await yaz('bu sohbette mercimeği ara', /1 mesaj gösteriliyor/); assert.equal(await page.locator('#msgs > .msg:visible').count(), 1); await yaz('aramayı kapat'); assert.equal(await page.locator('#msgs > .msg:visible').count(), 2);
    await yaz('bu sohbette ara', /Aranacak sözü yaz/); assert.equal(await page.evaluate(() => document.activeElement?.id), 'chSearch'); await page.evaluate(() => document.activeElement.blur()); await wait(page, 250);
  });
  await t.test('silme: açık sohbet; bildirim adını söyler, “geri al” yeniden açar', async () => {
    const once = await A.text(); await yaz('bu sohbeti sil', /“akşama hangi çorba\?” sohbeti silindi/); await sakin('Yeni sohbet', 0); assert.deepEqual(await adlar(), ['Ders planı', HIZ]);
    await yaz('bu sohbeti sil', /zaten boş/); assert.deepEqual(await adlar(), ['Ders planı', HIZ], 'boş sohbette başka bir şey silinmez');
    await yaz('geri al', /Geri aldım/); await sakin(CORBA, 2); assert.equal(await A.text(), once); assert.deepEqual(await adlar(), ['Ders planı', HIZ], 'iki kez listelenmez');
  });
  await t.test('silme: adıyla; açık sohbete dokunulmaz, “geri al” listeye döndürür', async () => {
    await yaz('hız sohbetini sil', /“hız ile ivme farkı nedir\?” sohbeti silindi/); await sakin(CORBA, 2); assert.deepEqual(await adlar(), ['Ders planı']); await yaz('geri al', /Geri aldım/); assert.deepEqual(await adlar(), ['Ders planı', HIZ]); assert.equal(await A.title(), CORBA);
  });
  await t.test('silme: hangisi olduğu belli değilse sorar; hiçbir şey silinmez', async () => {
    await yaz('eski bir sohbeti sil'); let m = await A.lastMsg(); assert.match(m.text, /Hangi sohbeti sileyim\? Henüz bir şey silinmedi/); assert.deepEqual(m.picks, [CORBA, 'Ders planı', HIZ]); assert.deepEqual(await adlar(), ['Ders planı', HIZ]);
    await A.pick(HIZ); await wait(page, 300); assert.deepEqual(await adlar(), ['Ders planı']); assert.equal(await A.title(), CORBA); await yaz('geri al'); assert.deepEqual(await adlar(), ['Ders planı', HIZ]);
    for (const [x, rx] of [['genel sohbeti sil', /Genel sohbetin kendisi silinmez/], ['tüm sohbetleri sil', /topluca silmiyorum/], ['zebra sohbetini sil', /“zebra” adında bir sohbet bulamadım/], ['sohbetleri sil', /topluca silmiyorum/]]) { await yaz(x); m = await A.lastMsg(); assert.match(m.text, rx, x); assert.deepEqual(await adlar(), ['Ders planı', HIZ], x); assert.equal(await A.title(), CORBA, x); }
  });
  await t.test('aynı ada benzeyen sohbetler: tam adı tutan silinir; aynı adlılarda sorulur', async () => {
    await yaz('bu sohbetin adını Fizik yap'); await yaz('hız sohbetinin adını Fizik 2 yap'); assert.deepEqual(await adlar(), ['Ders planı', 'Fizik 2']);
    await yaz('Fizik sohbetini sil', /“Fizik” sohbeti silindi/); assert.equal(await A.title(), 'Yeni sohbet', 'açık olan “Fizik” silindi'); assert.deepEqual(await adlar(), ['Ders planı', 'Fizik 2'], '“Fizik 2” duruyor'); await yaz('geri al'); assert.equal(await A.title(), 'Fizik');
    await yaz('Fizik 2 sohbetinin adını Fizik yap'); await yaz('Fizik sohbetini sil'); const m = await A.lastMsg(); assert.match(m.text, /“Fizik” adında 2 sohbet var/); assert.equal(m.picks.length, 2); assert.ok(m.picks.some((x) => /açık olan/.test(x)), m.picks.join()); assert.deepEqual(await adlar(), ['Ders planı', 'Fizik']); assert.equal(await A.title(), 'Fizik');
  });
  await t.test('yeni sohbet: adıyla açılır; istek yazıldıysa istek yeni sohbette sorulur', async () => {
    const k = A.bodies.length; await yaz('yeni sohbet: Kimya ödevi', /“Kimya ödevi” sohbeti açıldı/); await sakin('Kimya ödevi', 0); assert.equal(A.bodies.length, k); await yaz('geri al'); assert.equal(await A.title(), 'Fizik');
    await yaz('Kimya ödevi adında yeni sohbet aç'); await A.ask('asit nedir?'); await sakin('Kimya ödevi', 2); await yaz('Tarih sohbeti aç', /“Tarih” sohbeti açıldı/); await sakin('Tarih', 0); await yaz('Kimya ödevi sohbeti aç', /“Kimya ödevi” sohbeti açıldı/); await sakin('Kimya ödevi', 2);
    const j = A.bodies.length; await shut(); await A.say('yeni sohbet: fotosentez nedir?', { wait: 'msg' }); await page.waitForFunction(() => document.querySelectorAll('#msgs > .msg').length === 2 && !document.querySelector('#msgs > .msg.live'), null, { timeout: 15000 }); await wait(page); assert.equal(A.bodies.length, j + 1); assert.equal(await A.title(), 'fotosentez nedir?'); assert.match(String(A.bodies.at(-1).messages.at(-1).content), /fotosentez nedir\?/); assert.ok(!/yeni sohbet/.test(JSON.stringify(A.bodies.at(-1))));
  });
  await t.test('indirme: açık olan ve adıyla', async () => {
    for (const [x, ad] of [['bu sohbeti indir', /^fotosentez-nedir\.md$|^fotosentez nedir/], ['Kimya sohbetini indir', /^[Kk]imya.odevi\.md$|^Kimya ödevi\.md$/]]) { await shut(); await page.fill('#q', x); const [d] = await Promise.all([page.waitForEvent('download'), page.press('#q', 'Enter')]); assert.match(d.suggestedFilename(), ad); await wait(page); } await sakin('fotosentez nedir?', 2);
  });
  await t.test('iki iş bir cümlede: sonuç yeni sohbette görünür, geri alınınca silinen sohbet yeniden açılır', async () => {
    const h = await adlar(); await yaz('bu sohbeti sil ve açık temaya geç'); assert.match(await A.text(), /2 işin hepsi yapıldı/); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light'); assert.deepEqual(await adlar(), h); await yaz('geri al'); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark'); assert.equal(await A.title(), 'fotosentez nedir?');
  });
  await t.test('sıradan defterde: liste kartı ve dokunulabilir arama sonuçları', async () => {
    const k = A.bodies.length; await yaz('biyoloji defterini aç'); assert.match((await A.lastMsg()).text, /“biyoloji” adında bir not defteri bulamadım/); await A.pick('Yeni defter: Biyoloji'); await wait(page, 500); assert.equal((await A.cur()).title, 'Biyoloji'); await A.closeDlgs(); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); await A.ask('hücre nedir?'); await yaz('yeni sohbet'); await A.ask('ribozom nedir?');
    await yaz('sohbetlerim'); assert.match((await A.lastMsg()).text, /Konular · 1 eski sohbet/); await yaz('sohbetlerde hücre ara'); const m = await A.lastMsg(); assert.match(m.text, /1 sohbette geçiyor/); assert.deepEqual(m.picks, ['hücre nedir?']); await A.pick('hücre nedir?'); await wait(page, 300); assert.match(await A.text(), /hücre nedir\?/); assert.ok(!/ribozom nedir/.test(await A.text())); assert.equal(A.bodies.length, k + 2);
    await yaz('genel sohbeti aç'); await wait(page, 300); assert.equal(await vis(page, '#genTop'), true); assert.equal(await A.title(), 'fotosentez nedir?');
  });
  await t.test('yeni sohbete verilen ad, ilk mesajdan önce sayfa kapansa da durur; sohbet değişince gider', async () => {
    await page.evaluate(() => window.defterApp.general()); await page.waitForSelector('#genTop'); await wait(page, 300); await yaz('yeni sohbet: Coğrafya'); assert.equal(await A.title(), 'Coğrafya'); await page.reload(); await page.waitForFunction(() => document.querySelector('#genName b')?.textContent === 'Coğrafya', null, { timeout: 15000 }); await A.closeDlgs(); await wait(page, 300);
    await A.ask('en uzun nehir hangisi?'); assert.equal(await A.title(), 'Coğrafya'); await A.fresh(); assert.equal(await A.title(), 'Yeni sohbet'); await page.reload(); await page.waitForFunction(() => window.defterApp?.current?.() && window.defterJarvis?.runPlan); await wait(page, 400); await A.closeDlgs(); assert.equal(await A.title(), 'Yeni sohbet');
  });
  assert.equal(A.bodies.length, 8, 'komutların hiçbiri modele gitmedi'); assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});

test('Genel sohbet: dosyalar, menüler, geri tuşu', opt, async (t) => {
  const A = await gen(t, { model: () => reply('Toplantı perşembe.') }); const { page } = A;

  await t.test('soruya eklenen dosya: mesajda durur, ayrıca “Kaynak eklendi” yazılmaz; Dosyalar’dan açılır', async () => {
    await page.setInputFiles('#chatFile', [{ name: 'toplanti.txt', mimeType: 'text/plain', buffer: Buffer.from('Toplantı perşembe 14:30, üçüncü katta.') }]); await page.waitForFunction(() => !document.querySelector('#attList').hidden);
    await A.ask('toplantı ne zaman?'); await wait(page, 700); assert.equal(await A.count(), 2, 'yalnız soru ve cevap'); assert.match(await page.locator('#msgs > .msg').first().innerText(), /toplanti\.txt/); assert.match(JSON.stringify(A.bodies.at(-1)), /üçüncü katta/, 'dosyanın yazısı modele gitti');
    assert.deepEqual((await A.srcs()).map((s) => s.title), ['toplanti.txt']); assert.equal(await A.title(), 'toplantı ne zaman?');
    await A.list(); assert.equal(await page.textContent('.gsF[data-k="files"]'), 'Dosyalar (1)'); await page.click('.gsF[data-k="files"]'); await page.waitForFunction(() => { const e = document.querySelector('#panelSources'); return e && e.getBoundingClientRect().height > 100 && /toplanti\.txt/.test(e.innerText); }, null, { timeout: 8000 }); await wait(page, 350); assert.equal(await vis(page, '#genSide'), !phone);
    const s = await page.evaluate(() => ({ t: document.querySelector('#panelSources').innerText, q: document.querySelector('#srcQ').placeholder, c: document.querySelector('.hsBar, #hubSheet')?.innerText || '' })); assert.match(s.c, /Dosyalar/, 'başlık pencerenin üstünde, bir kez'); assert.match(s.t, /1 dosya · 1 seçili[\s\S]*Dosya ekle/); assert.equal(s.q, 'Dosyalarda ara'); assert.ok(!/Kaynaklar|Kaynak ekle/.test(s.t + s.c), 'düğmenin adıyla sayfanın adı aynı: ' + s.c.slice(0, 200));
    await page.evaluate(() => window.defterNav.closeLayer()); await wait(page, 450); assert.equal(await vis(page, '#panelSources'), false); assert.ok(await A.cur(), 'sohbette kalındı');
  });

  await t.test('dosya işleri yazıyla: listele, ara, aç, adlandır, sil; cevaplar “dosya” der, komutlar modele gitmez', async () => {
    const k = A.bodies.length, yaz = async (x, o) => { await A.say(x, o); await wait(page, 200); return A.lastMsg(); };
    let m = await yaz('dosyalarım', { wait: 'msg' }); assert.match(m.text, /Dosyalar \(1; hepsi seçili\)/); assert.match(m.text, /“1\. dosyayı sil”/); assert.deepEqual(m.picks, ['toplanti.txt']); assert.ok(!/kayna/i.test(m.text), m.text);
    m = await yaz('dosyalarda perşembe ara', { wait: 'msg' }); assert.match(m.text, /1 dosyada geçiyor/); m = await yaz('dosyalarda zebra ara', { wait: 'msg' }); assert.match(m.text, /dosyanın hiçbirinde geçmiyor/);
    await yaz('toplantı dosyasını aç', { note: /“toplanti\.txt” açıldı/ }); await A.closeDlgs(); await page.evaluate(() => window.defterNav.closeLayer?.()); await wait(page, 300); await yaz('dosyayı aç', { note: /“toplanti\.txt” açıldı/ }); await A.closeDlgs(); await page.evaluate(() => window.defterNav.closeLayer?.()); await wait(page, 300);
    m = await yaz('dosyanın adını Gündem yap', { wait: 'msg' }); assert.match(m.text, /Dosyanın adı Gündem oldu/); assert.deepEqual((await A.srcs()).map((s) => s.title), ['Gündem']); await yaz('geri al', { wait: 'msg' }); assert.deepEqual((await A.srcs()).map((s) => s.title), ['toplanti.txt']);
    m = await yaz('zebra.pdf dosyasını aç', { wait: 'msg' }); assert.match(m.text, /“zebra\.pdf” adında bir dosya bulamadım/); m = await yaz('dosyayı sil', { wait: 'msg' }); assert.match(m.text, /Hangi dosyayı sileyim\?/); assert.equal((await A.srcs()).length, 1);
    m = await yaz('tüm dosyaları sil', { wait: 'msg' }); assert.match(m.text, /tek komutla silmiyorum/); assert.equal((await A.srcs()).length, 1); m = await yaz('toplanti.txt sil', { wait: 'msg' }); assert.match(m.text, /toplanti\.txt dosyası silindi/); assert.equal((await A.srcs()).length, 0);
    m = await yaz('dosyalarım', { wait: 'msg' }); assert.match(m.text, /Burada henüz dosya yok/); await yaz('dosyalarda perşembe ara', { wait: 'msg' }); await yaz('geri al', { wait: 'msg' }); assert.deepEqual((await A.srcs()).map((s) => s.title), ['toplanti.txt']);
    m = await yaz('hangi modeli kullanıyorsun?', { wait: 'msg' }); assert.match(m.text, /Şu an .+ ile konuşuyorsun/); assert.deepEqual(m.picks, ['Modeli değiştir']); assert.equal(A.bodies.length, k, 'hiçbiri modele gitmedi');
    /* sonraki denemeler yalnız soru ve cevabı bekler */
    await page.evaluate(async () => { const id = window.defterApp.current().id, c = (await window.defterApp.db.get('chat:' + id)).slice(0, 2); await window.defterApp.db.set('chat:' + id, c); window.defterApp.goHome(); }); await wait(page, 300); await page.evaluate(() => window.defterApp.general()); await wait(page, 400); assert.equal(await A.count(), 2);
  });

  await t.test('menüler: eski üst çubuktaki işlerin hepsine yol var', async () => {
    await page.click('#genMore'); const a = await page.locator('.menu [role="menuitem"] .ml').evaluateAll((l) => l.map((x) => x.firstChild.textContent.trim())); for (const x of ['Geri al', 'Neler yapabilirsin?', 'Yapılacaklar', 'Hafıza', 'Son Aktiviteler', 'Görünüm', 'Diğer…']) assert.ok(a.includes(x), `${x}: ${a}`);
    await page.getByRole('menuitem', { name: /^Diğer…/ }).click(); await wait(page, 200); const b = await page.locator('.menu [role="menuitem"] .ml').evaluateAll((l) => l.map((x) => x.firstChild.textContent.trim())); for (const x of ['Son işlemler', 'Defterin adını değiştir', 'Notları indir (.md)', 'Genel sohbeti tümüyle sil']) assert.ok(b.includes(x), `${x}: ${b}`); await page.keyboard.press('Escape'); await wait(page);
    await page.click('#genName'); const c = await page.locator('.menu [role="menuitem"] .ml').evaluateAll((l) => l.map((x) => x.firstChild.textContent.trim())); assert.deepEqual(c, ['Modeli değiştir', 'Adını değiştir', 'Bu sohbette ara', 'İndir (.md)', 'Sohbeti sil']); await page.keyboard.press('Escape'); await wait(page);
    await A.menu('#genName', /^Bu sohbette ara/); assert.equal(await page.evaluate(() => document.activeElement?.id), 'chSearch'); await page.keyboard.type('perşembe'); await wait(page, 350); assert.equal(await page.locator('#msgs > .msg:visible').count(), 1); await page.fill('#chSearch', ''); await page.evaluate(() => document.activeElement.blur()); await wait(page, 250); assert.equal(await vis(page, '.chHead'), false, 'arama boşalınca kutusu kapanır'); assert.equal(await A.count(), 2);
    await A.menu('#genMore', /^Son Aktiviteler/); assert.equal(await vis(page, '#chPane'), true); await A.menu('#genMore', /^Son Aktiviteler/); assert.equal(await vis(page, '#chPane'), false);
  });

  await t.test('geri tuşu: önce açık katman, sonra sohbet', async () => {
    await page.click('#genName'); await page.goBack(); await wait(page, 300); assert.equal(await page.locator('.menu').count(), 0); assert.ok(await A.cur(), 'yalnız menü kapandı');
    for (const [ad, sel] of [['Dili çevir', '.popTrans'], ['Yazarlar', '.popAuthors'], ['Görünüm', '.aprPop']]) { await A.menu('#genMore', new RegExp('^' + ad)); await wait(page, 200); assert.equal(await page.locator(sel).count(), 1, ad + ' açıldı'); await page.goBack(); await wait(page, 300); assert.equal(await page.locator(sel).count(), 0, ad + ' geri tuşuyla kapandı'); assert.ok(await A.cur(), ad + ': sohbette kalındı'); await A.menu('#genMore', new RegExp('^' + ad)); await wait(page, 200); await page.keyboard.press('Escape'); await wait(page, 250); assert.equal(await page.locator(sel).count(), 0, ad + ' Esc ile kapandı'); assert.ok(await A.cur(), ad + ': Esc sohbetten çıkarmadı'); }
    await page.click('#plusBtn'); await wait(page, 150); assert.equal(await vis(page, '#plusPop'), true); await page.goBack(); await wait(page, 250); assert.equal(await vis(page, '#plusPop'), false); assert.ok(await A.cur());
    if (phone) { await A.list(); assert.equal(await vis(page, '#genSide'), true); await page.goBack(); await wait(page, 350); assert.equal(await vis(page, '#genSide'), false); assert.ok(await A.cur(), 'yalnız liste kapandı'); }
    await page.goBack(); await page.waitForFunction(() => !window.defterApp.current(), null, { timeout: 5000 }); assert.equal(await vis(page, '#genTop'), false); assert.equal(await vis(page, '#genSide'), false); assert.equal(await vis(page, '#top'), true); if (phone) assert.equal(await vis(page, '#mobM'), true, 'ana sayfada alt menü geri geldi');
    await page.goForward(); await page.waitForFunction(() => !!window.defterApp.current(), null, { timeout: 5000 }); await wait(page); assert.equal(await A.title(), 'toplantı ne zaman?');
  });

  await t.test(phone ? 'kaydırma: sağa liste açar, sola kapatır' : 'liste ☰ ile kapanır; seçim hatırlanır', async () => {
    if (!phone) {
      await page.click('#genList'); await wait(page); assert.equal(await vis(page, '#genSide'), false); await page.reload(); await page.waitForSelector('#genTop'); await page.waitForFunction(() => document.querySelector('#genName b')?.textContent === 'toplantı ne zaman?', null, { timeout: 15000 }); await A.closeDlgs(); assert.equal(await vis(page, '#genSide'), false, 'kapalı kaldı'); await page.click('#genList'); await wait(page); assert.equal(await vis(page, '#genSide'), true); return;
    }
    const swipe = (sel, x0, x1) => page.evaluate(([sel, x0, x1]) => { const e = document.querySelector(sel), t = (x) => new Touch({ identifier: 1, target: e, clientX: x, clientY: 300 }); e.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(x0)], changedTouches: [t(x0)] })); e.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(x1)] })); }, [sel, x0, x1]);
    await swipe('#msgs', 40, 220); await wait(page, 350); assert.equal(await vis(page, '#genSide'), true); await swipe('#genSide', 260, 60); await wait(page, 350); assert.equal(await vis(page, '#genSide'), false); await swipe('#composer textarea', 40, 220); await wait(page, 350); assert.equal(await vis(page, '#genSide'), false, 'yazı alanından başlayan hareket sayılmaz');
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});

test('Genel sohbet: telefon yan çevrilince menü solda', { ...opt, skip: opt.skip || (!phone && 'yalnız telefon') }, async (t) => {
  const A = await gen(t, { model: () => reply('Bir.\n\nİki.\n\nÜç.\n\nDört.\n\nBeş.\n\nAltı.\n\nYedi.') }); const { page } = A; await A.ask('ilk soru'); await A.fresh(); await A.ask('ikinci soru');

  for (const [w, h] of [[796, 360], [863, 360], [932, 430], [863, 300]]) await t.test(`${w}×${h}: bütün düğmeler ekranda, konuşmaya yer kalıyor, taşma yok`, async () => {
    await page.setViewportSize({ width: w, height: h }); await wait(page, 350);
    const r = await page.evaluate(() => { const b = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
      return { ray: b('#mobM'), kutu: b('#composer'), msgs: b('#msgs'), ust: b('#genTop'), dug: [...document.querySelectorAll('#mobM .mobB')].filter((x) => x.offsetParent).map((x) => { const r = x.getBoundingClientRect(), o = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { t: x.getAttribute('aria-label'), y: Math.round(r.top), alt: Math.round(r.bottom), acik: x.contains(o) }; }), tasma: document.documentElement.scrollWidth - innerWidth, H: innerHeight, W: innerWidth }; });
    assert.deepEqual(r.dug.map((x) => x.t), ['Sohbetler', 'Ana sayfa', 'Dosyalar', 'Menü', 'Ayarlar']); assert.ok(r.dug.every((x, i) => x.y >= 0 && x.alt <= r.H && x.acik && (!i || x.y >= r.dug[i - 1].alt - 1)), JSON.stringify(r.dug)); assert.ok(r.ray.x === 0 && r.ray.h >= r.H - 1 && r.ray.w < 100, 'menü solda boydan boya');
    assert.ok(r.kutu.x >= r.ray.r && r.kutu.r <= r.W && r.kutu.b <= r.H, 'kutu ekranda'); assert.ok(r.msgs.h >= (h >= 360 ? 220 : 160), `konuşmaya ${r.msgs.h} px`); assert.equal(r.tasma, 0); assert.equal(await vis(page, '#genList'), false, 'liste düğmesi menüde'); assert.equal(await vis(page, '#genNew'), true, 'menüde "+" yok; yeni sohbet üst çubukta');
  });

  await t.test('soldaki düğmelerin hepsi görünür bir iş yapar', async () => {
    await page.setViewportSize({ width: 796, height: 360 }); await wait(page, 350); const B = (x) => page.locator(`#mobM .mobB[aria-label="${x}"]`);
    await B('Sohbetler').click(); await wait(page, 320); assert.equal(await vis(page, '#genSide'), true); assert.deepEqual(await A.rows(), ['Bugün', '• ikinci soru', 'ilk soru']); const g = await page.locator('#genSide').boundingBox(); assert.ok(g.x >= 70, 'liste menünün yanında açılır, üstünü örtmez'); await B('Sohbetler').click(); await wait(page, 320); assert.equal(await vis(page, '#genSide'), false, 'aynı düğme kapatır');
    await B('Dosyalar').click(); await page.waitForFunction(() => document.querySelector('#panelSources')?.getBoundingClientRect().height > 60, null, { timeout: 8000 }); await page.evaluate(() => window.defterNav.closeLayer()); await wait(page, 450);
    await B('Menü').click(); await wait(page, 350); assert.equal(await vis(page, '.drawer'), true); await page.goBack(); await wait(page, 350); assert.equal(await page.locator('.drawer').count(), 0); assert.ok(await A.cur());
    await A.fresh(); await wait(page, 350); assert.equal(await A.title(), 'Yeni sohbet'); const e = await page.evaluate(() => { const c = document.querySelector('.pu-chips').getBoundingClientRect(), s = document.querySelector('.pu-chips'); return { sig: s.scrollWidth <= s.clientWidth + 1, alt: c.bottom, kutu: document.querySelector('#composer').getBoundingClientRect().top }; }); assert.ok(e.sig && e.alt <= e.kutu, 'başlatan düğmeler sığıyor ' + JSON.stringify(e));
    await B('Ana sayfa').click(); await page.waitForFunction(() => !window.defterApp.current()); assert.equal(await vis(page, '#mobM'), true);
  });

  await t.test('dik ↔ yan: açık liste kapanır, sohbet ve yazılan yazı kalır', async () => {
    await page.setViewportSize({ width: 360, height: 740 }); await page.evaluate(() => window.defterApp.general()); await wait(page, 350); await page.fill('#q', 'yarım yazı'); await A.list(); assert.equal(await vis(page, '#genSide'), true);
    await page.setViewportSize({ width: 796, height: 360 }); await wait(page, 400); assert.equal(await page.inputValue('#q'), 'yarım yazı'); await page.setViewportSize({ width: 360, height: 740 }); await wait(page, 400); assert.equal(await page.inputValue('#q'), 'yarım yazı'); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); assert.equal(await vis(page, '#mobM'), false);
  });

  await t.test('yazı büyütülünce kutudaki soluk yazı harfin ortasından kesilmez, küçültülünce uzunu geri gelir', async () => {
    await page.fill('#q', ''); const bak = () => page.evaluate(() => { const q = document.querySelector('#q'), s = getComputedStyle(q), k = document.createElement('canvas').getContext('2d'); k.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return { yazi: q.placeholder, sigar: k.measureText(q.placeholder).width <= q.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) }; });
    assert.deepEqual(await bak(), { yazi: 'Sor ya da iş yaptır', sigar: true }); await page.evaluate(() => window.defterSettings.zoom(1.2)); let o = await bak(); assert.ok(o.sigar, JSON.stringify(o));
    await page.setViewportSize({ width: 320, height: 640 }); await wait(page, 300); o = await bak(); assert.ok(o.sigar, JSON.stringify(o)); await page.setViewportSize({ width: 250, height: 640 }); await wait(page, 300); o = await bak(); assert.ok(o.sigar && o.yazi !== 'Sor ya da iş yaptır', 'dar kutuda kısası: ' + JSON.stringify(o)); await page.evaluate(() => window.defterSettings.zoom(1)); await page.setViewportSize({ width: 360, height: 740 }); await wait(page, 300); assert.deepEqual(await bak(), { yazi: 'Sor ya da iş yaptır', sigar: true });
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});
