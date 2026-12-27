/* Tarayıcı ajanı (agent-browser) uçtan uca: gerçek Class arayüzü (Chromium), sohbetten tarayıcı komutları.
   Çalıştırma:  node --test tests/e2e/browser.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/browser.e2e.mjs
   Varsayılan: /api/browser/* sahte köprüdür (deneme sayfasını taklit eder; hata metinleri gerçek köprünün trError'ı).
   Gerçek motorla:  CLASS_AGENT_BROWSER=/yol/agent-browser.js node --test tests/e2e/browser.e2e.mjs
     → /api/browser/* istekleri testin içinde scripts/server/browser.cjs köprüsüne gider; o da gerçek agent-browser + Chrome ile
       tests/e2e/fixtures/abpage.html sayfasını açar, tıklar, yazar, ekran görüntüsü alır.
   Dil modeli her iki durumda da sahtedir (tarayıcı görevi adımları sırayla verilir; numaraları sayfa listesinden okur). */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pw, serve, appContext, guard } from './helpers.mjs';

const require = createRequire(import.meta.url);
const { createBrowser, trError } = require('../../scripts/server/browser.cjs');
const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const REAL = !!process.env.CLASS_AGENT_BROWSER;
const FIX = fileURLToPath(new URL('./fixtures/', import.meta.url));
const sse = (text) => ({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n` });

/* deneme sayfalarını sunan küçük sunucu (gerçek motor bunları açar; sahte köprü yalnız adresini kullanır) */
function fixtures() {
  const srv = http.createServer(async (req, res) => {
    const name = path.basename(new URL(req.url, 'http://x').pathname) || 'abpage.html';
    if (!/^abpage2?\.html$/.test(name)) { res.writeHead(404).end('yok'); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(await readFile(path.join(FIX, name)));
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

/* sahte köprü: deneme sayfasının agent-browser'daki gerçek öğe listesini taklit eder (numaralar gerçek çıktıdan) */
function fakeBridge(base, jpeg) {
  const S = { available: true, canInstall: false, installing: false, sessions: new Set(), calls: [] };
  const fresh = () => ({ at: 'p1', ad: '', pw: '', fruit: 'Elma', checked: false, out: '', hist: [] });
  const tabs = new Map();
  const P = (sid) => { if (!tabs.has(sid)) tabs.set(sid, fresh()); return tabs.get(sid); };
  const snap = (p) => (p.at === 'p1' ? [
    '- heading "Giriş" [level=1, ref=e1]',
    `- textbox "Ad" [ref=e5]${p.ad ? `: ${p.ad}` : ''}`,
    '- textbox "Parola" [ref=e6]',
    `- combobox "Meyve" [expanded=false, ref=e7]: ${p.fruit}`,
    `  - option "Elma" [${p.fruit === 'Elma' ? 'selected, ' : ''}ref=e8]`,
    `  - option "Armut" [${p.fruit === 'Armut' ? 'selected, ' : ''}ref=e9]`,
    `- checkbox "Bülten" [checked=${p.checked}, ref=e2]`,
    '- button "Selamla" [ref=e3]',
    '- link "İkinci sayfa" [ref=e4]',
  ] : ['- heading "İkinci sayfa" [level=1, ref=e1]', '- link "Geri dön" [ref=e2]']).join('\n');
  const REFS = { p1: { e1: ['heading', 'Giriş'], e2: ['checkbox', 'Bülten'], e3: ['button', 'Selamla'], e4: ['link', 'İkinci sayfa'], e5: ['textbox', 'Ad'], e6: ['textbox', 'Parola'], e7: ['combobox', 'Meyve'], e8: ['option', 'Elma'], e9: ['option', 'Armut'] }, p2: { e1: ['heading', 'İkinci sayfa'], e2: ['link', 'Geri dön'] } };
  const page = (p) => ({ title: p.at === 'p1' ? 'Deneme formu' : 'İkinci sayfa', url: `${base}/${p.at === 'p1' ? 'abpage.html' : 'abpage2.html'}`, snapshot: snap(p), truncated: false,
    refs: Object.fromEntries(Object.entries(REFS[p.at]).map(([k, [role, name]]) => [k, { role, name }])) });
  const shot = (o = {}) => ({ mime: 'image/jpeg', b64: jpeg.toString('base64'), bytes: jpeg.length, annotate: !!o.annotate, full: !!o.full });
  const bad = (action, raw) => { const t = trError(raw); return { ok: false, action, kind: t.kind, error: t.error, raw }; };
  const submit = (p) => { p.out = `Merhaba ${p.ad}${p.pw ? ' (parola alındı)' : ''}`; };
  function run(b) {
    S.calls.push(b);
    const sid = b.session; const p = P(sid); const a = b.action;
    if (a === 'screenshot') return { ok: true, action: a, shot: shot(b) };
    if (a === 'close') { tabs.delete(sid); return { ok: true, action: a, data: { closed: true } }; }
    if (a === 'open') { if (!/^https?:/.test(b.url)) return bad(a, 'Invalid URL'); p.hist.push(p.at); p.at = /abpage2/.test(b.url) ? 'p2' : 'p1'; }
    const R = REFS[p.at];
    if (b.ref && !R[b.ref]) return bad(a, `Unknown ref: ${b.ref}`);
    if (a === 'fill') { if (b.ref === 'e5') p.ad = b.text; else if (b.ref === 'e6') p.pw = b.text; }
    if (a === 'select') p.fruit = b.value;
    if (a === 'check') p.checked = true;
    if (a === 'uncheck') p.checked = false;
    if (a === 'click') { if (b.ref === 'e3') submit(p); else if (p.at === 'p1' && b.ref === 'e4') { p.hist.push('p1'); p.at = 'p2'; } else if (p.at === 'p2' && b.ref === 'e2') { p.hist.push('p2'); p.at = 'p1'; } }
    if (a === 'press' && b.key === 'Enter') submit(p);
    if (a === 'find') {
      const hit = Object.entries(R).find(([, [role, name]]) => (b.by === 'role' ? role === b.value && name === b.name : b.by === 'label' ? name === b.value : name === b.value));
      if (!hit) return bad(a, `Element not found: ${b.name || b.value}`);
      if (b.act === 'click' && hit[0] === 'e3' && p.at === 'p1') submit(p);
      if (b.act === 'fill' && hit[0] === 'e5') p.ad = b.text;
    }
    if (a === 'back' && p.hist.length) p.at = p.hist.pop();
    if (a === 'read') return { ok: true, action: a, data: { content: p.at === 'p1' ? `Giriş\nAd\nParola\nMeyve\nBülten\nSelamla\n${p.out}\nİkinci sayfa` : 'İkinci sayfa\nBu sayfada iletişim adresi: iletisim@ornek.test\nGeri dön', truncated: false } };
    const out = { ok: true, action: a, data: {}, page: page(p) };
    if (b.shot) out.shot = shot();
    return out;
  }
  return { S, run, status: () => (S.installing ? { ok: true, available: false, installing: true, installLog: ['added 1 package'] } : S.available ? { ok: true, available: true, version: '0.45.0', bin: 'agent-browser' } : { ok: true, available: false, canInstall: S.canInstall, reason: 'agent-browser bu bilgisayarda kurulu değil. “tarayıcı ajanını kur” yazarsan Class kendi klasörüne kurar.' }),
    install: () => { S.installing = true; setTimeout(() => { S.installing = false; S.available = true; }, 2000); return { ok: true, started: true }; } };
}

test('Tarayıcı ajanı: sohbetten sayfa aç, öğeler, yaz/seç/işaretle/tıkla, gizli alan, ekran görüntüsü, görev', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const fx = await fixtures(); t.after(() => fx.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const fxBase = `http://127.0.0.1:${fx.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());

  /* sahte köprünün ekran görüntüsü: deneme sayfasının gerçek JPEG'i */
  const shotPage = await guard(await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  await shotPage.goto(`${fxBase}/abpage.html`); const jpeg = await shotPage.screenshot({ type: 'jpeg', quality: 70 }); await shotPage.close();

  const fake = fakeBridge(fxBase, jpeg);
  const real = REAL ? createBrowser({ root: path.resolve(FIX, '../../..'), checkPublic: () => { throw new Error('Yerel ağ adresleri ajan için kapalı.'); } }) : null;
  if (real) t.after(() => real.closeAll());
  const runs = [];
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript(() => localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'http://localhost:8080/v1', key: 'test', model: 'test-agent' } })));
  const S = { server: false, llm: [], plan: [] };
  await ctx.route('**/api/**', async (r) => {
    const u = new URL(r.request().url()); const p = u.pathname;
    if (!S.server) return r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' });
    const json = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/api/health') return json({ ok: true, app: 'Class' });
    if (p === '/api/browser/status') return json(real ? await real.status({ refresh: u.searchParams.has('refresh') }) : fake.status());
    if (p === '/api/browser/install') return json(fake.install());
    if (p === '/api/browser/run') {
      const b = JSON.parse(r.request().postData() || '{}'); runs.push(b);
      return json(real ? (b.action === 'screenshot' ? await real.screenshot(b) : await real.run(b)) : fake.run(b));
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{"ok":false}' });
  });
  /* sahte dil modeli: sıradaki adımı verir; numarayı sayfa listesinden okur (gerçek motorda numaralar değişebilir) */
  await ctx.route('http://localhost:8080/**', async (r) => {
    if (/\/api\/tags$/.test(r.request().url())) return r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } });
    const body = JSON.parse(r.request().postData() || '{}'); S.llm.push(body);
    const user = body.messages.at(-1).content;
    const ref = (role, name) => (user.match(new RegExp(`${role} "${name}"[^\\n]*?ref=(e\\d+)`)) || [])[1] || 'e0';
    const step = S.plan.shift();
    await r.fulfill(sse(typeof step === 'function' ? step(ref, user) : step || '{"action":"done","answer":"Bitti."}'));
  });

  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterHub?.refreshServer);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Tarayıcı' }));
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  const send = async (text) => { if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const lastText = () => page.evaluate(() => [...document.querySelectorAll('#msgs .msg:not(.me) .mBd')].at(-1)?.innerText || '');
  const waitLast = (rx, timeout = 30000) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs .msg:not(.me) .mBd')].at(-1)?.innerText || ''), rx.source, { timeout });
  const card = () => page.locator('#msgs .abCard:not(.old)').last();
  const chipBy = (name) => card().locator('.abChip', { has: page.locator('.abNm', { hasText: new RegExp(`^${name}$`) }) }).first();
  const idle = () => page.waitForFunction(() => !document.querySelector('#msgs .mLiveSec'), null, { timeout: 30000 }).catch(() => {});
  const nCards = () => page.locator('#msgs .abCard').count();
  const newCard = async (n0) => { await page.waitForFunction((n) => document.querySelectorAll('#msgs .abCard').length > n && !document.querySelector('#msgs .msg[data-mid] .mLiveSec'), n0, { timeout: 30000 }); };

  await t.test('yerel sunucu yokken: dürüst mesaj, sahte sayfa yok', async () => {
    await send(`tarayıcıda aç ${fxBase}/abpage.html`);
    await waitLast(/Class sunucusu gerekiyor/);
    assert.equal(await page.locator('#msgs .abCard').count(), 0);
    assert.equal(runs.length, 0);
  });

  await t.test('yardım: komut listesi', async () => {
    S.server = true; await page.evaluate(() => window.defterHub.refreshServer());
    await send('tarayıcı ajanı');
    await waitLast(/Tarayıcı ajanı.*gerçek bir tarayıcıyı/s);
    const tx = await lastText();
    for (const c of ['tarayıcıda aç example.com', 'e3’e tıkla', 'ekran görüntüsü al', 'tarayıcı görevi:', 'tarayıcıyı kapat']) assert.ok(tx.includes(c), c);
  });

  await t.test('sayfa aç: başlık, adres, ekran görüntüsü, gruplu öğe çipleri', async () => {
    const t0 = Date.now();
    await send(`tarayıcıda aç ${fxBase}/abpage.html`);
    await page.waitForSelector('#msgs .abCard .abHd', { timeout: 45000 });
    const ms = Date.now() - t0;
    const c = await card().evaluate((n) => ({ title: n.querySelector('.abHdT b')?.textContent, url: n.querySelector('.abUrl')?.textContent, rel: n.querySelector('a.abUrl')?.rel,
      img: !!n.querySelector('img'), groups: [...n.querySelectorAll('.abGT')].map((g) => g.textContent), chips: [...n.querySelectorAll('.abChip')].map((x) => x.querySelector('.abNm').textContent) }));
    assert.equal(c.title, 'Deneme formu');
    assert.equal(c.url, `${fxBase}/abpage.html`);
    assert.equal(c.rel, 'noopener noreferrer');
    assert.ok(c.img, 'ekran görüntüsü kartta');
    assert.deepEqual(c.groups, ['Bağlantılar · 1', 'Düğmeler · 1', 'Alanlar · 4']);
    for (const n of ['İkinci sayfa', 'Selamla', 'Ad', 'Parola', 'Meyve', 'Bülten']) assert.ok(c.chips.includes(n), n);
    const open = runs.find((b) => b.action === 'open');
    assert.equal(open.guard, 'user'); assert.equal(open.shot, true); assert.match(open.session, /^ab-/);
    await page.waitForFunction(() => document.querySelector('#msgs .abCard img')?.naturalWidth > 100);
    t.diagnostic(`sayfa açılışı (arayüzden karta): ${ms} ms${REAL ? ' — gerçek agent-browser' : ' — sahte köprü'}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tarayici-kart-${phone ? 'telefon' : 'pc'}.png` });
  });

  await t.test('çipten yaz: “Ad” alanına Ayşe', async () => {
    const n0 = await nCards();
    await chipBy('Ad').click();
    const inp = card().locator('.abForm .abIn');
    assert.equal(await inp.getAttribute('type'), 'text');
    await inp.fill('Ayşe'); await inp.press('Enter');
    await newCard(n0);
    assert.match(await lastText(), /✓ e\d+ \(“Ad” yazı alanı\) alanına “Ayşe” yazıldı/);
    const b = runs.at(-1); assert.equal(b.action, 'fill'); assert.equal(b.text, 'Ayşe');
  });

  await t.test('gizli alan: parola kutusu, değer sohbete ve kayda yazılmaz', async () => {
    const n0 = await nCards();
    await chipBy('Parola').click();
    const inp = card().locator('.abForm .abIn');
    assert.equal(await inp.getAttribute('type'), 'password');
    assert.match(await card().locator('.abForm').innerText(), /sohbete, geçmişe ve dil modeline yazılmaz/);
    await inp.fill('Gizli-123'); await inp.press('Enter');
    await newCard(n0);
    assert.match(await lastText(), /alanına •••• yazıldı/);
    assert.equal(runs.at(-1).text, 'Gizli-123', 'değer yalnız tarayıcıya gitti');
    await idle();
    const leak = await page.evaluate(async () => {
      const inDom = document.body.innerText.includes('Gizli-123');
      /* cihaza kaydedilen sohbet (IndexedDB 'defter' → kv → chat:<defter>) */
      const saved = await new Promise((res) => { const r = indexedDB.open('defter'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').getAll(); q.onsuccess = () => res(JSON.stringify(q.result.filter((x) => /^chat:/.test(x.key)))); q.onerror = () => res(''); }; r.onerror = () => res(''); });
      return { inDom, inSaved: saved.includes('Gizli-123'), savedOk: saved.length > 2 };
    });
    assert.equal(leak.inDom, false);
    if (leak.savedOk) assert.equal(leak.inSaved, false);
  });

  await t.test('açılır listeden seç, onay kutusunu işaretle', async () => {
    let n0 = await nCards();
    await chipBy('Meyve').click();
    await card().locator('.abOpts button', { hasText: 'Armut' }).click();
    await newCard(n0);
    assert.match(await lastText(), /→ “Armut” seçildi/);
    n0 = await nCards();
    await chipBy('Bülten').click();
    await newCard(n0);
    assert.match(await lastText(), /“Bülten” onay kutusu\) işaretlendi/);
    assert.ok(await chipBy('Bülten').evaluate((n) => n.classList.contains('on')), 'işaretli çip vurgulu');
  });

  await t.test('yazıyla tıkla (düğme adıyla) ve sayfayı oku → Kaynaklara ekle', async () => {
    const n0 = await nCards();
    await send('Selamla düğmesine tıkla');
    await newCard(n0);
    assert.match(await lastText(), /“Selamla” bulundu ve tıklandı|“Selamla” düğme\) tıklandı/);
    await send('sayfayı oku');
    await waitLast(/Sayfanın yazısı/);
    assert.match(await lastText(), /Merhaba Ayşe \(parola alındı\)/);
    assert.equal(await page.locator('#msgs .msg:not(.me)').last().locator('.offerRow button', { hasText: 'Kaynaklara ekle' }).count(), 1);
  });

  await t.test('numaralı ekran görüntüsü vitrinde açılır', async () => {
    await send('numaralı ekran görüntüsü al');
    await waitLast(/Numaralı ekran görüntüsü · Deneme formu · \d+ KB/);
    const last = page.locator('#msgs .msg:not(.me)').last();
    await page.waitForFunction(() => [...document.querySelectorAll('#msgs .msg:not(.me)')].at(-1)?.querySelector('img')?.naturalWidth > 100);
    assert.equal(runs.at(-1).action, 'screenshot'); assert.equal(runs.at(-1).annotate, true);
    await last.locator('img').first().click();
    await page.waitForSelector('.iz:not([hidden]) .iz-simdi img', { timeout: 15000 });
    assert.ok(await page.locator('.iz:not([hidden]) .iz-simdi img').first().evaluate((i) => i.naturalWidth > 100), 'vitrinde resim');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.iz:not([hidden])'), null, { timeout: 5000 }).catch(() => {});
  });

  await t.test('bağlantı çipi yeni sayfaya gider; eski kart kilitlenir; geri git', async () => {
    let n0 = await nCards();
    await chipBy('İkinci sayfa').click();
    await newCard(n0);
    assert.equal(await card().locator('.abHdT b').textContent(), 'İkinci sayfa');
    const old = page.locator('#msgs .abCard.old').first();
    assert.ok(await old.count());
    assert.ok(await old.locator('.abChip').first().isDisabled(), 'eski kartın çipleri kapalı');
    assert.equal(await old.locator('.abAct').count(), 0);
    n0 = await nCards();
    await send('geri git');
    await newCard(n0);
    assert.equal(await card().locator('.abHdT b').textContent(), 'Deneme formu');
  });

  await t.test('olmayan numara: anlaşılır hata ve güncel liste', async () => {
    const n0 = await nCards();
    await send('e999’a tıkla');
    await newCard(n0);
    const tx = await lastText();
    assert.match(tx, /e999: Bu numaralı öğe artık sayfada yok/); assert.match(tx, /Güncel liste aşağıda/);
    assert.equal((tx.match(/artık sayfada yok/g) || []).length, 1, 'hata bir kez yazılır');
    assert.doesNotMatch(tx, /Unknown ref/, 'ham İngilizce hata gösterilmez');
  });

  await t.test('tarayıcı görevi: model sürer, Enter için izin ister, cevapla biter', async () => {
    const llm0 = S.llm.length;
    S.plan = [
      (ref) => JSON.stringify({ action: 'fill', ref: ref('textbox', 'Ad'), text: 'Veli' }),
      (ref) => JSON.stringify({ action: 'fill', ref: ref('textbox', 'Parola'), text: 'deneme' }),
      '{"action":"press","key":"Enter"}',
      (ref) => JSON.stringify({ action: 'click', ref: ref('link', 'İkinci sayfa') }),
      '{"action":"read"}',
      '{"action":"done","answer":"İletişim adresi: iletisim@ornek.test"}',
    ];
    await send(`tarayıcı görevi: ${fxBase}/abpage.html’da adı Veli yazıp gönder, sonra ikinci sayfadaki iletişim adresini bul`);
    await page.waitForSelector('.ccAsk .ccTitle'); assert.match(await page.locator('.ccAsk .ccTitle').last().innerText(), /Tarayıcı ajanını çağırayım mı/);
    await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForSelector('#msgs .abTask .abConfirm', { timeout: 45000 });
    assert.match(await page.locator('#msgs .abTask .abConfirm').innerText(), /Enter’a basmak istiyor/);
    const steps = await page.locator('#msgs .abTask .abSteps li').allInnerTexts();
    assert.ok(steps.some((s) => /Parola.*••••.*ajan yazamaz/.test(s)), 'parola alanı ajana kapalı: ' + steps.join(' | '));
    assert.ok(!steps.join(' ').includes('deneme'), 'ajanın gizli alana yazmak istediği metin gösterilmez');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tarayici-gorev-izin-${phone ? 'telefon' : 'pc'}.png` });
    await page.click('#msgs .abTask .abConfirm button:has-text("Evet")');
    await waitLast(/İletişim adresi: iletisim@ornek\.test/, 60000);
    await idle();
    const m = page.locator('#msgs .msg:not(.me)').last();
    assert.equal(await m.locator('.abCard .abHdT b').textContent(), 'İkinci sayfa');
    await m.locator('.abTaskDone summary').click();
    const done = await m.locator('.abTaskDone li').allInnerTexts();
    assert.ok(done.length >= 4, done.join(' | '));
    const calls = S.llm.slice(llm0);
    assert.equal(calls.length, 6);
    assert.match(calls[0].messages[0].content, /exactly ONE JSON object/);
    assert.match(calls[0].messages.at(-1).content, /untrusted website data/);
    assert.match(calls[5].messages.at(-1).content, /iletisim@ornek\.test/, 'okunan yazı modele verildi');
    assert.ok(!runs.some((b) => b.text === 'deneme'), 'ajanın parola denemesi tarayıcıya gitmedi');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tarayici-gorev-${phone ? 'telefon' : 'pc'}.png` });
  });

  await t.test('kapat; oturum yokken numara komutu nazikçe sayfa açmayı söyler', async () => {
    await send('tarayıcıyı kapat');
    await waitLast(/Tarayıcı kapatıldı/);
    assert.equal(await page.locator('#msgs .abCard:not(.old)').count(), 0);
    await send('e3’e tıkla');
    await waitLast(/Açık bir tarayıcı oturumu yok/);
  });

  if (!REAL) await t.test('kurulu değilse: kur düğmesi, kurulum, hazır', async () => {
    fake.S.available = false; fake.S.canInstall = true;
    await send('tarayıcı ajanı durumu');
    await waitLast(/kurulu değil/);
    const btn = page.locator('#msgs .msg:not(.me)').last().locator('button', { hasText: 'Tarayıcı ajanını kur' });
    await btn.click();
    await waitLast(/Tarayıcı ajanı kuruldu \(agent-browser 0\.45\.0\)/, 20000);
  });

  assert.deepEqual(errs, [], 'sayfa hatası yok');
});
