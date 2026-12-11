import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

/* Tarayıcı ajanı sunucu parçası (scripts/server/browser.cjs): izinli komutlar, adres denetimi, hata çevirisi, ekran görüntüsü,
   oturum sırası. Sahte agent-browser ile sınanır. CLASS_AGENT_BROWSER verilirse en sonda gerçek agent-browser + Chrome ile
   yerel bir sayfada aç → öğeler → yaz → tıkla → ekran görüntüsü denenir. */
const require = createRequire(import.meta.url);
const { createBrowser, sessionName, trError, parseOut, KEY_RX } = require('../scripts/server/browser.cjs');

const OK = (data) => JSON.stringify({ success: true, data: { lifecycle: { launched: false }, ...data }, error: null }) + '\n';
const BAD = (error) => JSON.stringify({ success: false, data: null, error }) + '\n';
const SNAP = '- heading "Giriş" [level=1, ref=e1]\n- textbox "Ad" [ref=e2]\n- button "Gönder" [ref=e3]';
const STATE = JSON.stringify([
  { command: ['snapshot', '-i', '-c'], error: null, result: { origin: 'https://ornek.com/', snapshot: SNAP, refs: { e1: { role: 'heading', name: 'Giriş' }, e2: { role: 'textbox', name: 'Ad' }, e3: { role: 'button', name: 'Gönder' } } } },
  { command: ['get', 'title'], error: null, result: { title: 'Örnek sayfa' } },
  { command: ['get', 'url'], error: null, result: { url: 'https://ornek.com/' } },
]) + '\n';

/* sahte alt süreç: script(args) → { out, code, error } ya da Promise */
function fakeSpawn(script) {
  const calls = [];
  const impl = (cmd, args) => {
    calls.push([cmd, ...args]);
    const child = new EventEmitter();
    child.stdout = new EventEmitter(); child.stderr = new EventEmitter();
    child.kill = () => { child.killed = true; };
    setImmediate(async () => {
      const r = await script(args, cmd);
      if (!r) return;
      if (r.error) { child.emit('error', Object.assign(new Error(r.error), { code: r.error })); return; }
      if (r.out) child.stdout.emit('data', r.out);
      if (r.err) child.stderr.emit('data', r.err);
      child.emit('close', r.code ?? 0);
    });
    return child;
  };
  return { impl, calls };
}
const cmdOf = (args) => { const i = args.indexOf('--json'); return i >= 0 ? args.slice(i + 1) : args; };
/* PATH'te agent-browser 0.45.0 varmış gibi: --version + komutlar */
function engine(onCmd) {
  return fakeSpawn((args, cmd) => {
    if (args.includes('--version')) return cmd === 'agent-browser' ? { out: 'agent-browser 0.45.0\n' } : { error: 'ENOENT' };
    const c = cmdOf(args);
    if (c[0] === 'batch') return { out: STATE };
    return onCmd ? onCmd(c, args) : { out: OK({}) };
  });
}
const make = (sp, extra = {}) => createBrowser({ root: '/yok', env: {}, platform: 'linux', spawnImpl: sp.impl, exists: () => false, execPath: '/usr/bin/node', ...extra });

test('oturum adı kısa, sabit ve güvenli karakterli', () => {
  const a = sessionName('sohbet-123'), b = sessionName('sohbet-123'), c = sessionName('başka');
  assert.equal(a, b); assert.notEqual(a, c);
  assert.match(a, /^cls-[0-9a-f]{10}$/);
  assert.match(sessionName(''), /^cls-/);
});

test('durum: PATH’teki agent-browser bulunur; yoksa kurulum önerisi', async () => {
  const sp = engine();
  const st = await make(sp).status();
  assert.equal(st.available, true); assert.equal(st.version, '0.45.0'); assert.equal(st.bin, 'PATH');
  const none = fakeSpawn(() => ({ error: 'ENOENT' }));
  const s2 = await make(none, { exists: (p) => /npm-cli\.js$/.test(p) }).status();
  assert.equal(s2.available, false); assert.equal(s2.canInstall, true);
  assert.match(s2.reason, /tarayıcı ajanını kur/);
  const s3 = await make(none).status();
  assert.equal(s3.canInstall, false); assert.match(s3.reason, /npm install -g agent-browser/);
});

