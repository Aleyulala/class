/* Class yalnız yerel modelle çalışır: arayüzün kodunda (docs/) çevrimiçi yapay zekâ servisi kalmaz.
   - bilinen API adresleri (bulut.mjs) hiçbir dosyada geçmez; geçmesi gereken yer, nedeni yazılarak İZİN listesine eklenir
   - yapay zekâ isteği yalnız kapıdan (localonly.js modelFetch) çıkar; "yerel adres nedir" tek yerde yazar
   - kalkan modülleri çağıran bir satır kalmaz
   - uçtan uca testlerin her tarayıcı bağlamı korumadan (e2e/helpers.mjs guard) geçer
   Aynı kuralın çalışırken sınanması: localonly.test.mjs (kapı) ve e2e/yerel.e2e.mjs (uygulama). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { CLOUD_AI, cloudHit, cloudIn } from './bulut.mjs';

const DOCS = new URL('../docs/', import.meta.url);
/* vendor/: hazır kitaplıklar · coi-sw.js: service worker, model isteği göndermez */
const files = readdirSync(DOCS, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => (f.endsWith('.js') || f === 'index.html') && !f.startsWith('vendor/') && f !== 'coi-sw.js').sort();
const read = (f) => readFileSync(new URL(f, DOCS), 'utf8'), lines = (f) => read(f).split('\n').map((t, i) => ({ at: `docs/${f}:${i + 1}`, t }));

/* [dosya, adres (bulut.mjs'deki yazımıyla), neden]. Yalnız gizli anahtar kalıpları ve eski kayıtların temizliği için; şu an ikisi de adres yazmadan çalışıyor. */
const IZIN = [];

test('docs/ içinde çevrimiçi yapay zekâ servisinin adresi yok', () => {
  assert.ok(files.length > 100, `dosyalar tarandı (${files.length})`);
  for (const f of ['app.js', 'localonly.js', 'chatcmd.js', 'agents/tools.js', 'index.html']) assert.ok(files.includes(f), f);
  const hits = files.flatMap((f) => cloudIn(read(f)).map((h) => ({ ...h, f })));
  assert.deepEqual(hits.filter((h) => !IZIN.some(([f, host]) => f === h.f && host === h.host)).map((h) => `docs/${h.f}:${h.line} ${h.host}`), [], 'model istekleri yalnız yerel sunucuya gider; gerçekten gerekiyorsa nedenini IZIN listesine yaz');
  for (const [f, host, why] of IZIN) { assert.ok(String(why || '').length > 10, `${f} ${host}: neden yazılmalı`); assert.ok(hits.some((h) => h.f === f && h.host === host), `artık gerekmeyen izin: ${f} ${host}`); }
});

test('tarama gerçekten yakalar: her servis, alt alan adı ve kod içindeki yazım; benzeyen yerel ya da serbest adres yakalanmaz', () => {
  assert.equal(new Set(CLOUD_AI).size, CLOUD_AI.length);
  for (const h of ['api.openai.com', 'generativelanguage.googleapis.com', 'openrouter.ai/api', 'api.groq.com', 'api.cerebras.ai', 'api.mistral.ai', 'api.anthropic.com', 'api.deepseek.com', 'api.x.ai', 'api.together.xyz', 'api.deepgram.com', 'api.elevenlabs.io', 'api.replicate.com', 'fal.run', 'api.stability.ai', 'router.huggingface.co', 'api-inference.huggingface.co']) assert.ok(CLOUD_AI.includes(h), h);
  for (const h of CLOUD_AI) {
    const x = h.replaceAll('*', 'us-east-1');
    for (const t of [`fetch('https://${x}/v1/models')`, `const B = "${x}";`, `<a href="https://${x.toUpperCase()}">`, `/* ${x} */`]) assert.ok(cloudIn(t).some((r) => r.host === h && r.line === 1), t);
    assert.ok([h, ...CLOUD_AI].includes(cloudHit(`https://${x}/v1/chat/completions`)) && cloudHit(`https://${x}/v1/chat/completions`), x);
  }
  assert.equal(cloudHit('https://eu.api.openai.com/v1/responses'), 'api.openai.com'); assert.equal(cloudHit('https://us-central1-aiplatform.googleapis.com/v1'), '*-aiplatform.googleapis.com');
  for (const u of ['http://localhost:11434/v1/chat/completions', 'http://192.168.1.5:1234/v1/models', 'https://huggingface.co/unsloth/gemma-3-1b-it-GGUF/resolve/main/x.gguf', 'https://huggingface.co/api/models/a/b', 'https://fonts.googleapis.com/css2', 'https://api.crossref.org/works', 'https://ollama.com/download', 'https://notfal.run/x', 'https://evil.com/api.openai.com', 'data:text/plain,api.openai.com', '', 'api.openai.com']) assert.equal(cloudHit(u), '', u);
  assert.deepEqual(cloudIn('https://huggingface.co/a\nhttps://openrouter.ai/apiler\nmyapi.x.airport'), []);
});

