/* Sohbet kartları adım adım: tek soru, cevap ✓ satırı, sıradaki soru. Uçtan uca, gerçek tarayıcı; model sunucuları ve model dosyası TEST TAKLİDİ (yerel-lib.mjs, dışarı çıkılmaz).
   Çalıştırma:  node --test tests/e2e/steps.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/steps.e2e.mjs
   - ajan onayı: "çağırayım mı?" — numara ya da adla cevap; iş hazır yerel modele gider, "kim yapsın" diye sorulmaz
   - model yoksa aynı kart uygun olanı önerir: "tamam" indirme başlatmaz, "indir" başlatır, model açılınca iş kendiliğinden sürer
   - sunucu kartı: hangisi → anahtar (sohbet kutusuna yapıştırılır, sohbette görünmez) → model; sunucu kapalıysa nedeni ve "yeniden dene"
   - sunucu anahtarı kartı: önce denenir, reddedilen kaydedilmez */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve } from './helpers.mjs';
import { phone, KEY, OLLAMA, LMSTUDIO, onOllama, fresh, mockHf, mockSrv, openRoom, requests, traces } from './yerel-lib.mjs';

const LKEY = 'evdeki-Sunucu-42'; /* uydurma: kısa, kendi seçilen sunucu anahtarı */