test('aç: http(s) adresi, oturum ve --json bayrağı; ardından sayfa durumu (başlık, adres, öğeler)', async () => {
  const sp = engine((c) => (c[0] === 'open' ? { out: OK({ title: 'Örnek sayfa', url: 'https://ornek.com/' }) } : { out: OK({}) }));
  const b = make(sp);
  const r = await b.run({ session: 's1', action: 'open', url: 'ornek.com', guard: 'user' });
  assert.equal(r.ok, true, r.error);
  const open = sp.calls.find((x) => x.includes('open'));
  assert.deepEqual(open.slice(1), ['--session', sessionName('s1'), '--json', 'open', 'https://ornek.com/']);
  assert.ok(sp.calls.some((x) => x.includes('batch') && x.includes('snapshot -i -c')));
  assert.equal(r.page.title, 'Örnek sayfa'); assert.equal(r.page.url, 'https://ornek.com/');
  assert.match(r.page.snapshot, /button "Gönder" \[ref=e3\]/);
  assert.deepEqual(r.page.refs.e3, { role: 'button', name: 'Gönder' });
  assert.equal(r.data.lifecycle, undefined);
});

test('adres güvenliği: file / javascript hiç açılmaz; dil modeli (guard yok) özel ağ adresi açamaz', async () => {
  const sp = engine();
  const checked = [];
  const b = make(sp, { checkPublic: async (u) => { checked.push(u); if (/192\.168\.|localhost/.test(u)) throw Object.assign(new Error('Yerel ağ'), { code: 'BLOCKED_URL' }); } });
  for (const url of ['file:///etc/passwd', 'javascript:alert(1)', 'chrome://settings']) {
    const r = await b.run({ session: 's', action: 'open', url, guard: 'user' });
    assert.equal(r.ok, false); assert.equal(r.kind, 'blocked', url);
  }
  const r = await b.run({ session: 's', action: 'open', url: 'http://192.168.1.1/' });
  assert.equal(r.ok, false); assert.equal(r.kind, 'blocked'); assert.match(r.error, /yalnız sen/);
  const u = await b.run({ session: 's', action: 'open', url: 'http://localhost:3000/', guard: 'user' });
  assert.equal(u.ok, true, 'kişi kendi yazınca yerel adres açılır');
  const t = await b.run({ session: 's', action: 'tabNew', url: 'http://localhost/' });
  assert.equal(t.kind, 'blocked');
  assert.ok(!sp.calls.some((x) => x.includes('file:///etc/passwd') || x.some((a) => /192\.168/.test(a))), 'engellenen adres agent-browser’a gitmez');
});

test('yazılacak metin -- işaretinden sonra gider; bayrak gibi görünen değer reddedilir', async () => {
  const sp = engine();
  const b = make(sp);
  assert.equal((await b.run({ session: 's', action: 'fill', ref: 'e2', text: '--json' })).ok, true);
  assert.deepEqual(cmdOf(sp.calls.find((x) => x.includes('fill'))), ['fill', '@e2', '--', '--json']);
  await b.run({ session: 's', action: 'type', ref: '@E2', text: ' dünya' });
  assert.deepEqual(cmdOf(sp.calls.find((x) => x.includes('type'))), ['type', '@e2', '--', ' dünya']);
  await b.run({ session: 's', action: 'select', ref: 'e5', value: 'Armut' });
  assert.deepEqual(cmdOf(sp.calls.find((x) => x.includes('select'))), ['select', '@e5', '--', 'Armut']);
  for (const bad of [{ action: 'find', by: 'text', value: '--help' }, { action: 'wait', text: '-v' }, { action: 'find', by: 'role', value: 'script' },
    { action: 'click', ref: 'e3; rm -rf /' }, { action: 'press', key: 'Enter && calc' }, { action: 'eval', code: 'document.cookie' },
    { action: 'scroll', dir: 'çapraz' }, { action: 'tabSwitch', tab: '../x' }, { action: 'fill', ref: 'e1', text: 'x'.repeat(5000) }]) {
    const r = await b.run({ session: 's', ...bad });
    assert.equal(r.ok, false, JSON.stringify(bad)); assert.equal(r.kind, 'bad', JSON.stringify(bad));
  }
  await b.run({ session: 's', action: 'find', by: 'role', value: 'button', act: 'click', name: 'Gönder' });
  assert.deepEqual(cmdOf(sp.calls.find((x) => x.includes('find'))), ['find', 'role', 'button', 'click', '--name', 'Gönder']);
  await b.run({ session: 's', action: 'find', by: 'label', value: 'E-posta', act: 'fill', text: 'a@b.co' });
  assert.deepEqual(cmdOf(sp.calls.filter((x) => x.includes('find')).at(-1)), ['find', 'label', 'E-posta', 'fill', 'a@b.co']);
  await b.run({ session: 's', action: 'scroll', dir: 'down', px: 99999 });
  assert.deepEqual(cmdOf(sp.calls.find((x) => x.includes('scroll'))), ['scroll', 'down', '5000']);
  await b.run({ session: 's', action: 'wait', text: 'Başarılı', timeout: 3000 });
  assert.deepEqual(cmdOf(sp.calls.find((x) => x.includes('wait'))), ['wait', '--text', 'Başarılı', '--timeout', '3000']);
});

