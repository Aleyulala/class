import test from 'node:test';
import assert from 'node:assert/strict';

import { reasoningOf, thinkSplitter, stripThink, dropThinkHead, idleLimits, idleState, thinkLabel, timeoutText, emptyAnswerText, hintText } from '../docs/thinkstream.js';

const feed = (parts) => {
  const sp = thinkSplitter(); let text = '', think = '';
  for (const p of parts) { const o = sp.push(p); text += o.text; think += o.think; }
  const o = sp.done(); text += o.text; think += o.think;
  return { text, think };
};

test('reasoningOf: sağlayıcıların düşünce alanları okunur', () => {
  assert.equal(reasoningOf({ reasoning_content: 'a' }), 'a'); /* DeepSeek, Qwen (vLLM, LM Studio) */
  assert.equal(reasoningOf({ reasoning: 'b' }), 'b'); /* Groq, OpenRouter, Ollama */
  assert.equal(reasoningOf({ thinking: 'c' }), 'c');
  assert.equal(reasoningOf({ reasoning: { content: 'd' } }), 'd');
  assert.equal(reasoningOf({ reasoning_details: [{ type: 'reasoning.text', text: 'e' }, { summary: 'f' }] }), 'ef');
  assert.equal(reasoningOf({ reasoning: 'x', reasoning_details: [{ text: 'x' }] }), 'x', 'aynı düşünce iki kez sayılmaz');
  assert.equal(reasoningOf({ content: 'cevap' }), '');
  assert.equal(reasoningOf(null), '');
});

test('thinkSplitter: <think> bloğu cevaptan ayrılır, etiket parçalara bölünse de', () => {
  const whole = '<think>Kullanıcı selam veriyor.</think>\n\nMerhaba! Nasıl yardımcı olabilirim?';
  for (const size of [1, 2, 3, 5, 7, 64]) {
    const parts = whole.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g'));
    const r = feed(parts);
    assert.equal(r.text, 'Merhaba! Nasıl yardımcı olabilirim?', `parça boyu ${size}`);
    assert.equal(r.think, 'Kullanıcı selam veriyor.', `parça boyu ${size}`);
  }
});

test('thinkSplitter: <thinking>, büyük harf, ortadaki blok ve açılışı olmayan kapanış', () => {
  assert.deepEqual(feed(['<THINKING>x</THINKING>Tamam']), { text: 'Tamam', think: 'x' });
  assert.deepEqual(feed(['Önce ', '<think>a</think>', ' sonra']), { text: 'Önce  sonra', think: 'a' });
  assert.equal(feed(['düşünce</th', 'ink>cevap']).text, 'düşünce</think>cevap', 'açılışsız kapanış bütün geçer; alan taraf dropThinkHead ile temizler');
  assert.equal(dropThinkHead('düşünce</think>\n\ncevap'), 'cevap');
  assert.equal(dropThinkHead('düz cevap'), 'düz cevap');
  assert.deepEqual(feed(['<think>bitmeyen düşünce']), { text: '', think: 'bitmeyen düşünce' }, 'sınır dolunca cevap boş kalır');
});

test('thinkSplitter: etiket olmayan "<" ve kod bozulmaz', () => {
  const code = 'if (a < b && c <= d) { x = "<tag>"; } <t';
  assert.equal(feed(code.match(/[\s\S]{1,3}/g)).text, code);
  assert.equal(feed(['3 < 4']).text, '3 < 4');
});

test('stripThink: bitmiş metin temizlenir', () => {
  assert.equal(stripThink('<think>a\nb</think>\n\nCevap'), 'Cevap');
  assert.equal(stripThink('Okay, user says hi.\n</think>\n\nMerhaba'), 'Merhaba');
  assert.equal(stripThink('<think>yarım kaldı'), '');
  assert.equal(stripThink('Düz cevap'), 'Düz cevap');
});

test('idleLimits / idleState: ilk yanıt ve duraklama sınırları', () => {
  const L = idleLimits('openai');
  assert.ok(L.hint < L.first && L.stall <= L.first);
  assert.ok(idleLimits('wllama').first > idleLimits('openai').first, 'tarayıcıdaki modele daha uzun süre');
  assert.equal(idleState({ idle: 5, got: false, limits: L }), 'ok');
  assert.equal(idleState({ idle: L.hint, got: false, limits: L }), 'hint');
  assert.equal(idleState({ idle: L.first, got: false, limits: L }), 'timeout');
  assert.equal(idleState({ idle: L.stall, got: true, limits: L }), 'timeout');
  assert.equal(idleState({ idle: L.hint, got: true, limits: L }), 'ok', 'yanıt geliyorsa gecikme notu yok');
  assert.deepEqual(idleLimits('openai', { hint: 1, first: 3, stall: 2, bad: NaN }), { hint: 1, first: 3, stall: 2 });
});

