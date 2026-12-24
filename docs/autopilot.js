/* "Kendiliğinden yap" kararları (saf, DOM'suz; Node'da sınanır: tests/autopilot.test.mjs).
   Sohbete yazılan açık bir istek ("quiz hazırla", "kedi resmi çiz", "bunu İngilizceye çevir") onay kartı açılmadan başlar.
   Kurallar:
   - İzin listesi: listede olmayan iş her zaman onay kartıyla sorulur (tarayıcı ajanı, GodMode, model indirme / temizleme, 3D, NotebookLM…).
     Yeni bir ajan eklenince kendiliğinden bu listeye girmez.
   - Kesin eşleşme: cümle, içinde geçen bir sözcükle değil kalıbıyla tanınmış olmalı (sure).
   - Soru cümlesi iş başlatmaz: "müzik yapabiliyor musun?", "ana fikir ne demek?". Kibar rica soru sayılmaz: "çizer misin".
   - Veri cihazdan ilk kez çıkacaksa (sohbet yerel modelle, iş çevrimiçi yapay zekâda) sorulur. Otomatik seçim onay sayılmaz:
     çağıran CFG.route'a yalnız kullanıcının kendi seçimini yazar. */
import { fold } from './agents/webanswer.js';
import { recommendedSide, usable } from './steps.js';

/* ---------- soru mu, istek mi? ---------- */
const END = '(?=$|[\\s?.!,;:])';
const ASK_WORD = new RegExp(`(?:^|\\s)(?:nedir|nelerdir|neler|ne demek|ne ise yara\\S*|ne zaman|ne kadar|nasil|neden|nicin|niye|kac|kacta|kacinci|hangi|hangisi|kim|kimdir|kimler|nerede|nerde|nereden|nereye|neresi|mumkun mu)${END}`);
/* kibar rica: çizer misin, hazırlar mısınız, yapabilir misin, çıkarmaz mısın (geniş zaman + 2. kişi). "yapıyor musun", "yapabiliyor musun" sorudur. */
const POLITE = /(?:[aeiu]r|m[ae]z)\s*m[iu]s[iu]n(?:[iu]z)?(?:\s+(?:lutfen|bana|hemen|acaba|simdi|artik))*\s*[.!?]*$/;
const PARTICLE = new RegExp(`(?:^|\\s)m[iu](?:y[iu]m|s[iu]n(?:[iu]z)?|y[iu]z|d[iu]r|yd[iu])?${END}`);
const GLUED = /(?:yor|mis|mus|[ae]cak|[ae]cek|di|du|ti|tu)m[iu](?:s[iu]n(?:[iu]z)?)?\s*[.!?]*$/;
/* "seslendir: Nasılsın?" → soru komutun içeriğidir, yalnız baştaki komut bölümüne bakılır (adreslerdeki iki nokta sayılmaz) */
const headOf = (t) => { const m = t.match(/^([^:：\n]{2,60})[:：](?!\/\/)\s*\S/); return m ? m[1] : t; };
/** Cümle bir şey mi soruyor (iş istemiyor mu)? */
export function isAsking(text) {
  const t = fold(headOf(String(text || '').trim())).replace(/\s+/g, ' ').trim();
  if (!t) return false;
  if (ASK_WORD.test(t)) return true;
  if (POLITE.test(t)) return false;
  return PARTICLE.test(t) || GLUED.test(t) || /\?\s*$/.test(t);
}

/* Bilgi sorusu: "ana fikir ne demek?", "resim nasıl çizilir". İçinde araç adı geçse de istenen iş değil cevaptır: kart açılmadan sohbete gider.
   "müzik yapabiliyor musun?" bilgi sorusu sayılmaz; onu ajan kartı cevaplar (yapabildiğini gösterir, başlatmaz). */
const KNOW = new RegExp(`(?:^|\\s)(?:nedir|nelerdir|ne demek|ne anlama gel\\S*|ne ise yara\\S*|nasil|neden|nicin|niye|ne zaman|kim|kimdir|kimler|kac|hangi|hangisi|nerede|nerden|nereden)${END}`);
export const asksKnowledge = (text) => KNOW.test(fold(headOf(String(text || '').trim())).replace(/\s+/g, ' '));

