/* Class kalıcı depolama: Chromium'da kullanıcının seçtiği klasör, diğerlerinde OPFS. */
const DB_NAME = 'class-storage';
const STORE = 'handles';
const KEY = 'root';
const MODE_KEY = 'class-storage-mode';
export const BACKUP_NAME = 'class-yedek.json';

export function safeName(name) {
  return String(name || 'class.txt')
    .replace(/[^\p{L}\p{N}._ -]+/gu, '_')
    .replace(/^[._-]+/, '')
    .slice(0, 120) || 'class.txt';
}

function idbHandles(idb) {
  const open = () => new Promise((resolve, reject) => {
    if (!idb) return reject(new Error('IndexedDB yok.'));
    const req = idb.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Depolama açılamadı.'));
  });
  const call = async (mode, fn) => {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Depolama işlemi başarısız.'));
      });
    } finally { db.close(); }
  };
  return {
    get: (key) => call('readonly', (s) => s.get(key)),
    put: (key, value) => call('readwrite', (s) => s.put(value, key)),
    del: (key) => call('readwrite', (s) => s.delete(key)),
  };
}

export function createClassStorage(options = {}) {
  const kv = options.handles || idbHandles(options.idb ?? globalThis.indexedDB);
  const storage = options.storage ?? globalThis.navigator?.storage;
  const ls = options.localStorage ?? globalThis.localStorage;
  const pick = options.pickDirectory ?? (() => globalThis.showDirectoryPicker?.({ mode: 'readwrite' }));
  const getMode = () => { try { return ls?.getItem(MODE_KEY) || ''; } catch { return ''; } };
  const setMode = (m) => { try { m ? ls?.setItem(MODE_KEY, m) : ls?.removeItem(MODE_KEY); } catch {} };

  const permission = async (handle) => {
    if (typeof handle?.queryPermission !== 'function') return 'granted';
    const state = await handle.queryPermission({ mode: 'readwrite' });
    if (state === 'prompt' && typeof handle.requestPermission === 'function') return handle.requestPermission({ mode: 'readwrite' });
    return state;
  };
  const persistent = async () => Boolean(storage?.persisted ? await storage.persisted() : false);
  const requestPersistent = async () => Boolean(storage?.persist ? await storage.persist() : false);

  const status = async () => {
    const mode = getMode();
    const out = { mode: 'none', name: '', permission: '', persistent: await persistent(), canPick: typeof pick === 'function', canOpfs: typeof storage?.getDirectory === 'function' };
    if (mode === 'folder') {
      const handle = await kv.get(KEY).catch(() => null);
      if (handle) return { ...out, mode: 'folder', name: handle.name || 'Klasör', permission: await permission(handle).catch(() => 'denied') };
      setMode('');
    }
    if (mode === 'opfs' && out.canOpfs) return { ...out, mode: 'opfs', name: 'Tarayıcı depolaması' };
    return out;
  };

  const pickFolder = async () => {
    if (typeof pick !== 'function') throw new Error('Bu tarayıcı klasör seçmeyi desteklemiyor. OPFS ya da yerel uygulama kullan.');
    const handle = await pick();
    if (!handle) throw new Error('Klasör seçilmedi.');
    if (await permission(handle) !== 'granted') throw new Error('Seçilen klasör için yazma izni verilmedi.');
    await kv.put(KEY, handle);
    setMode('folder');
    await requestPersistent();
    return status();
  };

  const useOpfs = async () => {
    if (typeof storage?.getDirectory !== 'function') throw new Error('Bu tarayıcı OPFS desteklemiyor.');
    setMode('opfs');
    await requestPersistent();
    return status();
  };

  const root = async () => {
    const mode = getMode();
    if (mode === 'folder') {
      const handle = await kv.get(KEY).catch(() => null);
      if (handle && await permission(handle).catch(() => 'denied') === 'granted') return handle;
    }
    if (mode === 'opfs' && typeof storage?.getDirectory === 'function') return storage.getDirectory().then((r) => r.getDirectoryHandle('class', { create: true }));
    return null;
  };

  const write = async (name, text) => {
    const dir = await root();
    if (!dir) throw new Error('Önce bir depolama alanı seç.');
    const file = await dir.getFileHandle(safeName(name), { create: true });
    const stream = await file.createWritable();
    try { await stream.write(String(text ?? '')); }
    finally { await stream.close().catch(() => {}); }
    return { name: file.name || safeName(name), mode: getMode() };
  };

  const read = async (name) => {
    const dir = await root();
    if (!dir) throw new Error('Önce bir depolama alanı seç.');
    const file = await dir.getFileHandle(safeName(name));
    return (await file.getFile()).text();
  };

  const names = async () => {
    const dir = await root();
    if (!dir) return [];
    const out = [];
    if (typeof dir.values !== 'function') return out;
    for await (const entry of dir.values()) if (entry?.kind === 'file') out.push(entry.name);
    return out;
  };

  const clear = async () => { await kv.del(KEY).catch(() => {}); setMode(''); return status(); };

  return { status, requestPersistent, pickFolder, useOpfs, write, read, names, clear, BACKUP_NAME };
}

