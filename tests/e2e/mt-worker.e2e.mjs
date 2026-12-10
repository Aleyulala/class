/* Çeviri ajanının arka plan işçisi (docs/mt-worker.js) gerçek dosyasıyla; transformers.js kitaplığı TEST TAKLİDİ
   (gerçek kitaplık ve NLLB-200 modeli bu ortamdan indirilemez).
   Denenen: işçi modül olarak açılır, kitaplığı doğru ayarlarla çağırır (çeviri hattı, model adı, q8, wasm, yerel model yok),
   ilerleme iletir, çeviriye NLLB dil kodlarını geçirir, model bir kez yüklenir, hata iletisi geri döner. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const FAKE_TF = `
  export const env = { allowLocalModels: true, useBrowserCache: false };
  self.__tf = { calls: [] };
  export async function pipeline(task, model, opts) {
    self.__tf.calls.push(['pipeline', task, model, opts.dtype, opts.device, env.allowLocalModels, env.useBrowserCache]);
    opts.progress_callback?.({ status: 'initiate', file: 'onnx/encoder_model_quantized.onnx' });
    opts.progress_callback?.({ status: 'progress', file: 'onnx/encoder_model_quantized.onnx', loaded: 50, total: 100 });
    opts.progress_callback?.({ status: 'done', file: 'onnx/encoder_model_quantized.onnx' });
    return async (text, o) => {
      if (text === 'boom') throw new Error('model patladı');
      return [{ translation_text: o.tgt_lang + '|' + o.src_lang + '|' + o.max_new_tokens + '|' + text + '|' + self.__tf.calls.length }];
    };
  }`;

test('Çeviri işçisi (mt-worker.js) taklit kitaplıkla', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, {});
  let tfHits = 0;
  await ctx.route('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1', (r) => { tfHits++; return r.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: FAKE_TF }); });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  const r = await page.evaluate(async () => {
    const w = new Worker(new URL('./mt-worker.js', location.href), { type: 'module' });
    const prog = []; let id = 0;
    const call = (msg) => new Promise((res) => {
      const my = ++id;
      const on = (e) => { if (e.data.id !== my) return; if (e.data.type === 'progress') { prog.push(e.data); return; } w.removeEventListener('message', on); res(e.data); };
      w.addEventListener('message', on); w.postMessage({ id: my, ...msg });
    });
    const load = await call({ type: 'load' });
    const a = await call({ type: 'translate', text: 'Good morning', src: 'eng_Latn', tgt: 'tur_Latn' });
    const b = await call({ type: 'translate', text: 'Hallo', src: 'deu_Latn', tgt: 'tur_Latn' });
    const bad = await call({ type: 'translate', text: 'boom', src: 'eng_Latn', tgt: 'tur_Latn' });
    const unk = await call({ type: 'nope' });
    w.terminate();
    return { load, a, b, bad, unk, prog };
  });
  assert.equal(r.load.type, 'done');
  assert.deepEqual(r.prog.map((p) => [p.status, p.file, p.loaded, p.total]), [
    ['initiate', 'onnx/encoder_model_quantized.onnx', 0, 0], ['progress', 'onnx/encoder_model_quantized.onnx', 50, 100], ['done', 'onnx/encoder_model_quantized.onnx', 0, 0]]);
  assert.equal(r.a.text, 'tur_Latn|eng_Latn|512|Good morning|1', 'NLLB dil kodları ve üst sınır geçti');
  assert.equal(r.b.text, 'tur_Latn|deu_Latn|512|Hallo|1', 'model ikinci kez yüklenmedi');
  assert.deepEqual([r.bad.type, r.bad.message], ['error', 'model patladı']);
  assert.equal(r.unk.type, 'error');
  assert.equal(tfHits, 1, 'kitaplık bir kez indi');
  assert.deepEqual(errs, []);
});

test('Çeviri işçisi: pipeline ayarları (model, q8, wasm, yerel model kapalı, tarayıcı önbelleği açık)', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, {});
  /* pipeline çağrısını çeviri metnine yazdıran taklit: işçinin içindeki değerleri dışarıdan görmek için */
  await ctx.route('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1', (r) => r.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: `
    export const env = { allowLocalModels: true, useBrowserCache: false };
    export async function pipeline(task, model, opts) { const seen = JSON.stringify([task, model, opts.dtype, opts.device, env.allowLocalModels, env.useBrowserCache]); return async () => [{ translation_text: seen }]; }` }));
  const page = await ctx.newPage();
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  const out = await page.evaluate(() => new Promise((res) => {
    const w = new Worker(new URL('./mt-worker.js', location.href), { type: 'module' });
    w.onmessage = (e) => { if (e.data.type !== 'progress') { w.terminate(); res(e.data.text); } };
    w.postMessage({ id: 1, type: 'translate', text: 'x', src: 'eng_Latn', tgt: 'tur_Latn' });
  }));
  assert.deepEqual(JSON.parse(out), ['translation', 'Xenova/nllb-200-distilled-600M', 'q8', 'wasm', false, true]);
});
