/* Hata metinleri (docs/errtext.js): ham İngilizce sunucu mesajı yerine ne olduğu + ne yapılacağı; ham mesaj katlı ayrıntıda, anahtar hiçbir yerde */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explainError, errorKind, errorMarkdown, serviceName, hide } from '../docs/errtext.js';

const olm = { kind: 'openai', provider: 'ollama', base: 'http://localhost:11434/v1', model: 'gemma3:1b' };
const visible = (x) => `${x.title} ${x.fix}`;

test('sohbette ham İngilizce hata yerine ne olduğu + ne yapılacağı (Türkçe)', () => {
  const key = explainError({ status: 401, message: 'Unauthorized: invalid api key' }, olm);
  assert.equal(key.kind, 'key');
  assert.equal(key.title, 'Ollama anahtarı eksik ya da yanlış.');
  assert.match(key.fix, /“sunucu anahtarı kaydet”/);
  assert.match(key.detail, /HTTP 401 · Unauthorized: invalid api key/, 'ham mesaj ayrıntıda kalır');

  const busy = explainError({ status: 429, message: 'server busy, please try again. maximum pending requests exceeded' }, olm);
  assert.equal(busy.kind, 'busy'); assert.equal(busy.title, 'Ollama şu an meşgul.'); assert.match(busy.fix, /Biraz bekleyip yeniden dene/);

  const model = explainError({ status: 404, message: 'model "gemma3:1b" not found, try pulling it first' }, olm);
  assert.equal(model.kind, 'model'); assert.equal(model.title, '“gemma3:1b” modeli Ollama tarafında bulunamadı.');
  assert.match(model.fix, /“modelleri listele”/);

  const net = explainError(new TypeError('Failed to fetch'), olm);
  assert.equal(net.kind, 'network'); assert.equal(net.title, 'Ollama kapalı ya da ulaşılamıyor.'); assert.match(net.fix, /OLLAMA_ORIGINS/); assert.match(net.fix, /“sunucu seç”/);
  /* adı kayıtlı olmayan sunucu kapı numarasından tanınır */
  const lm = explainError(new TypeError('Failed to fetch'), { kind: 'openai', base: 'http://localhost:1234/v1' });
  assert.equal(lm.title, 'LM Studio kapalı ya da ulaşılamıyor.'); assert.match(lm.fix, /CORS/);
  const lan = explainError(new TypeError('Failed to fetch'), { kind: 'openai', base: 'http://192.168.1.5:8080/v1' });
  assert.equal(lan.title, 'Yerel sunucu kapalı ya da ulaşılamıyor.'); assert.match(lan.fix, /“sunucu seç”/);
  const off = explainError(new TypeError('Failed to fetch'), { kind: 'wllama' });
  assert.equal(off.title, 'Bağlantı kurulamadı.', 'tarayıcıdaki modelde sunucudan söz edilmez'); assert.match(off.fix, /İnternet bağlantını/);

  const down = explainError({ status: 503, message: 'overloaded' }, olm);
  assert.equal(down.kind, 'server'); assert.equal(down.title, 'Ollama şu an yanıt veremiyor.');

  const srv = explainError({ status: 404, message: 'HTTP 404: <!DOCTYPE html>' }, { kind: 'server' });
  assert.equal(srv.kind, 'local', 'GitHub Pages’te Class sunucusu yok: "model bulunamadı" denmez'); assert.equal(srv.title, 'Class sunucusu çalışmıyor.');

  for (const x of [key, busy, model, net, lm, lan, off, down, srv]) {
    assert.doesNotMatch(visible(x), /HTTP|\b[45]\d\d\b|API key|Failed to fetch|not found/i, `görünen metinde kod ya da İngilizce yok: ${visible(x)}`);
    assert.doesNotMatch(visible(x), /sağlayıcı|kota|çevrimiçi/i, `kalkan özelliklerden söz edilmez: ${visible(x)}`);
  }
});

test('yerel olmayan adres ya da internette çalışan model: istek gönderilmedi denir, ne yapılacağı bir kez yazılır', () => {
  const far = explainError(Object.assign(new Error('Class yalnız yerel modelle çalışıyor: bu adres internette, istek gönderilmedi.'), { code: 'NOT_LOCAL' }), olm);
  assert.equal(far.kind, 'far'); assert.match(far.title, /istek gönderilmedi/); assert.match(far.fix, /“model seç”/); assert.equal(far.detail, '');
  const own = explainError(Object.assign(new Error('Class yalnız yerel modelle çalışıyor: sunucuda internette çalışan bir model seçili, istek gönderilmedi. “model seç” yazıp yerel bir model seç.'), { code: 'NOT_LOCAL' }), { kind: 'server' });
  assert.equal(own.kind, 'far', 'Class sunucusunda da "sunucu çalışmıyor" denmez'); assert.equal(own.fix, ''); assert.equal(visible(own).split('“model seç”').length, 2);
});

