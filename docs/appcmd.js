/* Uygulama komutları (v2.1.31) — saf; Node'da sınanır (tests/appcmd.test.mjs).
   Defter, kaynak, not, sohbet ve görünüm işleri yazıyla ya da sesle:
   "Biyoloji defterini aç", "defterin adını Fizik yap", "Hücre kaynağını sil", "yalnız Fotosentez kaynağını kullan",
   "notlarımı göster", "son notu sil", "sohbeti indir", "sohbette fotosentez ara", "yazıları büyüt", "defterlerde sınav ara"…
   Jarvis ayrıştırıcısı (jarvis.js parseJarvis) buraya sorar, işi app.js'deki appOp yapar; zincir ("… ve …"), "geri al",
   işlem geçmişi ve sesli yol Jarvis'ten gelir.
   Kurallar:
   - Cümle baştan sona kalıba uymalı ve kısa olmalı; çok satırlı metin yalnız "kaynak ekle: …" içindir.
   - Soru komut değildir ("defter nasıl silinir", "bu defteri sileyim mi", "son notu silebilir miyim?"); rica komuttur ("defteri siler misin", "silmek istiyorum").
   - Eşleştirme Türkçe karaktersiz yapılır ("hucre kaynagini kaldir"); adlar yazıldığı gibi (büyük harf, Türkçe karakter) döner.
   - Yeni ad istenen yerde soru sözü ad sayılmaz ("defterin adı ne olsun" modele gider): newName. Tırnak içindeki her söz addır.
   - Adı kayıtla eşleştirmek ayrı iştir (pickByName): tam → başta → içinde; birden çok aday varsa çağıran sorar. */

const FOLD = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const foldCh = (ch) => { const l = ch.toLocaleLowerCase('tr'); const x = l.length === ch.length ? l : ch; return FOLD[x] || x; };
/** Uzunluğu koruyan sadeleştirme (küçük harf, Türkçe karaktersiz): eşleşen yerin aslı ham metinden kesilebilir. */
export const foldKeep = (s) => { let o = ''; for (const ch of String(s ?? '')) o += foldCh(ch); return o; };

/* ---------- ön hazırlık: seslenme, "lütfen", rica kipi ---------- */
const WAKE = /^(?:(?:hey|hi|ok)\s+)?(?:jarvis|class|asistan)\s*[,:-]?\s+/;
const LEAD = /^(?:lutfen|hadi|simdi|bir\s+zahmet)\s+/;
const TAILW = /\s+(?:lutfen|rica\s+etsem|rica\s+ediyorum|hemen)$/;
/* [emir, geniş zaman, yeterlik, mastar] — "açar mısın", "açabilir misin", "açmak istiyorum" → "aç" */
const VERBS = [
  ['ac', 'acar', 'acabilir', 'acmak'], ['sil', 'siler', 'silebilir', 'silmek'], ['kaldir', 'kaldirir', 'kaldirabilir', 'kaldirmak'],
  ['goster', 'gosterir', 'gosterebilir', 'gostermek'], ['listele', 'listeler', 'listeleyebilir', 'listelemek'], ['sabitle', 'sabitler', 'sabitleyebilir', 'sabitlemek'],
  ['indir', 'indirir', 'indirebilir', 'indirmek'], ['ara', 'arar', 'arayabilir', 'aramak'], ['sec', 'secer', 'secebilir', 'secmek'],
  ['kullan', 'kullanir', 'kullanabilir', 'kullanmak'], ['adlandir', 'adlandirir', 'adlandirabilir', 'adlandirmak'], ['yap', 'yapar', 'yapabilir', 'yapmak'],
  ['gec', 'gecer', 'gecebilir', 'gecmek'], ['olustur', 'olusturur', 'olusturabilir', 'olusturmak'], ['ekle', 'ekler', 'ekleyebilir', 'eklemek'],
  ['kaydet', 'kaydeder', 'kaydedebilir', 'kaydetmek'], ['don', 'doner', 'donebilir', 'donmek'], ['kapat', 'kapatir', 'kapatabilir', 'kapatmak'],
  ['temizle', 'temizler', 'temizleyebilir', 'temizlemek'], ['degistir', 'degistirir', 'degistirebilir', 'degistirmek'], ['bul', 'bulur', 'bulabilir', 'bulmak'],
  ['cikar', 'cikarir', 'cikarabilir', 'cikarmak'], ['uret', 'uretir', 'uretebilir', 'uretmek'], ['sirala', 'siralar', 'siralayabilir', 'siralamak'],
  ['yukle', 'yukler', 'yukleyebilir', 'yuklemek'], ['duzenle', 'duzenler', 'duzenleyebilir', 'duzenlemek'], ['buyut', 'buyutur', 'buyutebilir', 'buyutmek'],
  ['kucult', 'kucultur', 'kucultebilir', 'kucultmek'], ['aktar', 'aktarir', 'aktarabilir', 'aktarmak'], ['oku', 'okur', 'okuyabilir', 'okumak'],
  ['getir', 'getirir', 'getirebilir', 'getirmek'], ['git', 'gider', 'gidebilir', 'gitmek'],
  ['al', 'alir', 'alabilir', 'almak'], ['kur', 'kurar', 'kurabilir', 'kurmak'], ['yedekle', 'yedekler', 'yedekleyebilir', 'yedeklemek'], ['baslat', 'baslatir', 'baslatabilir', 'baslatmak'],
];
const ASK = 'm[iu]s[iu]n(?:[iu]z)?'; /* yalnız "… misin?": "silebilir miyim?" soran kişidir, emir vermiyor */
const POLITE = VERBS.map(([imp, aor, abil, inf]) => [imp, new RegExp(`(^|\\s)(?:${aor}\\s+m[iu]s[iu]n(?:[iu]z)?|${abil}\\s+${ASK}|${inf}\\s+ist[ie]yorum)$`)]);
/** Rica kipindeki son fiili emre çevirir: { raw, f } (değişmediyse aynısı). */
function imperative(raw, f) {
  for (const [imp, rx] of POLITE) { const m = rx.exec(f); if (m) { const cut = m.index + m[1].length; const r = raw.slice(0, cut) + imp; return { raw: r, f: foldKeep(r), polite: true }; } }
  return { raw, f, polite: false };
}
/* soru: komut sayılmaz. (Liste soruları — "hangi defterler var", "kaç notum var" — ayrıca tanınır.) */
const QUESTION = /(?:^|\s)(?:nasil|neden|niye|nicin|nedir|ne\s+demek|ne\s+ise\s+yarar|acaba|m[iu]|m[iu]y[iu]m|m[iu]y[iu]z|m[iu]s[iu]n(?:[iu]z)?|m[iu]d[iu]r|m[iu]yd[iu])(?:\s|$)/;

