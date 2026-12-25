/* Class yalnız yerel modelle çalışır: adres kuralı, istek kapısı ve kayıtlı ayarların yerele çevrilmesi (docs/localonly.js) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { localAddress, cloudModel, modelFetch, mustLocal, learnRemote, ownServerLocal, localModels, localizeCfg } from '../docs/localonly.js';

test('yerel adres: bu cihaz ve kendi ağın', () => {
  for (const u of ['http://localhost:11434/v1', 'http://localhost', 'https://localhost:8443/v1', 'http://LOCALHOST:1234/v1', 'http://localhost.:1234', 'http://kod.localhost:3000',
    'http://127.0.0.1:1234/v1', 'http://127.8.9.1', 'http://0.0.0.0:11434', 'http://10.0.0.5:8080', 'http://192.168.1.20:11434/v1', 'http://172.16.0.4', 'http://172.31.255.1:1', 'http://169.254.10.2', 'http://100.101.102.103:11434',
    'http://[::1]:11434/v1', 'http://[fd12:3456::1]:11434', 'http://[fe80::1]:1234', 'http://ev-bilgisayari.local:11434/v1', 'https://pc.kuyruk.ts.net/v1', 'http://nas.lan', 'http://sunucu.home.arpa:9000', 'http://0x7f.1:1234', 'http://masaustu-pc:11434/v1', 'http://host.docker.internal:11434'])
    assert.equal(localAddress(u), true, u);
});

test('internetteki adres, kılık değiştirmiş adres ve buluta dağıtan vekil yerel sayılmaz', () => {
  for (const u of ['', null, undefined, 'abc', 'http://', '/v1', 'https://api.openai.com/v1', 'https://generativelanguage.googleapis.com/v1beta/openai', 'http://localhost.evil.com/v1', 'http://10.evil.com', 'http://10.0.0.5.evil.com',
    'http://192.168.1.5@evil.com/v1', 'http://localhost:11434@evil.com', 'http://kullanici:parola@192.168.1.5/v1', 'http://evil.com/#localhost', 'http://evil.com/?a=http://127.0.0.1', 'http://127.0.0.1.nip.io', 'http://172.15.0.1', 'http://172.32.0.1', 'http://192.169.1.1', 'http://100.63.0.1', 'http://100.128.0.1', 'http://11.0.0.1', 'http://8.8.8.8',
    'http://[2001:4860:4860::8888]/', 'http://[::ffff:8.8.8.8]/', 'http://ai/v1', 'http://evil.localx', 'http://xts.net', 'ftp://localhost', 'file:///etc/hosts', 'javascript:alert(1)', 'http://localhost:20128/v1', 'http://192.168.1.4:20128/v1'])
    assert.equal(localAddress(u), false, String(u));
  /* göreli adres sayfanın adresine göre çözülür: yayındaki sitede yerel sunucu yoktur */
  assert.equal(localAddress('/api/llm/chat', 'http://localhost:8080/docs/'), true);
  assert.equal(localAddress('/api/llm/chat', 'https://aleyulala.github.io/class/'), false);
  assert.equal(localAddress('//evil.com/v1', 'http://localhost:8080/'), false);
});

test('internette çalışan model adları tanınır, yerel adlar tanınmaz', () => {
  for (const m of ['gpt-oss:120b-cloud', 'glm-4.6:cloud', 'minimax-m2:cloud', 'cloud:gemini:gemini-3.5-flash-lite', 'QWEN3-CODER:480B-CLOUD']) assert.equal(cloudModel(m), true, m);
  for (const m of ['', null, 'gemma3:1b', 'cloudy:7b', 'my-cloud', 'hf.co/ali/word-cloud-GGUF:Q4_K_M', 'nimbus-cloud.gguf', 'C:\\modeller\\bulut.gguf']) assert.equal(cloudModel(m), false, String(m));
  assert.deepEqual(localModels(['gemma3:1b', 'gpt-oss:20b-cloud', { id: 'qwen3:4b' }, { id: 'glm-4.6:cloud' }, { filename: 'cloud:openai:gpt-4o' }, { filename: 'a.gguf', isCloud: true }, { filename: 'b.gguf' }, null]),
    ['gemma3:1b', { id: 'qwen3:4b' }, { filename: 'b.gguf' }]);
  assert.deepEqual(localModels(null), []);
});