test('tuş adları', () => {
  for (const k of ['Enter', 'Tab', 'Escape', 'ArrowDown', 'Control+a', 'Shift+Tab', 'F5', 'PageDown', 'a']) assert.ok(KEY_RX.test(k), k);
  for (const k of ['Enter;', '--help', 'Control+Enter+Alt+Shift+Meta', 'F13', '']) assert.ok(!KEY_RX.test(k), k);
});

test('hata çevirisi: eski numara, örtülü öğe, ağ, Chrome yok', async () => {
  assert.equal(trError('Unknown ref: e6').kind, 'stale');
  assert.equal(trError('Ref @e3 is from a document that is no longer loaded').kind, 'stale');
  assert.equal(trError('Element @e5 is covered by <div id="consent">').kind, 'covered');
  assert.equal(trError('net::ERR_NAME_NOT_RESOLVED at https://yok.yok').kind, 'net');
  assert.equal(trError('Wait timed out after 2000ms').kind, 'timeout');
  assert.equal(trError('Chrome not found. Run agent-browser install').kind, 'nochrome');
  assert.match(trError('bambaşka bir şey').error, /yapılamadı: bambaşka/);
  const sp = engine((c) => (c[0] === 'click' ? { out: BAD('Unknown ref: e9'), code: 1 } : { out: OK({}) }));
  const r = await make(sp).run({ session: 's', action: 'click', ref: 'e9' });
  assert.equal(r.ok, false); assert.equal(r.kind, 'stale'); assert.match(r.error, /Güncel listeye/); assert.equal(r.raw, 'Unknown ref: e9');
  assert.deepEqual(parseOut('uyarı satırı\n{"success":true,"data":{"x":1}}\n'), { success: true, data: { x: 1 } });
  assert.equal(parseOut('json yok'), null);
});

