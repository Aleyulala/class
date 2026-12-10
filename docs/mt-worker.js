/* Çeviri ajanının arka plan işçisi: NLLB-200 çeviri modelini tarayıcıda (WASM) çalıştırır, sayfa donmaz.
   Model bir kez indirilir, tarayıcının önbelleğinde ('transformers-cache') kalır; sonra internet gerekmez.
   İletiler: { id, type: 'probe' | 'load' | 'translate' | 'clear', ... } → { id, type: 'progress' | 'done' | 'error', ... } */
import { TF_URL } from './webimage.js';
import { MT_MODEL } from './translate-chat.js';

const CACHE = 'transformers-cache';
const fileUrl = (f) => `https://huggingface.co/${MT_MODEL.id}/resolve/main/${f}`;
let tf = null, pipe = null, loading = null;

async function lib() {
  if (!tf) {
    tf = await import(/* @vite-ignore */ TF_URL);
    tf.env.allowLocalModels = false;
    tf.env.useBrowserCache = true;
  }
  return tf;
}
/** model dosyaları önbellekte mi? */
async function probe() {
  if (typeof caches === 'undefined') return { ok: false, have: [], missing: MT_MODEL.files };
  const c = await caches.open(CACHE);
  const have = [], missing = [];
  for (const f of MT_MODEL.files) ((await c.match(fileUrl(f))) ? have : missing).push(f);
  return { ok: !missing.length, have, missing };
}
function load(post) {
  if (pipe) return Promise.resolve(pipe);
  if (!loading) {
    loading = (async () => {
      const t = await lib();
      pipe = await t.pipeline('translation', MT_MODEL.id, {
        dtype: 'q8', device: 'wasm',
        progress_callback: (p) => { if (p && (p.status === 'progress' || p.status === 'done' || p.status === 'initiate')) post({ type: 'progress', file: p.file || '', loaded: Number(p.loaded) || 0, total: Number(p.total) || 0, status: p.status }); },
      });
      return pipe;
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
}
async function clear() {
  pipe = null; loading = null;
  if (typeof caches === 'undefined') return { removed: 0 };
  const c = await caches.open(CACHE); let removed = 0;
  for (const req of await c.keys()) if (req.url.includes(`/${MT_MODEL.id}/`)) { await c.delete(req); removed++; }
  return { removed };
}

self.onmessage = async (e) => {
  const { id, type } = e.data || {};
  const post = (m) => self.postMessage({ id, ...m });
  try {
    if (type === 'probe') return post({ type: 'done', ...(await probe()) });
    if (type === 'clear') return post({ type: 'done', ...(await clear()) });
    if (type === 'load') { await load(post); return post({ type: 'done' }); }
    if (type === 'translate') {
      const p = await load(post);
      const { text, src, tgt } = e.data;
      const out = await p(String(text || ''), { src_lang: src, tgt_lang: tgt, max_new_tokens: 512 });
      return post({ type: 'done', text: String(out?.[0]?.translation_text ?? '') });
    }
    post({ type: 'error', message: 'Bilinmeyen istek: ' + type });
  } catch (err) {
    post({ type: 'error', message: String(err?.message || err) });
  }
};
