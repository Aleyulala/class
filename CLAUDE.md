# Class — çalışma kuralları

## Değişiklikler doğrudan main dalına (kullanıcının kararı, 2026-12-09)

Depo sahibi PR yerine doğrudan `main` dalına gönderilmesini istedi.

- Testler (Node + e2e PC/telefon) geçtikten sonra `main` üzerinde commit at ve `git push origin main` ile gönder.
- Göndermeden önce `git fetch origin main` yap; yerel `main` geride kaldıysa yalnızca ileri sar (`git merge --ff-only`).
- Zorla gönderme (force-push) ve geçmişi yeniden yazma yok.
- PR'da yazılacak özet (ne değişti, testler, doğrulanmayanlar) commit mesajına ve kullanıcıya verilen cevaba yazılır.
- Gönderim yalnızca `origin` = `Aleyulala/class` deposuna yapılır.
- Kullanıcı PR isterse aşağıdaki kural geçerlidir.

## Geçerli yön: Google Material (kullanıcının kararı, 2026-12-27)

Depo sahibi: "material tasarımı Google gibi olsaydı iyiydi, şu an Hot Wheels oyunu gibi oldu. Blogger'a da GitHub'a da el at." Aşağıdaki eski satırlarla çelişen her yerde bu bölüm geçerlidir.