/* istek gerçekten gidiyor mu? fetch sayılır */
async function withFetch(reply, page, run) {
  const was = globalThis.fetch, loc = Object.getOwnPropertyDescriptor(globalThis, 'location'); const calls = [];
  globalThis.fetch = async (u, o) => { calls.push([String(u), o]); return reply(String(u)); };
  Object.defineProperty(globalThis, 'location', { value: { href: page }, configurable: true });
  try { return { calls, out: await run().then((v) => ({ v }), (e) => ({ e })) }; } finally { globalThis.fetch = was; if (loc) Object.defineProperty(globalThis, 'location', loc); else delete globalThis.location; }
}
const PAGE = 'https://aleyulala.github.io/class/', HOME = 'http://localhost:8080/';

test('modelFetch: internetteki adrese ve internette çalışan modele hiç istek gitmez', async () => {
  for (const [u, m] of [['https://api.openai.com/v1/chat/completions', 'gpt-4o'], ['http://localhost.evil.com/v1/models', ''], ['http://192.168.1.5@evil.com/v1/models', ''], ['http://localhost:20128/v1/chat/completions', 'auto'], ['http://localhost:11434/v1/chat/completions', 'gpt-oss:120b-cloud'], ['', '']]) {
    const { calls, out } = await withFetch(() => new Response('{}'), PAGE, () => modelFetch(u, { method: 'POST' }, m));
    assert.equal(calls.length, 0, u + m); assert.equal(out.e?.code, 'NOT_LOCAL'); assert.match(out.e.message, /yalnız yerel modelle/);
  }
  for (const m of ['cloud:minimax-hailuo-02', 'cloud:groq']) assert.throws(() => mustLocal(m), { code: 'NOT_LOCAL' }, m + ': stüdyo ve GodMode da aynı kapıdan geçer'); assert.doesNotThrow(() => mustLocal('wan2.1'));
  const ok = await withFetch(() => new Response('{"a":1}'), PAGE, () => modelFetch('http://localhost:11434/v1/models', { headers: { a: 'b' } }));
  assert.equal(ok.calls.length, 1); assert.equal(ok.calls[0][1].redirect, 'error', 'yerel sunucu isteği dışarı yönlendiremez'); assert.equal(ok.calls[0][1].headers.a, 'b');
});

test('Ollama’nın adı değiştirilmiş internet modeli: /api/tags bir kez sorulur; o modele istek gitmez, listede yoktur', async () => {
  const api = { base: 'http://192.168.1.9:11434/v1/', key: '', model: 'asistanim', provider: 'ollama' };
  const tags = () => new Response(JSON.stringify({ models: [{ name: 'asistanim:latest', model: 'asistanim:latest', remote_model: 'glm-4.6', remote_host: 'https://ollama.com:443' }, { name: 'gemma3:1b', model: 'gemma3:1b' }] }));
  const off = await withFetch(() => { throw new TypeError('Failed to fetch'); }, PAGE, () => learnRemote(api)); assert.equal(off.calls.length, 1); assert.equal(off.out.e, undefined); assert.equal(cloudModel('asistanim'), false, 'ulaşılamadı: bir şey öğrenilmedi');
  const a = await withFetch(tags, PAGE, async () => { await learnRemote(api); await learnRemote(api); }); assert.deepEqual(a.calls.map((c) => c[0]), ['http://192.168.1.9:11434/api/tags'], 'sonraki mesajlarda yeniden sorulmaz');
  for (const m of ['asistanim', 'asistanim:latest', 'Asistanim']) { assert.equal(cloudModel(m), true, m); assert.throws(() => mustLocal(m), { code: 'NOT_LOCAL' }); }
  assert.equal(cloudModel('gemma3:1b'), false); assert.deepEqual(localModels([{ id: 'asistanim:latest' }, { id: 'gemma3:1b' }]), [{ id: 'gemma3:1b' }]);
  const s = await withFetch(() => new Response('{}'), PAGE, () => modelFetch('http://192.168.1.9:11434/v1/chat/completions', { method: 'POST' }, 'asistanim')); assert.equal(s.calls.length, 0); assert.equal(s.out.e.code, 'NOT_LOCAL');
  /* liste yenilenince sunucunun son hâli geçerlidir; LM Studio ve internetteki adres sorulmaz */
  const b = await withFetch(() => new Response(JSON.stringify({ models: [{ name: 'asistanim:latest' }] })), PAGE, () => learnRemote(api, { again: true })); assert.equal(b.calls.length, 1); assert.equal(cloudModel('asistanim'), false);
  for (const x of [{ base: 'http://localhost:1234/v1', provider: 'lmstudio' }, { base: 'https://ollama.com/v1', provider: 'ollama' }, { base: '' }]) assert.equal((await withFetch(tags, PAGE, () => learnRemote(x))).calls.length, 0);
});

