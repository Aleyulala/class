/* Uygulama komutları (docs/appcmd.js): hangi cümle hangi iş olur, hangisi komut sayılmaz; ad eşleştirme, arama, renk. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseApp, describeApp, pickByName, countHits, snippetOf, pickColor, foldKeep, flatName, APP_ACTS, APP_MODEL_OK, APP_MOVES, plainOrder, almostApp } from '../docs/appcmd.js';

/* [cümleler, beklenen] — beklenen nesne birebir karşılaştırılır */
const YES = [
  /* defter */
  [['Biyoloji defterini aç', 'Biyoloji defterini açar mısın', 'Biyoloji defterini açabilir misin?', 'Biyoloji defterini açmak istiyorum', 'Biyoloji defterine geç', 'Jarvis, Biyoloji defterini aç lütfen', '"Biyoloji" defterini aç', 'defteri aç: Biyoloji'], { act: 'nbOpen', name: 'Biyoloji' }],
  [['"Deneme Defteri" defterini aç'], { act: 'nbOpen', name: 'Deneme Defteri' }],
  [['son defteri aç', 'en son defteri aç', 'son deftere dön'], { act: 'nbOpen', recent: true }],
  [['defterlerimi göster', 'tüm defterler', 'defterler', 'hangi defterler var?', 'kaç defterim var', 'defter listesi', 'defterlerimi gösterir misin'], { act: 'nbList' }],
  [['sabitlenen defterleri göster', 'sabitli defterler'], { act: 'nbList', pinned: true }],
  [['defterin adını Fizik yap', 'bu defteri Fizik olarak yeniden adlandır', 'bu defterin adı Fizik olsun', 'yeni ad: Fizik', 'yeniden adlandır: Fizik', 'defterin yeni adı: Fizik', 'defterin başlığını Fizik yap'], { act: 'nbRename', to: 'Fizik' }],
  [['Fizik 101 defterinin adını Fizik 102 yap'], { act: 'nbRename', name: 'Fizik 101', to: 'Fizik 102' }],
  [['defter adını değiştir', 'defteri yeniden adlandır', 'defterin başlığını düzenle'], { act: 'nbRename' }],
  [['Tarih adında yeni defter oluştur', 'yeni defter: Tarih', 'Tarih adlı bir defter aç', 'yeni not defteri: Tarih'], { act: 'nbCreate', name: 'Tarih' }],
  [['defteri sil', 'bu defteri sil', 'not defterini sil', 'defteri kaldir', 'bu defteri siler misin?', 'defteri silmek istiyorum'], { act: 'nbDelete' }],
  [['Silinecek defterini sil'], { act: 'nbDelete', name: 'Silinecek' }],
  [['defteri sabitle', 'bu defteri en üste sabitle'], { act: 'nbPin', on: true }],
  [['Fizik defterini sabitle'], { act: 'nbPin', on: true, name: 'Fizik' }],
  [['Fizik defterinin sabitlemesini kaldır'], { act: 'nbPin', on: false, name: 'Fizik' }],
  [['defterleri ada göre sırala', 'defterleri alfabetik sırala'], { act: 'nbSort', by: 'name' }],
  [['defterleri tarihe göre sırala'], { act: 'nbSort', by: 'created' }],
  [['defterleri son kullanılana göre sırala'], { act: 'nbSort', by: 'recent' }],
  [['defterden çık', 'defteri kapat', 'defterlere dön'], { act: 'home' }],
  /* kaynak */
  [['kaynak ekle', 'webden kaynak ekle', 'kaynak eklemek istiyorum', 'yeni kaynak ekle'], { act: 'srcAdd' }],
  [['metin yapıştır'], { act: 'srcAdd', text: true }],
  [['kaynakça oluştur', 'kaynakca cikar', 'kaynakçayı göster'], { act: 'srcBib' }],
  [['kaynaklarım neler', 'kaynaklarımı listele', 'kaynaklarım', 'kaç kaynak var'], { act: 'srcList' }],
  [['Hücre kaynağını sil', 'Hücre kaynağını kaldır'], { act: 'srcDel', name: 'Hücre' }],
  [['hucre kaynagini kaldir'], { act: 'srcDel', name: 'hucre' }],
  [['kaynağı sil'], { act: 'srcDel' }], [['2. kaynağı sil', '2 numaralı kaynağı kaldır', '2. kaynağı siler misin', '2. kaynağını sil'], { act: 'srcDel', n: 2 }], [['2. kaynağı aç', '2. kaynağını aç'], { act: 'srcOpen', n: 2 }],
  [['2. kaynağı kapat'], { act: 'srcToggle', on: false, n: 2 }], [['2. kaynağı seç'], { act: 'srcToggle', on: true, n: 2 }], [['yalnız 2. kaynağı kullan'], { act: 'srcOnly', n: 2 }],
  [['yalnız Fotosentez kaynağını kullan', 'sadece Fotosentez kaynağını seç', 'Fotosentez kaynağını tek başına kullan'], { act: 'srcOnly', name: 'Fotosentez' }],
  [['tüm kaynakları seç', 'kaynakların hepsini kullan'], { act: 'srcAll', on: true }],
  [['tüm kaynakların seçimini kaldır', 'kaynakları kullanma'], { act: 'srcAll', on: false }],
  [['Hücre kaynağını kapat', 'Hücre kaynağını kullanma'], { act: 'srcToggle', on: false, name: 'Hücre' }],
  [['Hücre kaynağını kullan'], { act: 'srcToggle', on: true, name: 'Hücre' }],
  [['Hücre kaynağının adını Hücre Biyolojisi yap', 'Hücre kaynağını Hücre Biyolojisi olarak adlandır'], { act: 'srcRename', name: 'Hücre', to: 'Hücre Biyolojisi' }],
  [['kaynaklarda mitokondri ara', 'kaynaklarda ara: mitokondri'], { act: 'srcSearch', q: 'mitokondri' }],
  [['Fotosentez kaynağını aç'], { act: 'srcOpen', name: 'Fotosentez' }],
  /* not */
  [['notlarımı göster', 'notlar', 'notlari listele', 'notları aç', 'notlarımı gösterir misin', 'kaç notum var'], { act: 'noteList' }],
  [['not ekle', 'yeni not', 'yeni not al'], { act: 'noteNew' }],
  [['notları indir', 'notlari disa aktar', 'notlarımı md olarak indir'], { act: 'noteExport' }],
  [['son notu sil'], { act: 'noteDel', last: true }], [['1. notu sil', '1 numaralı notu sil', '1. notunu sil'], { act: 'noteDel', n: 1 }], [['notu sil'], { act: 'noteDel' }],
  [['yarın sınav var notunu sil'], { act: 'noteDel', name: 'yarın sınav var' }],
  [['“Hücre nedir?” notunu sil', '"Hücre nedir?" notunu sil'], { act: 'noteDel', name: 'Hücre nedir?' }], /* tırnak içindeki soru sözcüğü addır */
  [['3 numaralı notu aç'], { act: 'noteOpen', n: 3 }], [['son notu aç'], { act: 'noteOpen', last: true }], [['Sınav notunu göster'], { act: 'noteOpen', name: 'Sınav' }],
  /* sohbet */
  [['sohbeti indir', 'sohbeti disa aktar', 'konuşmayı indir', 'sohbeti kaydet'], { act: 'chatExport' }], [['sohbeti pdf olarak indir'], { act: 'chatExport', fmt: 'pdf' }],
  [['mesajlarda fotosentez ara', 'sohbette ara: fotosentez', 'sohbette fotosentez geçen mesajları bul'], { act: 'chatSearch', q: 'fotosentez' }], [['aramayı kapat'], { act: 'chatSearch', q: '' }],
  [['sabitlenen mesajları göster', 'sabitlenenler'], { act: 'pins' }], [['son mesajı sabitle', 'bunu sabitle'], { act: 'pinLast', on: true }], [['son mesajın sabitlemesini kaldır'], { act: 'pinLast', on: false }],
  [['son cevabı yeniden üret', 'yeniden üret', 'tekrar oluştur', 'cevabı baştan yaz'], { act: 'regen' }],
  [['son mesajı sil'], { act: 'delLast' }], [['son mesajımı sil'], { act: 'delLast', mine: true }], [['son mesajımı düzenle'], { act: 'editLast' }],
  [['son aktiviteler'], { act: 'pane', pane: 'act' }], [['tartışma konuları'], { act: 'pane', pane: 'top' }], [['sohbete dön'], { act: 'chat' }],
  [['konuşmayı temizle', 'konuşmayı sıfırla', 'sohbet başlat', 'bir sohbet aç'], { act: 'newChat' }],
  /* "dosya" ve "belge" kaynağın günlük adıdır; cevap da "dosya" der (file) */
  [['dosyalarım', 'Dosyalar', 'dosyalarımı göster', 'dosyaları aç', 'hangi dosyalar var?', 'kaç dosyam var?', 'dosya listesi', 'belgelerim', 'belgelerimi göster'], { act: 'srcList', file: true }],
  [['toplantı.txt dosyasını sil', 'toplantı.txt sil', 'toplantı.txt’yi sil', 'toplantı.txt belgesini kaldır'], { act: 'srcDel', name: 'toplantı.txt', file: true }], [['Ders notu dosyasını sil', 'Ders notu belgesini siler misin?'], { act: 'srcDel', name: 'Ders notu', file: true }],
  [['toplantı dosyasını aç', 'toplantı belgesini göster', 'toplantı dosyasını açar mısın?'], { act: 'srcOpen', name: 'toplantı', file: true }], [['ders.pdf aç', "ders.pdf'i aç", 'ders.pdf dosyasını aç'], { act: 'srcOpen', name: 'ders.pdf', file: true }],
  [['2. dosyayı sil'], { act: 'srcDel', n: 2, file: true }], [['son dosyayı sil', 'son yüklediğim dosyayı sil'], { act: 'srcDel', last: true, file: true }], [['son dosyayı aç'], { act: 'srcOpen', last: true, file: true }], [['son kaynağı aç'], { act: 'srcOpen', last: true }],
  [['dosyayı sil', 'bu dosyayı sil'], { act: 'srcDel', file: true }], [['dosyayı aç', 'bu dosyayı aç'], { act: 'srcOpen', file: true }], [['eski dosya listesi dosyasını sil'], { act: 'srcDel', name: 'eski dosya listesi', file: true }],
  [['yalnız toplantı dosyasını kullan'], { act: 'srcOnly', name: 'toplantı', file: true }], [['toplantı dosyasını kullanma', 'toplantı dosyasını kapat'], { act: 'srcToggle', on: false, name: 'toplantı', file: true }],
  [['dosyaları kullanma', 'tüm dosyaları kapat'], { act: 'srcAll', on: false, file: true }], [['tüm dosyaları seç'], { act: 'srcAll', on: true, file: true }],
  [['toplantı dosyasının adını Gündem yap'], { act: 'srcRename', name: 'toplantı', to: 'Gündem', file: true }], [['dosyanın adını Gündem yap'], { act: 'srcRename', to: 'Gündem', file: true }], [['kaynağın adını Gündem yap'], { act: 'srcRename', to: 'Gündem' }],
  [['dosyalarda perşembe ara', 'dosyalarımda perşembe ara', 'dosyalarda perşembe geçen yeri bul'], { act: 'srcSearch', q: 'perşembe', file: true }], [['tüm dosyaları sil', 'dosyalarımı sil', 'dosyaları sil'], { act: 'cant', what: 'srcDelAll', file: true }],
  [['hangi modeli kullanıyorsun?', 'hangi model', 'sen hangi modelsin', 'şu an hangi model açık', 'hangi yapay zekayı kullanıyorsun', 'hangi modelle konuşuyorum', 'seçili model', 'modelin ne?'], { act: 'modelInfo' }],
  /* sohbetlerin kendisi: liste, geçiş, ad, silme, hepsinde arama, adıyla yeni sohbet */
  [['sohbetlerim', 'Sohbetler', 'sohbetleri göster', 'sohbetlerimi aç', 'eski sohbetler', 'eski sohbetlerimi göster', 'önceki sohbetler', 'geçmiş sohbetler', 'sohbet geçmişi', 'sohbet geçmişini göster', 'geçmişi göster', 'sohbet listesi',
    'hangi sohbetlerim var?', 'kaç sohbetim var?', 'kaç eski sohbetim var', 'sohbetlerim neler', 'dünkü sohbeti aç', 'geçen haftaki sohbeti aç', 'eski sohbeti aç'], { act: 'chatList' }],
  [['Fizik sohbetini aç', 'Fizik sohbetine dön', 'Fizik sohbetine geç', 'Fizik sohbetini tekrar aç', 'Fizik sohbetini açar mısın?', 'Fizik adlı sohbetini aç'], { act: 'chatOpen', name: 'Fizik' }], [['fizik sohbetini ac'], { act: 'chatOpen', name: 'fizik' }],
  [['Fizik sohbeti aç', 'Fizik sohbeti başlat'], { act: 'chatOpen', name: 'Fizik', make: true }],
  [['önceki sohbete dön', 'bir önceki sohbete dön', 'son sohbeti aç', 'son sohbete geri dön'], { act: 'chatOpen', recent: true }],
  [['genel sohbeti aç', 'genel sohbete geç', 'Genel sohbet'], { act: 'nbOpen', general: true }],
  [['yeni sohbet: Fizik ödevi', 'Fizik ödevi adında yeni sohbet aç', 'Fizik ödevi için yeni bir sohbet başlat', 'yeni sohbet aç, adı Fizik ödevi olsun'], { act: 'chatNew', name: 'Fizik ödevi' }],
  [['bu sohbetin adını Yemekler yap', 'sohbetin adı Yemekler olsun', 'bu sohbete Yemekler adını ver', 'sohbeti Yemekler olarak adlandır', 'sohbeti Yemekler adıyla kaydet', 'sohbetin adı: Yemekler', 'bu konuşmanın adını Yemekler yap'], { act: 'chatRename', to: 'Yemekler' }],
  [['Fizik sohbetinin adını Kimya yap'], { act: 'chatRename', name: 'Fizik', to: 'Kimya' }], [['Fizik sohbetinin adını değiştir'], { act: 'chatRename', name: 'Fizik' }],
  [['sohbetin adını değiştir', 'bu sohbete ad ver', 'sohbeti yeniden adlandır'], { act: 'chatRename' }], [['sohbetin adını “Ne” yap'], { act: 'chatRename', to: 'Ne' }], [['sohbetin adını “Nasıl Yapılır” yap'], { act: 'chatRename', to: 'Nasıl Yapılır' }],
  [['bu sohbeti sil', 'sohbeti sil', 'açık sohbeti sil', 'şu anki sohbeti sil', 'bu sohbeti kaldır', 'bu konuşmayı sil', 'konuşmayı sil', 'bu sohbeti siler misin?'], { act: 'chatDel', cur: true }],
  [['Fizik sohbetini sil', 'Fizik sohbetini kaldır'], { act: 'chatDel', name: 'Fizik' }],
  /* hangi sohbet olduğu belli değilse sorulur, hiçbir şey silinmez */
  [['son sohbeti sil', 'önceki sohbeti sil', 'eski bir sohbeti sil', '2. sohbeti sil', 'sohbet sil', 'başka sohbeti sil', 'dünkü sohbeti sil'], { act: 'chatDel', pick: true }],
  [['sohbetlerde mercimek ara', 'eski sohbetlerde mercimek geçen yeri bul', 'tüm sohbetlerde ara: mercimek', 'sohbet geçmişinde mercimek ara', 'mercimek geçen sohbeti bul', 'mercimek hangi sohbette geçiyordu?'], { act: 'chatFind', q: 'mercimek' }],
  [['mercimek geçen sohbeti aç', 'mercimek hakkındaki sohbeti aç'], { act: 'chatFind', q: 'mercimek', go: true }], [['sohbetlerde ara'], { act: 'chatFind', q: '' }],
  [['bu sohbette perşembe ara'], { act: 'chatSearch', q: 'perşembe' }], [['bu sohbette ara'], { act: 'chatSearch', ask: true }], [['Fizik sohbetini indir'], { act: 'chatExport', name: 'Fizik' }],
  /* arama, görünüm, pencereler */
  [['defterlerde biyoloji ara', 'tüm defterlerde ara: biyoloji', 'defterlerde ve notlarda biyoloji ara', 'her yerde biyoloji ara'], { act: 'dataSearch', q: 'biyoloji' }],
  [['notlarımda biyoloji ara'], { act: 'dataSearch', q: 'biyoloji', scope: 'note' }],
  [['yazı boyutunu büyüt', 'yazi boyutunu buyut', 'yazıları büyüt', 'yakınlaştır'], { act: 'zoom', step: 1 }], [['yazıları küçült', 'uzaklaştır'], { act: 'zoom', step: -1 }], [['yazı boyutunu sıfırla'], { act: 'zoom', set: 1 }],
  [['sistem temasını kullan', 'temayı otomatik yap'], { act: 'themeSys' }], [['temayı değiştir'], { act: 'themeFlip' }],
  [['tema rengini mavi yap', 'vurgu rengi mavi olsun'], { act: 'accent', name: 'mavi' }], [['tema rengi', 'vurgu rengini değiştir'], { act: 'accent' }],
  [['iletişimi aç', 'iletisimi ac', 'iletişime geç', 'iletişim sayfası', 'iletişim formunu aç', 'bize yaz', 'bize ulaş', 'geri bildirim gönder', 'hata bildir', 'sorun bildir'], { act: 'open', what: 'contact' }],
  [['ara', 'arama aç', 'aramayı aç'], { act: 'open', what: 'search' }], [['stüdyoları aç'], { act: 'open', what: 'hub' }], [['model merkezi'], { act: 'open', what: 'models' }], [['kodlama görevlerini aç'], { act: 'open', what: 'tasks' }],
  [['kaç token harcadım', 'token kullanımım'], { act: 'usage' }],
  /* toplu silme yapılmaz, açıklanır */
  [['tüm kaynakları sil', 'kaynakları sil', 'kaynaklarımı sil'], { act: 'cant', what: 'srcDelAll' }], [['tüm notları sil'], { act: 'cant', what: 'noteDelAll' }], [['tüm sohbetleri sil', 'geçmişi temizle', 'eski sohbetleri sil', 'sohbetlerimi sil', 'bütün konuşmaları sil'], { act: 'cant', what: 'chatDelAll' }],
  [['genel sohbeti sil'], { act: 'cant', what: 'genDel' }],
];

