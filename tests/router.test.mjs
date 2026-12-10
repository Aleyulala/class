/* Class yönlendirici: sıralama, yedeğe geçiş, soğuma, devre kesici, kilit, anahtar havuzu, kurul, boru hattı, tasarruf, niyet */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  planRoute, tryTargets, routeChat, blankState, loadState, connId, modelInfo, pricesFromOpenRouter, compressMessages, usageRows, recordTokens,
  routerIntent, parseTargets, recordFailure, recordSuccess, targetHealth, classify, TRIP, OPEN_MS, LOCK_MS, AUTO_PROFILES, STRATEGIES, REFINE, readText, failText,
} from '../docs/router.js';

const T = (provider, model = 'm') => ({ provider, model });
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };
const keys = (s) => s.targets.map((t) => t.provider);

/* sahte fetch: sağlayıcı adresine göre sıradaki yanıt */
function fakeFetch(plan) {
  const calls = [];
  const f = async (url, init) => {
    const body = JSON.parse(init.body); const auth = init.headers.Authorization || '';
    const host = new URL(url).host.split('.')[0];
    calls.push({ host, model: body.model, auth, body });
    const q = plan[host]; const r = typeof q === 'function' ? q(body, auth, calls.length) : Array.isArray(q) ? q.shift() : q;
    if (r === 'net') throw new TypeError('Failed to fetch');
    const [status, text = '', headers = {}] = r || [200, 'ok'];
    const isSse = status === 200 && body.stream;
    const payload = status === 200 ? (isSse ? `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n` : JSON.stringify({ choices: [{ message: { content: text } }] })) : JSON.stringify({ error: { message: text || 'hata' } });
    return new Response(payload, { status, headers: { 'content-type': isSse ? 'text/event-stream' : 'application/json', ...headers } });
  };
  f.calls = calls; return f;
}
const resolver = (map) => (t) => (map[t.provider] ? { base: `https://${t.provider}.test/v1`, keys: map[t.provider], name: t.provider } : null);

test('profiller ve yöntemler: OmniRoute adlarıyla, Türkçe açıklamalı', () => {
  assert.deepEqual(AUTO_PROFILES.map((p) => p.id), ['auto', 'auto/fast', 'auto/cheap', 'auto/coding', 'auto/smart', 'auto/free', 'auto/lkgp']);
  assert.equal(STRATEGIES.length, 14);
  for (const s of STRATEGIES) assert.ok(s.name && s.sub, s.id);
});

test('durum hatası → ne yapılacak', () => {
  assert.equal(classify(0), 'breaker'); assert.equal(classify(503), 'breaker'); assert.equal(classify(408), 'breaker');
  assert.equal(classify(429), 'cooldown'); assert.equal(classify(401), 'auth'); assert.equal(classify(402), 'credits');
  assert.equal(classify(404), 'lockout'); assert.equal(classify(403), 'lockout'); assert.equal(classify(400), 'next');
});

test('model bilgisi: yerel ve :free ücretsiz, fiyat tablosu, kalite tahmini', () => {
  assert.equal(modelInfo('ollama', 'gemma3:1b').free, true);
  assert.equal(modelInfo('openrouter', 'google/gemma-3-4b-it:free').price.in, 0);
  assert.equal(modelInfo('openai', 'gpt-4o-mini').free, false);
  assert.equal(modelInfo('gemini', 'gemini-3.5-flash-lite').freeTier, true);
  assert.deepEqual(modelInfo('openai', 'gpt-4o-mini', { 'gpt-4o-mini': { in: 0.15, out: 0.6 } }).price, { in: 0.15, out: 0.6, src: 'sen' });
  assert.ok(modelInfo('groq', 'llama-3.3-70b-versatile').quality > modelInfo('groq', 'llama-3.1-8b-instant').quality);
  assert.ok(modelInfo('openrouter', 'qwen/qwen-2.5-coder-32b').coding > modelInfo('openrouter', 'qwen/qwen-2.5-coder-32b').quality);
  const pr = pricesFromOpenRouter({ data: [{ id: 'openai/gpt-4o-mini', pricing: { prompt: '0.00000015', completion: '0.0000006' } }, { id: 'google/gemini-x', pricing: { prompt: '0.0000001', completion: '0.0000004' } }, { id: 'bad' }] });
  assert.deepEqual(pr['openai/gpt-4o-mini'], { in: 0.15, out: 0.6, src: 'OpenRouter' });
  assert.equal(pr['gemini/gemini-x'].in, 0.1);
  assert.equal(pr['openrouter/google/gemini-x'].out, 0.4);
});

