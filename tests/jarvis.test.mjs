import test from 'node:test';
import assert from 'node:assert/strict';
import { parseJarvis, calc, trNumber, parseTimer, clockAsk, stripWake, fmtDuration, frameDiff, toGray, pickMmproj, timeText, dateText } from '../docs/jarvis.js';

const act = (t) => parseJarvis(t)?.act || null;

test('uyandırma sözcüğü ve nezaket ekleri atılır', () => {
  assert.equal(stripWake('Jarvis, koyu temaya geç lütfen.'), 'koyu temaya geç');
  assert.equal(stripWake('hey class saat kaç?'), 'saat kaç');
});

test('uygulama komutları anında tanınır', () => {
  const cases = {
    'dur': 'stop', 'Sus!': 'stop', 'Jarvis sus': 'stop',
    'koyu temaya geç': 'theme', 'açık temaya geç': 'theme', 'temayı karanlık yap': 'theme',
    'ekranımı izle': 'screenOn', 'Jarvis modunu aç': 'screenOn', 'ekran paylaşımını başlat': 'screenOn',
    'ekran paylaşımını kapat': 'screenOff', "jarvis'i kapat": 'screenOff',
    'kamerayı aç': 'camOn', 'kamerayı kapat': 'camOff',
    'sesli sohbeti aç': 'voiceOn', 'sesli sohbeti kapat': 'voiceOff', 'konuşalım': 'voiceOn',
    'cevabı sesli oku': 'readLast', 'son cevabı kopyala': 'copyLast',
    'saat kaç': 'time', 'bugün günlerden ne': 'date',
    'ana sayfaya dön': 'home', 'yeni defter aç': 'newNb', 'yeni sohbet': 'newChat',
    'ayarları aç': 'settings', 'modelleri aç': 'models', 'model seç': 'models', 'kaynakları aç': 'sources',
    'en üste çık': 'top', 'en alta in': 'bottom', 'tam ekran': 'fullscreen',
    'neler yapabilirsin': 'help',
  };
  for (const [t, a] of Object.entries(cases)) assert.equal(act(t), a, t);
  assert.equal(parseJarvis('koyu temaya geç').theme, 'dark');
  assert.equal(parseJarvis('açık temaya geç').theme, 'light');
  assert.deepEqual(parseJarvis('https://example.com aç'), { act: 'openUrl', url: 'https://example.com' });
});

test('sohbet cümleleri komut sayılmaz (modele gider)', () => {
  for (const t of ['dur durak nedir', 'karanlık madde nedir', 'ekranımı nasıl paylaşırım?', 'saat kaçta toplantı var bilmiyorum', 'yeni defter almak istiyorum ama hangisini', 'bu fotoğrafta ne var', 'kedi resmi çiz', 'bir ve iki arasındaki fark', 'Python ile 2 sayıyı topla', 'ayarlar neden açılmıyor']) {
    assert.equal(parseJarvis(t), null, t);
  }
  assert.equal(parseJarvis('x'.repeat(130)), null);
});

test('eş anlamlı yazılışlar (v2.1.31): tema, model, adres, hafıza, not', () => {
  for (const t of ['karanlık moda al', 'karanlık moda geç', 'temayı koyu yap', 'gece moduna geçir']) assert.deepEqual([act(t), parseJarvis(t)?.theme], ['theme', 'dark'], t);
  for (const t of ['aydınlık moda al', 'temayı açık yap']) assert.deepEqual([act(t), parseJarvis(t)?.theme], ['theme', 'light'], t);
  for (const t of ['model değiştir', 'modeli değiştir', 'model seç']) assert.equal(act(t), 'models', t);
  /* şemasız adres açılır; dosya adı, bilinmeyen uzantı ve cümle içindeki adres açılmaz */
  assert.deepEqual(parseJarvis('google.com aç'), { act: 'openUrl', url: 'https://google.com' });
  assert.deepEqual(parseJarvis('tr.wikipedia.org/wiki/Hücre sitesini aç'), { act: 'openUrl', url: 'https://tr.wikipedia.org/wiki/Hücre' });
  for (const t of ['rapor.pdf aç', 'veri.xyz aç', 'google.com nedir', 'google.com']) assert.notEqual(act(t), 'openUrl', t);
  for (const t of ['hafıza', 'hafızam', 'hafızanı göster', 'neleri hatırlıyorsun']) assert.equal(act(t), 'memList', t);
  assert.equal(act('yeni not al'), 'noteNew');
  assert.deepEqual(parseJarvis('not al yarın biyoloji sınavı var'), { act: 'note', text: 'yarın biyoloji sınavı var' });
  assert.deepEqual(parseJarvis('bunu not et: yarın sınav var'), { act: 'note', text: 'yarın sınav var' });
  for (const t of ['not al ne demek', 'not al nasıl yazılır?', 'not almak istiyorum galiba']) assert.notEqual(act(t), 'note', t);
});