test('ekran görüntüsü: geçici dosya okunur, base64 döner, dosya silinir; numaralı görüntüde etiketler', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ab-test-'));
  let file = '';
  const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
  const sp = engine((c) => {
    if (c[0] !== 'screenshot') return { out: OK({}) };
    file = c.at(-1); fs.writeFileSync(file, JPG);
    return { out: OK({ path: file, annotations: c.includes('--annotate') ? [{ number: 3, ref: 'e3', role: 'button', name: 'Gönder', box: {} }] : undefined }) };
  });
  const b = make(sp, { tmpdir: tmp });
  const r = await b.screenshot({ session: 's', annotate: true });
  assert.equal(r.ok, true, r.error);
  assert.equal(r.shot.mime, 'image/jpeg');
  assert.deepEqual(Buffer.from(r.shot.b64, 'base64'), JPG);
  assert.deepEqual(r.shot.annotations, [{ n: 3, ref: 'e3', role: 'button', name: 'Gönder' }]);
  assert.ok(file.startsWith(tmp)); assert.ok(sp.calls.find((x) => x.includes('screenshot')).includes('--annotate'));
  await new Promise((res) => setTimeout(res, 30));
  assert.equal(fs.existsSync(file), false, 'geçici dosya silindi');
  const o = await b.run({ session: 's', action: 'open', url: 'https://ornek.com', guard: 'user', shot: true });
  assert.equal(o.ok, true); assert.equal(o.shot.mime, 'image/jpeg'); assert.ok(o.page);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('aynı oturumun komutları sırayla; en çok 4 oturum (en eskisi kapanır); kapanışta hepsi kapanır', async () => {
  const order = [];
  const sp = engine(async (c) => { order.push('başla:' + c[0]); await new Promise((r) => setTimeout(r, c[0] === 'click' ? 40 : 5)); order.push('bitti:' + c[0]); return { out: OK({}) }; });
  const b = make(sp);
  await Promise.all([b.run({ session: 'a', action: 'click', ref: 'e1', state: false }), b.run({ session: 'a', action: 'press', key: 'Enter', state: false })]);
  assert.deepEqual(order, ['başla:click', 'bitti:click', 'başla:press', 'bitti:press']);
  for (const s of ['b', 'c', 'd', 'e']) await b.run({ session: s, action: 'reload', state: false });
  await new Promise((r) => setTimeout(r, 30));
  const closes = sp.calls.filter((x) => cmdOf(x)[0] === 'close').map((x) => x[x.indexOf('--session') + 1]);
  assert.deepEqual(closes, [sessionName('a')]);
  assert.equal(b.sessions().length, 4);
  await b.closeAll();
  const after = sp.calls.filter((x) => x.at(-1) === 'close').map((x) => x[x.indexOf('--session') + 1]);
  assert.deepEqual(after.slice(1).sort(), ['b', 'c', 'd', 'e'].map(sessionName).sort());
  assert.equal(b.sessions().length, 0);
});

test('HTTP uçları: durum, çalıştır, bilinmeyen yol', async () => {
  const sp = engine();
  const b = make(sp);
  const out = [];
  const json = (res, code, body) => out.push({ code, body });
  const req = (url, method = 'GET') => ({ url, method });
  assert.equal(await b.handle(req('/api/browser/status'), {}, { json, readJsonBody: async () => ({}) }), true);
  assert.equal(out[0].body.available, true);
  assert.equal(await b.handle(req('/api/browser/run', 'POST'), {}, { json, readJsonBody: async () => ({ session: 'x', action: 'url' }) }), true);
  assert.equal(out[1].body.ok, true);
  assert.equal(await b.handle(req('/api/browser/yok'), {}, { json, readJsonBody: async () => ({}) }), false);
});

/* ---- gerçek agent-browser (isteğe bağlı) ---- */
const REAL = process.env.CLASS_AGENT_BROWSER;
test('gerçek agent-browser: yerel sayfada aç → öğeler → yaz → tıkla → sonuç → ekran görüntüsü', { skip: REAL ? false : 'CLASS_AGENT_BROWSER verilmedi', timeout: 120000 }, async () => {
  const page = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Deneme formu</title></head><body><h1>Giriş</h1>'
    + '<form onsubmit="event.preventDefault();document.getElementById(\'o\').textContent=\'Merhaba \'+document.getElementById(\'ad\').value">'
    + '<label>Ad <input id="ad"></label><button type="submit">Gönder</button></form><p id="o"></p></body></html>';
  const srv = http.createServer((q, s) => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end(page); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const b = createBrowser({ env: { ...process.env, AGENT_BROWSER_NO_VERSION_CHECK: '1' } });
  try {
    const st = await b.status({ refresh: true });
    assert.equal(st.available, true, st.reason);
    const t0 = Date.now();
    const o = await b.run({ session: 'gercek-test', action: 'open', url, guard: 'user' });
    assert.equal(o.ok, true, o.error);
    assert.equal(o.page.title, 'Deneme formu');
    const ad = Object.entries(o.page.refs).find(([, v]) => v.role === 'textbox')?.[0];
    const btn = Object.entries(o.page.refs).find(([, v]) => v.role === 'button' && v.name === 'Gönder')?.[0];
    assert.ok(ad && btn, o.page.snapshot);
    assert.equal((await b.run({ session: 'gercek-test', action: 'fill', ref: ad, text: 'Ayşe' })).ok, true);
    assert.equal((await b.run({ session: 'gercek-test', action: 'click', ref: btn })).ok, true);
    const w = await b.run({ session: 'gercek-test', action: 'wait', text: 'Merhaba Ayşe', timeout: 5000 });
    assert.equal(w.ok, true, w.error);
    const rd = await b.run({ session: 'gercek-test', action: 'read' });
    assert.match(rd.data.content, /Merhaba Ayşe/);
    const stale = await b.run({ session: 'gercek-test', action: 'click', ref: 'e999' });
    assert.equal(stale.kind, 'stale');
    const sh = await b.screenshot({ session: 'gercek-test', annotate: true });
    assert.equal(sh.ok, true, sh.error);
    const buf = Buffer.from(sh.shot.b64, 'base64');
    assert.equal(buf[0], 0xff); assert.equal(buf[1], 0xd8);
    assert.ok(sh.shot.annotations.some((a) => a.name === 'Gönder'));
    console.log(`# gerçek tur: ${Date.now() - t0} ms, ekran görüntüsü ${Math.round(buf.length / 1024)} KB`);
  } finally {
    await b.run({ session: 'gercek-test', action: 'close' });
    srv.close();
  }
});