test('Class sunucusu: bulut modeli seçiliyse ya da durum öğrenilemezse sohbet gönderilmez', async () => {
  const st = (settings) => () => new Response(JSON.stringify({ ready: true, settings }));
  assert.equal((await withFetch(st({ model: 'C:\\m\\gemma.gguf' }), HOME, ownServerLocal)).out.v.model, 'C:\\m\\gemma.gguf');
  assert.equal((await withFetch(st({ model: 'x', isCloud: true }), HOME, ownServerLocal)).out.e.code, 'NOT_LOCAL');
  assert.equal((await withFetch(st({ model: 'cloud:gemini:g' }), HOME, ownServerLocal)).out.e.code, 'NOT_LOCAL');
  assert.equal((await withFetch(() => new Response('', { status: 500 }), HOME, ownServerLocal)).out.e.status, 500);
  const far = await withFetch(st({ model: 'x' }), PAGE, ownServerLocal); assert.equal(far.calls.length, 0); assert.equal(far.out.e.code, 'NOT_LOCAL');
});

const DEF = { engine: 'wllama', ctx: 8192, api: { base: '', key: '', model: '', provider: '' }, media: { image: '', tts: '', voice: '', voice2: '', stt: '' } };
const full = (o) => ({ ...DEF, ...o, api: { ...DEF.api, ...(o.api || {}) }, media: { ...DEF.media, ...(o.media || {}) } });
const run = (o) => { const r = localizeCfg(full(o), DEF); const again = localizeCfg(r.cfg, DEF); assert.equal(again.changed, false, 'ikinci kez bir şey değişmez'); assert.deepEqual(again.cfg, r.cfg); assert.equal(again.keys, 0); assert.equal(again.online, false); return r; };

test('geçiş: çevrimiçi sağlayıcı, anahtarlar ve yönlendirici gider; öteki ayarlar durur', () => {
  const r = run({ engine: 'openai', sys: 'kısa yaz', temperature: 0.7, api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: 'AIzaBIR', model: 'gemini-3.5-flash-lite', provider: 'gemini' },
    apiKeys: { gemini: 'AIzaBIR', groq: 'gsk_IKI' }, keyPool: { groq: ['gsk_UC'] }, media: { stt: 'whisper-large-v3-turbo' }, router: { route: 'auto', combos: [{ id: 'a' }] }, omniBase: 'http://localhost:20128/v1', route: { text: 'ai', image: 'local' } });
  assert.equal(r.cfg.engine, 'wllama'); assert.deepEqual(r.cfg.api, DEF.api); assert.deepEqual(r.cfg.media, DEF.media); assert.equal(r.cfg.sys, 'kısa yaz'); assert.equal(r.cfg.temperature, 0.7);
  for (const k of ['apiKeys', 'keyPool', 'router', 'omniBase', 'route']) assert.ok(!(k in r.cfg), k);
  assert.equal(r.keys, 3); assert.equal(r.online, true); assert.equal(r.changed, true);
  assert.ok(!/AIza|gsk_|gemini|groq/i.test(JSON.stringify(r.cfg)), 'hiçbir iz kalmaz');
});

test('geçiş: kendi bilgisayarındaki sunucu adresi, modeli, ses/görsel modeli ve anahtarıyla kalır', () => {
  const r = run({ engine: 'openai', api: { base: 'http://192.168.1.20:1234/v1', key: '', model: 'qwen3', provider: 'lmstudio' }, media: { stt: 'whisper-1' }, apiKeys: { lmstudio: 'yerel-anahtar', openai: 'sk-SIL' } });
  assert.deepEqual(r.cfg.api, { base: 'http://192.168.1.20:1234/v1', key: 'yerel-anahtar', model: 'qwen3', provider: 'lmstudio' }); assert.equal(r.cfg.engine, 'openai'); assert.equal(r.cfg.media.stt, 'whisper-1');
  assert.equal(r.keys, 1); assert.equal(r.online, false); assert.ok(!JSON.stringify(r.cfg).includes('sk-SIL'));
  const same = localizeCfg(full({ engine: 'openai', api: { base: 'http://localhost:11434/v1', model: 'gemma3:1b', provider: 'ollama' } }), DEF); assert.equal(same.changed, false);
  const cloud = run({ engine: 'openai', api: { base: 'http://localhost:11434/v1', model: 'gpt-oss:120b-cloud', provider: 'ollama' } }); assert.equal(cloud.cfg.api.model, '', 'Ollama’nın internette çalışan modeli seçili kalmaz');
  const med = run({ engine: 'openai', api: { base: 'http://localhost:11434/v1', model: 'gemma3:1b', provider: 'ollama' }, media: { image: 'flux:cloud', tts: 'kokoro', voice: 'nova', stt: 'whisper:large-cloud' } }); assert.deepEqual(med.cfg.media, { image: '', tts: 'kokoro', voice: 'nova', voice2: '', stt: '' }, 'görsel, ses ve yazıya dökme modeli de internette çalışan bir model olamaz');
  assert.equal(cloud.cfg.api.base, 'http://localhost:11434/v1'); assert.equal(cloud.online, true, 'sohbet çevrimiçi bir modeldeydi: kullanıcıya bir kez söylenir; yedekten gelirse bu cihazdaki model ezilmez');
});

