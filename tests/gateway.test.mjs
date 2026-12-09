import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import dns from 'node:dns/promises';
import { createRequire } from 'node:module';

/* GodMode / Deepgram / M3U uçları artık Node sunucusunun içinde (scripts/server/gateway.cjs).
   Sağlayıcı yanıtları yerelde açılan gerçek bir HTTP sunucusundan ya da isteği yakalayan bir fetch'ten gelir;
   dış ağa çıkılmaz. Sahte (mock) sağlayıcı yoktur: anahtar yoksa ya da ulaşılamazsa anlaşılır Türkçe hata döner. */
const require = createRequire(import.meta.url);
const { createGateway, checkPublicUrl, isBlockedIp, scrubSecrets, sanitizeContextFiles } = require('../scripts/server/gateway.cjs');

const KEY = 'gsk_SECRETSECRETSECRET123456';

function serve(handler) {
  return new Promise((resolve) => {
    const srv = http.createServer(handler);
    srv.listen(0, '127.0.0.1', () => resolve({ srv, base: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); }) }));
  });
}
const resp = (status, body, headers = {}) => ({ ok: status >= 200 && status < 300, status, headers: new Headers(headers), text: async () => body, arrayBuffer: async () => new TextEncoder().encode(body).buffer });
const userMsg = (t = 'Merhaba') => ({ provider: 'groq', messages: [{ role: 'user', content: t }] });

test('sağlayıcı listesi: anahtarın kendisi dönmez, sahte (mock) sağlayıcı yok', async () => {
  const gw = createGateway({ env: { GROQ_API_KEY: KEY, DEEPGRAM_API_KEY: 'dg_secret_123456' } });
  const [st, data] = gw.providers();
  assert.equal(st, 200);
  const raw = JSON.stringify(data);
  assert.doesNotMatch(raw, /SECRETSECRET|dg_secret/);
  assert.ok(!data.providers.some((p) => p.id === 'mock'), 'mock yok');
  assert.equal(data.providers.find((p) => p.id === 'groq').configured, true);
  assert.equal(data.providers.find((p) => p.id === 'gemini').configured, false);
  assert.equal(data.providers.find((p) => p.id === 'ollama').tier, 'local-server');
  assert.equal(data.deepgram.configured, true);
});

test('sohbet: eksik/yanlış istekler anlaşılır Türkçe hata', async () => {
  const gw = createGateway({ env: {}, fetchImpl: async () => { throw new Error('çağrılmamalı'); } });
  let [st, d] = await gw.chat({ messages: [{ role: 'user', content: 'x' }] });
  assert.equal(st, 400); assert.equal(d.code, 'UNKNOWN_PROVIDER');
  [st, d] = await gw.chat({ provider: 'mock', messages: [{ role: 'user', content: 'x' }] });
  assert.equal(st, 400); assert.equal(d.code, 'UNKNOWN_PROVIDER', 'mock artık bilinmeyen sağlayıcı');
  [st, d] = await gw.chat({ provider: 'groq', messages: [] });
  assert.equal(d.code, 'INVALID_MESSAGES');
  [st, d] = await gw.chat({ provider: 'groq', messages: [{ role: 'assistant', content: 'yalnız asistan' }, { role: 'user', content: '   ' }] });
  assert.equal(d.code, 'EMPTY_USER_PROMPT');
  [st, d] = await gw.chat(userMsg());
  assert.equal(st, 400); assert.equal(d.code, 'MISSING_API_KEY'); assert.match(d.message, /GROQ_API_KEY tanımlı değil/);
  assert.ok(!d.alternatives.includes('mock'));
});

