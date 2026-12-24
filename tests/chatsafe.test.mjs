import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAT_MAX, CHAT_SPILL, CHAT_WIN, HIST_MAX, storable, splitOverflow, windowStart, restoreRemoved, sameChat, undoOnce, retryIntent, capHist, saveGap, heavyBytes, cutRow } from '../docs/chatsafe.js';

const mk = (n, extra = () => ({})) => Array.from({ length: n }, (_, i) => ({ id: 'm' + i, role: i % 2 ? 'assistant' : 'user', text: 'mesaj ' + i, ...extra(i) }));

test('storable: kart ve boş canlı mesaj atılır; yarım cevap "durduruldu" diye saklanır, bellekteki mesaj değişmez', () => {
  const live = { id: 'a', role: 'assistant', text: 'Yarım cev', live: true, note: 'gecikiyor' };
  const list = [{ id: 'u', role: 'user', text: 'soru' }, { id: 'c', card: true, text: 'kart' }, { id: 'e', role: 'assistant', text: '  ', live: true }, live, null];
  const out = storable(list);
  assert.deepEqual(out.map((m) => m.id), ['u', 'a']);
  assert.deepEqual(out[1], { id: 'a', role: 'assistant', text: 'Yarım cev', stopped: true });
  assert.equal(live.live, true); assert.equal(live.stopped, undefined); assert.equal(live.note, 'gecikiyor');
  assert.equal(out[0], list[0], 'sıradan mesaj aynı nesne (kopyalanmaz)');
  assert.deepEqual(storable(null), []);
  /* iş ilerleme satırı ("Sohbet sıkıştırılıyor…") cevap değildir: saklanmaz */
  assert.deepEqual(storable([{ id: 't', role: 'assistant', text: 'Sohbet sıkıştırılıyor…', live: 'task' }, { id: 'f', role: 'assistant', text: 'bitti', live: false }]).map((m) => m.id), ['f']);
});

test('storable: 60 mesajı aşan sohbet kesilmez', () => {
  assert.equal(storable(mk(200)).length, 200);
});

test('splitOverflow: sınırın altında dokunmaz', () => {
  const list = mk(CHAT_MAX);
  const r = splitOverflow(list);
  assert.equal(r.keep, list); assert.deepEqual(r.moved, []); assert.deepEqual(r.before, []);
});

test('splitOverflow: sınır aşılınca en eski bölüm ayrılır, hiçbir mesaj kaybolmaz', () => {
  const list = mk(CHAT_MAX + 5);
  const { keep, moved } = splitOverflow(list);
  assert.equal(keep.length, CHAT_MAX - CHAT_SPILL);
  assert.equal(moved.length, CHAT_SPILL + 5);
  assert.deepEqual([...moved, ...keep].map((m) => m.id), list.map((m) => m.id), 'sıra ve bütünlük korunur');
});

test('splitOverflow: en son özet açık sohbette kalır; önündeki taşınanlar "before" ile bildirilir', () => {
  const list = mk(20, (i) => (i === 6 ? { sum: true, sumN: 6 } : {}));
  const { keep, moved, before } = splitOverflow(list, { max: 12, spill: 4 });
  assert.equal(keep[0].id, 'm6', 'özet kalanların başında');
  assert.ok(!moved.some((m) => m.sum));
  assert.deepEqual(before.map((m) => m.id), ['m0', 'm1', 'm2', 'm3', 'm4', 'm5']);
  assert.equal(keep.length + moved.length, 20);
  /* özet kesimin ötesindeyse: taşınanların hepsi özetin önündedir */
  const l2 = mk(20, (i) => (i === 15 ? { sum: true } : {}));
  const r2 = splitOverflow(l2, { max: 12, spill: 4 });
  assert.equal(r2.before.length, r2.moved.length);
  assert.ok(r2.keep.some((m) => m.sum));
});

test('splitOverflow: konu yanıtı köküyle birlikte gider; kökü kalan yanıt kalır', () => {
  const list = mk(20);
  list[18] = { id: 'r1', role: 'user', text: 'eski köke yanıt', th: 'm2' };
  list[19] = { id: 'r2', role: 'user', text: 'yeni köke yanıt', th: 'm15' };
  const { keep, moved } = splitOverflow(list, { max: 12, spill: 4 });
  assert.ok(moved.some((m) => m.id === 'r1'), 'kökü taşınan yanıt da taşındı');
  assert.ok(keep.some((m) => m.id === 'r2'), 'kökü kalan yanıt kaldı');
  assert.ok(moved.some((m) => m.id === 'm2')); assert.ok(keep.some((m) => m.id === 'm15'));
  assert.equal(keep.length + moved.length, 20);
});

