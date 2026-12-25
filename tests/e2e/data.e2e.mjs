/* Veri kaybolmaz (v2.1.32): "Yedeği yükle" hiçbir şey silmez, birleştirir ve geri alınır; bozuk dosya hiçbir şeye dokunmaz; plan istendiği defterin
   listesine yazılır; bağlantı kopunca ya da depolama dolunca kayıt kaybolmaz ve neden Türkçe söylenir; iki sekme birbirinin kaydını ezmez.
   Ağa çıkılmaz: model taklit edilir.
   Çalıştırma:  node --test tests/e2e/data.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/data.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pw } from './helpers.mjs';
import { open, phone, reply } from './appcmd-lib.mjs';

const opt = { skip: !pw && 'playwright yok', timeout: 240000 };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
const API = 'http://localhost:11434/**', KEY = 'yerel-sunucu-anahtari-0042'; /* kendi sunucusuna anahtar koyan kullanıcı: anahtar yedeğe girmez, yedek de onu silmez */
const ENG = /Failed to execute|IDBDatabase|QuotaExceeded|JSON|Unexpected|undefined|\[object/;

/** Bütün depoların dökümü: "depo|anahtar" → içerik (dosyalar boyu ve türüyle) */
const dump = (page) => page.evaluate(async () => {
  const flat = (k, v) => (v instanceof Blob ? `blob:${v.size}:${v.type}` : v), o = {};
  for (const s of ['notebooks', 'sources', 'notes', 'outputs', 'kv']) for (const r of await window.defterApp.db.all(s)) o[`${s}|${r.id ?? r.key}`] = JSON.parse(JSON.stringify(r, flat));
  return o;
});
/** Döküm karşılaştırması için: komutların kendi mesajları ve kullanım zamanı sayılmaz */
const calm = (d, keep) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'kv|usage').map(([k, v]) => {
  if (k.startsWith('kv|chat:')) return [k, v.value.filter((m) => !keep || keep.has(m.id))];
  if (k.startsWith('notebooks|')) { const { updatedAt, ...x } = v; void updatedAt; return [k, x]; }
  return [k, v];
}));
const chatIds = (d) => new Set(Object.entries(d).filter(([k]) => k.startsWith('kv|chat')).flatMap(([k, v]) => (k.startsWith('kv|chats:') ? v.value.flatMap((h) => h.msgs) : v.value)).map((m) => m.id));
/** "yedeği yükle" yazar, dosyayı seçer, ekrandaki sonucu döner */
async function restore(page, send, body, name = 'class-yedek.json') {
  const had = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.dataset.mid || '');
  const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10000 }), send('yedeği yükle')]);
  const k = await page.evaluate(() => window.__notes.length);
  await fc.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
  const h = await page.waitForFunction(([id0, k0]) => {
    const m = [...document.querySelectorAll('#msgs > .msg:not(.me)')].at(-1), x = m && m.dataset.mid !== id0 ? m.querySelector('.mBd')?.innerText || '' : '';
    return [x, ...window.__notes.slice(k0)].find((y) => /geri geldi|geri yüklendi|zaten|Yüklenemedi|Olmadı/.test(y)) || false;
  }, [had, k], { timeout: 30000 });
  await page.waitForTimeout(300); return h.jsonValue();
}
const until = async (fn, what = 'beklenen', ms = 12000) => { const t0 = Date.now(); for (;;) { const r = await fn(); if (r) return r; if (Date.now() - t0 > ms) throw new Error(`${what} olmadı`); await new Promise((x) => setTimeout(x, 80)); } };
const kv = (page, k) => page.evaluate((x) => window.defterApp.db.get(x), k);
const titles = (page) => page.evaluate(async () => (await window.defterApp.db.all('notebooks')).map((n) => n.title).sort());