test('defter, kaynak ve not sözleri yapılacaklar listesine dokunmaz; listenin kendi komutları çalışır', () => {
  assert.deepEqual(parseJarvis('1. notu sil'), { act: 'noteDel', n: 1 }); assert.deepEqual(parseJarvis('2 numaralı kaynağı sil'), { act: 'srcDel', n: 2 });
  for (const t of ['2. notu sil', '2 numaralı kaynağı sil', '2. defteri sil', '2. mesajı sil', '2. notu tamamla']) assert.ok(!['todoDel', 'todoDone'].includes(act(t)), t);
  assert.deepEqual(parseJarvis('2. işi sil'), { act: 'todoDel', ref: 2 }); assert.deepEqual(parseJarvis('2 tamam'), { act: 'todoDone', ref: 2 });
});

test('uygulama komutları birleşik cümlede de adımlara ayrılır; "not: …" içeriği komut sayılmaz', () => {
  assert.deepEqual(planFor('yazıları büyüt, kaynaklarımı listele ve notlarımı göster').steps.map((x) => x.act), ['zoom', 'srcList', 'noteList']);
  assert.deepEqual(parseJarvis('not: Fotosentez kaynağını sil'), { act: 'note', text: 'Fotosentez kaynağını sil' });
  const long = 'kaynak ekle: ' + 'Uzun bir metin. '.repeat(600); assert.equal(act(long), 'srcAddText', 'yapıştırılan uzun metin kaynak olur');
});

test('sözcük ve rakamla hesap; eval kullanılmaz', () => {
  assert.equal(trNumber('yirmi beş'), 25); assert.equal(trNumber('iki yüz on'), 210); assert.equal(trNumber('bin dokuz yüz'), 1900); assert.equal(trNumber('yarım'), 0.5);
  assert.equal(calc('12 çarpı 7 kaç'), 84);
  assert.equal(calc('(3+4)*2'), 14);
  assert.equal(calc('yüz bölü dört'), 25);
  assert.equal(calc('2 üssü 10 kaç eder'), 1024);
  assert.equal(calc('hesapla 1.000 + 250'), 1250);
  assert.equal(calc('10 / 3'), 3.3333333333);
  assert.equal(calc('alert(1)'), null);
  assert.equal(calc('12'), null, 'tek sayı hesap değil');
  assert.equal(calc('2 artı kedi'), null);
  assert.equal(parseJarvis('12 çarpı 7 kaç').value, 84);
});

