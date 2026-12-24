/* Sohbete dosya ekleme komutu (v2.1.30) — saf; Node'da sınanır (tests/attachcmd.test.mjs).
   "dosya ekle", "dosya yükle", "pdf ekle", "resim gönder", "sohbete belge eklemek istiyorum", "dosya nasıl eklenir", "ataş"…
   Dosya seçme penceresini açar. Yalnız kısa ve kalıba tam uyan cümleler: "kaynak ekle" (Kaynaklar'ın kendi akışı), "not ekle",
   adres içeren ya da başka bir iş anlatan cümleler ("bu dosyayı özetle", "resim üret") buraya düşmez. */
import { foldTr } from './compact.js';

const WAKE = '^(?:(?:hey\\s+)?(?:jarvis|class|asistan)\\s*[,:-]?\\s*)?(?:lutfen\\s+|simdi\\s+|hadi\\s+)?';
const TAIL = '(?:\\s+lutfen)?$';
const WHERE = '(?:(?:sohbete|sohbet\\s+kutusuna|chate|chat\\s?e|buraya|mesaja|mesajima|sana)\\s+)?';
const DET = '(?:(?:bir(?:\\s+tane)?|bu|su|yeni(?:\\s+bir)?|baska(?:\\s+bir)?|bir\\s+baska|bir\\s+de)\\s+)?';
const KIND = '(?:pdf|word|excel|resim|ses|video|metin|sunum|tablo|zip)';
/* "resmi": resim sözcüğünün doğru belirtme hâli (ünlü düşer); "pdf dosyası", "ses kaydı", "video" */
const OBJ = `(?:dosya(?:lar)?|${KIND}\\s+dosya(?:si|lari)|belge(?:ler)?|dokuman(?:lar)?|pdf|resim(?:ler)?|resmi|foto(?:graf)?(?:lar)?|gorsel(?:ler)?|video(?:lar)?|ses\\s+kaydi)`;
const ACC = '(?:\\s?[yn]?[iu]|\\s?l[ae]r[iu])?'; /* dosyayı, belgeyi, pdf'i, resimleri */
const VERB = '(?:ekle(?:yecegim|yecem|mek\\s+istiyorum|yebilir\\s+mi(?:yim|sin)|yelim|yeyim|sene|r\\s*misin)?'
  + '|yukle(?:yecegim|yecem|mek\\s+istiyorum|yebilir\\s+mi(?:yim|sin)|yelim|yeyim|sene|r\\s*misin)?'
  + '|gonder(?:ecegim|mek\\s+istiyorum|ebilir\\s+miyim|eyim)?'
  + '|sec(?:ecegim|mek\\s+istiyorum|eyim)?'
  + '|at(?:acagim|mak\\s+istiyorum|abilir\\s+miyim|ayim)?'
  + '|paylas(?:acagim|mak\\s+istiyorum|ayim)?)';
const HOWV = '(?:ekle(?:rim|nir|yebilirim|necek|yecegim)|yukle(?:rim|nir|yebilirim|necek)|gonder(?:irim|ilir|ebilirim)|at(?:arim|abilirim|ilir)|paylas(?:irim|abilirim|ilir))';
const HOW = `nasil\\s+${HOWV}`;
const ATTACH = new RegExp(`${WAKE}${WHERE}${DET}${OBJ}${ACC}(?:\\s+daha)?\\s+${WHERE}(?:${VERB}|${HOW})${TAIL}`);
/* soru sözcüğü başta: "nasıl dosya eklerim", "sohbete nasıl resim yüklerim" */
const HOW2 = new RegExp(`${WAKE}${WHERE}nasil\\s+${DET}${OBJ}${ACC}\\s+${WHERE}${HOWV}${TAIL}`);
/* ekleyemeyen kullanıcı: "dosya ekleyemiyorum", "dosya neden eklenmiyor" → aynı yardım kartı */
const WHY = '(?:(?:neden|niye|nicin)\\s+)?';
const CANT = '(?:ekle(?:yemiyorum|nmiyor|yemedim|nmedi)|yukle(?:yemiyorum|nmiyor|yemedim|nmedi)|gonder(?:emiyorum|ilmiyor|emedim)|sec(?:emiyorum|ilmiyor))';
const CANTRX = new RegExp(`${WAKE}${WHERE}${WHY}${DET}${OBJ}${ACC}\\s+${WHERE}${WHY}${CANT}${TAIL}`);
/* Kutuda bekleyen ek varken belirli nesneyle kurulan cümle ("bu dosyayı ekle", "dosyayı gönder", "pdf'i ekle", "resmi gönder") o eki
   gönderme isteğidir. Belirsiz nesne ("dosya ekle" = bir dosya ekle) ve açıkça başka dosya isteyen cümle ("bir dosya daha") komut kalır. */
const DEF = new RegExp(`(?:^|\\s)(?:bu|su)\\s|(?:^|\\s)resmi(?:\\s|$)|(?:^|\\s)${OBJ}(?:\\s?[yn]?[iu]|\\s?l[ae]r[iu])(?:\\s|$)`);
const MORE = /(?:^|\s)(?:baska|yeni|daha|bir\s+de)(?:\s|$)/;
const BARE = new RegExp(`${WAKE}(?:atas|dosya\\s+secici(?:yi)?(?:\\s+ac)?|ek\\s+ekle)${TAIL}`);

/** Sohbete yazılan cümle "dosya ekle" komutu mu?  { kind: 'attach', how } ya da null.
    how: kullanıcı nasıl eklendiğini sordu ya da ekleyemediğini söyledi. pending: kutuda bekleyen ek sayısı. */
export function attachIntent(text, { pending = 0 } = {}) {
  const raw = String(text || '').trim();
  if (!raw || raw.length > 60 || /\n/.test(raw) || /https?:\/\//i.test(raw)) return null;
  const t = foldTr(raw);
  const help = HOW2.test(t) || CANTRX.test(t), bare = BARE.test(t);
  if (!help && !bare && !ATTACH.test(t)) return null;
  const how = help || /(?:^|\s)nasil(?:\s|$)/.test(t);
  /* kutuda bekleyen ek varken "bu dosyayı ekle", "dosyayı gönder" o eki gönderme isteğidir: komut sayılmaz, mesaj ekiyle birlikte gider */
  if (pending > 0 && !how && !bare && DEF.test(t) && !MORE.test(t)) return null;
  return { kind: 'attach', how };
}

/** Komutun sohbetteki cevabı. picker: dosya seçme penceresi az önce açılmaya çalışıldı. */
export function attachHelp({ picker = true } = {}) {
  return [
    picker ? 'Dosya seçme penceresini açtım. Açılmadıysa aşağıdaki **Dosya seç** düğmesine dokun.' : 'Dosya eklemek için aşağıdaki **Dosya seç** düğmesine dokun.',
    '',
    'Öbür yollar: sohbet kutusunun altındaki ataş düğmesi, dosyayı sohbetin üstüne sürükleyip bırakmak ya da kopyaladığın dosyayı / görseli yapıştırmak.',
    'PDF, Word, sunum, tablo, metin ve kod dosyalarını model okur; eklediğin dosya bu defterin kaynaklarına da kaydedilir. Görselleri yalnız görebilen modeller okur.',
  ].join('\n');
}
