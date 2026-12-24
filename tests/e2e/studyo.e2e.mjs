/* Çalışma çıktıları (quiz, kart, harita, sesli özet) ve düğmeyle silinenlerin geri alınması.
   Çalıştırma: node --test tests/e2e/studyo.e2e.mjs      Telefon: E2E_DEVICE=phone node --test tests/e2e/studyo.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, reply, phone, HUCRE, FOTO } from './appcmd-lib.mjs';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
const chunk = (o) => `data: ${JSON.stringify(o)}\n\n`;
const body = (text, finish = 'stop') => chunk({ choices: [{ index: 0, delta: { role: 'assistant', content: text } }] }) + chunk({ choices: [{ index: 0, delta: {}, finish_reason: finish }] }) + 'data: [DONE]\n\n';
const sse = (text, finish) => ({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: body(text, finish) });
const fail = (status, message) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ error: { code: status, message } }) });
const isRich = (b) => /geçerli JSON/.test(String(b.messages?.[0]?.content));

/* olağan uzunlukta 6 soru (istemin istediği sayı) */
const QUIZ = { title: 'Hücre Quiz', questions: [
  ['Hücrenin enerji santrali olarak bilinen ve ATP üreten organel hangisidir?', ['Ribozom', 'Mitokondri', 'Golgi aygıtı', 'Lizozom'], 1, 'Mitokondri oksijenli solunumla ATP ürettiği için hücrenin enerji santrali diye anılır.'],
  ['Protein sentezinin gerçekleştiği, zarsız yapıdaki organel hangisidir?', ['Ribozom', 'Çekirdek', 'Koful', 'Kloroplast'], 0, 'Ribozom bütün canlı hücrelerde bulunur ve amino asitleri birleştirerek protein yapar.'],
  ['Kalıtım bilgisini taşıyan DNA hayvan hücresinde en çok nerede bulunur?', ['Hücre zarı', 'Sitoplazma', 'Çekirdek', 'Lizozom'], 2, 'DNA’nın büyük bölümü çekirdektedir; küçük bir bölümü mitokondride bulunur.'],
  ['Hücreye madde giriş çıkışını denetleyen seçici geçirgen yapı hangisidir?', ['Hücre duvarı', 'Hücre zarı', 'Koful zarı', 'Sentrozom'], 1, 'Hücre zarı seçici geçirgendir: bazı maddeleri geçirir, bazılarını geçirmez.'],
  ['Üretilen proteinleri paketleyip salgı kesecikleriyle gönderen organel hangisidir?', ['Golgi aygıtı', 'Ribozom', 'Mitokondri', 'Sentrozom'], 0, 'Golgi aygıtı maddeleri işler, paketler ve gidecekleri yere gönderir.'],
  ['Bitki hücresinde bulunup hayvan hücresinde bulunmayan yapı hangisidir?', ['Mitokondri', 'Ribozom', 'Hücre zarı', 'Kloroplast'], 3, 'Kloroplast yalnız fotosentez yapan canlıların hücrelerinde bulunur.'],
].map(([q, options, answer, explanation]) => ({ q, options, answer, explanation })) };
const POD = { title: 'Hücre sohbeti', turns: Array.from({ length: 6 }, (_, i) => ({ speaker: i % 2 ? 'Can' : 'Ayşe', text: `Hücre hakkında ${i + 1}. söz: mitokondri enerji üretir.` })) };
/* istemin istediği sayıda (10), olağan uzunlukta bilgi kartı */
const CARDS = { title: 'Hücre kartları', cards: ['Mitokondri', 'Ribozom', 'Golgi aygıtı', 'Lizozom', 'Çekirdek', 'Hücre zarı', 'Koful', 'Sentrozom', 'Endoplazmik retikulum', 'Kloroplast'].map((x, i) => ({ front: `${x} hücrede hangi görevi üstlenir, nerede bulunur?`, back: `${x} hücrenin ${i + 1}. sırada anlattığımız yapısıdır; kendine özgü bir görevi vardır ve hücrenin düzenli çalışması için gereklidir.` })) };
const richFor = (b) => { const p = b.messages.at(-1).content; return sse(JSON.stringify(/podcast metni/.test(p) ? POD : /flashcard/.test(p) ? CARDS : QUIZ)); };

