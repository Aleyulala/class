/* Cevap nasıl bitti (agent.js, saf yardımcılar): metin geldiyse hata onu silmez; akış içindeki hata, bitiş işareti gelmeden kapanan akış,
   uzunluk sınırı ve "devam et" isteğinin kurulması. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../docs/agent.js';
import { errorKind } from '../docs/errtext.js';

globalThis.window = { defterHub: { server: async () => ({ ok: false }), gen: { apiCaps: () => ({}) } } };

test('cevabın sonu: metin varsa hata "yarım" sayılır, metin yoksa hata; tamamlanan cevapta işaret yok', () => {
  const T = 'Fotosentez, bitkilerin güneş';
  assert.deepEqual(A.settle({ text: T, finish: 'stop' }), {});
  assert.deepEqual(A.settle({ text: T }), {});
  assert.deepEqual(A.settle({ text: T, finish: 'length' }), { incomplete: 'length' });
  assert.deepEqual(A.settle({ text: T, finish: 'MAX_TOKENS' }), { incomplete: 'length' });
  assert.deepEqual(A.settle({ text: T, finish: 'net' }), { incomplete: 'net' });
  assert.deepEqual(A.settle({ text: T, error: new Error('x') }), { incomplete: 'net' });
  assert.deepEqual(A.settle({ text: ' ', error: new Error('x') }), { err: true });
  assert.deepEqual(A.settle({ text: '', finish: 'stop' }), { err: true, incomplete: 'empty' });
  assert.deepEqual(A.settle({ text: '', finish: 'length' }), { err: true, incomplete: 'empty' });
  /* durdurma: hata sayılmaz; kısmi metin varsa eski işaret (stopped) de durur */
  assert.deepEqual(A.settle({ text: T, aborted: true, error: new Error('AbortError') }), { incomplete: 'stopped', stopped: true });
  assert.deepEqual(A.settle({ text: '', aborted: true }), { incomplete: 'stopped' });
  assert.deepEqual(A.settle({ text: T, aborted: true, timedOut: true }), { incomplete: 'net', stopped: true });
  assert.deepEqual(A.settle({ text: '', aborted: true, timedOut: true }), { err: true, incomplete: 'empty' });
});

test('akış içindeki hata iletisi nedeniyle birlikte okunur; olağan parça hata sayılmaz', () => {
  for (const j of [{ choices: [{ delta: { content: 'a' } }] }, { error: null, choices: [] }, {}, null, { error: '' }]) assert.equal(A.streamFault(j), null, JSON.stringify(j));
  const q = A.streamFault({ error: { message: 'Rate limit reached for requests', code: 429 } });
  assert.equal(q.status, 429); assert.equal(errorKind(q), 'quota');
  assert.equal(errorKind(A.streamFault({ error: { code: 'server_error', message: 'Provider disconnected' }, choices: [{ delta: { content: '' }, finish_reason: 'error' }] })), 'unknown');
  assert.equal(errorKind(A.streamFault([{ error: { code: 503, message: 'The model is overloaded.', status: 'UNAVAILABLE' } }])), 'server');
  assert.match(A.streamFault({ error: 'model crashed' }).message, /model crashed/);
  assert.equal(errorKind(A.dropped()), 'network');
});

test('uzunluk sınırı: dokunulmamış ayarda sağlayıcıya göre geniş, dar kotalı sağlayıcıda ve elle seçilen değerde aynı', () => {
  assert.equal(A.outLimit(420, 'gemini'), 8192); assert.equal(A.outLimit(700, 'gemini'), 8192);
  assert.equal(A.outLimit(700, 'openai'), 4096); assert.equal(A.outLimit(700, 'openrouter'), 2048);
  for (const p of ['groq', 'cerebras', 'router', 'other', 'ollama', '']) assert.equal(A.outLimit(700, p), 900, p);
  assert.equal(A.outLimit(1024, 'gemini'), 1024); assert.equal(A.outLimit(512, 'gemini'), 900); assert.equal(A.outLimit(4096, 'groq'), 4096);
  assert.equal(A.outLimit(512, 'openai', 0), 512); assert.equal(A.outLimit(700, '', 0), 700);
});