test('geçiş: ev ağındaki .home / .localdomain adları yereldir; çevrimiçi servisin anahtarı yerel adrese taşınmaz', () => {
  for (const h of ['pc.home', 'pc.localdomain', 'pc.home.arpa', 'pc.local']) assert.equal(localAddress(`http://${h}:11434/v1`), true, h);
  for (const h of ['pc.home.com', 'home', 'evhome.net']) assert.equal(localAddress(`http://${h}/v1`), h === 'home', h);
  const a = run({ engine: 'openai', api: { base: 'http://localhost:1234/v1', key: 'sk-GERCEK', model: 'qwen3', provider: 'openai' }, apiKeys: { openai: 'sk-GERCEK', other: 'baska-anahtar' } });
  assert.deepEqual(a.cfg.api, { base: 'http://localhost:1234/v1', key: '', model: 'qwen3', provider: 'other' }, 'adres ve model kalır, OpenAI anahtarı evdeki sunucuya gitmez'); assert.equal(a.keys, 1); assert.equal(a.online, false);
});

test('geçiş: yönlendirici ve OmniRoute kapanır; önceki model yerelse o geri gelir', () => {
  const RT = { provider: 'router', base: 'class://router', key: '', model: 'auto' };
  const a = run({ engine: 'openai', api: RT, router: { prev: { engine: 'openai', api: { base: 'http://localhost:11434/v1', model: 'gemma3:1b', provider: 'ollama' } } }, apiKeys: { gemini: 'AIzaX' } });
  assert.equal(a.cfg.api.model, 'gemma3:1b'); assert.equal(a.cfg.engine, 'openai'); assert.equal(a.online, true);
  const b = run({ engine: 'openai', api: RT, router: { prev: { engine: 'wllama', api: { base: '', model: '', provider: '' } } } }); assert.equal(b.cfg.engine, 'wllama'); assert.deepEqual(b.cfg.api, DEF.api);
  const c = run({ engine: 'openai', api: RT, router: { prev: { engine: 'openai', api: { base: 'https://api.groq.com/openai/v1', provider: 'groq' } } } }); assert.equal(c.cfg.engine, 'wllama');
  const d = run({ engine: 'openai', api: { provider: 'omniroute', base: 'http://localhost:20128/v1', model: 'auto', key: 'omni-anahtar' } }); assert.deepEqual(d.cfg.api, DEF.api); assert.equal(d.cfg.engine, 'wllama'); assert.equal(d.keys, 1); assert.equal(d.online, true);
  const e = run({ engine: 'openai', api: { provider: 'omniroute', base: 'http://localhost:4000/v1', model: 'auto' } }); assert.deepEqual(e.cfg.api, DEF.api, 'bağlantı noktası değişse de sağlayıcı adıyla ayıklanır');
});

test('geçiş: tarayıcı modeliyle çalışan ya da hiç ayarı olmayan kullanıcıda sohbet değişmez', () => {
  const r = run({ engine: 'wllama', apiKeys: { gemini: 'AIzaX' } }); assert.equal(r.cfg.engine, 'wllama'); assert.equal(r.online, false); assert.equal(r.keys, 1);
  const s = run({ engine: 'server' }); assert.equal(s.cfg.engine, 'server'); assert.equal(s.changed, false);
  assert.equal(run({}).changed, false); assert.equal(localizeCfg(undefined, DEF).cfg.engine, undefined);
  assert.equal(run({ engine: 'none' }).cfg.engine, 'none');
});