const outs = (page) => page.evaluate(async () => { const id = window.defterApp.current()?.id; return (await window.defterApp.db.all('outputs')).filter((o) => o.nbId === id).sort((a, b) => a.createdAt - b.createdAt).map((o) => ({ id: o.id, type: o.type, title: o.title, n: (o.data.questions || o.data.turns || []).length })); });
const rec = (page, store) => page.evaluate(async (s) => (await window.defterApp.db.all(s)).filter((x) => !x.todo).sort((a, b) => (a.addedAt || a.createdAt) - (b.addedAt || b.createdAt)).map((x) => JSON.parse(JSON.stringify(x))), store);
const side = (page) => (phone ? page.evaluate(() => window.defterApp.setTab('sources')) : null);
const chatTab = (page) => (phone ? page.evaluate(() => window.defterApp.setTab('chat')) : null);
/** üretir: "… hazırla" + "tamam"; kart ekrana düşene dek bekler */
async function make(A, said, sel = '#msgs .msg .sld') {
  const n = await A.page.locator(sel).count();
  await A.send(said); await A.page.waitForFunction(() => /ajan|çağır|hazırla|tamam/i.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '')); await A.send('tamam');
  await A.page.waitForFunction(([s, k]) => document.querySelectorAll(s).length > k, [sel, n], { timeout: 15000 }); await A.page.waitForTimeout(150);
}
/** son mesaj hata mesajıysa yazısı ("Teknik ayrıntı" kısmı hariç) */
const errText = (page) => page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); const b = m.querySelector('.mBd').cloneNode(true); b.querySelectorAll('details').forEach((d) => d.remove()); return b.textContent.replace(/\s+/g, ' ').trim(); });
const menuDel = async (page, sel, title, label) => { await page.locator(sel, { hasText: title }).first().locator('button[aria-label*="seçenekler"], .sMore').first().click(); await page.click(`.menu button:has-text("${label}")`); };