test('zincir yöntemleri: sırayla, en ucuz, en hızlı, ağırlıklı, deste, dönüşümlü, en az kullanılan', () => {
  const st = blankState();
  const combos = [
    { name: 'z', strategy: 'priority', targets: [T('groq'), T('openai'), T('ollama')] },
    { name: 'u', strategy: 'cost-optimized', targets: [T('openai', 'gpt-4o'), T('openrouter', 'x:free'), T('gemini', 'g')] },
    { name: 'h', strategy: 'fastest', targets: [T('a'), T('b')] },
    { name: 'w', strategy: 'weighted', targets: [{ ...T('a'), weight: 1 }, { ...T('b'), weight: 3 }] },
    { name: 'd', strategy: 'strict-random', targets: [T('a'), T('b'), T('c')] },
    { name: 'r', strategy: 'round-robin', targets: [T('a'), T('b')] },
    { name: 'l', strategy: 'least-used', targets: [T('a'), T('b')] },
  ];
  assert.deepEqual(keys(planRoute({ route: 'z', combos, state: st })), ['groq', 'openai', 'ollama']);
  assert.deepEqual(keys(planRoute({ route: 'u', combos, state: st })), ['openrouter', 'gemini', 'openai'], 'ücretsiz önce, fiyatı bilinmeyen ücretli sonda');
  st.stats['a/m'] = { n: 3, ok: 3, lat: [900, 1000, 1100] }; st.stats['b/m'] = { n: 3, ok: 3, lat: [200, 250, 300] };
  assert.deepEqual(keys(planRoute({ route: 'h', combos, state: st })), ['b', 'a']);
  assert.deepEqual(keys(planRoute({ route: 'w', combos, state: st, rand: () => 0.1 })), ['a', 'b']);
  assert.deepEqual(keys(planRoute({ route: 'w', combos, state: st, rand: () => 0.9 })), ['b', 'a']);
  const leads = [0, 1, 2].map(() => planRoute({ route: 'd', combos, state: st, rand: seq(0.3, 0.6, 0.1) }).targets[0].provider);
  assert.equal(new Set(leads).size, 3, 'deste: her hedef bir kez öne geçer: ' + leads);
  for (let i = 0; i < 3; i++) recordSuccess(st, { provider: 'a', model: 'm', combo: 'r' }), planRoute({ route: 'r', combos, state: st });
  const rrState = blankState();
  const p1 = planRoute({ route: 'r', combos, state: rrState });
  assert.equal(p1.targets[0].provider, 'a');
  return (async () => {
    const f = fakeFetch({ a: () => [200, 'ok'], b: () => [200, 'ok'] });
    for (let i = 0; i < 3; i++) { const p = planRoute({ route: 'r', combos, state: rrState }); await tryTargets({ targets: p.targets, body: { messages: [] }, resolve: resolver({ a: ['k'], b: ['k'] }), fetchImpl: f, state: rrState, combo: 'r', strategy: p.strategy }); }
    assert.equal(planRoute({ route: 'r', combos, state: rrState }).targets[0].provider, 'b', '3 başarıdan sonra sıra b’de');
    const lu = blankState(); recordSuccess(lu, { provider: 'a', model: 'm', combo: 'l' });
    assert.deepEqual(keys(planRoute({ route: 'l', combos, state: lu })), ['b', 'a']);
  })();
});

