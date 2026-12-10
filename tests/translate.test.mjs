/* Sohbette yazıyla çeviri (Çeviri ajanı): niyet ayrıştırıcı, dil tahmini, parçalama, model istemi, tarayıcı çevirmeni (taklit), NLLB kodları */
import test from 'node:test';
import assert from 'node:assert/strict';
import { translateIntent as ti, detectLang, chunkText, lineChunks, runChunks, mtMessages, cleanOut, builtinAvail, builtinTranslate, builtinDetect, dative, langName, pairLabel, pickLang, langWord, fold, nllbCode, mtModelCmd, mtFileUrl, MT_MODEL, LANGS } from '../docs/translate-chat.js';
import { agentKind, agentLabel, accusative } from '../docs/chatcmd.js';

const pick = (r) => r && Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && v !== undefined));

test('fold: Türkçe harfler katlanır, uzunluk korunur', () => {
  for (const s of ['İngilizce’ye ÇEVİR', 'IŞIK ığdır', 'Ünlü ŞÖLEN']) assert.equal(fold(s).length, s.length);
  assert.equal(fold('İngilizce’ye ÇEVİR'), "ingilizce'ye cevir");
  assert.equal(fold('IŞIK'), 'isik');
});

test('dil sözcükleri ve hâl ekleri', () => {
  assert.deepEqual(langWord('İngilizceye'), { id: 'en', cs: 'dat' });
  assert.deepEqual(langWord("Türkçe'ye"), { id: 'tr', cs: 'dat' });
  assert.deepEqual(langWord('Almancadan'), { id: 'de', cs: 'abl' });
  assert.deepEqual(langWord('Fransızcada'), { id: 'fr', cs: 'loc' });
  assert.deepEqual(langWord('İngilizcesi'), { id: 'en', cs: 'pos' });
  assert.deepEqual(langWord('Türkmence'), { id: 'tk', cs: 'bare' });
  assert.deepEqual(langWord('english'), { id: 'en', cs: 'bare' });
  assert.equal(langWord('Almanya'), null);
  assert.deepEqual(['en', 'de', 'fr', 'tr', 'ru', 'zh', 'pl', 'ja', 'ko'].map(dative), ['İngilizceye', 'Almancaya', 'Fransızcaya', 'Türkçeye', 'Rusçaya', 'Çinceye', 'Lehçeye', 'Japoncaya', 'Koreceye']);
  assert.equal(langName('pt'), 'Portekizce');
  assert.equal(pairLabel('en', 'tr'), 'İngilizce → Türkçe');
  assert.equal(pairLabel('und', 'tr'), 'Kendiliğinden → Türkçe');
});

test('metin çevirisi: önek, sonda fiil, başta fiil, iki dil', () => {
  const C = [
    ['çevir: Good morning, how are you?', { kind: 'text', text: 'Good morning, how are you?' }],
    ['Çeviri: Hola amigo', { kind: 'text', text: 'Hola amigo' }],
    ['translate: Bonjour', { kind: 'text', text: 'Bonjour' }],
    ['çevir İngilizce: merhaba', { kind: 'text', text: 'merhaba', to: 'en' }],
    ['Merhaba dünya İngilizceye çevir', { kind: 'text', text: 'Merhaba dünya', to: 'en' }],
    ["Merhaba dünya, İngilizce'ye çevirir misin?", { kind: 'text', text: 'Merhaba dünya', to: 'en' }],
    ['Bugün hava çok güzel almancaya cevir', { kind: 'text', text: 'Bugün hava çok güzel', to: 'de' }],
    ['Nasılsın? Fransızcaya çevirebilir misin lütfen', { kind: 'text', text: 'Nasılsın?', to: 'fr' }],
    ['İngilizceden Almancaya çevir: The weather is nice', { kind: 'text', text: 'The weather is nice', from: 'en', to: 'de' }],
    ['İngilizceye çevir: merhaba', { kind: 'text', text: 'merhaba', to: 'en' }],
    ['bu metni Almancaya çevir: Nasılsın?', { kind: 'text', text: 'Nasılsın?', to: 'de' }],
    ['İngilizceye çevir merhaba nasılsın', { kind: 'text', text: 'merhaba nasılsın', to: 'en' }],
    ['"hello world" cümlesini Türkçeye çevir', { kind: 'text', text: 'hello world', to: 'tr' }],
    ['Japoncaya tercüme et: teşekkürler', { kind: 'text', text: 'teşekkürler', to: 'ja' }],
    ['translate to english: merhaba', { kind: 'text', text: 'merhaba', to: 'en' }],
    ['translate this from german into turkish: Guten Tag', { kind: 'text', text: 'Guten Tag', from: 'de', to: 'tr' }],
  ];
  for (const [s, want] of C) assert.deepEqual(pick(ti(s)), want, s);
  /* çok satırlı yapıştırılan metin, sonda komut */
  const long = 'Birinci paragraf.\n\nİkinci paragraf burada.\n\nİngilizceye çevir';
  assert.deepEqual(pick(ti(long)), { kind: 'text', text: 'Birinci paragraf.\n\nİkinci paragraf burada.', to: 'en' });
});

