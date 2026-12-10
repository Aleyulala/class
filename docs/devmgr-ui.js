/* Cihaz yöneticisi kartı (sohbette, adım adım). app.js "cihaz yöneticisi", "npu", "gpu", "bellek durumu", "belleği temizle",
   "bellek profili 6 gb yap", "indirilen modeller" yazılınca bu modülü yükler.
   Gösterilen her değer ölçülür; ölçülemeyen (tarayıcıda GPU/NPU yük yüzdesi) "ölçülemez" diye yazılır, uydurulmaz.
   Yerel sunucu açıksa bilgisayarın gerçek işlemci, RAM ve (NVIDIA'da) ekran kartı yükü /api/device-stats'tan gelir. */
import { MEM_PROFILES, planCleanup, memTotals, fmtMb, agoText, groupCacheUrls } from './devmgr.js';

let X = null; /* app.js bağlamı: stepCard, userSaid, el, toast, CFG, saveCfg, MOBILE, mem, server, activeTasks, ggufList */
const VIA = 'Cihaz yöneticisi';
const MB = 1048576;

/* ---------- ölçümler ---------- */
let gpuInfo = null;
async function gpuProbe() {
  if (gpuInfo) return gpuInfo;
  if (!navigator.gpu) return (gpuInfo = { ok: false, text: 'WebGPU yok — tarayıcıdaki modeller işlemcide (WASM) çalışır.' });
  try {
    const a = await navigator.gpu.requestAdapter();
    if (!a) return (gpuInfo = { ok: false, text: 'WebGPU açık ama ekran kartına ulaşılamadı (sürücü ya da tarayıcı ayarı); modeller işlemcide çalışır.' });
    const i = a.info || (await a.requestAdapterInfo?.().catch(() => null)) || {};
    const name = [i.vendor, i.architecture].filter(Boolean).join(' · ') || i.description || 'ekran kartı';
    return (gpuInfo = { ok: true, soft: !!(a.isFallbackAdapter || i.isFallbackAdapter), f16: !!a.features?.has?.('shader-f16'), text: name });
  } catch (e) { return (gpuInfo = { ok: false, text: 'Ekran kartı sorgulanamadı: ' + (e?.message || e) }); }
}
const npuText = () => ('ml' in navigator
  ? 'Tarayıcıda WebNN arayüzü var (deneysel). Class’ın modelleri şimdilik NPU’da değil, işlemci ya da ekran kartında çalışır.'
  : 'Tarayıcı NPU’ya erişim vermiyor (WebNN yok). Class’ın modelleri işlemci (WASM) ya da ekran kartı (WebGPU) üzerinde çalışır.');
async function pageMem() {
  try { if (typeof performance.measureUserAgentSpecificMemory === 'function' && self.crossOriginIsolated) { const m = await performance.measureUserAgentSpecificMemory(); if (m?.bytes) return { mb: m.bytes / MB, label: 'sayfanın toplam belleği' }; } } catch {}
  if (performance.memory?.usedJSHeapSize) return { mb: performance.memory.usedJSHeapSize / MB, label: 'JavaScript yığını (model belleği dahil değil)' };
  return null;
}
/* arayüz takılmaları: tarayıcının "uzun görev" kaydı (50 ms'den uzun ana iş parçacığı işi). Desteklemeyen tarayıcıda ölçülmez. */
const longs = [];
let longObs = null;
function watchLong() {
  if (longObs || typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes?.includes('longtask')) return !!longObs;
  try { longObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) longs.push([performance.now(), e.duration]); if (longs.length > 300) longs.splice(0, longs.length - 300); }); longObs.observe({ type: 'longtask', buffered: true }); } catch { longObs = null; }
  return !!longObs;
}
function jank() {
  if (!longObs) return null;
  const now = performance.now(); const xs = longs.filter(([t]) => now - t < 10000);
  return { n: xs.length, ms: Math.round(xs.reduce((a, [, d]) => a + d, 0)) };
}
async function storage() { try { const e = await navigator.storage?.estimate?.(); return e ? { used: (e.usage || 0) / MB, quota: (e.quota || 0) / MB } : null; } catch { return null; } }
async function hostStats() {
  try { if (!(await X.server())) return null; const r = await fetch('/api/device-stats'); if (!r.ok) return null; const j = await r.json(); return j?.ok ? j : null; } catch { return null; }
}