test('"devam et": son sözler gider; dar bağlamda baş + son eski sınırı aşmaz', () => {
  const s = Array.from({ length: 60 }, (_, i) => `Cümle ${i + 1} burada biter.`).join(' ');
  const w = A.resumeParts(s.repeat(3), 1200);
  assert.ok(w.hist.length <= 2410, String(w.hist.length)); assert.ok(w.hist.startsWith('Cümle 1 burada')); assert.ok(w.hist.endsWith('Cümle 60 burada biter.')); assert.ok(w.tail.endsWith('Cümle 60 burada biter.')); assert.ok(w.tail.length > 300);
  const t = A.resumeParts(s, 500, true);
  assert.ok(t.hist.length + t.tail.length <= 500, `${t.hist.length} + ${t.tail.length}`); assert.ok(t.tail.endsWith('Cümle 60 burada biter.')); assert.ok(t.hist.startsWith('Cümle 1 '));
  assert.deepEqual(A.resumeParts('Kısa yarım', 500, true), { hist: 'Kısa yarım', tail: 'Kısa yarım' });
  for (const n of [1, 40, 166, 167, 168, 333, 499, 500, 501]) { const r = A.resumeParts('a b '.repeat(200).slice(0, n), 500, true); assert.ok(r.hist && r.tail && r.hist.length + r.tail.length <= 500, String(n)); }
  assert.match(A.resumeNote('karşıya'), /yarıda kesildi[\s\S]*karşıya/); assert.doesNotMatch(A.resumeNote('karşıya', false), /yarıda kesildi/); /* tamamlanmış cevaba "yarım" denmez */
});

test('hangi sözler "devam et" sayılır', () => {
  for (const x of ['devam et', 'Devam', 'devam et lütfen', 'lütfen devam et', 'tamam devam et', 'devam eder misin?', 'kaldığın yerden devam et', 'devamını yaz', 'devamını anlat', 'devamı', 'gerisini yaz', 'sürdür', 'cevabı tamamla', 'yazmaya devam et', 'yarım kaldı', 'yarım kaldı, devam et']) assert.equal(A.isContinue(x), true, x);
  for (const x of ['', 'devam eden projeler neler?', 'devamsızlık nedir', 'tamamlayıcı açı nedir', 'tamam', 'evet', 'devam filminin konusu ne', 'bunu tamamla ve İngilizceye çevir', 'devam et sonra da tablo yap ve özetle']) assert.equal(A.isContinue(x), false, x);
});