test('“Yedeği yükle” hiçbir şey silmez, birleştirir; “geri al” yüklemeden önceki hâle döner', opt, async (t) => {
  const { page, errs, dialogs, mk, cur, go, say, send, lastMsg, asked, text } = await open(t, { model: () => reply('Kısa cevap.'), key: KEY });
  await mk('Biyoloji'); const biyo = (await cur()).id; let yedek = '';

  await t.test('yedek alınır; fotoğraf ve görselin yedekte olmadığı söylenir', async () => {
    await say('not al: Hücre en küçük birimdir', { wait: 'msg' }); await say('yapılacaklara ekle: ödev', { wait: 'msg' }); await say('hatırla: sınavım 12 Haziran', { wait: 'msg' });
    const [d0] = await Promise.all([page.waitForEvent('download'), say('yedek al', { wait: 'msg' })]); void d0;
    assert.doesNotMatch((await lastMsg()).text, /Fotoğraf/, 'fotoğraf yokken söylenmez');
    await page.evaluate(async () => {
      await window.defterApp.db.set('att:b1', new Blob(['f'.repeat(700)], { type: 'image/png' }));
      window.defterApp.say('Bu fotoğrafta ne var?', '', { role: 'user', atts: [{ name: 'foto.png', type: 'image/png', size: 700, bid: 'b1', sub: '1 KB' }] });
      await window.defterApp.addChatMedia({ blob: new Blob(['g'.repeat(500)], { type: 'image/png' }), text: 'Üretilen görsel' });
    });
    const [dl] = await Promise.all([page.waitForEvent('download'), say('yedek al', { wait: 'msg' })]); yedek = readFileSync(await dl.path(), 'utf8');
    assert.match((await lastMsg()).text, /Yedek indirildi/); assert.match((await lastMsg()).text, /Fotoğraf, ses ve üretilen görseller/); assert.ok(!yedek.includes(KEY), 'yedekte sunucu anahtarı yok');
  });

  let once = null;
  await t.test('yedekten sonra eklenen defter, not, sohbet, hafıza, fotoğraf ve görsel durur; silinenler geri gelir', async () => {
    await say('hafızanı temizle', { wait: 'msg' }); await say('hatırla: kardeşim Ali', { wait: 'msg' }); await say('not al: Ribozom protein yapar', { wait: 'msg' });
    await mk('Kimya'); const kimya = (await cur()).id; await say('not al: Asitler ekşidir', { wait: 'msg' }); await send('asit nedir'); await asked(1);
    await go(biyo); once = await dump(page); const ids = chatIds(once);
    const r = await restore(page, send, yedek); assert.match(r, /geri geldi/); assert.match(r, /sonradan eklediklerin duruyor/); assert.doesNotMatch(r, ENG);
    assert.equal((await cur())?.title, 'Biyoloji', 'açık defterde kalınır; sonuç orada görünür'); assert.match(await text(), /sonradan eklediklerin duruyor/);
    const d = await dump(page), now = chatIds(d);
    assert.deepEqual(await titles(page), ['Biyoloji', 'Kimya']);
    for (const k of Object.keys(once)) assert.ok(d[k], 'silinmedi: ' + k);
    for (const id of ids) assert.ok(now.has(id), 'mesaj silinmedi: ' + id);
    assert.ok(d['kv|chat:' + kimya].value.some((m) => m.text === 'asit nedir'));
    assert.equal(d['kv|att:b1'].value, 'blob:700:image/png'); assert.ok(d['kv|chat:' + biyo].value.some((m) => m.blob === 'blob:500:image/png'), 'üretilen görsel duruyor');
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].filter((m) => /Üretilen görsel/.test(m.innerText)).length), 1, 'mesaj iki kez görünmez');
    assert.deepEqual(d['kv|todo:' + biyo].value.map((x) => x.text), ['ödev']); assert.equal(Object.values(d).filter((x) => x.todo && x.nbId === biyo).length, 1);
    assert.equal(dialogs.length, 0);
  });
  await t.test('hafıza hemen doğru okunur; ardından yazılan “hatırla” geri geleni silmez', async () => {
    await say('neleri hatırlıyorsun', { wait: 'msg' }); assert.match((await lastMsg()).text, /sınavım 12 Haziran/); assert.match((await lastMsg()).text, /kardeşim Ali/);
    await say('hatırla: gözlüğüm mavi', { wait: 'msg' }); assert.deepEqual((await kv(page, 'jarvis:memory')).map((x) => x.text).sort(), ['gözlüğüm mavi', 'kardeşim Ali', 'sınavım 12 Haziran']);
    await say('geri al', { wait: 'msg' });
  });
  await t.test('yükledikten sonra yazılan mesaj “geri al” ile kaybolmaz; gerisi tam eski hâline döner', async () => {
    await send('mitoz nedir'); await asked(2); await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /Geri aldım.*Yedeği yükle/);
    const d = await dump(page); assert.deepEqual(calm(d, chatIds(once)), calm(once));
    assert.ok(d['kv|chat:' + biyo].value.some((m) => m.text === 'mitoz nedir'), 'sonradan sorulan soru duruyor');
    await say('neleri hatırlıyorsun', { wait: 'msg' }); assert.doesNotMatch((await lastMsg()).text, /Haziran/);
    await page.reload(); await page.waitForFunction(() => window.defterApp?.current?.() && window.defterJarvis?.runPlan); assert.match(await text(), /mitoz nedir/);
  });
  await t.test('ayarlar kartından da aynı: sonuç kartta görünür, açık defterin adı yenilenir', async () => {
    await page.evaluate(() => { const i = document.querySelector('#nbTitle'); i.value = 'Yeni ad'; i.dispatchEvent(new Event('change')); }); await until(async () => (await titles(page)).includes('Yeni ad'), 'ad');
    await send('veri ve yedek'); const row = page.locator('#msgs .ccCard').last().getByRole('button', { name: /Yedeği yükle/ }).first(); await row.waitFor(); const [fc] = await Promise.all([page.waitForEvent('filechooser'), row.click()]);
    await fc.setFiles({ name: 'class-yedek.json', mimeType: 'application/json', buffer: Buffer.from(yedek) }); await page.waitForFunction(() => /geri geldi|hâline geldi/.test([...document.querySelectorAll('#msgs .ccCard')].at(-1)?.innerText || ''), null, { timeout: 8000 });
    assert.equal(await page.inputValue('#nbTitle'), 'Biyoloji'); assert.deepEqual(await titles(page), ['Biyoloji', 'Kimya']); await send('vazgeç'); await page.waitForTimeout(300);
  });
  await t.test('yedekle gelen defterin içinden “geri al”: defter kalkar, yüklemenin yapıldığı deftere dönülür, ileti orada görünür', async () => {
    const at = Date.now(), y = { app: 'Class', version: 1, notebooks: [{ id: 'cog', title: 'Coğrafya', createdAt: at, updatedAt: at }], notes: [{ id: 'cn', nbId: 'cog', title: 'Dağ', text: 'Ağrı', addedAt: at }], kv: [{ key: 'chat:cog', value: [{ id: 'c1', role: 'user', text: 'en yüksek dağ', at }] }] };
    const r = await restore(page, send, JSON.stringify(y)); assert.match(r, /1 defter geri geldi/); await go('cog'); assert.match(await text(), /en yüksek dağ/); await say('neleri hatırlıyorsun', { wait: 'msg' }); await send('geri al');
    await page.waitForFunction((id) => window.defterApp.current()?.id === id && /Geri aldım/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), biyo, { timeout: 8000 });
    assert.deepEqual(await titles(page), ['Biyoloji', 'Kimya']); const d = await dump(page); assert.ok(!Object.keys(d).some((k) => /cog|\|cn$/.test(k)));
  });
  await t.test('aynı yedek ikinci kez yüklenince hiçbir şey değişmez', async () => {
    await restore(page, send, yedek); const a = await dump(page); const r = await restore(page, send, yedek); const b = await dump(page);
    assert.match(r, /zaten/); assert.deepEqual(calm(b, chatIds(a)), calm(a));
  });
  await t.test('bozuk dosya: Türkçe neden söylenir, hiçbir şeye dokunulmaz', async () => {
    const o = JSON.parse(yedek), bad = { eksikKimlik: { ...o, notes: [...o.notes, { nbId: biyo, title: 'x', text: 'y' }] }, diziDegil: { ...o, sources: { a: 1 } }, anahtarsiz: { ...o, kv: [{ value: 1 }] }, baska: { app: 'Başka', notes: [] } };
    const a = await dump(page), keep = chatIds(a);
    for (const [k, v] of [...Object.entries(bad).map(([x, y]) => [x, JSON.stringify(y)]), ['yarım', yedek.slice(0, yedek.length / 2)]]) {
      const r = await restore(page, send, v); assert.match(r, /Yüklenemedi/, k); assert.doesNotMatch(r, ENG, k); assert.deepEqual(calm(await dump(page), keep), calm(a), k);
    }
  });
  assert.deepEqual(errs, []);
});