test('sohbet: istek doğru adrese, anahtar yalnız başlıkta; yanıt metni döner', async () => {
  let seen;
  const gw = createGateway({ env: { GROQ_API_KEY: KEY }, fetchImpl: async (url, init) => {
    seen = { url, init, body: JSON.parse(init.body) };
    return resp(200, JSON.stringify({ model: 'llama-x', choices: [{ message: { content: 'Selam!' } }], usage: { total_tokens: 7 } }));
  } });
  const [st, d] = await gw.chat({ ...userMsg('Nasılsın?'), systemPrompt: 'Kısa yaz.', contextFiles: [{ name: 'a.txt', content: 'içerik' }] });
  assert.equal(st, 200);
  assert.deepEqual(d, { ok: true, provider: 'groq', model: 'llama-x', text: 'Selam!', usage: { total_tokens: 7 } });
  assert.equal(seen.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(seen.init.headers.Authorization, `Bearer ${KEY}`);
  assert.equal(seen.body.messages[0].role, 'system');
  assert.match(seen.body.messages[0].content, /Kısa yaz\.[\s\S]*DOSYA: a\.txt/);
  assert.deepEqual(seen.body.messages.at(-1), { role: 'user', content: 'Nasılsın?' });
  assert.equal(seen.body.max_tokens, 1024);
});

test('sohbet: kota, anahtar, sunucu hatası, ağ hatası, bozuk ve boş yanıt', async () => {
  const run = async (fetchImpl) => createGateway({ env: { GROQ_API_KEY: KEY }, fetchImpl }).chat(userMsg());
  let [st, d] = await run(async () => resp(429, '{"error":"slow down"}'));
  assert.equal(st, 429); assert.equal(d.code, 'QUOTA_EXCEEDED');
  [st, d] = await run(async () => resp(400, '{"error":{"status":"RESOURCE_EXHAUSTED"}}'));
  assert.equal(st, 429, 'gövdede kota sözcüğü varsa da kota');
  [st, d] = await run(async () => resp(401, 'bad key'));
  assert.equal(st, 401); assert.equal(d.code, 'AUTH_ERROR'); assert.match(d.message, /kabul etmedi/);
  [st, d] = await run(async () => resp(500, `upstream echoed Bearer ${KEY} and ${KEY}`));
  assert.equal(st, 502); assert.equal(d.code, 'UPSTREAM_ERROR');
  assert.doesNotMatch(d.message, /SECRETSECRET/, 'anahtar hata metninde maskelenir');
  [st, d] = await run(async () => { const e = new TypeError('fetch failed'); e.cause = { code: 'ENOTFOUND' }; throw e; });
  assert.equal(st, 502); assert.equal(d.code, 'NETWORK_ERROR'); assert.match(d.message, /Alan adı çözümlenemedi/);
  [st, d] = await run(async () => resp(200, '<html>'));
  assert.equal(st, 502); assert.match(d.message, /anlaşılır bir yanıt/);
  [st, d] = await run(async () => resp(200, '{"choices":[{"message":{"content":"  "}}]}'));
  assert.equal(d.code, 'EMPTY_RESPONSE');
});

test('sohbet: zaman aşımı TIMEOUT döner', { timeout: 10000 }, async () => {
  const gw = createGateway({ env: { GROQ_API_KEY: KEY, GODMODE_TIMEOUT_SECONDS: '2' }, fetchImpl: (url, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(init.signal.reason))) });
  const keep = setInterval(() => {}, 500); /* AbortSignal.timeout süreci ayakta tutmaz; gerçek sunucuda HTTP dinleyicisi tutar */
  const [st, d] = await gw.chat(userMsg()).finally(() => clearInterval(keep));
  assert.equal(st, 504); assert.equal(d.code, 'TIMEOUT'); assert.match(d.message, /2 sn/);
});

