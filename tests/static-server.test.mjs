import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

/* scripts/server/static.cjs: arayüz dosyalarının hızlı sunumu (br/gzip, ETag/304, bellek önbelleği, akış).
   Eskiden her istekte dosya baştan okunup sıkıştırılmadan "no-store" ile gidiyordu. */
const require = createRequire(import.meta.url);
const { createStaticServer, pickEncoding, matchesEtag } = require('../scripts/server/static.cjs');

const MIME = { '.js': 'application/javascript; charset=utf-8', '.png': 'image/png', '.wasm': 'application/wasm', '.css': 'text/css; charset=utf-8' };

function setup(t, opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'class-static-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const st = createStaticServer({ root, mime: MIME, ...opts });
  const srv = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    st.send(req, res, file, { requestPath: req.url }).catch(() => { if (!res.headersSent) { res.writeHead(404); res.end('yok'); } });
  });
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => {
    t.after(() => srv.close());
    const base = `http://127.0.0.1:${srv.address().port}`;
    resolve({ root, st, base, get: (p, headers = {}, method = 'GET') => raw(base + p, headers, method) });
  }));
}
/* fetch kendiliğinden açar; ham baytları ve başlıkları görmek için http.request */
function raw(url, headers, method) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, headers }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, h: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject); req.end();
  });
}
const text = (n) => Array.from({ length: n }, (_, i) => `const satir${i} = "Class sunucusu ${i % 17}";\n`).join('');

test('Accept-Encoding seçimi ve ETag karşılaştırması', () => {
  assert.equal(pickEncoding('gzip, deflate, br'), 'br');
  assert.equal(pickEncoding('gzip'), 'gzip');
  assert.equal(pickEncoding('br;q=0, gzip'), 'gzip');
  assert.equal(pickEncoding('br;q=0, gzip;q=0'), '');
  assert.equal(pickEncoding('identity'), '');
  assert.equal(pickEncoding(''), '');
  assert.equal(pickEncoding('*'), 'br');
  assert.ok(matchesEtag('W/"a-b"', 'W/"a-b"'));
  assert.ok(matchesEtag('"x", W/"a-b"', 'W/"a-b"'));
  assert.ok(matchesEtag('"a-b"', 'W/"a-b"'), 'zayıf/güçlü fark etmez (If-None-Match zayıf karşılaştırır)');
  assert.ok(matchesEtag('*', 'W/"a-b"'));
  assert.ok(!matchesEtag('W/"a-c"', 'W/"a-b"'));
  assert.ok(!matchesEtag(undefined, 'W/"a-b"'));
});

test('sıkıştırma: br / gzip / sıkıştırmasız; içerik birebir aynı', async (t) => {
  const { root, get } = await setup(t);
  const src = text(3000); fs.writeFileSync(path.join(root, 'app.js'), src);
  const br = await get('/app.js', { 'accept-encoding': 'gzip, br' });
  assert.equal(br.status, 200); assert.equal(br.h['content-encoding'], 'br');
  assert.equal(zlib.brotliDecompressSync(br.body).toString(), src);
  assert.equal(Number(br.h['content-length']), br.body.length);
  assert.ok(br.body.length < src.length / 4, `br küçültür (${br.body.length} / ${src.length})`);
  assert.equal(br.h.vary, 'Accept-Encoding'); assert.match(br.h.etag, /^W\/"/); assert.equal(br.h['cache-control'], 'no-cache');
  assert.equal(br.h['content-type'], 'application/javascript; charset=utf-8');
  const gz = await get('/app.js', { 'accept-encoding': 'gzip' });
  assert.equal(gz.h['content-encoding'], 'gzip'); assert.equal(zlib.gunzipSync(gz.body).toString(), src);
  const id = await get('/app.js');
  assert.equal(id.h['content-encoding'], undefined); assert.equal(id.body.toString(), src);
  assert.equal(Number(id.h['content-length']), Buffer.byteLength(src));
});

test('ETag + 304: değişmeyen dosya tekrar inmez; değişen dosya hemen yenisi', async (t) => {
  const { root, get, st } = await setup(t);
  const f = path.join(root, 'stil.css'); fs.writeFileSync(f, 'body{color:red}\n'.repeat(200));
  const a = await get('/stil.css', { 'accept-encoding': 'br' });
  const again = await get('/stil.css', { 'accept-encoding': 'br', 'if-none-match': a.h.etag });
  assert.equal(again.status, 304); assert.equal(again.body.length, 0); assert.equal(again.h.etag, a.h.etag);
  /* dosya değişti (eski sürüm kalmamalı) */
  fs.writeFileSync(f, 'body{color:blue}\n'.repeat(300));
  const later = new Date(Date.now() + 5000); fs.utimesSync(f, later, later);
  const b = await get('/stil.css', { 'accept-encoding': 'br', 'if-none-match': a.h.etag });
  assert.equal(b.status, 200, 'eski ETag artık eşleşmez'); assert.notEqual(b.h.etag, a.h.etag);
  assert.match(zlib.brotliDecompressSync(b.body).toString(), /color:blue/);
  assert.ok(st.stats().notModified >= 1);
});

test('HEAD: başlıklar var, gövde yok', async (t) => {
  const { root, get } = await setup(t);
  fs.writeFileSync(path.join(root, 'a.js'), text(500));
  const h = await get('/a.js', { 'accept-encoding': 'br' }, 'HEAD');
  assert.equal(h.status, 200); assert.equal(h.body.length, 0); assert.ok(Number(h.h['content-length']) > 0); assert.equal(h.h['content-encoding'], 'br');
});

test('zaten sıkışık dosya (png) sıkıştırılmaz; çok büyük dosya bellekte tutulmadan akıtılır', async (t) => {
  const { root, get, st } = await setup(t, { maxEntryBytes: 64 * 1024 });
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), require('node:crypto').randomBytes(8000)]);
  fs.writeFileSync(path.join(root, 'r.png'), png);
  const p = await get('/r.png', { 'accept-encoding': 'br, gzip' });
  assert.equal(p.h['content-encoding'], undefined); assert.ok(p.body.equals(png));
  const big = Buffer.from(text(4000)); fs.writeFileSync(path.join(root, 'buyuk.wasm'), big);
  const b = await get('/buyuk.wasm', { 'accept-encoding': 'br' });
  assert.equal(b.status, 200); assert.ok(b.body.equals(big)); assert.equal(Number(b.h['content-length']), big.length);
  assert.ok(!st.stats().entries || st.stats().bytes < big.length, 'büyük dosya önbelleğe girmedi');
});

