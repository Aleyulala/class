import { plainModel } from './providers.js';

export const estimateTokens = (text) => {
  const s = String(text || '').trim();
  if (!s) return 0;
  const words = s.split(/\s+/).length;
  return Math.max(1, Math.ceil(s.length / 4 + words * 0.15));
};

const blank = () => ({ total: 0, prompt: 0, completion: 0, calls: 0, byKind: {}, lastAt: 0, events: [] });
const nf = new Intl.NumberFormat('tr-TR');
const fmt = (n) => nf.format(Math.round(Number(n) || 0));
const num = (x) => x.toLocaleString('tr', { maximumFractionDigits: x >= 10 ? 0 : 1 });
const mb = (bytes) => { const m = Math.max(0, Number(bytes) || 0) / 1048576; return m >= 1024 ? `${num(m / 1024)} GB` : m >= 1 ? `${num(m)} MB` : `${Math.round(m * 1024)} KB`; };

export function createUsage(DB) {
  let cache = null;
  const listeners = new Set();
  const get = async () => {
    if (cache) return cache;
    let raw;
    try { raw = await DB.get('usage'); } catch {}
    cache = { ...blank(), ...(raw || {}) };
    return cache;
  };
  const emit = (data) => listeners.forEach((fn) => { try { fn(data); } catch {} });
  const add = async (rec = {}) => {
    const cur = await get();
    const prompt = Math.max(0, Math.round(Number(rec.prompt) || 0));
    const completion = Math.max(0, Math.round(Number(rec.completion) || 0));
    const total = prompt + completion;
    const kind = String(rec.kind || 'sohbet').slice(0, 24);
    const at = Date.now();
    const data = {
      ...cur,
      total: cur.total + total,
      prompt: cur.prompt + prompt,
      completion: cur.completion + completion,
      calls: cur.calls + (total ? 1 : 0),
      byKind: { ...cur.byKind, [kind]: (cur.byKind[kind] || 0) + total },
      lastAt: at,
      events: total ? [{ at, kind, label: String(rec.label || '').slice(0, 72), prompt, completion, total }, ...(cur.events || [])].slice(0, 40) : cur.events || [],
    };
    cache = data;
    try { await DB.set('usage', data); } catch {}
    emit(data);
    return data;
  };
  const reset = async () => {
    const data = blank(); cache = data;
    try { await DB.set('usage', data); } catch {}
    emit(data);
    return data;
  };
  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  const reload = async () => { cache = null; emit(await get()); }; /* kayıt dışarıdan değişti (yedek yüklendi) */
  return { get, add, reset, subscribe, reload };
}