/* ---------- canlı panel ---------- */
const row = (k, v, sub, cls = '') => X.el('div', { className: 'dmRow' + (cls ? ' ' + cls : '') }, X.el('span', { className: 'dmK', textContent: k }), X.el('div', { className: 'dmV' }, X.el('b', { textContent: v }), sub ? X.el('small', { textContent: sub }) : ''));
const meter = (pct, warn) => { const i = X.el('i'); i.style.width = `${Math.max(2, Math.min(100, pct))}%`; return X.el('div', { className: 'dmMeter' + (warn ? ' warn' : ''), role: 'meter', ariaValueNow: String(Math.round(pct)), ariaValueMin: '0', ariaValueMax: '100', ariaLabel: 'doluluk' }, i); };

async function snapshot() {
  const [gpu, pm, st, items, host] = await Promise.all([gpuProbe(), pageMem(), storage(), X.mem.items(), hostStats()]);
  return { gpu, pm, st, items, host, prof: X.mem.profile(), jank: jank(), tasks: X.activeTasks(), log: X.mem.log.slice(-3) };
}
function paint(box, s) {
  const dm = Number(navigator.deviceMemory) || 0, cores = navigator.hardwareConcurrency || 0;
  const kids = [];
  kids.push(row('Bu cihaz', [dm ? `≈ ${dm} GB bellek` : 'bellek bilinmiyor', cores ? `${cores} çekirdek` : ''].filter(Boolean).join(' · '),
    dm ? 'Tarayıcının bildirdiği yuvarlanmış değer; kesin bellek değil.' : 'Bu tarayıcı cihaz belleğini bildirmiyor.'));
  kids.push(row('Ekran kartı (GPU)', s.gpu.ok ? s.gpu.text : 'kullanılamıyor', s.gpu.ok ? `WebGPU hazır${s.gpu.soft ? ' (yazılım sürücüsü, yavaş)' : ''}${s.gpu.f16 ? ' · yarım duyarlık var' : ''}` : s.gpu.text));
  kids.push(row('NPU', 'ml' in navigator ? 'WebNN var (deneysel)' : 'erişilemiyor', npuText()));
  if (s.host) {
    const g = s.host.gpu?.[0];
    kids.push(row('Bilgisayar (yerel sunucu)', `işlemci ${s.host.cpu.pct ?? '—'}% · RAM ${fmtMb(s.host.ram.usedMb)} / ${fmtMb(s.host.ram.totalMb)}`, g ? `${g.name}: yük ${g.utilPct ?? '—'}% · bellek ${g.memUsedMb != null ? fmtMb(g.memUsedMb) : '—'} / ${g.memTotalMb != null ? fmtMb(g.memTotalMb) : '—'}` : s.host.gpuNote));
    kids.push(meter(s.host.ram.totalMb ? (s.host.ram.usedMb / s.host.ram.totalMb) * 100 : 0, s.host.ram.freeMb < 1024));
  } else kids.push(row('Yük', 'GPU / NPU yüzdesi ölçülemez', 'Tarayıcı ekran kartı ve NPU doluluğunu vermez. Class yerel sunucuyla açılırsa bilgisayarın gerçek işlemci, RAM ve (NVIDIA’da) ekran kartı yükü burada görünür.', 'dmMuted'));
  kids.push(row('Sayfa belleği', s.pm ? fmtMb(s.pm.mb) : 'ölçülemiyor', s.pm ? s.pm.label : 'Bu tarayıcı sayfa belleğini vermiyor.'));
  kids.push(row('Akıcılık', s.jank ? (s.jank.n ? `son 10 sn: ${s.jank.n} takılma (${s.jank.ms} ms)` : 'son 10 sn: takılma yok') : 'ölçülemiyor', s.jank ? 'Arayüzü 50 ms’den uzun durduran işler sayılır.' : 'Bu tarayıcı uzun görev kaydı tutmuyor.'));
  const tot = memTotals(s.items, s.prof);
  const live = s.items.filter((x) => x.loaded);
  kids.push(row('Açık modeller (bu sekme)', live.length ? `${live.length} model · ≈ ${fmtMb(tot.usedMb)} / ${fmtMb(tot.budgetMb)} bütçe` : 'açık model yok', live.length ? 'Boyutlar indirilen dosyadan; gerçek bellek biraz daha fazladır.' : 'Sohbet modeli (tarayıcıda), çeviri modeli ya da görsel modeli kullanınca burada görünür.'));
  if (live.length) kids.push(meter(tot.pct, tot.over));
  const now = Date.now();
  for (const x of live) {
    const state = x.busy ? 'çalışıyor' : `boşta · son kullanım ${agoText(now - (x.lastUsed || now))}`;
    kids.push(X.el('div', { className: 'dmModel' }, X.el('i', { className: 'dmDot' + (x.busy ? ' busy' : ' on'), ariaHidden: 'true' }),
      X.el('span', { textContent: x.name }), X.el('small', { textContent: [x.unit, x.mb ? `≈ ${fmtMb(x.mb)}` : '', state].filter(Boolean).join(' · ') })));
  }
  const pr = s.prof;
  kids.push(row('Bellek profili', `${pr.label}${pr.auto ? ' (otomatik)' : ''} · bütçe ${fmtMb(pr.budgetMb)}`, `${X.CFG.mem?.auto === false ? 'Otomatik temizleme kapalı.' : `${pr.idleMin} dk boşta kalan yardımcı model kendiliğinden boşaltılır; bütçe aşılırsa en eski kullanılan da.`} Boşaltmak indirilen dosyayı silmez.`));
  kids.push(row('Süren işler', s.tasks ? `${s.tasks} iş çalışıyor` : 'şu an iş yok', ''));
  if (s.st) kids.push(row('Depolama', `${fmtMb(s.st.used)} kullanılıyor`, s.st.quota ? `Tarayıcının bu siteye ayırdığı alan ≈ ${fmtMb(s.st.quota)}` : ''));
  if (s.log.length) kids.push(X.el('ul', { className: 'dmLog' }, ...s.log.map((l) => X.el('li', { textContent: `${new Date(l.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} · ${l.text}` }))));
  box.replaceChildren(...kids);
}
/** kart açık kaldıkça 2 sn'de bir yenilenir; sekme gizliyken durur */
function livePanel(card) {
  watchLong();
  const box = X.el('div', { className: 'dmPanel', ariaLive: 'off' }, X.el('small', { className: 'ccWho', textContent: 'Ölçülüyor…' }));
  let t = 0, last = null;
  const tick = async () => {
    if (!card.alive()) { clearInterval(t); return; }
    if (document.hidden) return;
    try { last = await snapshot(); paint(box, last); } catch (e) { box.replaceChildren(X.el('small', { className: 'ccWarn', textContent: 'Ölçülemedi: ' + (e?.message || e) })); }
  };
  tick(); t = setInterval(tick, 2000);
  return { box, stop: () => clearInterval(t), last: () => last, tick };
}
function summary(s) {
  if (!s) return '';
  const live = s.items.filter((x) => x.loaded); const tot = memTotals(s.items, s.prof);
  return [
    `**Cihaz durumu** · ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`,
    [`- Ekran kartı: ${s.gpu.ok ? s.gpu.text : 'kullanılamıyor'}`, `- NPU: ${'ml' in navigator ? 'WebNN var (deneysel), kullanılmıyor' : 'erişilemiyor'}`,
      s.host ? `- Bilgisayar: işlemci ${s.host.cpu.pct ?? '—'}%, RAM ${fmtMb(s.host.ram.usedMb)} / ${fmtMb(s.host.ram.totalMb)}${s.host.gpu?.[0] ? `, ${s.host.gpu[0].name} yük ${s.host.gpu[0].utilPct ?? '—'}%` : ''}` : '- GPU / NPU yük yüzdesi: tarayıcıdan ölçülemez',
      `- Açık modeller: ${live.length ? live.map((x) => x.name).join(', ') + ` (≈ ${fmtMb(tot.usedMb)})` : 'yok'}`,
      `- Bellek profili: ${s.prof.label}${s.prof.auto ? ' (otomatik)' : ''}, bütçe ${fmtMb(s.prof.budgetMb)}, ${X.CFG.mem?.auto === false ? 'otomatik temizleme kapalı' : `${s.prof.idleMin} dk boşta kalan boşaltılır`}`].join('\n'),
    'Yeniden açmak için “cihaz yöneticisi” yaz.',
  ].join('\n\n');
}