test('yükleme yarıda kesilirse ya hepsi gelir ya hiçbiri; eldekiler durur', opt, async (t) => {
  const { page, mk, say } = await open(t); await mk('Tarih'); await say('not al: Lozan 1923', { wait: 'msg' }); await say('hatırla: dersim salı', { wait: 'msg' });
  const o = await page.evaluate(() => window.defterApp.exportAll());
  const big = { ...o, notebooks: [{ id: 'buyuk', title: 'Büyük defter', createdAt: 1, updatedAt: 1 }], kv: [], notes: Array.from({ length: 1500 }, (_, i) => ({ id: 'n' + i, nbId: 'buyuk', title: 'Not ' + i, text: 'x'.repeat(300), addedAt: i })) };
  for (const ms of [30, 120, 300]) {
    await page.evaluate((x) => { window.defterApp.importAll(x).catch(() => {}); }, big); await page.waitForTimeout(ms);
    await page.reload(); await page.waitForFunction(() => window.defterApp?.db && window.defterJarvis?.runPlan);
    const r = await page.evaluate(async () => { const n = await window.defterApp.db.all('notes'); return { big: n.filter((x) => x.nbId === 'buyuk').length, own: n.filter((x) => x.nbId !== 'buyuk').map((x) => x.text), nb: (await window.defterApp.db.all('notebooks')).map((x) => x.title), mem: ((await window.defterApp.db.get('jarvis:memory')) || []).map((x) => x.text) }; });
    assert.ok([0, 1500].includes(r.big), `${ms} ms: ${r.big} not`); assert.equal(r.nb.includes('Büyük defter'), r.big === 1500);
    assert.deepEqual(r.own, ['Lozan 1923']); assert.deepEqual(r.mem, ['dersim salı']);
  }
});

