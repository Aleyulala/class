/* GodMode yalnız yazıyla (smol-ai/godmode fikri): uçtan uca, gerçek tarayıcı; ağa çıkılmaz (LM Studio ve Class sunucusu taklit).
   Çalıştırma:  node --test tests/e2e/godmode.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/godmode.e2e.mjs
   - Modeller ekranında ve model penceresinde GodMode yok
   - "godmode: soru" önce onay kartı; yalnız gerçekten bağlı yerel modeller katılır (Demo, sahte mock, internetteki servisler ve “-cloud” modeller katılmaz)
   - sunucu anahtarı yalnız kendi sunucusuna gider, Class sunucusuna ve sohbet kaydına yazılmaz; hata kutusunda gerçek çözüm yazar
   - "godmode modelleri: …", "godmode aç" / "godmode kapat"
   - M3U denetimi de önce onay kartıyla sorulur */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { mockSrv, LMSTUDIO } from './yerel-lib.mjs';

const KEY = 'lm-Sunucum-anahtari-42'; /* uydurma: bilgisayardaki sunucunun isteğe bağlı anahtarı */

test('GodMode yazıyla: onay kartı, gerçek modeller, sahte yanıt yok', { skip: !pw && 'playwright yok', timeout: 150000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript(() => { if (localStorage.getItem('class-godmode-sel-v2') == null) localStorage.setItem('class-godmode-sel-v2', JSON.stringify(['gemini', 'groq'])); }); /* 2.1.32'den kalan seçim */
  const lm = await mockSrv(ctx, LMSTUDIO, { key: KEY, answer: 'LM Studio: ışık hızı saniyede yaklaşık 299 792 km.' }), gwChat = [];
  let gateway = false, gwModel = 'gpt-oss:120b-cloud'; /* önce Ollama'nın internette çalışan bir modeli seçili */
  await ctx.route('**/api/**', (r) => r.abort());
  await ctx.route('**/api/godmode/providers', (r) => (gateway
    ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, mockEnabled: true, deepgram: { configured: false }, providers: [
      { id: 'groq', label: 'Groq', tier: 'cloud', defaultModel: 'llama-3.3-70b-versatile', configured: true },
      { id: 'ollama', label: 'Ollama (Yerel Sunucu)', tier: 'local-server', defaultModel: gwModel, configured: true },
      { id: 'colibri', label: 'Colibri (Yerel)', tier: 'local-server', defaultModel: 'colibri-1', configured: true },
      { id: 'mock', label: 'Demo / Çevrimdışı Mock', tier: 'mock', defaultModel: 'mock-tr-v1', configured: true }] }) })
    : r.fulfill({ status: 404, body: 'yok' })));
  await ctx.route('**/api/godmode/chat', async (r) => { const b = r.request().postDataJSON(); gwChat.push(b); await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, text: `${b.provider} (sunucu): yaklaşık 300 000 km/s.`, model: b.model }) }); });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|\/api\/|status of 40[14]/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(`${base}/index.html?nocoi&demo`);
  await page.waitForFunction(() => window.defterApp?.createNb && window.defterGodmode);
  await page.evaluate(() => window.defterApp.createNb('GodMode defteri'));
  await page.waitForSelector('#srcDlg[open]');
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const send = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const lastText = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || '');
  const idle = () => page.waitForFunction(() => !document.querySelector('#msgs .msg.live') && document.getElementById('stop')?.hidden !== false);

  await t.test('Modeller ekranında (sohbetteki model kartı) GodMode yok', async () => {
    assert.equal(await page.locator('#godmodeLegacyBtn').count(), 0);
    await page.evaluate(() => window.defterModels.open());
    await page.waitForSelector('#msgs .ccPick .msList .msCard');
    const r = await page.evaluate(() => ({ chips: [...document.querySelectorAll('#msgs .ccPick .msChip')].map((x) => x.textContent), text: document.querySelector('#msgs .ccPick').textContent }));
    assert.ok(!r.chips.some((x) => /god/i.test(x)), `kategori yok (${r.chips.join(', ')})`);
    assert.doesNotMatch(r.text, /GodMode/i);
    await page.evaluate(() => window.defterModels.close());
    assert.equal(await page.locator('#msgs .ccPick').count(), 0, 'Kapat sonrası kart sohbetten kalkar');
    assert.equal(await page.evaluate(() => window.defterApp.engine.kind), 'demo', 'GodMode bir motor değil');
  });

  await t.test('bağlı model yokken: durum kartı dürüst; Demo kipi katılmaz', async () => {
    await send('godmode');
    await page.waitForFunction(() => /Bağlı model yok/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    assert.equal(await page.locator('.ccAsk').count(), 0, 'durum için onay sorulmaz');
    await send('godmode: Işık hızı nedir?');
    await page.waitForSelector('.ccAsk .ccTitle');
    assert.match(await page.textContent('.ccAsk .ccTitle'), /GodMode ajanını çağırayım mı\?/);
    await page.waitForFunction(() => /bağlı model yok/.test(document.querySelector('.ccAsk .ccWho')?.textContent || ''));
    await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction(() => /GodMode için bağlı model yok/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    assert.equal(await page.locator('.gmMsgCard').count(), 0, 'sahte yanıt kartı yok');
  });

  const ask = async (text, who) => {
    await send(text); await page.waitForSelector('.ccAsk .ccTitle');
    await page.waitForFunction((w) => (document.querySelector('.ccAsk .ccWho')?.textContent || '').includes(w), who);
  };
  /* onaylar; bütün kutular dolunca karşılaştırma kartını okur */
  const run = async (n) => {
    await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction((k) => { const c = [...document.querySelectorAll('.gmMsgCard')].at(-1); return c && c.querySelectorAll('.gmPaneCard').length === k && !c.querySelector('.gmSpin'); }, n);
    await idle();
    return page.evaluate(() => {
      const c = [...document.querySelectorAll('.gmMsgCard')].at(-1);
      return { names: [...c.querySelectorAll('.gmPaneTitle b')].map((x) => x.textContent), bodies: [...c.querySelectorAll('.gmPaneCardBody')].map((x) => x.textContent), alert: [...c.querySelectorAll('.gmPaneAlert > b, .gmPaneAlert > p')].map((x) => x.textContent).join(' '), det: [...c.querySelectorAll('.gmPaneCardBody .mErrDet')].map((x) => ({ open: x.open, text: x.textContent })),
        stat: c.querySelector('.gmMsgStat').textContent, user: [...document.querySelectorAll('#msgs > .msg.me')].at(-1)?.textContent || '' };
    });
  };

  await t.test('yalnız bağlı yerel modeller katılır: internetteki servis, “-cloud” model ve sahte yanıt listede yok; seçilmeyen yerel sunucu kendiliğinden katılmaz', async () => {
    gateway = true;
    await page.evaluate(([base, key]) => { const A = window.defterApp; Object.assign(A.CFG, { engine: 'openai', api: { base: base + '/v1', key, model: 'gemma-3-4b', provider: 'lmstudio' } }); A.saveCfg(); A.setEngine('openai', 'LM Studio · gemma-3-4b'); }, [LMSTUDIO, KEY]);
    await page.evaluate(() => window.defterGodmode.probeGateway({ force: true })); /* Class sunucusu şimdi açıldı */
    await send('godmode'); await page.waitForFunction(() => /Bağlı modeller \(1 tanesi katılır\)/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    let st = await lastText();
    assert.match(st, /LM Studio · gemma-3-4b/); assert.match(st, /Colibri · sunucu · colibri-1 · adını yazarsan katılır/); assert.match(st, /seçim: bağlı olanların hepsi/, 'eski sürümden kalan “gemini, groq” seçimi sayılmaz');
    assert.doesNotMatch(st, /Groq|Gemini|Mock|Demo|gpt-oss/i);
    gwModel = 'qwen2.5:3b'; await page.evaluate(() => window.defterGodmode.probeGateway({ force: true }));
    await send('godmode'); await page.waitForFunction(() => /Ollama · sunucu/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    st = await lastText(); assert.match(st, /Ollama · sunucu · qwen2\.5:3b · adını yazarsan katılır/); assert.doesNotMatch(st, /Groq|Gemini|Mock|Demo|gpt-oss/i);

    await ask('godmode: Işık hızı nedir?', '1 model — LM Studio (karşılaştırma için ikinci bir yerel model gerekir)');
    assert.doesNotMatch(await page.textContent('.ccAsk'), /Mock|Demo|Ollama|Colibri|Groq/, 'sahte ve seçilmemiş yerel sunucu katılmaz');
    const r = await run(1);
    assert.deepEqual(r.names, ['LM Studio']); assert.match(r.bodies[0], /299 792 km/); assert.match(r.stat, /1\/1 model yanıtladı/); assert.equal(gwChat.length, 0, 'Class sunucusuna sorulmadı');
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.gmMsgCard')].at(-1).querySelectorAll('.gmMobPills').length), 0, 'tek modelde sekme yok');
  });

  await t.test('“godmode: soru” → onay → gerçek modeller yan yana; anahtar yalnız kendi sunucusuna', async () => {
    await send('godmode modelleri: gemini, yerel, ollama, colibri');
    await page.waitForFunction(() => /Şu an katılacak: LM Studio, Ollama · sunucu, Colibri · sunucu\./.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    assert.match(await lastText(), /GodMode modelleri: Açık model, Ollama, Colibri\./); assert.match(await lastText(), /Tanınmayan: gemini\. Tanınanlar: yerel, ollama, lmstudio, colibri, hepsi\./);
    await ask('godmode: Işık hızı nedir?', '3 model — LM Studio, Ollama · sunucu, Colibri · sunucu');
    const ok = await run(3);
    assert.deepEqual(ok.names, ['LM Studio', 'Ollama · sunucu', 'Colibri · sunucu']); assert.match(ok.bodies[0], /299 792 km/); assert.match(ok.bodies[1], /ollama \(sunucu\): yaklaşık 300 000 km\/s/); assert.match(ok.bodies[2], /colibri \(sunucu\)/);
    assert.match(ok.stat, /3\/3 model yanıtladı · en hızlı: /); assert.equal(ok.det.length, 0);
    assert.deepEqual(gwChat.map((b) => [b.provider, b.model]).sort(), [['colibri', 'colibri-1'], ['ollama', 'qwen2.5:3b']]);
    assert.ok(lm.asked() >= 2 && lm.seen.filter((x) => /completions/.test(x.path)).every((x) => x.auth === 'Bearer ' + KEY), 'anahtar kendi sunucusuna gider');

    /* sunucu anahtarı artık kabul etmiyor: öteki modeller yine yanıtlar */
    lm.key = 'baska-anahtar'; await ask('godmode: Işık hızı nedir?', '3 model — LM Studio, Ollama · sunucu, Colibri · sunucu');
    const r = await run(3);
    assert.match(r.bodies[1], /300 000 km\/s/); assert.match(r.bodies[2], /300 000 km\/s/);
    assert.match(r.alert, /^LM Studio anahtarı eksik ya da yanlış/); assert.match(r.alert, /“sunucu anahtarı kaydet”/, 'hata kutusu gerçek çözümü söyler'); assert.match(r.alert, /“godmode modelleri: …”/);
    assert.doesNotMatch(r.alert, /HTTP|401|invalid api key/, 'ham kod ve İngilizce mesaj görünmez');
    assert.equal(r.det.length, 1); assert.equal(r.det[0].open, false); assert.match(r.det[0].text, /Teknik ayrıntı.*HTTP 401.*invalid api key/, 'ham mesaj katlı ayrıntıda durur');
    assert.doesNotMatch(r.bodies.join(' '), /Mock yap|mock/i);
    assert.match(r.stat, /2\/3 model yanıtladı/);
    assert.match(r.user, /godmode: Işık hızı nedir\?/);
    assert.ok(gwChat.length === 4 && !JSON.stringify(gwChat).includes(KEY), 'anahtar Class sunucusuna gönderilmez');
    const saved = await page.evaluate(async () => JSON.stringify(await window.defterApp.db.get('chat:' + window.defterApp.current().id)));
    assert.match(saved, /299 792 km/); assert.ok(!saved.includes(KEY), 'anahtar sohbet kaydına yazılmaz'); assert.ok(!(await page.evaluate(() => document.getElementById('msgs').innerHTML)).includes(KEY), 'anahtar ekranda görünmez');
    let o = await page.evaluate(() => { const p = document.getElementById('panelChat'); return [p.scrollWidth - p.clientWidth, document.documentElement.scrollWidth - innerWidth]; });
    assert.ok(o[0] <= 0 && o[1] <= 0, `taşma yok (${o})`);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/godmode-${phone ? 'phone' : 'pc'}.png` }).catch(() => {});
    lm.key = KEY;
  });

  await t.test('“godmode modelleri: ollama” ve “godmode aç / kapat”', async () => {
    await send('godmode modelleri: ollama');
    await page.waitForFunction(() => /GodMode modelleri: Ollama\./.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    assert.match(await lastText(), /Şu an katılacak: Ollama · sunucu\./);
    await send('godmode aç');
    await page.waitForSelector('.ccAsk .ccTitle');
    await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction(() => /GodMode açıldı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    assert.match(await page.getAttribute('#q', 'placeholder'), /GodMode açık/);
    const before = gwChat.length, direct = lm.asked();
    await send('Su kaç derecede kaynar?');
    await page.waitForFunction(() => { const c = [...document.querySelectorAll('.gmMsgCard')].at(-1); return c && c.querySelectorAll('.gmPaneCard').length === 1 && !c.querySelector('.gmSpin'); });
    await idle();
    assert.equal(gwChat.length, before + 1); assert.equal(lm.asked(), direct, 'seçilmeyen modele sorulmaz');
    assert.match(gwChat.at(-1).messages.at(-1).content, /Su kaç derecede kaynar\?/);
    await send('godmode kapat');
    await page.waitForFunction(() => /GodMode kapatıldı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    assert.doesNotMatch(await page.getAttribute('#q', 'placeholder'), /GodMode/);
    await send('godmode modelleri: hepsi');
    await page.waitForFunction(() => /bağlı olanların hepsi/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
  });

  await t.test('M3U denetimi onay kartıyla başlar (kendiliğinden ağa çıkmaz)', async () => {
    let hits = 0;
    await ctx.route('https://example.com/**', (r) => { hits++; r.fulfill({ status: 200, body: '#EXTM3U\n#EXTINF:-1,Deneme\nhttps://example.com/a.m3u8\n' }); });
    await send('m3u kontrol et https://example.com/liste.m3u');
    await page.waitForSelector('.ccAsk .ccTitle');
    assert.match(await page.textContent('.ccAsk .ccTitle'), /M3U kontrol ajanını çağırayım mı\?/);
    await page.waitForFunction(() => /tarayıcı/.test(document.querySelector('.ccAsk .ccWho')?.textContent || ''));
    assert.equal(hits, 0, 'onaydan önce istek yok');
    assert.equal(await page.locator('.m3uCard').count(), 0);
    await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForSelector('.m3uCard');
    await page.waitForFunction(() => /yayın hakkına sahip/.test(document.querySelector('.m3uCard')?.textContent || ''));
    await page.waitForFunction(() => !/Taranıyor/.test(document.querySelector('.m3uCard')?.textContent || ''), null, { timeout: 20000 });
    assert.ok(hits >= 1, 'onaydan sonra liste indirildi');
  });

  assert.deepEqual(errors, [], 'sayfa / konsol hatası olmamalı');
});
