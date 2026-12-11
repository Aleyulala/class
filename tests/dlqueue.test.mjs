/* İndirme kuyruğu (docs/dlqueue.js): birden çok modeli arka planda indirir, aynı anda en çok `limit` tane.
   Saf modül: indirme işini çağıran verir (task), burada yalnız sıra, durum, yüzde ve Türkçe metin sınanır. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDlQueue, pctOf, fmtBytes, jobText, summaryText, etaText } from '../docs/dlqueue.js';

/* elle bitirilen sahte indirme: her iş için resolve / reject / progress dışarıdan çağrılır */
function fakeTask() {
  const calls = [];
  const task = (signal, progress) => new Promise((resolve, reject) => {
    const c = { signal, progress, resolve, reject }; calls.push(c);
    signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
  });
  return { task, calls };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test('aynı anda en çok limit kadar iner, öteki sırada bekler; biten yerini sıradakine verir', async () => {
  const q = createDlQueue({ limit: 2 });
  const f = fakeTask();
  q.add({ id: 'a', label: 'A', task: f.task });
  q.add({ id: 'b', label: 'B', task: f.task });
  q.add({ id: 'c', label: 'C', task: f.task });
  await tick();
  assert.deepEqual(q.list().map((j) => j.state), ['downloading', 'downloading', 'queued']);
  assert.equal(f.calls.length, 2);
  f.calls[0].resolve(); await tick(); await tick();
  assert.deepEqual(q.list().map((j) => j.state), ['done', 'downloading', 'downloading']);
  assert.equal(f.calls.length, 3);
});

test('aynı model iki kez eklenirse ikinci indirme başlamaz (aynı iş döner)', async () => {
  const q = createDlQueue({ limit: 2 }); const f = fakeTask();
  const j1 = q.add({ id: 'a', label: 'A', task: f.task });
  const j2 = q.add({ id: 'a', label: 'A', task: f.task });
  await tick();
  assert.equal(j1, j2); assert.equal(f.calls.length, 1); assert.equal(q.list().length, 1);
});

test('ilerleme: yüzde aşağı yuvarlanır, %100 yalnız bitince; toplam bilinmiyorsa 0', async () => {
  const q = createDlQueue(); const f = fakeTask();
  const j = q.add({ id: 'a', label: 'A', task: f.task }); await tick();
  f.calls[0].progress(999, 1000);
  assert.equal(pctOf(j), 99, '%99.9 → 99 (bitmeden 100 denmez)');
  f.calls[0].progress(1000, 1000);
  assert.equal(pctOf(j), 99, 'bayt tamam ama iş bitmedi (önbelleğe yazılıyor) → 99');
  f.calls[0].resolve(); await tick();
  assert.equal(pctOf(j), 100);
  assert.equal(pctOf({ state: 'downloading', loaded: 5, total: 0 }), 0);
});

test('hata ve durdurma: hata metni saklanır, durdurulan iş "cancelled" olur ve sıradaki başlar', async () => {
  const q = createDlQueue({ limit: 1 }); const f = fakeTask();
  q.add({ id: 'a', label: 'A', task: f.task });
  q.add({ id: 'b', label: 'B', task: f.task });
  await tick();
  assert.equal(q.cancel('a'), true); await tick(); await tick();
  assert.equal(q.get('a').state, 'cancelled');
  assert.equal(f.calls[0].signal.aborted, true, 'gerçek indirme de durdurulur (AbortSignal)');
  assert.equal(q.get('b').state, 'downloading');
  f.calls[1].reject(new Error('HTTP 404')); await tick();
  assert.equal(q.get('b').state, 'error'); assert.match(q.get('b').error, /404/);
});

test('sıradaki iş durdurulabilir; durdurulamayan (cancelable:false) iş indirilirken durdurulmaz', async () => {
  const q = createDlQueue({ limit: 1 }); const f = fakeTask();
  q.add({ id: 'a', label: 'A', task: f.task, cancelable: false });
  q.add({ id: 'b', label: 'B', task: f.task });
  await tick();
  assert.equal(q.cancel('b'), true); assert.equal(q.get('b').state, 'cancelled');
  assert.equal(q.cancel('a'), false); assert.equal(q.get('a').state, 'downloading');
});

test('hatalı ya da durdurulmuş iş yeniden eklenince baştan indirilir', async () => {
  const q = createDlQueue(); const f = fakeTask();
  q.add({ id: 'a', label: 'A', task: f.task }); await tick();
  f.calls[0].reject(new Error('ağ koptu')); await tick();
  assert.equal(q.get('a').state, 'error');
  q.add({ id: 'a', label: 'A', task: f.task }); await tick();
  assert.equal(q.get('a').state, 'downloading'); assert.equal(q.get('a').error, ''); assert.equal(f.calls.length, 2);
});

test('whenDone: bitince çözülür; hata ya da durdurmada reddedilir', async () => {
  const q = createDlQueue(); const f = fakeTask();
  q.add({ id: 'a', label: 'A', task: f.task }); q.add({ id: 'b', label: 'B', task: f.task }); await tick();
  const pa = q.whenDone('a'), pb = q.whenDone('b');
  f.calls[0].resolve(); q.cancel('b');
  assert.equal((await pa).state, 'done');
  await assert.rejects(pb, /Durduruldu/);
  await assert.rejects(q.whenDone('yok'), /bulunamadı/);
});

test('on(): her durum değişikliğinde haber verir; ilerleme yalnız yüzde değişince bildirilir', async () => {
  const q = createDlQueue(); const f = fakeTask(); const seen = [];
  const off = q.on((j) => seen.push(`${j.id}:${j.state}:${pctOf(j)}`));
  q.add({ id: 'a', label: 'A', task: f.task }); await tick();
  f.calls[0].progress(10, 1000); f.calls[0].progress(11, 1000); f.calls[0].progress(500, 1000);
  f.calls[0].resolve(); await tick();
  off(); q.add({ id: 'z', label: 'Z', task: f.task });
  assert.deepEqual(seen, ['a:queued:0', 'a:downloading:0', 'a:downloading:1', 'a:downloading:50', 'a:done:100']);
});

test('markDone: önbellekte zaten olan model "Hazır" görünür, indirilmez', () => {
  const q = createDlQueue(); q.markDone('a', 'A');
  assert.equal(q.get('a').state, 'done'); assert.equal(pctOf(q.get('a')), 100);
  const f = fakeTask(); q.add({ id: 'a', label: 'A', task: f.task });
  assert.equal(f.calls.length, 0);
});

test('Türkçe metinler: boyut, kalan süre, iş durumu ve özet', () => {
  assert.equal(fmtBytes(0), '0 KB');
  assert.equal(fmtBytes(350 * 1024), '350 KB');
  assert.equal(fmtBytes(250 * 1024 * 1024), '250 MB');
  assert.equal(fmtBytes(1.5 * 1024 ** 3), '1,50 GB');
  assert.equal(etaText(8), '≈ 8 sn kaldı');
  assert.equal(etaText(130), '≈ 3 dk kaldı');
  assert.equal(etaText(NaN), '');
  assert.equal(jobText({ state: 'queued' }), 'Sırada — önceki indirme bitince başlar');
  assert.equal(jobText({ state: 'downloading', loaded: 0, total: 0 }), 'İndiriliyor… bağlanıyor');
  /* 10 sn'de 100 MB indi, 300 MB kaldı → ≈ 30 sn */
  const MB = 1024 * 1024;
  const j = { state: 'downloading', loaded: 100 * MB, total: 400 * MB, firstAt: 0, firstLoaded: 0 };
  assert.equal(jobText(j, 10000), 'İndiriliyor… %25 · 100 MB / 400 MB · ≈ 30 sn kaldı');
  assert.equal(jobText(j, 1000), 'İndiriliyor… %25 · 100 MB / 400 MB', 'ilk 2 saniyede hız ölçülmeden kalan süre yazılmaz');
  assert.equal(jobText({ state: 'done' }), 'Hazır ✓');
  assert.equal(jobText({ state: 'cancelled' }), 'Durduruldu');
  assert.equal(jobText({ state: 'error', error: 'HTTP 404' }), 'İndirilemedi: HTTP 404');
  assert.equal(summaryText([]), '');
  assert.equal(summaryText([{ state: 'done' }]), '');
  assert.equal(summaryText([{ state: 'downloading', loaded: 1, total: 4 }, { state: 'queued' }, { state: 'done' }]), '1 model iniyor, 1 sırada · %25');
  assert.equal(summaryText([{ state: 'downloading', loaded: 1, total: 2 }, { state: 'downloading', loaded: 1, total: 2 }]), '2 model iniyor · %50');
});