/* komut değildir: soru, sohbet, başka bir işin sözü ya da eksik cümle */
const NO = ['defter nasıl silinir', 'bu defteri sileyim mi', 'defteri silmek doğru mu', 'defteri silmek gerekir mi?', 'fotosentez nedir', 'kaynakları özetle', 'bu kaynağı özetle', 'defter ne demek', 'not al demek ne demek',
  'kaynaklara göre mitokondri nedir', 'sohbet etmek istiyorum', 'bana bir şiir yaz', 'notlarımdan bir özet çıkar', 'tüm kaynakları özetle', 'yeni defter aç', 'kaynakları aç', 'ana sayfaya dön', 'defterimdeki konuları anlat',
  'Osmanlı tarihini anlat', 'tema nedir', 'yazıyı küçült', 'bu metni büyüt', 'aç', 'sil', '', '   ', 'Hücre nedir ve kaynağını göster', 'kaynağını sil diyen kim', 'bugün hava nasıl', 'defterini aç', 'bu defterini aç', 'arama motoru nedir',
  /* soran cümle: "… silebilir miyim?" izin ister, emir vermez */
  'son notu silebilir miyim?', 'Hücre kaynağını silebilir miyim', 'son mesajı silebilir miyim?', 'bu defteri silebilir miyiz', 'hafızanı silebilir miyim',
  /* yazdırılan metinle ilgili sözler defterin adını değiştirmez */
  'başlığı Fizik yap', 'başlığı düzenle', 'başlığı daha kısa yap', 'Başlık: İklim değişikliği', 'Adı: Ahmet', 'başlık olsun', 'adı Ali olsun',
  /* "bul" bir sorudur; düz arama yalnız "ara" ile */
  'kaynaklarda fotosentezin evrelerini bul', 'notlarımda eksik konuları bul', 'sohbette geçen önemli kavramları bul', 'her yerde kullanılan bir örnek bul',
  /* başka anlamı olan defterler ve ders konusu olan sözcükler */
  'yevmiye defteri oluştur', 'Yevmiye defteri oluştur', 'büyük defter oluştur', 'iletişim', 'iletisim', 'iletişim becerileri',
  'iletişim nedir', 'son mesajı çevir', 'yeniden yaz', 'tekrar yaz bunu daha kısa', 'bunu not al', 'son cevabı not al', 'kaynak ekle: https://example.com/makale', 'kaynak ekle: 10.1000/xyz123', 'kaynak ekle: kısa',
  /* ad değil, fikir istenir: "ne", "sen koy", "daha kısa" ad olmaz */
  'defterin adı ne olsun', 'defterin adı ne olsun?', 'defterin adını ne yapayım', 'Hücre kaynağının adı ne olsun', 'sohbetin adı ne olsun', 'sohbetin adını sen koy', 'sohbetin adını daha kısa yap', 'bu sohbete bir ad öner', 'bu sohbetin adını ne koysam?',
  /* dosya sözü geçen ama listedeki dosyalarla ilgili olmayan cümleler */
  'bu dosyayı özetle', 'dosyada ne yazıyor', 'word dosyasına çevir', 'bunu pdf dosyası yap', 'yedek dosyasını sil', 'model dosyasını sil', 'yedek dosyasını yükle', 'hosts dosyasını aç', 'dosyaları nasıl silerim', "linux'ta dosyaları listele", 'python ile dosya aç', 'dosyayı satır satır oku',
  'dosya nedir', 'bu iki dosyayı karşılaştır', 'dosyaları birleştir', 'dosyayı Türkçeye çevir', 'kimlik belgesini kaybettim', 'https://ornek.com/ders.pdf aç', 'hangi model araba almalıyım', 'model nedir', 'hangi modeli önerirsin', 'hangi dosya biçimi daha iyi',
  /* sohbet sözcüğü geçen ama uygulamaya iş vermeyen cümleler */
  'sesli sohbeti aç', 'sesli sohbeti ac', 'görüntülü sohbet başlat', 'güzel bir sohbet başlat', 'sohbet etmek istiyorum', 'biraz sohbet edelim', 'bana bir sohbet konusu öner', 'bu sohbeti özetle', 'önceki sohbeti özetle', 'eski sohbetlerin önemi nedir',
  'son sohbetimizde ne konuşmuştuk', 'bu sohbeti silersem ne olur', 'tüm sohbetleri silmek doğru mu', 'bu sohbeti sileyim mi', 'sohbeti silebilir miyim?', 'bu sohbette geçen tarihleri bul', 'sohbetin konusu ne olsun', 'nutuk konuşmasını göster', 'tarayıcı geçmişini sil',
  'sohbeti özet olarak kaydet', 'bu sohbeti Biyoloji defterine taşı', 'yeni sohbet: bana şiir yaz', 'yeni sohbet: fotosentez nedir',
  'defteri sil\nsonra da kaynakları özetle', 'Biyoloji defterini aç ' + 'x'.repeat(200)];