test('yeni cihazda yedek: Genel sohbet iki tane olmaz, konuşmalar ve ayarlar gelir', opt, async (t) => {
  const { page, errs, send, say, go, text } = await open(t, { key: KEY }); await page.evaluate(() => window.defterApp.room()); const g = await page.evaluate(() => window.defterApp.current().id), t0 = await page.evaluate(() => window.defterApp.CFG.temperature);
  const at = Date.now() - 9e6, y = { app: 'Class', version: 1, settings: { temperature: 1.1 }, notebooks: [{ id: 'g-eski', title: 'Genel sohbet', icon: '💬', general: true, createdAt: at, updatedAt: at }, { id: 'k1', title: 'Kimya', icon: '🧪', createdAt: at, updatedAt: at }],
    sources: [{ id: 's1', nbId: 'g-eski', title: 'Eski kaynak', text: 'Su H2O', kind: 'Metin', addedAt: at }], notes: [{ id: 'n1', nbId: 'k1', title: 'Asit', text: 'ekşi', addedAt: at }], outputs: [],
    kv: [{ key: 'chat:g-eski', value: [{ id: 'e1', role: 'user', text: 'eski telefondaki soru', at }, { id: 'e2', role: 'assistant', text: 'eski cevap', at }] }, { key: 'chats:g-eski', value: [{ id: 'h1', title: 'Eski konu', at, n: 1, msgs: [{ id: 'h1a', role: 'user', text: 'konu', at }] }] }, { key: 'att:zz', value: {} }] };
  const r = await restore(page, send, JSON.stringify(y)); assert.match(r, /1 defter/); assert.match(r, /geri geldi/); assert.doesNotMatch(r, /sonradan/);
  const d = await dump(page); assert.equal(Object.values(d).filter((x) => x.general).length, 1); assert.equal(Object.values(d).find((x) => x.general).id, g);
  assert.match(await text(), /eski telefondaki soru/); assert.equal(d['sources|s1'].nbId, g); assert.equal(d['kv|chats:' + g].value.length, 1); assert.ok(!d['kv|chat:g-eski'] && !d['kv|att:zz']);
  assert.equal(await page.evaluate(() => window.defterApp.CFG.temperature), 1.1); assert.equal(await page.evaluate(() => window.defterApp.CFG.api.key), KEY, 'bu cihazdaki anahtar durur');
  await page.evaluate(() => window.defterApp.goHome()); await page.waitForFunction(() => /Kimya/.test(document.querySelector('#home').innerText));
  await go(g); await say('geri al', { wait: 'msg' }); assert.deepEqual(await titles(page), ['Genel sohbet']); assert.doesNotMatch(await text(), /eski telefondaki soru/);
  assert.equal(await page.evaluate(() => window.defterApp.CFG.temperature), t0, 'ayar da eski hâline döner'); assert.equal(await page.evaluate(() => window.defterApp.CFG.api.key), KEY); assert.deepEqual(errs, []);
});

/** Plan isteğini bekletir; bırak() cevabı yollar */
async function heldPlan(page) {
  const st = { hits: 0, go: () => {}, stopped: 0, fail: false };
  await page.context().route(API, async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (!/adıma böl/.test(r.request().postData() || '')) return r.fulfill(reply('Kısa cevap.'));
    st.hits++; await new Promise((x) => { st.go = x; }); if (st.fail) return r.fulfill({ status: 401, headers: CORS, contentType: 'application/json', body: '{"error":{"message":"Invalid API key provided"}}' });
    return r.fulfill(reply('1. Konuları listele\n2. Özet çıkar\n3. Soru çöz')).catch(() => { st.stopped++; });
  });
  return st;
}
const PLAN = ['Konuları listele', 'Özet çıkar', 'Soru çöz'];