test('sohbet: yerel Ollama uyumlu sunucuyla gerçek gidiş-dönüş (anahtarsız)', async () => {
  let got;
  const s = await serve((req, res) => {
    let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
      got = { path: req.url, auth: req.headers.authorization, body: JSON.parse(b) };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'yerelden yanıt' } }] }));
    });
  });
  try {
    const gw = createGateway({ env: { OLLAMA_BASE_URL: s.base + '/v1/' } });
    const [st, d] = await gw.chat({ provider: 'ollama', messages: [{ role: 'user', content: 'test' }] });
    assert.equal(st, 200); assert.equal(d.text, 'yerelden yanıt'); assert.equal(d.model, 'qwen2.5:3b');
    assert.equal(got.path, '/v1/chat/completions'); assert.equal(got.auth, undefined);
  } finally { await s.close(); }
  const off = createGateway({ env: { OLLAMA_BASE_URL: s.base + '/v1' } });
  const [st, d] = await off.chat({ provider: 'ollama', messages: [{ role: 'user', content: 'test' }] });
  assert.equal(st, 502); assert.equal(d.code, 'NETWORK_ERROR'); assert.match(d.message, /Ollama.*Bağlantı reddedildi/);
});

test('Deepgram seslendirme: boş metin, anahtarsız tarayıcı sesi, anahtarla ses baytı, kota', async () => {
  let [st, type, out] = await createGateway({ env: {} }).tts({ text: '  ' });
  assert.equal(st, 400); assert.equal(out.code, 'EMPTY_TEXT');
  [st, type, out] = await createGateway({ env: {} }).tts({ text: 'merhaba' });
  assert.equal(st, 200); assert.equal(type, 'json'); assert.equal(out.mode, 'browser-speech-fallback');
  let seen;
  const gw = createGateway({ env: { DEEPGRAM_API_KEY: 'dg_secret_123456' }, fetchImpl: async (url, init) => { seen = { url, init }; return resp(200, 'MP3DATA', { 'content-type': 'audio/mpeg' }); } });
  [st, type, out] = await gw.tts({ text: 'merhaba' });
  assert.equal(st, 200); assert.equal(type, 'audio/mpeg'); assert.equal(Buffer.from(out).toString(), 'MP3DATA');
  assert.match(seen.url, /^https:\/\/api\.deepgram\.com\/v1\/speak\?model=aura-asteria-en$/);
  assert.equal(seen.init.headers.Authorization, 'Token dg_secret_123456');
  [st, type, out] = await createGateway({ env: { DEEPGRAM_API_KEY: 'k' }, fetchImpl: async () => resp(429, '') }).tts({ text: 'x' });
  assert.equal(st, 429); assert.equal(out.code, 'QUOTA_EXCEEDED');
});

test('özel ağ koruması: yerel, özel, ayrılmış adresler ve http dışı şemalar engelli', () => {
  for (const u of ['http://localhost/a.m3u', 'http://127.0.0.1/a', 'http://10.1.2.3/', 'http://192.168.1.1/', 'http://172.20.0.1/', 'http://169.254.169.254/latest', 'http://[::1]/', 'http://[fd00::1]/', 'http://[::ffff:127.0.0.1]/', 'http://0.0.0.0/', 'http://100.64.0.1/', 'http://printer.local/', 'ftp://example.com/a.m3u', 'file:///etc/passwd', 'javascript:alert(1)', '', 'x'.repeat(3000)]) {
    assert.notEqual(checkPublicUrl(u), '', `${u.slice(0, 40)} engellenmeli`);
  }
  for (const u of ['http://example.com/list.m3u', 'https://8.8.8.8/a.m3u8']) assert.equal(checkPublicUrl(u), '', u);
  assert.equal(isBlockedIp('8.8.8.8'), false); assert.equal(isBlockedIp('2606:4700::1111'), false);
  assert.equal(isBlockedIp('fe80::1'), true); assert.equal(isBlockedIp('224.0.0.1'), true);
});

