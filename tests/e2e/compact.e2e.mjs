/* Sohbeti sıkıştır: uzayan sohbet kısa bir özete iner; özet sohbete tek mesaj olarak düşer, eski mesajlar tek satıra katlanır (silinmez),
   model bundan sonra özeti + yeni mesajları görür; "sıkıştırmayı geri al" özeti kaldırır. Ayrıca: uygulama komutları modelin penceresini
   doldurmaz, model yokken / özet yazamazken özet mesajların ilk cümlelerinden çıkar ve bu söylenir, tarayıcıdaki gerçek yerel
   çalıştırıcıda (wllama) uzun sohbet "bağlama sığmadı" hatası vermez.
   Ağa çıkılmaz: Gemini taklit edilir; yerel model bellekte üretilen küçücük test modelidir (tinygguf.mjs), cevabı anlamsızdır.
   Çalıştırma:  node --test tests/e2e/compact.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/compact.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { tinyGguf } from './tinygguf.mjs';

const KEY = 'AIzaTEST_not_a_real_key_000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const json = (o) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
const say = (text) => json({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } });
const sse = (text) => ({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ choices: [{ index: 0, delta: { role: 'assistant', content: text } }] })}\n\ndata: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } })}\n\ndata: [DONE]\n\n` });
const SUM = '- Kullanıcı fotosentezin aşamalarını sordu; Class ışığa bağlı tepkimeleri anlattı.\n- Klorofilin ışığı soğurduğu konuşuldu.\n- Kullanıcı sınav için kısa notlar istiyor.';
const phone = process.env.E2E_DEVICE === 'phone';

/* ortak: sayfayı aç, defter oluştur, sohbet sekmesine geç */
async function openApp(t, { cfg, route } = {}) {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((c) => { localStorage.setItem('defter-theme', 'dark'); if (c && !localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify(c)); }, cfg || null);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  if (route) await route(ctx);
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.compact);
  await page.evaluate(() => window.defterApp.createNb('Sıkıştırma denemesi')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  const toChat = async () => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); };
  await toChat();
  const count = () => page.evaluate(() => document.querySelectorAll('#msgs > .msg').length);
  const idle = () => page.waitForFunction(() => document.querySelector('#stop')?.hidden !== false && document.querySelector('#genBar')?.hidden !== false, null, { timeout: 60000 });
  /* yazıp gönderir; varsayılan bekleme: iki yeni mesaj (soru + cevap) ve işin bitmesi */
  const send = async (q, done) => {
    const n = await count(); await page.fill('#q', q); await page.press('#q', 'Enter');
    await page.waitForFunction(done || ((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2), n, { timeout: 60000 }); await idle(); await page.waitForTimeout(150);
  };
  const last = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
  const fold = () => page.evaluate(() => { const r = document.querySelector('#msgs .foldRow'); return r ? { text: r.innerText.replace(/\s+/g, ' ').trim(), open: r.getAttribute('aria-expanded') } : null; });
  const summary = () => page.evaluate(() => window.defterApp.compact.summary());
  /* bir mesajın ⋮ menüsündeki öğe adları (menüyü açıp kapatır) */
  const menuOf = async (sel) => {
    await page.locator(sel).locator('.mMore').click(); await page.waitForSelector('.menu [role="menuitem"]');
    const r = await page.$$eval('.menu [role="menuitem"]', (a) => a.map((b) => b.querySelector('.ml').firstChild.textContent.trim()));
    await page.evaluate(() => window.defterApp.closeMenu()); return r;
  };
  /* sohbete doğrudan mesaj ekler (model isteği olmadan): uzun sohbet kurmak için */
  const inject = (n, tag) => page.evaluate(([k, g]) => { for (let i = 1; i <= k; i++) { window.defterApp.say(`${g} soru ${i}: bunu açıklar mısın?`, '', { role: 'user' }); window.defterApp.say(`${g} cevap ${i}: kısa bir açıklama.`, ''); } }, [n, tag]);
  const shown = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].filter((x) => !x.hidden).map((x) => x.innerText));
  return { page, errs, send, count, last, fold, summary, toChat, idle, menuOf, inject, shown };
}
const geminiCfg = { engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: KEY, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: KEY } };
const isSum = (b) => (b.messages || []).some((m) => m.role === 'user' && /(?:^|\n)KONUŞMA:\n/.test(String(m.content))); /* önceki özet varsa istek "ÖNCEKİ ÖZET:" ile başlar */

