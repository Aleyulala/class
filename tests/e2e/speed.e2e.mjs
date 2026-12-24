/* Hız ve kararlılık (v2.1.32): uzun cevapta ekran her sözcükte baştan çizilmez, değişmeyen balonlar yerinde kalır, ana sayfa ve defter açılışı bütün kaynak
   metinlerini okumaz, üst üste istenen ana sayfa kartları iki kez dizmez, öbür sekmede eklenen kaynak bu dizinlerin dışında kalmaz.
   Süre ölçmez (makineye göre değişir), yapılan işi sayar.
   Çalıştırma:  node --test tests/e2e/speed.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/speed.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone', CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const N = 300; /* cevabın parça sayısı */

async function open(t) {
  const ai = http.createServer((req, res) => {
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS).end(); return; }
    let s = ''; req.on('data', (d) => { s += d; }); req.on('end', async () => {
      if (!/chat\/completions/.test(req.url)) { res.writeHead(200, { ...CORS, 'content-type': 'application/json' }).end('{"data":[]}'); return; }
      ai.bodies.push(JSON.parse(s || '{}')); res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream' });
      for (let i = 0; i < N; i++) { res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: `sözcük${i} ` } }] })}\n\n`); if (i % 3 === 2) await new Promise((r) => setTimeout(r, 2)); }
      res.end(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
    });
  }); ai.bodies = [];
  await new Promise((r) => ai.listen(0, '127.0.0.1', r)); t.after(() => ai.close());
  const srv = await serve(); t.after(() => srv.close()); const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone }), base = `http://127.0.0.1:${ai.address().port}/v1`;
  await ctx.addInitScript((b) => {
    localStorage.setItem('defter-theme', 'dark'); if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: b, key: 'test-key', model: 'deneme', provider: 'custom' } }));
    window.__all = []; const g = IDBObjectStore.prototype.getAll; IDBObjectStore.prototype.getAll = function (...a) { window.__all.push(this.name); return g.apply(this, a); };
  }, base);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '404' }));
  const errs = [], url = `http://127.0.0.1:${srv.address().port}/index.html?nocoi`;
  const tab = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(url); await p.waitForFunction(() => window.defterApp?.createNb && window.defterJarvis?.runPlan); return p; };
  const page = await tab();
  /* 14 defter, her birinde 3 kaynak; ilk defterde 40 mesaj */
  await page.evaluate(async () => {
    const D = window.defterApp.db, t0 = Date.now() - 1e8, s = 'Mitokondri hücrenin enerji santralidir. '.repeat(40);
    for (let i = 0; i < 14; i++) { await D.put('notebooks', { id: 'nb' + i, title: 'Defter ' + i, icon: '📘', createdAt: t0 + i, updatedAt: t0 + i * 1000 }); for (let k = 0; k < 3; k++) await D.put('sources', { id: `s${i}-${k}`, nbId: 'nb' + i, title: `Kaynak ${i}-${k}`, text: s, kind: 'Metin', lang: '', enabled: true, addedAt: t0 + k }); }
    await D.set('chat:nb0', Array.from({ length: 40 }, (_, i) => ({ id: 'm' + i, at: t0 + i * 60000, role: i % 2 ? 'assistant' : 'user', text: i % 2 ? `**Cevap ${i}** enerji` : `Soru ${i}` })));
  });
  await page.reload(); await page.waitForFunction(() => window.defterApp?.createNb && document.querySelectorAll('#nbGrid > *').length > 3);
  return { ai, page, tab, errs };
}
const cards = (page) => page.evaluate(() => [...document.querySelectorAll('#pxPinSec .pxCard, #nbGrid > *')].map((n) => /Defter \d+/.exec(n.innerText || '')?.[0]).filter(Boolean));
const idle = (page) => page.waitForFunction((n) => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); return m && !m.classList.contains('me') && m.innerText.includes('sözcük' + (n - 1)) && document.querySelector('#stop').hidden && document.querySelector('#genBar').hidden; }, N, { timeout: 30000 });

