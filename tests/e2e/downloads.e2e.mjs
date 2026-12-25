/* İndirme yöneticisi + bildirimler sohbet kutusunda (v2.1.22).
   Model seçimindeki her "İndir" kartta çubukla iner, aynı anda en çok 2 model iner (kalanı sırada), bitince "Hazır ✓" / "İndirildi"
   ve "Kullan" görünür; bildirimler açılır pencere yerine sohbet kutusunun içinde (yer tutucu yazının yerinde) yazar.
   Hugging Face taklit edilir (ağa çıkılmaz), model küçücük test modelidir (tinygguf.mjs). İndirmeyi gözle izlenebilir kılmak için
   sayfadaki fetch, .gguf gövdesini küçük parçalar halinde ve beklemeli verir (window.__dlDelay ms / 16 KB).
   Görsel modeli (Janus-Pro, WebGPU) için ekran kartı ve transformers.js taklit edilir: gerçek model indirilmez.
   Çalıştırma:  node --test tests/e2e/downloads.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/downloads.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { tinyGguf } from './tinygguf.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

async function hfRoute(ctx, TINY, served) {
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/(huggingface\.co|hf\.co)\//, (r) => {
    const u = new URL(r.request().url()); const H = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'accept-ranges': 'bytes', etag: '"tiny1"' };
    if (u.pathname.includes('/raw/')) return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'text/plain' }, body: 'version https://git-lfs.github.com/spec/v1\nsize ' + TINY.length + '\n' });
    if (!u.pathname.endsWith('.gguf')) return r.fulfill({ status: 404, headers: H, body: '' });
    if (r.request().method() === 'HEAD') return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'application/octet-stream', 'content-length': String(TINY.length) }, body: '' });
    const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || '');
    const a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : TINY.length - 1; const part = TINY.subarray(a, b + 1);
    const f = u.pathname.split('/').pop(); served[f] = (served[f] || 0) + part.length;
    return r.fulfill({ status: m ? 206 : 200, headers: { ...H, 'content-type': 'application/octet-stream', 'content-length': String(part.length), ...(m ? { 'content-range': `bytes ${a}-${b}/${TINY.length}` } : {}) }, body: part });
  });
  /* .gguf gövdesi parça parça ve beklemeli gelsin: çubuk ara yüzdelerden geçer, "sırada" durumu görülebilir */
  await ctx.addInitScript(() => {
    window.__dlDelay = 40;
    const of = window.fetch.bind(window);
    window.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : input?.url || String(input);
      const method = (init.method || input?.method || 'GET').toUpperCase();
      const res = await of(input, init);
      if (method !== 'GET' || !/huggingface\.co\/.+\.gguf(\?|$)/.test(url) || !res.ok) return res;
      const src = new Uint8Array(await res.arrayBuffer()); let off = 0; const CH = 16384; const sig = init.signal;
      const body = new ReadableStream({ async pull(c) {
        await new Promise((r) => setTimeout(r, window.__dlDelay));
        if (sig?.aborted) { c.error(new DOMException('İptal', 'AbortError')); return; }
        if (off >= src.length) { c.close(); return; }
        c.enqueue(src.slice(off, off + CH)); off += CH;
      } });
      return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
    };
  });
}
async function openApp(ctx, base) {
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('İndirme')); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  return { page, errs };
}
const cardOf = (page, name) => page.locator('#msgs .ccPick .msCard').filter({ has: page.locator('.msName b', { hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }).last();
const states = (page) => page.evaluate(() => Object.fromEntries(window.defterApp.downloads.list().map((j) => [j.id, j.state])));
const note = (page) => page.evaluate(() => window.defterApp.noteText());

test('İndirme yöneticisi: kartta çubuk, çoklu arka plan indirme, Hazır / Kullan, Durdur; bildirimler sohbet kutusunda', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const TINY = tinyGguf(); const served = {};
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await hfRoute(ctx, TINY, served);
  const { page, errs } = await openApp(ctx, base);

  await t.test('“İndir” → kartta çubuk ilerler (%, KB, kalan), sohbet kutusunda “1 model iniyor”; bitince model kendiliğinden açılır', async () => {
    await page.evaluate(() => { window.__dlDelay = 70; });
    await page.click('#plusBtn'); await page.click('#tuneBtn');
    await page.waitForSelector('#msgs .ccPick .msCard');
    const card = cardOf(page, 'Gemma 3 270M IT');
    await card.locator('button.msGo', { hasText: /^İndir$/ }).click();
    /* ara bir yüzde yakalanır: ne 0 ne 100 */
    const mid = await page.waitForFunction(() => {
      const t = [...document.querySelectorAll('#msgs .ccPick .msCard')].find((c) => c.querySelector('.msName b')?.textContent === 'Gemma 3 270M IT')?.querySelector('.msDl[data-state="downloading"][data-total="1"] .msDlT')?.textContent || '';
      const m = /^İndiriliyor… %(\d+) · \d+ KB \/ \d+ KB/.exec(t); return m && +m[1] > 0 && +m[1] < 100 ? t : null;
    }, null, { timeout: 20000 });
    assert.match(await mid.jsonValue(), /^İndiriliyor… %\d+ · \d+ KB \/ 3\d\d KB/);
    assert.match(await note(page), /^1 model iniyor · %\d+$/, 'sohbet kutusunda özet');
    assert.equal(await page.locator('#cmpNote .cnBar').isVisible(), true, 'sohbet kutusunda ince çubuk');
    assert.equal(await page.locator('.snack').count(), 0, 'açılır bildirim yok');
    await page.evaluate(() => { window.__dlDelay = 5; });
    await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 });
    assert.match(await page.evaluate(() => window.defterApp.engine.label), /Gemma 3 270M IT/);
    await page.waitForFunction(() => /hazır ✓/.test(window.defterApp.noteText()), null, { timeout: 20000 });
    assert.match(await note(page), /^Gemma 3 270M IT hazır ✓ Sohbete yazabilirsin\.$/);
    assert.equal(served['gemma-3-270m-it-Q4_K_M.gguf'], TINY.length, 'model bir kez indi (açılırken yeniden inmedi)');
    await page.waitForFunction(() => [...document.querySelectorAll('#msgs .ccPick .msCard.on .msName b')].some((b) => b.textContent === 'Gemma 3 270M IT'));
    assert.equal(await cardOf(page, 'Gemma 3 270M IT').locator('.msSt').textContent(), 'Kullanılıyor');
  });

  await t.test('üç modele art arda “İndir”: ikisi iner, biri sırada; “İndirmeler (3)”; hepsi bitince “İndirildi” + “Kullan”, açık model değişmez', async () => {
    await page.evaluate(() => { window.__dlDelay = 250; window.defterModels.open('chat'); });
    await page.waitForSelector('#msgs .ccPick .msCard');
    for (const n of ['Qwen2.5 0.5B · Kodlama', 'Gemma 3 1B IT', 'Qwen2.5 1.5B · Kodlama']) await cardOf(page, n).locator('button.msGo', { hasText: /^İndir$/ }).click();
    const st = await states(page);
    assert.equal(st['preset:q05'], 'downloading'); assert.equal(st['preset:g1b'], 'downloading'); assert.equal(st['preset:q15'], 'queued');
    await page.waitForFunction(() => [...document.querySelectorAll('#msgs .ccPick .msCard')].find((c) => c.querySelector('.msName b')?.textContent === 'Qwen2.5 1.5B · Kodlama')?.querySelector('.msDl .msDlT')?.textContent === 'Sırada — önceki indirme bitince başlar');
    await page.waitForFunction(() => /^2 model iniyor, 1 sırada/.test(window.defterApp.noteText()), null, { timeout: 10000 });
    assert.equal(await page.locator('#msgs .ccPick .msChip.msDlChip').textContent(), 'İndirmeler (4)', '270M dahil 4 indirme (biri bitti)');
    await page.evaluate(() => { window.__dlDelay = 5; });
    await page.waitForFunction(() => ['preset:q05', 'preset:g1b', 'preset:q15'].every((id) => window.defterApp.downloads.get(id)?.state === 'done'), null, { timeout: 60000 });
    for (const n of ['Qwen2.5 0.5B · Kodlama', 'Gemma 3 1B IT', 'Qwen2.5 1.5B · Kodlama']) {
      const c = cardOf(page, n);
      await c.locator('.msSt').waitFor();
      assert.equal(await c.locator('.msSt').textContent(), 'İndirildi');
      assert.equal(await c.locator('.msDl .msDlT').textContent(), 'Hazır ✓');
      assert.equal(await c.locator('button.msGo').textContent(), 'Kullan');
    }
    assert.match(await page.evaluate(() => window.defterApp.engine.label), /Gemma 3 270M IT/, 'açık model kendiliğinden değişmez');
    for (const f of ['qwen2.5-0.5b-instruct-q4_k_m.gguf', 'gemma-3-1b-it-Q4_K_M.gguf', 'qwen2.5-1.5b-instruct-q4_k_m.gguf']) assert.equal(served[f], TINY.length, `${f} bir kez indi`);
    assert.equal(await page.locator('.snack').count(), 0, 'açılır bildirim yok');
  });

  await t.test('“Kullan” indirilen modeli yeniden indirmeden açar', async () => {
    const before = { ...served };
    await cardOf(page, 'Qwen2.5 0.5B · Kodlama').locator('button.msGo', { hasText: 'Kullan' }).click();
    await page.waitForFunction(() => /Qwen2.5 0.5B/.test(window.defterApp.engine.label) && window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 });
    assert.deepEqual(served, before, 'yeniden indirme yok');
  });

  await t.test('“Durdur”: inen model durur, “Durduruldu” yazar, “İndir” geri gelir', async () => {
    await page.evaluate(() => { window.__dlDelay = 300; });
    const c = cardOf(page, 'Gemma 3 4B IT');
    await c.locator('button.msGo', { hasText: /^İndir$/ }).click();
    await page.waitForFunction(() => window.defterApp.downloads.get('preset:g4b')?.state === 'downloading');
    await c.locator('.msDlX', { hasText: 'Durdur' }).click();
    await page.waitForFunction(() => window.defterApp.downloads.get('preset:g4b')?.state === 'cancelled');
    await page.waitForFunction(() => [...document.querySelectorAll('#msgs .ccPick .msCard')].find((x) => x.querySelector('.msName b')?.textContent === 'Gemma 3 4B IT')?.querySelector('.msDlT')?.textContent === 'Durduruldu');
    assert.equal(await cardOf(page, 'Gemma 3 4B IT').locator('button.msGo').textContent(), 'İndir');
    assert.match(await note(page), /^Gemma 3 4B IT indirmesi durduruldu\.$/);
    assert.ok((served['gemma-3-4b-it-Q4_K_M.gguf'] || 0) >= 0);
  });

  await t.test('yazıyla seçim (“gemma 1b”): indirilmiş model açılır', async () => {
    await page.evaluate(() => { window.__dlDelay = 5; });
    await page.fill('#q', 'gemma 1b'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Gemma 3 1B IT/.test(window.defterApp.engine.label) && window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 });
    assert.equal(served['gemma-3-1b-it-Q4_K_M.gguf'], TINY.length, 'yeniden inmedi');
  });

  await t.test('bildirim sohbet kutusunun içinde: yazı yazarken alt satırda, kutu boşken yer tutucunun yerinde; açılır pencere yok', async () => {
    await page.evaluate(() => window.defterApp.toast('Deneme bildirimi'));
    await page.waitForFunction(() => document.querySelector('#cmpNote .cnT')?.textContent === 'Deneme bildirimi');
    assert.equal(await page.evaluate(() => document.getElementById('cmpNote').parentElement.className), 'cmpRow', 'kutu boşken yazı satırında');
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('q'), '::placeholder').color), 'rgba(0, 0, 0, 0)', 'yer tutucu yazı gizli (üst üste binmez)');
    await page.fill('#q', 'yazıyorum');
    await page.waitForFunction(() => document.getElementById('cmpNote').parentElement.classList.contains('cmpFoot'));
    const box = await page.evaluate(() => { const n = document.getElementById('cmpNote').getBoundingClientRect(), c = document.getElementById('composer').getBoundingClientRect(); return { inside: n.top >= c.top && n.bottom <= c.bottom && n.left >= c.left && n.right <= c.right }; });
    assert.equal(box.inside, true, 'bildirim sohbet kutusunun sınırları içinde');
    assert.equal(await page.locator('.snack').count(), 0);
    await page.fill('#q', '');
  });

  await t.test('sayfa yenilenince indirilenler “İndirildi” görünür (önbellekten)', async () => {
    await page.reload(); await page.waitForFunction(() => window.defterApp?.createNb);
    await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 });
    if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
    await page.evaluate(() => window.defterModels.open('chat'));
    await page.waitForSelector('#msgs .ccPick .msCard .msSt');
    for (const n of ['Qwen2.5 0.5B · Kodlama', 'Qwen2.5 1.5B · Kodlama', 'Gemma 3 270M IT']) assert.equal(await cardOf(page, n).locator('.msSt').textContent(), 'İndirildi', n);
    assert.equal(await cardOf(page, 'Gemma 3 4B IT').locator('.msSt').count(), 0, 'durdurulan model indirilmiş sayılmaz');
  });
  assert.deepEqual(errs, []);
});