test('özel ağ koruması: yerel IP\'ye çözülen alan adı bağlantı anında engellenir', async (t) => {
  const host = os.hostname();
  let addrs = [];
  try { addrs = await dns.lookup(host, { all: true }); } catch {}
  if (!addrs.length || !addrs.every((a) => isBlockedIp(a.address))) return t.skip('bu makinenin adı yerel IP\'ye çözülmüyor');
  const gw = createGateway({ env: {} });
  const [st, d] = await gw.m3uFetch({ url: `http://${host}:9/liste.m3u` });
  assert.equal(st, 400); assert.equal(d.code, 'INVALID_URL'); assert.match(d.message, /özel\/yerel bir IP/);
  const [, c] = await gw.m3uCheck({ urls: [`http://${host}:9/kanal.m3u8`] });
  assert.equal(c.results[0].ok, false); assert.match(c.results[0].error, /özel\/yerel bir IP/);
});

test('M3U denetimi: HEAD, GET yedeği, HTTP hatası, yönlendirme, HLS tanıma, zaman aşımı, kapalı port', { timeout: 20000 }, async () => {
  const log = [];
  const s = await serve((req, res) => {
    log.push(`${req.method} ${req.url} ${req.headers.range || ''}`.trim());
    if (req.url === '/ok.ts') { res.writeHead(200, { 'Content-Type': 'video/mp2t' }); return res.end(); }
    if (req.url === '/nohead') {
      if (req.method === 'HEAD') { res.writeHead(405); return res.end(); }
      res.writeHead(206, { 'Content-Type': 'text/plain' }); return res.end('#EXTM3U\n#EXT-X-VERSION:3\n');
    }
    if (req.url === '/gone') { res.writeHead(404); return res.end(); }
    if (req.url === '/move') { res.writeHead(302, { Location: '/canli.m3u8' }); return res.end(); }
    if (req.url === '/canli.m3u8') { res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(); }
    if (req.url === '/hang') return; /* hiç yanıt vermez */
    res.writeHead(500); res.end();
  });
  const closed = await serve(() => {}); const deadBase = closed.base; await closed.close();
  try {
    const gw = createGateway({ env: {}, guard: false });
    const urls = ['/ok.ts', '/nohead', '/gone', '/move', '/hang'].map((p) => s.base + p).concat(deadBase + '/x', 'ftp://example.com/kanal');
    const [st, d] = await gw.m3uCheck({ urls, timeout: 1, workers: 4 });
    assert.equal(st, 200); assert.equal(d.total, 7); assert.equal(d.working, 3); assert.equal(d.broken, 4);
    const by = Object.fromEntries(d.results.map((r) => [r.url.replace(s.base, '').replace(deadBase, 'DEAD'), r]));
    assert.equal(by['/ok.ts'].ok, true); assert.equal(by['/ok.ts'].contentType, 'video/mp2t'); assert.equal(by['/ok.ts'].isHls, false);
    assert.equal(by['/nohead'].ok, true); assert.equal(by['/nohead'].status, 206); assert.equal(by['/nohead'].isHls, true, '#EXTM3U içeriği');
    assert.ok(log.includes('GET /nohead bytes=0-1023'), 'HEAD 405 → ilk 1 KB GET');
    assert.equal(by['/gone'].ok, false); assert.equal(by['/gone'].error, 'HTTP 404');
    assert.ok(!log.includes('GET /gone bytes=0-1023'), '404 için ikinci deneme yok');
    assert.equal(by['/move'].ok, true); assert.equal(by['/move'].isHls, true, 'yönlendirme izlendi, .m3u8');
    assert.equal(by['/hang'].error, 'Zaman aşımı');
    assert.equal(by['DEAD/x'].error, 'Bağlantı reddedildi');
    assert.match(by['ftp://example.com/kanal'].error, /yalnızca http/i, 'koruma kapalı testte bile şema denetlenir');
    let [st2, e] = await gw.m3uCheck({ urls: [] }); assert.equal(st2, 400); assert.equal(e.code, 'EMPTY_URLS');
    [st2, e] = await gw.m3uCheck({ urls: ['  ', null] }); assert.equal(st2, 400);
  } finally { await s.close(); }
});

