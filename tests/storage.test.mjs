import test from 'node:test';
import assert from 'node:assert/strict';

import { createClassStorage, safeName, STORES, readBackup, mergeBackup, mergeMsgs, mergeTabs, undoMerge, backupSay, hasFiles } from '../docs/storage.js';

const memory = () => {
  const rows = new Map();
  return { get: async (k) => rows.get(k), put: async (k, v) => rows.set(k, v), del: async (k) => rows.delete(k) };
};
const fakeLs = () => {
  const rows = new Map();
  return { getItem: (k) => rows.get(k) ?? null, setItem: (k, v) => rows.set(k, String(v)), removeItem: (k) => rows.delete(k) };
};
const dirHandle = (name, files) => ({
  kind: 'directory',
  name,
  queryPermission: async () => 'granted',
  getFileHandle: async (key, opts) => {
    if (!files.has(key) && !opts?.create) throw new Error('Dosya yok.');
    if (!files.has(key)) files.set(key, '');
    return {
      kind: 'file',
      name: key,
      getFile: async () => ({ text: async () => files.get(key) || '' }),
      createWritable: async () => ({ write: async (text) => files.set(key, String(text)), close: async () => {} }),
    };
  },
  values: async function* () { for (const key of files.keys()) yield { kind: 'file', name: key }; },
});
const storage = (opfs) => ({ persist: async () => true, persisted: async () => true, getDirectory: opfs ? async () => ({ getDirectoryHandle: async (name) => dirHandle(name, opfs) }) : undefined });

test('dosya adları güvenli hâle getirilir', () => {
  assert.equal(safeName('../gizli/yedek.json'), 'gizli_yedek.json');
  assert.equal(safeName('class-yedek.json'), 'class-yedek.json');
});

test('klasör seçimi kalıcı alan olur ve yedek yazılır/okunur', async () => {
  const files = new Map();
  const dir = dirHandle('Belgeler', files);
  const st = createClassStorage({ handles: memory(), localStorage: fakeLs(), storage: storage(null), pickDirectory: async () => dir });
  const state = await st.pickFolder();
  assert.equal(state.mode, 'folder');
  assert.equal(state.name, 'Belgeler');
  assert.equal(state.persistent, true);
  await st.write(st.BACKUP_NAME, '{"notlar":1}');
  assert.equal(await st.read(st.BACKUP_NAME), '{"notlar":1}');
  assert.deepEqual(await st.names(), [st.BACKUP_NAME]);
  assert.equal((await st.clear()).mode, 'none');
});

test('OPFS yedeği class klasörüne yazılır', async () => {
  const files = new Map();
  const st = createClassStorage({ handles: memory(), localStorage: fakeLs(), storage: storage(files), pickDirectory: null });
  const state = await st.useOpfs();
  assert.equal(state.mode, 'opfs');
  await st.write(st.BACKUP_NAME, '[]');
  assert.equal(await st.read(st.BACKUP_NAME), '[]');
});

test('klasör seçilmeden yazma net hata verir', async () => {
  const st = createClassStorage({ handles: memory(), localStorage: fakeLs(), storage: storage(null), pickDirectory: null });
  await assert.rejects(() => st.write('yedek.json', '{}'), /depolama alanı seç/);
});

/* ---------- yedek: denetim, birleştirme, geri alma (v2.1.32) ---------- */
const M = (id, role, at, text = id, o = {}) => ({ id, role, at, text, ...o });
const nb = (id, o = {}) => ({ id, title: id, createdAt: 1, updatedAt: 1, ...o });
const bk = (o) => readBackup(JSON.stringify({ app: 'Class', version: 1, notebooks: [], ...o }));
const dev = (o = {}) => ({ notebooks: [], sources: [], notes: [], outputs: [], kv: [], ...o });
/* işlemi bellekte uygular: DB.edit'in yaptığı iş */
const apply = (now, { puts = [], dels = [] }) => {
  const o = {}; for (const s of STORES) { const m = new Map(now[s].map((r) => [r.id ?? r.key, r])); for (const p of puts) if (p.s === s) m.set(p.row.id ?? p.row.key, p.row); for (const d of dels) if (d.s === s) m.delete(d.k); o[s] = [...m.values()]; } return o;
};
const load = (now, b, opt) => { const r = mergeBackup(now, b, opt); return { ...r, now: apply(now, { puts: r.log.map((e) => ({ s: e.s, row: e.after })) }) }; };
const kv = (now, k) => now.kv.find((r) => r.key === k)?.value;
const ids = (l) => l.map((m) => m.id).join(' ');
const sorted = (now) => Object.fromEntries(STORES.map((s) => [s, [...now[s]].sort((a, b) => String(a.id ?? a.key).localeCompare(String(b.id ?? b.key)))]));