test('zamanlayıcı: süre ve hatırlatılacak şey', () => {
  assert.deepEqual(parseTimer('5 dakika sonra çayı hatırlat'), { seconds: 300, label: 'çayı' });
  assert.deepEqual(parseTimer('30 saniyelik zamanlayıcı kur'), { seconds: 30, label: '' });
  assert.deepEqual(parseTimer('yarım saat sonra uyar'), { seconds: 1800, label: '' });
  assert.deepEqual(parseTimer('Jarvis on dakika sonra toplantıyı hatırlat'), { seconds: 600, label: 'toplantıyı' });
  assert.equal(parseTimer('5 dakika önce geldim'), null);
  assert.equal(parseTimer('25 saat sonra hatırlat'), null, 'en çok 24 saat');
  assert.deepEqual(parseTimer('1 saat 30 dakika sonra uyar'), { seconds: 5400, label: '' }, 'baştaki saat de sayılır');
  assert.deepEqual(parseTimer('bir buçuk saat sonra çayı hatırlat'), { seconds: 5400, label: 'çayı' });
  assert.deepEqual(parseTimer('2 saat sonra beni uyandır'), { seconds: 7200, label: '' });
  assert.deepEqual(parseTimer('5 dakikaya alarm kur'), { seconds: 300, label: '' });
  assert.equal(parseJarvis('5 dakika sonra çayı hatırlat').act, 'timer');
  assert.equal(fmtDuration(3725), '1 saat 2 dakika 5 saniye');
});

/* Saatli hatırlatma henüz kurulamıyor. "yarın saat 10'da" 30 dakikaya ("yarım saat") dönmemeli, modele de gitmemeli: model kurmuş gibi anlatabilir. */
test('saatli hatırlatma: süre sanılmaz, ayrıca tanınır; içerik isteği değildir', () => {
  for (const [t, label] of [["yarın saat 10'da toplantıyı hatırlat", 'toplantıyı'], ["yarin saat 10'da toplantiyi hatirlat", null], ["akşam 8'de ilacı hatırlat", 'ilacı'], ["her gün 9'da su içmeyi hatırlat", 'su içmeyi'], ["yarın 10'a alarm kur", ''], ["yarın 7'de uyandır", ''],
    ["yarın 10'daki toplantıyı 15 dakika önce hatırlat", null], ['2 saatte bir su içmeyi hatırlat', 'su içmeyi'], ['48 saat sonra siparişi hatırlat', 'siparişi'], ["25 Aralık'ta hediye almayı hatırlat", 'hediye almayı'], ['ilacımı içmeyi hatırlat', 'ilacımı içmeyi'], ['alarm kur', ''],
    ['hatırlatmayı 1 saat ertele', ''], ["hatırlat: yarın 10'da toplantı", 'toplantı'], ["cuma 14:00'te dişçiyi hatırlatır mısın?", 'dişçiyi']]) {
    assert.equal(parseSmart(t), null, `${t} → komut sanıldı`); const c = clockAsk(t); assert.ok(c, t); if (label !== null) assert.equal(c.label, label, t);
  }
  for (const t of ["Fransız İhtilali'nin nedenlerini hatırlat", 'bana fotosentezi hatırlat', 'yarın sınavım var, fotosentezi hatırlat', "1789'da ne olduğunu hatırlat", "23 Nisan 1920'de ne olduğunu hatırlat", 'pazartesi konuştuğumuz konuyu hatırlat', "sayfa 10'daki formülü hatırlat",
    "soru 3'te ne yapmıştık hatırlat", 'alarm nasıl kurulur', 'uyandır kelimesi ne demek', 'hatırlat bakalım mitoz neydi', "sabah 8'de çalan alarm hakkında hikaye yaz", 'saat kaç', "saat 10'da başlayan ders kaçta biter", 'her gün için çalışma planı hazırla', '5 dakika sonra çayı hatırlat', '', 'yarın 10’da\nhatırlat'])
    assert.equal(clockAsk(t), null, t);
});

test('saat ve tarih metni', () => {
  const d = new Date(2026, 11, 4, 9, 5);
  assert.equal(timeText(d), 'Saat 09:05.');
  assert.equal(dateText(d), 'Bugün 4 Aralık 2026, Cuma.');
});