test('S3: düğmeyle silinen not ve çıktı bildirimle gider; “geri al” tam onu geri getirir', async (t) => {
  const A = await open(t, { model: (b) => (isRich(b) ? richFor(b) : null) }); const { page, say, lastMsg, notes } = A;
  await A.mk('Biyoloji'); await A.addSrc(['Hücre', HUCRE]);
  await say('not al: Önemli sınav notum', { wait: 'msg' }); await say('hatırla: sınavım 12 Ocak', { wait: 'msg' });
  await page.evaluate(async () => { for (const [i, x] of ['Birinci', 'İkinci'].entries()) await new Promise((r) => setTimeout(r, 5 * i)).then(() => window.defterApp.db.put('notes', { id: 'n' + i, nbId: window.defterApp.current().id, title: x, text: x + ' metni', addedAt: 1000 + i, icon: 'yildiz' })); const id = window.defterApp.current().id; window.defterApp.goHome(); await window.defterApp.openNb(id); });
  await chatTab(page); await page.waitForTimeout(200);
  const before = await rec(page, 'notes'); assert.equal(before.length, 3);

  await t.test('not penceresindeki “Sil”: bildirim + “Geri al” düğmesi; yazınca ilgisiz iş değil o not gelir', async () => {
    await side(page); await page.locator('#outList .outItem', { hasText: 'Önemli sınav notum' }).click();
    await page.click('dialog[open] button:has-text("Sil")');
    await page.waitForFunction(() => window.__notes.some((x) => /Önemli sınav notum.*silindi/.test(x)), null, { timeout: 4000 });
    assert.ok(await page.locator('.snack button:has-text("Geri al"), .cmpNote button:has-text("Geri al")').first().isVisible(), 'bildirimde “Geri al” düğmesi var');
    assert.equal((await rec(page, 'notes')).length, 2);
    await chatTab(page); await say('geri al', { wait: 'msg' });
    assert.match((await lastMsg()).text, /Geri aldım.*Önemli sınav notum/);
    assert.deepEqual(await rec(page, 'notes'), before, 'not aynı kayıtla döndü');
    await say('hafızam', { wait: 'msg' }); assert.match((await lastMsg()).text, /12 Ocak/, 'hafıza kaydına dokunulmadı');
  });

  await t.test('art arda iki silme → iki ayrı geri alma: düğme sonuncuyu, “geri al” yazmak öncekini getirir', async () => {
    await side(page);
    await menuDel(page, '#outList .outItem', 'Birinci', 'Sil'); await page.waitForFunction(() => window.__notes.some((x) => /Birinci.*silindi/.test(x)));
    await menuDel(page, '#outList .outItem', 'İkinci', 'Sil'); await page.waitForFunction(() => window.__notes.some((x) => /İkinci.*silindi/.test(x)));
    assert.deepEqual((await rec(page, 'notes')).map((x) => x.title), ['Önemli sınav notum']);
    await page.locator('.snack:has-text("İkinci") button:has-text("Geri al"), .cmpNote:has-text("İkinci") button:has-text("Geri al")').first().click();
    await page.waitForFunction(() => [...document.querySelectorAll('#outList .outItem')].some((x) => /İkinci/.test(x.textContent)));
    await chatTab(page); await say('geri al', { wait: 'msg' });
    assert.match((await lastMsg()).text, /Birinci/);
    assert.deepEqual(await rec(page, 'notes'), before, 'simge ve tarih korunur, çift kayıt yok');
    assert.equal(await page.locator('#outList .outItem').count(), 3);
  });

  await t.test('başka deftere geçince de kayıt kendi defterine döner, açık listeye karışmaz', async () => {
    const eski = (await A.cur()).id; await side(page);
    await menuDel(page, '#outList .outItem', 'Birinci', 'Sil'); await page.waitForFunction(() => ![...document.querySelectorAll('#outList .outItem')].some((x) => /Birinci/.test(x.textContent)));
    await A.mk('Tarih'); await chatTab(page); await page.waitForTimeout(200);
    await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /Geri aldım.*Birinci/);
    assert.deepEqual(await notes(), [], 'Tarih defterine not eklenmedi'); assert.equal(await page.locator('#outList .outItem').count(), 0);
    await A.go(eski); await page.waitForTimeout(200); assert.deepEqual(await rec(page, 'notes'), before); assert.equal(await page.locator('#outList .outItem').count(), 3);
  });

  await t.test('listeden silinen çıktı: sohbetteki kartıyla birlikte geri gelir', async () => {
    await make(A, 'quiz hazırla'); const was = await rec(page, 'outputs'); assert.equal(was.length, 1);
    await side(page); await menuDel(page, '#outList .outItem', 'Hücre Quiz', 'Sil');
    await page.waitForFunction(() => window.__notes.some((x) => /Hücre Quiz.*silindi/.test(x)), null, { timeout: 4000 });
    assert.equal((await rec(page, 'outputs')).length, 0); assert.equal(await page.locator('#msgs .sldGone').count(), 1, 'kart silindiğini söyler');
    await chatTab(page); await say('geri al', { wait: 'msg' });
    assert.deepEqual(await rec(page, 'outputs'), was); assert.equal(await page.locator('#msgs .sldGone').count(), 0); assert.equal(await page.locator('#msgs .sldTrack').count(), 1, 'kart yeniden çizildi');
  });
  assert.deepEqual(A.errs, []);
});

