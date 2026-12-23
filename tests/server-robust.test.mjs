import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/* Yerel sunucu (serve.cjs) bozuk ya da yanlış türde isteklerde asılı kalmamalı, çökmemeli, anlamlı kod dönmeli.
   Eskiden: gövdesi `null` olan POST'lar yanıtsız kalıyordu (34 uç), dizi dosya adı yakalanmayan hata atıp isteği asılı
   bırakıyordu, olmayan .js dosyasına 200 + index.html dönüyordu. */
const SERVE = fileURLToPath(new URL('../scripts/server/serve.cjs', import.meta.url));
const port = 20000 + Math.floor(Math.random() * 20000);
const base = `http://127.0.0.1:${port}`;
async function up(proc) {
  for (let i = 0; i < 60; i++) {
    if (proc.exitCode != null) throw new Error(`sunucu kapandı (${proc.exitCode})`);
    try { await fetch(base + '/'); return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('sunucu açılmadı');
}
async function call(path, body, method = 'POST') {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch(base + path, { method, body, headers: body != null ? { 'Content-Type': 'application/json' } : {}, signal: ctl.signal });
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
    return { status: r.status, type: r.headers.get('content-type') || '', j, text };
  } catch (e) { return { status: e.name === 'AbortError' ? 'ASILI' : 'HATA', error: String(e) }; }
  finally { clearTimeout(to); }
}

test('sunucu sağlamlığı: bozuk gövde, yanlış tür, eksik dosya', { timeout: 60000 }, async (t) => {
  const proc = spawn(process.execPath, [SERVE], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  t.after(() => proc.kill());
  await up(proc);

  for (const path of ['/api/fetch-url', '/api/web-search', '/api/reach/search', '/api/reach/read', '/api/llm/chat', '/api/tts/speak', '/api/llm/delete-model', '/api/godmode/chat', '/api/m3u/check']) {
    for (const body of ['null', '[1,2]', '42', '"metin"']) {
      const r = await call(path, body);
      assert.equal(r.status, 400, `${path} ${body} → ${r.status} ${r.error || ''}`);
      assert.equal(r.j?.ok, false);
    }
    const broken = await call(path, '{"a":');
    assert.equal(broken.status, 400, `${path} bozuk JSON`);
  }

  /* kaynak kanalları: yanlış türde konu / adres 400; yerel ağ adresi okunmaz; kanal listesi gelir */
  assert.equal((await call('/api/reach/search', JSON.stringify({ query: { x: 1 } }))).status, 400);
  assert.equal((await call('/api/reach/read', JSON.stringify({ url: ['http://x'] }))).status, 400);
  const lan = await call('/api/reach/read', JSON.stringify({ url: 'http://127.0.0.1:' + port + '/' }));
  assert.equal(lan.status, 400); assert.match(lan.j.error, /yerel|özel/i);
  const ch = await call('/api/reach/channels', null, 'GET');
  assert.equal(ch.status, 200); assert.deepEqual(ch.j.channels.map((c) => c.name), ['web', 'wikipedia', 'github', 'arxiv', 'hackernews', 'reddit', 'youtube']);
  assert.equal((await call('/api/reach/yok', '{}')).status, 404);

  const del = await call('/api/llm/delete-model', JSON.stringify({ filename: ['x'] }));
  assert.equal(del.status, 400, 'dizi dosya adı 400 (eskiden asılı kalıyordu)');
  const dot = await call('/api/llm/delete-model', JSON.stringify({ filename: '..' }));
  assert.equal(dot.status, 400, 'klasörün kendisi silinmeye çalışılmaz');
  const none = await call('/api/llm/delete-model', JSON.stringify({ filename: 'yok-boyle-model.gguf' }));
  assert.equal(none.status, 404); assert.match(none.j.error, /bulunamadı/);
  const ws = await call('/api/web-search', JSON.stringify({ query: { x: 1 } }));
  assert.equal(ws.status, 400); assert.match(ws.j.error, /Aranacak/);
  const tts = await call('/api/tts/download-model', JSON.stringify({ model: { x: 1 } }));
  assert.equal(tts.status, 400); assert.doesNotMatch(tts.j.error, /object Object/);
  const speak = await call('/api/tts/speak', '{}');
  assert.equal(speak.status, 400, 'boş metin kullanıcı hatası (500 değil)');
  /* kullanılmayan eski uçlar kaldırıldı: Türkçe 404 döner, asılı kalmaz */
  for (const gone of ['/api/llm/delete-conversation', '/api/delete-model', '/api/save-output', '/api/audio/delete', '/api/cloud-image', '/api/telemetry']) {
    const r = await call(gone, '{}');
    assert.equal(r.status, 404, `${gone} → ${r.status}`); assert.equal(r.j?.code, 'NOT_FOUND'); assert.match(r.j.error, /Bilinmeyen API ucu/);
  }

  const huge = await call('/api/fetch-url', '"' + 'a'.repeat(65 * 1024 * 1024) + '"');
  assert.equal(huge.status, 413, `64 MB üstü gövde 413 (bağlantı kopmadan) → ${huge.status}`);

  const js = await call('/yok-boyle-bir-dosya.js', null, 'GET');
  assert.equal(js.status, 404, 'olmayan .js 404 (index.html değil)');
  const spa = await call('/bir/sayfa', null, 'GET');
  assert.equal(spa.status, 200); assert.match(spa.type, /text\/html/);
  const trav = await call('/..%2f..%2fpackage.json', null, 'GET');
  assert.ok(trav.status === 404 || /text\/html/.test(trav.type), 'yol aşma: depo dışı dosya verilmez');
  const app = await call('/app.js', null, 'GET');
  assert.equal(app.status, 200); assert.match(app.type, /javascript/);

  /* ağ kapalıysa (bu test makinesinde öyle) teknik kod yerine okunur mesaj; ağ açıksa 200 de olabilir */
  const net = await call('/api/web-search', JSON.stringify({ query: 'fotosentez', resultLimit: 9999 }));
  if (net.status !== 200) { assert.equal(net.status, 502); assert.doesNotMatch(net.j.error, /getaddrinfo/); }

  const health = await call('/api/health', null, 'GET');
  assert.equal(health.status, 200, 'bütün bunlardan sonra sunucu hâlâ ayakta');
  assert.equal(health.j.ok, true, 'ok = sunucu çalışıyor (kurulum eksikleri setupOk/issues içinde)');
  assert.equal(typeof health.j.setupOk, 'boolean');
  assert.equal(health.j.app, 'Class');
  assert.ok(health.j.services?.text && health.j.services?.godmode?.ok, 'servis durumları');
  assert.ok(!('gateway' in health.j), 'Python ağ geçidi alanı kalktı');
  for (const issue of health.j.issues) assert.doesNotMatch(issue, /is missing|not writable|binary is installed/, `İngilizce sorun metni: ${issue}`);

  /* GodMode / M3U uçları ayrı Python süreci olmadan, sunucu açıldığı an hazır */
  const gm = await call('/api/godmode/providers', null, 'GET');
  assert.equal(gm.status, 200); assert.equal(gm.j.ok, true); assert.ok(!gm.j.providers.some((p) => p.id === 'mock'));
  const m3u = await call('/api/m3u/fetch', JSON.stringify({ url: 'http://127.0.0.1:9/liste.m3u' }));
  assert.equal(m3u.status, 400); assert.equal(m3u.j.code, 'INVALID_URL', 'yerel adres engelli');
  const priv = await call('/api/fetch-url', JSON.stringify({ url: 'http://192.168.1.1/' }));
  assert.equal(priv.status >= 400, true); assert.doesNotMatch(priv.text, /Private network|are blocked/, 'hata Türkçe');
});