test('ekran değişimi ve görüntü kodlayıcı (mmproj) seçimi', () => {
  const a = toGray(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]));
  assert.deepEqual([...a], [255, 0]);
  assert.equal(frameDiff(a, a), 0);
  assert.equal(frameDiff(a, new Uint8Array([0, 255])), 1);
  assert.equal(frameDiff(null, a), 1);
  assert.equal(pickMmproj(['gemma-3-4b-it-Q4_K_M.gguf', 'mmproj-F32.gguf', 'mmproj-BF16.gguf', 'mmproj-F16.gguf']), 'mmproj-F16.gguf');
  assert.equal(pickMmproj([{ rfilename: 'mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf' }, { rfilename: 'SmolVLM2-500M-Video-Instruct-Q8_0.gguf' }]), 'mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf');
  assert.equal(pickMmproj(['qwen2.5-1.5b-instruct-q4_k_m.gguf']), '');
});

import { parseNoteTodo, todoAdd, todoFind, todoMarkdown, planSteps, splitItems } from '../docs/jarvis.js';
test('hızlı not ve yapılacaklar komutları (içerik yazıldığı gibi kalır)', () => {
  assert.deepEqual(parseJarvis('not al: Ahmet Bey Salı 14:00’te arayacak'), { act: 'note', text: 'Ahmet Bey Salı 14:00’te arayacak' });
  assert.deepEqual(parseJarvis('Jarvis, Kira ödemesi 5’inde diye not al'), { act: 'note', text: 'Kira ödemesi 5’inde' });
  /* "son cevabı not al" içerik değil gösterimdir: yazısı "son cevabı" olan not açılmaz (son cevabı kaydetme başka yoldan yapılır) */
  for (const t of ['son cevabı not al', 'son cevabını not al', 'Jarvis, son cevabı da not al', 'SON CEVABI NOT AL', 'bu yanıtı nota ekle', 'mesajı notlara ekle', 'onu not al', 'bunu not al'])
    assert.equal(parseJarvis(t), null, t);
  assert.deepEqual(parseJarvis('toplantıyı not al'), { act: 'note', text: 'toplantıyı' });
  assert.deepEqual(parseJarvis('son cevabı beğendim diye not al'), { act: 'note', text: 'son cevabı beğendim' });
  { const p = planFor('koyu temaya geç ve son cevabı not al'); assert.deepEqual(p.steps.map((x) => x.act), ['theme']); assert.equal(p.rest, 'son cevabı not al', 'kalan kısım sohbete (son cevabı kaydetme yoluna) gider'); }
  assert.deepEqual(parseJarvis('süt al, ekmek al yapılacaklara ekle'), { act: 'todoAdd', text: 'süt al, ekmek al' });
  assert.deepEqual(parseJarvis('yapılacaklara ekle: Raporu PDF yap'), { act: 'todoAdd', text: 'Raporu PDF yap' });
  assert.equal(act('yapılacaklar'), 'todoList'); assert.equal(act('yapılacaklarımı göster'), 'todoList'); assert.equal(act('neler yapacaktım'), 'todoList');
  assert.deepEqual(parseJarvis('2. madde bitti'), { act: 'todoDone', ref: 2 });
  assert.deepEqual(parseJarvis('1 tamamlandı'), { act: 'todoDone', ref: 1 });
  assert.deepEqual(parseJarvis('süt al bitti olarak işaretle'), { act: 'todoDone', ref: 'süt al' });
  assert.deepEqual(parseJarvis('3. maddeyi sil'), { act: 'todoDel', ref: 3 });
  assert.deepEqual(parseJarvis('tamamlananları sil'), { act: 'todoClear', done: true });
  assert.deepEqual(parseJarvis('yapılacakları temizle'), { act: 'todoClear', done: false });
  assert.deepEqual(parseJarvis('Bitirme tezi için plan yap'), { act: 'todoPlan', goal: 'Bitirme tezi' });
  const long = 'not al: ' + 'uzun not '.repeat(30); assert.equal(parseJarvis(long).act, 'note', 'uzun not da alınır');
  for (const t of ['not defteri nasıl açılır', 'notlarımı özetle', 'yapılacak çok iş var', 'film bitti mi', 'bu notu beğendim']) assert.equal(parseJarvis(t), null, t);
});
test('yapılacak listesi işlemleri', () => {
  assert.deepEqual(splitItems('süt al, ekmek al; faturayı öde'), ['süt al', 'ekmek al', 'faturayı öde']);
  assert.deepEqual(splitItems('ar-ge ve tasarım toplantısı'), ['ar-ge ve tasarım toplantısı'], '"ve" bölünmez');
  let { list, added } = todoAdd([], 'süt al, ekmek al', 1000); assert.equal(added.length, 2);
  ({ list, added } = todoAdd(list, 'Süt al, fatura öde', 2000)); assert.equal(added.length, 1, 'aynı madde iki kez eklenmez'); assert.equal(list.length, 3);
  assert.equal(todoFind(list, 2).text, 'ekmek al'); assert.equal(todoFind(list, 'fatura').text, 'fatura öde'); assert.equal(todoFind(list, 9), null);
  list[0].done = true; assert.equal(todoMarkdown(list), '- [x] süt al\n- [ ] ekmek al\n- [ ] fatura öde');
  assert.deepEqual(planSteps('İşte plan:\n1. Konu seç\n2. **Kaynak tara**\n- Taslak yaz\n\nUmarım işe yarar'), ['Konu seç', 'Kaynak tara', 'Taslak yaz']);
});