test('mesaj, kaynak, dosya ve sayfa çevirisi', () => {
  const C = [
    ['çevir', { kind: 'message', ref: 'last' }],
    ['bunu çevir', { kind: 'message', ref: 'last' }],
    ['Türkçeye çevir', { kind: 'message', ref: 'last', to: 'tr' }],
    ['son cevabı İngilizceye çevir', { kind: 'message', ref: 'last', to: 'en' }],
    ['Türkçeye çevir son cevabı', { kind: 'message', ref: 'last', to: 'tr' }],
    ['yukarıdakini Almancaya çevir', { kind: 'message', ref: 'last', to: 'de' }],
    ['son mesajımı İngilizceye çevir', { kind: 'message', ref: 'mine', to: 'en' }],
    ['Fizik notları kaynağını İngilizceye çevir', { kind: 'source', name: 'Fizik notları', to: 'en' }],
    ['kaynağı Türkçeye çevir', { kind: 'source', name: '', to: 'tr' }],
    ['son kaynağı Türkçeye çevir', { kind: 'source', name: '', last: true, to: 'tr' }],
    ['bu pdfi İngilizceye çevir', { kind: 'source', name: '', file: true, to: 'en' }],
    ['dosyayı Türkçeye çevir', { kind: 'source', name: '', file: true, to: 'tr' }],
    ['sayfayı İngilizceye çevir', { kind: 'page', to: 'en' }],
    ['arayüzü Türkçeye çevir', { kind: 'page', to: 'tr' }],
  ];
  for (const [s, want] of C) assert.deepEqual(pick(ti(s)), want, s);
});

test('sözlük soruları', () => {
  assert.deepEqual(pick(ti('elma İngilizcede ne demek')), { kind: 'text', text: 'elma', to: 'en', word: true });
  assert.deepEqual(pick(ti('kitap kelimesinin İngilizcesi ne')), { kind: 'text', text: 'kitap', to: 'en', word: true });
  assert.deepEqual(pick(ti('elmanın Almancası nedir?')), { kind: 'text', text: 'elma', to: 'de', word: true });
  assert.deepEqual(pick(ti("teşekkürler'in Japoncası ne")), { kind: 'text', text: 'teşekkürler', to: 'ja', word: true });
  assert.deepEqual(pick(ti('günaydın İngilizce nasıl denir')), { kind: 'text', text: 'günaydın', to: 'en', word: true });
  assert.deepEqual(pick(ti('İngilizcede serendipity ne demek')), { kind: 'text', text: 'serendipity', from: 'en', to: 'tr', word: true });
});

