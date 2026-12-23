import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explainError, errorKind, errorMarkdown, serviceName } from '../docs/errtext.js';

const gem = { kind: 'openai', provider: 'gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash-lite' };
const visible = (x) => `${x.title} ${x.fix}`;

test('sohbette ham İngilizce hata yerine ne olduğu + ne yapılacağı (Türkçe)', () => {
  const key = explainError({ status: 400, message: 'API key not valid. Please pass a valid API key.' }, gem);
  assert.equal(key.kind, 'key');
  assert.equal(key.title, 'Gemini anahtarı geçersiz, eksik ya da süresi dolmuş.');
  assert.match(key.fix, /“gemini anahtarımı kaydet”/); assert.match(key.fix, /aistudio\.google\.com\/apikey/);
  assert.match(key.detail, /HTTP 400 · API key not valid/, 'ham mesaj ayrıntıda kalır');

  const quota = explainError({ status: 429, message: 'You exceeded your current quota, please check your plan and billing details.' }, gem);
  assert.equal(quota.kind, 'quota'); assert.match(quota.title, /Gemini kullanım sınırı doldu/); assert.match(quota.fix, /sağlayıcı seç/);

  const model = explainError({ status: 404, message: 'models/gemini-3.5-flash-lite is not found for API version v1beta', model: 'gemini-3.5-flash-lite', fallback: 'gemini-3.8-flash' }, { ...gem, fallback: 'gemini-3.8-flash' });
  assert.equal(model.kind, 'model'); assert.match(model.title, /“gemini-3\.5-flash-lite” ve yedek “gemini-3\.8-flash” modelleri Gemini tarafında bulunamadı/);
  assert.match(model.fix, /modelleri listele/);

  const net = explainError(new TypeError('Failed to fetch'), gem);
  assert.equal(net.kind, 'network'); assert.equal(net.title, 'Gemini ile bağlantı kurulamadı.'); assert.match(net.fix, /İnternet bağlantını/);

  const ollama = explainError(new TypeError('Failed to fetch'), { kind: 'openai', provider: 'ollama', base: 'http://localhost:11434/v1' });
  assert.equal(ollama.title, 'Ollama kapalı ya da ulaşılamıyor.');

  const srv = explainError({ status: 404, message: 'HTTP 404: <!DOCTYPE html>' }, { kind: 'server' });
  assert.equal(srv.kind, 'local', 'GitHub Pages’te yerel sunucu yok: "model bulunamadı" denmez');

  for (const x of [key, quota, model, net, srv]) {
    assert.doesNotMatch(visible(x), /HTTP|\b[45]\d\d\b|API key|Failed to fetch|not found/i, `görünen metinde kod ya da İngilizce yok: ${visible(x)}`);
  }
});

test('hata türleri: sağlayıcıların gerçek mesajları', () => {
  const k = (status, message, code) => errorKind({ status, message, code });
  assert.equal(k(401, 'Incorrect API key provided'), 'key');
  assert.equal(k(401, 'No auth credentials found'), 'key');
  assert.equal(k(0, '', 'MISSING_API_KEY'), 'key');
  assert.equal(k(402, 'This request requires more credits'), 'credit');
  assert.equal(k(429, 'Rate limit reached for model'), 'quota');
  assert.equal(k(0, 'kota', 'QUOTA_EXCEEDED'), 'quota');
  assert.equal(k(400, 'User location is not supported for the API use.'), 'region');
  assert.equal(k(403, 'Permission denied'), 'perm');
  assert.equal(k(400, "This model's maximum context length is 8192 tokens"), 'long');
  /* tarayıcıdaki yerel modelin (wllama / llama.cpp) bağlam taşması: gerçek çalıştırıcının verdiği metin */
  assert.equal(k(0, 'request (2643 tokens) exceeds the available context size (2048 tokens), try increasing it'), 'long');
  assert.equal(k(400, 'the request exceeds the context window', 'exceed_context_size_error'), 'long');
  assert.match(explainError({ message: 'request (2643 tokens) exceeds the available context size (2048 tokens), try increasing it' }, { kind: 'wllama' }).fix, /Soruyu kısalt ya da Kaynaklar’dan daha az kaynak seç/);
  assert.equal(k(503, 'The model is overloaded. Please try again later.'), 'server');
  assert.equal(k(0, 'Sunucuya ulaşılamadı', 'GATEWAY_OFFLINE'), 'local');
  assert.equal(k(400, 'Invalid value at messages[0]'), 'badreq');
  assert.equal(k(0, 'NetworkError when attempting to fetch resource.'), 'network');
  assert.equal(k(0, 'Model yüklü değil. Model seç → Yükle (ya da Demo kipini dene).'), 'plain', 'zaten Türkçe mesaj olduğu gibi kalır');
  assert.equal(errorKind({ name: 'AbortError', message: 'aborted' }), 'aborted');
});

test('zaten Türkçe mesaj aynen kalır; ayrıntı eklenmez', () => {
  const x = explainError(new Error('Model yüklü değil. Model seç → Yükle (ya da Demo kipini dene).'), { kind: 'wllama' });
  assert.equal(x.title, 'Model yüklü değil. Model seç → Yükle (ya da Demo kipini dene).'); assert.equal(x.detail, '');
  assert.equal(errorMarkdown(x), '**Model yüklü değil. Model seç → Yükle (ya da Demo kipini dene).**');
});

test('teknik ayrıntıda anahtar görünmez', () => {
  const x = explainError({ status: 400, message: 'bad key AIzaSyA1234567890abcdefghijklmnopqrstu at https://x.test/v1?key=SECRET123&alt=sse; Bearer sk-proj-abcdefghijklmnop1234' }, gem);
  assert.doesNotMatch(x.detail, /AIzaSy|SECRET123|sk-proj/);
  assert.match(x.detail, /\[gizli\]/); assert.match(x.detail, /\?key=\[gizli\]&alt=sse/);
});

test('GodMode: çözüm "godmode modelleri" ile; servis adı karttan gelir', () => {
  const x = explainError({ status: 429, message: 'quota' }, { provider: 'groq', who: 'Groq · sunucu', godmode: true });
  assert.equal(x.title, 'Groq · sunucu kullanım sınırı doldu.'); assert.match(x.fix, /godmode modelleri/);
  assert.equal(serviceName({ provider: 'ollama' }), 'Ollama'); assert.equal(serviceName({ kind: 'wllama' }), 'Tarayıcıdaki model');
  assert.equal(serviceName({ base: 'https://api.example.org/v1' }), 'api.example.org');
});