test('auto profilleri: ucuz yereli öne alır, ücretsiz ücretliyi dışarıda bırakır, son çalışan önce', () => {
  const st = blankState();
  const pool = [T('openai', 'gpt-4o'), T('ollama', 'gemma3:1b'), T('groq', 'llama-3.1-8b-instant')];
  assert.equal(planRoute({ route: 'auto/cheap', pool, state: st }).targets.at(-1).provider, 'openai');
  const free = planRoute({ route: 'auto/free', pool, state: st });
  assert.deepEqual(keys(free).sort(), ['groq', 'ollama']); assert.equal(free.skipped[0].why, 'ücretli');
  assert.equal(planRoute({ route: 'auto/fast', pool, state: st }).targets[0].provider, 'groq');
  assert.equal(planRoute({ route: 'auto/smart', pool, state: st, rand: () => 0.9 }).targets[0].provider, 'openai');
  st.lkgp['auto/lkgp'] = 'ollama/gemma3:1b';
  assert.equal(planRoute({ route: 'auto/lkgp', pool, state: st }).targets[0].provider, 'ollama');
  const tools = planRoute({ route: 'k', combos: [{ name: 'k', strategy: 'fusion', targets: pool }], state: st, tools: true });
  assert.equal(tools.strategy, 'priority'); assert.equal(tools.multi, false, 'araç çağrılı istekte kurul yok');
});

test('dayanıklılık: 429 soğuma (Retry-After), yedek anahtar, 401 kalıcı, 404 model kilidi, devre kesici', async () => {
  let clock = 1_000_000; const now = () => clock;
  const st = blankState();
  const f = fakeFetch({ groq: (b, auth) => (auth === 'Bearer k1' ? [429, 'rate limit', { 'retry-after': '20' }] : [200, 'merhaba']) });
  const r = await tryTargets({ targets: [T('groq')], body: { messages: [] }, resolve: resolver({ groq: ['k1', 'k2'] }), fetchImpl: f, state: st, now });
  assert.equal(r.target.provider, 'groq'); assert.equal(f.calls.length, 2, 'aynı sağlayıcının ikinci anahtarı denendi');
  assert.ok(st.conn[connId('groq', 'k1')].until >= clock + 20_000, 'Retry-After: 20 sn');
  assert.ok(!JSON.stringify(st).includes('k1'), 'anahtarın kendisi saklanmaz');
  /* soğumadaki anahtar sonraki istekte sona alınır */
  await tryTargets({ targets: [T('groq')], body: { messages: [] }, resolve: resolver({ groq: ['k1', 'k2'] }), fetchImpl: f, state: st, now });
  assert.equal(f.calls.at(-1).auth, 'Bearer k2'); assert.equal(f.calls.length, 3);
  /* 401: anahtar kalıcı hatalı → hedef planda atlanır */
  const s2 = blankState();
  const f2 = fakeFetch({ openai: [[401, 'Incorrect API key']], gemini: [[200, 'ok']] });
  const r2 = await tryTargets({ targets: [T('openai'), T('gemini')], body: { messages: [] }, resolve: resolver({ openai: ['bad'], gemini: ['g'] }), fetchImpl: f2, state: s2, now });
  assert.equal(r2.target.provider, 'gemini'); assert.equal(r2.tried[0].kind, 'auth');
  const p = planRoute({ route: 'auto', pool: [T('openai'), T('gemini')], state: s2, conns: (t) => [connId(t.provider, t.provider === 'openai' ? 'bad' : 'g')], now: clock });
  assert.deepEqual(keys(p), ['gemini']); assert.equal(p.skipped[0].why, 'anahtar hatalı');
  /* 404: yalnız o model kilitlenir */
  recordFailure(s2, { provider: 'gemini', model: 'old', status: 404, now: clock });
  assert.equal(targetHealth(s2, T('gemini', 'old'), [], clock), 'locked');
  assert.equal(targetHealth(s2, T('gemini', 'new'), [], clock), 'ok');
  assert.equal(targetHealth(s2, T('gemini', 'old'), [], clock + LOCK_MS + 1), 'ok');
  /* devre kesici: art arda 3 hata → açık, süre dolunca tek deneme (half), başarı kapatır */
  const s3 = blankState();
  for (let i = 0; i < TRIP; i++) recordFailure(s3, { provider: 'groq', model: 'm', status: 503, now: clock });
  assert.equal(targetHealth(s3, T('groq'), [], clock), 'open');
  const p3 = planRoute({ route: 'auto', pool: [T('groq'), T('gemini')], state: s3, now: clock });
  assert.deepEqual(keys(p3), ['gemini', 'groq'], 'açık devre sona alınır');
  assert.equal(targetHealth(s3, T('groq'), [], clock + OPEN_MS + 1), 'half');
  recordSuccess(s3, { provider: 'groq', model: 'm', now: clock + OPEN_MS + 2 });
  assert.equal(targetHealth(s3, T('groq'), [], clock + OPEN_MS + 3), 'ok');
});

