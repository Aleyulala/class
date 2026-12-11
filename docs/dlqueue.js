/* İndirme kuyruğu: model sayfasındaki her "İndir" bir iş ekler; aynı anda en çok `limit` tanesi iner, kalanı sırada bekler.
   İndirmeler arka planda sürer (sohbet, başka ekranlar kullanılabilir); her işin durumu, yüzdesi ve Türkçe metni buradan okunur.
   Saf modül: indirmenin kendisini çağıran verir — task(signal, progress(loaded, total)) bir Promise döner.
   Yüzde yalnız gerçekten inen bayttan hesaplanır; kalan süre ölçülen hızdan (ilk 2 saniye ölçülmeden yazılmaz). */

const ACTIVE = new Set(['queued', 'downloading']);
const KEEP = new Set(['queued', 'downloading', 'done']);

/** İşin yüzdesi (0–100). Bayt tamamlansa bile iş bitmeden (önbelleğe yazma sürerken) 100 denmez. */
export function pctOf(j) {
  if (!j) return 0;
  if (j.state === 'done') return 100;
  if (!j.total) return 0;
  return Math.max(0, Math.min(99, Math.floor((j.loaded / j.total) * 100)));
}

const MB = 1024 * 1024, GB = 1024 * MB;
/** 340 KB, 250 MB, 1,50 GB (Türkçe ondalık virgül) */
export function fmtBytes(n) {
  n = Number(n) || 0;
  if (n >= GB) return `${(n / GB).toFixed(2).replace('.', ',')} GB`;
  if (n < MB) return `${Math.round(n / 1024)} KB`;
  return `${Math.round(n / MB)} MB`;
}
/** ≈ 8 sn kaldı / ≈ 3 dk kaldı */
export function etaText(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '';
  if (sec < 60) return `≈ ${Math.max(1, Math.round(sec))} sn kaldı`;
  return `≈ ${Math.ceil(sec / 60)} dk kaldı`;
}
/** Ölçülen hızla kalan süre (saniye); ilk 2 saniyede ya da hız ölçülemezse NaN */
function etaOf(j, now) {
  if (j.firstAt == null || !j.total) return NaN;
  const dt = (now - j.firstAt) / 1000; const got = j.loaded - (j.firstLoaded || 0);
  if (dt < 2 || got <= 0) return NaN;
  return (j.total - j.loaded) / (got / dt);
}
/** İşin durumunu anlatan tek satır */
export function jobText(j, now = Date.now()) {
  switch (j?.state) {
    case 'queued': return 'Sırada — önceki indirme bitince başlar';
    case 'downloading': {
      if (!j.total) return 'İndiriliyor… bağlanıyor';
      const eta = etaText(etaOf(j, now));
      return `İndiriliyor… %${pctOf(j)} · ${fmtBytes(j.loaded)} / ${fmtBytes(j.total)}${eta ? ' · ' + eta : ''}`;
    }
    case 'done': return 'Hazır ✓';
    case 'cancelled': return 'Durduruldu';
    case 'error': return `İndirilemedi: ${j.error || 'bilinmeyen hata'}`;
    default: return '';
  }
}
/** Sohbet kutusundaki özet: "2 model iniyor, 1 sırada · %37" (iş yoksa boş) */
export function summaryText(list) {
  const down = list.filter((j) => j.state === 'downloading'), wait = list.filter((j) => j.state === 'queued');
  if (!down.length && !wait.length) return '';
  let a = 0, b = 0; for (const j of down) { a += j.loaded || 0; b += j.total || 0; }
  const parts = [down.length ? `${down.length} model iniyor` : '', wait.length ? `${wait.length} sırada` : ''].filter(Boolean);
  return parts.join(', ') + (b ? ` · %${Math.min(99, Math.floor((a / b) * 100))}` : '');
}