test('bozuk yedek yazmadan önce Türkçe nedenle reddedilir', () => {
  const ok = { app: 'Class', notebooks: [nb('a')], kv: [{ key: 'chat:a', value: [] }] };
  assert.equal(readBackup(ok).notebooks.length, 1); assert.deepEqual(readBackup({ app: 'Class', notebooks: [] }).notes, []);
  for (const [x, rx] of [['{"app":"Class","notebo', /okunamadı/], ['', /okunamadı/], ['[]', /Class yedeği değil/], [null, /Class yedeği değil/], [{ app: 'Başka' }, /Class yedeği değil/], [{ app: 'Class' }, /bozuk/], [{ ...ok, notes: {} }, /bozuk/],
    [{ ...ok, sources: [{ title: 'kimliksiz' }] }, /bozuk/], [{ ...ok, notes: [null] }, /bozuk/], [{ ...ok, kv: [{ value: 1 }] }, /bozuk/], [{ ...ok, kv: [{ key: 'chat:a', value: { x: 1 } }] }, /bozuk/], [{ ...ok, notes: [{ id: { a: 1 } }] }, /bozuk/]]) {
    assert.throws(() => readBackup(x), (e) => rx.test(e.message) && /dokunulmadı/.test(e.message), JSON.stringify(x));
  }
  const r = readBackup({ app: 'Class', notebooks: [{ id: 'x', title: 5 }], kv: [{ key: 'att:1', value: {} }, { key: 'chat:x', value: [null, M('a', 'user', 1, 'a', { blob: {} })] }] });
  assert.equal(r.notebooks[0].title, 'Adsız not defteri'); assert.deepEqual(r.kv.map((k) => k.key), ['chat:x']); assert.deepEqual(r.kv[0].value, [M('a', 'user', 1)]);
});

test('sohbet kopyaları birleşir: sıra korunur, soru ile cevabı ayrılmaz, yarım cevap tamı ezmez', () => {
  const a = [M('q1', 'user', 1), M('a1', 'assistant', 2), M('q3', 'user', 30), M('a3', 'assistant', 60)], b = [M('q1', 'user', 1), M('a1', 'assistant', 2), M('q2', 'user', 20), M('a2', 'assistant', 40)];
  assert.equal(ids(mergeMsgs(a, b)), 'q1 a1 q2 a2 q3 a3'); assert.equal(ids(mergeMsgs(b, a)), 'q1 a1 q2 a2 q3 a3'); assert.equal(ids(mergeMsgs(a, [])), ids(a)); assert.equal(ids(mergeMsgs([], b)), ids(b));
  /* zamansız eski mesajlar yerinde kalır */
  assert.equal(ids(mergeMsgs([{ id: 'x' }, { id: 'y' }, M('q9', 'user', 9)], [{ id: 'x' }, { id: 'z' }, { id: 'y' }])), 'x z y q9');
  const half = M('a1', 'assistant', 2, 'yar', { stopped: true }), whole = M('a1', 'assistant', 2, 'yarım değil');
  assert.equal(mergeMsgs([half], [whole])[0].text, 'yarım değil'); assert.equal(mergeMsgs([whole], [half])[0].text, 'yarım değil');
  assert.equal(ids(mergeMsgs([M('q', 'user', 1), M('c', 'assistant', 2)], [M('q', 'user', 1), M('q-cut', 'assistant', 1, 'Cevap gelmeden sayfa kapandı.', { cut: true })])), 'q c');
  assert.equal(mergeMsgs([{ role: 'user', at: 1, text: 'kimliksiz' }], [{ role: 'user', at: 1, text: 'kimliksiz' }]).length, 1);
});

