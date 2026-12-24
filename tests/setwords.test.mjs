/* Kart beklerken yazılan sorular ve "ses nedir?", "modeli sen seç" gibi cümleler ayar sanılmaz (onboard.js matchOption / providerFrom, chatcmd.js parseSettingCommand). */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as O from '../docs/onboard.js';
import { parseSettingCommand as P } from '../docs/chatcmd.js';

const v = (step, s) => O.matchOption(step, s)?.v ?? null;

test('kurulum sorusu beklerken soru ya da başka konu seçenek sayılmaz', () => {
  for (const s of ['siyah delik nedir?', 'siyah delik', 'gece neden karanlık olur', 'koyu çay mı açık çay mı', 'güneş sistemi', 'gece modu göze iyi gelir mi', 'beyaz eşya önerisi ver', 'ilk insan', 'ikinci abdülhamid', 'sistem yaklaşımı nedir']) assert.equal(v('theme', s), null, s);
  for (const s of ['dünyanın en büyük gölü hangisi?', 'dünyanın en büyük gölü', 'en büyük asal sayı', 'büyük patlama', 'normal dağılım', 'küçük prens özeti', 'ortalama nasıl bulunur']) assert.equal(v('zoom', s), null, s);
  for (const s of ['gemini mi chatgpt mi daha iyi?', 'chatgpt kim kurdu', 'api nedir', 'google gemini haberleri', 'telefonda pil neden çabuk biter', 'sunucu ne demek']) assert.equal(v('engine', s), null, s);
  for (const s of ['dolar kur', 'türkiye ne zaman kuruldu', 'yok artık daha neler', 'sonra ne oldu']) assert.equal(v('install', s), null, s);
});

test('gerçek cevaplar eskisi gibi anlaşılır', () => {
  const ok = { theme: [['koyu olsun', 'dark'], ['karanlık tema istiyorum', 'dark'], ['siyah renk lütfen', 'dark'], ['ikinci seçenek', 'light'], ['ikincisi olsun', 'light'], ['2', 'light'], ['açık temayı kullan', 'light'], ['cihaz ayarı', 'system'], ['cihazın ayarına göre olsun', 'system']],
    zoom: [['yazılar büyük olsun', 1.1], ['biraz büyük', 1.1], ['en büyük olsun', 1.2], ['normal boyut', 1], ['küçük harfler', 0.9]],
    install: [['evet kur', 'yes'], ['tamam kuralım', 'yes'], ['hayır istemiyorum', 'no'], ['şu an istemiyorum teşekkürler', 'no'], ['sonra bakarız', 'no']],
    engine: [['gemma 3 1b indir', 'device'], ['telefonumda çalışsın', 'device'], ['gemini anahtarım var', 'api'], ['çevrimiçi gemini', 'api'], ["gemini'yi kullanacağım", 'api'], ['yerel sunucu olsun', 'server'], ['şimdi değil', 'later']] };
  for (const [step, xs] of Object.entries(ok)) for (const [s, want] of xs) assert.equal(v(step, s), want, s);
});

test('sağlayıcı kartı: soru ve başka konu sağlayıcı seçmez, ad seçer', () => {
  for (const s of ['google ne zaman kuruldu?', 'bana başka bir örnek ver', 'google haritalar', 'gemini burcu özellikleri', 'chatgpt ile ödev yapılır mı', 'başka ne biliyorsun']) assert.equal(O.providerFrom(s), '', s);
  for (const [s, id] of [['ChatGPT olsun', 'openai'], ['open ai', 'openai'], ["Gemini'yi seç", 'gemini'], ['google ai studio', 'gemini'], ['çevrimiçi gemini', 'gemini'], ["groq'a geç", 'groq'], ['başka bir sağlayıcı', 'other'], ['lm studio kullanalım', 'lmstudio'], ['gpt 4o', 'openai']]) assert.equal(O.providerFrom(s), id, s);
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
  assert.deepEqual(P('model: gpt-4o-mini.'), { op: 'model', model: 'gpt-4o-mini' });
  assert.deepEqual(P('görsel modeli gemini-3.1-flash-image'), { op: 'imageModel', model: 'gemini-3.1-flash-image' });
  assert.deepEqual(P('ses modelini kapat'), { op: 'media', kind: 'tts', model: '' });
  assert.deepEqual(P('hangi modeli kullanıyorum?'), { op: 'show' });
});
