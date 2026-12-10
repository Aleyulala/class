import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/* 3D model (sand3d) sunucu parçası: durum denetimi, kurulum önerisi, süre sınırı, güvenlik denetimi.
   Python + sand3d kurulu değilse gerçek model üretimi denenmez; CLASS_SAND3D_PYTHON verilirse gerçek GLB üretilir. */
const require = createRequire(import.meta.url);
const { createModel3d, parseResult } = require('../scripts/server/model3d.cjs');
const RUNNER = fileURLToPath(new URL('../scripts/server/sand3d_runner.py', import.meta.url));

/* sahte alt süreç: komuta göre çıktı verir */
function fakeSpawn(script) {
  const calls = [];
  const impl = (cmd, args) => {
    calls.push([cmd, ...args]);
    const child = new EventEmitter();
    child.stdout = new EventEmitter(); child.stderr = new EventEmitter();
    let input = '';
    child.stdin = { end: (x) => { input = x || ''; setImmediate(() => { const r = script(cmd, args, input); if (!r) return; if (r.error) { child.emit('error', new Error(r.error)); return; } if (r.out) child.stdout.emit('data', r.out); child.emit('close', r.code ?? 0); }); } };
    child.kill = () => { child.killed = true; };
    return child;
  };
  return { impl, calls };
}
const MARK = (o) => `bpy günlüğü\n@@S3D@@${JSON.stringify(o)}\n`;

test('parseResult: son işaretli satırı okur, bozuksa null', () => {
  assert.deepEqual(parseResult('a\n@@S3D@@{"ok":false}\nb\n@@S3D@@{"ok":true,"x":1}\n'), { ok: true, x: 1 });
  assert.equal(parseResult('işaret yok'), null);
  assert.equal(parseResult('@@S3D@@{bozuk'), null);
});

test('durum: sand3d kurulu Python bulunur', async () => {
  const { impl } = fakeSpawn((cmd, args) => (cmd === 'python3.13' && args.includes('--check') ? { out: MARK({ ok: true, version: '1.7.0', bpy: '5.2.5 LTS', python: '3.13.1' }) } : { error: 'ENOENT' }));
  const m = createModel3d({ root: '/yok', env: {}, platform: 'linux', spawnImpl: impl, exists: () => false });
  const s = await m.status();
  assert.equal(s.available, true); assert.equal(s.version, '1.7.0'); assert.equal(s.python, 'python3.13');
});

test('durum: sand3d yok ama Python 3.13 var → kurulum önerilir; 3.12 → dürüst açıklama', async () => {
  const has313 = fakeSpawn((cmd, args) => (cmd === 'python3' && args.includes('--check') ? { out: MARK({ ok: false, error: "ModuleNotFoundError: No module named 'sand3d'", python: '3.13.2' }) } : { error: 'ENOENT' }));
  const s = await createModel3d({ root: '/yok', env: {}, platform: 'linux', spawnImpl: has313.impl, exists: () => false }).status();
  assert.equal(s.available, false); assert.equal(s.canInstall, true); assert.match(s.reason, /3D motorunu kur/); assert.match(s.reason, /3\.13\.2/);
  const only312 = fakeSpawn((cmd, args) => (cmd === 'python3' && args.includes('--check') ? { out: MARK({ ok: false, error: 'No module named sand3d', python: '3.12.4' }) } : { error: 'ENOENT' }));
  const s2 = await createModel3d({ root: '/yok', env: {}, platform: 'linux', spawnImpl: only312.impl, exists: () => false }).status();
  assert.equal(s2.canInstall, false); assert.match(s2.reason, /3\.11 ya da 3\.13/); assert.match(s2.reason, /3\.12 olmaz/);
});