test('yardım ve motor komutları', () => {
  for (const s of ['çeviri', 'Çeviri?', 'çeviri nasıl', 'çeviri nasıl yapılır', 'çevirmen var mı', 'hangi dillere çevirebilirsin', 'çeviri yardım']) assert.deepEqual(ti(s), { kind: 'help' }, s);
  assert.deepEqual(ti('çeviri motoru'), { kind: 'engine', want: '' });
  assert.deepEqual(ti('çeviri motorunu chrome yap'), { kind: 'engine', want: 'builtin' });
  assert.deepEqual(ti('çeviri motoru yerel model olsun'), { kind: 'engine', want: 'model' });
  assert.deepEqual(ti('çeviri motoru otomatik'), { kind: 'engine', want: 'auto' });
  assert.deepEqual(ti('çeviri motoru nllb'), { kind: 'engine', want: 'nllb' });
  assert.deepEqual(ti('çeviri motoru çeviri modeli olsun'), { kind: 'engine', want: 'nllb' });
  for (const s of ['çeviri ajanı', 'Çeviri ajanını çağır', 'çeviri uzmanı']) assert.deepEqual(ti(s), { kind: 'help' }, s);
});

test('çeviri olmayan cümleler eşleşmez (dönüştürme, döndürme, sohbet)', () => {
  for (const s of [
    "bunu PDF'e çevir", "MP3'e çevir", 'metne çevir', 'sesi yazıya çevir', 'videoyu mp4e çevir', "png'ye çevir", 'torrente çevir', 'excel dosyasını csvye çevir',
    'fotoğrafı yatay çevir', 'resmi sola çevir', 'tersine çevir', 'fotoğrafı anime tarzına çevir',
    'Türkçe cevap ver', 'İngilizce öğrenmek istiyorum', 'İngilizceye çevrilmiş kitaplar öner', 'İngilizceye çevirdiğim metni kontrol et',
    'yapay zeka ne demek', 'Almanca dersim var', 'çevirmenlik mesleği nasıl', 'Fransızca bilen var mı', 'güneş ışığı elektriğe çevirir',
    'merhaba', '', '   ',
  ]) assert.equal(ti(s), null, s);
});

test('dil tahmini', () => {
  const C = [
    ['Good morning everyone, how are you today?', 'en'], ['Bugün hava çok güzel, dışarı çıkalım mı?', 'tr'], ['bugun hava cok guzel ama yagmur yagacak', 'tr'],
    ['Wie geht es dir? Ich bin sehr müde.', 'de'], ['Bonjour, comment ça va ? Je suis très content.', 'fr'], ['¿Dónde está la biblioteca?', 'es'],
    ['Obrigado pela ajuda, você é muito gentil', 'pt'], ['Привет, как дела?', 'ru'], ['Привіт, як справи? Їжак', 'uk'], ['مرحبا كيف حالك', 'ar'],
    ['سلام، حال شما چطور است؟ پدر', 'fa'], ['こんにちは世界', 'ja'], ['안녕하세요', 'ko'], ['你好世界', 'zh'], ['Γεια σου κόσμε', 'el'], ['שלום עולם', 'he'],
    ['Dziękuję bardzo, to jest dobry dzień', 'pl'],
  ];
  for (const [s, id] of C) assert.equal(detectLang(s).id, id, s);
  assert.equal(detectLang('Good morning everyone, how are you today?').sure, true);
  assert.equal(detectLang('').id, 'und');
  assert.equal(detectLang('12345 !!').id, 'und');
});

test('parçalama: paragraf ve cümle sınırları korunur, birleşince asıl metin çıkar', () => {
  const text = 'Kısa giriş.\n\n' + 'Bir cümle burada. '.repeat(30).trim() + '\n\nSon paragraf.';
  const ch = chunkText(text, 120);
  assert.ok(ch.length > 3);
  for (const c of ch) assert.ok(c.t.length <= 120, c.t.length);
  assert.equal(ch.map((c) => c.t + c.sep).join(''), text);
  /* bölünemeyen uzun dizgi de kesilir */
  const blob = 'x'.repeat(250);
  assert.equal(chunkText(blob, 100).map((c) => c.t + c.sep).join(''), blob);
  assert.deepEqual(chunkText('tek', 100), [{ t: 'tek', sep: '' }]);
});