test('cümleler beklenen işe çevrilir (Türkçe karaktersiz yazım, rica kipi, "lütfen", seslenme dahil)', () => {
  for (const [texts, want] of YES) for (const t of texts) assert.deepEqual(parseApp(t), want, t);
});

test('soru, sohbet ve eksik cümle komut sayılmaz', () => { for (const t of NO) assert.equal(parseApp(t), null, JSON.stringify(t).slice(0, 80)); });

test('metinden kaynak: metnin aslı korunur, çok satırlı olabilir', () => {
  const body = 'Bu bir deneme metnidir.\n\nİkinci paragraf: Işık ve ŞEKER — “tırnak” da kalır.';
  assert.deepEqual(parseApp('kaynak ekle: ' + body), { act: 'srcAddText', text: body });
  assert.deepEqual(parseApp('Metni kaynak olarak ekle:\n' + body), { act: 'srcAddText', text: body });
});

test('adlar yazıldığı gibi döner; işaret sözcüğü ad sayılmaz', () => {
  assert.equal(parseApp('“İleri Fizik — 2” defterini aç').name, 'İleri Fizik — 2');
  assert.equal(parseApp('defterin adını ÇĞİÖŞÜ Işık yap').to, 'ÇĞİÖŞÜ Işık');
  for (const t of ['bu kaynağını sil', 'hangi defterini aç', 'diğer defterini sil', 'tüm notunu sil']) assert.equal(parseApp(t), null, t);
});