export function mountUsageHome(root, usage, { onOpenModel, toast } = {}) {
  const host = typeof root === 'string' ? document.querySelector(root) : root;
  if (!host) return;
  host.innerHTML = `<article class="usageCard" aria-label="Token kullanımı">
    <div class="usageTotal"><b id="usageTotal">0</b><small>toplam token</small></div>
    <p class="usageDesc">Sohbet, stüdyo ve ajanlarda harcanan tahmini token. Yalnızca bu cihazda saklanır.</p>
    <div class="usageBars" aria-hidden="true"><i id="usageIn" class="uIn"></i><i id="usageOut" class="uOut"></i></div>
    <div class="usageStats">
      <div class="usageStat"><b id="usagePrompt">0</b><small>girdi</small></div>
      <div class="usageStat"><b id="usageCompletion">0</b><small>çıktı</small></div>
      <div class="usageStat"><b id="usageCalls">0</b><small>istek</small></div>
    </div>
    <div class="usageFoot"><span class="usageKinds" id="usageKinds">Henüz kullanım yok</span><span class="usageActs"><button type="button" id="usageModel">Model</button><button type="button" id="usageReset">Sıfırla</button></span></div>
  </article>`;
  const out = {
    total: host.querySelector('#usageTotal'), prompt: host.querySelector('#usagePrompt'), completion: host.querySelector('#usageCompletion'),
    calls: host.querySelector('#usageCalls'), kinds: host.querySelector('#usageKinds'), barIn: host.querySelector('#usageIn'), barOut: host.querySelector('#usageOut'),
  };
  const paint = (d) => {
    const total = Math.max(0, Number(d?.total) || 0);
    const prompt = Math.max(0, Number(d?.prompt) || 0);
    const completion = Math.max(0, Number(d?.completion) || 0);
    out.total.textContent = fmt(total);
    out.prompt.textContent = fmt(prompt);
    out.completion.textContent = fmt(completion);
    out.calls.textContent = fmt(d?.calls || 0);
    out.barIn.style.width = `${total ? (prompt / total) * 100 : 0}%`; out.barOut.style.width = `${total ? 100 - (prompt / total) * 100 : 0}%`; /* kullanım yokken çubuk boş */
    const kinds = Object.entries(d?.byKind || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    out.kinds.textContent = kinds.length ? kinds.map(([k, v]) => `${k} ${fmt(v)}`).join(' · ') : 'Henüz kullanım yok';
  };
  host.querySelector('#usageReset').onclick = async () => { await usage.reset(); toast?.('Token kullanımı sıfırlandı.'); };
  host.querySelector('#usageModel').onclick = () => onOpenModel?.();
  usage.subscribe(paint);
  usage.get().then(paint).catch(() => paint(blank()));
}

export function mountRamPanel(root, { getEngine, perf, onOpenModel, watch } = {}) {
  const host = typeof root === 'string' ? document.querySelector(root) : root;
  if (!host) return () => {};
  /* Sade: hangi model çalışıyor, bellek ve depolama ne kadar dolu */
  host.innerHTML = `<article class="ramCard ramBanner" aria-label="Çalışan model, bellek ve depolama">
    <div class="ramTop">
      <span class="ramNow">Çalışan model<b id="ramEngine">Seçilmedi</b></span>
      <button type="button" id="ramModel">Değiştir</button>
    </div>
    <div class="ramMeters">
      <div class="ramMeter">
        <div class="ramLine"><span>Bellek</span><b id="ramVal">—</b></div>
        <div class="ramTrack" aria-hidden="true"><i id="ramBar"></i></div>
      </div>
      <div class="ramMeter">
        <div class="ramLine"><span>Depolama</span><b id="ramDisk">—</b></div>
        <div class="ramTrack ramTrackDisk" aria-hidden="true"><i id="ramDiskBar"></i></div>
      </div>
    </div>
    <div class="ramFoot"><span id="ramPerf"></span><span id="ramPerfLatency" hidden></span></div>
  </article>`;
  const val = host.querySelector('#ramVal'), bar = host.querySelector('#ramBar');
  const diskEl = host.querySelector('#ramDisk'), diskBar = host.querySelector('#ramDiskBar'), engineLine = host.querySelector('#ramEngine');
  const perfLine = host.querySelector('#ramPerf'), perfLatency = host.querySelector('#ramPerfLatency');
  let rustReady = false;
  const paintPerf = (state = {}) => {
    rustReady = Boolean(state.available);
    const cores = navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} çekirdek` : '';
    const acc = rustReady ? 'hızlandırma açık' : navigator.gpu ? 'ekran kartı kullanılabilir' : '';
    perfLine.textContent = [cores, acc].filter(Boolean).join(' · ');
    perfLatency.textContent = rustReady && state.latency ? `${state.latency} ms` : '';
  };
  paintPerf({});
  const unsubPerf = perf?.subscribe?.(paintPerf);
  host.querySelector('#ramModel').onclick = () => onOpenModel?.();
  const paintEngine = () => { const e = getEngine?.() || {}; engineLine.textContent = e.kind === 'none' || !e.kind ? 'Seçilmedi' : plainModel(e.label || e.kind); };
  watch?.(paintEngine); paintEngine();
  let busy = false;
  const measure = async () => {
    if (busy || document.hidden || !host.getClientRects().length) return; /* ana sayfa görünmüyorken ölçüm yapılmaz */
    busy = true;
    let bytes = 0;
    try { if (typeof performance.measureUserAgentSpecificMemory === 'function') bytes = Number((await performance.measureUserAgentSpecificMemory())?.bytes) || 0; } catch { /* tarayıcı izin vermiyor */ }
    if (!bytes) bytes = Number(performance.memory?.usedJSHeapSize) || 0;
    const devGb = Number(navigator.deviceMemory) || 0, limit = devGb ? devGb * 1024 ** 3 : Number(performance.memory?.jsHeapSizeLimit) || 0;
    val.textContent = bytes ? `${mb(bytes)}${devGb ? ` / ≈${devGb} GB` : ''}` : devGb ? `≈${devGb} GB` : 'bilinmiyor';
    bar.style.width = `${bytes && limit ? Math.min(100, Math.max(2, (bytes / limit) * 100)) : 0}%`;
    try {
      const est = await navigator.storage?.estimate?.(), u = Number(est?.usage) || 0, q = Number(est?.quota) || 0;
      if (u || q) { diskEl.textContent = q ? `${mb(u)} / ${mb(q)}` : mb(u); diskBar.style.width = `${q ? Math.min(100, Math.max(2, (u / q) * 100)) : 0}%`; }
    } catch { /* depolama bilgisi yok */ }
    busy = false;
  };
  const timer = setInterval(measure, 8000);
  document.addEventListener('visibilitychange', measure);
  measure();
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', measure); unsubPerf?.(); };
}