import { parseSmart, fuzzyParse, near1, fold, parseChain, planFor, describe, parseMemory, memAdd, memFind, memoryPrompt } from '../docs/jarvis.js';
const steps = (t) => planFor(t)?.steps.map(describe) || null;
test('birleşik komutlar sırayla yapılacak adımlara ayrılır', () => {
  assert.deepEqual(steps('koyu temaya geç, 5 dakika sonra çayı hatırlat ve ayarları aç'), ['Koyu temaya geç', '5 dakika sonra hatırlat (çayı)', 'Ayarları aç']);
  assert.deepEqual(steps('Jarvis, saat kaç ve bugün günlerden ne'), ['Saati söyle', 'Tarihi söyle']);
  assert.deepEqual(steps('10 dakika sonra hatırlat ardından kamerayı aç'), ['10 dakika sonra hatırlat', 'Kamerayı aç']);
  assert.deepEqual(steps('yapılacaklara ekle: süt al ve koyu temaya geç'), ['Yapılacaklara ekle: süt al', 'Koyu temaya geç']);
  /* tek komutun içeriği "ve" ile bölünmez */
  assert.deepEqual(planFor('not al: toplantı salı ve perşembe').steps.map((x) => x.text), ['toplantı salı ve perşembe']);
  assert.deepEqual(planFor('5 dakika sonra çayı hatırlat').steps.map((x) => x.seconds), [300]);
  /* komut + sohbet isteği: komut hemen yapılır, kalan cümle sohbete gider */
  assert.deepEqual(parseChain('Jarvis, koyu temaya geç ve bana fotosentezi anlat'), { steps: [{ act: 'theme', theme: 'dark', said: 'koyu temaya geç' }], rest: 'bana fotosentezi anlat' });
  for (const t of ['bir ve iki arasındaki fark', 'kediler ve köpekler hakkında bilgi ver', 'yapılacaklar ve notlar nasıl çalışır', 'saat kaçta ve nerede buluşalım', 'dur durak nedir', 'ayarlar neden açılmıyor ve ne yapmalıyım']) assert.equal(planFor(t), null, t);
});
test('Türkçe karaktersiz ve tek harf hatalı yazım anlaşılır, ama başka sözcüğe kaydırılmaz', () => {
  assert.equal(fold('Çağış ÜÖ'), 'cagis uo');
  assert.ok(near1('temya', 'temaya')); assert.ok(near1('ayarlrı', 'ayarları')); assert.ok(near1('kapta', 'kapat')); assert.ok(!near1('kedi', 'kapat'));
  assert.deepEqual(parseSmart('ayarlari ac'), { act: 'settings', heard: 'ayarları aç' });
  assert.equal(parseSmart('koyu temaya gec').theme, 'dark');
  assert.equal(parseSmart('modelleri ac').act, 'models');
  assert.equal(parseSmart('saat kac').act, 'time');
  assert.equal(parseSmart('kamerayi kapta').act, 'camOff');
  assert.deepEqual(steps('koyu temaya gec, 5 dakika sonra cayi hatirlat ve ayarlari ac'), ['Koyu temaya geç', '5 dakika sonra hatırlat (cayi)', 'Ayarları aç']);
  /* "hazırla" → "hatırla" gibi gerçek bir sözcüğü başka komuta çevirmez; içerik kaydeden komutlar düzeltmeyle çalışmaz */
  for (const t of ['sesli özet hazırla', 'ezber kartı hazırla', 'okul için afiş hazırla', 'on tane soru hazirla', 'kedi resmi ciz', 'ayarlar neden acilmiyor']) assert.equal(parseSmart(t), null, t);
  assert.equal(fuzzyParse('ayarları aç'), null, 'doğru yazılmışsa düzeltme yok');
});
test('hafıza: hatırla / neleri hatırlıyorsun / unut', () => {
  assert.deepEqual(parseJarvis('hatırla: En sevdiğim renk mavi'), { act: 'memAdd', text: 'En sevdiğim renk mavi' });
  assert.deepEqual(parseJarvis('Jarvis, bunu aklında tut: kahveyi şekersiz içerim'), { act: 'memAdd', text: 'kahveyi şekersiz içerim' });
  assert.deepEqual(parseJarvis('benim adım Ali, bunu hatırla'), { act: 'memAdd', text: 'benim adım Ali' });
  assert.equal(parseJarvis('neleri hatırlıyorsun').act, 'memList'); assert.equal(parseJarvis('hakkımda ne biliyorsun').act, 'memList'); assert.equal(parseJarvis('hafızanı göster').act, 'memList');
  assert.deepEqual(parseJarvis('unut: renk'), { act: 'memDel', ref: 'renk' });
  assert.deepEqual(parseJarvis('bunu unut'), { act: 'memDel', ref: -1 });
  assert.deepEqual(parseJarvis('hafızanı temizle'), { act: 'memClear' });
  for (const t of ['anahtarı unut', 'beni hatırla', '5 dakika sonra çayı hatırla', 'hatırla', 'unutma beni']) assert.ok(!/^mem/.test(parseJarvis(t)?.act || ''), t);
  let { list, added } = memAdd([], 'renk mavi', 1); assert.equal(added.text, 'renk mavi');
  ({ list, added } = memAdd(list, 'Renk mavi', 2)); assert.equal(added, null, 'aynı bilgi iki kez yazılmaz');
  ({ list } = memAdd(list, 'adım Ali', 3));
  assert.equal(memFind(list, -1).text, 'adım Ali'); assert.equal(memFind(list, 'renk').text, 'renk mavi'); assert.equal(memFind(list, 1).text, 'renk mavi');
  assert.match(memoryPrompt(list), /HATIRLA[\s\S]*- renk mavi\n- adım Ali$/);
  assert.equal(memoryPrompt([]), '');
});
test('geri al, işlem geçmişi ve zamanlayıcı iptali komutları', () => {
  assert.equal(act('geri al'), 'undo'); assert.equal(act('son işlemi geri al'), 'undo'); assert.equal(act('eski haline getir'), 'undo');
  assert.equal(act('ne yaptın'), 'log'); assert.equal(act('son işlemleri göster'), 'log');
  assert.equal(act('zamanlayıcıyı iptal et'), 'timerOff'); assert.equal(act('alarmları kapat'), 'timerOff');
  assert.equal(parseJarvis('geri alma tuşu nerede'), null);
});