export const classStorage = createClassStorage();
if (typeof window !== 'undefined') window.defterStorage = classStorage;

/* ---------- yedek: denetim, birleştirme, geri alma (saf; tests/storage.test.mjs) ----------
   "Yedeği yükle" hiçbir şey silmez: cihazdaki kayıtlar durur, yedektekiler eklenir; aynı kimlikli kayıtta yedekteki hâli gelir. Fotoğraf, ses ve görsel
   dosyaları (Blob) JSON'a giremez: aynı kaydın bu cihazdaki dosyası yedekten gelen hâline taşınır. */
export const STORES = ['notebooks', 'sources', 'notes', 'outputs', 'kv'];
const LISTS = /^(?:chats?:|todo:|mini:|jarvis:memory$|shortcuts$)/, NB_KEY = /^(chats?|todo|mini):([\s\S]+)$/;
const isBlob = (v) => typeof Blob !== 'undefined' && v instanceof Blob;
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && !isBlob(v);
const list = (v) => (Array.isArray(v) ? v : []);
const keyOf = (s, r) => (s === 'kv' ? r.key : r.id);
export const msgKey = (m) => m.id || [m.role, m.at, m.text].join('|'); /* çok eski mesajlarda kimlik yok */
const msgsOf = (h) => list(h.msgs || h.chat || h.messages);
const isQ = (m) => m.role === 'user';

/** İki kayıt aynı mı (dosyalar boyu ve türüyle karşılaştırılır)? */
export function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return Number.isNaN(a) && Number.isNaN(b);
  if (isBlob(a) || isBlob(b)) return isBlob(a) && isBlob(b) && a.size === b.size && a.type === b.type;
  const ks = (o) => Object.keys(o).filter((k) => o[k] !== undefined), ka = ks(a);
  return ka.length === ks(b).length && ka.every((k) => same(a[k], b[k]));
}
/* yedekteki kayda, aynı kaydın cihazdaki dosyalarını koyar */
function carry(to, from, d = 0) {
  if (!to || !from || typeof to !== 'object' || typeof from !== 'object' || d > 8) return to;
  for (const k of Object.keys(from)) { if (isBlob(from[k])) { if (!isBlob(to[k])) to[k] = from[k]; } else carry(to[k], from[k], d + 1); }
  return to;
}
/* JSON'daki dosya alanı boş nesne olarak gelir; atılır ki sohbet ve çıktılar açılabilsin */
function dropBlobs(x, d = 0) {
  if (x && typeof x === 'object' && !isBlob(x) && d <= 8) for (const k of Object.keys(x)) { if (/blob$/i.test(k) && !isBlob(x[k])) delete x[k]; else dropBlobs(x[k], d + 1); }
  return x;
}
/** Yedeğe giremeyen dosya (fotoğraf, ses, üretilen görsel, ek) var mı? */
export function hasFiles(x, d = 0) {
  if (isBlob(x) || (plain(x) && x.bid && x.name)) return true;
  return !!x && typeof x === 'object' && d < 9 && Object.values(x).some((v) => hasFiles(v, d + 1));
}
/** Yedek dosyasını (metin ya da nesne) baştan sona denetler; bozuksa Türkçe nedenle hata verir, hiçbir şey yazılmamıştır. */
export function readBackup(x) {
  const bad = (why) => new Error(`${why} Cihazdaki verilerine dokunulmadı.`), broken = () => bad('Yedek dosyası bozuk ya da eksik.');
  let o = x; if (typeof x === 'string') { try { o = JSON.parse(x); } catch { throw bad('Yedek dosyası okunamadı; yarım inmiş ya da bozuk olabilir.'); } }
  if (!plain(o) || o.app !== 'Class') throw bad('Bu bir Class yedeği değil.');
  const out = { settings: plain(o.settings) ? o.settings : null };
  for (const s of STORES) {
    const rows = o[s] ?? (s === 'notebooks' ? null : []); if (!Array.isArray(rows)) throw broken();
    out[s] = rows.map((r) => {
      const k = plain(r) ? keyOf(s, r) : null; if (!(typeof k === 'string' && k) && !Number.isFinite(k)) throw broken();
      if (s === 'notebooks' && typeof r.title !== 'string') r.title = 'Adsız not defteri'; /* adsız kayıt ana sayfayı açılmaz yapardı */
      if (s === 'kv' && LISTS.test(k)) { if (r.value != null && !Array.isArray(r.value)) throw broken(); r.value = list(r.value).filter(plain); }
      return dropBlobs(r);
    }).filter((r) => s !== 'kv' || !String(r.key).startsWith('att:'));
  }
  return out;
}

