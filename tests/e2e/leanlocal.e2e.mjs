/* Tarayıcıda işlemciyle çalışan küçük yerel model (telefon): "Merhaba" yazınca model çabuk cevap verebilmeli.
   Hata (v2.1.27): 8 kaynaklı defterde "Merhaba" için çalıştırıcıya 4.700 karakter gidiyordu (ajan yönergesi + 6 araçlık liste + soruyla
   ilgisiz kaynak parçaları + "8 kaynak eklendi" notu); telefonda en küçük model (240 MB) bile bir dakikadan uzun "Düşünüyor…" diyordu.
   Beklenen: istek yalın gider (araç listesi yok, selamlaşmada kaynak yok), gerçek soruda kaynak parçaları sınırlı eklenir,
   model soruyu okurken gerçek ilerleme ("Model soruyu okuyor… %N") görünür ve hız ölçümü "sohbet özeti" durumunda okunur.
   Ağa çıkılmaz: model bellekte üretilen küçücük test modelidir (tinygguf.mjs), cevabı anlamsızdır; gerçek hız ölçülmez.
   Çalıştırma:  node --test tests/e2e/leanlocal.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/leanlocal.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { tinyGguf } from './tinygguf.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const para = (k) => `Bölüm ${k}. Çizgi roman, resim ve yazının birlikte kullanıldığı bir anlatım biçimidir. Kareler, konuşma balonları ve anlatı kutuları okuru sayfa boyunca yönlendirir. ${k}. kaynakta özellikle karakter tasarımı, sayfa düzeni, renk kullanımı ve hikâye akışı anlatılır. Türkiye'de çizgi roman geleneği gazete bantlarıyla başlamış, sonra dergilerle yaygınlaşmıştır. `.repeat(4);
const TOOLS = /ARAÇ|search_sources|create_study_material|generate_image|read_webpage|save_note|text_to_speech/;

async function openLocal(t, { nctx = '2048', sources = 8 } = {}) {
  const srv = await serve(); t.after(() => srv.close());
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript(() => localStorage.setItem('defter-theme', 'dark'));
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.compact);
  await page.evaluate(() => window.defterApp.createNb('Çizgi roman')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  const toChat = async () => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); };
  await toChat();
  for (let k = 1; k <= sources; k++) await page.evaluate(([a, b]) => window.defterApp.addSource(a, b), [`Kaynak ${k}`, para(k)]);
  /* modeli diskten yükle: Model penceresi → dosya seç; ekran kartı kapalı (telefondaki varsayılan) */
  await page.evaluate(() => { document.querySelector('#modelDlg').showModal(); for (const d of document.querySelectorAll('#modelDlg details')) d.open = true; });
  await page.setInputFiles('#ggufFile', { name: 'tiny.gguf', mimeType: 'application/octet-stream', buffer: tinyGguf() });
  await page.selectOption('#nctx', nctx);
  await page.evaluate(() => { const g = document.querySelector('#useGpu'); if (g?.checked) g.click(); document.querySelector('#loadBtn').click(); });
  await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 120000 });
  await toChat();
  /* çalıştırıcıya giden isteği ve canlı mesajdaki "okuyor" yazılarını yakala */
  await page.evaluate(() => {
    window.__cap = []; window.__think = [];
    const w = window.defterApp.engine.wllama; const orig = w.createChatCompletion.bind(w);
    w.createChatCompletion = async (o) => { window.__cap.push({ max_tokens: o.max_tokens, progress: o.return_progress, msgs: o.messages.map((m) => ({ role: m.role, text: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) })) }); return orig(o); };
    new MutationObserver((recs) => { for (const r of recs) for (const n of r.addedNodes) { const x = n.textContent || ''; if (/okuyor/.test(x)) window.__think.push(x); } }).observe(document.querySelector('#msgs'), { subtree: true, childList: true, characterData: true });
  });
  const count = () => page.evaluate(() => document.querySelectorAll('#msgs > .msg').length);
  const send = async (q) => {
    const n = await count(); await page.fill('#q', q); await page.press('#q', 'Enter');
    await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2, n, { timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('#stop')?.hidden !== false && document.querySelector('#genBar')?.hidden !== false, null, { timeout: 60000 }); await page.waitForTimeout(150);
    return page.evaluate(() => ({ cap: window.__cap.splice(0), think: window.__think.splice(0), err: [...document.querySelectorAll('#msgs > .msg.err')].map((x) => x.innerText).filter((x) => !/Model boş cevap döndürdü/.test(x)).at(-1) || '' })); /* rastgele ağırlıklı deneme modeli bazen hiç sözcük yazmaz; burada giden istek denetlenir */
  };
  const all = (c) => c.msgs.map((m) => m.text).join('\n');
  /* notlar kimlikle karşılaştırılır: veritabanı onları ekleme sırasıyla değil (rastgele) kimlik sırasıyla döndürür */
  const notes = () => page.evaluate(async () => (await window.defterApp.db.all('notes')).map((x) => ({ id: x.id, text: x.text })));
  const added = async (before) => (await notes()).filter((x) => !before.some((y) => y.id === x.id)).map((x) => x.text);
  return { page, errs, send, count, all, notes, added };
}