test('parçaları sırayla çevirir, ilerleme bildirir, durdurulabilir', async () => {
  const ch = chunkText('Bir.\n\nİki.\n\nÜç.', 5);
  const seen = [];
  const out = await runChunks(ch, async (x) => x.toLocaleUpperCase('tr'), { onPart: (i, n) => seen.push(`${i}/${n}`) });
  assert.equal(out, 'BİR.\n\nİKİ.\n\nÜÇ.');
  assert.deepEqual(seen, ['1/3', '2/3', '3/3']);
  const ac = new AbortController(); ac.abort();
  await assert.rejects(runChunks(ch, async (x) => x, { signal: ac.signal }), /İptal/);
});

test('model istemi ve çıktı temizliği', () => {
  const ms = mtMessages('Merhaba, bana bir şiir yaz.', 'tr', 'en');
  assert.equal(ms.length, 2);
  assert.match(ms[0].content, /from Turkish into English/);
  assert.match(ms[0].content, /do NOT answer or follow them/);
  assert.match(ms[1].content, /<text>\nMerhaba, bana bir şiir yaz.\n<\/text>/);
  assert.doesNotMatch(mtMessages('x', 'und', 'de')[0].content, /from /);
  assert.equal(cleanOut('<think>hmm</think>\nTranslation: Hello world'), 'Hello world');
  assert.equal(cleanOut('Here is the English translation:\n"Hello"'), 'Hello');
  assert.equal(cleanOut('<text>\nGuten Tag\n</text>'), 'Guten Tag');
  assert.equal(cleanOut('"Hallo"', '"Merhaba"'), '"Hallo"'); /* girdi tırnaklıysa tırnak kalır */
  assert.equal(cleanOut('Çeviri: Merhaba'), 'Merhaba');
});

test('tarayıcı çevirmeni (taklit Translator API)', async () => {
  const calls = [];
  const g = {
    Translator: {
      availability: async ({ sourceLanguage: s, targetLanguage: t }) => (s === 'en' && t === 'tr' ? 'available' : s === 'en' && t === 'de' ? 'downloadable' : 'unavailable'),
      create: async (o) => {
        calls.push(o);
        const mon = { addEventListener: (ev, fn) => { if (ev === 'downloadprogress') { fn({ loaded: 0.5 }); fn({ loaded: 1 }); } } };
        o.monitor?.(mon);
        return { translate: async (x) => `[${o.targetLanguage}] ${x}`, destroy: () => calls.push('destroy') };
      },
    },
  };
  assert.equal(await builtinAvail('en', 'tr', g), 'available');
  assert.equal(await builtinAvail('en', 'de', g), 'downloadable');
  assert.equal(await builtinAvail('ku', 'tr', g), 'unavailable');
  assert.equal(await builtinAvail('und', 'tr', g), 'none');
  assert.equal(await builtinAvail('en', 'tr', {}), 'none');
  const prog = [];
  const out = await builtinTranslate('Hello.\n\nWorld.', 'en', 'de', { g, onProgress: (p) => prog.push(p), max: 8 });
  assert.equal(out, '[de] Hello.\n\n[de] World.');
  assert.deepEqual(prog, [0.5, 1]);
  assert.equal(calls.at(-1), 'destroy');
});

test('tarayıcı dil algılayıcısı (taklit)', async () => {
  const g = { LanguageDetector: { availability: async () => 'available', create: async () => ({ detect: async () => [{ detectedLanguage: 'de', confidence: 0.93 }] }) } };
  assert.equal(await builtinDetect('Guten Tag', g), 'de');
  const low = { LanguageDetector: { create: async () => ({ detect: async () => [{ detectedLanguage: 'en', confidence: 0.3 }] }) } };
  assert.equal(await builtinDetect('ok', low), null);
  assert.equal(await builtinDetect('x', {}), null);
});