test('K3 / SA5: düğmeyle kaldırılan kaynaklar “geri al” ile tek tek, seçili durumu ve yeriyle döner', async (t) => {
  const A = await open(t); const { page, say, srcs, lastMsg } = A;
  await A.mk('Biyoloji'); await A.addSrc(['Hücre', HUCRE], ['Fotosentez', FOTO], ['Genetik', 'Genler DNA üzerindedir ve kalıtımı belirler. Mendel bezelyelerle çalıştı.']);
  await page.evaluate(async () => { const s = (await window.defterApp.db.all('sources')).find((x) => x.title === 'Fotosentez'); if (s.enabled !== false) document.querySelector(`#srcList li[data-id="${s.id}"] input.chk`).click(); });
  await page.waitForTimeout(200); const before = await srcs(); assert.equal(before[1].on, false);
  const order = () => page.evaluate(() => [...document.querySelectorAll('#srcList li.srcItem .sOpen, #srcList li.srcItem b')].map((x) => x.textContent).filter((x) => /^(Hücre|Fotosentez|Genetik)$/.test(x)).filter((x, i, a) => a.indexOf(x) === i));
  const was = await order();
  await side(page);
  await menuDel(page, '#srcList li.srcItem', 'Hücre', 'Kaldır'); await page.waitForSelector('#srcList .srcUndo');
  await menuDel(page, '#srcList li.srcItem', 'Fotosentez', 'Kaldır'); await page.waitForFunction(() => /Fotosentez/.test([...document.querySelectorAll('#srcList .srcUndo')].map((x) => x.textContent).join()));
  assert.deepEqual((await srcs()).map((x) => x.title), ['Genetik']);
  await page.waitForFunction(() => !document.querySelector('#srcList .srcUndo'), null, { timeout: 12000 }); /* satır süresi dolunca gider; geri alma yine çalışır */
  await chatTab(page);
  await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /Geri aldım.*Fotosentez/); assert.deepEqual((await srcs()).map((x) => x.title), ['Fotosentez', 'Genetik']);
  await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /Geri aldım.*Hücre/);
  assert.deepEqual(await srcs(), before, 'seçili olmayan kaynak yine seçili değil'); assert.deepEqual(await order(), was, 'listedeki yerleri aynı');
  /* arama açıkken satır görünmez: bildirim çıkar; düğmesi aynı işi yapar */
  await side(page); await page.fill('#srcQ', 'genetik'); await menuDel(page, '#srcList li.srcItem', 'Genetik', 'Kaldır');
  await page.locator('.snack:has-text("Genetik") button:has-text("Geri al"), .cmpNote:has-text("Genetik") button:has-text("Geri al")').first().click({ timeout: 4000 });
  await page.waitForFunction(() => document.querySelectorAll('#srcList li.srcItem').length === 1); assert.deepEqual(await srcs(), before);
  await chatTab(page); await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /Geri alınacak bir işim yok/, 'düğmeyle geri alınan iş sırada kalmaz'); assert.deepEqual(await srcs(), before);
  assert.deepEqual(A.errs, []);
});