test('Hız: az çizim, az okuma, karışmayan ana sayfa', { skip: !pw && 'playwright yok', timeout: 170000 }, async (t) => {
  const { ai, page, tab, errs } = await open(t);

  await t.test('ana sayfa üst üste istenince kartlar bir kez dizilir, hata olmaz', async () => {
    await page.evaluate(async () => { const g = document.querySelector('#nbSearch'); for (const v of ['D', 'De', 'Def', '']) { g.value = v; g.dispatchEvent(new Event('input')); } for (let i = 0; i < 5; i++) { await window.defterApp.openNb('nb' + i); document.querySelector('#homeLink').click(); } });
    await page.waitForTimeout(700); const L = await cards(page); assert.ok(L.length >= 5, String(L)); assert.equal(new Set(L).size, L.length, 'aynı defter iki kez görünmez: ' + L);
    await page.evaluate(() => { const h = document.querySelector('#home'); h.scrollTop = h.scrollHeight; }); await page.waitForTimeout(500); const M = await cards(page); assert.equal(new Set(M).size, M.length); assert.deepEqual(errs, []);
  });

  await t.test('defter açılınca ve ana sayfaya dönünce bütün kaynaklar okunmaz; sayılar doğru', async () => {
    await page.evaluate(() => { window.__all.length = 0; }); await page.evaluate(() => window.defterApp.openNb('nb3')); await page.waitForFunction(() => document.querySelectorAll('#srcList > li').length === 3);
    await page.evaluate(() => document.querySelector('#homeLink').click()); await page.waitForTimeout(400);
    assert.deepEqual(await page.evaluate(() => window.__all.filter((s) => s === 'sources')), []); assert.ok((await cards(page)).length >= 5);
  });

  await t.test('uzun cevap: çizim sayısı sözcük sayısından çok az; cevap eksiksiz; eski balonlar yerinde kalır', async () => {
    await page.evaluate(() => window.defterApp.openNb('nb0')); await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.defterApp.setTab?.('chat'); });
    await page.evaluate(() => {
      window.__eski = document.querySelector('#msgs > .msg[data-mid="m35"]'); window.__n = 0; const seen = new WeakSet();
      new MutationObserver((L) => { for (const r of L) if (r.target.classList?.contains('mBd')) window.__n++; for (const m of document.querySelectorAll('#msgs > .msg')) seen.add(m); }).observe(document.querySelector('#msgs'), { childList: true, subtree: true });
    });
    const n0 = ai.bodies.length; await page.fill('#q', 'Mitokondri ne işe yarar?'); await page.press('#q', 'Enter'); await idle(page);
    assert.equal(ai.bodies.length, n0 + 1); assert.match(JSON.stringify(ai.bodies.at(-1).messages), /enerji santralidir/, 'kaynak modele gider');
    const r = await page.evaluate(() => ({ n: window.__n, ayni: document.querySelector('#msgs > .msg[data-mid="m35"]') === window.__eski, metin: [...document.querySelectorAll('#msgs > .msg')].at(-1).querySelector('.mBd').innerText }));
    assert.ok(r.n > 0 && r.n < N * 0.8, `çizim: ${r.n}`); assert.equal(r.ayni, true, 'değişmeyen mesaj yeniden kurulmaz');
    for (const i of [0, 1, 150, N - 1]) assert.ok(r.metin.includes(`sözcük${i} `) || r.metin.endsWith(`sözcük${i}`), `sözcük${i}`);
  });

  await t.test('değişen mesaj yenilenir: tepki, sabitleme, silme; sıra bozulmaz', async () => {
    const mids = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].map((n) => n.dataset.mid)), order = await mids();
    await page.evaluate(() => window.defterApp.db.get('chat:nb0')); const at = (id) => page.locator(`#msgs > .msg[data-mid="${id}"]`);
    await at('m35').locator('.mMore').click(); await page.locator('.menu button', { hasText: 'Sabitle' }).first().click(); await page.waitForFunction(() => document.querySelector('#msgs > .msg[data-mid="m35"] .mPin')); assert.deepEqual(await mids(), order);
    await at('m34').locator('.mMore').click(); await page.locator('.menu button', { hasText: 'Sil' }).last().click(); await page.waitForFunction(() => !document.querySelector('#msgs > .msg[data-mid="m34"]'));
    const left = await mids(); assert.deepEqual(left, order.filter((x) => x !== 'm34' && left.includes(x))); assert.ok(left.includes('m33') && left.includes('m36'));
    await at('m36').locator('.mMore').click(); assert.ok(await page.locator('.menu button', { hasText: 'Yanıtla' }).count(), 'silmeden sonra sıradaki mesajın menüsü doğru mesajı açar'); await page.keyboard.press('Escape');
  });

  await t.test('öbür sekmede eklenen ve silinen kaynak ana sayfada ve defter açılınca doğru', async () => {
    await page.evaluate(() => document.querySelector('#homeLink').click()); await page.waitForTimeout(300); const B = await tab();
    await B.evaluate(async () => { await window.defterApp.db.put('sources', { id: 'yeni', nbId: 'nb5', title: 'Öbür sekmeden', text: 'yeni kaynak', kind: 'Metin', lang: '', enabled: true, addedAt: Date.now() }); await window.defterApp.db.del('sources', 's5-0'); await window.defterApp.db.put('sources', { ...(await window.defterApp.db.all('sources')).find((s) => s.id === 's6-1'), title: 'Yeni ad' }); });
    await page.bringToFront(); await page.waitForTimeout(500); await page.evaluate(() => window.defterApp.openNb('nb5')); await page.waitForFunction(() => /Öbür sekmeden/.test(document.querySelector('#srcList').innerText));
    const T = await page.evaluate(() => document.querySelector('#srcList').innerText); assert.doesNotMatch(T, /Kaynak 5-0/); assert.match(T, /Kaynak 5-1/);
    await page.evaluate(() => window.defterApp.openNb('nb6')); await page.waitForFunction(() => /Yeni ad/.test(document.querySelector('#srcList').innerText)); await B.close();
  });
  assert.deepEqual(errs, []);
});
