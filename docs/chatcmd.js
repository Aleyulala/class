/* Sohbetten ayar yönetimi ve ajan onayı için saf (DOM'suz) çözümleyiciler. Node'da test edilir.
   Güvenlik: sohbet kutusuna yapıştırılan anahtar keyIn ile yakalanır; modele gönderilmez, sohbete, taslağa ya da başka bir yere yazılmaz.
   Çevrimiçi servis adları yalnız "Class yalnız yerel modelle çalışıyor" cevabı verilebilsin diye tanınır. */

import { fold, isQuestion } from './onboard.js';

const PROVIDER_RX = [
  ['openrouter', /open\s*router/i],
  ['gemini', /gemini|google\s*ai\b(?:\s*studio)?/i],
  ['openai', /open\s*ai|chat\s*gpt|\bgpt(?:[\s-]?[3-9][\w.]*)?\b/i],
  ['groq', /\bgroq/i],
  ['anthropic', /\bclaude|anthropic/i],
  ['xai', /\bgrok|\bxai\b/i],
  ['ollama', /\bollama/i],
  ['lmstudio', /lm\s*studio/i],
  ['omniroute', /omni\s*e?\s*route|yönlendirici|\brouter/i],
  ['hf', /hugging\s*face|\bhf\b/i],
];
/** Metinde geçen servis (ilk eşleşen); yoksa ''. */
export function findProvider(t) {
  for (const [id, rx] of PROVIDER_RX) if (rx.test(String(t || ''))) return id;
  return '';
}
const NAME_FILL = /^(?:api|ai|google|pro|flash|lite|mini|nano|ultra|turbo|plus|sonnet|opus|haiku|yerel|bilgisayarimdaki|(?:model|servis|sunucu|saglayici)\w*|v?\d[\d.o]*|s?i?[ny]?[aeiu]|n?[iu]n|y?l[ae])$/;
/** Metnin tamamı bir servisin adı mı ("gemini'yi", "google gemini", "openai chatgpt", "openai api'si")? "gpt-oss" ve "gemini ile gpt" değildir → ''. */
export function providerName(t) {
  const id = findProvider(t); if (!id) return '';
  return fold(String(t).replace(new RegExp(PROVIDER_RX.find(([x]) => x === id)[1].source, 'gi'), ' ')).split(' ').every((w) => !w || NAME_FILL.test(w)) ? id : '';
}

