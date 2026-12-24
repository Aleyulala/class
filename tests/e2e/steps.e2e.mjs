/* Sohbet kartları adım adım: tek soru, cevap ✓ satırı, sıradaki soru. Uçtan uca, gerçek tarayıcı; ağ TEST TAKLİDİ (dışarı çıkılmaz).
   Çalıştırma:  node --test tests/e2e/steps.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/steps.e2e.mjs
   - ajan onayı: 1) "çağırayım mı?" 2) iki taraf da hazırsa "kim yapsın?" — numara ya da adla cevap
   - API anahtarı: sağlayıcı → anahtar (sohbet kutusuna yapıştırılır, sohbette görünmez) → "sohbet de onunla mı?"
   - OmniRoute: nerede → izin (CORS) → sistem → başlatma komutu → bağlantı → model → deneme (503 → sağlayıcı bağla) → sohbet → OpenCode */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const GKEY = 'AIzaTEST_not_a_real_key_000000000000';
const QKEY = 'gsk_TESTabcdefghijklmnopqrstuvwxyz0123';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const reply = (text, extra = {}) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json', ...extra }, body: JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] }) });

test('Sohbet kartları adım adım', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  /* sohbet: Ollama (bu bilgisayarda → ajan hazır); Gemini anahtarı kayıtlı (→ yapay zekâ hazırlanabilir) */
  await ctx.addInitScript((k) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ askFirst: true, engine: 'openai', api: { base: 'http://localhost:11434/v1', key: '', model: 'gemma3:1b', provider: 'ollama' }, apiKeys: { gemini: k } })); }, GKEY);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const seen = { ollama: [], gemini: [], groq: 0, omniChat: [] };
  await ctx.route('http://localhost:11434/**', (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS }); seen.ollama.push(r.request().url()); return r.fulfill(reply('Yerel cevap')); });
  await ctx.route('https://generativelanguage.googleapis.com/**', (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS }); seen.gemini.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill(reply('## 1. Yönetici sentezi\n- Deneme [1].')); });
  await ctx.route('https://api.groq.com/**', (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS }); seen.groq++; return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ data: [{ id: 'llama-3.1-8b-instant' }] }) }); });
  /* OmniRoute taklidi: önce Class'a CORS izni yok (API okunamaz, sunucu açık), sonra var; deneme mesajı önce 503 (sağlayıcı bağlı değil), sonra cevap */
  const omni = { cors: false, chat503: true };
  await ctx.route('http://localhost:20128/**', (r) => {
    const req = r.request(); const u = new URL(req.url()); const H = omni.cors ? { 'access-control-allow-origin': base, 'access-control-allow-headers': 'Content-Type, Authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS', vary: 'Origin' } : {};
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    /* izin yokken tarayıcı API cevabını okuyamaz (fetch TypeError ile düşer); Playwright'ın taklit cevabı CORS denetiminden geçtiği için bu durum doğrudan kurulur */
    if (!omni.cors && u.pathname.startsWith('/v1/')) return r.abort('failed');
    if (u.pathname === '/v1/models') return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ object: 'list', data: [{ id: 'auto' }, { id: 'gemini/gemini-3.5-flash' }] }) });
    if (u.pathname === '/v1/chat/completions') {
      seen.omniChat.push(JSON.parse(req.postData() || '{}'));
      if (omni.chat503) return r.fulfill({ status: 503, headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ error: { message: 'No connected provider for auto' } }) });
      return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content: 'Merhaba, OmniRoute buradan cevap veriyor.' }, finish_reason: 'stop' }] }) });
    }
    return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'text/html' }, body: '<!DOCTYPE html><title>OmniRoute</title>' });
  });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS|Access-Control|net::ERR|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Adım adım', quiet: true })); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  await page.setInputFiles('#fileInput', [{ name: 'not.txt', mimeType: 'text/plain', buffer: Buffer.from('Fotosentez: bitkiler ışıkla glikoz üretir.') }]);
  await page.waitForFunction(() => document.querySelectorAll('#srcList > li').length === 1);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const say = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const title = (sel) => page.locator(`${sel} .ccTitle`).last().innerText().catch(() => '');
  const waitTitle = (sel, re) => page.waitForFunction(([s, src]) => new RegExp(src).test([...document.querySelectorAll(`${s} .ccTitle`)].at(-1)?.textContent || ''), [sel, re.source], { timeout: 15000 });
  const doneLines = (sel) => page.$$eval(`${sel} .ccDone li`, (a) => a.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  const shot = async (name, sel) => { if (!SHOTS) return; await page.waitForTimeout(300); const c = page.locator(sel).last(); await c.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'telefon' : 'pc'}.png` }); };
  const cfg = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));

  await t.test('ajan onayı: önce "çağırayım mı?", sonra "kim yapsın?" — cevaplar ✓ satırına döner', async () => {
    await say('Google TV için bilgi sistemi çıkar');
    await waitTitle('.ccAsk', /Bilgi sistemi ajanını çağırayım mı\?/);
    assert.equal(await page.locator('.ccAsk .ccOpt').count(), 2, 'tek soru, iki seçenek');
    await page.waitForFunction(() => /ikisi de hazır/.test(document.querySelector('.ccAsk .ccWho')?.textContent || ''));
    assert.match(await page.textContent('.ccAsk .ccQuote'), /Google TV için bilgi sistemi çıkar/);
    await shot('adim-1-onay', '.ccAsk');
    await say('1');
    await waitTitle('.ccAsk', /Bilgi sistemi işini kim yapsın: ajan mı, yapay zekâ mı\?/);
    assert.deepEqual(await doneLines('.ccAsk'), ['Onay: Tamam']);
    const opts = await page.$$eval('.ccAsk .ccOpt b', (a) => a.map((x) => x.firstChild.textContent));
    assert.deepEqual(opts, ['Ajan', 'Yapay zekâ', 'Hayır, sohbet et']);
    assert.equal(await page.locator('.ccAsk .ccOpt.rec').count(), 1, 'önerilen işaretli');
    assert.equal(await page.locator('.ccAsk button:has-text("Tamam")').count(), 0, 'ikinci soruda "Tamam" düğmesi yok');
    await shot('adim-2-kim-yapsin', '.ccAsk');
    await say('yapay zekâ');
    await page.waitForFunction(() => !document.querySelector('.ccAsk'), null, { timeout: 15000 });
    await page.waitForFunction(() => /Yönetici sentezi/.test(document.querySelector('#msgs').innerText), null, { timeout: 15000 });
    assert.ok(seen.gemini.length >= 1, 'iş yapay zekâya (Gemini) gitti');
    const c = await cfg(); assert.equal(c.api.provider, 'gemini'); assert.ok(Object.values(c.route || {}).includes('ai'), 'seçim hatırlanır');
  });

  await t.test('API anahtarı: sağlayıcı → anahtar (sohbette görünmez) → sohbet de onunla mı?', async () => {
    await say('api anahtarımı kaydet');
    await waitTitle('.ccKey', /Hangi sağlayıcının anahtarını kaydedelim\?/);
    await say('groq');
    await waitTitle('.ccKey', /Groq anahtarını yapıştır/);
    assert.deepEqual(await doneLines('.ccKey'), ['Sağlayıcı: Groq']);
    await shot('adim-3-anahtar', '.ccKey');
    await say(QKEY); /* anahtar sohbet kutusuna yapıştırıldı */
    await waitTitle('.ccKey', /Sohbet de Groq ile çalışsın mı\?/);
    assert.equal(await page.inputValue('#q'), '', 'kutu boşaldı');
    assert.doesNotMatch(await page.textContent('#msgs'), new RegExp(QKEY), 'anahtar sohbette görünmez');
    assert.deepEqual(await doneLines('.ccKey'), ['Sağlayıcı: Groq', 'Groq anahtarı: •••• (sohbete yazılmadı)']);
    await say('hayır');
    await page.waitForFunction(() => /Groq anahtarı kaydedildi/.test(document.querySelector('#msgs').innerText), null, { timeout: 15000 });
    assert.equal(await page.locator('.ccKey .ccOpt').count(), 0, 'kart sonuç mesajına döndü');
    const txt = await page.textContent('#msgs');
    assert.match(txt, /Sohbet: Hayır ✓/); assert.match(txt, /Anahtar doğrulandı: 1 model/);
    assert.match(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), /Groq anahtarı kaydedildi[\s\S]*Sağlayıcı: Groq ✓/, 'sonuç başlığı üstte, adımlar altında');
    const c = await cfg(); assert.equal(c.apiKeys.groq, QKEY); assert.equal(c.api.provider, 'gemini', 'sohbet değişmedi');
    const saved = await page.evaluate(async () => JSON.stringify(await window.defterApp.db.get('chat:' + window.defterApp.current().id)) + JSON.stringify(localStorage));
    assert.match(saved, /Groq anahtarı kaydedildi/, 'sonuç kaydedildi');
    assert.equal(saved.split(QKEY).length - 1, 1, 'anahtar yalnız ayarlarda (class-cfg), sohbet kaydında yok');
  });

  await t.test('OmniRoute: izin yok → başlatma komutu → bağlantı → model → 503 → sağlayıcı → sohbet → OpenCode', async () => {
    await say('omniroute kur');
    await waitTitle('.ccOmni', /OmniRoute nerede çalışıyor\?/);
    await page.waitForFunction(() => /izin vermiyor/.test(document.querySelector('.ccOmni .ccOpt')?.textContent || ''), null, { timeout: 10000 });
    await shot('omni-1-nerede', '.ccOmni');
    await say('1');
    await waitTitle('.ccOmni', /OmniRoute açık ama Class’a izin vermiyor/);
    await say('1');
    await waitTitle('.ccOmni', /hangi sistem var\?/);
    await say('fedora');
    await waitTitle('.ccOmni', /OmniRoute’u başlat/);
    const cmd = await page.textContent('.ccOmni .ccCmd pre');
    assert.ok(cmd.startsWith(`CORS_ALLOWED_ORIGINS="${base}" REQUIRE_API_KEY=false nohup omniroute > ~/omniroute.log 2>&1 &`), cmd);
    await shot('omni-2-baslat', '.ccOmni');
    omni.cors = true; /* kullanıcı komutla yeniden başlattı */
    await say('başlattım');
    await waitTitle('.ccOmni', /Sohbette hangi model kullanılsın\?/);
    assert.match(await page.textContent('.ccOmni .ccWho'), /2 model görünüyor/);
    await say('1');
    await waitTitle('.ccOmni', /OmniRoute’ta bağlı sağlayıcı yok/);
    assert.equal(seen.omniChat.at(-1).model, 'auto');
    await shot('omni-3-saglayici', '.ccOmni');
    omni.chat503 = false;
    await say('dene');
    await waitTitle('.ccOmni', /Sohbet OmniRoute ile çalışsın mı\?/);
    await say('evet');
    await waitTitle('.ccOmni', /OpenCode’u da OmniRoute’a bağlayalım mı\?/);
    await say('evet');
    await waitTitle('.ccOmni', /OpenCode’u bağla/);
    assert.match(await page.textContent('.ccOmni .ccCmds'), /@omniroute\/opencode-plugin/);
    await say('bitti');
    await page.waitForFunction(() => /OmniRoute hazır/.test(document.querySelector('#msgs').innerText), null, { timeout: 15000 });
    const txt = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1).innerText);
    for (const l of ['Nerede: Bu bilgisayarda kurulu ✓', 'Sistem: Fedora ✓', 'Başlatma: başlatıldı ✓', 'Model: auto ✓', 'Sohbet: Evet ✓']) assert.ok(txt.includes(l), l + ' / ' + txt);
    assert.match(txt, /Deneme cevabı: “Merhaba, OmniRoute buradan cevap veriyor\.”/);
    await shot('omni-4-hazir', '#msgs > .msg:last-child');
    const c = await cfg(); assert.deepEqual([c.api.provider, c.api.base, c.api.model], ['omniroute', 'http://localhost:20128/v1', 'auto']);
    /* sohbet artık OmniRoute'tan */
    const n = seen.omniChat.length;
    await say('Merhaba, nasılsın?');
    await page.waitForFunction(() => /OmniRoute buradan cevap veriyor/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), null, { timeout: 15000 });
    assert.ok(seen.omniChat.length > n && seen.omniChat.at(-1).model === 'auto');
  });

  await t.test('OmniRoute kurulu değil: sistem → kurulum komutları → hata yardımı → vazgeç', async () => {
    await say('omniroute kur');
    await waitTitle('.ccOmni', /OmniRoute nerede çalışıyor\?/);
    await say('henüz kurulu değil');
    await waitTitle('.ccOmni', /hangi sistem var\?/);
    await say('2');
    await waitTitle('.ccOmni', /Ubuntu \/ Debian \/ Mint · OmniRoute’u kur/);
    const cmds = await page.$$eval('.ccOmni .ccCmd pre', (a) => a.map((x) => x.textContent).join('\n'));
    assert.match(cmds, /setup_24\.x/); assert.match(cmds, /npm install -g omniroute/); assert.doesNotMatch(cmds, /sudo npm/);
    assert.equal(await page.locator('.ccOmni .ccCmd button').count(), await page.locator('.ccOmni .ccCmd pre').count(), 'her komutun Kopyala düğmesi var');
    await page.locator('.ccOmni .ccCmd button').first().click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /nodesource/);
    await shot('omni-5-kurulum', '.ccOmni');
    await say('hata aldım');
    await waitTitle('.ccOmni', /Hangi hata\?/);
    assert.match(await page.textContent('.ccOmni .ccHelp'), /EACCES/);
    await say('vazgeç');
    await page.waitForFunction(() => !document.querySelector('.ccOmni .ccOpt'));
    const over = await page.evaluate(() => [...document.querySelectorAll('#msgs .ccCmd pre, #msgs .ccCard')].filter((e) => e.scrollWidth > e.clientWidth + 1).length);
    assert.equal(over, 0, 'yatay taşma yok');
    assert.deepEqual(errs, []);
  });
});