/** İki listeyi tek sıraya örer: ortak öğeler çıpadır ve her listenin kendi sırası korunur; çıpaların arası öbek öbek (head: öbek başı) zamana göre dizilir. */
export function weave(a, b, key = msgKey, head = isQ) {
  const at = new Map(b.map((x, i) => [key(x), i])), mine = new Set(a.map(key)), out = []; let j = 0, own = [];
  /* öbek başı olmayan ilk öğeler (cevap) önündeki çıpaya aittir: araya başka soru girmez */
  const blocks = (xs) => { const L = []; let t = 0; for (const x of xs) { if (!L.length || head(x)) { if (head(x)) t = Math.max(t, Number(x.at) || 0); L.push({ t, xs: [] }); } L[L.length - 1].xs.push(x); } return L; };
  const gap = (end) => { const p = blocks(own), q = blocks(b.slice(j, end).filter((x) => !mine.has(key(x)))); own = []; while (p.length || q.length) out.push(...(!p.length || (q.length && q[0].t < p[0].t) ? q : p).shift().xs); };
  for (const x of a) { const k = at.get(key(x)) ?? -1; if (k >= j) { gap(k); out.push(x); j = k + 1; } else own.push(x); }
  gap(b.length); return out;
}
/* aynı mesajın iki hâlinden eksiksiz olanı: yarım kalmış kopya, tam cevabın yerine geçmesin */
const fuller = (m, o) => (o && o !== m && m.stopped && !m.live && (!o.stopped || String(o.text || '').length > String(m.text || '').length) ? carry({ ...o }, m) : m);
/** Aynı sohbetin iki kopyası: hiçbir mesaj kaybolmaz. "Cevap gelmeden kapandı" satırı, sorusu zaten burada olan sohbete taşınmaz. */
export function mergeMsgs(a, b) {
  const mine = new Set(a.map(msgKey)), B = new Map(b.map((m) => [msgKey(m), m]));
  return weave(a, b.filter((m) => !m.cut || mine.has(msgKey(m)) || !mine.has(String(m.id).slice(0, -4)))).map((m) => fuller(m, B.get(msgKey(m))));
}
/** Açık sohbet (mem) ile kayıttaki hâli (db): başka sekme de yazmış olabilir. base: bu sekmenin kayıtta en son gördüğü kimlikler. Onda olup bellekte
    olmayan mesaj burada silinmiştir, kayıttan da çıkar. drop: öbür sekme yazdığını bildirdi; base'te olup kayıtta olmayan mesaj orada silinmiştir. */
