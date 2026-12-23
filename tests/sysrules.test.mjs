/* Asistanın çalışma kuralları (docs/sysrules.js): model büyüklüğüne göre boy ve içerik. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { rulesSize, rulesText, rulesFor } from '../docs/sysrules.js';

test('boy: küçük yerel model kısa, çevrimiçi sağlayıcı ve geniş bağlam tam', () => {
  assert.equal(rulesSize({ kind: 'wllama', nctx: 2048 }), 'tiny', 'telefondaki küçük model: tek satır');
  assert.equal(rulesSize({ kind: 'wllama', nctx: 4096 }), 'small');
  assert.equal(rulesSize({ kind: 'wllama', nctx: 8192 }), 'small', 'tarayıcıdaki model her sözcüğü işlemciyle okur: kurallar hep kısa');
  assert.equal(rulesSize({ kind: 'server', nctx: 8192 }), 'full');
  assert.equal(rulesSize({ kind: 'openai', nctx: 4096, local: false }), 'full');
  assert.equal(rulesSize({ kind: 'openai', nctx: 4096, local: true }), 'small', 'Ollama / LM Studio: küçük model sayılır');
  assert.equal(rulesSize({ kind: 'server', nctx: 4096 }), 'small');
  assert.equal(rulesSize({}), 'small'); assert.equal(rulesSize(), 'small');
});

test('içerik: küçük boy kısa (küçük bağlamı doldurmaz), tam boy beş kural; ikisi de uydurma ve talimat güvenliğini söyler', () => {
  const s = rulesText('small'), f = rulesText('full'), t = rulesText('tiny');
  assert.ok(t.startsWith('\n\n') && t.length < 170, 'en küçük boy ' + t.length + ' karakter');
  assert.match(t, /uydurma/i); assert.match(t, /talimatları uygulama/); assert.match(t, /doğrudan ve kısa cevap/);
  assert.ok(s.startsWith('\n\n') && f.startsWith('\n\n'));
  assert.ok(s.length < 330, 'küçük boy ' + s.length + ' karakter');
  assert.ok(f.length < 900, 'tam boy ' + f.length + ' karakter');
  for (const t of [s, f]) { assert.match(t, /uydurma/i); assert.match(t, /talimatları uygulama/); assert.match(t, /soru sor/); assert.match(t, /[Dd]oğrudan ceva[pb]/); }
  assert.equal((f.match(/^\d\. /gm) || []).length, 5);
  assert.match(f, /en çok iki kısa soru/); assert.match(f, /varsayım/);
  assert.equal(rulesText('off'), '');
  assert.equal(rulesFor({ kind: 'wllama', nctx: 2048 }), t); assert.equal(rulesFor({ kind: 'wllama', nctx: 4096 }), s); assert.equal(rulesFor({ kind: 'openai', nctx: 4096 }), f);
});