/* Bilinen anahtar biçimleri. Sıra önemli: sk-lm- (LM Studio), sk-or- ve sk-ant- genel sk- kalıbından önce. */
export const SECRET_RX = [
  ['lmstudio', /\bsk-lm-[0-9A-Za-z]{8}:[0-9A-Za-z]{20}/],
  ['gemini', /\b(?:AIza[0-9A-Za-z_-]{30,}|AQ\.[0-9A-Za-z_-]{20,})/],
  ['openrouter', /\bsk-or-v1-[0-9A-Za-z]{32,}/],
  ['anthropic', /\bsk-ant-[0-9A-Za-z_-]{20,}/],
  ['openai', /\bsk-(?:proj-|svcacct-)?[0-9A-Za-z_-]{20,}/],
  ['groq', /\bgsk_[0-9A-Za-z]{20,}/],
  ['hf', /\bhf_[0-9A-Za-z]{20,}/],
  ['xai', /\bxai-[0-9A-Za-z]{20,}/],
  ['', /\b(?:gh[a-z]_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|xox[a-z]-[0-9A-Za-z-]{10,})/], /* GitHub, Slack */
];
/** Metinde API anahtarına benzeyen dize: { provider, value } ya da null. */
export function findSecret(t) {
  const s = String(t || '');
  for (const [provider, rx] of SECRET_RX) { const m = s.match(rx); if (m) return { provider, value: m[0] }; }
  return null;
}
/* Boşlukla bölünmüş anahtarın parçası mı, sözcük mü? ("QMnM7x" parça · "kaydet", "Gemini" sözcük) */
const piece = (w) => /^[\w-]+$/.test(w) && (/\d/.test(w) || (/\w[A-Z]/.test(w) && /[a-z]/.test(w)));
const WHOLE_RX = SECRET_RX.map(([id, rx]) => [id, new RegExp(`^(?:${rx.source})$`)]);
const START_RX = [['lmstudio', /^sk-lm-([\w-]*)/], ['gemini', /^AIza([\w-]*)/], ['gemini', /^AQ\.(?=[A-Za-z_-]*\d)([\w-]*)/], ['openrouter', /^sk-or-([\w-]*)/], ['anthropic', /^sk-ant-([\w-]*)/], ['openai', /^sk-(?:proj-|svcacct-)?([\w-]*)/], ['groq', /^gsk_(\w*)/], ['hf', /^hf_(\w*)/], ['xai', /^xai-(\w*)/]];
/* Öneki tanınmayan anahtar: ayraçsız en az 16 karakterlik harf + rakam dizisi. Adres, dosya adı, model adı, hash, UUID ve IBAN böyle değildir. */
const opaque = (w) => /^[\w-]{20,}$/.test(w) && !/^(?:0x)?[0-9a-f-]+$/i.test(w) && w.split(/[-_]/).some((x) => x.length >= 16 && (x.match(/\d/g) || []).length > 1 && (x.match(/[a-z]/gi) || []).length > 5);
/* Anahtar sözü ve önündeki sahibi. Sahip: '' (kendi başına ya da "api") · 'server' ("sunucu", "yerel sunucunun") · servis kimliği; tanınmayan sahip ("cevap", "ev") null */
const KEY = "(?:anahtar(?:lar)?(?:ım(?:ı)?|ı(?:nı)?)?|key(?:['’]?im(?:i)?|['’]?i)?|token(?:['’]?ım(?:ı)?|['’]?ı(?:nı)?)?)";
function keyOwner(w) {
  const ws = String(w || '').split(/\s+/).filter((x) => x && !/^(?:api|benim|kayitli|butun|tum|yeni|icin)$/.test(fold(x)));
  return !ws.length ? '' : /^(?:(?:class|yerel|bagli|evdeki|bilgisayar\w*) )?sunucu\w*$/.test(fold(ws.join(' '))) ? 'server' : providerName(ws.join(' ')) || null;
}
const SAVE = '(?:kaydet|ekle|gir|ayarla|tanımla|değiştir|güncelle)';
/* "sunucu anahtarı kaydet ev-42", "api key: ab12": sahibi belli anahtar sözünün ardındaki tek parça yazı. Hangi parçanın anahtar olduğu belli değilse value boştur. */
function ownedKey(s) {
  for (const m of s.matchAll(new RegExp(`(^|[\\s,;(])${KEY}(\\s*[:=]\\s*|\\s+${SAVE}\\s*[:=]?\\s+|\\s+)(\\S+)`, 'gi'))) {
    const pre = s.slice(0, m.index).trim().split(/\s+/).filter(Boolean), last = s.slice(m.index + m[0].length).trim(), w = m[3].replace(/^["'`“”‘’(<[]+|["'`“”‘’)>\].,;!?]+$/g, '');
    const provider = pre.length ? [4, 3, 2, 1].map((n) => (pre.length < n ? null : keyOwner(pre.slice(-n).join(' ')))).find((x) => x != null) : '';
    if (provider == null || !/^[\x21-\x7e]{4,300}$/.test(w) || /^https?:/i.test(w)) continue;
    if (/\d/.test(w) && /[a-z]/i.test(w) && w.length >= (last ? 8 : 6)) return { provider, value: w };
    if (!pre.length || last || isQuestion(s) || new RegExp(`^${SAVE}$`, 'i').test(w)) continue;
    if (/[:=]\s*$/.test(m[2]) || (provider === 'server' && w.length > 7 && /\w[-_.]\w/.test(w))) return { provider, value: w };
    if (new RegExp(SAVE, 'i').test(m[2])) return { provider, value: /[^a-z]/.test(w) ? w : '' };
  }
  return null;
}
/**
 * Mesajdaki API anahtarı: null (yok) | { provider, value }. value boşsa metin anahtara benziyor ama hangi kısmının anahtar olduğu belli değil:
 * sohbete ve modele gitmez, kart yeniden sorar.
 * card: anahtar kartı bekliyor → yalnız bütünü tek anahtar olan mesaj alınır; öneki tanınmayan uzun dize de anahtar sayılır.
 */
export function keyIn(text, { card = false } = {}) {
  const s = String(text || '').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').trim();
  const ws = s.split(/\s+/).map((w) => w.replace(/^["'`“”‘’(<[]+|["'`“”‘’)>\].,;]+$/g, '')).filter(Boolean); if (!ws.length) return null;
  const one = ws.join(''), whole = WHOLE_RX.find(([, rx]) => rx.test(one));
  const own = s.length > 400 ? null : ownedKey(s);
  if (whole && ws.slice(1).every(piece)) return { provider: whole[0], value: one }; /* "… bunu kaydet" de harf olduğundan kalıba uyar: kalan her söz anahtar parçasına benzemeli */
  const hit = findSecret(s), begin = s.length > 400 ? null : ws.map((w) => START_RX.map(([id, rx]) => [id, rx.exec(w)?.[1]]).find(([, x]) => x != null)).find(Boolean);
  if (hit) return { provider: own?.provider === 'server' ? 'server' : hit.provider, value: card ? '' : hit.value }; /* kullanıcı "sunucu anahtarı" dediyse biçimi OpenAI'ninkine benzese de sunucunundur */
  if (own) return { provider: own.provider, value: card ? '' : own.value };
  if (begin && ((begin[1].length > 5 && (/^(?:gemini|lmstudio)$/.test(begin[0]) || piece(begin[1]))) || ws.some((w) => w.length > 11 && piece(w) && opaque(w)))) return { provider: begin[0], value: '' };
  if (ws.length === 1 && (card ? one.length >= 16 && !/^https?:/i.test(one) && /\d/.test(one) && /[a-z]/i.test(one) : opaque(one))) return { provider: '', value: one };
  if (!card || s.length > 400) return null;
  if (one.length >= 24 && ws.length < 5 && ws.every((w) => w.length > 3 && piece(w))) return { provider: '', value: one };
  return ws.some(opaque) ? { provider: '', value: '' } : null;
}
/** Anahtarı göstermeden iz bırakmak için: “[gizli anahtar]” yazılır; uzunluk yok, karakter yok. Bölünmüş ya da öneksiz anahtarda metnin bütünü gizlenir. */
export function redactSecrets(t) {
  const s = String(t || ''), k = keyIn(s);
  if (k && (!k.value || !s.includes(k.value) || !findSecret(s))) return '[gizli anahtar]';
  return SECRET_RX.reduce((x, [, rx]) => x.replace(new RegExp(rx.source, 'g'), '[gizli anahtar]'), s);
}

const END = '\\s*[.!?]*$';
const MEDIA_RX = [
  ['stt', '(?:yazıya\\s+dök(?:me)?|transkript|ses\\s+tanıma)\\s+model(?:i|ini)?'],
  ['tts', '(?:ses|seslendirme)\\s+model(?:i|ini)?'],
  ['voice2', 'ikinci\\s+ses(?:i)?'],
  ['voice', '(?:birinci\\s+)?ses(?:i)?'],
];
/* Model / ses adı olamayacak sözler: "ses nedir", "modeli hızlı olsun", "ses gelmiyor". Ada rakam ya da tire şartı konmaz ("nova", "mistral" geçerlidir). */
const PICK_RX = /^(sec|seceyim|secelim|degistir|degistirelim|degissin|goster|listele|baska|diger|farkli|yeniden|tekrar|yeni|hizli|iyi|akilli|guclu|kucuk|buyuk|hafif|ucuz|ucretsiz|bedava|indir|yukle|guncelle|ayarla|ekle|ekleyelim|kur|kuralim|bul)$/;
const AUTO_RX = /^(sen|kendin|onerilen|otomatik|varsayilan|uygun|en uygun)$/;
const VOID_RX = /^(ac|kapat|sil|kaldir|kullan|kullanma|ayari|ayarlari|listesi|adi|yok|var|cok|az|o|bu|su|erkek|kadin|kalin|ince|net|sakin|dogal|normal|robot|kaydi|kaydet|kayit|notu|dosyasi|efekti|hizi|tonu|seviyesi|gelmiyor|geliyor|cikmiyor|kisik|yuksek|alcak|duyulmuyor)$/;
/** Yazılan ad gerçekten bir model / ses adı olabilir mi? Olabilirse sondaki noktalamasız hâli, değilse ''. */
const nameOf = (x) => { const n = String(x || '').replace(/[.!?,;]+$/, ''), f = fold(n); return /^[\x21-\x7e]+$/.test(n) && !PICK_RX.test(f) && !AUTO_RX.test(f) && !VOID_RX.test(f) ? n : ''; };
const VOICE_RX = /^(alloy|ash|ballad|coral|echo|fable|nova|onyx|sage|shimmer|verse|marin|cedar|kore|puck|zephyr|charon|fenrir|leda|orus|aoede)$/i;
const num = (s) => Number(String(s).replace(',', '.'));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Sohbet cümlesini ayar komutuna çevirir; ayar değilse null.
 * Dönenler: {op:'secret', provider, value} | {op:'key', provider} | {op:'forget', provider} | {op:'provider', provider}
 *  | {op:'model', model} | {op:'imageModel', model} | {op:'show'} | {op:'temperature', value}
 *  | {op:'maxTokens', value} | {op:'persist'} | {op:'media', kind, model} | {op:'base', provider, url}
 *  | {op:'own'} (Class sunucusuna geç) | {op:'demo'} | {op:'pick'} | {op:'models'} | {op:'pickModel', cat, auto?} (seçim kartı; auto: önerileni seç)
 */
export function parseSettingCommand(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  const secret = keyIn(t);
  if (secret) return { op: 'secret', provider: secret.provider, value: secret.value };
  if (t.length > 120) return null;
  const ask = isQuestion(t); /* soru komut değildir: "api key?", "gemini nedir?" */
  let m = !ask && t.match(new RegExp(`^(?:(.{0,40}?)\\s+)?${KEY}\\s+(?:kaydet|ekle|gir(?:eyim)?|ayarla|değiştir|güncelle|yapıştır(?:ayım)?|tanımla)${END}`, 'i'));
  if (m && keyOwner(m[1]) != null) return { op: 'key', provider: keyOwner(m[1]) }; /* server: bağlı yerel sunucunun isteğe bağlı anahtarı; "cevap anahtarını değiştir" değil */
  m = !ask && t.match(new RegExp(`^(.{2,24}?)\\s+${KEY}${END}`, 'i')); /* yalın "openai anahtarı", "api key"; "evin anahtarı" değil */
  if (m && keyOwner(m[1]) != null && !/^(?:benim|kayıtlı|bütün|tüm)$/i.test(m[1])) return { op: 'key', provider: keyOwner(m[1]) };
  m = !ask && t.match(new RegExp(`^(?:(.{0,40}?)\\s+)?${KEY}\\s+(?:sil|kaldır|unut|temizle)${END}`, 'i'));
  if (m && keyOwner(m[1]) != null) return { op: 'forget', provider: keyOwner(m[1]) };
  /* "sağlayıcıyı openrouter yap", "gemini'ye geç", "openai kullan", "ollama'ya bağlan"; yalnız servisin adı ("gpt-oss" değil) */
  m = !ask && (t.match(new RegExp(`^(?:sağlayıcı(?:yı)?|api(?:['’]?(?:yi|yı))?)\\s*(?:[:=]\\s*|\\s+)(.+?)(?:\\s+(?:yap|olsun|seç))?${END}`, 'i'))
    || t.match(new RegExp(`^(.+?)\\s+(?:geç(?:elim)?|kullan(?:alım|mak\\s+istiyorum)?|bağla(?:n|nalım)?|seç|ekle|kur|aç|başlat|olsun|(?:ile|y?l[ae])\\s+(?:devam(?:\\s+et)?|bağlan|(?:çalış|konuş)(?:alım|mak\\s+ist(?:iyorum|erim))?))${END}`, 'i')));
  const srv = m ? providerName(m[1]) : '';
  if (srv && srv !== 'hf') return { op: 'provider', provider: srv };
  const pick = (cat, w) => { const f = fold(w); return AUTO_RX.test(f) ? { op: 'pickModel', cat, auto: true } : PICK_RX.test(f) ? { op: 'pickModel', cat } : null; };
  m = !ask && t.match(new RegExp(`^görsel\\s+model(?:i|ini)?\\s*(?:[:=]\\s*|\\s+)(\\S+)(?:\\s+(?:yap|olsun|seç))?${END}`, 'i'));
  if (m) return /^kapat$/i.test(m[1]) ? { op: 'media', kind: 'image', model: '' } : nameOf(m[1]) ? { op: 'imageModel', model: nameOf(m[1]) } : pick('image', m[1]);
  /* ses / yazıya dök modelleri ve iki ses */
  for (const [kind, rx] of MEDIA_RX) {
    m = t.match(new RegExp(`^${rx}\\s*(?:[:=]\\s*|\\s+)(\\S+)(?:\\s+(?:yap|olsun|seç))?${END}`, 'i'));
    if (!m || ask) continue;
    const name = nameOf(m[1]);
    /* ses adı: "sesi nova yap", "ses: Kore". Emir sözü yoksa yalnız bilinen bir ad: "ses dalgaları", "sesi kapat" ses ayarı değil */
    if (kind.startsWith('voice')) return name && (VOICE_RX.test(name) || /[:=]|\s(?:yap|olsun|seç)[\s.!]*$/i.test(t)) ? { op: 'media', kind, model: name } : null;
    return /^kapat$/i.test(m[1]) ? { op: 'media', kind, model: '' } : name ? { op: 'media', kind, model: name } : pick('audio', m[1]);
  }
  /* sunucu adresi: "ollama adresini http://192.168.1.5:11434/v1 yap", "sunucu adresi: http://pc.local:8080/v1"; sunucu adıyla başlarsa "http://" gerekmez */
  m = t.match(new RegExp(`^(?:(.{0,30}?)\\s+)?(?:api\\s+|sunucu\\s+)?adres(?:i|ini)?\\s*(?:[:=]\\s*|\\s+)(https?:\\/\\/[^\\s]+?)(?:\\s+(?:yap|olsun|kullan))?${END}`, 'i'))
    || t.match(new RegExp(`^(ollama|lm\\s*studio|(?:yerel\\s+)?sunucu|api)(?:['’]?n[ıiuü]n)?\\s+adres(?:i|ini)?\\s*(?:[:=]\\s*|\\s+)((?:localhost|[\\w-]+(?:\\.[\\w-]+)+|[\\w-]+(?=:\\d))(?::\\d{1,5})?(?:\\/\\S*?)?)(?:\\s+(?:yap|olsun|kullan))?${END}`, 'i'));
  if (m) return { op: 'base', provider: findProvider(m[1] || ''), url: (/^https?:/i.test(m[2]) ? '' : 'http://') + m[2].replace(/\/+$/, '') };
  /* Class'ın kendi sunucusu ("class sunucusuna geç") ve modelsiz deneme */
  if (!ask && /^class (?:in )?sunucusu(?:n[uae]|yla)?(?: (?:ile )?(?:gec|gecelim|kullan|kullanalim|baglan|baglanalim|ac|baslat|sec|calis|devam et))?$/.test(fold(t))) return { op: 'own' };
  if (!ask && /^demo(?: (?:kipi|modu)(?:n[ie])?)?(?: (?:ac|sec|kullan|baslat|gec))?$/.test(fold(t))) return { op: 'demo' };
  /* bilgisayardaki sunucu kartı ("yapay zekâ seç", "motor seç": app.js model listesini açar) */
  if (new RegExp(`^(?:(?:api\\s+)?sağlayıcı(?:(?:yı|mı)?\\s+(?:seç|ekle|değiştir|ayarla|göster))?|(?:api(?:['’]?(?:yi|yı))?|yapay\\s+zekâ(?:yı)?|yapay\\s+zeka(?:yı)?|motoru?)\\s+(?:seç|ekle|bağla|değiştir|ayarla)|api\\s+ayarları(?:nı)?(?:\\s+aç)?|api\\s+bağla(?:ntısı)?|(?:(?:yerel|bilgisayarımdaki)\\s+)?sunucu(?:yu|ya|mu|ma)?\\s+(?:seç|ekle|bağla|bağlan|değiştir|ayarla|geç|kullan|aç)|sunucu\\s+ayarları(?:nı)?(?:\\s+(?:aç|göster))?|bilgisayarımdaki\\s+sunucu)${END}`, 'i').test(t)) return { op: 'pick' };
  /* modelleri listele (sunucunun /models ucu) */
  if (new RegExp(`^(?:(?:api\\s+)?modelleri(?:mi)?\\s+(?:listele|göster|getir|say)|hangi\\s+modeller\\s+var|model\\s+listesi|bağlantıyı\\s+(?:test\\s+et|dene|sına))${END}`, 'i').test(t)) return { op: 'models' };
  m = t.match(new RegExp(`^(?:sohbet\\s+)?model(?:i|imi)?\\s*(?:[:=]\\s*|\\s+)(\\S+)\\s+(?:yap|olsun|seç)${END}`, 'i'))
    || t.match(new RegExp(`^(?:sohbet\\s+)?model\\s*[:=]\\s*(\\S+)${END}`, 'i'));
  if (!ask && m) return nameOf(m[1]) ? { op: 'model', model: nameOf(m[1]) } : pick('chat', m[1]);
  /* "model indir" de listeyi açar; hangi modelin ineceğini kullanıcı orada seçer */
  if (!ask && /^(?:(?:bana|bir|yeni|baska|yerel|uygun|sohbet|yapay zeka) )*model(?:i|imi|ini)? (?:sec|degistir|indir|yukle)(?:y?elim|y?eyim|mek istiyorum)?(?: lutfen)?$/.test(fold(t))) return { op: 'pickModel', cat: 'chat' };
  if (new RegExp(`^(?:ayarlar(?:ım)?(?:ı)?(?:\\s+(?:göster|neler|ne))?|ayarlarımı\\s+göster|hangi\\s+(?:model(?:i)?|sağlayıcı(?:yı)?|sunucu(?:yu)?|motoru?)\\s+kullanıyorum|hangi\\s+sunucuya\\s+bağlıyım|şu\\s+an(?:ki)?\\s+(?:model|motor)\\s+ne|motor\\s+durumu|bağlı\\s+(?:model|motor)\\s+ne)${END}`, 'i').test(t)) return { op: 'show' };
  m = t.match(new RegExp(`^(?:sıcaklı(?:k|ğı)|temperature)\\s*(?:[:=]\\s*|\\s+)(\\d+(?:[.,]\\d+)?)(?:\\s+(?:yap|olsun))?${END}`, 'i'));
  if (m) return { op: 'temperature', value: clamp(num(m[1]), 0, 2) };
  m = t.match(new RegExp(`^(?:yanıt\\s+uzunluğu(?:nu)?|cevap\\s+uzunluğu(?:nu)?|max(?:imum)?\\s*token|en\\s+fazla\\s+token)\\s*(?:[:=]\\s*|\\s+)(\\d{2,5})(?:\\s+(?:token|yap|olsun))*${END}`, 'i'));
  if (m) return { op: 'maxTokens', value: clamp(Math.round(num(m[1])), 64, 8192) };
  if (new RegExp(`^(?:kalıcı\\s+depolama(?:yı)?\\s+(?:aç|iste|etkinleştir|ver)|verilerimi\\s+kalıcı\\s+(?:yap|sakla))${END}`, 'i').test(t)) return { op: 'persist' };
  return null;
}

/* Onay kartına yazıyla cevap: "tamam", "evet", "çağır" → onay; "hayır", "gerek yok" → sohbet et */
export const YES_RX = /^(?:tamam|tamamdır|evet|olur|ok(?:ey)?|çağır|başlat|devam|yap|onaylıyorum|tabi(?:i)?|elbette)\s*[.!]*$/i;
export const NO_RX = /^(?:hayır|yok|gerek\s+yok|istemiyorum|vazgeç|iptal|sohbet\s+et)\s*[.!]*$/i;
/* "Nerede çalışsın" sözleri: 'online' ("yapay zekâ ile devam et", "çevrimiçine geç") | 'local' ("ajan yapsın", "yerel modele geç") | ''.
   Tek yer bu cihaz olduğundan ikisi de yalnız bir cevap alır. Tek sözcük ("yapay zekâ"), soru ve başka cümle
   ("yapay zekâ ile devam etmek ne demek?") sayılmaz. */
const ONLINE = String.raw`(?:yapay\s*zek[aâ]|yz|ai|online|çevrimiçi|internetteki|internet(?=\s+(?:model|yapay))|bulut(?:taki)?)`; /* yalın "interneti kullan" web araması isteği olabilir */
const HERE = String.raw`(?:ajan|yerel(?:deki)?|cihaz(?:ım)?(?:daki)?|çevrimdışı|offline|gguf)`;
const PLACE_SUF = String.raw`(?:\s+(?:model|mod|motor|yapay\s*zek[aâ]))?(?:\s*(?:ile|y?l[ae]|[yn]?[aeıi]|[dt][ae]n?|n?[ıi]n))?`;
const PLACE_VERB = String.raw`\s+(?:devam(?:\s+et(?:sin)?)?|geç|geçelim|geçsin|çalış|çalışsın|kullan|yapsın|olsun|sürdür|ilerle|ilerleyelim)`;
export function placeAsk(text) {
  let t = String(text || '').trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ').replace(/[.!]+$/, '').trim();
  t = t.replace(/^(?:tamam|peki|o zaman|lütfen|bundan sonra|artık|şimdi|şu andan itibaren)[, ]+/g, '').replace(/^(?:bundan sonra|artık|şimdi)[, ]+/g, '').replace(/,? ?lütfen$/, '');
  const place = (w) => (new RegExp(`^${ONLINE}${PLACE_SUF}$`).test(w) ? 'online' : new RegExp(`^${HERE}${PLACE_SUF}$`).test(w) ? 'local' : '');
  const m = /^(.+?) değil,? (.+)$/.exec(t), x = new RegExp(`^(.+?)${PLACE_VERB}$`).exec(m ? m[2] : t), to = x ? place(x[1]) : '';
  if (m) { const from = place(m[1]); return from && from !== to ? to : ''; } /* "ajanla değil yapay zekâ ile devam et" */
  return to;
}
/** "Görsel ajanı" → "Görsel" (model listesinde "Görsel işi" için) */
export const jobName = (label) => String(label || '').replace(/\s*ajanı?$/i, '').trim() || 'Bu';

/** Ajan adı ve türü: onay kartında "X ajanını çağırayım mı?" için. */
export function agentLabel(name) {
  const n = String(name || '').trim() || 'Ajan';
  const base = /ajan(?:ı)?$/i.test(n) ? n.replace(/ajanı$/i, 'ajanı') : `${n} ajanı`;
  return base.charAt(0).toLocaleUpperCase('tr') + base.slice(1);
}
/** "Görsel ajanı" → "Görsel ajanını" (belirtme hâli). Tanınmayan adlarda adı olduğu gibi bırakır. */
export const accusative = (label) => (/ajanı$/i.test(label) ? label.replace(/ajanı$/i, 'ajanını') : label);
/** Ajan adından iş türü: onay kartında işi hangi modelin yapacağını göstermek için. */
export function agentKind(name) {
  const n = String(name || '');
  if (/godmode|çoklu model/i.test(n)) return 'multi'; /* GodMode: hazır olan bütün yerel modeller aynı soruyu yanıtlar */
  if (/çeviri|tercüme/i.test(n)) return 'translate'; /* çeviri ajanı: cihazdaki çevirmen / çeviri modeli, internetsiz */
  if (/m3u|iptv/i.test(n)) return 'm3u'; /* kanal listesi denetimi: model gerekmez */
  if (/görsel soru|görme/i.test(n)) return 'vision';
  if (/görsel|resim|image/i.test(n)) return 'image';
  if (/video/i.test(n)) return 'video';
  if (/müzik/i.test(n)) return 'music';
  if (/seslendir|tts/i.test(n)) return 'tts';
  if (/yazıya|transkript|whisper/i.test(n)) return 'stt';
  if (/web|arama|araştırma/i.test(n)) return 'web';
  if (/dönüştür|torrent|wayback|^kaynak ajan/i.test(n)) return 'convert'; /* model gerektirmez: tarayıcıda çalışır */
  if (/bilgi sistemi/i.test(n)) return 'text'; /* kaynaklardan bilgi sistemi sohbet modeliyle yazılır (yerel sunucu gerekmez) */
  if (/model|sistem/i.test(n)) return 'system';
  return 'text';
}

/* Sohbete şerit düşüren istekler: "komutlar" → komut şeridi, "konular" → önceki sohbetler şeridi (modele gitmez).
   Yalnız kısa, kalıba tam uyan cümleler: "konular hakkında bilgi ver" gibi istekler sohbete gider. */
const SLIDE_RX = [
  ['cmds', /^(?:komutlar(?:ı\s+(?:göster|listele|aç))?|komut\s+listesi|komut\s+şeridi|hangi\s+komutlar\s+var|komutlar\s+neler)$/u],
  ['topics', /^(?:konular(?:ı\s+(?:göster|listele|aç))?|konu\s+listesi|(?:eski|önceki)\s+(?:sohbetler|konular)(?:ı|i|im|imi)?(?:\s+(?:göster|listele|aç))?|sohbet\s+geçmişi(?:ni\s+(?:göster|aç))?|geçmiş\s+sohbetler(?:i\s+(?:göster|aç))?)$/u],
];
/** "cmds" | "topics" | null */
export function slideIntent(text) {
  if (/^\s*\?+\s*$/.test(String(text || ''))) return 'cmds'; /* yalın "?" */
  const t = String(text || '').toLocaleLowerCase('tr').replace(/[.!?…]+$/u, '').replace(/\s+/g, ' ').trim().replace(/^(?:lütfen|hadi)\s+/u, '');
  if (!t || t.length > 40) return null;
  for (const [k, rx] of SLIDE_RX) if (rx.test(t)) return k;
  return null;
}

/* ---------------- GodMode (smol-ai/godmode fikri): aynı soru bağlı bütün modellere, yanıtlar yan yana ----------------
   Model seçim ekranında değil, yalnız yazıyla çalışır:
     "godmode: soru" · "tüm modellere sor: soru" · "modelleri karşılaştır: soru"  → tek soru (onay kartıyla)
     "godmode aç" / "godmode kapat"                                          → sonraki mesajlar hepsine gider / tek modele döner
     "godmode modelleri: ollama, yerel" · "godmode modelleri: hepsi"         → hangi modeller katılsın
     "godmode" · "godmode nedir" · "godmode durumu"                           → durum ve yardım kartı */
const GM_WORD = String.raw`(?:god\s*-?\s*mod(?:e|u)?|tanrı\s+mod(?:u)?)`;
const GM_ALIAS = [
  ['engine', /^(?:yerel|ajan|gguf|cihaz|cihazdaki|açık|mevcut|şimdiki|seçili|aktif)$/],
  ['ollama', /^ollama$/], ['lmstudio', /^(?:lmstudio|lm-studio)$/], ['colibri', /^colibri$/],
];
/** "ollama ve yerel" → { ids: ['ollama','engine'], unknown: [] }; "hepsi" → { ids: [] } (hepsi = bağlı olanların tümü) */
export function godmodeTargets(text) {
  const words = String(text || '').toLocaleLowerCase('tr').replace(/lm\s+studio/g, 'lmstudio').replace(/\b(?:model(?:ler)?i?|ile|olsun|kullan)\b/g, ' ')
    .split(/[\s,;/+]+|\s+ve\s+/u).map((w) => w.replace(/[.!?:"'’]+$/u, '').trim()).filter((w) => w && w !== 've');
  if (words.some((w) => /^(?:hepsi|tümü|tüm|bütün|hepsini|tamamı)$/u.test(w))) return { ids: [], unknown: [] };
  const ids = [], unknown = [];
  for (const w of words) { const hit = GM_ALIAS.find(([, rx]) => rx.test(w)); if (hit) { if (!ids.includes(hit[0])) ids.push(hit[0]); } else unknown.push(w); }
  return { ids, unknown };
}
/** Yazılan cümle bir GodMode isteği mi? { kind: 'ask'|'on'|'off'|'set'|'status', q?, ids?, unknown? } | null */
export function godmodeIntent(text) {
  const t = String(text || '').trim();
  if (!t || t.length > 8000) return null;
  let m;
  if ((m = new RegExp(`^${GM_WORD}\\s+(?:modelleri|hedefleri)\\s*[:：]?\\s*(\\S[\\s\\S]*)$`, 'iu').exec(t))) return { kind: 'set', ...godmodeTargets(m[1]) };
  if ((m = new RegExp(`^${GM_WORD}\\s*[:：]\\s*(\\S[\\s\\S]*)$`, 'iu').exec(t))) return { kind: 'ask', q: m[1].trim() };
  if ((m = /^(?:tüm|bütün|her)\s+modell?e(?:re)?\s+sor\s*[:：]?\s*(\S[\s\S]*)$/iu.exec(t))) return { kind: 'ask', q: m[1].trim() };
  if ((m = /^(?:modelleri|yanıtları)\s+karşılaştır\s*[:：]\s*(\S[\s\S]*)$/iu.exec(t))) return { kind: 'ask', q: m[1].trim() };
  const one = t.replace(/[.!?]+$/u, '').replace(/\s+/g, ' ');
  if (new RegExp(`^${GM_WORD}(?:['’]?[ıiuü]|\\s)?\\s*(?:aç|açık|başlat|etkinleştir|kullan)$`, 'iu').test(one)) return { kind: 'on' };
  if (new RegExp(`^${GM_WORD}(?:['’]?[ıiuü]|\\s)?\\s*(?:kapat|kapa|durdur|bitir|kapalı)$`, 'iu').test(one)) return { kind: 'off' };
  if (new RegExp(`^${GM_WORD}(?:\\s+(?:nedir|yardım|ayarları|ayarlar|durumu|durum|modelleri|hakkında|nasıl\\s+kullanılır))?$`, 'iu').test(one)) return { kind: 'status' };
  return null;
}