/* ---------- işlemler ---------- */
async function unloadPlan(plan) {
  const done = [];
  for (const p of plan) { try { if (await X.mem.unload(p.id, p.why)) done.push(p); } catch (e) { X.toast(`${p.name} boşaltılamadı: ${e?.message || e}`); } }
  return done;
}
const freed = (xs) => xs.length ? `${xs.map((x) => x.name).join(', ')} boşaltıldı${xs.some((x) => x.mb) ? ` (≈ ${fmtMb(xs.reduce((a, x) => a + (x.mb || 0), 0))} serbest)` : ''}.` : '';

function profileAsk(card, back) {
  const cur = X.CFG.mem?.profile || 'auto'; const autoId = X.mem.autoId();
  const o = (id, label, sub) => ({ label, sub, on: cur === id, say: id === 'auto' ? ['otomatik', 'oto'] : [`${id} gb`, id], run: () => { X.CFG.mem = { ...(X.CFG.mem || {}), profile: id }; X.saveCfg(); X.mem.log.push({ at: Date.now(), text: `Bellek profili: ${id === 'auto' ? 'otomatik' : MEM_PROFILES[id].label}` }); autoAsk(card, back); } });
  card.ask({ title: 'Bellek profili hangisi olsun?', short: 'Profil', who: 'Profil, Class’ın bu sekmede açık tuttuğu modeller için bir bütçe (yumuşak sınır) ve boşta kalma süresidir. Bütçe aşılırsa en uzun süredir kullanılmayan model boşaltılır.',
    opts: [o('auto', `Otomatik (${MEM_PROFILES[autoId].label})`, 'Cihazın bildirdiği belleğe göre'), ...['4', '6', '8'].map((id) => o(id, MEM_PROFILES[id].label, `bütçe ${fmtMb(MEM_PROFILES[id].budgetMb)} · ${MEM_PROFILES[id].idleMin} dk boşta → boşalt`))],
    cancel: { label: 'Geri', run: back } });
}
function autoAsk(card, back) {
  const on = X.CFG.mem?.auto !== false;
  const set = (v) => () => { X.CFG.mem = { ...(X.CFG.mem || {}), auto: v }; X.saveCfg(); X.mem.log.push({ at: Date.now(), text: `Otomatik temizleme ${v ? 'açık' : 'kapalı'}` }); back(); };
  card.ask({ title: 'Otomatik temizleme açık mı kalsın?', short: 'Otomatik', who: 'Açıkken boşta kalan modeller kendiliğinden bellekten atılır; olunca küçük bir bildirim çıkar. Kapalıyken yalnız sen “belleği temizle” deyince boşaltılır.',
    opts: [{ label: 'Açık', on, done: 'açık', say: ['ac', 'acik', 'evet'], run: set(true) }, { label: 'Kapalı', on: !on, done: 'kapalı', say: ['kapali', 'kapat', 'hayir'], run: set(false) }], cancel: false });
}
async function cleanAsk(card, back) {
  const items = await X.mem.items(); const plan = planCleanup(items, X.mem.profile(), Date.now(), { force: true });
  const busyOnes = items.filter((x) => x.loaded && x.busy);
  const chat = items.find((x) => x.id === 'chat' && x.loaded && !x.busy);
  const msg = plan.length ? freed(await unloadPlan(plan)) : '';
  if (chat) {
    card.ask({ title: 'Sohbet modeli de boşaltılsın mı?', short: 'Sohbet modeli', who: `${msg ? msg + ' ' : ''}${chat.name}${chat.mb ? ` · ≈ ${fmtMb(chat.mb)}` : ''}: boşaltılırsa bir sonraki mesajda önbellekten yeniden açılır (birkaç saniye sürer, yeniden indirilmez).`,
      opts: [{ label: 'Boşalt', done: 'boşaltıldı', say: ['bosalt', 'evet'], run: async () => { const d = await unloadPlan([{ id: 'chat', name: chat.name, mb: chat.mb, why: 'elle' }]); back([msg, freed(d)].filter(Boolean).join(' ')); } },
        { label: 'Açık kalsın', done: 'açık kaldı', say: ['kalsin', 'hayir', 'acik'], run: () => back(msg) }], cancel: false });
    return;
  }
  back(msg || (busyOnes.length ? `Boşaltılacak model yok: ${busyOnes.map((x) => x.name).join(', ')} şu an çalışıyor.` : 'Boşaltılacak model yok; bu sekmede açık model bulunmuyor.'));
}
/** Tarayıcı önbelleğindeki modeller (transformers.js) + wllama (GGUF) */
async function downloaded() {
  const out = [];
  try {
    if (typeof caches !== 'undefined') {
      const c = await caches.open('transformers-cache'); const reqs = await c.keys(); const sizes = {};
      for (const r of reqs) { const res = await c.match(r); let n = Number(res?.headers.get('content-length')) || 0; if (!n && res) { try { n = (await res.blob()).size; } catch {} } sizes[r.url] = n; }
      for (const g of groupCacheUrls(reqs.map((r) => r.url), sizes)) out.push({ kind: 'tf', name: g.key.split('/').pop(), id: g.key, bytes: g.bytes, files: g.files, urls: g.urls });
    }
  } catch {}
  try { for (const m of (await X.ggufList()) || []) out.push({ kind: 'gguf', name: m.name, id: m.url, bytes: m.bytes, files: 1, remove: m.remove }); } catch {}
  return out.sort((a, b) => b.bytes - a.bytes);
}
/** Yeni cihaza geçiş listesi için: indirilen modeller (ad, bayt) */
export async function downloadedModels(ctx) { if (!X) X = ctx; return (await downloaded()).map(({ name, bytes, kind }) => ({ name, bytes, kind })); }
async function modelsAsk(card, back) {
  card.busy('İndirilen modeller sayılıyor…');
  const xs = await downloaded();
  if (!xs.length) { back('Bu tarayıcıda indirilmiş model yok.'); return; }
  const total = xs.reduce((a, x) => a + x.bytes, 0);
  card.ask({ title: `İndirilen modeller · ${xs.length} model, ≈ ${fmtMb(total / MB)}`, short: 'Modeller', who: 'Silmek istediğinin numarasını yaz. Silinen model bir dahaki kullanımda yeniden iner. Yalnız bu tarayıcıdaki kopya silinir.',
    opts: [...xs.slice(0, 8).map((x) => ({ label: x.name, sub: `${x.kind === 'gguf' ? 'sohbet modeli (GGUF)' : 'tarayıcı modeli'} · ${fmtMb(x.bytes / MB)}${x.files > 1 ? ` · ${x.files} dosya` : ''}`, run: () => delAsk(card, x, back) }))],
    cancel: { label: 'Geri', run: () => back() } });
}
function delAsk(card, x, back) {
  card.ask({ title: `${x.name} silinsin mi?`, short: 'Sil', who: `≈ ${fmtMb(x.bytes / MB)} yer açılır. Açıksa önce bellekten boşaltılır. Geri alınamaz; gerekirse yeniden indirilir.`,
    opts: [{ label: 'Sil', done: 'silindi', say: ['sil', 'evet'], run: async () => {
      card.busy('Siliniyor…');
      try {
        await X.mem.forget(x);
        if (x.kind === 'tf') { const c = await caches.open('transformers-cache'); for (const u of x.urls) await c.delete(u); }
        else await x.remove?.();
        X.mem.log.push({ at: Date.now(), text: `${x.name} silindi (≈ ${fmtMb(x.bytes / MB)})` });
        back(`${x.name} silindi; ≈ ${fmtMb(x.bytes / MB)} yer açıldı.`);
      } catch (e) { card.note('Silinemedi: ' + (e?.message || e)); }
    } }, { label: 'Vazgeç', done: 'silinmedi', say: ['vazgec', 'hayir'], run: () => back() }], cancel: false });
}