test('anahtar alma sayfasına yönlendirme kalmadı', () => {
  const rx = /aistudio\.google\.com|platform\.openai\.com|openrouter\.ai|console\.(?:groq|mistral|anthropic|x)\.(?:com|ai)|cloud\.cerebras\.ai|platform\.deepseek\.com/i;
  assert.deepEqual(files.flatMap(lines).filter((l) => rx.test(l.t)).map((l) => l.at), []);
});

test('arama panelinde çevrimiçi yapay zekâ yok; her kısayol kendi motorunu açar', () => {
  const s = read('search.js'); assert.doesNotMatch(s, /perplexity|udm=50|Google AI/i);
  const E = [...s.slice(s.indexOf('const ENGINES'), s.indexOf('const SCOPES')).matchAll(/\['(https:[^']+)', '([^']+)'\]/g)].map((m) => m[2]), line = s.split('\n').find((l) => l.startsWith('const SHORT')), short = Object.fromEntries([...line.matchAll(/(\w+): ENGINES\[(\d+)\]/g)].map((m) => [m[1], E[+m[2]]]));
  assert.deepEqual(short, { g: 'Google', tr: 'Google Çeviri', ceviri: 'Google Çeviri', deepl: 'DeepL', dl: 'DeepL', ytr: 'Yandex Çeviri', ytm: 'YT Music', music: 'YT Music', yt: 'YouTube', youtube: 'YouTube', gh: 'GitHub', github: 'GitHub', wiki: 'Wikipedia', ddg: 'DuckDuckGo' });
});

test('Class’ın kendi sunucusunun ekrandaki adı “Class sunucusu”dur, “yerel sunucu” değil', () => {
  assert.deepEqual(files.flatMap(lines).filter((l) => /Class[’']ın \*{0,2}yerel sunucu|Class[’']ı (?:bilgisayarında )?yerel sunucuyla/.test(l.t)).map((l) => l.at), []);
});