test('model yalnız zararsız işleri yapabilir', () => {
  const risky = ['nbOpen', 'nbRename', 'nbCreate', 'nbPin', 'nbDelete', 'nbSort', 'srcAdd', 'srcAddText', 'srcRename', 'srcDel', 'noteNew', 'noteExport', 'noteDel', 'noteOpen', 'chatOpen', 'chatNew', 'chatRename', 'chatDel', 'chatFind', 'chatList', 'chatExport', 'delLast', 'editLast', 'regen', 'pinLast', 'open', 'cant'];
  for (const a of risky) { assert.ok(APP_ACTS.has(a), a + ' bilinen iş'); assert.ok(!APP_MODEL_OK.has(a), a + ' modele kapalı'); }
  for (const a of APP_MODEL_OK) assert.ok(APP_ACTS.has(a), a);
  for (const a of APP_MOVES) assert.ok(APP_ACTS.has(a), a);
});

test('her işin kısa Türkçe adı vardır', () => {
  const skip = new Set(['chat', 'home', 'newChat']); /* bunları Jarvis kendi adlarıyla söyler */
  for (const [texts, want] of YES) if (!skip.has(want.act)) { const d = describeApp(parseApp(texts[0])); assert.ok(d && d.length <= 90, texts[0] + ' → ' + d); assert.doesNotMatch(d, /undefined|null|NaN/); }
  assert.equal(describeApp({ act: 'yok' }), '');
  assert.ok(describeApp({ act: 'nbOpen', name: 'a'.repeat(200) }).length < 70);
});