test('S8: yarım gelen quiz kurtarılır; kota, anahtar ve cevapsızlık tek istekte Türkçe söylenir', async (t) => {
  let mode = 'cut'; const full = JSON.stringify(QUIZ);
  const model = (b) => {
    if (!isRich(b)) return null;
    if (mode === 'cut') return sse(full.slice(0, full.indexOf('Kloroplast yalnız') + 8), 'length');
    if (mode === 'quota') return fail(429, 'You exceeded your current quota, please check your plan and billing details.');
    if (mode === 'key') return fail(400, 'API key not valid. Please pass a valid API key.');
    if (mode === 'format') return b.response_format?.type === 'json_schema' ? fail(400, 'Unsupported response_format type json_schema') : sse(full);
    if (mode === 'think') return b.max_tokens > 1500 ? sse(full) : sse('', 'length');
    return sse('Elbette, quizi birazdan hazırlarım.');
  };
  const A = await open(t, { model }); const { page, send, bodies } = A;
  await A.mk('Biyoloji'); await A.addSrc(['Hücre', HUCRE]); const rich = () => bodies.filter(isRich).length;
  const run = async (m) => { mode = m; const n = rich(), id = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.dataset.mid);
    await send('quiz hazırla'); await page.waitForTimeout(250); await send('tamam');
    await page.waitForFunction((k) => { const x = [...document.querySelectorAll('#msgs > .msg')].at(-1); return x.dataset.mid !== k && (x.querySelector('.sld') || x.matches('.err') || x.querySelector('.err') || /hazırlanamadı|üretilemedi/.test(x.innerText)); }, id, { timeout: 20000 });
    await page.waitForTimeout(150); return rich() - n; };

  await t.test('uzunluk sınırında kesilen cevap: tam sorular kullanılır, istek yinelenmez', async () => {
    assert.equal(await run('cut'), 1); const o = (await outs(page)).at(-1); assert.equal(o?.n, 5); assert.equal(o.title, 'Hücre Quiz');
    assert.equal(await page.locator('#msgs .msg:last-child .sldCard').count(), 5);
  });
  await t.test('kota ve geçersiz anahtar: bir istek, sebebi ve çözümü Türkçe', async () => {
    const n = (await outs(page)).length;
    assert.equal(await run('quota'), 1); let x = await errText(page); assert.match(x, /Quiz hazırlanamadı/); assert.match(x, /sınır|kota/i); assert.doesNotMatch(x, /exceeded|quota|daha büyük/i);
    assert.equal(await run('key'), 1); x = await errText(page); assert.match(x, /anahtar/i); assert.doesNotMatch(x, /API key|daha büyük/i);
    assert.equal((await outs(page)).length, n, 'bozuk çıktı kaydedilmez');
  });
  await t.test('sağlayıcı biçimi desteklemiyorsa sıradaki biçimle sürer', async () => { assert.equal(await run('format'), 2); assert.equal((await outs(page)).at(-1).n, 6); });
  await t.test('düşünürken sınırı dolan model: ikinci istek daha geniş sınırla gider', async () => { assert.equal(await run('think'), 2); assert.equal((await outs(page)).at(-1).n, 6); });
  await t.test('model düz yazı gönderirse teknik hata değil, anlaşılır söz', async () => { await run('prose'); const x = await errText(page); assert.match(x, /Quiz hazırlanamadı/); assert.doesNotMatch(x, /JSON|Unexpected|position/i); });
  await t.test('hiç cevap gelmezse kendiliğinden durur; bekleme süresi yazar', async () => {
    await page.evaluate(() => { window.CLASS_IDLE = { hint: 1, first: 3, stall: 3 }; });
    const hung = []; await page.context().route('https://generativelanguage.googleapis.com/**', (r) => { hung.push(r); });
    await send('quiz hazırla'); await page.waitForTimeout(250); await send('tamam');
    await page.waitForFunction(() => /\d+ sn/.test(document.querySelector('#genText')?.textContent || ''), null, { timeout: 5000 });
    await page.waitForFunction(() => /hazırlanamadı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), null, { timeout: 15000 });
    const x = await errText(page); assert.match(x, /saniyedir hiç yanıt vermedi/); assert.equal(hung.filter((r) => r.request().method() === 'POST').length, 1);
    assert.equal(await page.evaluate(() => window.defterApp.busy?.() ?? false), false);
    await page.context().unroute('https://generativelanguage.googleapis.com/**', undefined).catch(() => {});
  });
  await t.test('telefon kilitliyken geçen süre bekleme sayılmaz: istek boşuna kesilmez', async () => {
    const n = (await outs(page)).length;
    await page.evaluate((all) => { /* 5 sn sonra gelen cevap; 1. saniyede ekran kapanır, 4. saniyede açılır (sınır 3 sn) */
      const f = window.fetch; window.__f = f; let hid = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid });
      const turn = (v) => { hid = v; document.dispatchEvent(new Event('visibilitychange')); };
      window.fetch = (u, o) => { if (!/generativelanguage/.test(String(u?.url || u))) return f(u, o); setTimeout(() => turn(true), 1000); setTimeout(() => turn(false), 4000); return new Promise((r) => setTimeout(() => r(new Response(all, { headers: { 'content-type': 'text/event-stream' } })), 5000)); };
    }, body(full));
    await send('quiz hazırla'); await page.waitForTimeout(250); await send('tamam');
    await page.waitForFunction((k) => document.querySelectorAll('#msgs .sld').length > k, await page.locator('#msgs .sld').count(), { timeout: 15000 });
    assert.equal((await outs(page)).length, n + 1); await page.evaluate(() => { window.fetch = window.__f; delete document.hidden; });
  });
  await t.test('yarıda susan akış: gelen tam sorularla quiz hazırlanır', async () => {
    const n = (await outs(page)).length;
    await page.evaluate((part) => { const f = window.fetch; window.__f = f; window.fetch = (u, o) => (/generativelanguage/.test(String(u?.url || u)) ? Promise.resolve(new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(part)); } }), { headers: { 'content-type': 'text/event-stream' } })) : f(u, o)); }, chunk({ choices: [{ index: 0, delta: { content: full.slice(0, full.indexOf('Üretilen proteinleri')) } }] }));
    await send('quiz hazırla'); await page.waitForTimeout(250); await send('tamam');
    await page.waitForFunction((k) => document.querySelectorAll('#msgs .sld').length > k, await page.locator('#msgs .sld').count(), { timeout: 15000 });
    const o = await outs(page); assert.equal(o.length, n + 1); assert.equal(o.at(-1).n, 4); await page.evaluate(() => { window.fetch = window.__f; });
  });
  assert.deepEqual(A.errs, []);
});