test('üretim: sand3d yoksa çalıştırmaz, "missing" der', async () => {
  const { impl, calls } = fakeSpawn(() => ({ error: 'ENOENT' }));
  const r = await createModel3d({ root: '/yok', env: {}, platform: 'linux', spawnImpl: impl, exists: () => false }).build({ code: 'model = 1' });
  assert.equal(r.ok, false); assert.equal(r.kind, 'missing');
  assert.ok(calls.every((c) => c.includes('--check')), 'program hiç çalıştırılmadı');
});

test('üretim: süre dolunca süreç öldürülür ve "timeout" döner', async () => {
  let killed = 0;
  const { impl } = fakeSpawn((cmd, args) => (args.includes('--check') ? { out: MARK({ ok: true, version: '1.7.0', bpy: '5.2', python: '3.13.0' }) } : null));
  const wrapped = (cmd, args, o) => { const c = impl(cmd, args, o); const k = c.kill; c.kill = () => { killed++; k(); }; return c; };
  const m = createModel3d({ root: '/yok', env: {}, platform: 'linux', spawnImpl: wrapped, exists: () => false, timeoutMs: 150 });
  const r = await m.build({ code: 'while True: pass', name: 'döngü' });
  assert.equal(r.kind, 'timeout'); assert.equal(killed, 1); assert.match(r.detail, /simpler/);
});

test('üretim: denetimden geçmeyen program Türkçe hata + modele gidecek ayrıntı', async () => {
  const { impl } = fakeSpawn((cmd, args) => (args.includes('--check') ? { out: MARK({ ok: true, version: '1.7.0', bpy: '5.2', python: '3.13.0' }) } : { out: MARK({ ok: false, kind: 'rejected', error: 'line 1: import os is not allowed (only sand3d, math, random)' }) }));
  const r = await createModel3d({ root: '/yok', env: {}, platform: 'linux', spawnImpl: impl, exists: () => false }).build({ code: 'import os' });
  assert.equal(r.ok, false); assert.equal(r.kind, 'rejected'); assert.match(r.error, /güvenlik denetiminden geçmedi/); assert.match(r.detail, /import os/);
});

test('üretim: boş ve çok uzun program reddedilir', async () => {
  const m = createModel3d({ root: '/yok', env: {}, platform: 'linux', spawnImpl: fakeSpawn(() => ({ error: 'x' })).impl, exists: () => false });
  assert.equal((await m.build({ code: '  ' })).kind, 'bad');
  assert.equal((await m.build({ code: 'x=1\n'.repeat(20000) })).kind, 'bad');
});