test('metinler: düşünme ilerlemesi, zaman aşımı, boş cevap — sahte "Tamam." yok', () => {
  assert.equal(thinkLabel(), 'Düşünüyor…');
  assert.equal(thinkLabel({ secs: 7 }), 'Düşünüyor… · 7 sn');
  assert.match(thinkLabel({ chars: 1500, secs: 12 }), /akıl yürütüyor \(1,5 bin karakter\) · 12 sn/);
  assert.match(timeoutText({ kind: 'openai', secs: 120, got: false }), /120 saniyedir hiç yanıt vermedi/);
  assert.match(timeoutText({ kind: 'wllama', secs: 300, got: false }), /daha küçük bir model/);
  assert.match(timeoutText({ kind: 'server', secs: 60, got: true, thinkChars: 900 }), /Düşünmeye başlamıştı/);
  const lim = emptyAnswerText({ thinkChars: 3200, finish: 'length', maxTokens: 900 });
  assert.match(lim, /sınırına ulaştı/); assert.match(lim, /cevap uzunluğu 2000/);
  assert.match(emptyAnswerText({ thinkChars: 10 }), /düşündü .* ama cevap yazmadı/);
  assert.match(emptyAnswerText({ finish: 'length', maxTokens: 1500 }), /cevap uzunluğu 3000/);
  assert.match(emptyAnswerText({ finish: 'content_filter' }), /içerik süzgecine/);
  for (const t of [lim, emptyAnswerText({}), timeoutText({ kind: 'x', secs: 1, got: false })]) assert.doesNotMatch(t, /^Tamam\.$/);
});

/* ---- ajan döngüsü: sahte sağlayıcı (OpenAI uyumlu SSE) ---- */
import { createAgent } from '../docs/agent.js';
globalThis.window ||= {};
window.defterHub ||= { server: async () => ({ ok: false }), gen: { apiCaps: () => ({}) } };
const sse = (events) => new Response(events.map((e) => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
const nativeAgent = () => createAgent({
  CFG: { api: { base: 'http://localhost:1234/v1', key: 'test', model: 'reasoner' }, temperature: 0.3, maxTokens: 700 },
  engine: { kind: 'openai' }, sources: () => [], searchMore: () => [], chatTask: async () => ({}), studyMaterial: async () => ({}), saveNote: async () => {}, addSource: async () => {},
});
const runAgent = async (agent) => {
  const seen = { think: '', finish: '', acts: 0, updates: [] }; let live;
  const r = await agent.run('merhaba', { messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'merhaba' }], cites: [],
    onLive: { start: () => (live = { id: 'm', text: '' }), update: (m) => seen.updates.push(m.text), close: () => {},
      think: (_m, t) => { seen.think += t; }, finish: (_m, f) => { seen.finish = f; }, act: () => { seen.acts++; } } });
  return { r, seen };
};

test('ajan: yalnız düşünce gelip sınır dolarsa cevap boş kalır, düşünce ve bitiş nedeni bildirilir (sahte metin yok)', async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async () => sse([{ choices: [{ delta: { reasoning: 'Kullanıcı selam ' } }] }, { choices: [{ delta: { reasoning: 'veriyor, düşüneyim…' } }] }, { choices: [{ delta: {}, finish_reason: 'length' }] }, '[DONE]']);
  try {
    const { r, seen } = await runAgent(nativeAgent());
    assert.equal(r.text, '');
    assert.equal(seen.think, 'Kullanıcı selam veriyor, düşüneyim…');
    assert.equal(seen.finish, 'length');
    assert.ok(seen.acts >= 1, 'gelen baytlar canlılık sayılır');
    assert.deepEqual(seen.updates, [], 'düşünce cevap balonuna yazılmaz');
  } finally { globalThis.fetch = old; }
});

test('ajan: içerikteki <think> bloğu gösterilmez, cevap temiz gelir', async () => {
  const old = globalThis.fetch;
  globalThis.fetch = async () => sse([{ choices: [{ delta: { content: '<thi' } }] }, { choices: [{ delta: { content: 'nk>hmm</think>\n\nMer' } }] }, { choices: [{ delta: { content: 'haba!' }, finish_reason: 'stop' }] }, '[DONE]']);
  try {
    const { r, seen } = await runAgent(nativeAgent());
    assert.equal(r.text, 'Merhaba!');
    assert.equal(seen.think, 'hmm');
    assert.ok(seen.updates.every((t) => !/think|hmm/.test(t)), 'canlı akışta da düşünce görünmez');
  } finally { globalThis.fetch = old; }
});

test('ajan (metin protokolü): açılışı istemde kalan "…</think>" cevabı temizlenir', async () => {
  const agent = createAgent({
    CFG: { api: { base: '', model: '' }, temperature: 0.3, maxTokens: 700 }, engine: { kind: 'wllama' }, sources: () => [], searchMore: () => [], chatTask: async () => ({}), studyMaterial: async () => ({}), saveNote: async () => {}, addSource: async () => {},
    chatStream: async (_m, { onToken }) => { for (const c of ['Okay the user', ' greets.\n</th', 'ink>\n\nSelam!']) onToken(c); },
  });
  const { r } = await runAgent(agent);
  assert.equal(r.text, 'Selam!');
});

test('gecikme ipucu ve zaman aşımı: yalnız işe yarayan adımlar; "sohbeti sıkıştır" hız öğüdü olarak verilmez', () => {
  for (const t of [hintText('wllama'), hintText('openai'), hintText('server'), timeoutText({ kind: 'wllama', secs: 300, got: false }), timeoutText({ kind: 'openai', secs: 9, got: true }), timeoutText({ kind: 'server', secs: 9, got: true })])
    assert.doesNotMatch(t, /sıkıştır/);
  assert.match(hintText('wllama'), /Durdur/); assert.match(hintText('wllama'), /Tümünü seç/);
  const tl = timeoutText({ kind: 'wllama', secs: 300, got: false });
  assert.match(tl, /Daha kısa bir soru dene/); assert.match(tl, /Ollama \/ LM Studio daha hızlı olabilir/);
});