/* ---------- ajanın kendi akış okuyucusu (araçlı istek) ---------- */
const ev = (o) => `data: ${typeof o === 'string' ? o : JSON.stringify(o)}\n\n`;
const parca = (content, fin = null) => ev({ choices: [{ delta: { content }, finish_reason: fin }] });
async function sor(govde, { provider = 'groq', maxTokens = 700, type = 'text/event-stream', ek = {} } = {}) {
  const old = globalThis.fetch, sira = [].concat(govde); const bodies = []; let live = null; const fins = [];
  globalThis.fetch = async (_u, o) => { bodies.push(JSON.parse(o.body)); return new Response(sira.length > 1 ? sira.shift() : sira[0], { status: 200, headers: { 'content-type': type } }); };
  const agent = A.createAgent({ CFG: { api: { base: 'https://api.example.test/v1', key: 'test', model: 'm', provider }, temperature: 0.3, maxTokens }, engine: { kind: 'openai' }, sources: () => [], searchMore: () => [], chatTask: async () => ({}), studyMaterial: async () => ({}), saveNote: async () => {}, addSource: async () => {}, chatStream: async () => { throw new Error('buraya düşmemeli'); }, ...ek });
  try {
    await agent.run('soru', { messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'soru' }], cites: [], onLive: { start: () => (live = { text: '' }), update: () => {}, close: () => {}, finish: (_m, f) => fins.push(f) } });
    return { text: live.text, fins, bodies };
  } catch (e) { return { err: e, text: live?.text, fins, bodies }; } finally { globalThis.fetch = old; }
}
test('araçlı istekte: akış içi hata nedeniyle çıkar, gelen metin durur; bitiş işareti yoksa "net"', async () => {
  let r = await sor(parca('Fotosentez, ') + parca('bitkilerin güneş') + ev({ error: { message: 'Rate limit reached', code: 429 } }));
  assert.equal(r.err?.status, 429); assert.equal(r.text, 'Fotosentez, bitkilerin güneş');
  /* araç desteği denemesi (400) metin akmaya başladıysa baştan almaz: yazılan silinmez */
  r = await sor(parca('Yazılmış kısım') + ev({ error: { message: 'bad', code: 400 } }));
  assert.equal(r.err?.status, 400); assert.equal(r.text, 'Yazılmış kısım'); assert.equal(r.bodies.length, 1);
  r = await sor(parca('Fotosentez, bitkilerin güneş'));
  assert.equal(r.err, undefined); assert.equal(r.text, 'Fotosentez, bitkilerin güneş'); assert.deepEqual(r.fins, ['net']);
  r = await sor(': ping\n\n');
  assert.equal(errorKind(r.err || {}), 'network');
  r = await sor(parca('Tam cevap.') + ev('[DONE]'));
  assert.equal(r.err, undefined); assert.deepEqual(r.fins, []);
  r = await sor(parca('Tam cevap.', 'stop'));
  assert.equal(r.err, undefined); assert.deepEqual(r.fins, ['stop']);
  r = await sor(JSON.stringify({ error: { message: 'insufficient credits', code: 402 } }), { type: 'application/json' });
  assert.equal(r.err?.status, 402);
  r = await sor(JSON.stringify({ choices: [{ message: { content: 'Tek parça cevap' } }] }), { type: 'application/json' });
  assert.equal(r.text, 'Tek parça cevap');
});
test('araçlı istekte: giden max_tokens', async () => {
  const n = async (o) => (await sor(parca('a', 'stop'), o)).bodies[0].max_tokens;
  assert.equal(await n({ provider: 'gemini' }), 8192); assert.equal(await n({ provider: 'gemini', maxTokens: 1024 }), 1024); assert.equal(await n({ provider: 'groq' }), 900);
});
/* yarım araç çağrısı: argümanları eksik araç boş argümanla çalıştırılmaz */
test('araçlı istekte: bitiş işareti gelmeden kopan araç çağrısı çalıştırılmaz', async () => {
  const r = await sor(ev({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', function: { name: 'save_note', arguments: '{"title":"Al' } }] } }] }));
  assert.equal(errorKind(r.err || {}), 'network'); assert.equal(r.bodies.length, 1);
});
/* yarım kalan materyal nota yazılmaz: asistana da "kaydedildi" denmez, yoksa kullanıcıya olmayan bir nottan söz eder */
test('araçla hazırlanan materyal yarım kaldıysa sonuç bunu söyler', async () => {
  const arac = ev({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', function: { name: 'create_study_material', arguments: '{"kind":"faq"}' } }] }, finish_reason: 'tool_calls' }] });
  const sonuc = async (m) => (await sor([arac, parca('Bitti.', 'stop')], { ek: { sources: () => [{ id: 's', title: 'K', text: 'metin', on: true }], chatTask: async () => m } })).bodies[1].messages.at(-1).content;
  assert.match(await sonuc({ text: 'Tam metin' }), /nota da kaydedildi/);
  const y = await sonuc({ text: 'Yarım met', incomplete: 'length' }); assert.match(y, /yarım kaldı/); assert.doesNotMatch(y, /kaydedildi/);
});