/* İki yarış (2.1.32'de de vardı; yüklü makinede bu dosyanın testlerini ara sıra düşürüyordu). Burada sıra elle kurulur, şansa bırakılmaz:
   1) Model listesi sunucunun cevabını beklerken indirme durur ya da biter: liste eski durumla çiziliyor, kartın düğmesi kayboluyordu.
   2) Bir model önbellek listesini okurken başka bir indirme biter ve geçici kaydını siler: tarayıcı "dosya bulunamadı" diyor, inmiş model "hata" yazıyordu. */
test('Aynı anda süren işler birbirini bozmaz: liste yenilenirken duran / biten indirme, önbellek okunurken biten başka indirme', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const TINY = tinyGguf(); const served = {};
  const srv = await serve(); t.after(() => srv.close());
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone }); await hfRoute(ctx, TINY, served);
  const { page, errs } = await openApp(ctx, `http://127.0.0.1:${srv.address().port}`);
  const job = (id) => page.evaluate((i) => { const j = window.defterApp.downloads.get(i); return j && { state: j.state, error: String(j.error || '') }; }, 'preset:' + id);
  const until = (id, ...st) => page.waitForFunction(([i, s]) => s.includes(window.defterApp.downloads.get(i)?.state), ['preset:' + id, st], { timeout: 60000 });
  const go = (name, label) => cardOf(page, name).locator('button.msGo', { hasText: new RegExp(`^${label}$`) }).click();
  const speed = (ms) => page.evaluate((d) => { window.__dlDelay = d; }, ms);
  /* liste yenilenir; sunucunun cevabı bekletilir. Dönen işlev cevabı bırakır ve listenin bitmesini bekler. */
  let gate = null; await page.route('**/api/llm/models', async (r) => { const g = gate; if (g) { g.asked(); await g.open; } await r.fulfill({ status: 404, body: '' }).catch(() => {}); });
  const slowList = async () => {
    const g = {}; const asked = new Promise((r) => { g.asked = r; }); g.open = new Promise((r) => { g.done = r; }); gate = g;
    await page.evaluate(() => { window.defterModels.open('chat'); }); await asked;
    return async () => { gate = null; g.done(); await page.waitForFunction(() => { const c = [...document.querySelectorAll('#msgs .ccPick')].at(-1); return c && !/Modeller yükleniyor/.test(c.innerText); }, null, { timeout: 20000 }); await page.waitForTimeout(150); };
  };
  /* önbellek listesi, inen modelin geçici kaydına gelince o indirme bitene kadar bekletilir: kayıt silinmiş olur, hatayı tarayıcının kendisi verir */
  const holdList = (id, file) => page.evaluate(([i, f]) => {
    const P = FileSystemFileHandle.prototype, real = (window.__getFile ||= P.getFile); window.__held = 0;
    P.getFile = async function () {
      if (!window.__held && this.name.startsWith('__metadata____partial__') && this.name.includes(f)) { window.__held = 1; while (window.defterApp.downloads.get(i)?.state === 'downloading') await new Promise((r) => setTimeout(r, 15)); }
      return real.call(this);
    };
  }, ['preset:' + id, file]);
  const started = (id) => page.waitForFunction((i) => { const j = window.defterApp.downloads.get(i); return j?.state === 'downloading' && j.loaded > 0; }, 'preset:' + id, { timeout: 30000 });

  /* açık bir model olsun: hiç model yokken ilk biten kendiliğinden açılır, liste de yeniden okunurdu */
  await speed(2); await page.evaluate(() => { window.defterModels.open('chat'); }); await page.waitForSelector('#msgs .ccPick .msCard');
  await go('Gemma 3 270M IT', 'İndir'); await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 });

  await t.test('liste yenilenirken durdurulan indirme: “Durduruldu” yazar, “İndir” yerinde kalır', async () => {
    await speed(300); await go('Gemma 3 4B IT', 'İndir'); await until('g4b', 'downloading');
    const release = await slowList(); await cardOf(page, 'Gemma 3 4B IT').locator('.msDlX', { hasText: 'Durdur' }).click(); await until('g4b', 'cancelled');
    await release();
    const c = cardOf(page, 'Gemma 3 4B IT');
    assert.equal(await c.locator('.msDlT').textContent(), 'Durduruldu'); assert.deepEqual(await c.locator('button.msGo').allTextContents(), ['İndir']);
  });

  await t.test('liste yenilenirken biten indirme: “Hazır ✓” yazar, “Kullan” görünür', async () => {
    await speed(20); await go('Qwen2.5 0.5B · Kodlama', 'İndir'); await until('q05', 'downloading');
    const release = await slowList(); await until('q05', 'done', 'error'); await release();
    const c = cardOf(page, 'Qwen2.5 0.5B · Kodlama');
    assert.equal(await c.locator('.msDlT').textContent(), 'Hazır ✓'); assert.deepEqual(await c.locator('button.msGo').allTextContents(), ['Kullan']);
  });

  await t.test('bir indirme önbellek listesini okurken öteki biterse ikisi de “Hazır ✓” olur', async () => {
    await speed(60); await go('Gemma 3n E2B IT', 'İndir'); await started('g3n'); await holdList('g3n', 'gemma-3n-E2B');
    await go('Qwen2.5 1.5B · Kodlama', 'İndir'); await page.waitForFunction(() => window.__held === 1, null, { timeout: 20000 });
    await until('g3n', 'done', 'error'); await until('q15', 'done', 'error');
    assert.deepEqual([await job('g3n'), await job('q15')], [{ state: 'done', error: '' }, { state: 'done', error: '' }]);
    const c = cardOf(page, 'Qwen2.5 1.5B · Kodlama'); await c.locator('.msSt').waitFor();
    assert.equal(await c.locator('.msDlT').textContent(), 'Hazır ✓'); assert.deepEqual(await c.locator('button.msGo').allTextContents(), ['Kullan']);
  });

  await t.test('başka bir indirme biterken “Kullan” denen model yine açılır', async () => {
    await speed(60); await go('Gemma 3 1B IT', 'İndir'); await started('g1b'); await holdList('g1b', 'gemma-3-1b');
    await go('Qwen2.5 0.5B · Kodlama', 'Kullan'); await page.waitForFunction(() => window.__held === 1, null, { timeout: 20000 });
    await until('g1b', 'done', 'error'); assert.deepEqual(await job('g1b'), { state: 'done', error: '' });
    await page.waitForFunction(() => /Qwen2\.5 0\.5B/.test(window.defterApp.engine.label) && window.defterApp.engine.kind === 'wllama', null, { timeout: 60000 });
    assert.equal(served['qwen2.5-0.5b-instruct-q4_k_m.gguf'], TINY.length, 'yeniden inmedi');
  });
  assert.deepEqual(errs, []);
});

