/* İsteği modelin kabul ettiği ayarlara uydurma (docs/fitreq.js) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyFit, learnFit, sendFit, forgetFit } from '../docs/fitreq.js';
import { tryTargets, blankState } from '../docs/router.js';

const body = { model: 'm', messages: [{ role: 'user', content: 'Merhaba' }], stream: true, temperature: 0.3, max_tokens: 4096 };
const err = (message, status = 400) => new Response(JSON.stringify({ error: { message } }), { status, headers: { 'content-type': 'application/json' } });
const NEW = "Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead.", TEMP = "Unsupported value: 'temperature' does not support 0.3 with this model. Only the default (1) value is supported.";

test('yeni OpenAI modelleri: iki ayar da düzeltilir, sonraki istek baştan düzgün gider; ilk gövde değişmez', async () => {
  forgetFit(); const sent = [], send = async (b) => { sent.push(b); return b.max_tokens != null ? err(NEW) : b.temperature != null ? err(TEMP) : new Response('tamam'); };
  assert.equal(await (await sendFit('a|m', body, send)).text(), 'tamam');
  assert.equal(sent.length, 3); assert.equal(sent[2].max_completion_tokens, 4096); assert.ok(!('max_tokens' in sent[2]) && !('temperature' in sent[2])); assert.deepEqual(sent[2].messages, body.messages); assert.equal(body.temperature, 0.3);
  await sendFit('a|m', body, send); assert.equal(sent.length, 4, 'ikinci istek tek seferde'); await sendFit('a|baska', body, async (b) => { assert.equal(b.max_tokens, 4096); return new Response('x'); });
});
test('uzunluk sınırı: yazılan sayıya iner; sayı yoksa ayar gönderilmez', () => {
  assert.equal(applyFit(body, learnFit({ ...body, max_tokens: 8192 }, 'max_tokens is too large: 8192. This model supports at most 4096 completion tokens, whereas you provided 8192.')).max_tokens, 4096);
  assert.equal(learnFit({ ...body, max_tokens: 9000 }, '`max_tokens` must be less than or equal to `8,192`').cap, 8192);
  const k = learnFit(body, "'max_tokens' or 'max_completion_tokens' is too large"); assert.ok(!('max_tokens' in applyFit(body, k)));
  const m = learnFit(body, 'max_completion_tokens is too large, at most 2048', { drop: [], mct: true }); assert.equal(applyFit(body, m).max_completion_tokens, 2048);
});
test('sınır yalnız hata cümlesinden okunur: HTTP kodu, model adı ve istek kimliği sınır sanılmaz', () => {
  const raw = (message, x = {}) => JSON.stringify({ error: { message, type: 'invalid_request_error', code: 400, ...x }, request_id: 1987 });
  for (const m of ['max_tokens is too large', 'Error code: 400 - max_tokens is too large for llama-3.1-405b-instruct', '`max_tokens` is above the limit of model gpt-4o-2024-08-06', 'max_tokens: at most 64 allowed here']) {
    const k = learnFit(body, raw(m)); assert.equal(k.cap, undefined, m); assert.ok(!('max_tokens' in applyFit(body, k)), m);
  }
  assert.equal(learnFit(body, raw('max_tokens is too large: 4096. This model supports at most 2048 completion tokens, whereas you provided 4096.')).cap, 2048);
  assert.equal(learnFit(body, JSON.stringify([{ error: { code: 400, message: 'maxOutputTokens must be at most 1,024.' } }])).cap, 1024);
  assert.equal(learnFit(body, raw('Invalid model', { param: 'max_tokens temperature' })), null, 'cümlede geçmeyen ayara dokunulmaz');
  assert.equal(learnFit(body, 'max_tokens must be <= 2048').cap, 2048);
});
test('başka ayarlar: tool_choice ve response_format atılır, araç listesi kalır', () => {
  const b = { ...body, tools: [{}], tool_choice: 'auto', response_format: { type: 'json_object' } };
  assert.deepEqual(learnFit(b, 'tool_choice is not supported by this model').drop, ['tool_choice']); assert.deepEqual(learnFit(b, "'response_format' of type 'json_object' is not supported").drop, ['response_format']); assert.ok(applyFit(b, { drop: ['tool_choice'] }).tools);
});
test('ilgisiz hata: yeniden denenmez, hata metni okunabilir kalır', async () => {
  forgetFit(); let n = 0; const r = await sendFit('b|m', body, async () => { n++; return err('This model\'s maximum context length is 8192 tokens. Please reduce the length of the messages.'); });
  assert.equal(n, 1); assert.match(await r.text(), /maximum context length/); n = 0; const q = await sendFit('b|m', body, async () => { n++; return err('temperature', 429); }); assert.equal(n, 1); assert.equal(q.status, 429);
  n = 0; await sendFit('c|m', body, async () => { n++; return err('temperature max_tokens is wrong'); }); assert.ok(n <= 4, 'sonsuza dek denemez: ' + n);
});
test('yönlendirici de aynı düzeltmeyi yapar; sağlayıcı arızalı sayılmaz', async () => {
  forgetFit(); const sent = [], state = blankState();
  const r = await tryTargets({ targets: [{ provider: 'openai', model: 'gpt-yeni' }], body, resolve: () => ({ base: 'https://api.openai.com/v1', keys: ['k'], name: 'OpenAI' }), state,
    fetchImpl: async (u, o) => { const b = JSON.parse(o.body); sent.push(b); return b.max_tokens != null ? err(NEW) : new Response('ok'); } });
  assert.equal(r.res.status, 200); assert.equal(sent.length, 2); assert.equal(sent[1].model, 'gpt-yeni'); assert.deepEqual(r.tried, []);
});