/* "işlerden önce sor" / "sormadan yap": onay kartı her iş için geri gelir ya da yalnız gerekince açılır → 'on' | 'off' | null */
const ASK_ON = /^(?:(?:artik )?(?:her )?(?:isten|islerden|is yapmadan|ise baslamadan|calistirmadan|baslamadan|yapmadan) once (?:hep |bana )?sor|(?:her )?(?:is yapmadan|ise baslamadan|calistirmadan|baslamadan|yapmadan) (?:hep |bana )?sor|once (?:hep |bana )?sor|(?:bana )?sormadan (?:is )?(?:yapma|baslama|calistirma|baslatma)|(?:ajan |is )?onay(?:i|ini|lari)? (?:iste|ac|sor)|onay kart(?:i|ini|lari|larini) ac|her seferinde (?:onay iste|sor))$/;
const ASK_OFF = /^(?:(?:artik )?(?:bana )?sormadan (?:yap|basla|calistir|baslat)|(?:artik )?(?:her )?(?:isten|islerden) once sorma|(?:artik )?(?:bana )?(?:onay )?sorma(?: artik)?|(?:artik )?onay (?:isteme|sorma)|(?:ajan |is )?onay(?:i|ini|lari)? kapat|onay kart(?:i|ini|lari|larini) kapat)$/;
export function askFirstIntent(text) {
  const t = fold(String(text || '')).replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').replace(/ lutfen$|^lutfen /g, '').trim();
  return !t || t.length > 60 ? null : ASK_ON.test(t) ? 'on' : ASK_OFF.test(t) ? 'off' : null;
}

/* ---------- izin listesi ----------
   q: soru biçimi de işin kendisidir ("elma İngilizcede ne demek"), soru denetimi yapılmaz (ayrıştırıcısı kesindir).
   free: hangi tarafın (yerel / çevrimiçi) yapacağına bakılmaz: model istemez ya da kendi içinde yerelde kalır.
   own: hazır taraf yoksa da kendi yolu vardır (sesli okuma: tarayıcının sesi). */
const AUTO = {
  tool: {}, /* sesli özet, zihin haritası, görsel özet, bilgi kartları, quiz, ana fikirler, SSS, çalışma rehberi, bilgi sistemi */
  srcfind: { free: true }, sci: { free: true }, source: { free: true }, url: { free: true },
  torrent: { free: true }, convert: { free: true }, translate: { q: true, free: true },
  mini: { q: true }, vision: { q: true }, stt: {}, edit: { free: true },
  'wayback:page': { free: true }, 'wayback:source': { free: true }, 'wayback:list': { free: true, q: true },
  'hub:models': { free: true, q: true }, 'hub:hf': { free: true }, 'hub:sysInfo': { free: true, q: true }, 'hub:updateCheck': { free: true, q: true },
  'agent:study.summary': {}, 'agent:study.quiz': {}, 'agent:file.create': {}, 'agent:code.review': { free: true },
  'agent:file.convert': { free: true }, 'agent:image.edit': { free: true }, 'agent:web.research': {},
  'agent:image.generate': {}, 'agent:video.generate': {}, 'agent:music.generate': {},
  'agent:audio.speak': { own: true }, 'agent:audio.transcribe': {},
  'agent:perf.search': { free: true }, 'agent:perf.context': { free: true },
  'nat:image': {}, 'nat:video': {}, 'nat:music': {}, 'nat:tts': {}, 'nat:web': {},
};
/** "tool:quiz" → önce tam ad, sonra ailesi ("tool"). Listede yoksa null. */
export const autoRule = (rule) => { const r = String(rule || ''); const own = (k) => (Object.prototype.hasOwnProperty.call(AUTO, k) ? AUTO[k] : null); return own(r) || own(r.split(':')[0]); };

const no = (why, side = '') => ({ go: false, why, side });
/**
 * İş sorulmadan başlasın mı?
 *  text: yazılan cümle · rule: hangi kural tanıdı ("tool:quiz", "agent:image.generate"…) · sure: kalıbıyla mı tanındı
 *  askFirst: kullanıcı "işlerden önce sor" dedi · choice: işin yerel / çevrimiçi seçimi var · textKind: sohbet modeliyle yapılan iş
 *  st: { local, ai, cur, demo } (steps.js; local.big: çalışması için önce büyük bir model inecek) · pref: kullanıcının bu iş için KENDİ
 *  seçtiği taraf · chatSide: sohbet motorunun tarafı
 *  → { go: true, side }  side: '' (taraf seçimi yok) | 'local' | 'ai' | 'demo'
 *  → { go: false, why }  'setting' | 'list' | 'unsure' | 'question' | 'need' (hazır model yok) | 'cloud' (veri ilk kez cihazdan çıkacak) | 'big' (büyük indirme)
 */