test('windowStart: kısa sohbet katlanmaz; uzun sohbette son CHAT_WIN mesaj çizilir; özet sınırı ilerideyse o geçerli', () => {
  assert.equal(windowStart(10), -1);
  assert.equal(windowStart(CHAT_WIN + 20), -1, 'sınırı birkaç mesaj aşan sohbet katlanmaz');
  assert.equal(windowStart(CHAT_WIN + 21), 21);
  assert.equal(windowStart(200), 200 - CHAT_WIN);
  assert.equal(windowStart(200, { sumFold: 180 }), 180);
  assert.equal(windowStart(200, { sumFold: 10 }), 140);
  assert.equal(windowStart(30, { sumFold: 12 }), 12);
});

test('restoreRemoved: silinen mesajlar eski sıralarına döner; duran mesaj yinelenmez', () => {
  const list = mk(6);
  const removed = [{ m: list[1], i: 1 }, { m: list[4], i: 4 }];
  const after = list.filter((m) => m !== list[1] && m !== list[4]);
  assert.deepEqual(restoreRemoved(after, removed).map((m) => m.id), list.map((m) => m.id));
  assert.deepEqual(restoreRemoved(list, removed).map((m) => m.id), list.map((m) => m.id), 'zaten duranı yinelemez');
  assert.deepEqual(restoreRemoved([], [{ m: list[3], i: 3 }]).map((m) => m.id), ['m3'], 'sıra listeden büyükse sona');
  assert.deepEqual(restoreRemoved(after, [{ m: list[4], i: 4 }, { m: list[1], i: 1 }]).map((m) => m.id), list.map((m) => m.id), 'sırasız verilse de');
});

test('restoreRemoved: arada sohbet değiştiyse sıra numarasına değil komşuya göre yerine döner', () => {
  const list = mk(6);
  /* m3 silindi (ardından gelen m4); sonra başa yakın iki mesaj daha silindi ve sona yeni mesaj eklendi */
  const now = [list[2], list[4], list[5], { id: 'yeni', role: 'user', text: 'yeni soru' }];
  assert.deepEqual(restoreRemoved(now, [{ m: list[3], i: 3, next: 'm4' }]).map((m) => m.id), ['m2', 'm3', 'm4', 'm5', 'yeni'], 'komşusunun hemen önüne');
  assert.deepEqual(restoreRemoved(now, [{ m: list[3], i: 3 }]).map((m) => m.id), ['m2', 'm4', 'm5', 'm3', 'yeni'], 'komşu verilmezse eski davranış: sıra numarası');
  /* kök + iki yanıtı birlikte silindi: üçü de aynı komşunun önüne, kendi sıralarıyla */
  const kok = { id: 'k', role: 'assistant', text: 'kök' }, y1 = { id: 'y1', role: 'user', text: 'a', th: 'k' }, y2 = { id: 'y2', role: 'assistant', text: 'b', th: 'k' };
  const rem = [{ m: y2, i: 3, next: 'm1' }, { m: kok, i: 1, next: 'm1' }, { m: y1, i: 2, next: 'm1' }];
  assert.deepEqual(restoreRemoved([list[0], list[1], list[2]], rem).map((m) => m.id), ['m0', 'k', 'y1', 'y2', 'm1', 'm2']);
  /* komşu da gitmişse sıra numarasına düşer (taşmaz) */
  assert.deepEqual(restoreRemoved([list[0]], [{ m: list[3], i: 3, next: 'yok' }]).map((m) => m.id), ['m0', 'm3']);
  /* sondaki mesaj silindi (komşusu yok), sonra yeni mesaj geldi: eski yerine, yeni mesajın önüne */
  assert.deepEqual(restoreRemoved([list[0], list[1], { id: 'yeni', role: 'user', text: 'x' }], [{ m: list[2], i: 2, next: '' }]).map((m) => m.id), ['m0', 'm1', 'm2', 'yeni']);
});

test('sameChat: geri alma yalnız aynı sohbete', () => {
  const list = mk(4);
  assert.equal(sameChat(list, ['m0', 'm2']), true);
  assert.equal(sameChat(mk(3, () => ({})).map((m) => ({ ...m, id: 'x' + m.id })), ['m0', 'm2']), false, 'başka sohbet');
  assert.equal(sameChat([], ['m0']), false, 'yeni (boş) sohbet açılmış');
  assert.equal(sameChat([], []), true, 'tek mesajdı, sohbet boş kaldı');
  assert.equal(sameChat(list, []), false, 'boş kalan sohbete sonradan başka mesajlar gelmiş');
  assert.equal(sameChat(list, new Set(['m3'])), true);
});