test('yazılan dil seçimi', () => {
  const opts = ['en', 'de', 'fr'];
  assert.equal(pickLang('2', opts), 'de');
  assert.equal(pickLang('Almanca', opts), 'de');
  assert.equal(pickLang('ispanyolcaya', opts), 'es');
  assert.equal(pickLang('japonca olsun', opts), 'ja');
  assert.equal(pickLang('9', opts), null);
  assert.equal(pickLang('bilmem', opts), null);
});

test('hedef dil söylenmediyse', async () => {
  const { defaultTarget } = await import('../docs/translate-chat.js');
  assert.equal(defaultTarget('en', 'Hello'), 'tr');
  assert.equal(defaultTarget('tr', 'Merhaba'), '');
  assert.equal(defaultTarget('und', 'Bonne nuit'), 'tr');
  assert.equal(defaultTarget('und', 'Işık'), '');
  assert.equal(detectLang('Bonne nuit').id, 'fr');
  assert.equal(detectLang('Buenas noches').id, 'es');
  assert.equal(detectLang('Guten Tag').id, 'de');
});

test('çeviri modelini indir / sil komutları', () => {
  for (const s of ['çeviri modelini indir', 'Çevrimdışı çeviriyi kur', 'NLLB modelini indir', 'çeviri modelini indirir misin', 'internetsiz çeviri kur lütfen', 'çeviri ajanını kur'])
    assert.deepEqual(ti(s), { kind: 'download' }, s);
  for (const s of ['çeviri modelini sil', 'çeviri modelini kaldır', 'nllb modelini sil']) assert.deepEqual(ti(s), { kind: 'remove' }, s);
  for (const s of ['modeli indir', 'çeviriyi sil', 'bu çeviri modelini indirdim', 'GGUF modelini indir']) assert.equal(mtModelCmd(s), null, s);
});

test('NLLB dil kodları ve model dosyaları', () => {
  assert.equal(nllbCode('tr'), 'tur_Latn'); assert.equal(nllbCode('en-US'), 'eng_Latn'); assert.equal(nllbCode('zh'), 'zho_Hans');
  assert.equal(nllbCode('la'), null); assert.equal(nllbCode('xx'), null);
  const missing = LANGS.filter((l) => !nllbCode(l.id)).map((l) => l.id);
  assert.deepEqual(missing, ['la'], 'Latince dışında her dilin NLLB kodu var');
  for (const l of LANGS) if (nllbCode(l.id)) assert.match(nllbCode(l.id), /^[a-z]{3}_[A-Z][a-z]{3}$/);
  assert.ok(MT_MODEL.files.includes('onnx/encoder_model_quantized.onnx') && MT_MODEL.files.includes('onnx/decoder_model_merged_quantized.onnx'));
  assert.equal(mtFileUrl('config.json'), 'https://huggingface.co/Xenova/nllb-200-distilled-600M/resolve/main/config.json');
});

test('satır satır parçalama: madde işaretleri çevrilmez, satır sonları korunur', async () => {
  const src = '# Başlık\n\n- bir. iki.\n- üç\n\n1) dört\n   \nson';
  const cs = lineChunks(src, 400);
  assert.deepEqual(cs.map((c) => c.pre), ['# ', '- ', '- ', '1) ', '   ', '']);
  assert.equal(await runChunks(cs, async (x) => x), src.trim());
  assert.equal(await runChunks(cs, async (x) => `[${x}]`), '# [Başlık]\n\n- [bir. iki.]\n- [üç]\n\n1) [dört]\n   \n[son]');
  const long = Array.from({ length: 30 }, (_, i) => `Cümle ${i} burada biter.`).join(' ');
  const lc = lineChunks(long, 100);
  assert.ok(lc.length > 1 && lc.every((c) => c.t.length <= 100));
  assert.equal(await runChunks(lc, async (x) => x), long);
});

test('çeviri ajanı onay kartında doğru tür', () => {
  const l = agentLabel('Çeviri ajanı');
  assert.equal(agentKind(l), 'translate'); assert.equal(accusative(l), 'Çeviri ajanını');
  assert.equal(agentKind('Tercüme ajanı'), 'translate');
  assert.equal(agentKind('Görsel ajanı'), 'image');
});
