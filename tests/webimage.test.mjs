import test from 'node:test';
import assert from 'node:assert/strict';
import { progressTracker, janusOptions, webImage, WEBIMG_MODEL, TF_URL, webImageReady, preloadWebImage, unloadWebImage } from '../docs/webimage.js';

test('tarayıcıda görsel: sabit sürümlü kitaplık ve model, fp16 / fp32 seçenekleri', () => {
  assert.match(TF_URL, /@huggingface\/transformers@3\.8\.1$/);
  assert.equal(WEBIMG_MODEL, 'onnx-community/Janus-Pro-1B-ONNX');
  assert.equal(janusOptions(true).dtype.language_model, 'q4f16');
  assert.equal(janusOptions(false).dtype.gen_head, 'fp32');
  assert.equal(janusOptions(true).device.language_model, 'webgpu');
});

test('indirme ilerlemesi dosyalar toplanarak gösterilir', () => {
  const seen = []; const p = progressTracker((t, v) => seen.push([t, Math.round(v)]));
  p({ status: 'progress', file: 'a.onnx', loaded: 100 << 20, total: 400 << 20 });
  p({ status: 'progress', file: 'b.onnx', loaded: 0, total: 600 << 20 });
  p({ status: 'done', file: 'a.onnx' });
  assert.deepEqual(seen.at(-1), ['Görsel modeli indiriliyor (yalnız ilk seferde)… 100 MB / 1000 MB', 10]);
  assert.equal(seen.length, 2);
});

test('WebGPU yoksa dürüst hata; varsa (taklit kitaplıkla) üretim akışı ve ilerleme', async () => {
  await assert.rejects(webImage('kedi'), /WebGPU yok/);
  assert.equal(await webImageReady(), false);
  const g = globalThis; const prevNav = Object.getOwnPropertyDescriptor(g, 'navigator'); const prevFR = g.FileReader;
  Object.defineProperty(g, 'navigator', { value: { gpu: { requestAdapter: async () => ({ features: new Set(['shader-f16']) }) } }, configurable: true });
  g.FileReader = class { readAsDataURL(b) { b.arrayBuffer().then((buf) => { this.result = 'data:image/png;base64,' + Buffer.from(buf).toString('base64'); this.onload(); }); } };
  let opts = null, args = null;
  const tf = {
    AutoProcessor: { from_pretrained: async () => Object.assign(async (conv, o) => { assert.equal(o.chat_template, 'text_to_image'); assert.equal(conv[0].content, 'a red cat'); return { input_ids: [1] }; }, { num_image_tokens: 16 }) },
    MultiModalityCausalLM: { from_pretrained: async (id, o) => { opts = o; return { generate_images: async (a) => { args = a; for (let i = 0; i < 16; i++) a.streamer.put(); a.streamer.end(); return [{ toBlob: async () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }) }]; } }; } },
  };
  const steps = [];
  try {
    assert.equal(await webImageReady(), true, 'ekran kartı varsa hazır');
    const url = await webImage('a red cat', (t, p) => steps.push([t, p]), null, { importer: async () => tf });
    assert.equal(url, 'data:image/png;base64,iVBORw==');
    assert.equal(opts.dtype.language_model, 'q4f16');
    assert.equal(args.min_new_tokens, 16); assert.equal(args.max_new_tokens, 16); assert.equal(args.do_sample, true);
    assert.deepEqual(steps.at(-1), ['Tarayıcıda görsel üretiliyor… 16/16', 100]);
  } finally {
    if (prevNav) Object.defineProperty(g, 'navigator', prevNav); else delete g.navigator;
    g.FileReader = prevFR;
  }
});

test('model sayfasındaki İndir: model önceden indirilir, ilerleme bayt olarak (yüklenen, toplam) bildirilir', async () => {
  await assert.rejects(preloadWebImage(() => {}), /WebGPU yok/);
  const g = globalThis; const prevNav = Object.getOwnPropertyDescriptor(g, 'navigator');
  Object.defineProperty(g, 'navigator', { value: { gpu: { requestAdapter: async () => ({ features: new Set() }) } }, configurable: true });
  const MB = 1 << 20; const seen = [];
  const tf = {
    AutoProcessor: { from_pretrained: async (id, o) => { o.progress_callback({ status: 'progress', file: 'p.json', loaded: MB, total: MB }); return Object.assign(async () => ({}), { num_image_tokens: 4 }); } },
    MultiModalityCausalLM: { from_pretrained: async (id, o) => { o.progress_callback({ status: 'progress', file: 'lm.onnx', loaded: 10 * MB, total: 99 * MB }); o.progress_callback({ status: 'progress', file: 'lm.onnx', loaded: 99 * MB, total: 99 * MB }); return { generate_images: async () => [] }; } },
  };
  try {
    await unloadWebImage(); /* önceki testte açılan taklit model bellekten atılır: indirme baştan izlenir */
    assert.equal(await preloadWebImage((a, b) => seen.push([a / MB, b / MB]), { importer: async () => tf }), true);
    assert.deepEqual(seen, [[1, 1], [11, 100], [100, 100]]);
  } finally { if (prevNav) Object.defineProperty(g, 'navigator', prevNav); else delete g.navigator; }
});