test('iki sekme: öbür sekmenin eklediği gelir, iki yerde de silinen geri gelmez, süren cevap ve kartlar yerinde kalır', () => {
  const base = new Set(['q1', 'a1', 'q2', 'a2']), db = [M('q1', 'user', 1), M('a1', 'assistant', 2), M('q3', 'user', 5), M('a3', 'assistant', 6), M('q3-cut', 'assistant', 5, '', { cut: true })]; /* q2 ve a2 öbür sekmede silindi */
  const mem = [M('a1', 'assistant', 2), M('q2', 'user', 3), M('a2', 'assistant', 4), M('q4', 'user', 7), M('l', 'assistant', 8, 'sürüyor', { live: true }), { id: 'k', card: true, at: 8 }]; /* q1 burada silindi */
  assert.equal(ids(mergeTabs(mem, db, base, true)), 'a1 q3 a3 q4 l k');
  assert.equal(ids(mergeTabs(mem, db, base)), 'a1 q2 a2 q3 a3 q4 l k', 'öbür sekme haber vermediyse (eski sürüm üstüne yazmış olabilir) eldeki mesaj atılmaz');
  assert.equal(ids(mergeTabs(mem, [], new Set())), ids(mem));
  /* cevap burada sürerken öbür sekmede sorulan soru, bu sorunun cevabıyla arasına girmez */
  assert.equal(ids(mergeTabs([M('B', 'user', 1), M('b', 'assistant', 9)], [M('B', 'user', 1), M('A', 'user', 5), M('a', 'assistant', 6)], new Set(['B']))), 'B b A a');
  assert.equal(mergeTabs([M('a', 'assistant', 1, 'ya', { stopped: true })], [M('a', 'assistant', 1, 'yarım değil')], new Set(['a']), true)[0].text, 'yarım değil');
  /* öbür sekme yazmadıysa bu sekmenin hâli geçerlidir: durdurulan cevabın ayıklanmış metni, ara kayıttaki ham hâline dönmez */
  assert.equal(mergeTabs([M('a', 'assistant', 1, 'Kısa.', { stopped: true })], [M('a', 'assistant', 1, 'Kısa. <tool_call>{"ad"', { stopped: true })], new Set(['a']))[0].text, 'Kısa.');
});