test('hata türleri: sunucuların gerçek mesajları', () => {
  const k = (status, message, code) => errorKind({ status, message, code });
  assert.equal(k(401, 'Incorrect API key provided'), 'key');
  assert.equal(k(401, 'No auth credentials found'), 'key');
  assert.equal(k(403, 'Permission denied'), 'key');
  assert.equal(k(0, '', 'MISSING_API_KEY'), 'key');
  assert.equal(k(429, 'Rate limit reached for model'), 'busy');
  assert.equal(k(0, 'kota', 'QUOTA_EXCEEDED'), 'busy');
  assert.equal(k(503, 'loading model'), 'busy', 'llama-server modeli yüklerken');
  assert.equal(k(400, "This model's maximum context length is 8192 tokens"), 'long');
  /* tarayıcıdaki yerel modelin (wllama / llama.cpp) bağlam taşması: gerçek çalıştırıcının verdiği metin */
  assert.equal(k(0, 'request (2643 tokens) exceeds the available context size (2048 tokens), try increasing it'), 'long');
  assert.equal(k(400, 'the request exceeds the context window', 'exceed_context_size_error'), 'long');
  assert.match(explainError({ message: 'request (2643 tokens) exceeds the available context size (2048 tokens), try increasing it' }, { kind: 'wllama' }).fix, /Soruyu kısalt ya da Kaynaklar’dan daha az kaynak seç/);
  assert.equal(k(503, 'The model is overloaded. Please try again later.'), 'server');
  assert.equal(k(0, 'Sunucuya ulaşılamadı', 'GATEWAY_OFFLINE'), 'local');
  assert.equal(k(0, 'Class yalnız yerel modelle çalışıyor: bu adres internette, istek gönderilmedi.', 'NOT_LOCAL'), 'far');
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

test('teknik ayrıntıda anahtar görünmez: bilinen biçimler, adresteki key= ve sunucunun kısa anahtarı', () => {
  const x = explainError({ status: 400, message: 'bad key AIzaSyA1234567890abcdefghijklmnopqrstu at https://x.test/v1?key=SECRET123&alt=sse; Bearer sk-proj-abcdefghijklmnop1234; ev-anahtari-7' }, { ...olm, key: 'ev-anahtari-7' });
  assert.doesNotMatch(x.detail, /AIzaSy|SECRET123|sk-proj|ev-anahtari-7/);
  for (const k of ['sk-lm-fuA8a3yg:u01ctkW1DlIF4IB0EGlH', 'AQ.Ab8RN6KxY_z0abcdefghijkl', 'ghp_16C7e42F292c6912E7710c838347Ae178B4a']) assert.equal(hide(`bad key ${k}`), 'bad key [gizli]', k);
  assert.equal(hide('invalid key: evdeki-sunucu42', 'evdeki-sunucu42'), 'invalid key: [gizli]', 'sunucu anahtarı yankılarsa');
  assert.match(x.detail, /\[gizli\]/); assert.match(x.detail, /\?key=\[gizli\]&alt=sse/);
  assert.match(explainError({ status: 500, message: 'model runner has unexpectedly stopped' }, { ...olm, key: '' }).detail, /model runner has unexpectedly stopped/, 'anahtar yokken mesaj bozulmaz');
});

test('GodMode: çözüm "godmode modelleri" ile; servis adı karttan gelir', () => {
  const x = explainError({ status: 429, message: 'busy' }, { provider: 'ollama', who: 'Ollama · sunucu', godmode: true });
  assert.equal(x.title, 'Ollama · sunucu şu an meşgul.'); assert.match(x.fix, /godmode modelleri/);
  assert.equal(serviceName({ provider: 'ollama' }), 'Ollama'); assert.equal(serviceName({ kind: 'wllama' }), 'Tarayıcıdaki model'); assert.equal(serviceName({ kind: 'server' }), 'Class sunucusu');
  assert.equal(serviceName({ base: 'http://192.168.1.5:8080/v1' }), 'Yerel sunucu'); assert.equal(serviceName({}), 'Model');
});

test('GodMode, Class sunucusunun sorduğu yerel sunucu: tarayıcı izni (CORS) ve "sunucu seç" önerilmez', () => {
  const gw = { kind: 'gateway', provider: 'ollama', who: 'Ollama · sunucu', model: 'gemma3:1b', godmode: true };
  const net = explainError({ code: 'NETWORK_ERROR', message: 'Ollama sunucusuna ulaşılamadı: ECONNREFUSED.' }, gw);
  assert.equal(net.title, 'Ollama · sunucu kapalı ya da ulaşılamıyor.'); assert.match(net.fix, /^Programın bilgisayarında açık olduğuna bak, sonra yeniden dene\. Bu modeli çıkarmak için/);
  const model = explainError({ code: 'UPSTREAM_ERROR', message: 'Ollama "gemma3:1b" modelini bulamadı (HTTP 404). Modeli yükleyin ya da adını denetleyin.' }, gw);
  assert.equal(model.kind, 'model'); assert.match(model.fix, /^Modeli o programda indir, sonra yeniden dene\./);
  const key = explainError({ code: 'AUTH_ERROR', message: 'Ollama anahtarı kabul etmedi (HTTP 401).' }, gw);
  assert.equal(key.fix, 'Bu modeli çıkarmak için “godmode modelleri: …” yaz.');
  assert.equal(explainError({ code: 'ABORTED', message: 'Durduruldu.' }, gw).fix, '');
  for (const x of [net, model, key]) assert.doesNotMatch(visible(x), /CORS|ORIGINS|sunucu seç|modelleri listele|HTTP/, visible(x));
});