import { WIPES } from '../docs/jarvis.js';
test('ders cümlesi içindeki ad komut sayılmaz; komutla başlayan cümlede komut yapılır, kalanı sohbete gider', () => {
  for (const t of ['İletişim, dil ve kültür konusunu anlat', 'Kaynakça ve dipnot nasıl yazılır?', 'Arama ve kurtarma nedir?', 'Notlar ve kaynaklara göre test hazırla', 'Modeller, teoriler ve yasalar arasındaki fark',
    'Ayarlar ve tercihler nedir', 'Stüdyolar ve galeriler hakkında bilgi ver', 'Sabitlenenler, taşınanlar', 'Yardım kuruluşları ve dernekler']) assert.equal(planFor(t), null, t);
  const act = (t) => { const p = planFor(t); return [p.steps.map((x) => x.act), p.rest]; };
  assert.deepEqual(act('kaynakçayı aç ve dipnot nasıl yazılır?'), [['srcBib'], 'dipnot nasıl yazılır?']);
  assert.deepEqual(act('yeni sohbet, bana Osmanlı tarihini anlat'), [['newChat'], 'bana Osmanlı tarihini anlat']);
  assert.deepEqual(act('kaynaklarım ve notlarım'), [['srcList', 'noteList'], '']);
  { const p = planFor('Notlar ve Kaynaklar defterini aç'); assert.deepEqual(p.steps.map((x) => [x.act, x.name]), [['nbOpen', 'Notlar ve Kaynaklar']], 'adında "ve" geçen defter iki komuta bölünmez'); }
});
test('soru işareti son parçada kalır: soran cümle silmez; silmenin ardından gelen söz ayrıca sorulur (WIPES)', () => {
  for (const t of ['Son notu silebilir miyim?', 'Hücre kaynağını silebilir miyim?', 'Son mesajı silebilir miyim?']) assert.equal(planFor(t), null, t);
  for (const t of ['Son notu silmek istiyorum, ama emin değilim', 'Hücre kaynağını sil, sonra pişman olursam geri gelir mi?', 'Hafızanı temizle ve bana fotosentezi anlat', 'Son notu sil ve Hücre kaynağını sil?']) {
    const p = planFor(t); assert.ok(p.rest, t + ' → kalan söz var'); assert.ok(p.steps.some((c) => WIPES.has(c.act)), t + ' → önce sorulur');
  }
  assert.equal(planFor('Son notu sil ve Hücre kaynağını sil?').rest, 'Hücre kaynağını sil?');
  { const p = planFor('1. kaynağı sil ve 2. kaynağı sil'); assert.deepEqual(p.steps.map((x) => [x.act, x.n]), [['srcDel', 1], ['srcDel', 2]]); assert.equal(p.rest, ''); }
  assert.ok(!WIPES.has('srcToggle') && !WIPES.has('theme') && WIPES.has('nbDelete'));
});