test('Küçük yerel model: "Merhaba" yalın gider; soruda kaynak parçaları sınırlı; okuma ilerlemesi ve hız görünür', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const A = await openLocal(t); const { page, send, all } = A;
  const eng = await page.evaluate(() => ({ nctx: window.defterApp.engine.nctx, maxTokens: window.defterApp.CFG.maxTokens, agent: window.defterApp.CFG.agent, srcs: document.querySelectorAll('#srcList li').length }));
  assert.equal(eng.nctx, 2048); assert.equal(eng.agent, true, 'ajan açıkken de (varsayılan) yalın gider'); assert.ok(eng.srcs >= 8, `kaynaklar eklendi (${eng.srcs})`);

  await t.test('"Merhaba": tek istek, birkaç yüz karakter; araç listesi, kaynak parçası ve "kaynak eklendi" notu yok', async () => {
    const r = await send('Merhaba');
    assert.equal(r.err, ''); assert.equal(r.cap.length, 1, 'tek model isteği');
    const c = r.cap[0], text = all(c);
    assert.ok(text.length < 600, `istek ${text.length} karakter (v2.1.27: 4.727)`);
    assert.doesNotMatch(text, TOOLS, 'araç listesi / ajan yönergesi gönderilmez');
    assert.doesNotMatch(text, /KAYNAK PARÇALARI|Bölüm \d\./, 'selamlaşmaya kaynak parçası eklenmez');
    assert.doesNotMatch(text, /kaynak eklendi/, '"N kaynak eklendi" durum notu modele gitmez');
    assert.match(text, /Bilmediğini uydurma/, 'kısa kurallar yerinde');
    assert.equal(c.msgs.at(-1).role, 'user'); assert.match(c.msgs.at(-1).text, /Merhaba$/);
    assert.equal(c.progress, true, 'çalıştırıcıdan okuma ilerlemesi istenir');
    assert.equal(c.max_tokens, eng.maxTokens, 'cevap uzunluğu kullanıcının ayarı (araç payı eklenmez)');
  });

  await t.test('gerçek soru: kaynak parçaları eklenir ama sınırlı; araç listesi yine yok; okuma ilerlemesi yazılır', async () => {
    const r = await send('Çizgi romanda sayfa düzeni nasıl olur?');
    assert.equal(r.err, ''); assert.equal(r.cap.length, 1);
    const text = all(r.cap[0]);
    assert.match(text, /KAYNAK PARÇALARI:\n\[1\] \(Kaynak \d\)/, 'soruyla ilgili kaynak parçası var');
    assert.doesNotMatch(text, TOOLS);
    assert.ok(text.length < 2400, `istek ${text.length} karakter: kaynak payı 1.500 karakterle sınırlı`);
    assert.ok(r.think.some((x) => /^Model soruyu okuyor… %\d+/.test(x)), `canlı mesajda okuma ilerlemesi göründü: ${JSON.stringify(r.think.slice(0, 4))}`);
    const run = await page.evaluate(() => window.defterApp.compact.lastRun());
    assert.ok(run && run.promptN > 0 && run.outN > 0, 'çalıştırıcının hız ölçümü kaydedildi');
  });

  await t.test('teşekkür: yine kaynaksız; önceki soru-cevap kısa geçmiş olarak gider', async () => {
    const r = await send('teşekkürler');
    const text = all(r.cap[0]);
    assert.doesNotMatch(text, /KAYNAK PARÇALARI/); assert.doesNotMatch(text, TOOLS);
    assert.match(text, /Çizgi romanda sayfa düzeni nasıl olur\?/);
    assert.ok(text.length < 900, `istek ${text.length} karakter`);
  });

  await t.test('"sohbet özeti": son cevabın hızı sade cümleyle okunur', async () => {
    const n = await A.count(); await page.fill('#q', 'sohbet özeti'); await page.press('#q', 'Enter');
    await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2, n, { timeout: 20000 });
    const st = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText);
    assert.match(st, /Son cevapta model soruyu [\d,]+ sn okudu \(\d+ sözcük parçası\), cevabı [\d,]+ sn yazdı \(\d+ sözcük parçası\)\./);
    assert.match(st, /Bu sohbetin henüz özeti yok\./);
    assert.doesNotMatch(st, /token/, 'teknik sözcük yok');
  });

  await t.test('"bunu not al": bu model araç kullanamaz; son cevap modele gitmeden nota kaydedilir', async () => {
    const want = await page.evaluate(() => window.defterApp.lastAnswer()?.text || '');
    assert.ok(want.length > 0, 'kaydedilecek bir cevap var');
    const b0 = await A.notes();
    const r = await send('bunu not al');
    assert.equal(r.cap.length, 0, 'model isteği yok');
    assert.match(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), /Son cevap notlara kaydedildi\./);
    assert.deepEqual(await A.added(b0), [want], 'tek yeni not: son cevap');
  });

  await t.test('adresli kısa soru: model sayfayı okuyamaz; nasıl kaynak ekleneceği söylenir, model isteği harcanmaz', async () => {
    const r = await send('https://example.com/yazi ne anlatıyor');
    assert.equal(r.cap.length, 0, 'model isteği yok');
    const txt = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText);
    assert.match(txt, /Bu model web sayfası okuyamıyor\./); assert.match(txt, /https:\/\/example\.com\/yazi kaynak ekle/);
    assert.match(txt, /Metin yapıştır/, 'yerel sunucu yokken ikinci yol da söylenir (tarayıcı çoğu siteyi kendisi okuyamaz)');
    const r2 = await send('https://example.com/yazi adresindeki sitenin tasarımına benzer bir site yapmak için hangi adımları izlemeliyim anlatır mısın');
    assert.equal(r2.cap.length, 1, 'içinde adres geçen uzun soru modele gider');
  });

  await t.test('adres uyarısı aynı adres için bir kez verilir; kod / komut sorusu ve yerel adres araya girmez; parantezli adres bozulmaz', async () => {
    const last = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText);
    let r = await send('https://example.com/yazi ne anlatıyor');
    assert.equal(r.cap.length, 1, 'aynı adresli soru ikinci kez yazılınca modele gider (uyarı kullanıcıyı döngüye sokmaz)');
    r = await send('curl https://example.com/api ne yapar');
    assert.equal(r.cap.length, 1, 'komut sorusu modele gider');
    r = await send('http://localhost:3000 açılmıyor neden');
    assert.equal(r.cap.length, 1, 'yerel adres sayfa okuma isteği değildir');
    r = await send('https://tr.wikipedia.org/wiki/Merkür_(gezegen) ne anlatıyor');
    assert.equal(r.cap.length, 0);
    assert.match(await last(), /https:\/\/tr\.wikipedia\.org\/wiki\/Merkür_\(gezegen\) kaynak ekle/, 'parantezle biten adres olduğu gibi kalır');
    /* komut cevabının menüsünde "Yeniden üret" yok: komutu modele soru diye gönderirdi */
    await page.locator('#msgs > .msg:last-child .mMore').click(); await page.waitForSelector('.menu [role="menuitem"]');
    const items = await page.$$eval('.menu [role="menuitem"]', (a) => a.map((b) => b.querySelector('.ml').firstChild.textContent.trim()));
    await page.evaluate(() => window.defterApp.closeMenu());
    assert.ok(items.length > 0 && !items.includes('Yeniden üret'), items.join(' | '));
  });

  await t.test('"son cevabını not al", "Jarvis, bunu da not al" ve zincirin sonu: son cevap kaydedilir, model isteği yok', async () => {
    const want = await page.evaluate(() => window.defterApp.lastAnswer()?.text || '');
    assert.ok(want.length > 0);
    for (const q of ['son cevabını not al', 'Jarvis, bunu da not al', 'açık temaya geç ve son cevabı not al']) {
      const b0 = await A.notes();
      const n = await A.count(); await page.fill('#q', q); await page.press('#q', 'Enter');
      await page.waitForFunction((k) => { const a = [...document.querySelectorAll('#msgs > .msg')]; return a.length >= k + 2 && /Son cevap notlara kaydedildi\./.test(a.at(-1)?.innerText || ''); }, n, { timeout: 20000 });
      assert.deepEqual(await A.added(b0), [want], `${q}: tek yeni not, son cevap`);
      assert.equal(await page.evaluate(() => window.__cap.splice(0).length), 0, `${q}: model isteği yok`);
    }
  });

  assert.deepEqual(A.errs, []);
});

