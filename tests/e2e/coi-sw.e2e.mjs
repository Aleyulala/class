/* Service worker (docs/coi-sw.js): güncellenince yalnız eski kabuk önbellekleri silinir; indirilen modeller ('transformers-cache')
   kalır. Tarayıcıda çalışan modellerin kitaplığı (transformers.js, sürümlü CDN adresi) önce önbellekten gelir: bir kez indikten sonra
   internet kesilse de açılır. CDN TEST TAKLİDİ. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/ort-test.mjs';

test('Service worker: güncellemenin geldiği açılıştan sonra internet kesilse de Class açılır; eski önbellek ana sayfa yenisine yazılınca silinir', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close()); const ctx = await appContext(browser, {}); const page = await ctx.newPage();
  const keys = () => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('defter-shell-'))), open = () => page.waitForFunction(() => !!window.defterApp?.createNb, null, { timeout: 20000 });
  await page.goto(`${base}/index.html`); await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 30000 }); await open(); await page.waitForTimeout(600);
  /* güncellemenin geldiği an: sayfayı ve dosyaları eski önbellek saklamış, yenisi henüz boş; yeni service worker etkinleşti */
  const now = (await keys())[0]; await page.evaluate(async (k) => { const a = await caches.open(k), b = await caches.open('defter-shell-v1'); for (const r of await a.keys()) await b.put(r, await a.match(r)); await caches.delete(k); }, now); assert.deepEqual(await keys(), ['defter-shell-v1']);
  await ctx.setOffline(true); await page.reload(); await open(); assert.ok((await keys()).includes('defter-shell-v1'), 'internetsiz açılışta eski önbellek durur');
  await ctx.setOffline(false); await page.reload(); await open(); await page.waitForFunction(async () => !(await caches.keys()).includes('defter-shell-v1'), null, { timeout: 15000 }); assert.deepEqual(await keys(), [now]);
});

test('Service worker: model önbelleği korunur, kitaplık internetsiz açılır', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, {});
  let hits = 0, offline = false;
  await ctx.route(LIB, (r) => { hits++; return offline ? r.abort('internetdisconnected') : r.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: 'export const v = 42;' }); });
  const page = await ctx.newPage();
  /* önce service worker olmadan: eski kabuk önbelleği ve indirilmiş model önbelleği varmış gibi */
  await page.goto(`${base}/index.html?nocoi`);
  await page.evaluate(async () => {
    await (await caches.open('defter-shell-v1')).put('/eski.js', new Response('eski'));
    await (await caches.open('transformers-cache')).put('https://huggingface.co/Xenova/nllb-200-distilled-600M/resolve/main/config.json', new Response('{}'));
  });
  /* service worker ile aç: kurulur, etkinleşir, sayfa bir kez yenilenir */
  await page.goto(`${base}/index.html`);
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 30000 });
  await page.waitForFunction(async () => !(await caches.keys()).includes('defter-shell-v1'), null, { timeout: 15000 });
  const keys = await page.evaluate(() => caches.keys());
  assert.ok(keys.includes('transformers-cache'), 'indirilen model önbelleği silinmedi');
  assert.ok(!keys.includes('defter-shell-v1'), 'eski kabuk önbelleği silindi');
  const model = await page.evaluate(async () => !!(await (await caches.open('transformers-cache')).match('https://huggingface.co/Xenova/nllb-200-distilled-600M/resolve/main/config.json')));
  assert.ok(model, 'model dosyası yerinde');
  /* kitaplık: ilk istek internetten, sonra önbellekten (internet kesik olsa da) */
  const get = () => page.evaluate(async (u) => { try { const r = await fetch(u); return r.ok ? await r.text() : 'HTTP ' + r.status; } catch (e) { return 'HATA ' + e.message; } }, LIB);
  assert.equal(await get(), 'export const v = 42;');
  assert.equal(hits, 1);
  await page.waitForFunction(async (u) => !!(await (await caches.open('class-lib-v1')).match(u)), LIB, { timeout: 5000 });
  offline = true;
  assert.equal(await get(), 'export const v = 42;', 'internet kesikken önbellekten geldi');
  assert.equal(hits, 1, 'ikinci istek ağa gitmedi');
});
