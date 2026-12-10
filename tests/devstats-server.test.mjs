import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/* Cihaz yöneticisinin bilgisayar tarafı: /api/device-stats gerçek RAM ve işlemci değerini verir; ekran kartı yükü yalnız
   nvidia-smi varsa gelir, yoksa uydurulmaz (null + açıklama). */
const require = createRequire(import.meta.url);
const { parseNvidiaSmi, cpuPct, makeDevStats } = require('../scripts/server/devstats.cjs');

test('nvidia-smi çıktısı ayrıştırılır; desteklenmeyen alan null olur', () => {
  assert.deepEqual(parseNvidiaSmi('NVIDIA GeForce RTX 3060, 37, 2048, 12288\n'), [{ name: 'NVIDIA GeForce RTX 3060', utilPct: 37, memUsedMb: 2048, memTotalMb: 12288 }]);
  assert.deepEqual(parseNvidiaSmi('Tesla T4, [N/A], 10, 15360'), [{ name: 'Tesla T4', utilPct: null, memUsedMb: 10, memTotalMb: 15360 }]);
  assert.deepEqual(parseNvidiaSmi(''), []);
  assert.equal(cpuPct({ idle: 100, total: 200 }, { idle: 150, total: 300 }), 50);
  assert.equal(cpuPct({ idle: 1, total: 1 }, { idle: 1, total: 1 }), null);
});

test('makeDevStats: nvidia-smi yoksa GPU null ve açıklama; varsa değerler', async () => {
  const none = makeDevStats({ run: (cmd, args, opt, cb) => cb(Object.assign(new Error('yok'), { code: 'ENOENT' })) });
  const a = await none();
  assert.equal(a.ok, true); assert.ok(a.ram.totalMb > 0); assert.ok(a.ram.freeMb >= 0); assert.ok(a.cpu.cores >= 1);
  assert.equal(a.gpu, null); assert.match(a.gpuNote, /NVIDIA/); assert.match(a.npuNote, /NPU/);
  const yes = makeDevStats({ run: (cmd, args, opt, cb) => cb(null, 'RTX 4070, 81, 6000, 12282\n') });
  const b = await yes();
  assert.deepEqual(b.gpu, [{ name: 'RTX 4070', utilPct: 81, memUsedMb: 6000, memTotalMb: 12282 }]);
});

test('gerçek sunucu: GET /api/device-stats', { timeout: 30000 }, async (t) => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const proc = spawn(process.execPath, [fileURLToPath(new URL('../scripts/server/serve.cjs', import.meta.url))], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; proc.stdout.on('data', (d) => (log += d)); proc.stderr.on('data', (d) => (log += d));
  t.after(() => { if (proc.exitCode == null) proc.kill('SIGKILL'); });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 80; i++) { try { await fetch(base + '/api/llm/status'); break; } catch { await new Promise((r) => setTimeout(r, 150)); } }
  const r = await fetch(base + '/api/device-stats'); assert.equal(r.status, 200, log.slice(-500));
  const j = await r.json();
  assert.equal(j.ok, true); assert.ok(j.ram.totalMb > 0); assert.ok(Number.isInteger(j.cpu.cores));
  assert.ok(j.gpu === null || Array.isArray(j.gpu));
  const j2 = await (await fetch(base + '/api/device-stats')).json();
  assert.ok(j2.cpu.pct === null || (j2.cpu.pct >= 0 && j2.cpu.pct <= 100));
});
