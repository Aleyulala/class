/* Güncelleme: kullanıcı siteye girmişken yeni sürüm yayınlanır ve sayfa yenilenir. GitHub Pages dosyaları 10 dakika saklatır
   (max-age=600); tarayıcı yeni app.js'i eski bir modülle açarsa uygulama hiç başlamazdı ("does not provide an export named …").
   - Eski sürümün (numarasız) modülleri saklıyken bu sürüm açılır
   - Bu sürüm açıkken gelecek sürüm açılır (modülde yeni bir export, app.js onu kullanır)
   - importmap bilmeyen tarayıcı: service worker numarasız dosyayı sunucuya sorar, eski kopya kullanılmaz */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { pw, ROOT, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const file = (p) => readFileSync(path.join(ROOT, p));
const MODS = ['jarvis.js', 'steps.js', 'chatsafe.js', 'setchat.js', 'appcmd.js', 'chatcmd.js'];
/* scripts/build/surum.mjs gibi: her etiket yeni numarayla, coi-sw.js'in adresi aynı */
const next = (html) => html.replace(/(?<!coi-sw\.js)\?v=\d+"/g, '?v=99999"');
/* yayındaki sürümler: aynı adreste farklı içerik */
const RELEASES = {
  eski: (p) => (p === 'index.html' ? `<!doctype html><script src="coi-sw.js?v=90"></script><script type="module">${MODS.map((m) => `import './${m}';`).join('')}window.eskiAcildi = 1;</script>` : MODS.includes(p) ? 'export const ESKI = 1;' : null),
  bu: () => null,
  gelecek: (p) => (p === 'index.html' ? next(String(file(p))) : p === 'coi-sw.js' ? String(file(p)).replace(/defter-shell-v\d+/, 'defter-shell-v99999') : p === 'jarvis.js' ? file(p) + '\nexport const GELECEK = 7;' : p === 'app.js' ? "import { GELECEK } from './jarvis.js';\nwindow.gelecek = GELECEK;\n" + file(p) : null),
  /* importmap yok, etiketler numaralı */
  haritasiz: (p) => (p === 'index.html' ? String(file(p)).replace(/<script type="importmap">[^<]*<\/script>/, '') : null),
  haritasizYeni: (p) => (p === 'index.html' ? next(RELEASES.haritasiz(p)) : RELEASES.gelecek(p)),
};
let live = 'eski', hits = [];
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html', f = path.join(ROOT, path.normalize(p));
  if (!f.startsWith(ROOT) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404).end('yok'); return; }
  const body = RELEASES[live](p) ?? readFileSync(f), tag = `"${createHash('sha1').update(body).digest('hex').slice(0, 16)}"`;
  const h = { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: tag };
  const same = req.headers['if-none-match'] === tag; hits.push(`${req.url} ${same ? 304 : 200}`);
  if (same) res.writeHead(304, h).end(); else res.writeHead(200, h).end(body);
});

test('Güncelleme: saklanan eski dosyalar yeni sürümü bozmaz', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); t.after(() => srv.close());
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const start = async () => {
    const ctx = await appContext(browser, { phone }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message)); t.after(() => ctx.close());
    return { page, errors };
  };
  const ready = (page) => page.waitForFunction(() => !!window.defterApp && !!window.defterJarvis, null, { timeout: 15000 }).catch(() => null);
  const controlled = (page) => page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 15000 });

  await t.test('önceki sürümün numarasız modülleri saklıyken bu sürüm ilk yenilemede açılır; sonra gelecek sürüm de', async () => {
    const { page, errors } = await start(); live = 'eski';
    await page.goto(url); await controlled(page); await page.reload(); await page.waitForFunction(() => window.eskiAcildi === 1);
    live = 'bu'; await page.reload(); assert.ok(await ready(page), `uygulama açılmadı: ${errors.join(' | ')}`);
    assert.deepEqual(errors, []); assert.equal(await page.evaluate(() => typeof window.defterApp.appOp), 'function');
    live = 'gelecek'; hits = []; await page.reload(); assert.ok(await ready(page), `gelecek sürüm açılmadı: ${errors.join(' | ')}`);
    assert.deepEqual(errors, []); assert.equal(await page.evaluate(() => window.gelecek), 7);
    assert.ok(hits.includes('/jarvis.js?v=99999 200'), 'modül yeni numarasıyla istendi');
    hits = []; await page.reload(); await ready(page); assert.ok(!hits.some((x) => /\/jarvis\.js/.test(x)), 'aynı sürümde yeniden sorulmaz (hızlı açılış)');
  });

  await t.test('importmap bilmeyen tarayıcı: numarasız dosya sunucuya sorulur, değişmediyse indirilmez', async () => {
    const first = await start(); live = 'haritasiz'; await first.page.goto(url); await controlled(first.page);
    /* service worker kurulu; kullanıcı siteyi yeni sekmede açar */
    const page = await first.page.context().newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message)); await first.page.close();
    await page.goto(url); assert.ok(await ready(page), errors.join(' | '));
    hits = []; await page.reload(); await ready(page); assert.ok(hits.includes('/jarvis.js 304'), 'değişmeyen dosya için 304');
    live = 'haritasizYeni'; await page.reload(); assert.ok(await ready(page), `açılmadı: ${errors.join(' | ')}`);
    assert.deepEqual(errors, []); assert.equal(await page.evaluate(() => window.gelecek), 7);
  });
});