export function mergeTabs(mem, db, base, drop = false) {
  const D = new Map(db.map((m) => [msgKey(m), m])), a = drop ? mem.filter((m) => D.has(msgKey(m)) || !base.has(msgKey(m))) : mem, mine = new Set(a.map(msgKey));
  const out = weave(a, db.filter((m) => mine.has(msgKey(m)) || (!m.cut && !base.has(msgKey(m))))); return drop ? out.map((m) => fuller(m, D.get(msgKey(m)))) : out;
}
/* yapılacaklar, hafıza, mini ajanlar, kısayollar: aynı kimlikte yedekteki hâli; aynı yazı başka kimlikle ikinci kez gelmez */
const nameOf = (x) => String(x.text ?? x.name ?? '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim(), itemKey = (x) => x.id ?? 'ad:' + nameOf(x);
export function mergeItems(a, b) {
  const ids = new Set(a.map(itemKey)), names = new Set(a.map(nameOf)), B = new Map(b.filter((x) => ids.has(itemKey(x)) || !names.has(nameOf(x))).map((x) => [itemKey(x), x]));
  return weave(a, [...B.values()], itemKey, () => true).map((x) => B.get(itemKey(x)) || x);
}
/* Konular: aynı kimlikli konunun mesajları birleşir. Konu açılıp yeniden arşivlenince kimliği değişir: bütün mesajları burada olan konu ikinci kez eklenmez */
function mergeTopics(a, b, here) {
  const B = new Map(b.map((h) => [h.id, h])), ids = new Set(a.map((h) => h.id));
  const out = a.map((h) => { if (!B.has(h.id)) return h; const msgs = mergeMsgs(msgsOf(h), msgsOf(B.get(h.id))); return same(msgs, msgsOf(h)) ? h : { ...h, msgs, n: msgs.length }; });
  const add = b.filter((h) => !ids.has(h.id) && !(msgsOf(h).length && msgsOf(h).every(here)));
  return add.length ? [...out, ...add].sort((x, y) => (y.at || 0) - (x.at || 0)) : out;
}
/** Yedeği cihazdaki kayıtlarla birleştirir. now: { depo: kayıtlar }, bak: readBackup sonucu. Dönen: { log, stat }; log yazılacak kayıtlardır (değişmeyen yazılmaz)
    ve geri almak için eski hâllerini de tutar. */
export function mergeBackup(now, bak, { todoText = null } = {}) {
  const has = {}, log = [], stat = { nb: 0, src: 0, note: 0, out: 0, msg: 0, todo: 0, mem: 0, more: 0, kept: false };
  for (const s of STORES) has[s] = new Map(list(now[s]).map((r) => [keyOf(s, r), r]));
  const put = (s, after) => { const k = keyOf(s, after), before = has[s].get(k); if (before && same(before, after)) return false; log.push({ s, k, before, after }); return true; };
  /* "Genel sohbet" her cihazda kendi kimliğiyle açılır: yedektekinin içeriği bu cihazdakine gelir, iki tane olmaz */
  const g = list(now.notebooks).find((n) => n.general), g2 = g && bak.notebooks.find((n) => n.general && !has.notebooks.has(n.id)), to = (id) => (g2 && id === g2.id ? g.id : id);
  const fresh = new Set(), bakIds = { notebooks: new Set(bak.notebooks.map((n) => to(n.id))) };
  for (const n of bak.notebooks) {
    const b = { ...n, id: to(n.id) }, a = has.notebooks.get(b.id); if (!a) { fresh.add(b.id); stat.nb++; }
    if (put('notebooks', a ? { ...carry(b, a), updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0) } : b) && a) stat.more++;
  }
  const rows = {}; for (const s of ['sources', 'notes', 'outputs']) rows[s] = bak[s].map((r) => ({ ...r, nbId: to(r.nbId) }));
  for (const [s, c] of [['sources', 'src'], ['notes', 'note'], ['outputs', 'out']]) {
    bakIds[s] = new Set(rows[s].map((r) => r.id));
    for (const b of rows[s]) { if (b.todo) continue; const a = has[s].get(b.id); if (put(s, a ? carry(b, a) : b)) { if (a) stat.more++; else if (!fresh.has(b.nbId)) stat[c]++; } }
  }
  const K = new Map(bak.kv.map((r) => { const m = NB_KEY.exec(r.key); return [m ? `${m[1]}:${to(m[2])}` : r.key, r.value]; })), val = (k) => has.kv.get(k)?.value, todo = new Map(), set = (key, value) => put('kv', { key, value });
  for (const [k, v] of K) {
    const a = val(k), id = NB_KEY.exec(k)?.[2] || '';
    if (/^chats?:/.test(k)) continue;
    if (k === 'usage') { if (!((a?.total || 0) >= (v?.total || 0))) set(k, v); continue; } /* sayaç geriye gitmez */
    if (k === 'lastModel') { if (!a) set(k, v); continue; } /* bu cihazda inmiş olan model */
    if (!LISTS.test(k)) { if (set(k, carry(v, a)) && a !== undefined) stat.more++; continue; }
    const A = list(a), L = mergeItems(A, list(v)), n = L.length - A.length; if (L.length > list(v).length) stat.kept = true;
    if (k.startsWith('todo:')) { todo.set(id, L); if (!fresh.has(id)) stat.todo += n; } else if (k === 'jarvis:memory') stat.mem += n;
    if (set(k, L) && !n) stat.more++;
  }
  const chats = new Set([...K.keys()].filter((k) => /^chats?:/.test(k)).map((k) => NB_KEY.exec(k)?.[2]).filter(Boolean));
  for (const id of chats) {
    const A = list(val('chat:' + id)), H = list(val('chats:' + id)), old = new Set(H.flatMap(msgsOf).map(msgKey)), open = new Set(A.map(msgKey));
    /* yedekten sonra Konular'a taşınmış mesaj açık sohbete ikinci kez konmaz */
    const C = mergeMsgs(A, list(K.get('chat:' + id)).filter((m) => open.has(msgKey(m)) || !old.has(msgKey(m)))), T = mergeTopics(H, list(K.get('chats:' + id)), (m) => open.has(msgKey(m)) || old.has(msgKey(m)));
    if (K.has('chat:' + id)) set('chat:' + id, C); if (K.has('chats:' + id)) set('chats:' + id, T);
    const count = (c, h) => c.length + h.reduce((n, x) => n + msgsOf(x).length, 0); if (!fresh.has(id)) stat.msg += count(C, T) - count(A, H);
  }
  /* "Yapılacaklar" notu listenin aynasıdır: defter başına bir tane kalır, birleşen listeden yeniden yazılır */
  for (const id of new Set([...todo.keys(), ...rows.notes.filter((n) => n.todo).map((n) => n.nbId)])) {
    const own = list(now.notes).find((n) => n.todo && n.nbId === id), b = rows.notes.find((n) => n.todo && n.nbId === id), n = own || b; if (!n) continue;
    const L = todo.get(id) || list(val('todo:' + id)); put('notes', { ...n, text: L.length && todoText ? todoText(L) : n.text, addedAt: Math.max(own?.addedAt || 0, b?.addedAt || 0) });
  }
  const seen = new Set([...K].filter(([k]) => /^chats?:/.test(k)).flatMap(([k, v]) => (k.startsWith('chats:') ? list(v).flatMap(msgsOf) : list(v))).map(msgKey));
  stat.kept ||= ['notebooks', 'sources', 'notes', 'outputs'].some((s) => list(now[s]).some((r) => !r.todo && !bakIds[s].has(r.id)))
    || list(now.kv).some((r) => /^chats?:/.test(r.key) && (r.key.startsWith('chats:') ? list(r.value).flatMap(msgsOf) : list(r.value)).some((m) => isQ(m) && !m.cmd && !seen.has(msgKey(m))));
  return { log, stat };
}
/** Yüklemenin sonucu, tek sade cümleyle */
export function backupSay(s) {
  const xs = [['nb', 'defter'], ['src', 'kaynak'], ['note', 'not'], ['out', 'çıktı'], ['msg', 'mesaj'], ['todo', 'yapılacak'], ['mem', 'hafıza bilgisi']].filter(([k]) => s[k] > 0).map(([k, w]) => `${s[k]} ${w}`);
  const kept = s.kept ? '; sonradan eklediklerin duruyor' : '';
  if (xs.length) return `${xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ve ${xs[xs.length - 1]}` : xs[0]} geri geldi${kept}.`;
  return s.more ? `Kayıtlar yedekteki hâline geldi${kept}.` : s.cfg ? 'Ayarların yedekteki hâline geldi.' : 'Yedektekilerin hepsi zaten bu cihazda.';
}
/* yüklemeden sonra elle değiştirilen alan durur, ötekiler eski hâline döner */
const backRow = (c, b, a) => { const o = { ...c }; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k], b[k]) && same(c[k], a[k])) { if (k in b) o[k] = b[k]; else delete o[k]; } return o; };
function backList(cur, before, after, key) {
  const A = new Map(after.map((x) => [key(x), x])), B = new Map(before.map((x) => [key(x), x]));
  return cur.filter((x) => B.has(key(x)) || !A.has(key(x)) || !same(x, A.get(key(x)))).map((x) => (B.has(key(x)) && A.has(key(x)) && same(x, A.get(key(x))) ? B.get(key(x)) : x));
}
/** Yüklemeyi geri alır: eklediği çıkar, değiştirdiği eski hâline döner; yüklemeden sonra eklenen ya da değiştirilen durur. Yedekten gelen bir defterde sonradan
    çalışıldıysa o defter içindekilerle kalır. Dönen: { puts: [{ s, row }], dels: [{ s, k }], kept: [defter adı] } */
export function undoMerge(now, log) {
  const L = new Map(log.map((e) => [`${e.s}|${e.k}`, e])), puts = [], dels = [], used = new Map();
  const nbOf = (s, r) => (s === 'notebooks' ? r.id : s === 'kv' ? NB_KEY.exec(r.key)?.[2] : r.nbId), bare = (s, r) => (s === 'notebooks' ? { ...r, updatedAt: 0 } : s === 'kv' && /^chat:/.test(r.key) ? { value: list(r.value).filter((m) => !m.cmd && m.via !== 'Jarvis') } : r); /* yazılan komutlar içerik sayılmaz */
  const fresh = new Set(log.filter((e) => e.s === 'notebooks' && !e.before).map((e) => e.k)), cur = new Map();
  for (const s of STORES) for (const r of list(now[s])) {
    const e = L.get(`${s}|${keyOf(s, r)}`), id = nbOf(s, r); cur.set(`${s}|${keyOf(s, r)}`, r);
    if (fresh.has(id) && (e ? !same(bare(s, r), bare(s, e.after)) : !(s === 'kv' && !list(bare(s, r).value).length))) used.set(id, '');
  }
  for (const e of log) {
    const c = cur.get(`${e.s}|${e.k}`), id = nbOf(e.s, e.after); if (!c) continue; /* sonradan silinmiş */
    if (used.has(id)) { if (e.s === 'notebooks') used.set(id, c.title); continue; }
    if (fresh.has(id)) continue; /* aşağıda bütün kayıtlarıyla kalkar */
    if (e.s === 'notebooks' && e.before) puts.push({ s: e.s, row: backRow(c, e.before, { ...e.after, updatedAt: e.before.updatedAt }) });
    else if (same(c, e.after)) { if (e.before) puts.push({ s: e.s, row: e.before }); else dels.push({ s: e.s, k: e.k }); }
    else if (e.s === 'kv' && LISTS.test(e.k)) { const v = backList(list(c.value), list(e.before?.value), list(e.after.value), /^chat:/.test(e.k) ? msgKey : /^chats:/.test(e.k) ? (h) => h.id : itemKey); if (v.length || e.before) puts.push({ s: 'kv', row: { key: e.k, value: v } }); else dels.push({ s: 'kv', k: e.k }); }
    else if (e.before) puts.push({ s: e.s, row: backRow(c, e.before, e.after) });
  }
  for (const [key, r] of cur) { const s = key.slice(0, key.indexOf('|')), id = nbOf(s, r); if (fresh.has(id) && !used.has(id)) dels.push({ s, k: keyOf(s, r) }); }
  return { puts, dels, kept: [...used.values()].filter(Boolean) };
}