/** intent: devIntent sonucu ({ kind: status|clean|profile|auto|models }) */
export function deviceCard(ctx, intent, said) {
  X = ctx;
  if (said) X.userSaid(said);
  if (intent.kind === 'auto') {
    X.CFG.mem = { ...(X.CFG.mem || {}), auto: intent.on }; X.saveCfg();
    X.mem.log.push({ at: Date.now(), text: `Otomatik temizleme ${intent.on ? 'açık' : 'kapalı'}` });
    X.classSay(intent.on ? `**Otomatik bellek temizleme açık.** ${X.mem.profile().idleMin} dakika boşta kalan yardımcı modeller kendiliğinden boşaltılır; bütçe (${fmtMb(X.mem.profile().budgetMb)}) aşılırsa en eski kullanılan da. İndirilen dosyalar silinmez.` : '**Otomatik bellek temizleme kapalı.** Modeller yalnız sen “belleği temizle” deyince boşaltılır.', VIA);
    return null;
  }
  if (intent.kind === 'profile' && intent.set) {
    X.CFG.mem = { ...(X.CFG.mem || {}), profile: intent.set }; X.saveCfg();
    const p = X.mem.profile();
    X.mem.log.push({ at: Date.now(), text: `Bellek profili: ${p.label}${p.auto ? ' (otomatik)' : ''}` });
    X.classSay(`**Bellek profili: ${p.label}${p.auto ? ' (otomatik)' : ''}.** Açık modeller için bütçe ${fmtMb(p.budgetMb)}; ${p.idleMin} dakika boşta kalan yardımcı model boşaltılır. ${p.note}`, VIA);
    return null;
  }
  const card = X.stepCard({ title: 'Cihaz yöneticisi', via: VIA, cls: 'ccDev' });
  const panel = livePanel(card);
  const main = (msg) => {
    card.ask({ title: 'Cihaz yöneticisi', short: 'İşlem', who: panel.box,
      opts: [
        { label: 'Boşta kalan modelleri boşalt', sub: 'Çeviri ve görsel modeli bellekten atılır; sohbet modeli için ayrıca sorarım', say: ['temizle', 'bosalt', 'bellegi temizle'], run: () => cleanAsk(card, main) },
        { label: 'Bellek profilini değiştir', sub: `Şu an: ${X.mem.profile().label}${X.mem.profile().auto ? ' (otomatik)' : ''}`, say: ['profil', 'bellek profili'], run: () => profileAsk(card, main) },
        { label: 'İndirilen modeller', sub: 'Ne kadar yer kaplıyor, sil', say: ['modeller', 'indirilen modeller'], run: () => modelsAsk(card, main) },
      ],
      tip: 'Numara ya da adını yaz. Değerler 2 saniyede bir yenilenir.',
      cancel: { label: 'Kapat', run: () => { panel.stop(); card.end(summary(panel.last())); } } });
    if (msg) card.note(msg);
  };
  if (intent.kind === 'clean') cleanAsk(card, main);
  else if (intent.kind === 'profile') profileAsk(card, main);
  else if (intent.kind === 'models') modelsAsk(card, main);
  else main();
  return card;
}

/** otomatik temizlik (app.js her 30 sn'de çağırır): plan + boşaltma + kısa bildirim */
export async function autoClean(ctx) {
  X = X || ctx;
  if (ctx.CFG.mem?.auto === false) return [];
  const items = await ctx.mem.items(); const plan = planCleanup(items, ctx.mem.profile(), Date.now());
  const done = [];
  for (const p of plan) { try { if (await ctx.mem.unload(p.id, p.why)) done.push(p); } catch {} }
  if (done.length) ctx.notify?.(`Bellek: ${done.map((p) => p.name).join(', ')} ${done.every((p) => p.why === 'boşta') ? `${ctx.mem.profile().idleMin} dk boşta kaldığı için` : 'bellek bütçesi aşıldığı için'} boşaltıldı. Gerekince yeniden açılır.`, { kind: 'info', timeout: 5000 });
  return done;
}