test('M3U indirme: liste metni, 2 MB sınırı, HTTP hatası', async () => {
  const s = await serve((req, res) => {
    if (req.url === '/list.m3u') { res.writeHead(200); return res.end('#EXTM3U\n#EXTINF:-1,Kanal\nhttp://example.com/a.ts\n'); }
    if (req.url === '/big.m3u') { res.writeHead(200); return res.end(Buffer.alloc(2 * 1024 * 1024 + 10, 65)); }
    res.writeHead(503); res.end();
  });
  try {
    const gw = createGateway({ env: {}, guard: false });
    let [st, d] = await gw.m3uFetch({ url: s.base + '/list.m3u' });
    assert.equal(st, 200); assert.match(d.text, /^#EXTM3U/); assert.equal(d.bytes, d.text.length);
    [st, d] = await gw.m3uFetch({ url: s.base + '/big.m3u' });
    assert.equal(st, 413); assert.equal(d.code, 'PLAYLIST_TOO_LARGE');
    [st, d] = await gw.m3uFetch({ url: s.base + '/yok' });
    assert.equal(st, 502); assert.equal(d.code, 'FETCH_HTTP_ERROR'); assert.match(d.message, /HTTP 503/);
    [st, d] = await createGateway({ env: {} }).m3uFetch({ url: s.base + '/list.m3u' });
    assert.equal(st, 400); assert.equal(d.code, 'INVALID_URL', 'gerçek kullanımda 127.0.0.1 engelli');
  } finally { await s.close(); }
});

test('HTTP katmanı: bilinmeyen uç 404, yanlış yöntem 405, bozuk/büyük JSON, önbellek kapalı', async () => {
  const gw = createGateway({ env: {} });
  const s = await serve(async (req, res) => { if (!(await gw.handle(req, res))) { res.writeHead(418); res.end(); } });
  const call = async (path, init) => { const r = await fetch(s.base + path, init); return { status: r.status, cc: r.headers.get('cache-control'), j: await r.json().catch(() => null) }; };
  try {
    let r = await call('/api/godmode/providers');
    assert.equal(r.status, 200); assert.equal(r.cc, 'no-store'); assert.equal(r.j.ok, true);
    r = await call('/api/godmode/critic', { method: 'POST', body: '{}' });
    assert.equal(r.status, 404); assert.equal(r.j.code, 'NOT_FOUND');
    r = await call('/api/godmode/chat');
    assert.equal(r.status, 405);
    r = await call('/api/godmode/chat', { method: 'POST', body: '{"a":' });
    assert.equal(r.status, 400); assert.equal(r.j.code, 'INVALID_JSON');
    r = await call('/api/godmode/chat', { method: 'POST', body: '[1]' });
    assert.equal(r.status, 400);
    r = await call('/api/m3u/check', { method: 'POST', body: JSON.stringify({ urls: ['x'.repeat(200 * 1024)] }) });
    assert.equal(r.status, 413); assert.equal(r.j.code, 'PAYLOAD_TOO_LARGE');
    const other = await fetch(s.base + '/api/health');
    assert.equal(other.status, 418, 'başka yollar ağ geçidine ait değil');
  } finally { await s.close(); }
});

test('yardımcılar: anahtar maskeleme ve bağlam dosyası kısaltma', () => {
  assert.equal(scrubSecrets('AIzaSyA1234567890abcdef ve sk-abcdefghijklmnop'), '[GİZLİ_ANAHTAR] ve [GİZLİ_ANAHTAR]');
  assert.equal(scrubSecrets('kısa xyz123 gizli', ['xyz123']), 'kısa [GİZLİ_ANAHTAR] gizli');
  const files = sanitizeContextFiles([{ name: 'a', content: 'ş'.repeat(20000) }, { name: 'b', content: 'x' }, 'bozuk']);
  assert.equal(files.length, 1, '32 KB dolunca sonraki dosya alınmaz');
  assert.match(files[0].content, /\[kısaltıldı\]$/);
  assert.doesNotMatch(files[0].content, /�/, 'çok baytlı harf ortadan bölünmez');
});