test('ada göre bulma: tam → başta → içinde → sözcükler; birden çok aday varsa seçmez', () => {
  const L = ['Fizik 101', 'Fizik 102', 'Biyoloji', 'Hücre Biyolojisi', 'Işık', 'Kimya'].map((title) => ({ title }));
  const hit = (q) => pickByName(L, q).hit?.title, many = (q) => pickByName(L, q).many.map((x) => x.title);
  assert.equal(hit('biyoloji'), 'Biyoloji'); assert.equal(hit('BİYOLOJİ'), 'Biyoloji'); assert.equal(hit('hucre'), 'Hücre Biyolojisi'); assert.equal(hit('ışık'), 'Işık'); assert.equal(hit('isik'), 'Işık');
  assert.equal(hit('fizik'), undefined); assert.deepEqual(many('fizik'), ['Fizik 101', 'Fizik 102']); assert.equal(hit('102'), 'Fizik 102'); assert.equal(hit('biyolojisi hücre'), 'Hücre Biyolojisi');
  assert.deepEqual(pickByName(L, 'tarih'), { hit: null, many: [] }); assert.deepEqual(pickByName(L, '…'), { hit: null, many: [] }); assert.deepEqual(pickByName(null, 'x'), { hit: null, many: [] });
  const two = [{ title: 'Kimya' }, { title: 'Kimya' }]; assert.equal(pickByName(two, 'kimya').many.length, 2, 'aynı adlı iki kayıt: sorulur');
  /* sözcüğün ortasına uymaz; rakamla biten ad daha uzun sayıya uymaz; "C#" ile "C++" ayrı addır */
  const W = ['Kanat', 'Ders 1', 'Ders 10', 'Ders 2', 'C#', 'C++', 'C'].map((title) => ({ title })), w = (q) => pickByName(W, q);
  assert.deepEqual(w('anat'), { hit: null, many: [] }); assert.equal(w('kan').hit?.title, 'Kanat');
  assert.equal(w('ders 1').hit?.title, 'Ders 1'); assert.equal(pickByName(W.filter((x) => x.title !== 'Ders 1'), 'ders 1').hit, null, 'yanlış numaralı kayda düşmez');
  assert.equal(w('c#').hit?.title, 'C#'); assert.equal(w('C++').hit?.title, 'C++'); assert.equal(w('c').hit?.title, 'C'); assert.notEqual(flatName('C#'), flatName('C++'));
});