/** Kuyruk. limit: aynı anda kaç indirme. now: saat (testte değiştirilir). */
export function createDlQueue({ limit = 2, now = () => Date.now() } = {}) {
  const jobs = new Map(); const subs = new Set(); const waiters = new Map();
  const emit = (j) => { for (const f of [...subs]) { try { f(j); } catch { /* dinleyici hatası kuyruğu bozmasın */ } } };
  const settle = (j) => {
    const ws = waiters.get(j.id); if (!ws || ACTIVE.has(j.state)) return;
    waiters.delete(j.id);
    for (const w of ws) j.state === 'done' ? w.resolve(j) : w.reject(new Error(j.state === 'cancelled' ? 'Durduruldu' : (j.error || 'İndirilemedi')));
  };
  const running = () => [...jobs.values()].filter((j) => j.state === 'downloading').length;
  function pump() {
    for (const j of jobs.values()) {
      if (running() >= limit) return;
      if (j.state === 'queued') start(j);
    }
  }
  function start(j) {
    j.state = 'downloading'; j.started = now(); j.ctrl = new AbortController(); j.firstAt = null; j.firstLoaded = 0;
    const ctrl = j.ctrl; let shown = -1;
    emit(j); shown = pctOf(j);
    const progress = (loaded, total) => {
      if (j.ctrl !== ctrl || j.state !== 'downloading') return;
      if (j.firstAt == null) { j.firstAt = now(); j.firstLoaded = Number(loaded) || 0; }
      j.loaded = Number(loaded) || 0; if (total) j.total = Number(total) || 0;
      const p = pctOf(j); if (p !== shown) { shown = p; emit(j); }
    };
    Promise.resolve().then(() => j.task(ctrl.signal, progress)).then(
      () => { if (j.ctrl !== ctrl || j.state !== 'downloading') return; j.state = 'done'; if (j.total) j.loaded = j.total; j.finished = now(); emit(j); settle(j); },
      (e) => {
        if (j.ctrl !== ctrl || j.state !== 'downloading') return;
        if (ctrl.signal.aborted || e?.name === 'AbortError') j.state = 'cancelled';
        else { j.state = 'error'; j.error = String(e?.message || e || 'bilinmeyen hata').slice(0, 300); }
        j.finished = now(); emit(j); settle(j);
      },
    ).finally(() => { if (j.ctrl === ctrl) j.ctrl = null; pump(); });
  }
  return {
    /** İş ekler: { id, label, task, size?, meta?, cancelable? }. Sırada / iniyor / hazır olan aynı iş yeniden eklenmez. */
    add({ id, label = id, task, size = '', meta = null, cancelable = true }) {
      const old = jobs.get(id);
      if (old && KEEP.has(old.state)) return old;
      if (typeof task !== 'function') throw new Error('İndirme işi yok.');
      if (old) jobs.delete(id); /* yeniden deneme listenin sonuna gider */
      const j = { id, label, size, meta, task, cancelable, state: 'queued', loaded: 0, total: 0, error: '', added: now(), started: 0, finished: 0, ctrl: null, firstAt: null, firstLoaded: 0 };
      jobs.set(id, j); emit(j); pump();
      return j;
    },
    /** Önbellekte zaten olan modeli "Hazır" diye kaydeder (indirmez) */
    markDone(id, label = id, meta = null) {
      const old = jobs.get(id); if (old && ACTIVE.has(old.state)) return old;
      const j = { id, label, size: '', meta, task: null, cancelable: true, state: 'done', loaded: 0, total: 0, error: '', added: now(), started: 0, finished: now(), ctrl: null };
      jobs.set(id, j); emit(j); return j;
    },
    /** Sıradakini çıkarır, ineni durdurur (gerçek isteği de keser). Durdurulamayan iş indirilirken false döner. */
    cancel(id) {
      const j = jobs.get(id); if (!j || !ACTIVE.has(j.state)) return false;
      if (j.state === 'downloading' && !j.cancelable) return false;
      const ctrl = j.ctrl; j.state = 'cancelled'; j.finished = now(); j.ctrl = null;
      try { ctrl?.abort(); } catch { /* yok say */ }
      emit(j); settle(j); pump();
      return true;
    },
    /** Bitmiş / hatalı / durdurulmuş işi listeden siler */
    remove(id) { const j = jobs.get(id); if (!j || ACTIVE.has(j.state)) return false; jobs.delete(id); emit({ ...j, state: 'removed' }); return true; },
    get: (id) => jobs.get(id) || null,
    list: () => [...jobs.values()],
    /** İş bitince çözülen söz (hata / durdurmada reddedilir) */
    whenDone(id) {
      const j = jobs.get(id);
      if (!j) return Promise.reject(new Error('İndirme bulunamadı.'));
      if (j.state === 'done') return Promise.resolve(j);
      if (!ACTIVE.has(j.state)) return Promise.reject(new Error(j.state === 'cancelled' ? 'Durduruldu' : (j.error || 'İndirilemedi')));
      return new Promise((resolve, reject) => { if (!waiters.has(id)) waiters.set(id, []); waiters.get(id).push({ resolve, reject }); });
    },
    /** Değişiklikleri dinler; dönen fonksiyon dinlemeyi bırakır */
    on(f) { subs.add(f); return () => subs.delete(f); },
    busy: () => [...jobs.values()].filter((j) => ACTIVE.has(j.state)).length,
  };
}