test('Tarayıcıda görsel modeli: model seçiminden indir (çubukla), “Kullan” → görsel sunucusuz, tarayıcıda üretilir', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  /* taklit ekran kartı + taklit transformers.js: indirme ilerlemesi 4 adımda, görsel 1×1 PNG */
  await ctx.addInitScript(() => { Object.defineProperty(navigator, 'gpu', { configurable: true, value: { requestAdapter: async () => ({ features: new Set() }) } }); });
  let tfHits = 0;
  await ctx.route(TF_URL, (r) => { tfHits++; return r.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: `
    const MB = 1048576; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    export const AutoProcessor = { from_pretrained: async (id, o) => { o.progress_callback({ status: 'progress', file: 'p.json', loaded: MB, total: MB }); return Object.assign(async () => ({ input_ids: [1] }), { num_image_tokens: 4 }); } };
    export const MultiModalityCausalLM = { from_pretrained: async (id, o) => { for (let i = 1; i <= 4; i++) { await wait(300); o.progress_callback({ status: 'progress', file: 'lm.onnx', loaded: i * 300 * MB, total: 1200 * MB }); }
      return { dispose() {}, generate_images: async (a) => { for (let i = 0; i < 4; i++) a.streamer.put(); a.streamer.end?.();
        const b = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
        return [{ toBlob: async () => new Blob([b], { type: 'image/png' }) }]; } }; } };` }); });
  const { page, errs } = await openApp(ctx, base);

  await t.test('Görsel kategorisinde Janus-Pro kartı: “İndir” → çubuk → “Hazır ✓” → “Kullan” → Kullanılıyor', async () => {
    await page.evaluate(() => window.defterModels.open('image'));
    await page.waitForSelector('#msgs .ccPick .msCard');
    const card = cardOf(page, 'Janus-Pro 1B · tarayıcıda görsel');
    await card.locator('button.msGo', { hasText: /^İndir$/ }).click();
    const mid = await page.waitForFunction(() => { const t = [...document.querySelectorAll('#msgs .ccPick .msCard')].find((c) => c.querySelector('.msName b')?.textContent === 'Janus-Pro 1B · tarayıcıda görsel')?.querySelector('.msDl[data-total="1"] .msDlT')?.textContent || ''; return /^İndiriliyor… %(?:[1-9]\d?) · /.test(t) ? t : null; }, null, { timeout: 20000 });
    assert.match(await mid.jsonValue(), /GB|MB/);
    assert.equal(await card.locator('.msDlX').isHidden(), true, 'bu indirme yarıda durdurulamaz: Durdur gösterilmez');
    await page.waitForFunction(() => window.defterApp.downloads.get('webimg')?.state === 'done', null, { timeout: 20000 });
    await page.waitForFunction(() => /indirildi ✓ Hazır\./.test(window.defterApp.noteText()));
    await cardOf(page, 'Janus-Pro 1B · tarayıcıda görsel').locator('button.msGo', { hasText: 'Kullan' }).click();
    await page.waitForFunction(() => window.defterApp.CFG.imgEngine === 'browser');
    await page.waitForFunction(() => [...document.querySelectorAll('#msgs .ccPick .msCard.on .msName b')].some((b) => b.textContent === 'Janus-Pro 1B · tarayıcıda görsel'));
    assert.equal(tfHits, 1);
  });

  await t.test('sohbete “bir kedi resmi çiz” → görsel tarayıcıda üretilir (sunucu yok, onay penceresi yok)', async () => {
    let dialogs = 0; page.on('dialog', (d) => { dialogs++; d.dismiss(); });
    await page.evaluate(() => window.defterModels.close());
    await page.fill('#q', 'bir kedi resmi çiz'); await page.press('#q', 'Enter');
    /* ajan onay kartı: işi tarayıcıdaki model yapacak, "indirildi" yazar */
    await page.waitForFunction(() => /Janus-Pro 1B \(WebGPU; indirildi\)/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 });
    await page.fill('#q', 'tamam'); await page.press('#q', 'Enter');
    await page.waitForSelector('#msgs img[src^="data:image/png"]', { timeout: 30000 });
    assert.equal(dialogs, 0, 'indirme onaylandığı için yeniden sorulmaz');
  });
  assert.deepEqual(errs, []);
});
