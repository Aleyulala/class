import test from 'node:test';
import assert from 'node:assert/strict';

import { createAgent } from '../docs/agent.js';

globalThis.window = {
  defterHub: { server: async () => ({ ok: false }), gen: { apiCaps: () => ({}) } },
};

const chunks = (text, size = 5) => text.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g')) || [];

const setup = (answers, extra = {}) => {
  const streamed = [];
  let turn = 0;
  const notes = [];
  const agent = createAgent({
    CFG: { api: { base: '', model: '' }, temperature: 0.3, maxTokens: 700 },
    engine: { kind: 'wllama' },
    sources: () => [],
    searchMore: () => [],
    chatTask: async () => ({}),
    studyMaterial: async () => ({}),
    saveNote: async (title, text) => { notes.push({ title, text }); },
    addSource: async () => {},
    chatStream: async (_messages, { onToken }) => {
      const answer = answers[Math.min(turn++, answers.length - 1)];
      for (const c of chunks(answer)) onToken(c);
    },
    ...extra,
  });
  const ask = async () => {
    let live = null;
    const r = await agent.run('merhaba', {
      messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'merhaba' }],
      cites: [],
      onLive: {
        start: () => { live = { id: 'm', text: '', role: 'assistant' }; return live; },
        update: (m) => streamed.push(m.text),
        close: () => {},
      },
    });
    return { result: r, streamed: [...streamed], notes };
  };
  return { agent, ask, streamed, notes };
};

test('kod bloğu ile başlayan cevap akışta kaybolmaz', async () => {
  const answer = '```js\nconsole.log(1)\n```';
  const { ask } = setup([answer]);
  const { result, streamed } = await ask();
  assert.equal(result.text, answer);
  assert.equal(streamed.at(-1), answer);
  assert.ok(streamed.length >= 4, 'cevap parça parça aktı');
});

test('araç olmayan JSON cevabı araç sanılmaz ve kullanıcıya akar', async () => {
  const answer = '{"name":"Ahmet","şehir":"İstanbul"}';
  const { ask } = setup([answer]);
  const { result, streamed } = await ask();
  assert.equal(result.text, answer);
  assert.equal(streamed.at(-1), answer);
});

test('ARAÇ satırı akışta gizlenir, araç sonucundan sonra cevap gelir', async () => {
  const call = 'ARAÇ {"name":"save_note","arguments":{"title":"Not","text":"Merhaba"}}';
  const { ask } = setup([call, 'Not kaydedildi.']);
  const { result, streamed, notes } = await ask();
  assert.equal(result.text, 'Not kaydedildi.');
  assert.equal(notes.length, 1);
  assert.equal(notes[0].title, 'Not');
  assert.ok(!streamed.some((s) => s.includes('ARAÇ')), 'araç satırı balona sızmadı');
});

test('bilinmeyen araç adı düz metin cevap olarak kalır', async () => {
  const answer = '{"name":"hayali_araç","arguments":{}}';
  const { agent } = setup([]);
  assert.equal(agent.findCall(answer), null);
});

test('model Jarvis komutunu app_control aracıyla çalıştırır; adımlar sonuca yazılır', async () => {
  const calls = [];
  const jarvis = async (command) => { calls.push(command); return { text: 'YAPILDI: Koyu temaya geç', steps: [{ ok: true, label: 'Koyu temaya geç' }] }; };
  const call = 'ARAÇ {"name":"app_control","arguments":{"command":"koyu temaya geç"}}';
  const { ask, agent } = setup([call, 'Ekranı kararttım.'], { jarvis });
  assert.ok(agent.tools().includes('app_control'));
  const { result } = await ask();
  assert.deepEqual(calls, ['koyu temaya geç']);
  assert.equal(result.text, 'Ekranı kararttım.');
  assert.deepEqual(result.steps, ['Koyu temaya geç']);
});
test('Jarvis köprüsü yoksa app_control modele sunulmaz', async () => {
  const seen = [];
  const { ask } = setup(['Tamam.'], { chatStream: async (messages, { onToken }) => { seen.push(messages[0].content); onToken('Tamam.'); } });
  await ask();
  assert.ok(!seen[0].includes('app_control'));
});

test('küçük bağlamlı yerel modelde (telefon) app_control araç listesine girmez', async () => {
  const jarvis = async () => ({ text: '', steps: [] });
  for (const [nctx, want] of [[2048, false], [8192, true]]) {
    const seen = [];
    const { ask } = setup(['Tamam.'], { jarvis, engine: { kind: 'wllama', nctx }, chatStream: async (messages, { onToken }) => { seen.push(messages[0].content); onToken('Tamam.'); } });
    await ask();
    assert.equal(seen[0].includes('app_control'), want, `nctx ${nctx}`);
  }
});

test('araç turlarında sorunun yeri çalıştırıcıya bildirilir (yerel modelin bağlamına sığdırırken soru atılmaz)', async () => {
  const seen = []; let turn = 0;
  const call = 'ARAÇ {"name":"save_note","arguments":{"title":"Not","text":"Merhaba"}}';
  const { ask } = setup([], { engine: { kind: 'wllama', nctx: 8192 }, chatStream: async (messages, { onToken, turnAt }) => {
    seen.push({ n: messages.length, turnAt, q: messages[turnAt]?.content });
    onToken(turn++ === 0 ? call : 'Not kaydedildi.');
  } });
  const { result } = await ask();
  assert.equal(result.text, 'Not kaydedildi.');
  assert.deepEqual(seen.map((x) => x.turnAt), [1, 1], 'soru: sistem notundan sonraki mesaj');
  assert.deepEqual(seen.map((x) => x.n), [2, 4], 'ikinci turda araç çağrısı + sonucu eklendi; soru sondan üçüncü');
  assert.ok(seen.every((x) => x.q === 'merhaba'));
});