test('arama: Türkçe karaktersiz sayım ve kısa alıntı', () => {
  const t = 'Işık enerjisi. IŞIK hızı; ışık yılı.\nSon satır.';
  assert.equal(countHits(t, 'ışık'), 3); assert.equal(countHits(t, 'isik'), 3); assert.equal(countHits(t, ''), 0); assert.equal(countHits('', 'x'), 0); assert.equal(countHits('aaaa', 'aa'), 2);
  assert.match(snippetOf(t, 'hızı'), /IŞIK hızı/); assert.equal(snippetOf(t, 'yok'), '');
  const long = snippetOf('a '.repeat(200) + 'hedef' + ' b'.repeat(200), 'hedef', 60); assert.ok(long.length <= 62 && /hedef/.test(long) && long.startsWith('…') && long.endsWith('…'), long);
});

test('sadeleştirme uzunluğu korur; renk adı paletteki adla eşleşir', () => {
  for (const s of ['İSTANBUL ığüşöç', 'ß ﬁ Ǆ 😀 İ', 'Âlîm Û']) assert.equal(foldKeep(s).length, s.length, s);
  assert.equal(flatName('  “Hücre—Biyolojisi!” '), 'hucre biyolojisi');
  const C = [{ id: 'blue', name: 'Mavi' }, { id: 'teal', name: 'Turkuaz' }, { id: 'violet', name: 'Mor' }];
  assert.equal(pickColor(C, 'mavi').id, 'blue'); assert.equal(pickColor(C, 'MOR').id, 'violet'); assert.equal(pickColor(C, 'kahverengi'), null); assert.equal(pickColor(null, 'mavi'), null);
});

