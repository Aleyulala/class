/* GodMode yalnız yazıyla (smol-ai/godmode fikri): uçtan uca, gerçek tarayıcı; ağa çıkılmaz (sağlayıcılar ve sunucu taklit).
   Çalıştırma:  node --test tests/e2e/godmode.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/godmode.e2e.mjs
   - Modeller ekranında ve model penceresinde GodMode yok
   - "godmode: soru" önce onay kartı; yalnız gerçekten bağlı modeller katılır (Demo / sahte mock katılmaz)
   - anahtarlar yalnız kendi sağlayıcısına gider, sunucuya gönderilmez; hata kutusunda gerçek çözüm yazar
   - "godmode modelleri: …", "godmode aç" / "godmode kapat"
   - M3U denetimi de önce onay kartıyla sorulur */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const sse = (text) => ({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n` });

test('GodMode yazıyla: onay kartı, gerçek modeller, sahte yanıt yok', { skip: !pw && 'playwright yok', timeout: 150000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  const seen = { gemini: [], openrouter: 0, gwChat: [] };
  let gateway = false;
  await ctx.route('**/api/**', (r) => r.abort());
  await ctx.route('**/api/godmode/providers', (r) => (gateway
    ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, mockEnabled: true, deepgram: { configured: false }, providers: [
      { id: 'groq', label: 'Groq', tier: 'cloud', defaultModel: 'llama-3.3-70b-versatile', configured: true },
      { id: 'ollama', label: 'Ollama (Yerel Sunucu)', tier: 'local-server', defaultModel: 'qwen2.5:3b', configured: true },
      { id: 'mock', label: 'Demo / Çevrimdışı Mock', tier: 'mock', defaultModel: 'mock-tr-v1', configured: true }] }) })
    : r.fulfill({ status: 404, body: 'yok' })));
  await ctx.route('**/api/godmode/chat', async (r) => { seen.gwChat.push(r.request().postData() || ''); await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, text: 'Groq (sunucu): yaklaşık 300 000 km/s.', model: 'llama-3.3-70b-versatile' }) }); });
  await ctx.route('https://generativelanguage.googleapis.com/**', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } });
    seen.gemini.push({ auth: r.request().headers().authorization, body: r.request().postData() || '' });
    return r.fulfill(sse('Gemini: ışık hızı saniyede yaklaşık 299 792 km.'));
  });
  await ctx.route('https://openrouter.ai/**', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } });
    seen.openrouter++;
    return r.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ error: { message: 'No auth credentials found' } }) });
  });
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

  await t.test('“godmode: soru” → onay → gerçek modeller yan yana; anahtar yalnız kendi sağlayıcısına', async () => {
    gateway = true;
    await page.evaluate(() => { const C = window.defterApp.CFG; C.apiKeys = { gemini: 'test-gemini-key', openrouter: 'test-or-key' }; window.defterApp.saveCfg(); });
    await page.evaluate(() => window.defterGodmode.probeGateway({ force: true })); /* yerel sunucu şimdi açıldı */
    await send('godmode: Işık hızı nedir?');
    await page.waitForSelector('.ccAsk .ccTitle');
    await page.waitForFunction(() => /3 model — Gemini, OpenRouter, Groq · sunucu/.test(document.querySelector('.ccAsk .ccWho')?.textContent || ''));
    assert.doesNotMatch(await page.textContent('.ccAsk'), /Mock|Demo|Ollama/, 'sahte ve seçilmemiş yerel sunucu katılmaz');
    await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction(() => { const c = [...document.querySelectorAll('.gmMsgCard')].at(-1); return c && c.querySelectorAll('.gmPaneCard').length === 3 && !c.querySelector('.gmSpin'); });
    await idle();
    const r = await page.evaluate(() => {
      const c = [...document.querySelectorAll('.gmMsgCard')].at(-1);
      return { names: [...c.querySelectorAll('.gmPaneTitle b')].map((x) => x.textContent), bodies: [...c.querySelectorAll('.gmPaneCardBody')].map((x) => x.textContent), alert: [...c.querySelectorAll('.gmPaneAlert > b, .gmPaneAlert > p')].map((x) => x.textContent).join(' '), det: [...c.querySelectorAll('.gmPaneCardBody .mErrDet')].map((x) => ({ open: x.open, text: x.textContent })),
        stat: c.querySelector('.gmMsgStat').textContent, user: [...document.querySelectorAll('#msgs > .msg.me')].at(-1)?.textContent || '' };
    });
    assert.deepEqual(r.names, ['Gemini', 'OpenRouter', 'Groq · sunucu']);
    assert.match(r.bodies[0], /299 792 km/); assert.match(r.bodies[2], /300 000 km\/s/);
    assert.match(r.alert, /^OpenRouter anahtarı geçersiz/); assert.match(r.alert, /openrouter anahtarımı kaydet/, 'hata kutusu gerçek çözümü söyler');
    assert.doesNotMatch(r.alert, /HTTP|401|No auth/, 'ham kod ve İngilizce mesaj görünmez');
    assert.equal(r.det.length, 1); assert.equal(r.det[0].open, false); assert.match(r.det[0].text, /Teknik ayrıntı.*HTTP 401.*No auth credentials found/, 'ham mesaj katlı ayrıntıda durur');
    assert.doesNotMatch(r.bodies.join(' '), /Mock yap|mock/i);
    assert.match(r.stat, /2\/3 model yanıtladı/);
    assert.match(r.user, /godmode: Işık hızı nedir\?/);
    assert.equal(seen.gemini.at(-1).auth, 'Bearer test-gemini-key');
    assert.equal(seen.openrouter, 1);
    assert.ok(seen.gwChat.length >= 1 && seen.gwChat.every((b) => !/test-gemini-key|test-or-key/.test(b)), 'anahtarlar sunucuya gönderilmez');
    const saved = await page.evaluate(async () => JSON.stringify(await window.defterApp.db.get('chat:' + window.defterApp.current().id)));
    assert.doesNotMatch(saved, /test-gemini-key|test-or-key/, 'anahtar sohbet kaydına yazılmaz');
    let o = await page.evaluate(() => { const p = document.getElementById('panelChat'); return [p.scrollWidth - p.clientWidth, document.documentElement.scrollWidth - innerWidth]; });
    assert.ok(o[0] <= 0 && o[1] <= 0, `taşma yok (${o})`);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/godmode-${phone ? 'phone' : 'pc'}.png` }).catch(() => {});
  });

  await t.test('“godmode modelleri: gemini” ve “godmode aç / kapat”', async () => {
    await send('godmode modelleri: gemini');
    await page.waitForFunction(() => /GodMode modelleri: Gemini/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    assert.match(await lastText(), /Şu an katılacak: Gemini\./);
    await send('godmode aç');
    await page.waitForSelector('.ccAsk .ccTitle');
    await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction(() => /GodMode açıldı/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.textContent || ''));
    assert.match(await page.getAttribute('#q', 'placeholder'), /GodMode açık/);
    const before = seen.gemini.length;
    await send('Su kaç derecede kaynar?');
    await page.waitForFunction(() => { const c = [...document.querySelectorAll('.gmMsgCard')].at(-1); return c && c.querySelectorAll('.gmPaneCard').length === 1 && !c.querySelector('.gmSpin'); });
    await idle();
    assert.equal(seen.gemini.length, before + 1);
    assert.match(seen.gemini.at(-1).body, /Su kaç derecede kaynar\?/);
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
