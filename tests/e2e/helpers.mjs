/* Uçtan uca testler için ortak: docs/ klasörünü sunan küçük statik sunucu ve Playwright (kurulu değilse null). */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = fileURLToPath(new URL('../../docs/', import.meta.url));
export let pw = null; try { pw = createRequire(import.meta.url)('playwright'); } catch {}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.ico': 'image/x-icon' };
export function serve() {
  const srv = http.createServer(async (req, res) => {
    try {
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(ROOT, path.normalize(u).replace(/^([/\\])+/, '') || 'index.html');
      if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      const st = await stat(f).catch(() => null);
      const file = st?.isDirectory() ? path.join(f, 'index.html') : f;
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('yok'); }
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}
/** Uygulamayı açılış ekranları (çerez, kurulum, yükleme önerisi) olmadan açan bağlam. */
export async function appContext(browser, { phone = false } = {}) {
  const ctx = await browser.newContext({ ...(phone ? pw.devices['Pixel 7'] : { viewport: { width: 1366, height: 860 } }), permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { localStorage.setItem('defter_cookie_ok_v1', '1'); localStorage.setItem('defter-install-no', String(Date.now())); localStorage.setItem('class-setup-done', '"25"'); });
  return ctx;
}
const rxOf = (label) => new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
/** Üstteki ⋮ (Daha fazla) menüsünü açıp adı `label` ile başlayan öğeye dokunur; öğe "Diğer…" altındaysa oraya girer. */
export async function pickMenu(page, label) {
  if (!(await page.locator('.menu [role="menuitem"]').count())) await page.click('#moreBtn');
  const it = () => page.getByRole('menuitem', { name: rxOf(label) });
  if (!(await it().count()) && (await page.getByRole('menuitem', { name: /^Diğer…/ }).count())) await page.getByRole('menuitem', { name: /^Diğer…/ }).click();
  await it().first().click();
}
const labelsNow = (page) => page.$$eval('.menu [role="menuitem"]', (a) => a.map((b) => (b.disabled ? '[kapalı] ' : '') + b.querySelector('.ml').firstChild.textContent.trim()));
/** ⋮ menüsündeki öğelerin adları (ilk satır), kapalı olanlar "[kapalı] " ile; ardından "Diğer…" altındakiler. first: yalnız ilk menü. Menüyü açıp kapatır. */
/** Açık istek onay kartı açılmadan başlar: kart çıkarsa test kalır */
export async function noAsk(page, ms = 250) {
  await page.waitForTimeout(ms);
  const t = await page.$$eval('.ccAsk .ccTitle', (a) => a.map((x) => x.textContent));
  if (t.length) throw new Error('Onay kartı açılmamalıydı: ' + t.join(' | '));
}
export async function menuLabels(page, { first = false } = {}) {
  await page.click('#moreBtn'); await page.waitForSelector('.menu [role="menuitem"]');
  const r = await labelsNow(page);
  if (!first) { await page.getByRole('menuitem', { name: /^Diğer…/ }).click(); await page.waitForSelector('.menu [role="menuitem"]'); r.push(...(await labelsNow(page)).filter((x) => x !== 'Geri')); }
  await page.evaluate(() => window.defterApp.closeMenu()); return r;
}
/** Mesajın kendi ⋮ menüsünden bir işlem yapar (msg: mesajın locator'ı). */
export async function msgDo(page, msg, label) {
  await msg.locator('.mMore').click(); await page.getByRole('menuitem', { name: rxOf(label) }).first().click();
}