- Görünüş Google'ın kendi uygulamaları gibidir (Material 3): sakin, düz, nötr yüzeyler; bol boşluk; orta kalınlıkta (500) başlık; harf arası normal; renkli bant, dev rakam, eğik kolaj, siyah-mavi geçiş ve oyuncu havası yok. "Aşırı gaming", "köşeli çizim" ve "Lumia / Windows 8 kareleri" kararları bununla değişti.
- "Bütün kutular etiket kutularıyla aynı" kuralı durur; ortak köşe artık **12px**'tir ve etiket kutuları da 12px'tir. Tek belirteçten gelir (`--gx-k`), yere göre değişmez. Yuvarlak kalanlar aynıdır (kişi resimleri, noktalar, anahtarlar, oynat düğmesi, ilerleme halkası).
- Düzen değişmedi: kanallar, sahne, birbirinden farklı raflar, yazı sayfası. Mobil alt menünün tasarımına dokunulmaz ve cam kalır. Tek vurgu rengi, bütün görünen kapaklar, "1 / 10" sayacı ve yorum kuralları aynen geçerlidir.
- Tam ekran bölümü en önemli parçadır ("çok ama çok ama çok geliştir"). Üç site aynı görüntüleyiciyi kullanır: `docs/panel/izle-1.js` ve `izle-1.css`.
- Class ve Saved ana sayfası bloglardaki televizyon düzenindedir ("birebir aynı", 2026-12-27); siteye özel olan yalnız içeriktir.
- Kapakta video önizlemesi (kullanıcının isteği, 2026-12-27: "YouTube'daki gibi gif gibi"): YouTube videosu olan yazının kapağında durunca (fare, klavye ya da telefonda ekranın ortası) videonun kareleri ve ardından sessiz video kısa süre oynar, ayrılınca kapak geri gelir. "Kapağın üstüne hiçbir şey gelmez" kuralının tek istisnasıdır. İşi `docs/panel/onizle-1.js` yapar; hazır video listesi `docs/panel/onizle.json` içindedir, yeni yazılar kendiliğinden bulunur.
- Tab ve ok tuşlarıyla seçme dört sitede (iki blog, Class, Saved) aynıdır; kararı tek dosya verir: `docs/panel/gez-1.js` (Saved'de eşi `src/utils/gez-1.js`). Seçilen her zaman ekrandadır ve açık renk (`--pn-t`) ince çerçeve alır, nokta göstergesi yoktur; Tab'a basılmadan oklar sayfayı kaydırır (kullanıcının isteği, 2026-12-30).
- Üst çubuktaki arama kutusu dört sitede aynı yerdedir: ekranın ortasında, 44px yüksek, 300–480px geniş dikdörtgen; dik telefonda yoktur, alt menüdeki "Ara" yeter (kullanıcının isteği, 2026-12-30).
- Ad, şehir ve "Takip et" kutusu dört sitede aynı ölçüdedir: 88px resim, 26px ad, 48px dolu düğme. Sol menünün altındaki harf düğmesi kalktı (2026-12-30).
- Alttan açılan bütün pencereler (küçük olanlar ve Feed de) yukarı kaydırınca tam ekran olur; yeni pencere eklenince de böyle olmalıdır (kullanıcının isteği, 2026-12-30).
- `docs/panel/sohbet-kur.html` kullanıcının isteğiyle silindi; geri eklenmez (2026-12-30).
- Reklam yerinde gerçek reklam yoksa sahibinin Plus UI resim kaydırıcısı durur: geniş şerit, eni boyunun 2,5 katı, ad ve alt yazı altta resmin üstünde. Ana sayfada aynı resimler iki kez görünmez; etiket sayfasında cihazda saklanan listeden kurulur. Boş panelde "Sitelerimizden" kareleri artık çıkmaz.

## Tasarım kuralı: bütün kutular etiket kutusu gibi (kullanıcının kararı, 2026-12-25)

Depo sahibi: "tüm kareler dikdörtgenler … her neye tasarım yapıyorsan bunu asla unutma". Panel, Blogger teması, Class ve sonraki her tasarım için geçerlidir.

- Kare ve dikdörtgen olan her şey (düğme, kart, pencere, yazı kutusu, sekme, çip, resim) sitedeki etiket kutularıyla aynıdır:
  köşe **4px** (2026-12-27'den beri 12px, yukarıda), zemin düz dolgu, görünür kenar çizgisi yok (1px saydam; üzerine gelince ya da odakta vurgu rengi).
- Yuvarlak kalanlar: kişi resimleri, nokta ve çizgi göstergeleri, aç/kapa anahtarları, oynat düğmesi, ilerleme halkası.
- Blog yazısının altında yorumlar kendiliğinden görünmez; yalnız "Yorumlar" düğmesi durur.
- Telefon yan çevrilince soldaki menüde "+" düğmesi olmaz (kullanıcının kararı, 2026-12-25).
- Kaydırıcıların altında çizgi ya da nokta dizisi olmaz; gerekiyorsa yalnız "1 / 10" yazısı (kullanıcının kararı, 2026-12-25).
- Bütün Plus UI siteleri (iki blog, Class, sonra Saved ve Google Script sayfaları) aynı stildedir: renk, yazı, köşe, çubuk, düğme, pencere, hareket. Ana sayfanın düzeni ve kartları siteden siteye farklıdır (kullanıcının kararı, 2026-12-25).
- Blogda "RSS ile takip et" yok (kullanıcının kararı, 2026-12-25).
- Renk tektir: seçilen tema rengi ve onun tonları (dolu, hafif, nötr). Kareler, çizimler ve kartlar rengarenk olmaz (kullanıcının kararı, 2026-12-25).
- Kareler Lumia / Windows 8 başlangıç ekranı gibi irili ufaklıdır: küçük, orta, geniş, büyük; düğmeler düz ve pürüzsüzdür (kullanıcının kararı, 2026-12-25).
- Oyun havası renkle değil çizimle verilir: kendi çizdiğimiz tek renk, köşeli SVG'ler (kristal, kalkan, kupa, kılıç, roket…). Başka markaların logosu kullanılmaz (kullanıcının kararı, 2026-12-25).
- Aramada "Etiketler" bölümü yok (Class, Saved, bloglar) (kullanıcının kararı, 2026-12-25).
- Class ve Saved ana sayfasında yazı kaydırıcısı, forum kaydırıcısı ve "Sitelerimiz" paneli; en altta "Feed" ve "Görünümü düzenle" bulunur. Class'ın sol menüsünde "Görevler" yoktur (kullanıcının kararı, 2026-12-25).
- Class, Saved ve Feed'de yazı kartları ve "Konu dışı" rafı birbirinin aynıdır (bloglar 2026-12-26'da televizyon düzenine geçti, aşağıda). Dikdörtgen kapak resmi her yerde (yazı kartları, sabit yazı, raf, benzer yazılar) kenarına kadar bütün görünür: kesilmez, üstüne yazı ya da düğme gelmez. "Konu dışı" = etiketi `öneri` olan yazılar (kullanıcının kararı, 2026-12-25).
- Varsayılan renk sitenin profil resminden gelir: ALİ avatarı olanlar (ALİ blogu, Class, Feed) altın sarısı `#ecb22e` / açık temada `#dda21f` (üstünde koyu yazı); NSONE avatarı olanlar (NSONE blogu, Saved) petrol yeşili `#4fa9ad` / açık temada `#2f7478`. Okurun bilerek seçtiği renk korunur (kullanıcının kararı, 2026-12-25).
- Reklam panelleri yana kayan karelerdir, yalnız "1 / 5" yazar. Gerçek reklam kendiliğinden kaymaz, üstüne hiçbir şey gelmez (kullanıcının kararı, 2026-12-25). Boş panel için 2026-12-27 kararına bakılır.
- Kaydırıcı slaytı eski Plus UI gibidir: resim kutuyu doldurur, adı ve alt yazısı altta resmin üstünde durur, her yeri bağlantıdır; sayaç, oklar ve büyütme resmin altındadır. Etiket kutuları ve Saved'in koleksiyon kareleri de resimlidir. Yazı kartlarının kapağı yine bütün görünür, üstüne hiçbir şey gelmez (kullanıcının kararı, 2026-12-25).
- Bloglarda her etiketin yazıları "Konu dışı" gibi kendi kayan rafındadır (kullanıcının kararı, 2026-12-25).
- Sol menünün altında kendi kendine dönen iki satır durur (sayfalar, hesaplar): bloglar, Class ve Saved (kullanıcının kararı, 2026-12-25).
- Alttan açılan her pencere yukarı çekince tam ekran olur, aşağı çekince önce eski boyuna döner, sonra kapanır (kullanıcının kararı, 2026-12-25).
- Blogun eski yorum penceresi hiçbir zaman görünmez; onu açan düğme de eklenmez (kullanıcının kararı, 2026-12-25).
- Class'ın sohbet kutusunda yalnız "+" ve Gönder / Durdur bulunur; dosya ekleme ve mikrofon "+" menüsündedir (kullanıcının kararı, 2026-12-25).
- "Guilded gibi kaliteli" ve "aşırı gaming" (kullanıcının kararı, 2026-12-25; sakin yüzey denemesi yetersiz bulundu): fark bir bakışta belli olur. Üst çubuk, alt menü, açılan pencerelerin arkası ve resim üstündeki küçük kutular buzlu camdır (bulanık; "düz dolgu" kuralının tek istisnası, desteklenmeyen yerde düz dolgu). Güçlü oyuncu havası: köşeli kendi çizimlerimiz, irili ufaklı kareler, iri yazı, canlı basma ve kaydırma hareketi. Tek vurgu rengi, 4px köşe, marka logosu yok; yazı her yerde rahat okunur, hareketi azaltta durur.
- Parlama yok: ışıma, neon gölge ve süs geçişi hiçbir sitede kullanılmaz; yüzeyler mattır, vurgu rengi az yerde ve düz durur (kullanıcının kararı, 2026-12-26; "parlıyor la", no-slop-ui).
- Buzlu cam tek ve sakin bir malzemedir: arkası bulanık ve koyultulmuş, ince iç kenar ışığı var, üstündeki yazı rahat okunur. Mobil menü (alt çubuk, yan çevrilince soldaki şerit, sol menü) kesinlikle camdır (kullanıcının kararı, 2026-12-26).
- Mobil alt menüde bulunulan sayfa gri kutudadır: simgesi tema renginde ince çizgi, adı kalın; ötekiler beyaz çizgi. Dolu renkli kutu denendi, beğenilmedi (kullanıcının kararı, 2026-12-26).
- Profil resmi ve ad sayfada bir kez, açıklama kutusunda durur (Steam profili düzeninde: büyük resim, ad, açıklama, takip, bağlantılar). Üst çubukta yalnız site adı yazar; sayfa tepesine ve sol menü başlığına resim ya da ad konmaz (kullanıcının kararı, 2026-12-26).
- Bloglar televizyon ana ekranı gibi ciddi ve sadedir (Netflix, Android TV, YouTube TV, Odysee, Mixer havası; logoları yok): raf başlıkları yalnız yazıdır, üzerine gelinen ya da seçilen kapak ince çerçeve alır (kullanıcının kararı, 2026-12-26).
- Blogların düzeni (kullanıcının kararı, 2026-12-26: "20 kat daha gelişmiş modern Mixer TV gibi, arayüzü komple"): en üstte kanallar (etiketler, kaydırınca üstte kalır), altında sahne (sabit yazı ve her kanalın en yeni yazısı; bütün kapak, iri ad, "Oku", küçük kapak şeridi, yalnız "1 / 6"; kendiliğinden ilerlemez), sonra birbirinden farklı raflar. Kart = bütün kapak + ad + tek satır (etiket · tarih); kutu, özet ve çip yok. Yazı sayfası izleme sayfası gibidir: kapak ya da video en üstte, ad, dört düğme tek sırada, "Sıradaki". Yarım kalan yazı "Kaldığın yerden" rafında durur (bilgi yalnız cihazda).
- Bloglarda kapalı sol menü her ekranda aynıdır: bilgisayar ve televizyonda da telefon yan çevrilince görünen beş simge aynı sırayla durur (Ana sayfa, Ara, Menü, Gece modu, Yukarı; yazı sayfasında Yorumlar), altta harf (kullanıcının sorusu, 2026-12-26: "PC'deki sol çekmece ile bendeki aynı değil gibi").
- Steam yıl özetindeki gibi eğik, tek renk kapaklar yalnız süs zeminidir: sayı kutusunun arkasında ve kapağı olmayan yazının boş karesinde. Gerçek kapakların üstüne efekt gelmez, onlar yine bütün görünür (kullanıcının kararı, 2026-12-26).
- Videolar gerçek tam ekranda oynar: yazıdaki tam ekran düğmesi doğrudan tam ekran açar; küçük pencere yalnız büyük pencerenin düğmesindedir (kullanıcının kararı, 2026-12-26).

## PR'lar yalnızca bu depoya: Aleyulala/class

Bu depo GitHub'da `DDYapayZeka/SansursuzLokalAIStudyosu-V2` deposunun kopyasıdır (fork).
Kopya depolarda GitHub sitesindeki "Compare & pull request" düğmesi ve `gh pr create`
PR'ı varsayılan olarak **üst depoya (Derin Düşünce)** açar. Bunu istemiyoruz.

- PR'ı her zaman depo adını açıkça yazarak aç:
  `gh api repos/Aleyulala/class/pulls -X POST -f title=… -f head=<dal> -f base=main -F body=@<dosya>`
- `gh pr create` kullanma.
- PR'ı açtıktan sonra yanıttaki `base.repo.full_name` alanının `Aleyulala/class` olduğunu denetle.
- Birleştirme: `gh api repos/Aleyulala/class/pulls/<no>/merge -X PUT -f merge_method=merge`
- `DDYapayZeka/*` depolarına PR, dal, yorum veya başka bir şey gönderme.