test('Sohbet kartları adım adım', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const url = `http://127.0.0.1:${srv.address().port}/index.html?nocoi`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  /* yeni defter ve bir metin dosyası */
  const withFile = async (T) => {
    await T.page.evaluate(() => window.defterApp.createNb({ title: 'Adım adım', quiet: true })); await T.page.waitForTimeout(400);
    await T.page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
    await T.page.setInputFiles('#fileInput', [{ name: 'not.txt', mimeType: 'text/plain', buffer: Buffer.from('Fotosentez: bitkiler ışıkla glikoz üretir. '.repeat(10)) }]);
    await T.page.waitForFunction(() => document.querySelectorAll('#srcList > li').length === 1);
    await T.page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); if (phone) await T.page.evaluate(() => window.defterApp.setTab?.('chat'));
  };
  const who = (T) => T.page.waitForFunction(() => { const w = document.querySelector('.ccAsk .ccWho')?.textContent || ''; return w && !/bakılıyor/.test(w) && w; }).then((h) => h.jsonValue());
  const noCard = (T, sel, ms = 15000) => T.page.waitForFunction((s) => !document.querySelector('#msgs ' + s), sel, { timeout: ms });
  const overflow = (T) => T.page.evaluate(() => [...document.querySelectorAll('#msgs .ccCard, #msgs .ccCard pre')].filter((e) => e.scrollWidth > e.clientWidth + 1).length);
  const saved = (T) => T.page.evaluate(async () => JSON.stringify(await window.defterApp.db.get('chat:' + window.defterApp.current().id)) + JSON.stringify(localStorage));

  const ctx = await fresh(browser, { done: true, cfg: onOllama() }), all = requests(ctx);
  const oll = await mockSrv(ctx, OLLAMA, { answer: '## 1. Yönetici sentezi\n- Deneme [1].' }), lm = await mockSrv(ctx, LMSTUDIO, { key: LKEY, models: ['gemma-3-4b', 'qwen3-1.7b', 'text-embedding-nomic'], answer: 'LM Studio’dan merhaba.' });
  const T = await openRoom(ctx, url), { page } = T; await withFile(T);

  await t.test('ajan onayı: tek soru, iki seçenek; “1” yazınca iş hazır yerel modele gider', async () => {
    await T.say('Google TV için bilgi sistemi çıkar');
    await T.title('.ccAsk', /Bilgi sistemi ajanını çağırayım mı\?/);
    assert.deepEqual(await T.opts('.ccAsk'), ['Tamam', 'Hayır, sohbet et'], 'tek soru, iki seçenek');
    assert.equal(await who(T), 'İşi yapacak: gemma3:1b');
    assert.match(await page.textContent('.ccAsk .ccQuote'), /Google TV için bilgi sistemi çıkar/);
    assert.equal(await overflow(T), 0, 'yatay taşma yok'); assert.equal(oll.asked(), 0, 'onaydan önce modele bir şey gitmez');
    await T.shot('adim-1-onay', '.ccAsk');
    await T.say('1'); await noCard(T, '.ccAsk'); await T.has(/Yönetici sentezi/);
    assert.ok(oll.asked() >= 1, 'iş bilgisayardaki modele gitti'); assert.match(oll.seen.filter((x) => /completions/.test(x.path)).at(-1).body, /Google TV/);
    assert.doesNotMatch(await T.chat(), /kim yapsın/i, 'tek yer var; kim yapsın diye sorulmaz');
    const c = await T.cfg(); assert.deepEqual([c.engine, c.api.provider, c.api.model], ['openai', 'ollama', 'gemma3:1b']); for (const k of ['route', 'apiKeys', 'keyPool', 'router', 'omniBase']) assert.ok(!(k in c), k + ' ayarda yok');
  });

  await t.test('sunucu kartı: hangisi → anahtar → model; cevaplar ✓ satırına döner, anahtar sohbette görünmez', async () => {
    await T.say('sunucu seç'); await T.title('.ccProv', /^Bilgisayarındaki sunucu$/);
    assert.deepEqual(await T.opts('.ccProv'), ['Ollama', 'LM Studio', 'Başka adres']); assert.equal(await page.textContent('.ccProv .ccOpt.on .ccRec'), 'şu an', 'çalışan sunucu işaretli');
    await T.say('vazgeç'); await noCard(T, '.ccProv');
    await T.say('sunucu seç'); await T.title('.ccProv', /^Bilgisayarındaki sunucu$/);
    await T.say('lm studio'); await T.title('.ccProv', /^LM Studio anahtar istiyor$/);
    assert.deepEqual(await T.done('.ccProv'), ['Sunucu: LM Studio']); await T.shot('adim-3-anahtar', '.ccProv');
    await T.say('yanlis-anahtar'); await T.lastHas(/Sunucu bu anahtarı kabul etmedi/); assert.deepEqual(await T.done('.ccProv'), ['Sunucu: LM Studio'], 'reddedilen anahtar ✓ olmaz');
    await T.say(LKEY); /* anahtar sohbet kutusuna yapıştırıldı */
    await T.title('.ccProv', /^Hangi modelle çalışsın\?$/);
    assert.equal(await page.inputValue('#q'), '', 'kutu boşaldı'); assert.ok(!(await page.evaluate(() => document.getElementById('msgs').innerHTML)).includes(LKEY), 'anahtar sohbette görünmez');
    assert.deepEqual(await T.done('.ccProv'), ['Sunucu: LM Studio', 'Anahtar: •••• (sohbete yazılmadı)']);
    assert.deepEqual(await T.opts('.ccProv'), ['gemma-3-4b', 'qwen3-1.7b'], 'gömme modeli sohbet edemez, listede yok');
    assert.equal((await T.cfg()).api.provider, 'ollama', 'model seçilene dek ayar değişmez'); assert.equal(await overflow(T), 0, 'yatay taşma yok');
    await T.say('2'); await T.has(/Sohbet artık LM Studio · qwen3-1\.7b ile çalışıyor/);
    assert.equal(await page.locator('.ccProv .ccOpt').count(), 0, 'kart sonuç mesajına döndü');
    assert.match(await T.last(), /Sohbet artık LM Studio[\s\S]*Sunucu: LM Studio ✓[\s\S]*Anahtar: •••• \(sohbete yazılmadı\) ✓[\s\S]*Model: qwen3-1\.7b ✓/, 'sonuç başlığı üstte, adımlar altında');
    const c = await T.cfg(); assert.deepEqual(c.api, { base: LMSTUDIO + '/v1', key: LKEY, model: 'qwen3-1.7b', provider: 'lmstudio' });
    const s = await saved(T); assert.match(s, /Sohbet artık \*\*LM Studio/, 'sonuç kaydedildi'); assert.equal(s.split(LKEY).length - 1, 1, 'anahtar yalnız ayarlarda (class-cfg), sohbet kaydında yok'); assert.ok(!s.includes('yanlis-anahtar'), 'reddedilen anahtar hiçbir yerde kalmaz');
    const n = oll.asked(); await T.say('merhaba'); await T.has(/LM Studio’dan merhaba/); assert.equal(oll.asked(), n, 'sohbet artık LM Studio’dan');
    assert.ok(lm.seen.filter((x) => /completions/.test(x.path)).every((x) => x.auth === 'Bearer ' + LKEY)); assert.ok(oll.seen.every((x) => !x.auth), 'anahtar başka sunucuya gitmez');
  });

  await t.test('sunucu anahtarı kartı: reddedilen kaydedilmez, kabul edilen yalnız ayarda durur', async () => {
    await page.evaluate(() => { window.defterApp.CFG.api.key = ''; window.defterApp.saveCfg(); });
    await T.say('sunucu anahtarı kaydet'); await T.title('.ccKey', /LM Studio anahtarını yapıştır/); assert.match(await T.card('.ccKey'), /Yalnız localhost:1234 adresine gönderilir, bu tarayıcıda saklanır\./);
    await T.say('eski-anahtar-1'); await T.lastHas(/Sunucu bu anahtarı kabul etmedi; kaydedilmedi\./); assert.equal((await T.cfg()).api.key, '');
    await T.say(LKEY); await T.has(/Sunucu anahtarı kaydedildi/); assert.equal(await page.inputValue('#q'), '');
    assert.equal(await T.count('.ccKey .ccOpt'), 0, 'kart sonuç mesajına döndü'); assert.match(await T.last(), /Sunucu anahtarı kaydedildi[\s\S]*Anahtar: •••• \(sohbete yazılmadı\) ✓/);
    const s = await saved(T); assert.equal(s.split(LKEY).length - 1, 1, 'anahtar yalnız ayarlarda'); assert.deepEqual(await traces(T, 'eski-anahtar-1'), []); assert.deepEqual(await traces(T, LKEY, all), ['localStorage:class-cfg']);
  });

  await t.test('sunucu kapalıysa: neden yazar, “yeniden dene” ile sürer, “başka adres” adresi sorar', async () => {
    oll.down = true; await T.say('sunucu seç'); await T.title('.ccProv', /^Bilgisayarındaki sunucu$/); await T.say('1'); await T.title('.ccProv', /^Ollama’ya bağlanılamadı$/);
    assert.match(await T.card('.ccProv'), /Ollama cevap vermedi\./); assert.deepEqual(await T.opts('.ccProv'), ['Yeniden dene', 'Başka adres']); assert.equal(await T.count('.ccProv .ccOpt.rec'), 1, 'önerilen işaretli'); await T.shot('adim-4-kapali', '.ccProv');
    await T.say('başka adres'); await T.title('.ccProv', /^Sunucunun adresi ne\?$/); assert.deepEqual(await T.done('.ccProv'), [], 'geri dönülen adımın ✓ satırı silinir');
    await T.say('localhost:11434'); await T.title('.ccProv', /^Ollama’ya bağlanılamadı$/); oll.down = false;
    await T.say('dene'); await T.title('.ccProv', /^Hangi modelle çalışsın\?$/); await T.say('gemma3'); await T.has(/Sohbet artık Ollama · gemma3:1b ile çalışıyor/);
    assert.equal((await T.cfg()).api.key, '', 'eski sunucunun anahtarı taşınmaz'); assert.equal(await overflow(T), 0); assert.deepEqual(T.errs, []); await ctx.close();
  });

  await t.test('model yok: “tamam” indirmez, “indir” başlatır, iş kendiliğinden sürer; beklerken yazılan anahtar iz bırakmaz', async () => {
    const c2 = await fresh(browser, { done: true }), sent = requests(c2), hf = await mockHf(c2, { slow: 200 }), A = await openRoom(c2, url); await withFile(A);
    await A.say('kaynakları özetle'); await A.title('.ccAsk', /çağırayım mı\?/); assert.equal(await who(A), 'Bu iş için model yok; “tamam” dersen birlikte seçeriz.');
    await A.say('tamam'); await A.title('.ccAsk', /^Bu iş için model yok$/);
    assert.deepEqual(await A.opts('.ccAsk'), [phone ? 'Gemma 3 270M indir' : 'Gemma 3 1B indir', 'Başka model seç', 'Hayır, sohbet et']); assert.equal(await A.count('.ccAsk .ccOpt.rec'), 1, 'önerilen işaretli'); assert.equal(await overflow(A), 0); await A.shot('adim-2-model-yok', '.ccAsk');
    await A.say('tamam'); await A.lastHas(/Model inmesi için “indir” yaz ya da düğmeye dokun\./); for (const s of ['ajan yapsın', 'ilk çağ']) { await A.say(s); await A.page.waitForTimeout(400); assert.equal(hf.hits, 0, 'açık onay olmadan hiçbir şey inmez: ' + s); }
    await A.say(KEY); await A.has(/anahtar gerekmiyor\. Yazdığın anahtar sohbete yazılmadı ve kaydedilmedi\./); assert.equal(await A.count('.ccAsk'), 1, 'kart beklemeyi sürdürür'); assert.deepEqual(await traces(A, KEY, sent), []);
    await A.say('indir'); await A.title('.ccAsk', /hazırlanıyor$/); await noCard(A, '.ccAsk', 60000); assert.ok(hf.hits > 0); assert.equal(await A.page.evaluate(() => window.defterApp.engine.kind), 'wllama');
    await A.page.waitForFunction(() => [...document.querySelectorAll('#msgs > .msg.me')].some((x) => /kaynakları özetle/.test(x.textContent)) && document.querySelector('#msgs > .msg:last-child:not(.me)'), null, { timeout: 30000 }); assert.deepEqual(A.errs, []);

    /* aynı cihazda yeni sayfa: inmiş model önerilir ve ağa çıkmadan açılır */
    await A.page.close(); const n = hf.hits, B = await openRoom(c2, url + '&nomodel'); await withFile(B);
    await B.say('kaynakları özetle'); await B.title('.ccAsk', /çağırayım mı\?/); assert.match(await who(B), /^İşi yapacak: Gemma 3 .* \(cihazından açılır\)$/);
    await B.say('tamam'); await noCard(B, '.ccAsk', 60000); assert.equal(await B.page.evaluate(() => window.defterApp.engine.kind), 'wllama'); assert.equal(hf.hits, n, 'cihazdaki model yeniden inmez'); assert.deepEqual(B.errs, []); await c2.close();
  });

  await t.test('model yok: indirme hatası kartta kalır; “başka model seç” listeyi açar; “ollama” yazınca iş onunla sürer; “hayır” sohbete gönderir', async () => {
    const c3 = await fresh(browser, { done: true }); await mockHf(c3, { fail: true }); const o = await mockSrv(c3, OLLAMA, { models: ['gemma3:1b'], answer: 'Özet: bitkiler ışıkla glikoz üretir [1].' }), A = await openRoom(c3, url); await withFile(A);
    await A.say('kaynakları özetle'); await A.title('.ccAsk', /çağırayım mı\?/); await A.say('tamam'); await A.title('.ccAsk', /^Bu iş için model yok$/);
    await A.say('gemma 270m'); await A.has(/İndirilemedi/, 60000); await A.title('.ccAsk', /^Bu iş için model yok$/);
    await A.say('başka model seç'); await A.page.waitForSelector('#msgs .ccPick .msCard'); await A.title('.ccAsk', /^Aşağıdaki listeden bir model seç$/); await A.say('devam'); await A.title('.ccAsk', /^Bu iş için model yok$/);
    await A.say('ollama'); await noCard(A, '.ccAsk'); await A.has(/bitkiler ışıkla glikoz üretir \[?1/); assert.ok(o.asked() >= 1);
    const n = o.asked(); await A.say('kaynakları özetle'); await A.title('.ccAsk', /çağırayım mı\?/); await A.say('hayır'); await noCard(A, '.ccAsk'); await A.page.waitForFunction(() => !document.querySelector('#msgs .msg.live') && document.getElementById('stop')?.hidden !== false);
    assert.ok(o.asked() > n, 'mesaj sohbete gitti'); assert.match(JSON.parse(o.seen.filter((x) => /completions/.test(x.path)).at(-1).body).messages.at(-1).content, /kaynakları özetle/); assert.deepEqual(A.errs, []); await c3.close();
  });
});