export function autoStart({ text = '', rule = '', sure = false, askFirst = false, choice = false, textKind = false, st = null, pref = '', chatSide = '' } = {}) {
  const R = autoRule(rule);
  if (askFirst) return no('setting');
  if (!R) return no('list');
  if (!sure) return no('unsure');
  if (!R.q && isAsking(text)) return no('question');
  if (!choice || R.free) return { go: true, side: '' };
  if (!st) return no('need');
  /* yazı işlerinde açık olan model neyse o yapar: eski bir seçim yüzünden sohbet motoru kendiliğinden değişmez.
     Öteki işlerde kullanıcının seçimi, yoksa sohbetin tarafı, o da hazır değilse hazır olan taraf. */
  const ready = { ...st, cur: st.cur || chatSide, ...(st.local?.big ? { local: { ok: '' } } : {}) };
  const side = textKind && usable(ready[ready.cur]) ? ready.cur : recommendedSide(ready, pref);
  if (!side) return st.demo ? { go: true, side: 'demo' } : R.own ? { go: true, side: '' } : st.local?.big ? no('big', 'local') : no('need');
  if (side === 'ai' && chatSide !== 'ai' && pref !== 'ai') return no('cloud', 'ai');
  return { go: true, side };
}

/* ---------- işin konusu: "fotosentez hakkında quiz hazırla" ----------
   Kaynak yokken konulu üretim isteği "önce kaynak ekle" demek yerine soru olarak modele gider. */
