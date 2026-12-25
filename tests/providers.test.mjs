/* Bilgisayardaki model sunucusu (docs/providers.js): adlar, varsayılan adresler, çalışan modelin etiketi, sunucunun hata gövdesi */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { cloudErrorMessage, serverId, serverName, serverLabel, ownLabel, plainModel, PROVIDER_PRESETS } from '../docs/providers.js';
import { localAddress } from '../docs/localonly.js';

const src = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('hata gövdesi: diziye sarılmış biçim, düz nesne, düz metin ve boş gövde okunur', () => {
  assert.equal(cloudErrorMessage('[{"error":{"code":404,"message":"model \\"gemma3:1b\\" not found"}}]', 404), 'model "gemma3:1b" not found');
  assert.equal(cloudErrorMessage('{"error":{"message":"API key not valid."}}', 400), 'API key not valid.');
  assert.equal(cloudErrorMessage('{"error":"kota doldu"}', 429), 'kota doldu');
  assert.equal(cloudErrorMessage('{"detail":"Not Found"}', 404), 'Not Found');
  assert.equal(cloudErrorMessage('', 502), 'HTTP 502');
  assert.match(cloudErrorMessage('<html>Bad Gateway</html>', 502), /^HTTP 502: <html>/);
});

test('sunucu listesi yalnız yerel: Ollama, LM Studio, kendi ağındaki başka adres; internetteki bir servis yok', () => {
  assert.deepEqual(PROVIDER_PRESETS.map((p) => p.id), ['ollama', 'lmstudio', 'other']);
  for (const p of PROVIDER_PRESETS) if (p.base) assert.ok(localAddress(p.base), p.id); else assert.equal(p.id, 'other');
  assert.ok(!/PROVIDER_PRESETS|stApi|Modelleri getir/.test(src('docs/settings.js')), 'sunucu Ayarlar’dan değil sohbetten seçilir');
  assert.match(src('docs/app.js'), /PROVIDER_PRESETS\.map\(\(p\) => \(\{ label: p\.name/, 'sohbetteki sunucu kartı aynı listeyi kullanır');
});

test('kayıtlı sunucu adından ya da kapı numarasından tanınır; etiket sunucunun adını ve modeli söyler', () => {
  assert.equal(serverId({ provider: 'ollama', base: 'http://192.168.1.5:9999/v1' }), 'ollama');
  assert.equal(serverId({ base: 'http://192.168.1.5:11434/v1' }), 'ollama', 'başka bilgisayardaki Ollama');
  assert.equal(serverId({ base: 'http://localhost:1234/v1' }), 'lmstudio');
  for (const a of [{ base: 'http://localhost:8080/v1' }, { provider: 'gemini', base: 'http://localhost:8080/v1' }, { base: 'bozuk' }, {}, null, undefined]) assert.equal(serverId(a), 'other', JSON.stringify(a));
  assert.equal(serverName({ provider: 'lmstudio' }), 'LM Studio'); assert.equal(serverName({ base: 'http://192.168.1.5:8080/v1' }), 'Yerel sunucu');
  assert.equal(serverLabel({ provider: 'ollama', base: 'http://localhost:11434/v1', model: 'gemma3:1b' }), 'Ollama · gemma3:1b');
  assert.equal(serverLabel({ base: 'http://192.168.1.5:8080/v1', model: '' }), 'Yerel sunucu · 192.168.1.5:8080', 'model seçilmediyse adres');
});

test('Class sunucusunun modeli: sunucunun ada eklediği "[…]" ve ".gguf" yazılmaz; etiketten yalnız model adı alınır', () => {
  assert.equal(ownLabel('gemma-3-1b-it-Q4_K_M.gguf [Yerel GGUF]'), 'Class sunucusu · gemma-3-1b-it-Q4_K_M'); assert.equal(ownLabel(''), 'Class sunucusu');
  for (const [l, m] of [['Ollama · gemma3:1b', 'gemma3:1b'], ['LM Studio · qwen3', 'qwen3'], ['Yerel sunucu · m', 'm'], ['Class sunucusu · g', 'g'], ['Gemma 3 1B IT', 'Gemma 3 1B IT'], ['', '']]) assert.equal(plainModel(l), m, l);
});

test('stüdyolar işin nerede yapılacağını sorar; son model yalnız önbellekteyse kendiliğinden açılır', () => {
  const hub = src('docs/hub.js');
  assert.match(hub, /export async function route\(kind\)/);
  for (const fn of ['genImage', 'genSpeech']) assert.match(hub, new RegExp(`function ${fn}[\\s\\S]{0,200}await route\\(`), fn);
  assert.match(src('docs/app.js'), /w\.modelManager\.getModels\(\)/, 'kendiliğinden indirmez');
});

/* Class sunucusu (serve.cjs) bu sürümde değişmedi; arayüz onun bulut modellerini listelemez (localonly.js localModels) */
test('Class sunucusu: Gemini yedek modelleri 2.5 değildir (yeni anahtarlara kapalı)', () => {
  const serve = src('scripts/server/serve.cjs');
  assert.match(serve, /GEMINI_FALLBACK_CHAT_MODEL = "gemini-3\.8-flash"/);
  assert.match(serve, /GEMINI_FALLBACK_IMAGE_MODEL = "gemini-3\.1-flash-image"/);
  assert.ok(!/addCloudModel\("gemini", "gemini-2\.5/.test(serve), 'Gemini API listesinde 2.5 kalmamalı');
});