test('yedeğe geçiş: ağ hatası ve 503 sonrası sıradaki; hepsi düşerse Türkçe özet; durdur hemen durur', async () => {
  const st = blankState();
  const f = fakeFetch({ gemini: 'net', groq: [[503, 'overloaded']], openrouter: [[200, 'yanıt']] });
  const r = await tryTargets({ targets: [T('gemini'), T('groq'), T('openrouter')], body: { messages: [], stream: true }, resolve: resolver({ gemini: ['a'], groq: ['b'], openrouter: ['c'] }), fetchImpl: f, state: st });
  assert.equal(r.target.provider, 'openrouter'); assert.deepEqual(r.tried.map((x) => x.kind), ['breaker', 'breaker']);
  assert.equal(await readText(r.res), 'yanıt');
  const f2 = fakeFetch({ gemini: [[429, 'quota']], groq: [[500, 'x']] });
  await assert.rejects(tryTargets({ targets: [T('gemini'), T('groq'), T('openai')], body: { messages: [] }, resolve: resolver({ gemini: ['a'], groq: ['b'] }), fetchImpl: f2, state: blankState() }),
    (e) => e.routed && /hiçbir hedef yanıt vermedi/.test(e.message) && /gemini · m: HTTP 429, kota/.test(e.message) && /openai · m: anahtar yok/.test(e.message));
  assert.match(failText([]), /kullanılabilir hedef yok/);
  const ac = new AbortController(); ac.abort();
  await assert.rejects(tryTargets({ targets: [T('gemini')], body: { messages: [] }, resolve: resolver({ gemini: ['a'] }), fetchImpl: f, state: blankState(), signal: ac.signal }), (e) => e.name === 'AbortError');
});

test('kurul (fusion): hepsine sorar, hakem birleştirir; boru hattı: her adım öncekinin taslağını düzeltir', async () => {
  const st = blankState();
  const f = fakeFetch({
    a: (b) => [200, b.messages.at(-1).content.startsWith('Aşağıda aynı soruya') ? 'birleşik cevap' : 'A cevabı'],
    b: [[200, 'B cevabı']], c: [[503, 'yok']],
  });
  const combos = [{ name: 'k', strategy: 'fusion', targets: [T('a'), T('b'), T('c')] }];
  const plan = planRoute({ route: 'k', combos, state: st });
  const r = await routeChat({ plan, body: { messages: [{ role: 'user', content: 'soru' }], stream: true }, resolve: resolver({ a: ['1'], b: ['2'], c: ['3'] }), fetchImpl: f, state: st });
  assert.equal(await readText(r.res), 'birleşik cevap');
  assert.deepEqual(r.panel.map((x) => x.provider).sort(), ['a', 'b']);
  const judge = f.calls.find((c) => c.body.messages.at(-1).content.startsWith('Aşağıda'));
  assert.match(judge.body.messages.at(-1).content, /A cevabı[\s\S]*B cevabı/); assert.equal(judge.body.stream, true);
  const panelCall = f.calls.find((c) => c.host === 'b'); assert.equal(panelCall.body.stream, false, 'kurul üyeleri akışsız');

  const s2 = blankState();
  const f2 = fakeFetch({ a: [[200, 'taslak']], b: (b) => [200, b.messages.at(-1).content === REFINE && b.messages.at(-2).content === 'taslak' ? 'düzeltilmiş' : '?'] });
  const p2 = planRoute({ route: 'p', combos: [{ name: 'p', strategy: 'pipeline', targets: [T('a'), T('b')] }], state: s2 });
  const r2 = await routeChat({ plan: p2, body: { messages: [{ role: 'user', content: 'soru' }], stream: true }, resolve: resolver({ a: ['1'], b: ['2'] }), fetchImpl: f2, state: s2 });
  assert.equal(await readText(r2.res), 'düzeltilmiş');
  /* son adım düşerse taslak döner */
  const f3 = fakeFetch({ a: [[200, 'taslak']], b: [[500, 'x']] });
  const r3 = await routeChat({ plan: p2, body: { messages: [{ role: 'user', content: 'soru' }], stream: true }, resolve: resolver({ a: ['1'], b: ['2'] }), fetchImpl: f3, state: blankState() });
  assert.equal(await readText(r3.res), 'taslak');
});