/* Güvenlik denetimi (sand3d gerekmez: yalnız Python'un ast modülü) */
const py = ['python3', 'python'].find((p) => spawnSync(p, ['-c', 'import sys; assert sys.version_info >= (3, 9)']).status === 0);
test('çalıştırıcı denetimi: kaçış denemeleri reddedilir, örnek programlar geçer', { skip: !py && 'Python yok' }, () => {
  const ATTACKS = [
    'import os', 'import subprocess', 'from os import system', 'import sand3d.solids', '__import__("os")',
    'open("/etc/passwd")', 'eval("1")', 'exec("x=1")', 'getattr(1, "real")', '().__class__.__bases__',
    'x = (lambda: 1).__globals__', '"{0.__class__}".format(1)', 'import sand3d as s3d\ns3d.export(s3d.box("a",1,1,1), "/tmp/x.glb")',
    'import sand3d as s3d\nb = s3d.box("a",1,1,1)\nb.data', 'import sand3d as s3d\ns3d.sys', 'import sand3d as s3d\ns3d.bpy',
    'import sand3d as s3d\nb = s3d.box("a",1,1,1)\nb.location = (1, 2, 3)', 'class A: pass', 'global x',
    'import sand3d as s3d\ns3d.text("a", 5, font="/etc/passwd")', 'from sand3d import export', 'from sand3d import pathlib',
    'import math as _m', '_x = 1', 'import random\nrandom._os', 'async def f(): pass', 'def _f(): pass',
  ];
  const OK = [
    'import sand3d as s3d\nplate = s3d.extrude("plate", s3d.rect(80, 40, r=4), 6)\ns3d.hole(plate, 6.6, on=s3d.grid(2, 1, 50, 0))\ns3d.fillet(plate, 1, edges="top")\nmodel = plate',
    'import sand3d as s3d\nimport math\nbase = s3d.revolve("base", [(0, 0), (70, 0), (60, 20), (0, 20)])\nlamp = s3d.assembly("lamp", base, head=s3d.Frame((0, 0, 320)))\nshade = s3d.cone("shade", 180, 120, d2=90)\ns3d.attach(lamp, "shade", s3d.at(shade, on=lamp.head))\nfor _ in range(2): pass\nmodel = lamp',
    'import sand3d as s3d\nwith s3d.facets(24):\n    t = s3d.torus("ring", 60, 8)\ns3d.material(t, "brass")\npts = [p.origin for p in s3d.ring(6, 40)]\nmodel = t',
  ];
  const script = `import sys, json\nsys.path.insert(0, ${JSON.stringify(RUNNER.replace(/[\\/][^\\/]+$/, ''))})\nimport sand3d_runner as R\nnames = {${['box', 'extrude', 'rect', 'hole', 'grid', 'fillet', 'revolve', 'assembly', 'Frame', 'cone', 'attach', 'at', 'facets', 'torus', 'material', 'ring', 'text', 'export', 'edit'].map((n) => JSON.stringify(n)).join(',')}} - {'export'}\nout = []\nfor code in json.load(sys.stdin):\n    try:\n        R.check(code, names); out.append('ok')\n    except R.Rejected as e:\n        out.append('rejected: ' + str(e))\nprint(json.dumps(out))`;
  const r = spawnSync(py, ['-c', script], { input: JSON.stringify([...ATTACKS, ...OK]), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  ATTACKS.forEach((a, i) => assert.match(out[i], /^rejected/, `reddedilmeli: ${a}`));
  OK.forEach((a, i) => assert.equal(out[ATTACKS.length + i], 'ok', `geçmeli: ${a}\n${out[ATTACKS.length + i]}`));
});

/* Gerçek sand3d (yalnız CLASS_SAND3D_PYTHON verilmişse) */
const REAL = process.env.CLASS_SAND3D_PYTHON;
test('gerçek sand3d: braket programı GLB olur, ölçüleri doğru', { skip: !REAL && 'CLASS_SAND3D_PYTHON verilmedi', timeout: 180000 }, async () => {
  const m = createModel3d({ env: { ...process.env, CLASS_SAND3D_PYTHON: REAL } });
  const s = await m.status({ refresh: true });
  assert.equal(s.available, true, s.reason);
  const r = await m.build({ name: 'Braket', code: 'import sand3d as s3d\nplate = s3d.extrude("plate", s3d.rect(80, 40, r=4), 6)\ns3d.hole(plate, 6.6, on=s3d.grid(2, 1, 50, 0))\nmodel = plate' });
  assert.equal(r.ok, true, r.error);
  assert.equal(Buffer.from(r.glb, 'base64').subarray(0, 4).toString(), 'glTF');
  assert.deepEqual(r.size, [80, 40, 6]); assert.equal(r.unit, 'mm'); assert.equal(r.parts, 1);
  const bad = await m.build({ code: 'import sand3d as s3d\nmodel = s3d.box("a", 10, 10)' });
  assert.equal(bad.kind, 'runtime'); assert.match(bad.detail, /line 2: TypeError/);
  if (process.platform === 'linux') { // bellek yiyen program 4 GB sınırında durur, bilgisayarı kilitlemez
    const hog = await m.build({ code: 'a = []\nwhile True:\n    a.append("x" * 10000000)' });
    assert.equal(hog.kind, 'runtime'); assert.match(hog.detail, /line 3: MemoryError: the program used too much memory/);
  }
});