test('yedek birleşir: hiçbir şey silinmez, dosyalar taşınır, aynı madde iki kez olmaz, ikinci yükleme değiştirmez, geri al tam döner', () => {
  const img = new Blob(['x'.repeat(9)], { type: 'image/png' }), ses = new Blob(['y'], { type: 'audio/mpeg' });
  const at0 = dev({ notebooks: [nb('b', { title: 'Biyoloji' })], sources: [{ id: 's1', nbId: 'b', title: 'Hücre', text: 'eski' }], notes: [{ id: 'n1', nbId: 'b', title: 'Not', text: 'ilk', addedAt: 1 }, { id: 'yt', nbId: 'b', todo: true, title: 'Yapılacaklar', text: '- ödev', addedAt: 1 }], outputs: [{ id: 'o1', nbId: 'b', title: 'Ses', audioBlob: ses, data: { turns: [1] } }],
    kv: [{ key: 'chat:b', value: [M('q1', 'user', 1), M('g', 'assistant', 2, 'görsel', { blob: img }), M('f', 'assistant', 3, 'dosyalar', { files: [{ name: 'a', blob: img }] })] }, { key: 'chats:b', value: [{ id: 'k1', title: 'Konu', at: 1, n: 1, msgs: [M('e1', 'user', 0)] }] }, { key: 'att:1', value: img }, { key: 'todo:b', value: [{ id: 't1', text: 'ödev', at: 1 }] }, { key: 'jarvis:memory', value: [{ id: 'm1', text: 'sınavım 12 Haziran', at: 1 }] }, { key: 'usage', value: { total: 50 } }, { key: 'lastModel', value: { url: 'a' } }, { key: 'shortcuts', value: [{ name: 'öz', cmd: 'özetle', at: 1 }] }] });
  const yedek = JSON.parse(JSON.stringify({ app: 'Class', ...at0, kv: at0.kv.filter((r) => r.key !== 'att:1') }));
  /* yedekten sonra: yeni defter, notlar, sohbet Konular'a taşındı, not değişti, hafıza ve kaynak silindi */
  const now = dev({ notebooks: [{ ...at0.notebooks[0], updatedAt: 9 }, nb('k', { title: 'Kimya' })], sources: [], notes: [{ ...at0.notes[0], text: 'değişti' }, { ...at0.notes[1], text: '- ödev\n- süt', addedAt: 5 }, { id: 'n2', nbId: 'k', title: 'Asit', text: 'ekşi', addedAt: 4 }], outputs: at0.outputs,
    kv: [{ key: 'chat:b', value: [M('q5', 'user', 50)] }, { key: 'chats:b', value: [{ id: 'k9', title: 'Arşiv', at: 9, n: 3, msgs: kv(at0, 'chat:b') }, { id: 'k2', title: 'Konu', at: 1, n: 2, msgs: [M('e1', 'user', 0), M('e2', 'assistant', 1)] }] }, { key: 'att:1', value: img }, { key: 'todo:b', value: [{ id: 't1', text: 'ödev', at: 1 }, { id: 't2', text: 'süt', at: 5 }] }, { key: 'jarvis:memory', value: [{ id: 'm7', text: 'Sınavım 12 haziran', at: 7 }, { id: 'm8', text: 'kardeşim Ali', at: 8 }] }, { key: 'usage', value: { total: 80 } }, { key: 'lastModel', value: { url: 'b' } }, { key: 'chat:k', value: [M('z', 'user', 5)] }] });
  const T = (l) => l.map((x) => '- ' + x.text).join('\n'), r = load(now, readBackup(yedek), { todoText: T }), y = r.now;
  for (const s of STORES) for (const x of now[s]) assert.ok(y[s].some((z) => (z.id ?? z.key) === (x.id ?? x.key)), `${s} ${x.id ?? x.key} silinmedi`);
  assert.deepEqual(y.sources.map((s) => s.id), ['s1']); assert.equal(y.notes.find((n) => n.id === 'n1').text, 'ilk', 'aynı kimlikte yedekteki hâli'); assert.equal(y.notebooks.find((n) => n.id === 'b').updatedAt, 9);
  assert.equal(ids(kv(y, 'chat:b')), 'q5', 'Konular’a taşınmış mesajlar açık sohbete ikinci kez gelmez'); assert.deepEqual(kv(y, 'chats:b').map((h) => h.id), ['k9', 'k2'], 'yeniden arşivlenmiş konu iki kez olmaz');
  assert.equal(kv(y, 'chats:b')[0].msgs[1].blob, img); assert.equal(y.outputs[0].audioBlob, ses); assert.equal(kv(y, 'att:1'), img);
  assert.deepEqual(kv(y, 'todo:b').map((x) => x.text), ['ödev', 'süt']); assert.deepEqual(y.notes.filter((n) => n.todo).map((n) => n.text), ['- ödev\n- süt']); assert.deepEqual(kv(y, 'jarvis:memory').map((x) => x.id), ['m7', 'm8']);
  assert.equal(kv(y, 'usage').total, 80); assert.equal(kv(y, 'lastModel').url, 'b'); assert.equal(kv(y, 'shortcuts').length, 1);
  assert.equal(backupSay(r.stat), '1 kaynak geri geldi; sonradan eklediklerin duruyor.');
  assert.equal(load(y, readBackup(yedek), { todoText: T }).log.length, 0, 'ikinci yükleme hiçbir kaydı değiştirmez'); assert.match(backupSay(load(y, readBackup(yedek), { todoText: T }).stat), /zaten/);
  assert.deepEqual(sorted(apply(y, undoMerge(y, r.log))), sorted(now));
});

test('dosyası cihazda duran mesaj yedekten gelen hâliyle de açılır; silinmişler ve yeni defterler gelir', () => {
  const img = new Blob(['x'], { type: 'image/png' }), full = [M('q1', 'user', 1), M('g', 'assistant', 2, 'görsel', { blob: img, files: [{ name: 'a', blob: img }] })];
  const b = bk({ notebooks: [nb('b'), nb('y1'), nb('y2')], notes: [{ id: 'n', nbId: 'y1', title: 'a', text: 'a' }], kv: [{ key: 'chat:b', value: full }, { key: 'chat:y1', value: [M('w', 'user', 1)] }, { key: 'chats:b', value: [{ id: 'h', title: 'h', at: 1, n: 1, msgs: [M('ha', 'user', 1)] }] }] });
  const now = dev({ notebooks: [nb('b')], kv: [{ key: 'chat:b', value: [full[1], M('yeni', 'user', 9)] }] }), r = load(now, b);
  assert.equal(ids(kv(r.now, 'chat:b')), 'q1 g yeni'); assert.equal(kv(r.now, 'chat:b')[1].blob, img); assert.equal(kv(r.now, 'chat:b')[1].files[0].blob, img);
  assert.equal(backupSay(r.stat), '2 defter ve 2 mesaj geri geldi; sonradan eklediklerin duruyor.'); assert.equal(backupSay(load(dev(), b).stat), '3 defter geri geldi.');
  assert.ok(hasFiles(now)); assert.ok(!hasFiles(b)); assert.ok(hasFiles({ kv: [{ value: [{ atts: [{ bid: '1', name: 'foto.png' }] }] }] }));
});