const NOUNS = /(?:^|\s)(?:sesli ozet\S*|podcast\S*|zihin harita\S*|gorsel ozet\S*|infografi\S*|bilgi grafi\S*|bilgi kart\S*|flash ?card\S*|ezber kart\S*|quiz\S*|kisa sinav\S*|coktan secmeli\S*|test|testi|testini|sinav|sinavi|soru|sorusu|sorulari|sorular|soruluk|ana fik\S*|sss|sik sorulan soru\S*|calisma rehber\S*|calisma kagid\S*|bilgi sistem\S*|ozet|ozeti|ozetini|ozetle\S*|ozetler|alistirma\S*|kart|kartlari|kartlar|harita|haritasi|haritasini)(?=\s|$)/g;
const VERBS = /(?:^|\s)(?:cikar|olustur|hazirla|yap|uret|ver|goster|yaz|getir|baslat|ozetle|sor)(?:[iu]?r\s*m[iu]s[iu]n(?:[iu]z)?|ar\s*m[iu]s[iu]n(?:[iu]z)?|er\s*misin(?:iz)?|y?[ae]bilir\s*m[iu]s[iu]n(?:[iu]z)?|sana|sene|[iu]n(?:[iu]z)?|[iu]r|[ae]r)?(?=\s|$)/g;
/* kaynağı gösteren sözler: konu değil, "eklediklerimden" demektir */
const SRC_WORDS = /(?:^|\s)(?:(?:tum|butun|secili|ekli|ekledigim|yukledigim|bu|su|son)\s+)*(?:kaynak|kaynag|not|belge|dosya|pdf|metin|metn|sayfa|defter|sohbet|konusma|mesaj|cevap|cevab|yazi)(?:[a-z']*)(?=\s|$)/g;
const FILL = new Set(('bana bir biraz birkac lutfen benim icin hemen simdi acaba kisa uzun kisaca detayli ayrintili basit kolay orta zor cok az daha yeni guzel iyi hizli genel tam sade renkli '
  + 'turkce ingilizce sesli gorsel seviye seviyede seviyesinde sik adet tane madde maddeli maddeler halinde olarak ile ilgili hakkinda konusunda konulu konusu uzerine uzerinden dair ait ve ya da de ki '
  + 'secmeli coktan sinif sinifi sinava ogrenci ogrenciler test icin olsun lazim gerek istiyorum isterim').split(' '));
const DEICTIC = new Set('bu su o bunu sunu onu bunun sunun onun buna suna ona bundan sundan ondan bunlar bunlari bunlardan sunlari onlari konu konuyu konuyla konuda konudan konunun soyle boyle son hepsi hepsini hepsinden tumunu tamamini'.split(' '));
/** { topic, points } — topic: cümlenin kendi konusu ('' yoksa) · points: "bunu / bu konuyla" gibi sohbete işaret ediyor mu */
export function jobTopic(text) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  let t = ` ${fold(raw).replace(/[^\p{L}\p{N}'’\s-]+/gu, ' ').replace(/['’]/g, "'").replace(/\s+/g, ' ').trim()} `;
  const src = SRC_WORDS.test(t); SRC_WORDS.lastIndex = 0;
  t = t.replace(SRC_WORDS, ' ').replace(NOUNS, ' ').replace(NOUNS, ' ').replace(VERBS, ' ').replace(VERBS, ' ');
  const words = t.split(/\s+/).filter(Boolean);
  const points = words.some((w) => DEICTIC.has(w));
  const keep = words.filter((w) => !DEICTIC.has(w) && !FILL.has(w) && !/^\d+$/.test(w) && w.length > 1);
  /* konu, kullanıcının yazdığı biçimiyle döner (Türkçe harfleriyle) */
  const topic = raw.split(' ').filter((w) => { const f = fold(w).replace(/[^\p{L}\p{N}'’-]+/gu, '').replace(/['’]/g, "'"); return f && keep.includes(f); }).join(' ').replace(/[.,;:!?]+$/, '');
  return { topic, points, src };
}
/**
 * Kaynaktan üretim isteği (quiz, özet, kart…) nereye gitsin?
 *  'job'  iş olarak yapılır · 'chat' soru olarak modele gider · 'topic' konusu da kaynağı da yok: "Hangi konuda?" sorulur
 *  hasSrc: defterde seçili kaynak var · hasAnswer: sohbette işaret edilebilecek bir cevap var · summary: iş "özetle" mi
 */
export function studyRoute(text, { hasSrc = false, hasAnswer = false, summary = false } = {}) {
  const { topic, points, src } = jobTopic(text);
  /* "fotosentezi özetle": konu yazıldıysa cevap o konudan aranır; bütün kaynakların özeti istenmiyor */
  if (summary && topic && !src) return 'chat';
  if (summary && points && !src && hasAnswer) return 'chat';
  if (hasSrc) return 'job';
  if (topic) return 'chat';
  if (points && hasAnswer) return 'chat';
  return 'topic';
}

/* ---------- bekleyen soru: model yokken yazılan soru, model gelince kendiliğinden gönderilir ----------
   Tek yuva. Defter, sohbet (gen) ya da mesaj değiştiyse gönderilmez. */
export function createParking() {
  let slot = null;
  return {
    get slot() { return slot; },
    park(s) { slot = s && s.msgId && s.text ? { ...s } : null; return slot; },
    drop() { const s = slot; slot = null; return s; },
    /** Şimdi gönderilebilir mi? Gönderilebilirse yuva boşalır ve soru döner; koşul bozulduysa yuva silinir, null döner. */
    take({ nbId, gen, has }) {
      const s = slot; if (!s) return null;
      slot = null;
      return s.nbId === nbId && s.gen === gen && has(s.msgId) ? s : null;
    },
  };
}

/* ---------- varsayılanı değişen ayarlar: bir kez ----------
   Ayarlar tek kayıtta durduğundan "kullanıcı kapattı" ile "eski varsayılan" ayırt edilemez: ilk açılışta bir kez açılır, sonra kullanıcının seçimi kalır. */
export const AUTO_CFG = 1;
/** cfg'yi yerinde günceller; değiştirilen ayarların adını döner */
export function migrateCfg(cfg, { fresh = false } = {}) {
  if (!cfg || (cfg.autoCfg || 0) >= AUTO_CFG) return [];
  const changed = [];
  if (!cfg.autoCompact) { cfg.autoCompact = true; if (!fresh) changed.push('autoCompact'); }
  cfg.autoCfg = AUTO_CFG;
  return changed;
}
