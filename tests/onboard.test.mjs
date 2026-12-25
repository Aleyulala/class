/* İlk açılış kartı, uygulama olarak kur kartı ve sunucu kartı: yazılan cevabın doğru seçeneğe gitmesi (docs/onboard.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, numberOf, matchOption, STEPS, isSkip, isFinish, providerFrom, pickByText, searchWords, hasWords } from '../docs/onboard.js';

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
  for (const t of ['ilk insan', 'ilk çağ', 'birinci selim', 'ikinci mahmut', 'altıncı his', 'yedinci sanat']) assert.equal(numberOf(t), 0, t + ': konu, sıra numarası değil');
  for (const [t, n] of [['ikinci seçenek', 2], ['ikinci model', 2], ['ilk olan', 1], ['ikinciyi seç', 2], ['ilkini aç', 1]]) assert.equal(numberOf(t), n, t);
  assert.equal(numberOf('ikinci defter'), 0); assert.equal(numberOf('ikinci defter', 'Hangi defteri açayım?'), 2, 'kartın sorduğu şey'); assert.equal(numberOf('ilk kaynak', 'Hangi kaynağı sileyim?'), 1); assert.equal(numberOf('ilk çağ', 'Hangi modeli çağırayım?'), 0);
});

test('ilk açılış tek soru sorar: model. Çevrimiçi seçenek yok', () => {
  assert.deepEqual(Object.keys(STEPS), ['model', 'install']);
  assert.deepEqual(STEPS.model.options.map((o) => o.label), ['İndir ve başla', 'Başka model seç', 'Bilgisayarımdaki Ollama / LM Studio', 'Şimdi değil']);
  assert.doesNotMatch(JSON.stringify(STEPS), /gemini|openai|gpt|groq|openrouter|anahtar|api|çevrimiçi/i);
});

test('sana uygun model: indir / başka model / bilgisayarımdaki / şimdi değil', () => {
  for (const t of ['indir', 'İndir ve başla', 'evet', 'tamam indir lütfen', 'olur', 'ok', 'okey', 'tamamdır', 'yükle', 'indirelim', 'onayla', 'hadi başlayalım', 'bunu indir', 'modeli indir', '1', 'ilki']) assert.equal(v('model', t), 'get', t);
  for (const t of ['başka', 'başka model seç', 'model seç', 'model indir', 'diğer modeller', 'farklı bir model', '2', 'ikincisi']) assert.equal(v('model', t), 'pick', t);
  for (const t of ['ollama', "ollama'yı kullan", 'lm studio', 'yerel sunucu', 'bilgisayarımdaki model', '3']) assert.equal(v('model', t), 'server', t);
  for (const t of ['hayır', 'şimdi değil', 'indirme', 'daha sonra', 'gerek yok', 'boş ver', 'olmaz', 'şimdi olmaz', 'sonra indir', 'sonra yükle', 'yükleme', '4']) assert.equal(v('model', t), 'later', t);
});

test('sana uygun model: olumsuz ek "indir"e gitmez; soru, başka konu ve belirsiz cevap hiçbir şey başlatmaz', () => {
  assert.equal(v('model', 'indirme'), 'later', '"indir" sayılıp model inmez');
  for (const t of ['bu dosyayı indir', 'videoyu indir', 'indirim var mı', 'indirmeden olmaz mı', 'indir ama sonra', 'evet hayır', 'ollama mı lm studio mu', 'olur mu öyle şey', 'onaylamıyorum', 'onaylama', 'ilk insan', 'birinci selim', 'model nedir?', 'fotosentez nedir', 'bir model', 'gemini', 'chatgpt', 'bilmiyorum', '5', '']) assert.equal(v('model', t), null, t);
  assert.equal(v('model', 'Kuantum fiziğini anlatır mısın, kısaca özetle lütfen ve örnek ver'), null, 'uzun soru sohbete gider');
});

test('kurulum: olumsuz ek "kur"a gitmez', () => {
  for (const t of ['kur', 'evet', 'tamam', 'kuralım', 'uygulama olarak kur']) assert.equal(v('install', t), 'yes', t);
  for (const t of ['hayır', 'şimdi değil', 'kurma', 'yükleme', 'sonra', 'gerek yok']) assert.equal(v('install', t), 'no', t);
});

test('atla / bitir', () => {
  for (const t of ['atla', 'Geç', 'pas', 'sıradaki']) assert.ok(isSkip(t), t);
  for (const t of ['kurulumu bitir', 'hepsini atla', 'bitir']) assert.ok(isFinish(t), t);
  assert.ok(!isSkip('koyu'));
  assert.ok(!isFinish('bitirme ödevim hakkında'));
});

test('sunucu kartı: Ollama, LM Studio ya da başka bir adres; çevrimiçi servis adı hiçbirini seçmez', () => {
  assert.equal(providerFrom('ollama'), 'ollama');
  assert.equal(providerFrom("ollama'ya bağlan"), 'ollama');
  assert.equal(providerFrom('lm studio'), 'lmstudio');
  for (const t of ['başka', 'başka bir adres', 'kendi sunucum', 'diğer']) assert.equal(providerFrom(t), 'other', t);
  assert.equal(providerFrom('ollama mı lm studio mu'), '', 'iki sunucu: belirsiz');
  for (const t of ['gemini', 'ChatGPT olsun', 'openrouter kullan', 'groq', 'merhaba', 'ollama nedir', '']) assert.equal(providerFrom(t), '', t);
});

test('listeden yazıyla model seçimi', () => {
  const items = [
    { name: 'Gemma 3 270M IT', id: 'gemma-3-270m-it-Q4_K_M.gguf' },
    { name: 'Gemma 3 1B IT', id: 'gemma-3-1b-it-Q4_K_M.gguf' },
    { name: 'Qwen2.5 0.5B Instruct', id: 'qwen2.5-0.5b-instruct-q4_k_m.gguf' },
    { name: 'Llama 3.2 1B Instruct', id: 'llama-3.2-1b-instruct-q4_k_m.gguf' },
  ];
  assert.deepEqual(searchWords('gemma modelini indir'), ['gemma']);
  assert.equal(pickByText(items, 'gemma 270m').item?.name, 'Gemma 3 270M IT');
  assert.equal(pickByText(items, 'Gemma 1B kullan').item?.name, 'Gemma 3 1B IT');
  assert.equal(pickByText(items, 'qwen').item?.name, 'Qwen2.5 0.5B Instruct');
  assert.equal(pickByText(items, 'gemmayı indir').kind, 'many');
  assert.equal(pickByText(items, 'gemma').items.length, 2);
  assert.equal(pickByText(items, 'llama').item?.id, 'llama-3.2-1b-instruct-q4_k_m.gguf');
  assert.equal(pickByText(items, 'gemma-3-1b-it-Q4_K_M.gguf').item?.name, 'Gemma 3 1B IT', 'dosya adı');
  assert.equal(pickByText(items, 'mistral').kind, 'none');
  assert.equal(pickByText(items, 'indir').kind, 'none', 'yalnız fiil: arama yok');
});

test('arama kutusu: Türkçe harf ve ek fark etmez, her söz geçmeli', () => {
  assert.equal(hasWords('Gemma 3 270M IT gemma-3-270m-it-Q8_0.gguf', ['gemmayi']), true);
  assert.equal(hasWords('Türkçe seslendirme + Whisper', ['turkce', 'whisper']), true);
  assert.equal(hasWords('Gemma ile görsel', ['gemma', 'sohbet']), false);
  assert.equal(hasWords('Qwen3 0.6B', ['qwen3']), true);
});