test('“… için plan yap”: istendiği deftere yazılır; beklerken görünür, durdurulur, geri alınır', opt, async (t) => {
  const { page, errs, mk, cur, go, say, send, lastMsg, text, note } = await open(t); const P = await heldPlan(page);
  const todo = async (id) => ((await kv(page, 'todo:' + id)) || []).map((x) => x.text), stopVis = () => page.locator('#stop').isVisible();
  const todoNote = (id) => page.evaluate(async (x) => (await window.defterApp.db.all('notes')).filter((n) => n.nbId === x && n.todo).map((n) => n.text), id);
  await mk('Tarih'); const tarih = (await cur()).id; await say('yapılacaklara ekle: Osmanlı haritası çiz', { wait: 'msg' }); await say('yapılacaklara ekle: Lozan maddelerini ezberle', { wait: 'msg' });
  await mk('Biyoloji'); const biyo = (await cur()).id; await say('yapılacaklara ekle: deney raporu', { wait: 'msg' });
  const T0 = await dump(page);

  await t.test('beklerken “Plan hazırlanıyor” ve Durdur görünür; Durdur hiçbir şey yazmaz', async () => {
    await send('biyoloji sınavı için plan yap'); await until(() => P.hits === 1, 'plan isteği'); await page.waitForFunction(() => /Plan hazırlanıyor/.test(document.querySelector('#msgs').innerText), null, { timeout: 3000 });
    assert.match(await text(), /biyoloji sınavı için plan yap/); assert.ok(await stopVis()); await page.click('#stop');
    await page.waitForFunction(() => /durduruldu/i.test([...document.querySelectorAll('#msgs > .msg')].at(-1).innerText), null, { timeout: 4000 }); assert.ok(!(await stopVis())); P.go(); await page.waitForTimeout(300);
    assert.deepEqual(await todo(biyo), ['deney raporu']); assert.doesNotMatch(await text(), /Plan hazırlanıyor/);
  });
  await t.test('beklerken başka defter açılırsa plan yine kendi defterine eklenir; öbür deftere dokunulmaz', async () => {
    await send('biyoloji sınavı için plan yap'); await until(() => P.hits === 2, 'plan isteği'); await page.click('#backBtn'); await page.waitForFunction(() => !window.defterApp.current(), null, { timeout: 4000 });
    await page.locator('.pxCard', { hasText: 'Tarih' }).first().click(); await page.waitForFunction((x) => window.defterApp.current()?.id === x, tarih); P.go();
    await until(async () => (await todo(biyo)).length === 4, 'plan'); await page.waitForTimeout(300);
    assert.deepEqual(await todo(biyo), ['deney raporu', ...PLAN]); assert.match((await todoNote(biyo)).join(), /deney raporu[\s\S]*Soru çöz/); assert.equal((await todoNote(biyo)).length, 1);
    const d = await dump(page); assert.deepEqual(d['kv|todo:' + tarih], T0['kv|todo:' + tarih]); assert.deepEqual(d['kv|chat:' + tarih], T0['kv|chat:' + tarih]); assert.deepEqual(await todoNote(tarih), Object.values(T0).filter((x) => x.nbId === tarih && x.todo).map((x) => x.text));
    assert.match(await note(), /Biyoloji/); assert.doesNotMatch(await text(), /plan yap/);
    await go(biyo); assert.match(await text(), /biyoloji sınavı için plan yap/); assert.match(await text(), /3 adım/);
  });
  await t.test('geri al: plandan önceki liste', async () => {
    await say('geri al', { wait: 'msg' }); assert.match((await lastMsg()).text, /Geri aldım/); assert.deepEqual(await todo(biyo), ['deney raporu']);
  });
  await t.test('plan beklenirken eklenen madde korunur', async () => {
    await send('biyoloji sınavı için plan yap'); await until(() => P.hits === 3, 'plan isteği');
    await page.evaluate(async (id) => { const D = window.defterApp.db; await D.set('todo:' + id, [...(await D.get('todo:' + id)), { id: 'yeni', text: 'kitabı getir', done: true, at: 5 }]); }, biyo);
    P.go(); await until(async () => (await todo(biyo)).length === 5, 'plan'); assert.deepEqual(await todo(biyo), ['deney raporu', 'kitabı getir', ...PLAN]);
    await page.waitForFunction(() => /3 adım/.test([...document.querySelectorAll('#msgs > .msg')].at(-1).innerText)); assert.equal(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg.me')].at(-1).innerText.includes('plan yap')), true);
  });
  await t.test('plan arkada hazırlanırken öbür defterde soru sorulabilir; model hata verirse nedeni Türkçe söylenir, liste aynı kalır', async () => {
    const L = await todo(biyo); await send('lab için plan yap'); await until(() => P.hits === 4, 'plan isteği'); await page.click('#backBtn'); await page.waitForFunction(() => !window.defterApp.current(), null, { timeout: 4000 });
    await go(tarih); await send('Lozan ne zaman imzalandı?'); await page.waitForFunction(() => /Kısa cevap/.test([...document.querySelectorAll('#msgs > .msg')].at(-1).innerText)); P.fail = true; const k0 = await page.evaluate(() => window.__notes.length); P.go();
    const n = await page.waitForFunction((k) => window.__notes.slice(k).find((x) => /hazırlanamadı/.test(x)) || false, k0, { timeout: 6000 }).then((h) => h.jsonValue()); assert.match(n, /Biyoloji/); assert.doesNotMatch(n, ENG); assert.doesNotMatch(n, /Invalid/);
    P.fail = false; assert.deepEqual(await todo(biyo), L); assert.doesNotMatch(await text(), /lab için/); await go(biyo);
  });
  await t.test('defter bu arada silindiyse hiçbir şey yazılmaz', async () => {
    const L = await todo(biyo); await send('final için plan yap'); await until(() => P.hits === 5, 'plan isteği'); await page.click('#backBtn'); await page.waitForFunction(() => !window.defterApp.current(), null, { timeout: 4000 });
    await page.locator('.pxCard', { hasText: 'Biyoloji' }).first().locator('.pxMore').click(); await page.getByRole('menuitem', { name: /^Sil/ }).click(); await until(async () => !(await titles(page)).includes('Biyoloji'), 'silme');
    P.go(); await page.waitForTimeout(700); assert.deepEqual(await todo(biyo), L); assert.equal((await todoNote(biyo)).length, 0); assert.deepEqual(await titles(page), ['Tarih']); assert.equal(((await kv(page, 'chat:' + biyo)) || []).length, 0);
  });
  assert.deepEqual(errs, []);
});

const reopen = async (page) => { await page.reload(); await page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.appOp && window.defterJarvis?.runPlan); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); };

test('veritabanı bağlantısı koparsa kendiliğinden yeniden kurulur; soru, not ve defter kaybolmaz', opt, async (t) => {
  const { page, errs, mk, cur, go, say, send, asked, text } = await open(t, { model: () => reply('Kısa cevap.') });
  await page.context().addInitScript(() => { window.__dbs = []; const f = IDBFactory.prototype.open; IDBFactory.prototype.open = function (...a) { const r = f.apply(this, a); r.addEventListener('success', () => window.__dbs.push(r.result)); return r; }; });
  await reopen(page); await mk('Tarih'); const id = (await cur()).id; const cut = () => page.evaluate(() => { for (const d of window.__dbs.splice(0)) d.close(); });
  await cut(); await send('Osmanlı ne zaman kuruldu?'); await asked(1); await cut(); await say('not al: Malazgirt 1071', { wait: 'msg' }); assert.match(await text(), /Not alındı/); assert.doesNotMatch(await text(), ENG);
  await cut(); await page.click('#backBtn'); await page.waitForFunction(() => /Tarih/.test(document.querySelector('#nbGrid').innerText + document.querySelector('#home').innerText), null, { timeout: 5000 });
  await reopen(page); assert.deepEqual(await titles(page), ['Tarih']); await go(id); assert.match(await text(), /Osmanlı ne zaman kuruldu/);
  assert.deepEqual(await page.evaluate(async () => (await window.defterApp.db.all('notes')).map((n) => n.text)), ['Malazgirt 1071']); assert.ok(!(await page.evaluate(() => window.__notes)).some((x) => /kaydedilemedi|depolama/i.test(x))); assert.deepEqual(errs, []);
});

