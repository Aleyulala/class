import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import http from 'node:http';
import zlib from 'node:zlib';

/* Gerçek sunucu (serve.cjs): arayüz dosyaları sıkıştırılmış ve 304 ile gider, büyük JSON cevapları gzip'lenir,
   yük altında hata yok, kapatma sinyallerinde (terminal / konsol penceresi kapanması = SIGHUP dahil) temiz çıkar. */
const SERVE = fileURLToPath(new URL('../scripts/server/serve.cjs', import.meta.url));
const DOCS = fileURLToPath(new URL('../docs/', import.meta.url));

function start(t) {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const proc = spawn(process.execPath, [SERVE], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; proc.stdout.on('data', (d) => (log += d)); proc.stderr.on('data', (d) => (log += d));
  t.after(() => { if (proc.exitCode == null) proc.kill('SIGKILL'); });
  const base = `http://127.0.0.1:${port}`;
  return { proc, base, log: () => log, up: async () => {
    for (let i = 0; i < 80; i++) {
      if (proc.exitCode != null) throw new Error(`sunucu kapandı (${proc.exitCode})\n${log}`);
      try { await fetch(base + '/api/llm/status'); return; } catch {}
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('sunucu açılmadı');
  } };
}
function raw(url, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, headers }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, h: res.headers, body: Buffer.concat(chunks) }));
    });
    req.setTimeout(8000, () => req.destroy(new Error('ASILI')));
    req.on('error', reject); req.end();
  });
}
const exited = (proc, ms) => new Promise((resolve) => {
  if (proc.exitCode != null) return resolve({ code: proc.exitCode });
  const to = setTimeout(() => resolve({ code: 'ASILI' }), ms);
  proc.once('exit', (code, signal) => { clearTimeout(to); resolve({ code, signal }); });
});

test('arayüz dosyaları: br/gzip, ETag + 304, HEAD; içerik diskteki ile birebir', { timeout: 60000 }, async (t) => {
  const s = start(t); await s.up();
  const src = fs.readFileSync(DOCS + 'app.js');
  const br = await raw(s.base + '/app.js?v=1', { 'accept-encoding': 'gzip, deflate, br' });
  assert.equal(br.status, 200); assert.equal(br.h['content-encoding'], 'br');
  assert.ok(zlib.brotliDecompressSync(br.body).equals(src), 'çözülen içerik diskteki app.js ile aynı');
  assert.ok(br.body.length < src.length / 2.5, `en az 2,5 kat küçük (${br.body.length} / ${src.length})`);
  assert.equal(br.h['cache-control'], 'no-cache', 'her açılışta sorulur (eski sürüm kalmaz) ama 304 ile inmez');
  assert.match(br.h['content-type'], /javascript/);
  const nm = await raw(s.base + '/app.js?v=1', { 'accept-encoding': 'br', 'if-none-match': br.h.etag });
  assert.equal(nm.status, 304); assert.equal(nm.body.length, 0);
  const gz = await raw(s.base + '/style.css?v=1', { 'accept-encoding': 'gzip' });
  assert.equal(gz.h['content-encoding'], 'gzip'); assert.ok(zlib.gunzipSync(gz.body).equals(fs.readFileSync(DOCS + 'style.css')));
  const plain = await raw(s.base + '/index.html');
  assert.equal(plain.h['content-encoding'], undefined); assert.ok(plain.body.equals(fs.readFileSync(DOCS + 'index.html')));
  assert.match(plain.h['content-type'], /text\/html; charset=utf-8/);
  const head = await raw(s.base + '/index.html', { 'accept-encoding': 'br' }, 'HEAD');
  assert.equal(head.status, 200); assert.equal(head.body.length, 0); assert.ok(Number(head.h['content-length']) > 0);
  /* eski davranışlar korunur: olmayan .js 404, uzantısız yol index.html, yol aşma yok */
  assert.equal((await raw(s.base + '/yok-boyle.js')).status, 404);
  const spa = await raw(s.base + '/bir/sayfa'); assert.equal(spa.status, 200); assert.match(spa.h['content-type'], /text\/html/);
  const trav = await raw(s.base + '/..%2f..%2fpackage.json');
  assert.ok(trav.status === 404 || /text\/html/.test(trav.h['content-type']));
  /* tarayıcıdaki yerel model motoru (10 MB wasm) da sıkıştırılmış iner (açılışta arka planda hazırlanır) */
  let w;
  for (let i = 0; i < 60; i++) { w = await raw(s.base + '/vendor/wllama/wllama.wasm', { 'accept-encoding': 'br' }, 'HEAD'); if (w.h['content-encoding'] === 'br') break; await new Promise((r) => setTimeout(r, 250)); }
  assert.equal(w.h['content-encoding'], 'br'); assert.ok(Number(w.h['content-length']) < 5 * 1024 * 1024, `wasm ${w.h['content-length']} bayt`);
});

