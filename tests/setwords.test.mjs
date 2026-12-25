/* Kart beklerken yazılan sorular ve "ses nedir?", "modeli sen seç" gibi cümleler ayar sanılmaz (onboard.js matchOption / providerFrom, chatcmd.js parseSettingCommand). */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as O from '../docs/onboard.js';
import { parseSettingCommand as P } from '../docs/chatcmd.js';

const v = (step, s) => O.matchOption(step, s)?.v ?? null;

test('kurulum sorusu beklerken soru ya da başka konu seçenek sayılmaz', () => {
  for (const s of ['siyah delik nedir?', 'siyah delik', 'güneş sistemi', 'ilk insan', 'ikinci abdülhamid', 'sistem yaklaşımı nedir', 'en iyi model hangisi?', 'modeller arasındaki fark', 'başka ne biliyorsun', 'bana başka bir örnek ver', 'evet mi hayır mı', 'tamam mı devam mı', 'indirim ne zaman', 'müzik indir', 'başlangıç seviyesi matematik']) assert.equal(v('model', s), null, s);
  for (const s of ['gemini mi chatgpt mi daha iyi?', 'chatgpt kim kurdu', 'ollama nedir', 'ollama kim yaptı', 'google gemini haberleri', 'telefonda pil neden çabuk biter', 'bilgisayarımdaki virüs', 'sunucu ne demek']) assert.equal(v('model', s), null, s);
  for (const s of ['dolar kur', 'türkiye ne zaman kuruldu', 'yok artık daha neler', 'sonra ne oldu']) assert.equal(v('install', s), null, s);
});

test('gerçek cevaplar eskisi gibi anlaşılır', () => {
  const ok = { model: [['tamam indir lütfen', 'get'], ['evet indir', 'get'], ['bu modeli indir', 'get'], ['hadi başla', 'get'], ['ikinci seçenek', 'pick'], ['ikincisi olsun', 'pick'], ['2', 'pick'], ['farklı bir model olsun', 'pick'], ['yerel sunucu olsun', 'server'], ["ollama'yı kullanacağım", 'server'], ['bilgisayarımdaki lm studio', 'server'], ['şimdi değil', 'later'], ['şu an istemiyorum teşekkürler', 'later'], ['sonra bakarız', 'later']],
    install: [['evet kur', 'yes'], ['tamam kuralım', 'yes'], ['hayır istemiyorum', 'no'], ['şu an istemiyorum teşekkürler', 'no'], ['sonra bakarız', 'no']] };
  for (const [step, xs] of Object.entries(ok)) for (const [s, want] of xs) assert.equal(v(step, s), want, s);
});

test('sunucu kartı: soru ve başka konu sunucu seçmez, ad seçer; çevrimiçi servisler listede yok', () => {
  for (const s of ['google ne zaman kuruldu?', 'bana başka bir örnek ver', 'google haritalar', 'gemini burcu özellikleri', 'chatgpt ile ödev yapılır mı', 'başka ne biliyorsun', 'ollama güvenli mi', 'lm studio nasıl kurulur']) assert.equal(O.providerFrom(s), '', s);
  for (const s of ['ChatGPT olsun', 'open ai', "Gemini'yi seç", 'google ai studio', 'çevrimiçi gemini', "groq'a geç", 'gpt 4o']) assert.equal(O.providerFrom(s), '', s);
  for (const [s, id] of [['ollama olsun', 'ollama'], ["Ollama'yı seç", 'ollama'], ['yerel ollama', 'ollama'], ['bilgisayarımdaki lm studio', 'lmstudio'], ['lm studio kullanalım', 'lmstudio'], ['başka bir sunucu', 'other'], ['başka bir adres', 'other']]) assert.equal(O.providerFrom(s), id, s);
});

test('sorular ve sıradan sözler model ya da ses adı olmaz', () => {
  for (const s of ['ses nedir?', 'ses dalgaları', 'ses gelmiyor', 'sesi güzel', 'sesi güzel olsun', 'görsel modeli hangisi?', 'ses modeli ne', 'ses modeli yok', 'model nedir?', 'sesi kapat', 'ikinci ses nerede', 'modeli hangisi yap?']) assert.equal(P(s), null, s);
});

test('“seç / değiştir” seçim kartını açar, “sen seç” önerileni seçer', () => {
  for (const s of ['modeli hızlı olsun', 'modeli başka yap', 'modeli yeniden seç']) assert.deepEqual(P(s), { op: 'pickModel', cat: 'chat' }, s);
  for (const s of ['görsel modeli seç', 'görsel modelini değiştir', 'görsel modelini göster']) assert.deepEqual(P(s), { op: 'pickModel', cat: 'image' }, s);
  for (const s of ['ses modelini değiştir', 'ses modeli seç', 'yazıya dök modelini değiştir']) assert.deepEqual(P(s), { op: 'pickModel', cat: 'audio' }, s);
  for (const s of ['modeli sen seç', 'modelimi sen seç', 'modeli önerilen yap']) assert.deepEqual(P(s), { op: 'pickModel', cat: 'chat', auto: true }, s);
});

test('gerçek adlar ve kapatma çalışmayı sürdürür', () => {
  assert.deepEqual(P('sesi nova yap'), { op: 'media', kind: 'voice', model: 'nova' });
  assert.deepEqual(P('ses: Kore'), { op: 'media', kind: 'voice', model: 'Kore' });
  assert.deepEqual(P('ses nova'), { op: 'media', kind: 'voice', model: 'nova' });
  assert.deepEqual(P('modeli mistral yap'), { op: 'model', model: 'mistral' });
  assert.deepEqual(P('model: qwen3:4b.'), { op: 'model', model: 'qwen3:4b' });
  assert.deepEqual(P('görsel modeli flux-schnell'), { op: 'imageModel', model: 'flux-schnell' });
  assert.deepEqual(P('ses modelini kapat'), { op: 'media', kind: 'tts', model: '' });
  assert.deepEqual(P('hangi modeli kullanıyorum?'), { op: 'show' });
});