test('büyük (arka planda sıkıştırılan) dosya: ilk istek bekletmez, sonrakiler sıkıştırılmış', async (t) => {
  const { root, get } = await setup(t, { awaitCompressBelow: 1024 });
  const src = text(5000); fs.writeFileSync(path.join(root, 'motor.wasm'), src);
  const first = await get('/motor.wasm', { 'accept-encoding': 'br' });
  assert.equal(first.status, 200);
  const firstBody = first.h['content-encoding'] === 'br' ? zlib.brotliDecompressSync(first.body).toString() : first.body.toString();
  assert.equal(firstBody, src);
  let later;
  for (let i = 0; i < 50; i++) { later = await get('/motor.wasm', { 'accept-encoding': 'br' }); if (later.h['content-encoding'] === 'br') break; await new Promise((r) => setTimeout(r, 20)); }
  assert.equal(later.h['content-encoding'], 'br'); assert.equal(zlib.brotliDecompressSync(later.body).toString(), src);
});

test('aynı anda 60 istek: tek disk okuması, hepsi doğru', async (t) => {
  const { root, get, st } = await setup(t);
  const src = text(2000); fs.writeFileSync(path.join(root, 'ortak.js'), src);
  const all = await Promise.all(Array.from({ length: 60 }, (_, i) => get('/ortak.js', i % 2 ? { 'accept-encoding': 'br' } : {})));
  for (const r of all) assert.equal(r.h['content-encoding'] === 'br' ? zlib.brotliDecompressSync(r.body).toString() : r.body.toString(), src);
  assert.equal(st.stats().misses, 1, 'dosya bir kez okundu');
});

test('bellek üst sınırı aşılmaz (en eski dosyalar düşer)', async (t) => {
  const { root, get, st } = await setup(t, { maxTotalBytes: 120 * 1024 });
  for (let i = 0; i < 12; i++) fs.writeFileSync(path.join(root, `d${i}.js`), text(600) + i);
  for (let i = 0; i < 12; i++) assert.equal((await get(`/d${i}.js`, { 'accept-encoding': 'br' })).status, 200);
  const s = st.stats();
  assert.ok(s.bytes <= 120 * 1024, `önbellek ${s.bytes} bayt`); assert.ok(s.evictions > 0);
  assert.equal((await get('/d0.js')).body.toString(), text(600) + 0, 'düşen dosya yine doğru sunulur');
});

test('silinen dosya: hata fırlatır (çağıran 404 döner), sunucu çökmez', async (t) => {
  const { root, get } = await setup(t);
  const f = path.join(root, 'gecici.js'); fs.writeFileSync(f, text(100));
  assert.equal((await get('/gecici.js')).status, 200);
  fs.unlinkSync(f);
  assert.equal((await get('/gecici.js')).status, 404);
});