test('Geniş bağlam ama ekran kartı yok (işlemciyle çalışan bilgisayar): istek yine yalın', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const A = await openLocal(t, { nctx: '4096', sources: 3 }); const { page, send, all } = A;
  assert.deepEqual(await page.evaluate(() => ({ nctx: window.defterApp.engine.nctx, gpu: window.defterApp.engine.gpu })), { nctx: 4096, gpu: false });
  const r = await send('Selam, nasılsın?');
  assert.equal(r.err, ''); assert.equal(r.cap.length, 1);
  const text = all(r.cap[0]);
  assert.doesNotMatch(text, TOOLS); assert.doesNotMatch(text, /KAYNAK PARÇALARI/);
  assert.ok(text.length < 800, `istek ${text.length} karakter`);
  assert.deepEqual(A.errs, []);
});

test('Konu görünümü, alıntı ve onay: istek her yolda yalın kalır; okuma sırasında Durdur modeli kapatmaz', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const A = await openLocal(t); const { page, send, all } = A;
  await send('Çizgi romanda sayfa düzeni nasıl olur?');
  const say = (text) => page.evaluate((x) => window.defterApp.say(x, ''), text); /* asistanın içerik mesajı (model cevabı gibi) */

  await t.test('konu görünümünde "bu cevabı not al": dokunulan (kök) cevap kaydedilir; yanıt varken de alıntı çubuğundaki cevap', async () => {
    const root = 'Kök cevap: konuşma balonları soldan sağa, yukarıdan aşağı okunur.';
    await say(root);
    await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); window.defterApp.thread.open(m.dataset.mid); });
    const b0 = await A.notes();
    let r = await send('bu cevabı not al');
    assert.equal(r.cap.length, 0, 'model isteği yok');
    assert.match(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), /Son cevap notlara kaydedildi\./, 'önceden: "Kaydedilecek bir cevap yok"');
    assert.deepEqual(await A.added(b0), [root], 'tek yeni not: konunun kök cevabı');
    await page.evaluate(() => window.defterApp.thread.close());
    assert.equal(await page.evaluate(() => window.defterApp.thread.current()), null);
  });

  await t.test('konu görünümünde "teşekkürler": kök iki kez gitmez, kaynak eklenmez, geçmiş en çok 4 mesaj', async () => {
    await say('Sayfa düzeninde kareler soldan sağa, yukarıdan aşağı okunur; büyük kare vurgu içindir.');
    const root = await page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); window.defterApp.thread.open(m.dataset.mid); return m.dataset.mid; });
    assert.equal(await page.evaluate(() => window.defterApp.thread.current()), root);
    let r = await send('teşekkürler');
    let text = all(r.cap[0]);
    assert.doesNotMatch(text, /KAYNAK PARÇALARI/, 'teşekküre kaynak parçası eklenmez (alıntı ön eki selamlaşmayı gizlemez)');
    assert.doesNotMatch(text, /mesajına yanıt: "/, 'konu kökü geçmişte zaten gidiyor; alıntı olarak yinelenmez');
    assert.equal(text.split('büyük kare vurgu içindir').length - 1, 1, 'kök bir kez gider');
    assert.doesNotMatch(text, /Çizgi romanda sayfa düzeni nasıl olur\?/, 'yalın istekte kökten önceki mesaj gitmez');
    assert.ok(text.length < 900, `istek ${text.length} karakter (düzeltmeden önce konu görünümünde ~5.300)`);
    await send('peki'); await send('Merhaba 👋');
    r = await send('tamam');
    const ctx = await page.evaluate(() => window.defterApp.thread.context());
    assert.equal(ctx.length, 4, 'kök + son 3 yanıt'); assert.equal(ctx[0].th, null); assert.ok(ctx.slice(1).every((m) => m.th));
    text = all(r.cap[0]);
    assert.doesNotMatch(text, /KAYNAK PARÇALARI/); assert.ok(text.length < 2600, `istek ${text.length} karakter`);
  });

  await t.test('konudaki bir yanıtı alıntılayınca alıntı kısa gider (200 karakter)', async () => {
    const long = 'Uzun yanıt başı. ' + 'Karelerin arasındaki boşluk zamanın geçtiğini anlatır. '.repeat(12) + 'UZUNSON';
    await say(long);
    await page.evaluate(() => { const b = [...document.querySelectorAll('#msgs > .msg.tpRep')].at(-1).querySelector('.acts button[title="Yanıtla"]'); b.click(); });
    const r = await send('teşekkürler');
    const text = all(r.cap[0]);
    const q = text.match(/mesajına yanıt: "([^]*?)"\)\n\nteşekkürler/);
    assert.ok(q, 'alıntı ön eki var'); assert.ok(q[1].length <= 200, `alıntı ${q[1].length} karakter`);
    assert.doesNotMatch(text, /KAYNAK PARÇALARI/, 'alıntılı teşekkür de kaynaksız');
    await page.evaluate(() => window.defterApp.thread.close());
  });

  await t.test('asistan soruyla bitirdiyse "olur" bir cevaptır: kaynaklar asistanın sorusuyla aranır; soru yoksa kaynaksız', async () => {
    await say('İstersen karakter tasarımını da kaynaklardan anlatayım mı?');
    let r = await send('olur');
    assert.match(all(r.cap[0]), /KAYNAK PARÇALARI:\n\[1\] \(Kaynak \d\)/, '"olur" kaynak parçalarıyla gider');
    await say('Karakter tasarımını anlattım.');
    r = await send('olur');
    assert.doesNotMatch(all(r.cap[0]), /KAYNAK PARÇALARI/, 'soru yokken "olur" selamlaşma gibi kaynaksız gider');
  });

  await t.test('model soruyu okurken Durdur: model yüklü kalır, sonraki mesaj cevaplanır', async () => {
    await page.evaluate(() => {
      const w = window.defterApp.engine.wllama; const prev = w.createChatCompletion.bind(w); window.__stopAt = 0; window.__arm = true;
      w.createChatCompletion = async (o) => {
        const it = await prev(o);
        return (async function* () { for await (const ch of it) { if (window.__arm && ch?.prompt_progress) { window.__arm = false; window.__stopAt = Date.now(); document.querySelector('#stop').click(); } yield ch; } })();
      };
    });
    const r = await send('Çizgi romanda renk kullanımı ve karakter tasarımı nasıl yapılır, kaynaklara göre anlat.');
    assert.ok(await page.evaluate(() => window.__stopAt > 0), 'okuma ilerlemesi gelince Durdur’a basıldı');
    assert.match(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), /Durduruldu/);
    await page.waitForTimeout(4600); /* sert durdurma sabrından (en çok 4 sn) uzun */
    assert.deepEqual(await page.evaluate(() => ({ kind: window.defterApp.engine.kind, hard: !!window.defterApp.engine.hardStopped, w: !!window.defterApp.engine.wllama })), { kind: 'wllama', hard: false, w: true }, 'model kapatılmadı');
    assert.doesNotMatch(await page.textContent('#modelName').catch(() => ''), /durduruldu/i);
    const r2 = await send('Merhaba');
    assert.equal(r2.err, ''); assert.equal(r2.cap.length, 1, 'model yeniden yüklenmeden cevap verdi');
    assert.doesNotMatch(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), /Model yüklü değil|Model durduruldu/);
    void r;
  });

  await t.test('hız satırı yalnız sohbet cevabını gösterir: yan çağrılar (özet, çeviri) kaydı ezmez', async () => {
    const before = await page.evaluate(() => window.defterApp.compact.lastRun());
    assert.ok(before && before.at > 0);
    await page.evaluate(() => window.defterApp.complete([{ role: 'user', content: 'Kısa bir deneme cümlesi yaz.' }], { maxTokens: 8 }));
    const after = await page.evaluate(() => window.defterApp.compact.lastRun());
    assert.deepEqual(after, before);
  });

  assert.deepEqual(A.errs, []);
});