test('retryIntent', () => {
  for (const t of ['yeniden dene', 'Tekrar dene', 'tekrar dene.', 'bir daha dene', 'yeniden dener misin', 'lütfen tekrar dene', 'tekrar gönder', 'Yeniden deneyelim', 'TEKRAR DENE!']) assert.equal(retryIntent(t), true, t);
  for (const t of ['', 'tekrar', 'dene', 'yeniden dene ama daha kısa yaz', 'tekrar dene bakalım olacak mı acaba bu sefer', 'bunu tekrar anlat', 'yeniden üret', 'tekrar\ndene', 'deneme yap']) assert.equal(retryIntent(t), false, t);
});

test('capHist: en yeni HIST_MAX sohbet kalır, düşenler bildirilir', () => {
  const h = Array.from({ length: HIST_MAX + 2 }, (_, i) => ({ id: i }));
  const { keep, dropped } = capHist(h);
  assert.equal(keep.length, HIST_MAX); assert.deepEqual(dropped.map((x) => x.id), [HIST_MAX, HIST_MAX + 1]);
  assert.deepEqual(capHist([{ id: 1 }]), { keep: [{ id: 1 }], dropped: [] });
  assert.deepEqual(capHist(null), { keep: [], dropped: [] });
});

test('saveGap / heavyBytes: yazı ağırlıklı sohbette ara kayıt 3 sn; medya büyüdükçe seyrekleşir (en çok 2 dk)', () => {
  assert.equal(saveGap(0), 3000); assert.equal(saveGap(undefined), 3000); assert.equal(saveGap(1048576), 3000);
  assert.equal(saveGap(4 * 1048576), 8192); assert.equal(saveGap(30 * 1048576), 61440); assert.equal(saveGap(500 * 1048576), 120000);
  const list = [{ id: 'a', text: 'x'.repeat(5000) }, { id: 'b', blob: { size: 2000000 } }, { id: 'c', img: 'data:image/png;base64,' + 'A'.repeat(1000) }, { id: 'd', img: 'blob:http://x/1' }, { id: 'e', img: 'https://ornek.test/a.png' }, null];
  assert.equal(heavyBytes(list), 2000000 + 'data:image/png;base64,'.length + 1000);
  assert.equal(heavyBytes([]), 0); assert.equal(heavyBytes(null), 0);
});

test('undoOnce: iş iki yoldan (düğme, "geri al") yalnız bir kez geri alınır; hata verirse yeniden denenebilir', async () => {
  let n = 0; const f = undoOnce(() => { n++; });
  assert.equal(f.done, false); await f(); await f(); assert.equal(n, 1); assert.equal(f.done, true);
  assert.equal(undoOnce(f), f, 'yeniden sarılmaz'); assert.equal(undoOnce(null), null); assert.equal(undoOnce(undefined), null);
  let bad = true; const g = undoOnce(async () => { if (bad) throw new Error('olmadı'); n++; });
  await assert.rejects(g(), /olmadı/); assert.equal(g.done, false, 'hata veren geri alma harcanmaz'); bad = false; await g(); assert.equal(n, 2); assert.equal(g.done, true);
});

test('cutRow: cevap beklenirken kapanan sayfada karşılıksız soruya "yeniden dene" satırı', () => {
  const q = { id: 'a1', role: 'user', text: 'mitoz nedir?', at: 5 };
  assert.deepEqual(cutRow([q]), { id: 'a1-cut', role: 'assistant', err: true, cut: true, at: 5, text: 'Cevap gelmeden sayfa kapandı.' });
  assert.equal(cutRow([{ ...q, th: 'k9' }]).th, 'k9', 'konudaki soru konusunda kalır');
  assert.equal(cutRow([{ ...q, cmd: true }]).text, 'İş bitmeden sayfa kapandı.');
  assert.equal(cutRow([q, { id: 'b', role: 'assistant', text: 'Mitoz…' }]), null);
  assert.equal(cutRow([]), null); assert.equal(cutRow(null), null); assert.equal(cutRow([{ id: 'x', role: 'user', text: '' }]), null);
  assert.ok(cutRow([{ id: 'x', role: 'user', text: '', atts: [{ name: 'a.png' }] }]));
});