test('yapay zekâ isteği yalnız kapıdan çıkar: modelFetch', () => {
  const all = files.filter((f) => f.endsWith('.js')).flatMap(lines), AI = /\/(?:chat\/)?completions|\/audio\/(?:speech|transcriptions)|\/images\/(?:generations|edits)|\/embeddings|\/api\/(?:llm|godmode)\/chat|\bapi\.base\b|\ba\.base\b/;
  const plain = /(?<![\w.$])(?:window\.|globalThis\.)?fetch\(/; /* modelFetch, apiFetch değil */
  assert.deepEqual(all.filter((l) => plain.test(l.t) && AI.test(l.t.slice(l.t.search(plain), l.t.search(plain) + 200))).map((l) => l.at), [], 'bu istek modelFetch ile gönderilmeli');
  const via = all.filter((l) => /\bmodelFetch\(/.test(l.t)).map((l) => l.at.replace(/:\d+$/, '').slice(5));
  for (const f of ['app.js', 'agent.js', 'hub.js', 'godmode.js', 'agents/harness.js']) assert.ok(via.includes(f), `${f} kapıyı kullanıyor`);
  /* kapının kendisi: internetteki adres ve internette çalışan model için istek gitmez (ayrıntısı localonly.test.mjs) */
  assert.match(read('localonly.js'), /if \(!localAddress\(url, pageUrl\(\)\)\) throw notLocal/); assert.match(read('localonly.js'), /if \(cloudModel\(model\)\) throw notLocal/);
});

test('internette çalışan model denetimi her yolda: stüdyo istekleri, video, GodMode ve sohbet', () => {
  const hub = read('hub.js'), fn = (s, name) => { const a = s.indexOf(`function ${name}(`); assert.ok(a >= 0, name); return s.slice(a, s.indexOf('\n}', a)); };
  assert.match(fn(hub, 'apiFetch'), /await learnRemote\([\s\S]*modelFetch\([\s\S]*form \? form\.get\('model'\) : body\.model\)/, 'görsel, ses ve yazıya dökme isteği modelin adıyla denetlenir');
  assert.match(fn(hub, 'genVideo'), /mustLocal\(engine\)[\s\S]*\/api\/video\/generate/); assert.match(fn(read('godmode.js'), 'queryOne'), /mustLocal\('cloud:' \+ tg\.provider\)[\s\S]*\/api\/godmode\/chat/);
  assert.match(read('agent.js'), /await learnRemote\(C\.api/); assert.match(read('app.js'), /await learnRemote\(CFG\.api/);
});

test('kalkan modülleri çağıran satır yok: her göreli içe aktarma var olan bir dosyaya gider', () => {
  const RX = /(?:\bfrom|\bimport)\s*\(?\s*['"`](\.{1,2}\/[^'"`?$]+\.js)['"`]/g, bad = []; let n = 0;
  for (const f of files.filter((x) => x.endsWith('.js'))) for (const [, spec] of read(f).matchAll(RX)) { n++; if (!existsSync(new URL(spec, new URL(f, DOCS)))) bad.push(`docs/${f} → ${spec}`); }
  assert.ok(n > 150, `içe aktarmalar bulundu (${n})`); assert.deepEqual(bad, []);
  for (const f of ['router.js', 'omniroute.js']) assert.ok(!existsSync(new URL(f, DOCS)), `${f} kalktı`);
});

test('uçtan uca testlerin koruması: çevrimiçi servise istek ya da WebSocket giderse tarayıcı kapanırken test kalır', async () => {
  const { guard } = await import('./e2e/helpers.mjs'), req = (url) => ({ method: () => 'POST', url: () => url });
  const open = () => { const b = { shut: 0, close: async () => { b.shut++; } }, ctx = guard(Object.assign(new EventEmitter(), { browser: () => b })); return { b, ctx }; };
  const ok = open(); for (const u of ['http://localhost:11434/v1/chat/completions', 'https://huggingface.co/a/b/resolve/main/x.gguf']) ok.ctx.emit('request', req(u)); await ok.b.close(); assert.equal(ok.b.shut, 1);
  const far = open(); far.ctx.emit('request', req('https://api.groq.com/openai/v1/models?key=GIZLI'));
  await assert.rejects(far.b.close(), (e) => { assert.match(e.message, /1 istek gitti.*POST https:\/\/api\.groq\.com\/openai\/v1\/models/); assert.doesNotMatch(e.message, /GIZLI/); return true; }); assert.equal(far.b.shut, 1, 'tarayıcı yine de kapanır');
  const ws = open(), page = new EventEmitter(); ws.ctx.emit('page', page); page.emit('websocket', { url: () => 'wss://api.openai.com/v1/realtime' }); await assert.rejects(ws.b.close(), /WebSocket wss:\/\/api\.openai\.com/);
  /* koruma dışında açılan bağlam olmasın: her newContext guard(…) içinde */
  const E2E = new URL('./e2e/', import.meta.url), found = readdirSync(E2E).filter((f) => f.endsWith('.mjs')).flatMap((f) => readFileSync(new URL(f, E2E), 'utf8').split('\n').map((t, i) => ({ at: `tests/e2e/${f}:${i + 1}`, t }))).filter((l) => /\.(?:newContext|launchPersistentContext)\(|\b(?:browser|b)\.newPage\(/.test(l.t));
  assert.ok(found.length >= 4, `bağlam açan satırlar bulundu (${found.length})`); assert.deepEqual(found.filter((l) => !/guard\(await (?:\w+(?:\(\))?\.)+newContext\(/.test(l.t)).map((l) => l.at), []);
});