test('yüklemeden sonra eklenenler geri almada kaybolmaz; içinde çalışılan yeni defter kalır', () => {
  const b = bk({ notebooks: [nb('b'), nb('y1', { title: 'Kimya' }), nb('y2', { title: 'Tarih' })], notes: [{ id: 'n', nbId: 'b', title: 'a', text: 'yedekteki' }, { id: 'n2', nbId: 'y2', title: 'a', text: 'a' }, { id: 'n3', nbId: 'y1', title: 'a', text: 'a' }], kv: [{ key: 'chat:b', value: [M('q1', 'user', 1)] }, { key: 'chat:y1', value: [M('w', 'user', 1)] }, { key: 'todo:b', value: [{ id: 't', text: 'ödev', at: 1 }] }] });
  const now = dev({ notebooks: [nb('b')], notes: [{ id: 'n', nbId: 'b', title: 'a', text: 'eldeki' }], kv: [{ key: 'chat:b', value: [M('q2', 'user', 2)] }] }), r = load(now, b);
  let y = r.now; y = apply(y, { puts: [{ s: 'kv', row: { key: 'chat:b', value: [...kv(y, 'chat:b'), M('sonra', 'user', 99)] } }, { s: 'kv', row: { key: 'chat:y1', value: [...kv(y, 'chat:y1'), M('sonra2', 'user', 99)] } }, { s: 'notes', row: { ...y.notes.find((x) => x.id === 'n'), title: 'elle değişti' } }, { s: 'notebooks', row: { ...y.notebooks[0], updatedAt: 77 } }] });
  const u = undoMerge(y, r.log), z = apply(y, u); assert.deepEqual(u.kept, ['Kimya']); assert.deepEqual(z.notebooks.map((n) => n.id), ['b', 'y1']); assert.equal(ids(kv(z, 'chat:b')), 'q2 sonra'); assert.equal(ids(kv(z, 'chat:y1')), 'w sonra2');
  assert.deepEqual(z.notes.map((n) => [n.id, n.title, n.text]), [['n', 'elle değişti', 'eldeki'], ['n3', 'a', 'a']]); assert.equal(kv(z, 'todo:b'), undefined); assert.equal(z.notebooks[0].updatedAt, 77);
  /* gelen defterde yalnız komut yazıldıysa içinde çalışılmış sayılmaz: geride sahipsiz kayıt kalmadan kalkar */
  const only = apply(r.now, { puts: [{ s: 'kv', row: { key: 'chat:y1', value: [...kv(r.now, 'chat:y1'), M('k', 'user', 9, 'saat kaç', { cmd: true }), M('k2', 'assistant', 9, '15:34', { via: 'Jarvis' })] } }, { s: 'kv', row: { key: 'chats:y1', value: [] } }, { s: 'notebooks', row: { ...r.now.notebooks[1], updatedAt: 99 } }] });
  const uo = undoMerge(only, r.log); assert.deepEqual(uo.kept, []); assert.deepEqual(sorted(apply(only, uo)), sorted(now));
});

test('yeni cihazda iki Genel sohbet olmaz; içeriği bu cihazdakine gelir', () => {
  const b = bk({ notebooks: [nb('g2', { general: true, title: 'Genel sohbet' }), nb('k')], sources: [{ id: 's', nbId: 'g2', title: 's', text: 's' }], kv: [{ key: 'chat:g2', value: [M('e', 'user', 1)] }, { key: 'todo:g2', value: [{ id: 't', text: 'x' }] }] });
  const now = dev({ notebooks: [nb('g1', { general: true })], kv: [{ key: 'chat:g1', value: [M('c', 'user', 9, 'yedeği yükle', { cmd: true })] }] }), r = load(now, b);
  assert.deepEqual(r.now.notebooks.map((n) => n.id), ['g1', 'k']); assert.equal(ids(kv(r.now, 'chat:g1')), 'e c'); assert.equal(r.now.sources[0].nbId, 'g1'); assert.equal(kv(r.now, 'todo:g1').length, 1); assert.equal(kv(r.now, 'chat:g2'), undefined);
  assert.equal(backupSay(r.stat), '1 defter, 1 kaynak, 1 mesaj ve 1 yapılacak geri geldi.'); assert.equal(load(r.now, b).log.length, 0); assert.deepEqual(sorted(apply(r.now, undoMerge(r.now, r.log))), sorted(now));
});