test('tasarruf: boşluk, tekrar eden satır, eski uzun mesaj; güçlü kip son 6 mesaj; araç grubu bozulmaz; kısa yanıt', () => {
  const long = 'x'.repeat(5000);
  const msgs = [{ role: 'system', content: 'Sistem   metni\n\n\n\nson' }, { role: 'user', content: 'eski ' + long }, { role: 'assistant', content: 'satır\nsatır\nsatır\nsatır\nbitti' }, { role: 'user', content: 'yeni   soru' }];
  const l = compressMessages(msgs, { level: 'light' });
  assert.equal(l.messages[0].content, 'Sistem metni\n\nson');
  assert.match(l.messages[1].content, /Class tasarruf: \d+ karakter kısaltıldı/);
  assert.equal(l.messages[2].content, 'satır (×4)\nbitti');
  assert.equal(l.messages[3].content, 'yeni soru');
  assert.ok(l.saved > 500 && l.after < l.before);
  assert.equal(compressMessages(msgs).saved, 0, 'kapalıyken dokunmaz');
  const many = [{ role: 'system', content: 's' }];
  for (let i = 0; i < 6; i++) many.push({ role: 'user', content: 'u' + i }, { role: 'assistant', content: 'a' + i });
  many.push({ role: 'user', content: 'son' }, { role: 'assistant', content: '', tool_calls: [{ id: 't', function: { name: 'x', arguments: '{}' } }] }, { role: 'tool', tool_call_id: 't', content: 'sonuç' });
  const s = compressMessages(many, { level: 'strong' });
  assert.equal(s.messages[0].role, 'system');
  assert.equal(s.messages[1].role, 'user', 'kesilen geçmiş kullanıcı mesajıyla başlar');
  assert.ok(s.messages.length <= 8 && s.messages.length < many.length);
  assert.equal(s.messages.at(-1).role, 'tool'); assert.equal(s.messages.at(-2).tool_calls.length, 1);
  const t = compressMessages([{ role: 'user', content: 'soru' }], { terse: true });
  assert.equal(t.messages[0].role, 'system'); assert.match(t.messages[0].content, /Kısa yanıt kipi/);
});

test('kullanım tablosu: başarı oranı, p50/p95, token, maliyet; durum yüklemesi bozuk veriye dayanır', () => {
  const st = loadState({ stats: null, junk: 1 });
  recordSuccess(st, { provider: 'groq', model: 'm', latency: 100 }); recordSuccess(st, { provider: 'groq', model: 'm', latency: 300 });
  recordFailure(st, { provider: 'groq', model: 'm', status: 429 });
  const u = usageRows(st);
  assert.equal(u.rows[0].n, 3); assert.equal(Math.round(u.rows[0].rate * 100), 67); assert.equal(u.rows[0].p50, 100); assert.equal(u.rows[0].p95, 300);
  assert.equal(u.tot.n, 3); assert.equal(u.today.n, 3);
  /* fiyat istekten sonra öğrenildi: rapor bugünkü fiyatla hesaplar ve tahmin diye işaretler */
  recordTokens(st, { provider: 'groq', model: 'm', tin: 1e6, tout: 2e6, cost: null });
  const a = usageRows(st).rows[0]; assert.equal(a.costUnknown, true); assert.equal(a.cost, 0); assert.equal(a.costLater, false);
  const b = usageRows(st, { 'groq/m': { in: 0.5, out: 1 } }).rows[0]; assert.equal(b.costUnknown, false); assert.equal(b.costLater, true); assert.equal(b.cost, 2.5);
  assert.equal(usageRows(st, { 'groq/m': { in: 0.5, out: 1 } }).tot.cost, 2.5);
});