test('API: büyük JSON cevapları gzip, küçükler düz; istemci istemezse hiç sıkıştırılmaz', { timeout: 60000 }, async (t) => {
  const s = start(t); await s.up();
  const g = await raw(s.base + '/api/tts/models', { 'accept-encoding': 'gzip, br' });
  assert.equal(g.status, 200); assert.equal(g.h['content-encoding'], 'gzip');
  const j = JSON.parse(zlib.gunzipSync(g.body).toString()); assert.ok(j && typeof j === 'object');
  assert.equal(Number(g.h['content-length']), g.body.length);
  const p = await raw(s.base + '/api/tts/models');
  assert.equal(p.h['content-encoding'], undefined); assert.deepEqual(JSON.parse(p.body.toString()), j);
  const small = await raw(s.base + '/api/llm/status', { 'accept-encoding': 'gzip' });
  assert.equal(small.h['content-encoding'], undefined, 'küçük cevap sıkıştırılmaz');
  assert.match(small.h['content-type'], /application\/json/);
  const no = await raw(s.base + '/api/tts/models', { 'accept-encoding': 'gzip;q=0' });
  assert.equal(no.h['content-encoding'], undefined);
});

test('yük altında hata yok, sunucu ayakta (400 karışık istek)', { timeout: 90000 }, async (t) => {
  const s = start(t); await s.up();
  const paths = ['/index.html', '/app.js?v=2', '/style.css', '/api/health', '/api/llm/status', '/api/tts/models', '/api/hardware-specs', '/yok.js', '/api/olmayan-uc'];
  let n = 0; const bad = [];
  await Promise.all(Array.from({ length: 40 }, async () => {
    for (let i = 0; i < 10; i++) {
      const p = paths[n++ % paths.length];
      try {
        const r = await raw(s.base + p, { 'accept-encoding': n % 2 ? 'br, gzip' : '' });
        const expect = p === '/yok.js' || p === '/api/olmayan-uc' ? 404 : 200;
        if (r.status !== expect) bad.push(`${p} → ${r.status}`);
      } catch (e) { bad.push(`${p} → ${e.message}`); }
    }
  }));
  assert.deepEqual(bad, []);
  assert.equal((await raw(s.base + '/api/health')).status, 200);
  assert.doesNotMatch(s.log(), /uncaughtException|unhandledRejection/, 'beklenmeyen hata yok');
});

for (const sig of ['SIGHUP', 'SIGTERM', 'SIGINT']) {
  test(`${sig} ile temiz kapanış (terminal/konsol penceresi kapanınca da)`, { timeout: 30000, skip: process.platform === 'win32' && 'POSIX sinyali' }, async (t) => {
    const s = start(t); await s.up();
    s.proc.kill(sig);
    const r = await exited(s.proc, 8000);
    assert.equal(r.code, 0, `çıkış kodu ${r.code} ${r.signal || ''}\n${s.log().slice(-800)}`);
    assert.match(s.log(), /Kapatılıyor/);
  });
}

/* Kapanışta arka plandaki iş süreçleri (burada gerçek bir ffmpeg video dönüştürmesi) yetim kalmamalı */
let hasFfmpeg = false;
try { hasFfmpeg = (await import('node:child_process')).spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0; } catch {}
test('kapanışta süren iş (ffmpeg dönüştürme) de kapanır', { timeout: 90000, skip: (!hasFfmpeg && 'ffmpeg yok') || (process.platform === 'win32' && 'POSIX') }, async (t) => {
  const os = await import('node:os'); const path = await import('node:path'); const { spawnSync } = await import('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'class-kapanis-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const vid = path.join(dir, 'deneme.mp4');
  const mk = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=90:size=1280x720:rate=30', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-y', vid]);
  assert.equal(mk.status, 0, 'deneme videosu oluşturuldu');
  const s = start(t); await s.up();
  const opts = encodeURIComponent(JSON.stringify({ kind: 'video', format: 'webm', quality: 'high' }));
  const body = fs.readFileSync(vid);
  const upload = fetch(`${s.base}/api/convert/media?name=deneme.mp4&opts=${opts}`, { method: 'POST', body }).catch(() => null);
  /* ffmpeg başladı mı: sunucunun alt süreçlerinde ffmpeg ara */
  let pid = 0;
  for (let i = 0; i < 100 && !pid; i++) {
    const r = spawnSync('pgrep', ['-P', String(s.proc.pid), 'ffmpeg'], { encoding: 'utf8' });
    pid = Number(String(r.stdout || '').trim().split('\n')[0]) || 0;
    if (!pid) await new Promise((res) => setTimeout(res, 100));
  }
  assert.ok(pid > 0, 'dönüştürme başladı (ffmpeg alt süreci var)');
  s.proc.kill('SIGHUP');
  const r = await exited(s.proc, 10000);
  assert.equal(r.code, 0, `sunucu temiz kapandı (${r.code})`);
  let alive = true;
  for (let i = 0; i < 30 && alive; i++) { try { process.kill(pid, 0); await new Promise((res) => setTimeout(res, 100)); } catch { alive = false; } }
  if (alive) { try { process.kill(pid, 'SIGKILL'); } catch {} }
  assert.equal(alive, false, 'ffmpeg süreci de kapandı (yetim kalmadı)');
  await upload;
});