test('S9: çalışma kartının içeriği modele, kopyaya ve nota gider; kart açılır, cevaplar kalır', async (t) => {
  const A = await open(t, { model: (b) => (isRich(b) ? richFor(b) : reply('Çünkü kloroplast bitkilere özgüdür.')) }); const { page, say, bodies, asked, lastMsg } = A;
  await page.evaluate(() => { window.__clip = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (x) => { window.__clip = x; } } }); window.__said = []; speechSynthesis.speak = (u) => { window.__said.push(u.text); }; });
  await A.mk('Biyoloji'); await A.addSrc(['Hücre', HUCRE]); await make(A, 'quiz hazırla');
  const card = page.locator('#msgs .msg', { has: page.locator('.sld') }).last(), last = QUIZ.questions[5];

  await t.test('devam sorusu: modele giden geçmişte son soru, şıkları ve doğru cevabı var', async () => {
    const n = bodies.length; await A.send('6. sorunun cevabı neden o?'); await asked(n + 1);
    const hist = bodies.at(-1).messages.filter((m) => m.role === 'assistant').map((m) => m.content).join('\n');
    assert.ok(hist.includes(last.q), 'son soru geçmişte'); assert.match(hist, /D\) Kloroplast/); assert.match(hist, /cevap:? *D\) Kloroplast/i);
  });
  await t.test('kart ekranda bir kez çizilir; Kopyala ve “Nota kaydet” bütün içeriği verir', async () => {
    assert.equal((await card.innerText()).split(QUIZ.questions[0].q).length - 1, 1, 'düz yazı ekranda yinelenmez');
    await card.hover(); await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs .msg')].filter((x) => x.querySelector('.sld')).at(-1); (m.querySelector('.mMore, [aria-label*="seçenek"], [aria-label*="Diğer"], [title="Diğer"]') || m.querySelector('.mAct button:last-child')).click(); });
    await page.click('.menu button:has-text("Kopyala")'); const clip = await page.evaluate(() => window.__clip);
    for (const q of QUIZ.questions) { assert.ok(clip.includes(q.q), q.q); assert.ok(clip.includes(q.explanation), q.explanation); }
    await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs .msg')].filter((x) => x.querySelector('.sld')).at(-1); (m.querySelector('.mMore, [aria-label*="seçenek"], [aria-label*="Diğer"], [title="Diğer"]') || m.querySelector('.mAct button:last-child')).click(); });
    await page.click('.menu button:has-text("Nota kaydet")'); await page.waitForTimeout(200);
    const n = (await rec(page, 'notes')).at(-1); assert.ok(n?.text.includes(last.q) && n.text.includes('Kloroplast')); assert.equal(n.title, 'Hücre Quiz');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.querySelector('#expChat').click())]); let f = ''; for await (const x of await dl.createReadStream()) f += x; assert.ok(f.includes(last.q) && f.includes(last.explanation), 'sohbet dosyasında sorular var');
  });
  await t.test('verilen cevap yeni mesajda ve sayfa yenilenince kalır', async () => {
    const st = () => page.evaluate(() => [...document.querySelectorAll('#msgs .sld')].at(-1).querySelectorAll('.sldO').values().toArray?.() ? [...[...document.querySelectorAll('#msgs .sld')].at(-1).querySelectorAll('.sldO')].slice(0, 2).map((r) => [...r.children].map((b) => (b.classList.contains('ok') ? 'ok' : b.classList.contains('bad') ? 'bad' : b.disabled ? '-' : '?')).join(' ')) : null);
    await page.evaluate(() => [...document.querySelectorAll('#msgs .sld')].at(-1).querySelector('.sldO button').click());
    assert.deepEqual(await st(), ['bad ok - -', '? ? ? ?']);
    await say('saat kaç', { wait: 'msg' }); assert.deepEqual(await st(), ['bad ok - -', '? ? ? ?'], 'yeni mesajdan sonra');
    const id = (await A.cur()).id; await page.waitForTimeout(300); await page.reload(); await page.waitForFunction(() => window.defterApp?.openNb && window.defterJarvis?.runPlan);
    await A.go(id); await page.waitForSelector('#msgs .sld'); assert.deepEqual(await st(), ['bad ok - -', '? ? ? ?'], 'yenilemeden sonra');
    await page.evaluate(() => { window.__said = []; speechSynthesis.speak = (u) => { window.__said.push(u.text); }; });
  });
  const shown = () => page.evaluate(() => (document.querySelector('#vwDlg').open ? document.querySelector('#vwTitle').textContent : ''));
  await t.test('karttaki “Aç” düğmesi', async () => { await page.locator('#msgs .sld').last().locator('button:has-text("Aç")').click(); assert.equal(await shown(), 'Hücre Quiz'); await A.closeDlgs(); });
  await t.test('“quizi göster / aç” son quizi açar, yenisini üretmez, modele gitmez', async () => {
    const n = bodies.length, k = (await outs(page)).length;
    for (const s of ['quizi göster', 'quizi aç', 'Son quizi açar mısın?', 'quizi goster']) { await A.send(s); await page.waitForFunction(() => document.querySelector('#vwDlg').open, null, { timeout: 4000 }).catch(() => assert.fail(s + ' açmadı')); assert.equal(await shown(), 'Hücre Quiz'); assert.equal(await page.inputValue('#q'), ''); await A.closeDlgs(); }
    assert.equal(bodies.length, n); assert.equal((await outs(page)).length, k);
  });
  await t.test('sesli özet: karttaki “Dinle” ve “sesli özeti dinle” okumayı başlatır', async () => {
    await make(A, 'sesli özet hazırla'); const n = bodies.length;
    await page.locator('#msgs .sld').last().locator('button:has-text("Dinle")').click(); assert.equal(await shown(), 'Hücre sohbeti'); await page.waitForFunction(() => window.__said[0]?.includes('1. söz')); await A.closeDlgs();
    await page.evaluate(() => { window.__said = []; }); await A.send('sesli özeti dinle'); await page.waitForFunction(() => window.__said[0]?.includes('1. söz'), null, { timeout: 4000 }); await A.closeDlgs(); assert.equal(bodies.length, n);
  });
  await t.test('uzun çıktı da bütün gider: 10. kart modele giden geçmişte', async () => {
    await make(A, 'bilgi kartları hazırla'); const n = bodies.length; await A.send('10. kartı açıkla'); await asked(n + 1);
    const hist = bodies.at(-1).messages.filter((m) => m.role === 'assistant').map((m) => m.content).join('\n'); assert.ok(hist.includes(CARDS.cards[9].back), 'son kartın arkası geçmişte');
  });
  await t.test('o türde çıktı yoksa bugünkü gibi hazırlamayı sorar', async () => { const k = (await outs(page)).length; await A.send('zihin haritasını aç'); await page.waitForTimeout(300); assert.equal(await shown(), ''); assert.match((await lastMsg()).text, /Zihin haritası/); assert.equal((await outs(page)).length, k); });
  assert.deepEqual(A.errs, []);
});

