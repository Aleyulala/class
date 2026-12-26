/* Sohbete dosya ekleme komutu (docs/attachcmd.js): komut tanıma ve yardım metni. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { attachIntent, attachHelp } from '../docs/attachcmd.js';

test('"dosya ekle" ve yakın söyleyişler dosya seçme komutudur', () => {
  for (const t of ['dosya ekle', 'Dosya ekle', 'dosya yükle', 'dosya yukle', 'dosya gönder', 'dosya seç', 'dosya at', 'belge ekle', 'doküman ekle', 'pdf ekle', 'pdf yükle', 'PDF ekle.', 'resim ekle', 'fotoğraf ekle',
    'foto ekle', 'görsel ekle', 'resim gönder', 'dosyayı ekle', 'dosyaları ekle', "pdf'i ekle", 'bir dosya ekle', 'sohbete dosya ekle', 'chate dosya ekle', 'buraya dosya ekle', 'dosya eklemek istiyorum',
    'bir dosya eklemek istiyorum', 'dosya ekleyeceğim', 'dosya ekleyebilir miyim', 'dosya yüklemek istiyorum', 'sana bir dosya göndereceğim', 'dosya ekler misin', 'dosya eklesene', 'Jarvis, dosya ekle',
    'lütfen dosya ekle', 'dosya ekle lütfen', 'ataş', 'ek ekle', 'dosya seçiciyi aç', 'yeni dosya ekle', 'bir de resim ekle', 'dosya sohbete ekle'])
    assert.deepEqual(attachIntent(t), { kind: 'attach', how: false }, t);
});

test('nasıl eklendiğini sormak da aynı karta götürür', () => {
  for (const t of ['dosya nasıl eklerim', 'dosya nasıl eklenir', 'sohbete dosya nasıl eklerim', 'pdf nasıl yüklerim', 'resim nasıl gönderirim', 'dosya nasıl ekleyebilirim', 'dosya nasıl eklenir?'])
    assert.deepEqual(attachIntent(t), { kind: 'attach', how: true }, t);
});

test('başka işlere ve sıradan sorulara karışmaz', () => {
  for (const t of ['', 'kaynak ekle', 'not ekle', 'not ekle: süt al', 'dosya ekleme', 'dosya eklemeden devam et', 'bu dosyayı özetle', 'dosyayı oku', 'resim üret', 'görsel üret: kedi', 'resim çiz', 'dosya nedir',
    'pdf nedir', 'dosya ekle https://example.com/a.pdf', 'dosya ekle\nikinci satır', 'eklediğim dosyada ne yazıyor', 'dosya ekledim', 'dosya eklendi mi', 'resim ekleyen bir program yaz',
    'python ile dosya nasıl okunur', 'bu pdf kaç sayfa', 'fotoğraf çek', 'merhaba', 'dosya', 'ekle', 'yapılacaklara ekle: dosya gönder', 'toplantı notunu dosya olarak ekle ve özetini çıkar ve sonra bana gönder lütfen'])
    assert.equal(attachIntent(t), null, JSON.stringify(t));
});

test('kutuda bekleyen ek varken "bu dosyayı ekle / gönder" komut değildir (mesaj ekiyle gider); başka dosya isteyen cümle komuttur', () => {
  for (const q of ['bu dosyayı ekle', 'dosyayı ekle', "pdf'i ekle", 'dosyayı gönder', 'fotoğrafı gönder', 'belgeyi gönder', 'resmi gönder', 'bu pdf dosyasını ekle', 'dosyaları gönder', 'şu resmi ekle', 'videoyu gönder', 'görseli ekle'])
    assert.equal(attachIntent(q, { pending: 1 }), null, q);
  /* belirsiz nesne ("dosya ekle" = bir dosya ekle) ve açıkça başka dosya isteyen cümle bekleyen ek varken de dosya seçme komutudur */
  for (const q of ['dosya ekle', 'pdf yükle', 'resim ekle', 'pdf dosyası ekle', 'başka bir dosya ekle', 'bir dosya daha ekle', 'bir de resim ekle', 'yeni dosya ekle', 'başka dosya ekle', 'bir dosyayı daha ekle', 'dosya nasıl eklenir', 'ataş', 'dosya seçiciyi aç'])
    assert.equal(attachIntent(q, { pending: 1 })?.kind, 'attach', q);
  for (const q of ['bu dosyayı ekle', 'dosyayı gönder']) assert.equal(attachIntent(q)?.kind, 'attach', q + ' (bekleyen ek yokken)');
});

test('yakın söyleyişler: "resmi ekle", "nasıl dosya eklerim", "pdf dosyası ekle", "video ekle"; ekleyemeyen kullanıcı yardım kartına gider', () => {
  for (const q of ['resmi ekle', 'resmi gönder', 'pdf dosyası ekle', 'word dosyasını yükle', 'video ekle', 'videoyu yükle', 'ses dosyası ekle', 'ses kaydı ekle', 'dosya yükler misin', 'dosya ekleyebilir misin', 'bir dosya daha ekle'])
    assert.deepEqual(attachIntent(q), { kind: 'attach', how: false }, q);
  for (const q of ['nasıl dosya eklerim?', 'sohbete nasıl dosya eklerim', 'nasıl resim yüklerim', 'dosya ekleyemiyorum', 'dosya eklenmiyor', 'neden dosya ekleyemiyorum?', 'dosya neden yüklenmiyor', 'sohbete dosya ekleyemiyorum', 'resim yükleyemiyorum', 'chate dosya eklenmiyor'])
    assert.deepEqual(attachIntent(q), { kind: 'attach', how: true }, q);
  for (const q of ['ses ekle', 'dosya ekleme', 'video oluştur', 'bana video gönder', 'dosya gönderir misin', 'sesi aç', 'video nasıl yapılır', 'videoya ses ekle', 'resme şapka ekle', 'nasıl dosya okunur'])
    assert.equal(attachIntent(q), null, q);
});

test('yardım metni: düğmeyi ve öbür yolları söyler', () => {
  const a = attachHelp(), b = attachHelp({ picker: false });
  assert.match(a, /Dosya seçme penceresini açtım/); assert.match(a, /\*\*Dosya seç\*\*/); assert.match(a, /\+ → Dosya ekle/); assert.doesNotMatch(a, /ataş/); assert.match(a, /sürükleyip bırakmak/); assert.match(a, /kaynaklarına da kaydedilir/);
  assert.doesNotMatch(b, /penceresini açtım/); assert.match(b, /\*\*Dosya seç\*\*/);
});