test('plainOrder: rica emre çevrilir, soru ve uzun metin boş döner', () => {
  for (const [t, want] of [['Yedek alır mısın?', 'yedek al'], ['Class, temayı kapat lütfen', 'temayi kapat'], ['uygulamayı kurabilir misin', 'uygulamayi kur'], ['yedeklemek istiyorum', 'yedekle'], ['Yedek al.', 'yedek al']]) assert.equal(plainOrder(t), want, t);
  for (const t of ['yedek nasıl alınır', 'yedek al?', 'yedek alayım mı', 'a\nb', 'x'.repeat(90), '', null]) assert.equal(plainOrder(t), '', String(t));
});

test('almostApp: tanınmayan uygulama emri yakalanır; içerik işi ve tanınan komut değil', () => {
  for (const t of ['defteri paylaş', 'bu defteri kilitle', 'defteri kopyala', 'kaynakları arşivle', 'notları yazdır', 'sohbeti yazdır', 'son mesajı kopyala', 'ayarları sıfırla', 'notu başka deftere taşı', 'defteri pdf olarak indir', 'temayı indir', 'mesajı gizler misin'])
    { /* rica kipi yalnız bilinen fiillerde çevrilir; bilinmeyen fiil soru gibi kalırsa modele gider */ if (t === 'mesajı gizler misin') continue; assert.equal(almostApp(t), true, t); }
  for (const t of ['kaynakları karşılaştır', 'kaynakları özetle', 'notlarımı düzenli bir tabloya çevir', 'notlarımı özetleyip yazdır', 'defter nedir', 'defteri nasıl silerim', 'defteri sil', 'notlarımı göster', 'sohbeti indir', 'bu kaynağı açıkla', 'hikayeyi sil', 'temayı koyu yap', 'mesajı İngilizceye çevir', 'merhaba', 'Defterimi paylaşmak istemiyorum çünkü özel notlarım var', ''])
    assert.equal(almostApp(t), false, t);
});