test('cevap akarken sayfadan çıkılırsa o ana dek yazılan kısım kayıtta kalır; gerçek kopmada neden kaydedilir', opt, async (t) => {
  const { page, errs, mk, cur, send } = await open(t, { model: () => reply('Kısa cevap.') }); await mk('Tarih'); const id = (await cur()).id, rec = async () => (await kv(page, 'chat:' + id)) || [];
  /* parçaları testin verdiği, istenince kopan akış */
  await page.evaluate(() => { const f = window.fetch; window.fetch = (u, o) => (/localhost:11434\/v1/.test(String(u?.url || u)) ? Promise.resolve(new Response(new ReadableStream({ start(c) { window.__sse = c; } }), { status: 200, headers: { 'content-type': 'text/event-stream' } })) : f(u, o)); });
  const flow = async (q, x) => { await page.evaluate(() => { window.__sse = null; }); await send(q); await page.waitForFunction(() => window.__sse); await page.evaluate((y) => window.__sse.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ choices: [{ delta: { content: y } }] })}\n\n`)), x); await until(async () => (await rec()).some((m) => m.text.includes(x.trim())), 'ara kayıt', 9000); };
  await flow('Osmanlı ne zaman kuruldu?', 'Osmanlı 1299 yılında ');
  /* tarayıcı sayfadan çıkarken önce isteği keser (tur hatayla biter), sonra sayfayı gizler */
  await page.evaluate(async () => { window.__sse.error(new TypeError('network error')); for (let i = 0; i < 50 && !document.querySelector('#stop').hidden; i++) await new Promise((r) => setTimeout(r, 2)); window.dispatchEvent(new PageTransitionEvent('pagehide')); });
  await page.waitForTimeout(600); assert.deepEqual((await rec()).map((m) => [m.text.trim(), !!m.err]), [['Osmanlı ne zaman kuruldu?', false], ['Osmanlı 1299 yılında', false]]);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await flow('Fatih ne zaman doğdu?', 'Fatih 1432 '); await page.evaluate(() => window.__sse.error(new TypeError('network error'))); await until(async () => (await rec()).at(-1).incomplete === 'net', 'kopmanın kaydı', 5000); assert.match((await rec()).at(-1).text, /^Fatih 1432/); assert.match((await rec()).at(-1).why, /koptu/); assert.ok((await rec()).some((m) => m.text === 'Fatih ne zaman doğdu?')); assert.deepEqual(errs, []);
});

test('depolama dolunca: her yolda aynı Türkçe neden; “kaydedildi” denmez; yer açılınca sohbet kendiliğinden kaydedilir', opt, async (t) => {
  const { page, errs, mk, cur, nbs, notes, say, send, asked, text, lastMsg, go } = await open(t, { model: () => reply('Kısa cevap.') });
  await mk('Boş'); const bos = (await cur()).id; await mk('Tarih'); const id = (await cur()).id; await say('hatırla: ders salı', { wait: 'msg' });
  /* tarayıcı kalan yeri 30 sn önbelleğinde tuttuğu için gerçek kota burada taklit edilir (gerçeğiyle elle de denendi) */
  await page.evaluate(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (window.__full) throw new DOMException('The current transaction exceeded its quota limitations.', 'QuotaExceededError'); return put.apply(this, a); }; });
  const quota = (on) => page.evaluate((x) => { window.__full = !!x; }, on);
  const FULL = /Depolama (?:alanı )?dol/i, k = () => page.evaluate(() => window.__notes.length), seen = (k0) => page.waitForFunction((x) => window.__notes.slice(x).find((y) => /depolama (?:alanı )?dol/i.test(y)) || false, k0, { timeout: 8000 }).then((h) => h.jsonValue());
  await quota(1);
  await t.test('soru: neden söylenir, soru ekranda kalır', async () => { const k0 = await k(); await send('Kurtuluş Savaşı ne zaman başladı?'); await asked(1); const n = await seen(k0); assert.doesNotMatch(n, ENG); assert.match(await text(), /Kurtuluş Savaşı/); });
  await t.test('“not al”, Nota kaydet, Yeni sohbet, defter oluştur', async () => {
    await say('not al: Malazgirt 1071', { wait: 'msg' }); assert.match((await lastMsg()).text, FULL); assert.doesNotMatch((await lastMsg()).text, /Not alındı|kaydedildi/); assert.deepEqual(await notes(), []);
    let k0 = await k(); await page.locator('#msgs > .msg:not(.me)', { hasText: 'Kısa cevap' }).first().locator('.mMore').click(); await page.getByRole('menuitem', { name: /^Nota kaydet/ }).click(); await seen(k0);
    k0 = await k(); await page.evaluate(() => { document.querySelector('#clearChat').onclick(); }); await seen(k0); assert.match(await text(), /Kurtuluş Savaşı/, 'sohbet yerinde durur');
    await say('Kimya adında defter oluştur', { wait: 'msg' }); assert.match((await lastMsg()).text, FULL); assert.deepEqual(await nbs(), ['Boş', 'Tarih'], 'kaydedilemeyen defter listede görünmez');
    assert.ok(!(await page.evaluate(() => window.__notes)).some((x) => /Nota kaydedildi|Yeni sohbet başladı/.test(x)));
  });
  await t.test('defterden çıkılsa da sohbet durur; yer açılınca kendiliğinden kaydedilir', async () => {
    await go(bos); await go(id); assert.match(await text(), /Kurtuluş Savaşı/); await go(bos);
    assert.match(JSON.stringify((await page.evaluate(() => window.defterApp.exportAll())).kv), /Kurtuluş Savaşı/, 'bu sırada alınan yedekte de var'); await quota(0);
    await until(async () => ((await kv(page, 'chat:' + id)) || []).some((m) => /Kurtuluş Savaşı/.test(m.text)), 'kendiliğinden kayıt', 25000);
    await reopen(page); await go(id); assert.match(await text(), /Kurtuluş Savaşı/); assert.match(await text(), /Kısa cevap/);
  });
  assert.deepEqual(errs, []);
});

test('iki sekme: soru, defter adı ve hafıza birbirini ezmez; silinen defter geri gelmez', opt, async (t) => {
  const A = await open(t, { model: () => reply('Kısa cevap.') }), p1 = A.page; await A.mk('Biyoloji'); const id = (await A.cur()).id; await A.say('hatırla: birinci bilgi', { wait: 'msg' });
  const p2 = await p1.context().newPage(); p2.on('dialog', (d) => d.accept()); await p2.goto(p1.url()); await p2.waitForFunction((x) => window.defterApp?.current?.()?.id === x && window.defterJarvis?.runPlan, id);
  const ask = async (p, q) => { const n = A.bodies.length; await p.bringToFront(); if (phone) await p.evaluate(() => window.defterApp.setTab?.('chat')); await p.fill('#q', q); await p.press('#q', 'Enter'); await until(() => A.bodies.length > n || /saat|hatırla/.test(q), 'istek'); await p.waitForFunction(() => document.querySelector('#stop').hidden); await p.waitForTimeout(400); };
  const stored = async () => (await kv(p1, 'chat:' + id)).map((m) => m.text);
  const see = (p, x) => p.waitForFunction((y) => document.querySelector('#msgs').innerText.includes(y), x, { timeout: 6000 });
  await t.test('iki sekmede sorulan sorular da durur ve öbür sekmede görünür', async () => {
    await ask(p2, 'ikinci sekmenin sorusu'); await ask(p1, 'birinci sekmenin sorusu'); const s = await stored(); assert.ok(s.includes('ikinci sekmenin sorusu') && s.includes('birinci sekmenin sorusu'), s.join(' | '));
    await see(p1, 'ikinci sekmenin sorusu'); await see(p2, 'birinci sekmenin sorusu');
  });
  await t.test('defter adı ve hafıza', async () => {
    await p2.bringToFront(); if (phone) await p2.evaluate(() => window.defterApp.setTab?.('chat')); await p2.fill('#nbTitle', 'Biyoloji 10. sınıf'); await p2.press('#nbTitle', 'Enter'); await p2.waitForTimeout(300); await ask(p1, 'saat kaç'); assert.deepEqual(await titles(p1), ['Biyoloji 10. sınıf']); assert.equal(await p1.inputValue('#nbTitle'), 'Biyoloji 10. sınıf');
    await ask(p2, 'hatırla: ikinci bilgi'); await ask(p1, 'hatırla: üçüncü bilgi'); assert.deepEqual((await kv(p1, 'jarvis:memory')).map((x) => x.text), ['birinci bilgi', 'ikinci bilgi', 'üçüncü bilgi']);
  });
  await t.test('bu sekmede silinen mesaj öbür sekmeden geri gelmez', async () => {
    await p1.bringToFront(); await p1.locator('#msgs > .msg.me', { hasText: 'birinci sekmenin sorusu' }).locator('.mMore').click(); await p1.getByRole('menuitem', { name: /^Mesajı sil/ }).click(); await p1.waitForTimeout(500);
    await ask(p2, 'saat kaç'); await ask(p1, 'saat kaç'); assert.ok(!(await stored()).includes('birinci sekmenin sorusu')); await p2.waitForFunction(() => !document.querySelector('#msgs').innerText.includes('birinci sekmenin sorusu'), null, { timeout: 5000 });
  });
  await t.test('sohbet dışı bir iş sürerken öbür sekmede silinen mesaj, iş bitince geri gelmez', async () => {
    await ask(p1, 'silinecek soru'); await see(p2, 'silinecek soru'); await p1.evaluate(() => { void window.defterApp.chatTask({ via: 'Stüdyo', label: 'Deneme işi', run: () => new Promise((r) => { window.__bitir = () => r({ drop: true }); }) }); });
    await p2.bringToFront(); await p2.locator('#msgs > .msg.me', { hasText: 'silinecek soru' }).locator('.mMore').click(); await p2.getByRole('menuitem', { name: /^Mesajı sil/ }).click(); await until(async () => !(await stored()).includes('silinecek soru'), 'silme'); await p1.waitForTimeout(400);
    await p1.bringToFront(); await p1.evaluate(() => window.__bitir()); await p1.waitForFunction(() => document.querySelector('#stop').hidden); await p1.waitForTimeout(400); await ask(p1, 'saat kaç'); assert.ok(!(await stored()).includes('silinecek soru')); assert.doesNotMatch(await p1.innerText('#msgs'), /silinecek soru/);
  });
  await t.test('cevap bir sekmede sürerken öbüründe sorulan soru kaybolmaz', async () => {
    let go = () => {}; await p1.context().route(API, async (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS }); if (/bekleyen soru/.test(JSON.parse(r.request().postData()).messages.at(-1).content)) await new Promise((x) => { go = x; }); return r.fulfill(reply('Kısa cevap.')).catch(() => {}); });
    await p1.bringToFront(); await p1.fill('#q', 'bekleyen soru'); await p1.press('#q', 'Enter'); await p1.waitForTimeout(500);
    await p2.bringToFront(); await p2.fill('#q', 'arada sorulan soru'); await p2.press('#q', 'Enter'); await p2.waitForFunction(() => document.querySelector('#msgs').innerText.includes('arada sorulan soru') && document.querySelector('#stop').hidden); await p2.waitForTimeout(400); go();
    await p1.waitForFunction(() => document.querySelector('#stop').hidden); await until(async () => { const s = await stored(); return s.includes('bekleyen soru') && s.includes('arada sorulan soru') && s.filter((x) => x === 'Kısa cevap.').length >= 3; }, 'iki soru ve cevapları');
    await see(p1, 'arada sorulan soru'); await see(p2, 'bekleyen soru'); assert.ok(!(await stored()).some((x) => /sayfa kapandı/.test(x)));
  });
  await t.test('cevap sürerken öbür sekmede yeni sohbet başlatılırsa soru ve cevabı kaybolmaz; eskiler Konular’da', async () => {
    let go = () => {}; await p1.context().route(API, async (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS }); if (/uzun süren soru/.test(JSON.parse(r.request().postData()).messages.at(-1).content)) await new Promise((x) => { go = x; }); return r.fulfill(reply('Uzun sürenin cevabı.')).catch(() => {}); });
    await p1.bringToFront(); await p1.fill('#q', 'uzun süren soru'); await p1.press('#q', 'Enter'); await until(async () => (await stored()).includes('uzun süren soru'), 'soru kaydı');
    await p2.bringToFront(); await p2.evaluate(() => { document.querySelector('#clearChat').onclick(); }); await until(async () => !(await stored()).includes('arada sorulan soru'), 'yeni sohbet'); await p1.waitForTimeout(300); go();
    await p1.waitForFunction(() => document.querySelector('#stop').hidden); await until(async () => (await stored()).includes('Uzun sürenin cevabı.'), 'cevabın kaydı'); assert.deepEqual(await stored(), ['uzun süren soru', 'Uzun sürenin cevabı.']);
    await p1.bringToFront(); await see(p1, 'uzun süren soru'); await see(p1, 'Uzun sürenin cevabı.'); assert.match(JSON.stringify(await kv(p1, 'chats:' + id)), /arada sorulan soru/);
  });
  await t.test('“Yeni sohbet” tam o anda öbür sekmenin yazdığı mesajı silmez', async () => {
    await p1.evaluate((x) => { const P = IDBObjectStore.prototype, get = P.get; P.get = function (k) { if (k === 'chats:' + x) { P.get = get; window.defterApp.db.edit([['kv', 'chat:' + x]], ([c]) => ({ puts: [{ s: 'kv', row: { key: 'chat:' + x, value: [...c.value, { id: 'oteki1', role: 'user', at: Date.now(), text: 'tam o anda yazılan' }] } }] })); } return get.call(this, k); }; document.querySelector('#clearChat').onclick(); }, id);
    await until(async () => !(await stored()).includes('uzun süren soru'), 'yeni sohbet'); assert.deepEqual(await stored(), ['tam o anda yazılan']); await ask(p1, 'saat kaç'); assert.equal((await stored())[0], 'tam o anda yazılan');
  });
  await t.test('öbür sekmede silinen defter burada yazınca geri gelmez', async () => {
    await p2.bringToFront(); await p2.click('#backBtn'); await p2.waitForFunction(() => !window.defterApp.current()); await p2.locator('.pxCard', { hasText: 'Biyoloji' }).first().locator('.pxMore').click(); await p2.getByRole('menuitem', { name: /^Sil/ }).click(); await until(async () => !(await titles(p2)).length, 'silme');
    await p1.bringToFront(); await p1.waitForFunction(() => !window.defterApp.current(), null, { timeout: 6000 }); await p1.evaluate(() => window.defterApp.say('gecikmiş mesaj')); await p1.waitForTimeout(500); assert.ok(!(await titles(p1)).some((x) => /Biyoloji/.test(x)));
  });
  assert.deepEqual(A.errs, []);
});