test('“Not oluştur” penceresi: Esc ile kapanınca yazılan kaybolmaz; “Vazgeç” ve kayıt temizler', async (t) => {
  const A = await open(t); const { page } = A; await A.mk('Biyoloji');
  const openNote = async () => { await page.evaluate(() => document.querySelector('#addNote').click()); await page.waitForSelector('#textDlg[open]'); };
  await openNote(); await page.fill('#textTitle', 'Sınav'); await page.fill('#textBody', 'Uzun uzun yazdığım not'); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#textDlg').open);
  await page.evaluate(() => document.querySelector('#addText').click()); await page.waitForSelector('#textDlg[open]'); assert.equal(await page.inputValue('#textBody'), '', 'yarım not kaynak penceresine geçmez'); await page.keyboard.press('Escape');
  await openNote(); assert.deepEqual([await page.inputValue('#textTitle'), await page.inputValue('#textBody')], ['Sınav', 'Uzun uzun yazdığım not']);
  await page.click('#textSave'); await page.waitForFunction(() => !document.querySelector('#textDlg').open); assert.deepEqual(await A.notes(), ['Sınav']);
  await openNote(); assert.equal(await page.inputValue('#textBody'), '', 'kaydedilen not yeniden gelmez'); await page.fill('#textBody', 'vazgeçilecek'); await page.click('#textDlg button:has-text("Vazgeç")');
  await openNote(); assert.equal(await page.inputValue('#textBody'), ''); await page.fill('#textBody', 'biyoloji notu'); await page.keyboard.press('Escape');
  await A.mk('Tarih'); await openNote(); assert.equal(await page.inputValue('#textBody'), '', 'başka deftere taşınmaz');
  assert.deepEqual(A.errs, []);
});
