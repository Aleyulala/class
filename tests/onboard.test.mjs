/* İlk açılış soruları: yazılan cevabın doğru seçeneğe gitmesi (docs/onboard.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, numberOf, matchOption, isSkip, isFinish, providerFrom, pickByText, searchWords, hasWords } from '../docs/onboard.js';

const v = (step, t) => matchOption(step, t)?.v ?? null;

test('fold: Türkçe harfler, büyük harf, noktalama', () => {
  assert.equal(fold('  ÇOK Büyük!! '), 'cok buyuk');
  assert.equal(fold('Açık'), 'acik');
  assert.equal(fold('IŞIK İnce'), 'isik ince');
  assert.equal(fold('gemma-3-270m-it-Q4_K_M.gguf'), 'gemma 3 270m it q4 k m gguf');
  assert.equal(fold('2.'), '2');
});

test('numara: rakam ya da sıra sözcüğü; başka sayı yok', () => {
  for (const [t, n] of [['2', 2], ['2.', 2], ['#3', 3], [' 1 ', 1], ['ikinci', 2], ['ikincisi', 2], ['ilki', 1], ['üçüncü olsun', 3]]) assert.equal(numberOf(t), n, t);
  for (const t of ['bir model', 'gemma 3', '2 tane model indir', '']) assert.equal(numberOf(t), 0, t);
});

test('tema', () => {
  for (const t of ['koyu', 'Koyu olsun', 'karanlık', 'koyuyu seç', 'gece modu', 'DARK', '1']) assert.equal(v('theme', t), 'dark', t);
  for (const t of ['açık', 'acik', 'aydınlık olsun', 'beyaz', '2']) assert.equal(v('theme', t), 'light', t);
  for (const t of ['cihaz', 'cihazın ayarı', 'sistem', 'otomatik', '3']) assert.equal(v('theme', t), 'system', t);
  for (const t of ['bilmiyorum', 'fotosentez nedir', '4', 'koyu mu açık mı', '']) assert.equal(v('theme', t), null, t);
});

test('yazı boyutu: "çok büyük" "büyük"ten önce gelir', () => {
  assert.equal(v('zoom', 'büyük'), 1.1);
  assert.equal(v('zoom', 'büyük olsun'), 1.1);
  assert.equal(v('zoom', 'çok büyük'), 1.2);
  assert.equal(v('zoom', 'en büyük'), 1.2);
  assert.equal(v('zoom', 'küçük'), 0.9);
  assert.equal(v('zoom', 'normal kalsın'), 1);
  assert.equal(v('zoom', '4'), 1.2);
  assert.equal(v('zoom', 'büyük mü küçük mü'), null, 'iki seçenek: belirsiz');
});

test('kurulum: olumsuz ek "kur"a gitmez', () => {
  for (const t of ['kur', 'evet', 'tamam', 'kuralım', 'uygulama olarak kur']) assert.equal(v('install', t), 'yes', t);
  for (const t of ['hayır', 'şimdi değil', 'kurma', 'yükleme', 'sonra', 'gerek yok']) assert.equal(v('install', t), 'no', t);
});

test('motor: cihazda / çevrimiçi / yerel sunucu / sonra', () => {
  for (const t of ['bu cihazda', 'tarayıcıda', 'telefonumda', 'internetsiz', 'gemma indir', '1']) assert.equal(v('engine', t), 'device', t);
  for (const t of ['çevrimiçi', 'api', 'gemini', 'chatgpt', 'anahtarla', 'ollama', '2']) assert.equal(v('engine', t), 'api', t);
  for (const t of ['yerel sunucu', 'sunucu', 'bilgisayarımdaki sunucu', '3']) assert.equal(v('engine', t), 'server', t);
  for (const t of ['sonra', 'sonra seçerim', 'bilmiyorum', '4']) assert.equal(v('engine', t), 'later', t);
  assert.equal(v('engine', 'Kuantum fiziğini anlatır mısın, kısaca özetle lütfen ve örnek ver'), null, 'uzun soru sohbete gider');
});

test('atla / bitir', () => {
  for (const t of ['atla', 'Geç', 'pas', 'sıradaki']) assert.ok(isSkip(t), t);
  for (const t of ['kurulumu bitir', 'hepsini atla', 'bitir']) assert.ok(isFinish(t), t);
  assert.ok(!isSkip('koyu'));
  assert.ok(!isFinish('bitirme ödevim hakkında'));
});

test('sağlayıcı adı', () => {
  assert.equal(providerFrom('gemini'), 'gemini');
  assert.equal(providerFrom('ChatGPT olsun'), 'openai');
  assert.equal(providerFrom('lm studio'), 'lmstudio');
  assert.equal(providerFrom('openrouter kullan'), 'openrouter');
  assert.equal(providerFrom('başka'), 'other');
  assert.equal(providerFrom('gemini mi openai mı'), '', 'iki sağlayıcı: belirsiz');
  assert.equal(providerFrom('merhaba'), '');
});

test('listeden yazıyla model seçimi', () => {
  const items = [
    { name: 'Gemma 3 270M IT', id: 'gemma-3-270m-it-Q4_K_M.gguf' },
    { name: 'Gemma 3 1B IT', id: 'gemma-3-1b-it-Q4_K_M.gguf' },
    { name: 'Qwen2.5 0.5B Instruct', id: 'qwen2.5-0.5b-instruct-q4_k_m.gguf' },
    { name: 'Gemini ile sohbet', id: 'gemini-3.5-flash-lite' },
  ];
  assert.deepEqual(searchWords('gemma modelini indir'), ['gemma']);
  assert.equal(pickByText(items, 'gemma 270m').item?.name, 'Gemma 3 270M IT');
  assert.equal(pickByText(items, 'Gemma 1B kullan').item?.name, 'Gemma 3 1B IT');
  assert.equal(pickByText(items, 'qwen').item?.name, 'Qwen2.5 0.5B Instruct');
  assert.equal(pickByText(items, 'gemmayı indir').kind, 'many');
  assert.equal(pickByText(items, 'gemma').items.length, 2);
  assert.equal(pickByText(items, 'gemini').item?.id, 'gemini-3.5-flash-lite');
  assert.equal(pickByText(items, 'gemma-3-1b-it-Q4_K_M.gguf').item?.name, 'Gemma 3 1B IT', 'dosya adı');
  assert.equal(pickByText(items, 'mistral').kind, 'none');
  assert.equal(pickByText(items, 'indir').kind, 'none', 'yalnız fiil: arama yok');
});

test('arama kutusu: Türkçe harf ve ek fark etmez, her söz geçmeli', () => {
  assert.equal(hasWords('Gemma 3 270M IT gemma-3-270m-it-Q8_0.gguf', ['gemmayi']), true);
  assert.equal(hasWords('Türkçe seslendirme + Whisper', ['turkce', 'whisper']), true);
  assert.equal(hasWords('Gemini ile görsel', ['gemini', 'sohbet']), false);
  assert.equal(hasWords('Qwen3 0.6B', ['qwen3']), true);
});