/* ---------- 2.1.32: yanlış şeyi silmeme ---------- */
import { memMatch, textMatch, GATES } from '../docs/jarvis.js';
test('sıra numarası yalnız listedeki madde için: başka bir addan söz eden cümle modele gider', () => {
  const del = (t) => { const p = parseJarvis(t); return p?.act === 'todoDel' ? p.ref : null; }, done = (t) => { const p = parseJarvis(t); return p?.act === 'todoDone' ? p.ref : null; };
  for (const [t, n] of [['2. maddeyi sil', 2], ['3. işi sil', 3], ['2 numaralı görevi çıkar', 2], ['1. maddeyi çıkar', 1], ['4 numarayı sil', 4]]) assert.equal(del(t), n, t);
  for (const [t, n] of [['2. madde bitti', 2], ['1 tamamlandı', 1], ['2 tamam', 2], ['3. görev yapıldı', 3], ['2. işi tamamla', 2]]) assert.equal(done(t), n, t);
  for (const t of ['2. paragrafı sil', '3. cümleyi çıkar', '1. soruyu çıkar', '3. şıkkı sil', '2. slaytı sil', '1. satırı sil', '2. bölümü çıkar']) assert.equal(del(t), null, t);
  for (const t of ['1. ünite bitti', '2. bölüm tamamlandı', '3. sınıf bitti', '2. dönem bitti']) assert.equal(done(t), null, t);
});
test('"kamera" geçen soru kamerayı açmaz', () => {
  for (const t of ['kamerayı aç', 'kamera başlat', 'kameraya bak', 'kamerayı açar mısın', 'kamerayı açabilir misin', 'kamerayı açsana']) assert.equal(parseJarvis(t)?.act, 'camOn', t);
  for (const t of ['kamera açısı nedir', 'kamera açık mı', 'kamera izleme sistemi nasıl kurulur']) assert.notEqual(parseJarvis(t)?.act, 'camOn', t);
});
test('hafıza: "unut" yazıldığı gibi arar; kısaltılmış ek başka bilgiyi silmez, belirsizse birden çok sonuç döner', () => {
  const L = ['adım Alper', 'adım Ali', 'en sevdiğim renk mavi', 'arabam mavi', 'kedimin adı Pamuk'].map((text, i) => ({ id: 'm' + i, text }));
  const hit = (cmd) => { const p = parseJarvis(cmd); assert.equal(p?.act, 'memDel', cmd); return memMatch(L, p.ref, p.alt).map((x) => x.text); };
  assert.deepEqual(hit('unut: adım Ali'), ['adım Ali'], '"Ali" ek sanılıp "adım Alper" silinmez');
  assert.deepEqual(hit('unut: renk'), ['en sevdiğim renk mavi']);
  assert.deepEqual(hit('unut: en sevdiğim rengi'), [], 'uymayan söz hiçbir şeyi silmez');
  assert.deepEqual(hit('unut: kedimin adını'), ['kedimin adı Pamuk'], 'ek alan söz de bulunur');
  assert.deepEqual(hit('unut: mavi'), ['en sevdiğim renk mavi', 'arabam mavi'], 'iki bilgi uyuyor: çağıran sorar');
  assert.deepEqual(hit('unut: 2'), ['adım Ali']); assert.deepEqual(hit('bunu unut'), ['kedimin adı Pamuk']);
  assert.deepEqual(textMatch(L, 9), []); assert.deepEqual(textMatch(L, ''), []); assert.deepEqual(textMatch([], 'x'), []);
  assert.deepEqual(textMatch([{ text: 'süt al' }], 'üt'), [], 'sözcüğün ortasından eşleşmez');
});
test('"yeni sohbet: …": ad verildiyse o adla açılır, istek yazıldıysa istek yeni sohbette sorulur; sohbeti silmenin ardından gelen söz önce sorulur', () => {
  const acts = (x) => { const p = planFor(x); return p && [p.steps.map((c) => c.act).join('+'), p.rest]; };
  assert.deepEqual(acts('yeni sohbet: Fizik ödevi'), ['chatNew', '']);
  assert.deepEqual(acts('yeni sohbet: bana deniz üstüne kısa bir şiir yaz'), ['newChat', 'bana deniz üstüne kısa bir şiir yaz']); assert.deepEqual(acts('yeni sohbet: fotosentez nedir?'), ['newChat', 'fotosentez nedir?']);
  assert.deepEqual(acts('yeni sohbet: ' + 'uzun metin '.repeat(200) + '\nikinci satır')[0], 'newChat');
  assert.deepEqual(acts('bu sohbeti sil ve koyu temaya geç'), ['chatDel+theme', '']);
  assert.equal(planFor('bu sohbeti sil ama emin değilim'), null, 'komut değil');
  for (const x of ['bu sohbeti sil, ama emin değilim', 'Fizik sohbetini sil, sonra geri gelir mi?']) { const p = planFor(x); assert.ok(p.rest && p.steps.some((c) => WIPES.has(c.act)), x); }
  for (const x of ['sesli konuşalım', 'seninle sesli konuşalım', 'sesli sohbet', 'sesli sohbeti aç', 'sesli sohbeti ac', 'sesli sohbet edelim']) assert.equal(acts(x)?.[0], 'voiceOn', x);
});
test('defter ya da sohbet değiştiren adımlar tek listede', () => assert.deepEqual([...GATES].sort(), ['chatDel', 'chatNew', 'chatOpen', 'home', 'nbCreate', 'nbOpen', 'newChat', 'newNb']));