/* tırnak içindeki ad soru sözcüğü taşıyabilir: “Hücre nedir?” notunu sil */
const bare = (f) => f.replace(/["“”«»][^"“”«»]*["“”«»]/g, ' ad ');

/* ---------- ad ---------- */
const QUOTE = /^["“”'‘’«»`]+|["“”'‘’«»`]+$/g;
const STOP = new Set(['bu', 'su', 'o', 'bir', 'yeni', 'yeni bir', 'baska', 'baska bir', 'not', 'son', 'en son', 'ilk', 'tum', 'butun', 'her', 'hangi', 'acik', 'bos', 'benim', 'hicbir', 'diger', 'ayni', 'bir tane', 'herhangi bir', 'onceki', 'sonraki', 'yalniz', 'sadece']);
/** Temiz ad ya da '' (boş, çok uzun, yalnız işaret sözcüğü). */
function nameOf(s) {
  const t = String(s || '').trim().replace(QUOTE, '').trim();
  if (!t || t.length > 80 || !/[\p{L}\p{N}]/u.test(t) || STOP.has(foldKeep(t))) return '';
  return t;
}
/* "defterin adı ne olsun", "sohbetin adını sen koy", "adını daha kısa yap": ad değil, fikir istenir. "Nasıl Yapılır" gibi soru sözüyle başlayan ad geçerlidir. */
const NOT_NAME = /^(?:(?:sence|acaba|peki)\s+)?(?:ne|neler|nasil|hangi|hangisi|kim|kac|sen|siz|kendin|boyle|soyle|oyle|sence)$|^(?:(?:daha|biraz)\s+\S+(?:\s+\S+)?)$/;
const newName = (n, raw) => (n && NOT_NAME.test(foldKeep(n)) && !new RegExp(`["“”'‘’«»]${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["“”'‘’«»]`).test(raw) ? '' : n);
/* sohbet adı yerinde geçen ama ad olmayan sözler: "sesli sohbeti aç", "genel sohbeti aç", "dünkü sohbeti aç" */
const NOT_CHAT = /^(?:sesli|yazili|goruntulu|canli|cevrimici|genel|grup|toplu|gizli|ozel|eski|en\s+eski|gecmis|dunku|bugunku|gecen|gecenki|evvelki|az\s+onceki|mevcut|simdiki|su\s+an|su\s+anki|su\s+an\s+acik|kisa|uzun|guzel|hos|arkadasca|samimi|tek|ilk|biraz|bir\s+az|bana|bize|benimle|seninle|onunla|kendi|hem|ve|ile)$|^(?:bir|bu|su|o)\s|\sbir$|^\d{1,3}\s*\.?$/;
const chatName = (n) => (n && NOT_CHAT.test(foldKeep(n)) ? '' : n);

/* (ön)(ad)(son) — ad ham metinden aynı yerden kesilir */
const P3 = (pre, suf) => new RegExp(`^(${pre})(.+?)(${suf})$`);
const take = (rx, f, raw) => { const m = rx.exec(f); if (!m) return null; const a = m[1].length; return nameOf(raw.slice(a, a + m[2].length)); };
/* (ön)(ad1)(orta)(ad2)(son) */
const P5 = (pre, mid, suf) => new RegExp(`^(${pre})(.+?)(${mid})(.+?)(${suf})$`);
const take2 = (rx, f, raw) => {
  const m = rx.exec(f); if (!m) return null;
  const a = m[1].length, b = a + m[2].length + m[3].length;
  const x = nameOf(raw.slice(a, a + m[2].length)), y = nameOf(raw.slice(b, b + m[4].length));
  return x && y ? [x, y] : ['', ''];
};

const NB = '(?:not\\s+)?defter';
/* başka anlamı olan defterler: "yevmiye defteri oluştur" bir ödev cümlesidir */
const BOOK = /^(?:yevmiye|buyuk|envanter|kebir|karar|kasa|stok|veresiye|cek|senet|hatira|ani|siparis|teslim|imza|yoklama)$/;
const NAMED = '(?:\\s+(?:adli|adindaki|isimli|adinda|baslikli))?';
/* sohbetler: "bu / açık / şu anki" açık sohbettir; "eski / önceki / tüm" listenin bütünü */
const THIS = '(?:(?:bu|su|acik|acik\\s+olan|simdiki|mevcut|su\\s*an(?:ki|\\s+acik(?:\\s+olan)?))\\s+)';
const PAST = '(?:(?:tum|butun|eski|onceki|gecmis|diger|kayitli)\\s+)*';
const TITLE = '(?:ad|ism|baslig)(?:i|ini)';

/* ---------- kalıplar ---------- */
const LISTS = [
  ['chatList', new RegExp(`^${PAST}sohbetler(?:im|imi|i)?(?:\\s+(?:goster|listele|ac|say|getir|neler))?$|^sohbet\\s+(?:gecmisi|gecmisim|listesi)(?:ni|mi)?(?:\\s+(?:goster|ac|listele))?$|^(?:sohbet\\s+)?gecmisi(?:mi)?\\s+(?:goster|ac|listele)$|^hangi\\s+${PAST}sohbetler(?:im)?\\s+var$|^kac\\s+(?:(?:tane|adet)\\s+)?${PAST}sohbet(?:im)?\\s+var$|^(?:eski|en\\s+eski|ilk|dunku|bugunku|gecen\\s+(?:haftaki|gunku|ayki)|gecenki|evvelsi\\s+gunku)\\s+sohbet(?:i|e|imi|ime|leri)\\s+(?:ac|goster|don|gec|git|getir|bul)$`)],
  ['nbList', /^(?:(?:tum|butun)\s+)?(?:not\s+)?defterler(?:im)?(?:i(?:\s+(?:goster|listele|say))?|\s+(?:neler|listesi))?$|^(?:not\s+)?defter\s+listesi(?:ni\s+(?:goster|ac))?$|^hangi\s+defterler(?:im)?\s+var$|^kac\s+defter(?:im)?\s+var$/],
  ['srcList', /^(?:(?:tum\s+)?kaynaklar|kaynaklarim|kaynak\s+listesi(?:ni\s+(?:goster|ac))?|kaynaklar(?:im)?\s+neler|kaynaklari(?:mi)?\s+(?:listele|say)|kaynaklarimi\s+goster|hangi\s+kaynaklar(?:im)?\s+var|kac\s+kaynak(?:im)?\s+var)$/],
  ['noteList', /^(?:(?:tum\s+)?notlar(?:im)?|not\s+listesi(?:ni\s+(?:goster|ac))?|notlar(?:im)?\s+neler|notlar(?:im)?i\s+(?:goster|listele|say|ac)|hangi\s+notlar(?:im)?\s+var|kac\s+not(?:um)?\s+var)$/],
  ['modelInfo', /^(?:(?:su\s*an(?:da)?|simdi)\s+)?(?:sen\s+)?hangi\s+(?:yapay\s+zeka(?:yi)?(?:\s+model(?:i|ini|iyle))?|model(?:i|de|le|iyle)?)(?:\s+(?:su\s*an(?:da)?\s+)?(?:kullaniyorsun|kullaniyorum|kullaniyoruz|kullaniliyor|calisiyor|calisiyorsun|konusuyorsun|konusuyorum|konusuyoruz|acik|secili|yuklu))?$|^(?:sen\s+)?hangi\s+model(?:sin|desin)$|^(?:su\s*anki\s+|secili\s+|aktif\s+|acik\s+|kullanilan\s+|simdiki\s+)model(?:\s+(?:ne|hangisi|adi))?$|^model(?:in|inin\s+adi)\s+(?:ne|hangisi)$/],
  ['pins', /^(?:sabitlenenler|sabitlenen\s+mesajlar(?:i\s+(?:goster|listele|ac))?|sabitlediklerim(?:i\s+goster)?|sabitli\s+mesajlar(?:i\s+goster)?)$/],
];
const RX = {
  nbPinned: /^(?:sabitlenen|sabitli)\s+defterler(?:i(?:\s+(?:goster|listele))?)?$/,
  nbRecent: /^(?:en\s+)?son\s+(?:not\s+)?defter(?:i|imi)\s+ac$|^son\s+deftere\s+(?:git|gec|don)$/,
  nbOpen: P3('', `${NAMED}\\s+${NB}(?:ini|ine|i)\\s+(?:ac|gec|git|goster|getir|don|sec)`),
  nbOpenC: P3(`${NB}i?\\s+ac\\s*:\\s*`, ''),
  nbCreate: P3('', `\\s+(?:adinda|adli|isimli|adiyla|baslikli|diye)\\s+(?:yeni\\s+)?(?:bir\\s+)?${NB}i?\\s+(?:ac|olustur|yap|baslat|kur|ekle)`),
  nbCreateC: P3(`yeni\\s+(?:bir\\s+)?${NB}i?(?:\\s+(?:ac|olustur))?\\s*:\\s*`, ''),
  nbCreate2: P3('', `\\s+${NB}i\\s+(?:olustur|kur)`),
  nbRenameTo: P5('', `\\s+${NB}inin\\s+(?:ad|ism|baslig)(?:i|ini)\\s+`, '\\s+(?:yap|olsun|olarak\\s+degistir)'),
  nbRename: P3(`(?:bu\\s+)?${NB}(?:in|imin)?\\s+(?:ad|ism|baslig)(?:i|ini)\\s+`, '\\s+(?:yap|olsun|olarak\\s+degistir|koy|olarak\\s+ayarla)'),
  nbRename2: P3(`(?:bu\\s+)?${NB}i\\s+`, '\\s+(?:olarak\\s+)?(?:yeniden\\s+)?adlandir'),
  /* "defter" ya da "yeni ad" geçmeli: "Başlık: …", "Adı: Ahmet", "başlığı daha kısa yap" yazdırılan metinle ilgilidir */
  nbRenameC: P3(`(?:(?:bu\\s+)?${NB}(?:i|in)?\\s+(?:yeniden\\s+adlandir|(?:yeni\\s+)?(?:adi?|baslik|basligi))|yeniden\\s+adlandir|yeni\\s+adi?)\\s*:\\s*`, ''),
  nbRenameAsk: new RegExp(`^(?:(?:bu\\s+)?${NB}i\\s+yeniden\\s+adlandir|(?:bu\\s+)?${NB}(?:in)?\\s+ad(?:i|ini)\\s+degistir|(?:bu\\s+)?${NB}(?:in)?\\s+basligini\\s+(?:duzenle|degistir))$`),
  nbPinOn: new RegExp(`^(?:bu\\s+)?${NB}i\\s+(?:en\\s+uste\\s+|basa\\s+)?sabitle$`),
  nbPinOff: new RegExp(`^(?:bu\\s+)?${NB}(?:in)?\\s+sabitleme(?:sini|yi)\\s+kaldir$|^(?:bu\\s+)?${NB}i\\s+sabitlemeden\\s+cikar$`),
  nbPinName: P3('', `${NAMED}\\s+${NB}ini\\s+(?:en\\s+uste\\s+|basa\\s+)?sabitle`),
  nbUnpinName: P3('', `${NAMED}\\s+${NB}inin\\s+sabitlemesini\\s+kaldir`),
  nbDel: new RegExp(`^(?:bu\\s+)?${NB}(?:i|ini|imi)\\s+(?:sil|kaldir)$`),
  nbDelName: P3('', `${NAMED}\\s+${NB}ini\\s+(?:sil|kaldir)`),
  nbSort: /^(?:not\s+)?defterleri\s+(?:(ada|isme|alfabeye|alfabetik(?:\s+olarak)?|a\s*-?\s*z(?:\s*ye)?)|(tarihe|olusturulma\s+tarihine|olusturma\s+tarihine|olusturulmaya)|(son\s+kullanilana|son\s+kullanima|son\s+acilana|yeniye|en\s+yeniye|kullanima))(?:\s+gore)?\s+sirala$/,
  home: /^(?:defterden\s+cik|defteri\s+kapat|defterlere\s+(?:don|git)|defter\s+listesine\s+(?:don|git))$/,

  srcAdd: /^(?:(?:yeni|bir|baska(?:\s+bir)?|yeni\s+bir)\s+)?kaynak\s+ekle$|^(?:web(?:den)?|internetten|siteden|adresten|baglantidan)\s+kaynak\s+ekle$|^kaynak\s+ekleme\s+penceresi(?:ni\s+ac)?$/,
  srcPaste: /^(?:metin\s+yapistir|metin\s+ekle|yapistirilan\s+metni\s+ekle|kaynak\s+olarak\s+metin\s+ekle|metin\s+kaynagi\s+ekle)$/,
  srcBib: /^(?:kaynakca(?:yi)?(?:\s+(?:olustur|cikar|goster|hazirla|ac|yap|ver))?|atiflari\s+(?:goster|cikar)|kaynakca\s+listesi)$/,
  srcAllOn: /^(?:tum|butun)\s+kaynaklari\s+(?:sec|kullan|isaretle|etkinlestir)$|^kaynaklarin\s+(?:hepsini|tumunu|tamamini)\s+(?:sec|kullan)$|^her\s+kaynagi\s+kullan$/,
  srcAllOff: /^(?:tum|butun)\s+kaynaklarin\s+secimini\s+kaldir$|^(?:tum\s+)?kaynak\s+secimini\s+(?:kaldir|temizle|sifirla)$|^(?:tum|butun)\s+kaynaklari\s+(?:kapat|devre\s+disi\s+birak)$|^hicbir\s+kaynagi\s+kullanma$|^kaynaklari\s+kullanma$/,
  srcDelAll: /^(?:(?:tum|butun)\s+)?kaynaklari(?:mi)?\s+sil$|^(?:tum|butun)\s+kaynaklari(?:mi)?\s+kaldir$|^kaynaklar(?:im)?in\s+(?:hepsini|tumunu|tamamini)\s+(?:sil|kaldir)$/,
  srcLast: /^(?:en\s+)?son\s+(?:(?:eklenen|ekledigim|yuklenen|yukledigim|gonderdigim)\s+)?kaynagi\s+(?:(sil|kaldir|cikar)|ac|goster|oku)$/,
  srcRenameCur: P3('(?:bu\\s+)?kaynagin\\s+(?:ad|ism|baslig)(?:i|ini)\\s+', '\\s+(?:yap|olsun|olarak\\s+degistir)'),
  srcOnly: P3('(?:yalniz(?:ca)?|sadece|bir\\s+tek)\\s+', `${NAMED}\\s+kaynagini?\\s+(?:kullan|sec|isaretle|kalsin)`),
  srcOnly2: P3('', `${NAMED}\\s+kaynagini\\s+tek\\s+basina\\s+kullan`),
  srcRename: P5('', '\\s+kaynaginin\\s+(?:ad|ism|baslig)(?:i|ini)\\s+', '\\s+(?:yap|olsun|olarak\\s+degistir)'),
  srcRename2: P5('', '\\s+kaynagini\\s+', '\\s+olarak\\s+(?:yeniden\\s+)?adlandir'),
  srcSearch: P3('kaynak(?:lar(?:im)?da|\\s+adlarinda|\\s+listesinde|larin\\s+icinde)\\s+', '\\s+(?:ara|gecen\\s+(?:yer|cumle|satir)(?:i|leri|lari)\\s+(?:bul|goster|ara))'), /* yalın "… bul" düz arama değil, sorudur: "kaynaklarda fotosentezin evrelerini bul" modele gider */
  srcSearchC: P3('kaynaklarda\\s+ara\\s*:\\s*', ''),
  srcDel: P3('', `${NAMED}\\s+kaynagini\\s+(?:sil|kaldir|cikar)`),
  srcDelAsk: /^(?:bu\s+)?kaynagi\s+(?:sil|kaldir)$/,
  srcN: /^(\d{1,3})\s*\.?\s*(?:numarali\s+)?kaynagi(?:ni)?\s+(?:(sil|kaldir|cikar)|(ac|goster|oku|goruntule)|(kapat|kullanma|secme)|(sec|kullan))$/,
  srcOnlyN: /^(?:yalniz(?:ca)?|sadece)\s+(\d{1,3})\s*\.?\s*(?:numarali\s+)?kaynagi(?:ni)?\s+(?:kullan|sec)$/,
  srcOff: P3('', `${NAMED}\\s+kaynagini\\s+(?:kapat|kullanma|secme|devre\\s+disi\\s+birak|secimden\\s+cikar|haric\\s+tut)`),
  srcOn: P3('', `${NAMED}\\s+kaynagini\\s+(?:sec|kullan|etkinlestir|dahil\\s+et|de\\s+kullan)`),
  srcOpen: P3('', `${NAMED}\\s+kaynagini\\s+(?:ac|goster|oku|goruntule)`),

  noteNew: /^(?:(?:yeni|bos)\s+(?:bir\s+)?not(?:\s+(?:ac|olustur|yaz|ekle|al))?|bir\s+not\s+(?:ac|olustur|ekle)|not\s+ekle|not\s+yaz|not\s+olustur)$/,
  noteExport: /^notlar(?:i|imi)\s+(?:(?:md|markdown|dosya|metin)\s+olarak\s+)?(?:indir|disa\s+aktar|disari\s+aktar|kaydet|yedekle)$/,
  noteDelAll: /^(?:tum|butun)\s+notlari\s+sil$|^notlarin\s+(?:hepsini|tumunu)\s+sil$/,
  noteDelLast: /^(?:en\s+)?son\s+notu(?:mu)?\s+(?:sil|kaldir)$/,
  noteDelN: /^(\d{1,3})\s*\.?\s*(?:numarali\s+)?notu(?:nu)?\s+(?:sil|kaldir)$/,
  noteDel: P3('', `${NAMED}\\s+notunu\\s+(?:sil|kaldir)`),
  noteDelAsk: /^(?:bu\s+)?notu\s+(?:sil|kaldir)$/,
  noteOpenLast: /^(?:en\s+)?son\s+notu(?:mu)?\s+(?:ac|goster|oku)$/,
  noteOpenN: /^(\d{1,3})\s*\.?\s*(?:numarali\s+)?notu(?:nu)?\s+(?:ac|goster|oku)$/,
  noteOpen: P3('', `${NAMED}\\s+notunu\\s+(?:ac|goster|oku)`),

  /* sohbetlerin kendisi (v2.1.33): aç, adlandır, sil, hepsinde ara, adıyla yeni sohbet */
  genOpen: /^genel\s+sohbet(?:i|e)?(?:\s+(?:ac|gec|git|don|goster))?$/,
  genDel: /^genel\s+sohbet(?:i|ini)\s+(?:sil|kaldir)$/,
  chatOpenLast: /^(?:(?:en\s+)?son|(?:bir\s+)?onceki|az\s+onceki|evvelki)\s+sohbet(?:i|e|ime|imi|imize|imizi)\s+(?:geri\s+)?(?:ac|don|gec|git|getir|goster)$/,
  chatOpen: P3('', `${NAMED}\\s+sohbet(?:ini|ine|imi|ime)\\s+(?:(?:geri|tekrar|yeniden)\\s+)?(?:ac|don|gec|git|goster|getir)`),
  chatOpenMk: P3('', `${NAMED}\\s+sohbeti?\\s+(?:ac|baslat|olustur)`),
  chatNewC: P3('yeni\\s+(?:bir\\s+)?sohbet(?:\\s+(?:ac|baslat|olustur))?\\s*:\\s*', ''),
  chatNew: P3('', '\\s+(?:adinda|adli|isimli|adiyla|ismiyle|baslikli|konulu|hakkinda|icin|ile\\s+ilgili)\\s+(?:yeni\\s+)?(?:bir\\s+)?(?:yeni\\s+)?sohbet\\s+(?:ac|baslat|olustur)'),
  chatNew2: P3('yeni\\s+(?:bir\\s+)?sohbet\\s+(?:ac|baslat|olustur)\\s*,?\\s*(?:adi|ismi)(?:ni)?\\s+', '\\s+(?:olsun|yap|koy)'),
  chatRenameTo: P5('', `\\s+sohbetinin\\s+${TITLE}\\s+`, '\\s+(?:yap|olsun|koy|olarak\\s+(?:degistir|ayarla))'),
  chatRename: P3(`(?:${THIS}?sohbet(?:in|imin)|${THIS}konusmanin)\\s+${TITLE}\\s+`, '\\s+(?:yap|olsun|koy|olarak\\s+(?:degistir|ayarla))'),
  chatRename2: P3(`(?:${THIS}?sohbete|${THIS}konusmaya)\\s+`, '\\s+(?:adini|ismini|basligini)\\s+(?:ver|koy|tak)'),
  chatRename3: P3(`(?:${THIS}?sohbeti|${THIS}konusmayi)\\s+`, '\\s+(?:olarak\\s+(?:yeniden\\s+)?(?:adlandir|isimlendir)|(?:adiyla|ismiyle|basligiyla)\\s+(?:kaydet|sakla|adlandir))'),
  chatRenameC: P3(`${THIS}?sohbet(?:i\\s+yeniden\\s+adlandir|(?:in)?\\s+(?:yeni\\s+)?(?:adi|ismi|basligi))\\s*:\\s*`, ''),
  chatRenameAsk: new RegExp(`^${THIS}?sohbet(?:(?:in|imin)?\\s+(?:adini|ismini|basligini)\\s+(?:degistir|duzenle)|e\\s+(?:(?:yeni|bir|yeni\\s+bir)\\s+)?(?:ad|isim|baslik)\\s+(?:ver|koy)|i\\s+(?:yeniden\\s+)?(?:adlandir|isimlendir))$`),
  chatRenameAskName: P3('', '\\s+sohbetinin\\s+(?:adini|ismini|basligini)\\s+(?:degistir|duzenle)'),
  chatDelCur: new RegExp(`^(?:${THIS}?(?:sohbet(?:i|imi)|konusmayi|yazismayi)|bu\\s+sohbetini)\\s+(?:sil|kaldir)$`),
  chatDelPick: /^(?:(?:(?:en\s+)?son|onceki|eski|en\s+eski|ilk|bir|(?:eski|onceki|diger|baska)\s+bir|baska|diger|\d{1,3}\s*\.?|dunku)\s+sohbet(?:i|imi|ini)|sohbet)\s+(?:sil|kaldir)$/,
  chatDel: P3('', `${NAMED}\\s+sohbet(?:ini|imi|i)\\s+(?:sil|kaldir)`),
  chatFind: P3(`(?:${PAST}sohbetler(?:im)?(?:de|(?:in|imin)?\\s+(?:icinde|arasinda))|sohbet\\s+gecmisi(?:nde|mde))\\s+`, '\\s+(?:ara|(?:gecen\\s+(?:yer|sohbet|mesaj)(?:i|leri|lari)?\\s+)?(?:bul|ara)|gecen\\s+(?:yer|sohbet|mesaj)(?:i|leri|lari)\\s+goster)'),
  chatFindC: P3(`(?:${PAST}sohbetler(?:im)?de\\s+ara|sohbet\\s+ara)\\s*:\\s*`, ''),
  chatFindGo: P3('', '\\s+(?:gecen|hakkindaki|konulu|konusundaki|ile\\s+ilgili|hakkinda(?:\\s+konustugumuz)?|konustugumuz)\\s+(?:eski\\s+|onceki\\s+)?sohbet(?:i|leri|ler)\\s+(?:bul|ac|goster|getir|ara)'),
  chatFindAsk: P3('', '\\s+hangi\\s+sohbet(?:te|imde|lerde|lerimde)\\s+(?:geciyor(?:du)?|gecti|gecmisti|konusmustuk|konustuk|konusuldu|yaziyor(?:du)?|var(?:di)?)'),
  chatFindBox: new RegExp(`^${PAST}sohbetler(?:im)?de\\s+ara$|^sohbet\\s+(?:ara|bul)$`),
  chatExport: /^(?:(?:bu\s+)?sohbeti|konusmayi|yazismayi|mesajlari)\s+(?:(md|markdown|dosya|metin|txt|pdf|word|docx)\s+olarak\s+)?(?:indir|disa\s+aktar|disari\s+aktar|kaydet|yedekle)$/,
  chatExportName: P3('', `${NAMED}\\s+sohbet(?:ini|imi)\\s+(?:(?:md|markdown|dosya|metin|txt)\\s+olarak\\s+)?(?:indir|disa\\s+aktar|disari\\s+aktar)`),
  chatSearch: P3('(?:(?:bu\\s+)?(?:sohbette|konusmada)|mesajlarda|(?:bu\\s+)?sohbetin?\\s+icinde)\\s+', '\\s+ara'),
  chatSearchC: P3('(?:(?:bu\\s+)?sohbette|mesajlarda)\\s+ara\\s*:\\s*', ''),
  chatSearch2: P3('(?:(?:bu\\s+)?sohbette|mesajlarda)\\s+', '\\s+gecen\\s+(?:mesajlari|yerleri)\\s+(?:bul|goster)'),
  chatSearchAsk: /^(?:(?:bu\s+)?(?:sohbette|konusmada)|mesajlarda|(?:bu\s+)?sohbetin?\s+icinde)\s+ara$/,
  chatSearchOff: /^(?:(?:sohbet\s+)?aramasini\s+(?:temizle|kapat|bitir)|aramayi\s+(?:temizle|kapat|bitir))$/,
  paneAct: /^son\s+aktiviteler(?:i\s+(?:ac|goster))?$/,
  paneTop: /^tartisma\s+konulari(?:ni\s+(?:ac|goster))?$/,
  pinLast: /^(?:son\s+(?:mesaji|cevabi|yaniti)|bunu|cevabi)\s+sabitle$/,
  unpinLast: /^son\s+(?:mesajin|cevabin|yanitin)\s+sabitlemesini\s+kaldir$/,
  regen: /^(?:(?:son\s+)?(?:cevabi|yaniti)\s+)?(?:yeniden|tekrar|bastan)\s+(?:uret|olustur|cevapla)$|^(?:son\s+)?(?:cevabi|yaniti)\s+(?:yeniden|tekrar|bastan)\s+yaz$/,
  delLast: /^son\s+(mesaji|cevabi|yaniti|mesajimi|sorumu)\s+sil$/,
  editLast: /^son\s+(?:mesajimi|mesaji|sorumu)\s+duzenle$/,
  chat: /^sohbete\s+(?:don|geri\s+don|gec)$/,
  newChat: /^(?:bu\s+)?konusmayi\s+(?:temizle|sifirla)$|^(?:bir\s+)?sohbet\s+(?:ac|baslat|olustur)$/,
  chatDelAll: new RegExp(`^(?:${PAST}(?:sohbetleri(?:mi)?|sohbetler(?:in|imin)\\s+(?:hepsini|tumunu|tamamini)|konusmalari(?:mi)?)\\s+(?:sil|temizle|kaldir)|gecmisi(?:mi)?\\s+(?:temizle|sil)|sohbet\\s+gecmisi(?:ni|mi)\\s+(?:temizle|sil))$`),

  dataSearch: P3('(?:(?:tum|butun)\\s+)?(?:defterlerde(?:\\s+ve\\s+notlarda)?|defterlerimde|tum\\s+verilerde)\\s+', '\\s+(?:ara|bul)'), /* öbür defterleri model göremez: "bul" da aramadır */
  dataSearch2: P3('her\\s+yerde\\s+', '\\s+ara'),
  dataSearchC: P3('(?:tum\\s+)?defterlerde\\s+ara\\s*:\\s*', ''),
  noteSearch: P3('notlar(?:im)?da\\s+', '\\s+ara'),

  zoomStep: /^(?:yazi\s+boyutunu|yazilari|yazi\s+tipini|yazi\s+buyuklugunu|arayuzu|ekrani|gorunumu)\s+(buyut|kucult)$|^(yakinlastir|uzaklastir)$/,
  zoomReset: /^(?:yazi\s+boyutunu|yazilari|arayuzu)\s+(?:sifirla|normale\s+dondur|normal\s+yap)$/,
  themeSys: /^(?:sistem|cihaz|otomatik)\s+tema(?:si|sini|ya|yi)?(?:\s+(?:kullan|gec|olsun|yap|ac))?$|^tema(?:yi)?\s+(?:sisteme|cihaza)\s+(?:birak|uydur|bagla)$|^temayi\s+otomatik\s+yap$/,
  themeFlip: /^(?:temayi|tema|modu)\s+degistir$|^diger\s+temaya\s+gec$|^temayi\s+cevir$/,
  accent: P3('(?:tema|vurgu)\\s+rengi(?:ni)?\\s+', '\\s+(?:yap|olsun|sec)'),
  accentAsk: /^(?:tema\s+rengi|vurgu\s+rengi|(?:tema|vurgu)\s+rengini\s+(?:degistir|sec)|tema\s+renkleri|renk\s+sec)$/,

  contact: /^(?:iletisimi\s+ac|iletisim(?:e\s+gec|\s+(?:sayfasi|formu|penceresi)(?:n[iu])?(?:\s+(?:ac|goster))?)|bize\s+(?:yaz|ulas)|geri\s+bildirim(?:\s+(?:gonder|ver|yaz))?|hata\s+bildir|sorun\s+bildir|oneri\s+gonder)$/,
  search: /^(?:ara|arama|arama(?:yi)?\s+ac|arama\s+penceresi(?:ni\s+ac)?|arama\s+kutusu(?:nu\s+ac)?)$/,
  hub: /^(?:studyolar|studyolari\s+(?:ac|goster)|studyo\s+listesi)$/,
  modelHub: /^model\s+merkezi(?:ni\s+ac)?$/,
  tasks: /^(?:kodlama\s+gorevleri(?:ni\s+ac)?|gorevleri\s+ac|gorev\s+listesi(?:ni\s+ac)?)$/,
  usage: /^(?:token\s+kullanimi(?:m|ni\s+goster)?|kullanim\s+ozeti|kac\s+token\s+harcadim)$/,
};

/** "kaynak ekle: <metin>" — metin çok satırlı olabilir. Adres / DOI ise null (kaynak ekleme akışları onları kendi yolundan alır). */
function addText(src) {
  const m = /^\s*(?:lutfen\s+)?(?:kaynak(?:\s+olarak)?\s+ekle|kaynaklara\s+ekle|metni\s+kaynak\s+olarak\s+ekle|metin\s+ekle)\s*:\s*/.exec(foldKeep(src.slice(0, 80)));
  if (!m) return undefined;
  const body = src.slice(m[0].length).trim();
  if (/^(?:https?:\/\/|www\.|magnet:|doi:|10\.\d{4,}\/)\S+$/i.test(body)) return null;
  if (body.length < 40 || body.length > 400000) return null;
  return { act: 'srcAddText', text: body };
}

/** Kaynak işleri. undefined: kalıplardan hiçbiri değil; null: kalıba benziyor ama komut değil. */
function srcCmd(raw, f) {
  let n, m;
  if (RX.srcAdd.test(f)) return { act: 'srcAdd' };
  if (RX.srcPaste.test(f)) return { act: 'srcAdd', text: true };
  if (RX.srcBib.test(f)) return { act: 'srcBib' };
  if (RX.srcAllOn.test(f)) return { act: 'srcAll', on: true };
  if (RX.srcAllOff.test(f)) return { act: 'srcAll', on: false };
  if (RX.srcDelAll.test(f)) return { act: 'cant', what: 'srcDelAll' };
  if (RX.srcDelAsk.test(f)) return { act: 'srcDel' };
  if ((m = RX.srcOnlyN.exec(f))) return { act: 'srcOnly', n: Number(m[1]) };
  if ((m = RX.srcN.exec(f))) { const no = Number(m[1]); return m[2] ? { act: 'srcDel', n: no } : m[3] ? { act: 'srcOpen', n: no } : { act: 'srcToggle', on: !m[4], n: no }; }
  for (const k of ['srcSearchC', 'srcSearch']) if ((n = take(RX[k], f, raw)) !== null) return n ? { act: 'srcSearch', q: n } : null;
  for (const k of ['srcRename', 'srcRename2']) if ((n = take2(RX[k], f, raw))) return n[0] && newName(n[1], raw) ? { act: 'srcRename', name: n[0], to: n[1] } : null;
  if ((m = RX.srcLast.exec(f))) return { act: m[1] ? 'srcDel' : 'srcOpen', last: true };
  if ((n = take(RX.srcRenameCur, f, raw)) !== null) return newName(n, raw) ? { act: 'srcRename', to: n } : null;
  for (const k of ['srcOnly', 'srcOnly2']) if ((n = take(RX[k], f, raw)) !== null) return n ? { act: 'srcOnly', name: n } : null;
  if ((n = take(RX.srcDel, f, raw)) !== null) return n ? { act: 'srcDel', name: n } : null;
  if ((n = take(RX.srcOff, f, raw)) !== null) return n ? { act: 'srcToggle', on: false, name: n } : null;
  if ((n = take(RX.srcOn, f, raw)) !== null) return n ? { act: 'srcToggle', on: true, name: n } : null;
  if ((n = take(RX.srcOpen, f, raw)) !== null) return n ? { act: 'srcOpen', name: n } : null;
  return undefined;
}
/* "dosya" ve "belge" kaynağın günlük adıdır (Genel sohbette bölümün adı da Dosyalar'dır): cümledeki dosya sözü kaynak sözüne çevrilip aynı kalıplar
   denenir, sonuç file: true taşır (cevap da "dosya" der). Önce sondaki söz denenir: "eski dosya listesi dosyasını sil"deki ad bozulmasın. */
const FILE_AS = Object.fromEntries([['dosya', 'a'], ['belge', 'e']].flatMap(([w, v]) => [['', 'kaynak'], ['m', 'kaynak'], ['yi', 'kaynagi'], ['mi', 'kaynagi'], ['nin', 'kaynagin'], ['sini', 'kaynagini'], ['sinin', 'kaynaginin'],
  ...['', 'i', 'im', 'imi', 'in', 'imin', 'd' + v, 'imd' + v].map((x) => [`l${v}r${x}`, 'kaynaklar' + x.replace(/e$/, 'a')])].map(([x, k]) => [w + x, k])));
const FILE_RX = /(?:dosya|belge)[a-z]*/g;
const FILE_ALL = /^(?:(?:tum|butun)\s+)?(?:dosya|belge)l[ae]r(?:i|im|imi)?(?:\s+(?:goster|ac|listele|say|neler))?$/, FILE_ONE = /^(?:bu\s+)?(?:dosya|belge)(?:yi|mi)\s+(?:ac|goster|oku)$/;
/* adı uzantısıyla yazılan dosya: "toplantı.txt sil", "ders.pdf'i aç" */
const EXT = 'txt|md|pdf|docx?|odt|rtf|epub|csv|json|xml|pptx?|xlsx?|srt|vtt|mp3|m4a|wav|ogg|png|jpe?g|webp';
const FILE_EXT = new RegExp(`^([^/:]+\\.(?:${EXT}))(?:['’\\s]?(?:n|y)?[iu])?\\s+(?:(sil|kaldir)|(ac|goster|oku)|(kapat|kullanma)|(sec|kullan))$`);
/* uygulamanın ya da işletim sisteminin kendi dosyaları: listedeki bir dosyayla karıştırılmaz */
const NOT_FILE = /^(?:(?:bu|son|eski|yeni)\s+)?(?:yedek|yedekleme|model|gguf|ayar|ayarlar|kurulum|guncelleme|surum|apk|exe|hosts|env|sistem|kayit|log|gunluk)$/;
/** Adında belge uzantısı var mı? ("toplantı.txt": kayıtlı bir dosya aranıyor demektir) */
export const hasExt = (n) => new RegExp(`\\.(?:${EXT})$`).test(foldKeep(n));
function fileCmd(raw, f) {
  if (FILE_ALL.test(f)) return { act: 'srcList', file: true };
  if (FILE_ONE.test(f)) return { act: 'srcOpen', file: true };
  { const m = FILE_EXT.exec(f); if (m) { const name = nameOf(raw.slice(0, m[1].length)); return name ? { ...(m[2] ? { act: 'srcDel' } : m[3] ? { act: 'srcOpen' } : { act: 'srcToggle', on: !!m[5] }), name, file: true } : null; } }
  for (const w of [...f.matchAll(FILE_RX)].reverse()) {
    const k = FILE_AS[w[0]]; if (!k || (w.index && /[\p{L}\p{N}]/u.test(f[w.index - 1]))) continue;
    const put = (t) => t.slice(0, w.index) + k + t.slice(w.index + w[0].length), F = put(f);
    if (LISTS.find(([act]) => act === 'srcList')[1].test(F)) return { act: 'srcList', file: true };
    const c = srcCmd(put(raw), F); if (c && c.act !== 'srcAdd' && c.act !== 'srcBib') return c.name && NOT_FILE.test(foldKeep(c.name)) ? null : { ...c, file: true };
  }
  return null;
}

/** Cümle bir uygulama komutuysa { act, … }; değilse null. */
export function parseApp(text) {
  const src = String(text ?? '');
  const at = addText(src); if (at !== undefined) return at;
  if (/\n/.test(src.trim())) return null;
  let raw = src.replace(/\s+/g, ' ').trim().replace(/[.!…]+$/u, '').trim();
  if (!raw || raw.length > 170) return null;
  const asked = /\?$/.test(raw); if (asked) raw = raw.replace(/[?\s]+$/, '');
  let f = foldKeep(raw);
  /* seslenme ve "lütfen" */
  for (const rx of [WAKE, LEAD]) { const m = rx.exec(f); if (m) { raw = raw.slice(m[0].length); f = f.slice(m[0].length); } }
  { const m = TAILW.exec(f); if (m) { raw = raw.slice(0, m.index); f = f.slice(0, m.index); } }
  if (!raw) return null;
  /* liste soruları soru işaretiyle de komuttur */
  for (const [act, rx] of LISTS) if (rx.test(f)) return { act };
  if (/^(?:hangi|kac)\s+(?:dosya|belge)/.test(f)) { const c = fileCmd(raw, f); if (c?.act === 'srcList') return c; }
  if (RX.nbPinned.test(f)) return { act: 'nbList', pinned: true };
  { const q = take(RX.chatFindAsk, f, raw); if (q) return { act: 'chatFind', q }; }
  const imp = imperative(raw, f); raw = imp.raw; f = imp.f;
  if (imp.polite) { for (const [act, rx] of LISTS) if (rx.test(f)) return { act }; }
  else if (asked || QUESTION.test(bare(f))) return null;
  let n, m;

  /* ----- defter ----- */
  if (RX.nbRecent.test(f)) return { act: 'nbOpen', recent: true };
  if (RX.home.test(f)) return { act: 'home' };
  if ((m = RX.nbSort.exec(f))) return { act: 'nbSort', by: m[1] ? 'name' : m[2] ? 'created' : 'recent' };
  if (RX.nbRenameAsk.test(f)) return { act: 'nbRename' };
  if ((n = take2(RX.nbRenameTo, f, raw))) return n[0] && newName(n[1], raw) ? { act: 'nbRename', name: n[0], to: n[1] } : null;
  for (const k of ['nbRenameC', 'nbRename', 'nbRename2']) if ((n = take(RX[k], f, raw)) !== null) return newName(n, raw) ? { act: 'nbRename', to: n } : null;
  for (const k of ['nbCreateC', 'nbCreate']) if ((n = take(RX[k], f, raw)) !== null) return n ? { act: 'nbCreate', name: n } : null;
  if (RX.nbPinOn.test(f)) return { act: 'nbPin', on: true };
  if (RX.nbPinOff.test(f)) return { act: 'nbPin', on: false };
  if ((n = take(RX.nbUnpinName, f, raw)) !== null) return n ? { act: 'nbPin', on: false, name: n } : null;
  if ((n = take(RX.nbPinName, f, raw)) !== null) return n ? { act: 'nbPin', on: true, name: n } : null;
  if (RX.nbDel.test(f)) return { act: 'nbDelete' };
  if ((n = take(RX.nbDelName, f, raw)) !== null) return n ? { act: 'nbDelete', name: n } : null;
  if ((n = take(RX.nbOpenC, f, raw)) !== null) return n ? { act: 'nbOpen', name: n } : null;
  if ((n = take(RX.nbOpen, f, raw)) !== null) return n ? { act: 'nbOpen', name: n } : null;
  if ((n = take(RX.nbCreate2, f, raw)) !== null) return n && !BOOK.test(foldKeep(n)) ? { act: 'nbCreate', name: n } : null;

  /* ----- kaynak ----- */
  { const r = srcCmd(raw, f); if (r !== undefined) return r; }

  /* ----- not ----- */
  if (RX.noteNew.test(f)) return { act: 'noteNew' };
  if (RX.noteExport.test(f)) return { act: 'noteExport' };
  if (RX.noteDelAll.test(f)) return { act: 'cant', what: 'noteDelAll' };
  if (RX.noteDelLast.test(f)) return { act: 'noteDel', last: true };
  if ((m = RX.noteDelN.exec(f))) return { act: 'noteDel', n: Number(m[1]) };
  if (RX.noteDelAsk.test(f)) return { act: 'noteDel' };
  if (RX.noteOpenLast.test(f)) return { act: 'noteOpen', last: true };
  if ((m = RX.noteOpenN.exec(f))) return { act: 'noteOpen', n: Number(m[1]) };
  if ((n = take(RX.noteDel, f, raw)) !== null) return n ? { act: 'noteDel', name: n } : null;
  if ((n = take(RX.noteOpen, f, raw)) !== null) return n ? { act: 'noteOpen', name: n } : null;

  /* ----- sohbet ----- */
  if ((m = RX.chatExport.exec(f))) return { act: 'chatExport', ...(m[1] && /pdf|word|docx/.test(m[1]) ? { fmt: m[1] } : {}) };
  if (RX.chatSearchOff.test(f)) return { act: 'chatSearch', q: '' };
  if (RX.chatSearchAsk.test(f)) return { act: 'chatSearch', ask: true };
  if (RX.newChat.test(f)) return { act: 'newChat' };
  if (RX.genOpen.test(f)) return { act: 'nbOpen', general: true };
  if (RX.genDel.test(f)) return { act: 'cant', what: 'genDel' };
  if (RX.chatDelAll.test(f)) return { act: 'cant', what: 'chatDelAll' };
  if (RX.chatOpenLast.test(f)) return { act: 'chatOpen', recent: true };
  if (RX.chatFindBox.test(f)) return { act: 'chatFind', q: '' };
  /* cur: açık sohbet. Adı ya da "bu" sözü geçmeyen silme sorulur (pick); yalnız cur taşıyan komut açık sohbeti siler */
  if (RX.chatDelCur.test(f)) return { act: 'chatDel', cur: true };
  if (RX.chatDelPick.test(f)) return { act: 'chatDel', pick: true };
  if (RX.chatRenameAsk.test(f)) return { act: 'chatRename' };
  if ((n = take2(RX.chatRenameTo, f, raw))) return n[0] && newName(n[1], raw) ? { act: 'chatRename', name: n[0], to: n[1] } : null;
  for (const k of ['chatRenameC', 'chatRename', 'chatRename2', 'chatRename3']) if ((n = take(RX[k], f, raw)) !== null) return newName(n, raw) ? { act: 'chatRename', to: n } : null;
  if ((n = take(RX.chatRenameAskName, f, raw)) !== null) return chatName(n) ? { act: 'chatRename', name: n } : null;
  for (const k of ['chatFindC', 'chatFind']) if ((n = take(RX[k], f, raw)) !== null) return n ? { act: 'chatFind', q: n } : null;
  if ((n = take(RX.chatFindGo, f, raw)) !== null) return chatName(n) ? { act: 'chatFind', q: n, ...(/\s(?:ac|getir)$/.test(f) ? { go: true } : {}) } : null;
  if ((n = take(RX.chatNewC, f, raw)) !== null) return n && isTitle(n) ? { act: 'chatNew', name: n } : null;
  for (const k of ['chatNew2', 'chatNew']) if ((n = take(RX[k], f, raw)) !== null) return chatName(n) && newName(n, raw) ? { act: 'chatNew', name: n } : null;
  for (const [k, act] of [['chatExportName', 'chatExport'], ['chatDel', 'chatDel'], ['chatOpen', 'chatOpen'], ['chatOpenMk', 'chatOpen']]) if ((n = take(RX[k], f, raw)) !== null) return chatName(n) ? { act, name: n, ...(k === 'chatOpenMk' ? { make: true } : {}) } : null;
  for (const k of ['chatSearchC', 'chatSearch2', 'chatSearch']) if ((n = take(RX[k], f, raw)) !== null) return n ? { act: 'chatSearch', q: n } : null;
  if (RX.paneAct.test(f)) return { act: 'pane', pane: 'act' };
  if (RX.paneTop.test(f)) return { act: 'pane', pane: 'top' };
  if (RX.pinLast.test(f)) return { act: 'pinLast', on: true };
  if (RX.unpinLast.test(f)) return { act: 'pinLast', on: false };
  if (RX.regen.test(f)) return { act: 'regen' };
  if ((m = RX.delLast.exec(f))) return { act: 'delLast', ...(/mesajimi|sorumu/.test(m[1]) ? { mine: true } : {}) };
  if (RX.editLast.test(f)) return { act: 'editLast' };
  if (RX.chat.test(f)) return { act: 'chat' };

  /* ----- arama ----- */
  for (const k of ['dataSearchC', 'dataSearch', 'dataSearch2']) if ((n = take(RX[k], f, raw)) !== null) return n ? { act: 'dataSearch', q: n } : null;
  if ((n = take(RX.noteSearch, f, raw)) !== null) return n ? { act: 'dataSearch', q: n, scope: 'note' } : null;

  /* ----- görünüm ----- */
  if ((m = RX.zoomStep.exec(f))) return { act: 'zoom', step: (m[1] || m[2]) === 'buyut' || m[2] === 'yakinlastir' ? 1 : -1 };
  if (RX.zoomReset.test(f)) return { act: 'zoom', set: 1 };
  if (RX.themeSys.test(f)) return { act: 'themeSys' };
  if (RX.themeFlip.test(f)) return { act: 'themeFlip' };
  if (RX.accentAsk.test(f)) return { act: 'accent' };
  if ((n = take(RX.accent, f, raw)) !== null) return n ? { act: 'accent', name: n } : null;

  /* ----- pencereler ----- */
  if (RX.contact.test(f)) return { act: 'open', what: 'contact' };
  if (RX.search.test(f)) return { act: 'open', what: 'search' };
  if (RX.hub.test(f)) return { act: 'open', what: 'hub' };
  if (RX.modelHub.test(f)) return { act: 'open', what: 'models' };
  if (RX.tasks.test(f)) return { act: 'open', what: 'tasks' };
  if (RX.usage.test(f)) return { act: 'usage' };
  return fileCmd(raw, f);
}

/** "yeni sohbet: …" sonrası bir ad mı ("Fizik ödevi"), yoksa sorulacak bir istek mi ("bana şiir yaz", "fotosentez nedir")? */
export function isTitle(t) {
  const f = foldKeep(t).trim(), w = f.split(/\s+/);
  return !!f && w.length <= 5 && !/\?\s*$/.test(t) && !QUESTION.test(f) && !/(?:^|\s)(?:anlat|acikla|yaz|ozetle|listele|hesapla|cevir|oner|bul|yap|hazirla|ver|goster|soyle|cikar|karsilastir|olustur|et|kim|ne|neler|hangi|hangisi|kac)$/.test(f) && !/^(?:bana|bize|ne|kim|hangi|kac)\s/.test(f);
}

/** Kısa cümlenin sade emir hâli: seslenme, "lütfen" ve rica kipi atılmış, küçük harf, Türkçe karaktersiz ("Yedek alır mısın?" → "yedek al").
    Soruysa, uzunsa ya da çok satırlıysa ''. */
export function plainOrder(text, max = 80) {
  let raw = String(text ?? '').trim(); if (!raw || raw.length > max || /\n/.test(raw)) return '';
  raw = raw.replace(/\s+/g, ' ').replace(/[.!…]+$/u, '').trim();
  const asked = /\?$/.test(raw); if (asked) raw = raw.replace(/[?\s]+$/, '');
  let f = foldKeep(raw);
  for (const rx of [WAKE, LEAD]) { const m = rx.exec(f); if (m) f = f.slice(m[0].length); }
  { const m = TAILW.exec(f); if (m) f = f.slice(0, m.index); }
  const imp = imperative(f, f);
  if (!imp.polite && (asked || QUESTION.test(f))) return '';
  return imp.f.trim();
}

/* Uygulamadaki bir şeye verilen ama tanınmayan kısa emir: "defteri paylaş", "kaynakları kilitle"… ("kaynakları karşılaştır" gibi içerik işleri modele gider) */
const OBJ = '(?:(?:not\\s+)?defter(?:i|ini|imi|leri|lerimi)|kayna(?:gi|gini|gimi|klari|klarimi)|not(?:u|unu|umu|lari|larimi)|sohbet(?:i|ini|imi|leri|lerimi)|mesaj(?:i|ini|imi|lari|larimi)|yede(?:gi|gini|gimi|kleri)|tema(?:yi|sini)|ayar(?:i|lari|larimi))';
const DO = '(?:sil|kaldir|indir|kapat|adlandir|sabitle|sec|kur|yukle|tasi|kopyala|cogalt|paylas|yazdir|gizle|kilitle|sifrele|arsivle|temizle|sifirla|geri\\s+getir|geri\\s+yukle|disa\\s+aktar|ice\\s+aktar|senkronize\\s+et|esitle)';
const ALMOST = new RegExp(`^(?:\\S+\\s+){0,3}${OBJ}(?:\\s+\\S+){0,2}\\s+${DO}$`);
/** Tanınmayan uygulama emri mi? (Sessizce modele gitmesin: model yapmadığı işi yapmış gibi anlatabilir.) */
export function almostApp(text) {
  const f = plainOrder(text, 70); if (!f || f.split(' ').length > 7 || /[:;"“”]/.test(f)) return false;
  if (/\S{2,}[iu]p(?:\s|$)/.test(f)) return false; /* "notlarımı özetleyip yazdır": içerik işi */
  return ALMOST.test(f) && !parseApp(text);
}

/** appOp'un yaptığı işler (Jarvis yürütücüsü bunlara bakıp işi uygulamaya devreder). */
export const APP_ACTS = new Set(['nbOpen', 'nbList', 'nbRename', 'nbCreate', 'nbPin', 'nbDelete', 'nbSort', 'srcAdd', 'srcAddText', 'srcBib', 'srcAll', 'srcOnly', 'srcRename', 'srcSearch', 'srcDel', 'srcToggle', 'srcOpen', 'srcList', 'modelInfo',
  'noteList', 'noteNew', 'noteExport', 'noteDel', 'noteOpen', 'chatList', 'chatOpen', 'chatNew', 'chatRename', 'chatDel', 'chatFind', 'chatExport', 'chatSearch', 'pane', 'pins', 'pinLast', 'regen', 'delLast', 'editLast', 'dataSearch', 'zoom', 'themeSys', 'themeFlip', 'accent', 'open', 'usage', 'cant']);
/** Modelin (app_control aracı) çalıştırabildikleri: yalnız listeleme, arama, görünüm ve kaynak seçimi. Defter değiştiren, silen,
    indiren, pencere açan ve sohbete dokunan işler kullanıcıya bırakılır. */
export const APP_MODEL_OK = new Set(['nbList', 'srcList', 'noteList', 'pins', 'srcSearch', 'dataSearch', 'srcAll', 'srcOnly', 'srcToggle', 'zoom', 'themeSys', 'themeFlip', 'accent', 'usage']);
/** Defteri / görünümü değiştiren işler: çok adımlı planda sonuç kartı iş bitince yazılır. (Açık sohbeti değiştirenler burada değildir: defter aynı kalır,
    ardından gelen "2. notu sil"in numarası yine baştan bağlanır; planın kartı için jarvis.js GATES'e bakılır.) */
export const APP_MOVES = new Set(['nbOpen', 'nbCreate', 'nbDelete']);

const cut = (t, n = 48) => { t = String(t ?? ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
/** Plan kartı ve işlem geçmişi için kısa ad. */
export function describeApp(c) {
  const acc = c?.file ? 'dosyayı' : 'kaynağı', Acc = c?.file ? 'Dosyayı' : 'Kaynağı';
  switch (c?.act) {
    case 'nbOpen': return c.general ? 'Genel sohbeti aç' : c.recent ? 'Son defteri aç' : `Defteri aç: ${cut(c.name)}`;
    case 'nbList': return c.pinned ? 'Sabitlenen defterleri göster' : 'Defterleri listele';
    case 'nbRename': return c.to ? `${c.name ? `“${cut(c.name, 24)}” defterinin` : 'Defterin'} adını “${cut(c.to, 32)}” yap` : 'Defter adını düzenle';
    case 'nbCreate': return `Yeni defter: ${cut(c.name)}`;
    case 'nbPin': return `${c.name ? `“${cut(c.name, 24)}” defterini` : 'Defteri'} ${c.on ? 'sabitle' : 'sabitlemeden çıkar'}`;
    case 'nbDelete': return c.name ? `Defteri sil: ${cut(c.name)}` : 'Bu defteri sil';
    case 'nbSort': return `Defterleri sırala: ${c.by === 'name' ? 'ada göre' : c.by === 'created' ? 'oluşturulma tarihine göre' : 'son kullanılana göre'}`;
    case 'srcAdd': return c.text ? 'Metin yapıştırma penceresini aç' : 'Kaynak ekleme penceresini aç';
    case 'srcAddText': return `Metni kaynak olarak ekle (${c.text.length} karakter)`;
    case 'srcBib': return 'Kaynakçayı aç';
    case 'srcAll': return c.file ? `Tüm dosyaları ${c.on ? 'seç' : 'kapat'}` : c.on ? 'Tüm kaynakları seç' : 'Tüm kaynakların seçimini kaldır';
    case 'srcOnly': return c.n ? `Yalnız ${c.n}. ${acc} kullan` : `Yalnız bu ${acc} kullan: ${cut(c.name)}`;
    case 'srcRename': return c.name ? `${Acc} adlandır: ${cut(c.name, 24)} → ${cut(c.to, 24)}` : `${c.file ? 'Dosyanın' : 'Kaynağın'} adını “${cut(c.to, 32)}” yap`;
    case 'srcSearch': return `${c.file ? 'Dosyalarda' : 'Kaynaklarda'} ara: ${cut(c.q)}`;
    case 'srcDel': return c.last ? `Son ${acc} kaldır` : c.n ? `${c.n}. ${acc} kaldır` : c.name ? `${Acc} kaldır: ${cut(c.name)}` : `${c.file ? 'Dosya' : 'Kaynak'} kaldır`;
    case 'srcToggle': return c.n ? `${c.n}. ${acc} ${c.on ? 'seç' : 'kapat'}` : `${Acc} ${c.on ? 'seç' : 'kapat'}: ${cut(c.name)}`;
    case 'srcOpen': return c.last ? `Son ${acc} aç` : c.n ? `${c.n}. ${acc} aç` : c.name ? `${Acc} aç: ${cut(c.name)}` : `${Acc} aç`;
    case 'srcList': return c.file ? 'Dosyaları listele' : 'Kaynakları listele';
    case 'modelInfo': return 'Kullanılan modeli söyle';
    case 'noteList': return 'Notları listele';
    case 'noteNew': return 'Yeni not penceresini aç';
    case 'noteExport': return 'Notları indir';
    case 'noteDel': return c.last ? 'Son notu sil' : c.n ? `${c.n}. notu sil` : c.name ? `Notu sil: ${cut(c.name)}` : 'Not sil';
    case 'noteOpen': return c.last ? 'Son notu aç' : c.n ? `${c.n}. notu aç` : `Notu aç: ${cut(c.name)}`;
    case 'chatList': return 'Sohbetleri göster';
    case 'chatOpen': return c.recent ? 'Önceki sohbete dön' : c.name ? `Sohbeti aç: ${cut(c.name)}` : 'Sohbeti aç';
    case 'chatNew': return `Yeni sohbet: ${cut(c.name)}`;
    case 'chatRename': return c.to ? `${c.name ? `“${cut(c.name, 24)}” sohbetinin` : 'Sohbetin'} adını “${cut(c.to, 32)}” yap` : 'Sohbetin adını değiştir';
    case 'chatDel': return c.cur ? 'Bu sohbeti sil' : c.name ? `Sohbeti sil: ${cut(c.name)}` : 'Sohbet sil';
    case 'chatFind': return c.q ? `Sohbetlerde ara: ${cut(c.q)}` : 'Sohbetlerde ara';
    case 'chatExport': return c.name ? `Sohbeti indir: ${cut(c.name)}` : 'Sohbeti indir';
    case 'chatSearch': return c.ask ? 'Bu sohbette ara' : c.q ? `Sohbette ara: ${cut(c.q)}` : 'Sohbet aramasını kapat';
    case 'pane': return c.pane === 'act' ? 'Son Aktiviteler’i aç' : 'Tartışma Konuları’nı aç';
    case 'pins': return 'Sabitlenen mesajları göster';
    case 'pinLast': return c.on ? 'Son cevabı sabitle' : 'Son cevabın sabitlemesini kaldır';
    case 'regen': return 'Son cevabı yeniden üret';
    case 'delLast': return c.mine ? 'Son mesajımı sil' : 'Son mesajı sil';
    case 'editLast': return 'Son mesajımı düzenle';
    case 'dataSearch': return `${c.scope === 'note' ? 'Notlarda' : 'Defterlerde'} ara: ${cut(c.q)}`;
    case 'zoom': return c.set ? 'Yazı boyutunu normale döndür' : c.step > 0 ? 'Yazıları büyüt' : 'Yazıları küçült';
    case 'themeSys': return 'Cihazın temasını kullan';
    case 'themeFlip': return 'Temayı değiştir';
    case 'accent': return c.name ? `Tema rengi: ${cut(c.name, 24)}` : 'Tema renklerini göster';
    case 'open': return ({ contact: 'İletişim’i aç', search: 'Aramayı aç', hub: 'Stüdyoları aç', models: 'Model Merkezi’ni aç', tasks: 'Görevleri aç' })[c.what] || 'Aç';
    case 'usage': return 'Token kullanımını göster';
    case 'cant': return 'Toplu silme (yapılmaz)';
    default: return '';
  }
}

/* ---------- adı kayıtla eşleştirme ---------- */
/** Karşılaştırma için sade ad: küçük harf, Türkçe karaktersiz, işaretsiz. Sözcüğe bitişik + ve # kalır ("C#", "C++" ayrı adlardır). */
export const flatName = (s) => foldKeep(s).replace(/[^\p{L}\p{N}+#]+/gu, ' ').replace(/(^|\s)[+#]+/g, '$1').replace(/\s+/g, ' ').trim();
const flat = flatName;
/* q, adın bir sözcüğünün başından başlayarak geçiyor mu? Rakamla biten arama daha uzun sayıya uymaz ("Ünite 1" ≠ "Ünite 12", "2" ≠ "2023"). */
const inName = (t, q, head = false) => new RegExp(`${head ? '^' : '(?:^| )'}${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${/\d$/.test(q) ? '(?!\\d)' : ''}`).test(t);
/** list içinde adı name'e uyan kayıt: { hit } (tek aday) ya da { hit: null, many: [...] } (birden çok ya da hiç).
    Sıra: tam eşleşme → adın başı → adın içinde (sözcük başından) → bütün sözcükler (sırasız). Her basamakta tek aday varsa o seçilir. */
export function pickByName(list, name, title = (x) => x?.title) {
  const q = flat(name); if (!q) return { hit: null, many: [] };
  const rows = (list || []).map((x) => ({ x, t: flat(title(x) || '') })).filter((r) => r.t);
  const words = q.split(' ');
  const steps = [(r) => r.t === q, (r) => inName(r.t, q, true), (r) => inName(r.t, q), (r) => words.every((w) => inName(r.t, w))];
  for (const fn of steps) {
    const got = rows.filter(fn);
    if (got.length === 1) return { hit: got[0].x, many: [] };
    if (got.length > 1) return { hit: null, many: got.map((r) => r.x) };
  }
  return { hit: null, many: [] };
}

/** Metinde q kaç kez geçiyor (Türkçe karaktersiz, büyük-küçük harf ayrımsız)? */
export function countHits(text, q) {
  const t = foldKeep(text), k = foldKeep(q).trim(); if (!k) return 0;
  let n = 0, i = 0; for (;;) { i = t.indexOf(k, i); if (i < 0) break; n++; i += k.length; }
  return n;
}
/** q'nun ilk geçtiği yerin çevresi (tek satır, en çok len karakter). */
export function snippetOf(text, q, len = 90) {
  const s = String(text || ''), t = foldKeep(s), k = foldKeep(q).trim(); const i = k ? t.indexOf(k) : -1; if (i < 0) return '';
  const a = Math.max(0, i - Math.floor((len - k.length) / 2)), b = Math.min(s.length, a + len);
  return (a > 0 ? '…' : '') + s.slice(a, b).replace(/\s+/g, ' ').trim() + (b < s.length ? '…' : '');
}

/* ---------- tema rengi adları ---------- */
/** Kullanıcının yazdığı renk adını paletteki adla eşleştirir: colors = [{ id, name }] → renk ya da null. */
export function pickColor(colors, name) {
  const r = pickByName(colors || [], name, (c) => c?.name || c?.id);
  return r.hit || (r.many.length ? r.many[0] : null);
}
