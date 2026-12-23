/* Kaynak kanalları uçtan uca (gerçek tarayıcı + gerçek scripts/search/reach.js; dış hizmetler sahte — internete çıkılmaz).
   Çalıştırma:  node --test tests/e2e/reach.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/reach.e2e.mjs
   Beklenen (agent-reach fikri):
   - "X hakkında kaynak bul" birden çok kanalda arar (web, Vikipedi, arXiv…); her sonuçta kanalı ve nasıl okunduğu yazar,
     altta "Arandı: …" satırı hangi kanalın ne verdiğini söyler.
   - Class'ın okuyucusu açamayan sayfa yedek okuyucuyla (Jina) okunur ve bu "üçüncü taraf" diye açıkça yazılır.
   - "Kaynak ekle": yalnız özeti gelen sonuçta sayfanın tamamı okunup eklenir.
   - "github'da … kaynak bul" yalnız GitHub'da arar; "kaynak kanalları" durum yazar; "yedek okuyucuları kapat" sonraki isteklere geçer.
   - Adres eklemede okuma yolu yazar (GitHub API ile depo + README).
   - Eski sunucuda (uç yok) eski tek yollu aramaya düşer. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pw, serve, appContext } from './helpers.mjs';

const require = createRequire(import.meta.url);
const { createReach } = require('../../scripts/search/reach.js');
const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';

const LONG = (w, n = 40) => Array.from({ length: n }, (_, i) => `${w} konusunda ${i + 1}. paragraf: açıklayıcı ve konuyla ilgili bir bilgi.`).join('\n');
const J = (v, status = 200, headers = {}) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', ...headers } });
const T = (v, status = 200) => new Response(v, { status, headers: { 'content-type': 'text/plain' } });
/* sahte dış dünya: sunucunun gideceği her hizmet */
const upstream = [];
const fakeFetch = async (url, init = {}) => {
  const u = String(url); upstream.push(u);
  if (/r\.jina\.ai\/https:\/\/js\.example\//.test(u)) return T(`Title: Kütleçekim dalgaları (betikli sayfa)\nURL Source: https://js.example/kd\n\nMarkdown Content:\n${LONG('Kütleçekim dalgaları')}`);
  if (/wikipedia\.org\/w\/api\.php/.test(u)) {
    const p = new URL(u).searchParams; const lang = new URL(u).hostname.slice(0, 2);
    if (p.get('titles')) return J({ query: { pages: [{ title: p.get('titles'), fullurl: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(p.get('titles').replace(/ /g, '_'))}`, extract: LONG(p.get('titles'), 80) }] } });
    if (/kütleçekim/i.test(p.get('gsrsearch') || '') && lang === 'tr') return J({ query: { pages: [{ index: 1, title: 'Kütleçekim dalgası', fullurl: 'https://tr.wikipedia.org/wiki/K%C3%BCtle%C3%A7ekim_dalgas%C4%B1', extract: 'Kütleçekim dalgası, uzay-zamanın dalgalanmasıdır; kütleçekim dalgaları ışık hızında yayılır.' }] } });
    return J({ query: { pages: [] } });
  }
  if (/export\.arxiv\.org/.test(u)) return T('<feed><entry><id>http://arxiv.org/abs/1602.03837v1</id><published>2016-02-11</published><title>Kütleçekim dalgaları: ilk gözlem</title><summary>Kütleçekim dalgaları iki karadelik birleşmesinden gözlendi.</summary><author><name>LIGO</name></author></entry></feed>');
  if (/api\.github\.com\/search\/repositories/.test(u)) return J({ items: [{ full_name: 'acme/agent-kit', html_url: 'https://github.com/acme/agent-kit', description: 'Agent toolkit: tools for an agent', stargazers_count: 321, language: 'TypeScript', owner: { login: 'acme' } }, { full_name: 'beta/agent-cli', html_url: 'https://github.com/beta/agent-cli', description: 'Agent from the command line', stargazers_count: 12, language: 'Go', owner: { login: 'beta' } }] });
  if (/api\.github\.com\/repos\/acme\/tool\/readme/.test(u)) return T('# Tool\n\nKurulum: npm i tool\n\n' + LONG('Tool'));
  if (/api\.github\.com\/repos\/acme\/tool$/.test(u)) return J({ full_name: 'acme/tool', html_url: 'https://github.com/acme/tool', description: 'Örnek araç', stargazers_count: 42, language: 'JavaScript', owner: { login: 'acme' } });
  return T('yok', 404);
};
const pages = { 'https://site.example/kd': { title: 'Kütleçekim dalgaları nedir?', text: LONG('Kütleçekim dalgaları') } };
const reach = createReach({
  fetch: fakeFetch, cacheDir: null, thirdParty: true, assertPublic: async () => {},
  yt: { has: async () => false, transcript: async () => { throw new Error('yok'); }, search: async () => [] },
  fetchPage: async (u) => { if (pages[u]) return pages[u]; if (/js\.example/.test(u)) return { title: 'Yükleniyor', text: 'Bu sayfa betikle yükleniyor.' }; throw new Error('Sayfa açılamadı (HTTP 403).'); },
  ddgSearch: async (q) => (/kütleçekim/i.test(q) ? [{ title: 'Kütleçekim dalgaları nedir?', url: 'https://site.example/kd', snippet: 'kütleçekim dalgaları' }, { title: 'Kütleçekim dalgaları (betikli)', url: 'https://js.example/kd', snippet: 'kütleçekim dalgaları' }] : []),
});

test('Kaynak kanalları: çok kanallı arama, okuma yolu, kaynak ekleme, site seçimi, durum', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  const sent = []; let gone = false;
  await ctx.route('**/api/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    if (u.pathname === '/api/health') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, build: 'test' }) });
    if (u.pathname.startsWith('/api/reach/')) {
      if (gone) return route.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' });
      const body = req.postData() ? JSON.parse(req.postData()) : null; sent.push({ path: u.pathname, body });
      let status = 200, out;
      try {
        if (u.pathname === '/api/reach/search') out = await reach.search(body.query, { channels: body.channels, limit: body.limit, fetchLimit: body.fetchLimit, thirdParty: body.thirdParty });
        else if (u.pathname === '/api/reach/read') out = await reach.read(body.url, { thirdParty: body.thirdParty });
        else out = await reach.channels();
      } catch (e) { status = e.code === 'BAD_INPUT' ? 400 : 502; out = { ok: false, error: e.message, attempts: e.attempts || [] }; }
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(out) });
    }
    if (u.pathname === '/api/web-search') { sent.push({ path: u.pathname, body: JSON.parse(req.postData()) }); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sources: [{ title: 'Eski yol: kütleçekim', url: 'https://old.example/k', snippet: 'kütleçekim', content: 'kütleçekim dalgaları eski yoldan' }] }) }); }
    return route.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' });
  });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterHub?.gen);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Fizik' }));
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  const send = async (text) => { if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const okCard = async () => { await page.waitForSelector('.ccAsk .ccTitle'); await page.click('.ccAsk button:has-text("Tamam")'); };
  const webCount = () => page.locator('#msgs .webMsg').count();
  const lastWeb = () => page.evaluate(() => { const m = [...document.querySelectorAll('#msgs .webMsg')].at(-1); return m ? {
    head: m.firstChild.innerText, where: m.querySelector('.webWhere')?.textContent || '',
    rows: [...m.querySelectorAll('.webRes')].map((r) => ({ title: r.querySelector('a').textContent, ch: r.querySelector('.webCh')?.textContent || '', how: r.querySelector('.webAct em').textContent })) } : null; });
  const lastMsg = () => page.evaluate(() => document.querySelector('#msgs .msg:last-child')?.innerText || '');
  const shot = async (name) => { if (!SHOTS) return; await page.evaluate(() => document.querySelector('#msgs .msg:last-child')?.scrollIntoView({ block: 'end' })); await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'telefon' : 'pc'}.png` }); };

  await t.test('çok kanallı arama: kanal etiketi, okuma yolu, üçüncü taraf açıkça yazar', async () => {
    const n0 = await webCount(); sent.length = 0;
    await send('kütleçekim dalgaları hakkında kaynak bul'); await okCard();
    await page.waitForFunction((n) => document.querySelectorAll('#msgs .webMsg').length > n, n0, { timeout: 20000 });
    const w = await lastWeb();
    assert.equal(sent[0].path, '/api/reach/search'); assert.equal(sent[0].body.query, 'kütleçekim dalgaları'); assert.equal(sent[0].body.thirdParty, true);
    assert.deepEqual(w.rows.map((r) => r.ch).sort(), ['Vikipedi', 'Web', 'Web'], 'Türkçe konu: web + Vikipedi (arXiv İngilizce konularda ya da “makale” denince)');
    const site = w.rows.find((r) => r.title === 'Kütleçekim dalgaları nedir?'); assert.match(site.how, /karakter okundu · Class okuyucu$/);
    const js = w.rows.find((r) => /betikli/.test(r.title)); assert.match(js.how, /Jina Reader \(r\.jina\.ai\) \(üçüncü taraf\)/);
    assert.match(w.head, /konuyla ilgili 3 kaynak/); assert.match(w.head, /üçüncü taraf yedek okuyucuyla okundu/);
    assert.match(w.where, /^Arandı: Web \(DuckDuckGo\) 2 · Vikipedi \(Vikipedi API\) 1$/);
    await shot('kaynak-kanallari');
  });

  await t.test('“Kaynak ekle”: yalnız özeti gelen Vikipedi sonucunda sayfanın tamamı okunup eklenir', async () => {
    sent.length = 0;
    const idx = (await lastWeb()).rows.findIndex((r) => r.ch === 'Vikipedi');
    await page.evaluate((i) => [...document.querySelectorAll('#msgs .webMsg')].at(-1).querySelectorAll('.webRes button')[i].click(), idx);
    await page.waitForFunction(() => window.defterApp.enabledSources().some((s) => s.title === 'Kütleçekim dalgası'), null, { timeout: 15000 });
    const src = await page.evaluate(() => window.defterApp.enabledSources().find((s) => s.title === 'Kütleçekim dalgası').text);
    assert.ok(src.length > 3000, `tam metin eklendi (${src.length})`); assert.match(src, /^Kaynak: https:\/\/tr\.wikipedia\.org\/wiki\//);
    assert.deepEqual(sent.map((s) => s.path), ['/api/reach/read']);
    const row = (await lastWeb()).rows[idx]; assert.match(row.how, /karakter eklendi · Vikipedi API$/);
  });

  await t.test('“github’da … kaynak bul”: yalnız GitHub aranır', async () => {
    const n0 = await webCount(); sent.length = 0; upstream.length = 0;
    await send('github’da agent toolkit için kaynak bul'); await okCard();
    await page.waitForFunction((n) => document.querySelectorAll('#msgs .webMsg').length > n, n0, { timeout: 20000 });
    const w = await lastWeb();
    assert.deepEqual(w.rows.map((r) => [r.title, r.ch]), [['acme/agent-kit', 'GitHub']]);
    assert.match(w.where, /^Arandı: GitHub \(GitHub API\) 1\/2$/, 'konu sözcükleri geçmeyen ikinci depo gösterilmez');
    assert.ok(upstream.every((u) => /api\.github\.com/.test(u)), upstream.join(' '));
    assert.match(w.head, /“agent toolkit”/);
  });

  await t.test('adres ekle: GitHub deposu API ile (README dahil) okunur, okuma yolu yazar', async () => {
    await send('https://github.com/acme/tool ekle');
    if (await page.locator('.ccAsk .ccTitle').count() || await page.waitForSelector('.ccAsk .ccTitle', { timeout: 3000 }).catch(() => null)) await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction(() => /Kaynak eklendi · acme\/tool/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 }).catch(async (e) => { console.log('SON MESAJLAR:', (await page.evaluate(() => [...document.querySelectorAll('#msgs .msg')].slice(-3).map((m) => m.innerText).join('\n----\n'))).slice(0, 1500)); throw e; });
    assert.match(await lastMsg(), /Okundu: GitHub, GitHub API/);
    const src = await page.evaluate(() => window.defterApp.enabledSources().find((s) => s.title === 'acme/tool')?.text || '');
    assert.match(src, /★ 42 · JavaScript/); assert.match(src, /Kurulum: npm i tool/);
    await shot('kaynak-adres-github');
  });

  await t.test('“kaynak kanalları” durum; “yedek okuyucuları kapat” sonraki aramaya geçer', async () => {
    await send('kaynak kanalları');
    await page.waitForFunction(() => /Kaynak kanalları · her site için yollar sırayla denenir/.test(document.querySelector('#msgs .msg:last-child')?.innerText || ''), null, { timeout: 10000 });
    const st = await lastMsg();
    for (const rx of [/Web — arama: DuckDuckGo → Exa \(mcp\.exa\.ai\) · okuma: Class okuyucu → Jina Reader \(r\.jina\.ai\) → Exa/, /GitHub — arama: GitHub API/, /YouTube \(eksik\)/, /pip install yt-dlp/, /Yedek okuyucular \(Jina Reader, Exa — üçüncü taraf\): açık/]) assert.match(st, rx);
    await shot('kaynak-kanallari-durum');
    await send('yedek okuyucuları kapat');
    await page.waitForFunction(() => /Yedek okuyucular kapalı/.test(document.querySelector('#msgs .msg:last-child')?.innerText || ''), null, { timeout: 10000 });
    const n0 = await webCount(); sent.length = 0;
    await send('kütleçekim dalgaları hakkında kaynak bul'); await okCard();
    await page.waitForFunction((n) => document.querySelectorAll('#msgs .webMsg').length > n, n0, { timeout: 20000 });
    assert.equal(sent[0].body.thirdParty, false);
    const w = await lastWeb(); const js = w.rows.find((r) => /betikli/.test(r.title));
    assert.ok(!js || !/Jina/.test(js.how), 'yedek kapalıyken Jina kullanılmaz');
    assert.doesNotMatch(w.head, /üçüncü taraf/);
    await send('yedek okuyucuları aç');
    await page.waitForFunction(() => /Yedek okuyucular açık/.test(document.querySelector('#msgs .msg:last-child')?.innerText || ''), null, { timeout: 10000 });
  });

  await t.test('eski sunucu (kanal ucu yok): eski tek yollu aramaya düşer', async () => {
    gone = true; const n0 = await webCount(); sent.length = 0;
    await send('kütleçekim hakkında kaynak bul'); await okCard();
    await page.waitForFunction((n) => document.querySelectorAll('#msgs .webMsg').length > n, n0, { timeout: 20000 });
    assert.deepEqual(sent.map((s) => s.path), ['/api/web-search']);
    const w = await lastWeb(); assert.deepEqual(w.rows.map((r) => r.title), ['Eski yol: kütleçekim']); assert.equal(w.where, '');
    gone = false;
    assert.deepEqual(errs, []);
  });
});