test('Sohbeti sıkıştır: özet, katlama, modele giden bağlam, geri al, kalıcılık', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const bodies = []; let sumMode = 'ok', answers = 0;
  const A = await openApp(t, { cfg: geminiCfg, route: (ctx) => ctx.route('https://generativelanguage.googleapis.com/**', (r) => {
    const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (q.method() === 'GET') return r.fulfill(json({ data: [{ id: 'gemini-3.5-flash-lite' }] }));
    const b = JSON.parse(q.postData() || '{}'); bodies.push(b);
    const text = isSum(b) ? (sumMode === 'ok' ? SUM : 'Tamam.') : `Cevap ${++answers}: ışık enerjisi kimyasal enerjiye çevrilir.`;
    return r.fulfill(b.stream ? sse(text) : say(text));
  }) });
  const { page, send } = A;
  const flat = (b) => JSON.stringify(b.messages);

  await t.test('uygulama komutları modelin 6 mesajlık penceresini doldurmaz', async () => {
    for (let i = 1; i <= 4; i++) await send(`Soru ${i}: fotosentezin ${i}. aşamasını anlat`);
    await send('saat kaç'); await send('12 çarpı 7 kaç'); /* modelsiz anlık komutlar: her biri sohbete soru + cevap düşürür */
    assert.equal(await A.count(), 12);
    await send('Soru 5: fotosentez nerede olur?');
    const b = bodies.at(-1); assert.ok(!isSum(b));
    assert.match(flat(b), /Soru 2: fotosentezin/, 'araya iki komut girse de önceki üç soru-cevap modele gider');
    assert.match(flat(b), /Soru 4: fotosentezin/);
    assert.doesNotMatch(flat(b), /Soru 1: fotosentezin/, 'pencere son altı içerik mesajıyla sınırlı');
    assert.doesNotMatch(flat(b), /ÖNCEKİ KONUŞMANIN ÖZETİ/, 'sıkıştırılmamış sohbette özet notu yok');
    assert.match(String(b.messages[0].content), /ÇALIŞMA KURALLARI[\s\S]*Bilmediğini uydurma/, 'asistanın çalışma kuralları sistem notunda');
  });

  await t.test('sohbet uzayınca ipucu çıkar; ipucundaki düğme sohbeti sıkıştırır', async () => {
    await send('Soru 6: klorofil nedir?');
    const note = page.locator('.cmpNote'); await note.waitFor({ state: 'visible', timeout: 5000 });
    assert.match(await note.innerText(), /Sohbet uzadı: model yalnız son mesajları görüyor\./);
    const before = bodies.length;
    await note.locator('.cnA').click();
    await page.waitForSelector('#msgs > .msg.sumMsg'); await A.idle();
    assert.equal(bodies.length - before, 1, 'özet için tek model isteği');
    const sb = bodies[before]; assert.ok(isSum(sb));
    const tr = String(sb.messages.at(-1).content);
    assert.match(tr, /Kullanıcı: Soru 1: fotosentezin 1\. aşamasını anlat\nClass: Cevap 1:/);
    assert.match(tr, /Kullanıcı: Soru 6: klorofil nedir\?/);
    assert.doesNotMatch(tr, /saat kaç|çarpı|84/, 'uygulama komutları özete girmez');
    const txt = await A.last();
    assert.match(txt, /Sohbet sıkıştırıldı · 12 mesaj \([\d.]+ karakter\) → \d+ karakterlik özet/);
    assert.match(txt, /Klorofilin ışığı soğurduğu konuşuldu\./);
    assert.match(txt, /Eski mesajlar silinmedi/);
    /* katlama sınırı özetin kendisi değil, ondan önceki son soru-cevabın başıdır: az önce okunan cevap bir anda kaybolmaz */
    assert.deepEqual(await A.fold(), { text: '14 eski mesaj Göster', open: 'false' });
    assert.equal(await A.count(), 4, 'ekranda son soru-cevap, komut balonu ve özet; öncekiler katlı');
    assert.match((await A.shown())[0], /Soru 6: klorofil nedir\?/);
    assert.match(await A.summary(), /Kullanıcı sınav için kısa notlar istiyor\./);
    /* özet mesajında "Yeniden üret" yok (özeti silip komutu modele soru diye gönderirdi); sıradan cevapta var */
    const sumMenu = await A.menuOf('#msgs > .msg.sumMsg');
    assert.ok(sumMenu.includes('Mesajı sil'), sumMenu.join(' | ')); assert.ok(!sumMenu.includes('Yeniden üret'), sumMenu.join(' | '));
    assert.ok((await A.menuOf('#msgs > .msg:nth-child(3)')).includes('Yeniden üret'), 'sıradan cevabın menüsünde duruyor');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/compact-ozet-${phone ? 'phone' : 'pc'}.png` });
  });

  await t.test('sonraki soruda model özeti ve yalnız yeni mesajları görür', async () => {
    await send('Peki klorofil ne işe yarar?');
    const b = bodies.at(-1); const sys = String(b.messages[0].content);
    assert.match(sys, /ÖNCEKİ KONUŞMANIN ÖZETİ[\s\S]*Klorofilin ışığı soğurduğu konuşuldu\./);
    assert.doesNotMatch(flat(b), /Soru 1: fotosentezin|Soru 4: fotosentezin/, 'özetlenen eski mesajlar artık gönderilmez');
    assert.match(flat(b), /Soru 6: klorofil nedir\?/, 'özetten önceki son soru-cevap kelimesi kelimesine taşınır');
    assert.doesNotMatch(JSON.stringify(b.messages.slice(1)), /Sohbet sıkıştırıldı/, 'özet mesajı geçmişte ayrıca yinelenmez');
    assert.equal(b.messages.at(-1).role, 'user'); assert.match(String(b.messages.at(-1).content), /Peki klorofil ne işe yarar\?/);
  });

  await t.test('katlanan mesajlar açılır / kapanır (dokunarak ve yazarak); durum sorulur', async () => {
    await page.click('#msgs .foldRow');
    assert.deepEqual(await A.fold(), { text: '14 eski mesaj Gizle', open: 'true' });
    assert.equal(await A.count(), 20, '14 eski + son soru-cevap + komut balonu + özet + yeni soru-cevap');
    /* açıkken satır, katlamanın başladığı mesajın hemen önünde durur; odak satırda kalır (önceden liste en başa atlıyor, odak kayboluyordu) */
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('foldRow')), true, 'odak satırda');
    assert.match(await page.evaluate(() => document.querySelector('#msgs .foldRow').nextElementSibling?.innerText || ''), /Soru 6: klorofil nedir\?/);
    assert.ok(await page.evaluate(() => { const r = document.querySelector('#msgs .foldRow').getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }), 'satır ekranda');
    await page.click('#msgs .foldRow'); assert.equal(await A.count(), 6);
    await send('eski mesajları göster', () => document.querySelector('#msgs .foldRow')?.getAttribute('aria-expanded') === 'true');
    assert.equal(await A.count(), 20);
    await send('eski mesajları gizle', () => document.querySelector('#msgs .foldRow')?.getAttribute('aria-expanded') === 'false');
    const pool = await page.evaluate(() => window.defterApp.thread.context().length);
    await send('sohbet özeti');
    const st = await A.last();
    /* önce istenen şey (özetin kendisi), sonra durum satırları */
    assert.match(st, /Sohbet özeti · 12 mesajdan \(özeti model yazdı\)/);
    assert.match(st, /Klorofilin ışığı soğurduğu konuşuldu\./);
    assert.match(st, new RegExp(`Model bir sonraki soruda bu özeti ve son ${pool} mesajı görecek\\. Özetten sonra 2 yeni mesaj var\\.`));
    assert.match(st, /Otomatik sıkıştırma kapalı/);
    assert.ok(st.indexOf('Klorofilin') < st.indexOf('Otomatik sıkıştırma'), 'özet, durum satırlarından önce');
    assert.ok(!(await A.menuOf('#msgs > .msg:last-child')).includes('Yeniden üret'), 'durum cevabında da "Yeniden üret" yok');
  });

  await t.test('katlıyken mesajlarda arama eski mesajları da bulur; arama temizlenince yeniden katlanır', async () => {
    const search = (v) => page.evaluate((x) => { const q = document.querySelector('#chSearch'); q.value = x; q.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    assert.equal((await A.fold()).open, 'false');
    const n = await A.count();
    await search('fotosentezin 1. aşamasını');
    assert.equal(await A.fold(), null, 'arama sırasında katlama satırı yok');
    const hit = await A.shown();
    assert.equal(hit.length, 1); assert.match(hit[0], /Soru 1: fotosentezin 1\. aşamasını anlat/);
    await search('fotosentezin 1. aşamasını a'); /* yazmaya devam: yeniden çizim yok, süzgeç sürer */
    assert.equal((await A.shown()).length, 1);
    await search('');
    assert.deepEqual(await A.fold(), { text: '14 eski mesaj Göster', open: 'false' });
    assert.equal(await A.count(), n);
  });

  await t.test('sayfa yenilenince özet ve katlama kalır', async () => {
    await page.reload(); await page.waitForFunction(() => window.defterApp?.compact && document.querySelector('#msgs .foldRow'), null, { timeout: 20000 });
    await A.toChat();
    assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./);
    assert.equal((await A.fold()).open, 'false');
  });

  await t.test('sıkıştırmayı geri al: özet gider, eski mesajlar açılır, model yine son mesajları görür', async () => {
    await send('sıkıştırmayı geri al');
    assert.match(await A.last(), /Sıkıştırma geri alındı: özet kaldırıldı, eski mesajlar yeniden açık\./);
    assert.equal(await A.fold(), null); assert.equal(await A.summary(), '');
    assert.equal(await page.locator('#msgs > .msg.sumMsg').count(), 0);
    await send('Soru 7: ışık olmazsa ne olur?');
    assert.doesNotMatch(flat(bodies.at(-1)), /ÖNCEKİ KONUŞMANIN ÖZETİ/);
  });

  await t.test('kısa sohbette gerek yok der; model özet yazamazsa ilk cümlelerden çıkarır ve bunu söyler', async () => {
    await page.evaluate(() => window.defterApp.newChat()); await page.waitForFunction(() => !document.querySelector('#msgs > .msg'));
    await send('Soru A: mitoz nedir?');
    const before = bodies.length;
    await send('sohbeti sıkıştır');
    assert.match(await A.last(), /Sohbet henüz kısa \(2 mesaj\): model hepsini zaten görüyor, sıkıştırmaya gerek yok\./);
    assert.equal(bodies.length, before, 'kısa sohbette model isteği harcanmaz');
    await send('Soru B: mayoz nedir?'); await send('Soru C: aralarındaki fark ne?');
    sumMode = 'bad';
    await send('sohbeti sikistir', () => !!document.querySelector('#msgs > .msg.sumMsg'));
    const txt = await A.last();
    assert.match(txt, /Sohbet sıkıştırıldı · 6 mesaj/);
    assert.match(txt, /Model özet yazamadı; özet, mesajların ilk cümlelerinden çıkarıldı\./);
    assert.match(await A.summary(), /Soru A: mitoz nedir\?/);
    assert.deepEqual(await A.fold(), { text: '6 eski mesaj Göster', open: 'false' });
  });

  await t.test('zincirin kalanı da komut sayılır; "son cevabı notlara kaydet" modele gitmez, "bunu not al" bu motorda modele gider', async () => {
    sumMode = 'ok';
    let before = bodies.length;
    await send('açık temaya geç ve sohbeti sıkıştır', () => /yeniden sıkıştırmaya gerek yok/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.equal(bodies.length, before, 'zincirin kalanı ("sohbeti sıkıştır") modele soru olarak gitmedi');
    /* yeni not kimlikle bulunur: veritabanı notları ekleme sırasıyla değil (rastgele) kimlik sırasıyla döndürür */
    const notes = () => page.evaluate(async () => (await window.defterApp.db.all('notes')).map((n) => ({ id: n.id, text: n.text })));
    const added = async (b) => (await notes()).filter((x) => !b.some((y) => y.id === x.id)).map((x) => x.text);
    let b0 = await notes();
    await send('son cevabı notlara kaydet');
    assert.equal(bodies.length, before, 'not kaydı için model isteği yok');
    assert.match(await A.last(), /Son cevap notlara kaydedildi\./);
    let ns = await added(b0); assert.equal(ns.length, 1);
    assert.match(ns[0], /^Cevap \d+: ışık enerjisi kimyasal enerjiye çevrilir\.$/, 'nota son içerik cevabı gitti (özet ya da komut cevabı değil)');
    assert.ok(!(await A.menuOf('#msgs > .msg:last-child')).includes('Yeniden üret'), 'komut cevabında "Yeniden üret" yok (komutu modele soru diye gönderirdi)');
    /* iyelik ekli, uyandırma sözcüklü, "da"lı yazımlar ve zincirin sonu: yazısı "son cevabı" olan bir not açılmaz, son cevap kaydedilir */
    const saved = (k) => { const a = [...document.querySelectorAll('#msgs > .msg')]; return a.length >= k + 2 && /Son cevap notlara kaydedildi\./.test(a.at(-1)?.innerText || ''); };
    for (const q of ['son cevabını not al', 'Jarvis, son cevabı da not al', 'koyu temaya geç ve son cevabı not al']) {
      b0 = await notes(); before = bodies.length;
      await send(q, saved);
      ns = await added(b0);
      assert.equal(bodies.length, before, `${q}: model isteği yok`); assert.equal(ns.length, 1, `${q}: tek not`);
      assert.match(ns[0], /^Cevap \d+: ışık enerjisi kimyasal enerjiye çevrilir\.$/, `${q}: nota son cevap gitti`);
    }
    before = bodies.length;
    await send('bunu not al');
    assert.ok(bodies.length > before, 'araç kullanabilen modelde "bunu"nun ne olduğuna model karar verir');
  });

  await t.test('kaynak varken kısa sohbette "bu sohbeti özetle" araya girmez (kaynak özeti yoluna gider); sohbet uzayınca sıkıştırır', async () => {
    await page.evaluate(() => window.defterApp.newChat()); await page.waitForFunction(() => !document.querySelector('#msgs > .msg'));
    await page.evaluate(() => window.defterApp.addSource('Yazışma dökümü', 'Ali: Yarın toplantı saat kaçta? Ayşe: Saat onda, üçüncü katta. Ali: Sunumu ben hazırlarım. Ayşe: Tamam, ben de bütçe tablosunu getiririm.'));
    await A.toChat();
    /* "Kaynak eklendi" satırı sohbete yarım saniye sonra düşer (art arda eklenenler tek mesajda toplansın diye): beklenmezse özetin arkasına düşüp sırayı karıştırır */
    await page.waitForFunction(() => /Kaynak eklendi/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 10000 });
    /* eski yol: kaynak özeti ajanı (çağırmadan önce sorar) */
    await send('bu sohbeti özetle', () => /Kaynak özeti ajanını çağırayım mı\?/.test(document.querySelector('#msgs').innerText));
    assert.doesNotMatch(await page.evaluate(() => document.querySelector('#msgs').innerText), /Sohbet henüz kısa/, 'boş sohbette "henüz kısa" denmez: istenen, kaynaktaki yazışmanın özeti olabilir');
    assert.equal(await A.summary(), '', 'sohbet sıkıştırılmadı');
    const before = bodies.length;
    await page.fill('#q', 'hayır'); await page.press('#q', 'Enter'); /* ajan çağrılmaz; cümle sohbete (modele) gider */
    await page.waitForFunction(() => /Cevap \d+:/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), null, { timeout: 30000 }); await A.idle();
    assert.ok(bodies.length > before, 'istek modele gitti');
    await A.inject(3, 'Uzun');
    await send('bu sohbeti özetle', () => /Sohbet sıkıştırıldı ·/.test(document.querySelector('#msgs > .msg.sumMsg:last-child')?.innerText || '')); /* özet yazılıp yerine oturana dek bekle */
    assert.match(await A.last(), /Sohbet sıkıştırıldı · \d+ mesaj/, 'sohbet uzunken aynı cümle sohbetin özetini çıkarır');
    assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./);
  });

  await t.test('konu görünümünde: durum cümlesi özetin gönderilmediğini söyler; "eski mesajları göster" satır çizilmese de çalışır', async () => {
    assert.equal((await A.fold())?.open, 'false');
    const mid = await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].filter((x) => !x.classList.contains('me') && !x.classList.contains('sumMsg')).at(-1); window.defterApp.thread.open(m.dataset.mid); return m.dataset.mid; });
    assert.equal(await page.evaluate(() => window.defterApp.thread.current()), mid);
    assert.equal(await A.fold(), null, 'konu görünümünde katlama satırı çizilmez');
    await send('sohbet özeti');
    assert.match(await A.last(), /Model bir sonraki soruda son \d+ mesajı görecek \(konu görünümünde özet gönderilmez\)\./);
    await send('eski mesajları göster', () => document.querySelector('#msgs .foldRow')?.getAttribute('aria-expanded') === 'true');
    assert.equal(await page.evaluate(() => window.defterApp.thread.current()), null, 'ana akışa dönüldü, eski mesajlar açık');
    await send('eski mesajları gizle', () => document.querySelector('#msgs .foldRow')?.getAttribute('aria-expanded') === 'false');
  });

  await t.test('sesli sohbette "sıkıştırmayı geri al": cevap söylenir (önceden sessiz kalıyordu)', async () => {
    assert.notEqual(await A.summary(), '');
    const said = await page.evaluate(() => window.defterApp.submitText('sıkıştırmayı geri al', { voice: true }));
    assert.match(String(said), /Sıkıştırma geri alındı/);
    assert.equal(await A.summary(), '');
  });

  assert.deepEqual(A.errs, []);
});

test('Sohbeti sıkıştır: model yokken (Demo) özet ilk cümlelerden çıkar, ağ isteği yok', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  let calls = 0;
  const A = await openApp(t, { route: (ctx) => ctx.route(/generativelanguage|openai\.com|huggingface/, (r) => { calls++; return r.abort(); }) });
  const { page, send } = A;
  await page.evaluate(() => document.querySelector('#demoBtn').click());
  for (let i = 1; i <= 3; i++) await send(`Deneme sorusu ${i}: bu bir denemedir.`);
  await send('sohbeti sıkıştır', () => !!document.querySelector('#msgs > .msg.sumMsg'));
  const txt = await A.last();
  assert.match(txt, /Sohbet sıkıştırıldı · 6 mesaj/);
  assert.match(txt, /Model yüklü olmadığı için özet, mesajların ilk cümlelerinden çıkarıldı\./);
  assert.match(await A.summary(), /Deneme sorusu 1/);
  assert.equal(calls, 0);
  assert.deepEqual(A.errs, []);
});

test('Yerel model (wllama): uzun sohbet bağlama sığdırılır, "sığmadı" hatası çıkmaz', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const TINY = tinyGguf();
  const A = await openApp(t);
  const { page, send } = A;
  const logs = []; page.on('console', (m) => { if (/exceed|context size/i.test(m.text())) logs.push(m.text().slice(0, 200)); });
  /* modeli diskten yükle: Model penceresi → dosya seç, bağlam 2048 */
  await page.evaluate(() => { document.querySelector('#modelDlg').showModal(); for (const d of document.querySelectorAll('#modelDlg details')) d.open = true; });
  await page.setInputFiles('#ggufFile', { name: 'tiny.gguf', mimeType: 'application/octet-stream', buffer: TINY });
  await page.selectOption('#nctx', '2048');
  await page.evaluate(() => { const g = document.querySelector('#useGpu'); if (g?.checked) g.click(); document.querySelector('#loadBtn').click(); });
  await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 120000 });
  await A.toChat();
  const long = (k) => `Soru ${k}: ` + 'Bu konuda ayrıntılı bilgi verir misin, özellikle kaynakların ve modelin nasıl kullanılacağı ile ilgili bölümü merak ediyorum. '.repeat(11);
  let cut = 0;
  for (let k = 1; k <= 4; k++) {
    await send(long(k));
    const err = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg.err')].map((x) => x.innerText).filter((x) => !/Model boş cevap döndürdü/.test(x)).at(-1) || ''); /* rastgele ağırlıklı model hiç sözcük yazmayabilir */
    assert.equal(err, '', `${k}. uzun mesajda hata çıkmamalı`);
    const f = await page.evaluate(() => window.defterApp.compact.lastFit());
    assert.ok(f && f.limit > 0 && f.tokens <= f.limit, `istek bağlama sığdırıldı (${f?.tokens} ≤ ${f?.limit})`);
    cut += f.dropped + f.clipped;
  }
  assert.ok(cut > 0, 'bu kadar uzun sohbette en az bir kez eski mesaj atıldı ya da uzun parça kırpıldı');
  assert.deepEqual(logs, [], 'çalıştırıcı "bağlam aşıldı" demedi');
  assert.equal(await A.count(), 8);
  assert.deepEqual(A.errs, []);
});

test('Uzun sohbet: 60 mesajı aşınca özet de eski mesajlar da yerinde (yenileme, arşiv); eski sürümden kalan eksik sohbette geri alma sorar', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const A = await openApp(t, { cfg: geminiCfg, route: (ctx) => ctx.route('https://generativelanguage.googleapis.com/**', (r) => {
    const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (q.method() === 'GET') return r.fulfill(json({ data: [{ id: 'gemini-3.5-flash-lite' }] }));
    const b = JSON.parse(q.postData() || '{}'); const text = isSum(b) ? SUM : 'Kısa cevap.';
    return r.fulfill(b.stream ? sse(text) : say(text));
  }) });
  const { page, send } = A;
  const reload = async () => { await page.waitForTimeout(700); /* son kayıt diske yazılsın */ await page.reload(); await page.waitForFunction(() => window.defterApp?.compact && document.querySelector('#msgs .foldRow, #msgs > .msg'), null, { timeout: 20000 }); await A.toChat(); };
  const stored = () => page.evaluate(async () => ((await window.defterApp.db.get('chat:' + window.defterApp.current().id)) || []).length);
  await A.inject(3, 'Eski');
  await send('sohbeti özetle', () => !!document.querySelector('#msgs > .msg.sumMsg')); /* "sohbeti özetle" de sıkıştırır (eskiden kaynak özeti ajanına gidiyordu) */
  assert.match(await A.last(), /Sohbet sıkıştırıldı · 6 mesaj/);
  await A.inject(32, 'Yeni'); /* 64 mesaj daha: eski sürümlerde özet ve özetlediği 6 mesaj "son 60"ın dışında kalıp siliniyordu */
  await reload();
  assert.equal(await stored(), 72, 'sohbetin tamamı saklandı (6 eski + komut + özet + 64 yeni)');
  assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./, 'yenilemeden sonra özet duruyor');
  assert.deepEqual(await A.fold(), { text: '4 eski mesaj Göster', open: 'false' });
  await page.click('#msgs .foldRow');
  assert.equal(await page.evaluate(() => /Eski soru 1/.test(document.querySelector('#msgs').textContent)), true, 'özetlenen eski mesajlar hâlâ bu cihazda');

  await t.test('arşiv: "Yeni sohbet"ten sonra konu yeniden açılınca özet ve bütün mesajlar duruyor', async () => {
    await page.evaluate(() => window.defterApp.newChat()); await page.waitForFunction(() => !document.querySelector('#msgs > .msg'));
    assert.equal(await A.summary(), '');
    const h = await page.evaluate(async () => (await window.defterApp.db.get('chats:' + window.defterApp.current().id)).map((x) => [x.n, x.msgs.length]));
    assert.deepEqual(h, [[72, 72]], 'Konular’daki sayı gerçekten saklanan mesaj sayısı (önceden 72 yazıp 60 saklıyordu)');
    await send('konular', () => !!document.querySelector('#msgs .slideMsg button'));
    await page.locator('#msgs .slideMsg button').nth(1).click(); /* 0: Yeni sohbet, 1: az önce arşivlenen sohbet */
    await page.waitForFunction(() => !!document.querySelector('#msgs > .msg.sumMsg, #msgs .foldRow'), null, { timeout: 10000 });
    assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./, 'arşivden dönen sohbette özet var');
    assert.equal(await stored(), 72);
  });

  await t.test('geri alma: özetlenen mesajlar cihazda durduğu için özet sormadan kaldırılır', async () => {
    await send('sıkıştırmayı geri al', () => /Sıkıştırma geri alındı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.match(await A.last(), /Sıkıştırma geri alındı: özet kaldırıldı, eski mesajlar yeniden açık\./);
    assert.equal(await A.summary(), '');
  });

  /* Eski sürümlerde (2.1.29 ve öncesi) son 60 mesajdan öncesi saklanmıyordu: o günlerden kalan sohbette özet, silinen mesajların tek kaydıdır */
  await page.waitForTimeout(400);
  await page.evaluate(async (sum) => {
    const id = window.defterApp.current().id; const cur = (await window.defterApp.db.get('chat:' + id)) || [];
    await window.defterApp.db.set('chat:' + id, [{ id: 'eski-ozet', role: 'assistant', via: 'Sıkıştırma', sum: true, sumText: sum, sumN: 6, sumBy: 'model', text: `**Sohbet sıkıştırıldı** · 6 mesaj\n\n${sum}`, at: 5 }, ...cur.slice(-10)]);
  }, SUM);
  await page.reload(); await page.waitForFunction(() => window.defterApp?.compact && document.querySelector('#msgs > .msg'), null, { timeout: 20000 }); await A.toChat();

  await t.test('uyarı görülmeden yazılan "kalıcı olarak kaldır" da önce sorar; "tamamen sil" sıradan geri almadır', async () => {
    for (const q of ['sıkıştırmayı tamamen sil', 'sıkıştırmayı kalıcı olarak kaldır']) {
      await send(q);
      assert.match(await A.last(), /bu cihazda artık durmayan 6 eski mesajın tek kaydı/, q);
      assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./, `${q}: özet yerinde`);
      await page.reload(); await page.waitForFunction(() => window.defterApp?.compact && document.querySelector('#msgs .foldRow, #msgs > .msg'), null, { timeout: 20000 }); await A.toChat(); /* uyarı yalnız bu oturumda geçerli */
    }
  });

  await t.test('eski sürümden kalan sohbet: özetlenen mesajlar cihazda yoksa özet sormadan silinmez', async () => {
    await send('sıkıştırmayı geri al');
    const txt = await A.last();
    assert.match(txt, /bu cihazda artık durmayan 6 eski mesajın tek kaydı/); assert.match(txt, /sıkıştırmayı kalıcı olarak kaldır/);
    assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./, 'özet yerinde');
  });

  await t.test('açıkça istenirse özet kalıcı olarak kaldırılır', async () => {
    /* özet mesajı gider, komut balonu ve cevap gelir: mesaj sayısı yalnız bir artar */
    await send('sıkıştırmayı kalıcı olarak kaldır', () => /Özet kaldırıldı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.match(await A.last(), /Özet kaldırıldı\. Özetlenen eski mesajlar bu cihazda yoktu/);
    assert.equal(await A.summary(), ''); assert.equal(await page.locator('#msgs > .msg.sumMsg').count(), 0);
  });

  await t.test('önceki özeti de içine almış özet: önceki özet sohbette değilse sayı tutsa da sormadan silinmez', async () => {
    /* iki kez sıkıştırılmış sohbet; ilk özet ve özetlediği mesajlar artık bu cihazda değil, ikinci özetin özetlediği 4 mesajın hepsi duruyor */
    await page.waitForTimeout(400);
    await page.evaluate(async (sum) => {
      const id = window.defterApp.current().id; const m = (i, role, text) => ({ id: 'p' + i, at: 10 + i, role, text });
      await window.defterApp.db.set('chat:' + id, [m(1, 'user', 'Ara soru 1: klorofil nedir?'), m(2, 'assistant', 'Ara cevap 1: yeşil pigmenttir.'), m(3, 'user', 'Ara soru 2: stoma nedir?'), m(4, 'assistant', 'Ara cevap 2: gözenektir.'),
        { id: 'ozet-2', at: 20, role: 'assistant', via: 'Sıkıştırma', sum: true, sumPrev: true, sumText: sum, sumN: 4, sumBy: 'model', text: `**Sohbet sıkıştırıldı** · 4 mesaj\n\n${sum}` },
        m(6, 'user', 'Yeni soru: ışık olmazsa ne olur?'), m(7, 'assistant', 'Yeni cevap: fotosentez durur.')]);
    }, SUM);
    await page.reload(); await page.waitForFunction(() => window.defterApp?.compact && document.querySelector('#msgs .foldRow, #msgs > .msg'), null, { timeout: 20000 }); await A.toChat();
    await send('sıkıştırmayı geri al');
    assert.match(await A.last(), /bu cihazda artık durmayan daha eski mesajların tek kaydı/);
    assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./, 'özet yerinde');
    await send('sıkıştırmayı kalıcı olarak kaldır', () => /Özet kaldırıldı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''));
    assert.equal(await A.summary(), '');
  });
  assert.deepEqual(A.errs, []);
});

test('Otomatik sıkıştırma: eşik dolunca kendiliğinden çalışır; hata veren cevabın ardından başlamaz; son soru-cevap ekranda kalır', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const bodies = []; let fail = false, sumMode = 'ok';
  const A = await openApp(t, { cfg: geminiCfg, route: (ctx) => ctx.route('https://generativelanguage.googleapis.com/**', (r) => {
    const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (q.method() === 'GET') return r.fulfill(json({ data: [{ id: 'gemini-3.5-flash-lite' }] }));
    const b = JSON.parse(q.postData() || '{}'); bodies.push(b);
    if (fail && !isSum(b)) return r.fulfill({ status: 400, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ error: { message: 'Invalid request', code: 400 } }) });
    const text = isSum(b) ? (sumMode === 'ok' ? SUM : 'Tamam.') : 'Klorofil ışığı soğuran yeşil pigmenttir.';
    return r.fulfill(b.stream ? sse(text) : say(text));
  }) });
  const { page, send } = A;
  const sums = () => bodies.filter(isSum).length;
  await A.inject(8, 'Önceki'); /* 16 içerik mesajı: eşik dolu, ama henüz cevap gelmedi */
  await send('otomatik sıkıştırmayı aç');
  const on = await A.last();
  assert.match(on, /Otomatik sıkıştırma açık/); assert.match(on, /yaklaşık her 16 mesajda/); assert.match(on, /Özet yazılırken yeni soru gönderilemez/);

  await t.test('hata veren cevabın ardından otomatik sıkıştırma başlamaz', async () => {
    fail = true;
    await send('Bu soru hata verecek, klorofil nedir?');
    assert.equal(await page.locator('#msgs > .msg.err').count(), 1, 'cevap hata verdi');
    await page.waitForTimeout(600);
    assert.equal(sums(), 0, 'özet isteği gönderilmedi'); assert.equal(await page.locator('#msgs > .msg.sumMsg').count(), 0);
    fail = false;
  });

  await t.test('başarılı cevabın ardından kendiliğinden sıkıştırır; az önce okunan soru-cevap katlanmaz', async () => {
    await send('Klorofil nedir?', () => !!document.querySelector('#msgs > .msg.sumMsg'));
    assert.equal(sums(), 1);
    const txt = await A.last();
    assert.match(txt, /Sohbet sıkıştırıldı \(otomatik\) · 19 mesaj/);
    const vis = await A.shown();
    assert.equal(vis.length, 3, 'soru + cevap + özet'); assert.match(vis[0], /Klorofil nedir\?/); assert.match(vis[1], /Klorofil ışığı soğuran yeşil pigmenttir\./);
    assert.deepEqual(await A.fold(), { text: '20 eski mesaj Göster', open: 'false' });
  });

  await t.test('model özet yazamazsa ve elde modelin yazdığı özet varsa: sohbete bir şey yazılmaz, eski özet kalır', async () => {
    sumMode = 'bad';
    await A.inject(8, 'Sonraki');
    const n = await A.count();
    await page.fill('#q', 'Peki ışık olmazsa ne olur?'); await page.press('#q', 'Enter');
    await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2, n, { timeout: 60000 });
    for (let i = 0; i < 80 && sums() < 2; i++) await page.waitForTimeout(100); /* cevaptan sonra otomatik sıkıştırma kendiliğinden başlar */
    await A.idle(); await page.waitForTimeout(300);
    assert.equal(sums(), 2, 'özet denendi');
    assert.equal(await page.locator('#msgs > .msg.sumMsg').count(), 1, 'yeni (zayıf) özet yazılmadı');
    assert.match(await A.summary(), /Klorofilin ışığı soğurduğu konuşuldu\./, 'modelin yazdığı özet yerinde');
    assert.equal(await A.count(), n + 2, 'yarım kalan "sıkıştırılıyor" mesajı sohbette bırakılmadı');
    await send('otomatik sıkıştırmayı kapat');
    assert.match(await A.last(), /Otomatik sıkıştırma kapalı/);
  });
  assert.deepEqual(A.errs, []);
});