test('sohbet: yönlendirici cümleleri', () => {
  const I = (t, o) => routerIntent(t, o);
  assert.deepEqual(I('yönlendirici kur'), { kind: 'setup' });
  assert.deepEqual(I('Yönlendirici'), { kind: 'setup' });
  assert.deepEqual(I('akıllı yönlendirmeyi aç'), { kind: 'setup' });
  assert.deepEqual(I('omniroute özelliklerini class içinde aç'), { kind: 'setup' });
  assert.equal(I('yönlendirici nedir'), null);
  assert.deepEqual(I('yönlendiriciyi kapat'), { kind: 'off' });
  assert.deepEqual(I('yönlendirici durumu'), { kind: 'status' });
  assert.deepEqual(I('yönlendiriciyi auto/fast yap'), { kind: 'use', route: 'auto/fast' });
  assert.deepEqual(I('yönlendiriciyi ucuz yap'), { kind: 'use', route: 'auto/cheap' });
  assert.deepEqual(I('auto/cheap', { on: true }), { kind: 'use', route: 'auto/cheap' });
  assert.equal(I('auto/cheap'), null, 'kapalıyken kısa rota adı sohbete gider');
  assert.deepEqual(I('kullanım raporu'), { kind: 'usage' });
  assert.deepEqual(I('ne kadar harcadım?'), { kind: 'usage' });
  assert.deepEqual(I('token istatistikleri'), { kind: 'usage' });
  assert.deepEqual(I('sağlayıcıları dene'), { kind: 'health' });
  assert.deepEqual(I('token tasarrufu'), { kind: 'save', level: '' });
  assert.deepEqual(I('tasarruf modunu güçlü yap'), { kind: 'save', level: 'strong' });
  assert.deepEqual(I('tasarrufu kapat'), { kind: 'save', level: 'off' });
  assert.deepEqual(I('kısa yanıt kipini aç'), { kind: 'terse', on: true });
  assert.deepEqual(I('kısa yanıt kapat'), { kind: 'terse', on: false });
  assert.deepEqual(I('yeni zincir oluştur'), { kind: 'combo-new' });
  assert.deepEqual(I('kombo kur'), { kind: 'combo-new' });
  assert.equal(I('dna zinciri oluştur'), null);
  const combos = [{ name: 'Hızlı' }];
  assert.deepEqual(I('hızlı zincirini sil', { combos }), { kind: 'combo-del', name: 'Hızlı' });
  assert.deepEqual(I('zincir sil hızlı', { combos }), { kind: 'combo-del', name: 'Hızlı' });
  assert.deepEqual(I('hızlı zincirini kullan', { combos }), { kind: 'use', route: 'Hızlı' });
  assert.deepEqual(I('hızlı zincirini düzenle', { combos }), { kind: 'combo-edit', name: 'Hızlı' });
  assert.deepEqual(I('zincirlerim'), { kind: 'combos' });
  assert.deepEqual(I('groq için yedek anahtar ekle'), { kind: 'key-add', provider: 'groq' });
  assert.deepEqual(I('ikinci anahtar ekle'), { kind: 'key-add', provider: '' });
  assert.deepEqual(I('yönlendiriciyi sıfırla'), { kind: 'reset', what: 'health' });
  assert.deepEqual(I('kullanımı sıfırla'), { kind: 'reset', what: 'stats' });
  assert.deepEqual(I('fiyat gpt-4o-mini 0.15 0,6'), { kind: 'price', model: 'gpt-4o-mini', in: 0.15, out: 0.6 });
  assert.deepEqual(I('fiyatları güncelle'), { kind: 'prices', refresh: true });
  for (const no of ['merhaba', 'godmode aç', 'modeli gpt-4o yap', 'bugün hava nasıl', 'zincir nedir', 'kullanım', 'omniroute kur', 'sağlayıcıyı groq yap'])
    assert.equal(I(no, { on: true }), null, no);
});

test('zincir hedefleri yazıyla: numara, ad, sağlayıcı/model', () => {
  const opts = [T('gemini', 'g1'), T('groq', 'l8'), T('openrouter', 'x:free')];
  const P = ['gemini', 'groq', 'openrouter', 'openai', 'ollama'];
  assert.deepEqual(parseTargets('3 1', opts, P), [T('openrouter', 'x:free'), T('gemini', 'g1')]);
  assert.deepEqual(parseTargets('groq, gemini ve 2', opts, P), [T('groq', 'l8'), T('gemini', 'g1')]);
  assert.deepEqual(parseTargets('groq/llama-3.3-70b-versatile openrouter/google/gemma-3-4b-it:free', opts, P), [T('groq', 'llama-3.3-70b-versatile'), T('openrouter', 'google/gemma-3-4b-it:free')]);
  assert.deepEqual(parseTargets('ollama', opts, P), [T('ollama', '')]);
  assert.deepEqual(parseTargets('bilmem', opts, P), []);
});
