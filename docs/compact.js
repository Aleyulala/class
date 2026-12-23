/* Sohbeti sıkıştır: uzun sohbetin eski mesajlarını kısa bir özete çevirir (saf, DOM'suz; Node'da sınanır: tests/compact.test.mjs).
   Neden: modele her istekte yalnız son birkaç mesaj gider (app.js ctxPool); sohbet uzayınca model baştaki bilgileri unutur.
   Sıkıştırınca eski mesajların özeti sohbete tek bir "Sohbet özeti" mesajı olarak düşer (m.sum). Model sonraki isteklerde
   özeti + özetten sonraki mesajları görür; ekranda özetten önceki mesajlar tek satıra katlanır. Hiçbir mesaj silinmez. */

const FOLD = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
/** küçük harf + Türkçe karaktersiz + tek boşluk + sondaki noktalama atılmış */
export const foldTr = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => FOLD[c]).replace(/[’'`"“”]/g, '').replace(/[.!?…]+\s*$/u, '').replace(/\s+/g, ' ').trim();

/* nesne: sohbeti / konuşmayı / bağlamı / geçmişi / mesajları (katlanmış yazımla) */
const OBJ = '(?:(?:bu|tum|butun|eski|onceki|uzun)\\s+)?(?:sohbet(?:i|imizi|\\s+gecmisini)|konusma(?:yi|mizi|\\s+gecmisini)|muhabbet(?:i|imizi)|yazisma(?:yi|mizi)|baglami|gecmisi|mesajlari|konusulanlari)';
const VERB = '(?:sikistir|kisalt|daralt|toparla)';
const POLITE = '(?:ir\\s+misin|ir\\s+misiniz|sana|alim|abilir\\s+misin)?';
const WAKE = '^(?:(?:hey\\s+)?(?:jarvis|class|asistan)\\s*[,:-]?\\s*)?(?:lutfen\\s+|simdi\\s+|hadi\\s+)?';
const TAIL = '(?:\\s+lutfen)?$';
const RUN = new RegExp(`${WAKE}(?:${OBJ}\\s+(?:ozetle(?:yip|\\s+ve)\\s+)?${VERB}${POLITE}|\\/(?:sikistir|compact|kisalt))${TAIL}`);
const STATUS = new RegExp(`${WAKE}(?:sikistirma\\s+(?:durumu|ne\\s+durumda|bilgisi)|sohbet\\s+ozeti(?:ni)?(?:\\s+(?:goster|ac|oku|ne|nedir))?|(?:baglam|sohbet)\\s+(?:durumu|ne\\s+kadar\\s+(?:uzun|doldu|dolu))|model\\s+(?:neyi|neleri|ne\\s+kadarini)\\s+(?:hatirliyor|goruyor))${TAIL}`);
const UNDO = new RegExp(`${WAKE}(?:sikistirma(?:yi)?\\s+(?:geri\\s+al|kaldir|iptal\\s+et|sil)|(?:sohbet\\s+)?ozeti(?:ni)?\\s+(?:sil|kaldir|unut))${TAIL}`);
const SHOW = new RegExp(`${WAKE}(?:eski|onceki|katlanan|gizli)\\s+mesajlari\\s+(?:geri\\s+)?(goster|ac|getir|gizle|katla|kapat)${TAIL}`);
const AUTO = new RegExp(`${WAKE}(?:otomatik\\s+sikistirma(?:yi)?\\s*(ac|kapat|acik|kapali|baslat|durdur)?|(?:${OBJ}\\s+)?(?:otomatik|kendiliginden|kendin)\\s+${VERB}(ma)?|otomatik\\s+sikistir(ma)?)${TAIL}`);

/** Sohbete yazılan cümle sıkıştırma komutu mu?  { kind: 'run' | 'status' | 'undo' | 'show' | 'hide' | 'auto', on? } ya da null.
    Yalnız kısa ve kalıba tam uyan cümleler; "pdf'i sıkıştır", "bu sohbeti özetle" (modele soru) buraya düşmez. */
export function compactIntent(text) {
  const raw = String(text || '').trim(); if (!raw || raw.length > 70 || /\n/.test(raw)) return null;
  const t = foldTr(raw);
  let m = AUTO.exec(t);
  if (m) { const w = m[1] || ''; const off = /kapa|durdur/.test(w) || !!m[2] || !!m[3]; return { kind: 'auto', on: w ? !off : !(m[2] || m[3]) }; }
  if (UNDO.test(t)) return { kind: 'undo' };
  m = SHOW.exec(t);
  if (m) return { kind: /gizle|katla|kapat/.test(m[1]) ? 'hide' : 'show' };
  if (STATUS.test(t)) return { kind: 'status' };
  if (RUN.test(t)) return { kind: 'run' };
  return null;
}

/* ---------- bütçe: model büyüklüğüne göre ---------- */
/** nctx: bağlam uzunluğu (token); api: çevrimiçi sağlayıcı (geniş bağlam). Karakter ≈ token × 3 (Türkçe için ihtiyatlı). */
export function budgets(nctx, api = false) {
  const n = api ? Math.max(Number(nctx) || 0, 16384) : Number(nctx) || 4096;
  if (n <= 2048) return { input: 2600, clip: 260, maxOut: 200, maxSummary: 600, points: 5 };
  if (n <= 4096) return { input: 6000, clip: 480, maxOut: 300, maxSummary: 1000, points: 7 };
  if (n <= 8192) return { input: 13000, clip: 800, maxOut: 420, maxSummary: 1500, points: 9 };
  return { input: 24000, clip: 1200, maxOut: 520, maxSummary: 2000, points: 10 };
}

const who = (m) => (m.role === 'user' ? 'Kullanıcı' : 'Class');
const oneLine = (s) => String(s || '').replace(/```[\s\S]*?```/g, ' [kod] ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
const clipAt = (s, n) => (s.length <= n ? s : s.slice(0, Math.max(1, n - 1)).replace(/\s+\S*$/, '') + '…');

/* ---------- arayüz gevezeliği ----------
   Sohbetten verilen uygulama komutları ("koyu temaya geç", "ayarlar", "komutlar") ve onların onay cevapları konuşmanın konusu değildir:
   özetlenmez ve modelin "son mesajlar" penceresinde yer tutmaz (pencere içerik mesajlarıyla sayılır). */
const CHATTER = new Set(['Ayarlar', 'Jarvis', 'Kurulum', 'Model', 'Class', 'Sıkıştırma', 'Kaynak kanalları', 'Kaynaklar', 'Komutlar', 'Konular']); /* 'Kaynaklar': "N kaynak eklendi" durum notu */
const skipMsg = (m) => !m || m.sum || m.err || m.live || m.card || oneLine(m.text).length < 2;
/** Mesaj arayüz gevezeliği mi? next: ana akışta hemen sonraki mesaj (komut balonunun cevabına bakılır). */
export function isChatter(m, next) {
  if (!m) return false;
  if (m.role !== 'user') return CHATTER.has(m.via) || m.kind === 'cmds' || m.kind === 'topics' || m.kind === 'jplan';
  return !!m.cmd && (!next || next.role === 'user' || !!next.sum || isChatter(next));
}

/** Özetlenecek mesajlar: boş, hatalı, canlı, kart, önceki özet ve arayüz gevezeliği dışarıda. */
export function summarizable(msgs) {
  const list = msgs || [];
  return list.filter((m, i) => !skipMsg(m) && !isChatter(m, list[i + 1]));
}

/** Mesajları modele verilecek döküme çevirir; bütçeye sığmazsa birkaç parçaya böler (en çok maxRounds; gerekirse mesajlar daha çok kırpılır).
    Dönen: string[] (her biri bir tur). */
export function transcriptChunks(msgs, { input = 6000, clip = 480, maxRounds = 4 } = {}) {
  const list = summarizable(msgs); if (!list.length) return [];
  const build = (c) => {
    const out = []; let cur = '';
    for (const m of list) {
      const att = m.role === 'user' && m.atts?.length ? `[Ekler: ${m.atts.map((a) => a.name).join(', ')}] ` : '';
      const line = `${who(m)}: ${clipAt(att + oneLine(m.text), c)}\n`;
      if (cur && cur.length + line.length > input) { out.push(cur.trimEnd()); cur = ''; }
      cur += line;
    }
    if (cur) out.push(cur.trimEnd());
    return out;
  };
  let c = clip, chunks = build(c);
  while (chunks.length > maxRounds && c > 90) { c = Math.max(90, Math.floor(c * 0.7)); chunks = build(c); }
  return chunks.length > maxRounds ? [...chunks.slice(0, maxRounds - 1), chunks.slice(maxRounds - 1).join('\n').slice(-input)] : chunks; /* çok uzun: son tur en yeni kısmı alır */
}

/** Bir tur için modele gidecek mesajlar. prev: önceki özet (varsa; yeni özet onu da kapsamalı). */
export function summaryPrompt(chunk, prev = '', { points = 7, maxSummary = 1000 } = {}) {
  const sys = 'Sen bir konuşma özetleyicisisin. Yalnız sana verilen konuşmaya dayan; bilgi ekleme, yorum katma, uydurma. Türkçe yaz.';
  const user = `${prev ? `ÖNCEKİ ÖZET:\n${prev}\n\n` : ''}KONUŞMA:\n${chunk}\n\n`
    + `Bu konuşmaya daha sonra kaldığı yerden devam edilecek. ${prev ? 'Önceki özeti ve yeni konuşmayı tek bir özette birleştir. ' : ''}En çok ${points} kısa madde yaz (her madde "- " ile başlasın, tek cümle olsun):\n`
    + '- kullanıcının amacı ve istekleri\n- varılan sonuçlar ve verilen kararlar\n- önemli bilgiler: adlar, sayılar, tarihler, dosya ve kaynak adları\n- yarım kalan ya da sıradaki iş\n'
    + `Toplam ${maxSummary} karakteri geçme. Yalnız maddeleri yaz; başlık, giriş ya da kapanış cümlesi yazma.`;
  return [{ role: 'system', content: sys }, { role: 'user', content: user }];
}

/** Modelin yazdığı özeti temizler: düşünce etiketleri, başlık / kapanış satırları atılır, madde biçimine getirilir, boyut sınırlanır. Kullanılamıyorsa ''. */
export function cleanSummary(text, maxSummary = 1000) {
  let s = String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '').replace(/```[a-z]*\n?|```/gi, '');
  const lines = s.split('\n').map((l) => l.replace(/^\s*(?:[-*•–]|\d+[.)])\s*/u, '').replace(/\*\*/g, '').trim())
    .filter((l) => l.length > 3 && !/^(?:özet|ozet|konuşma\s+özeti|işte|tabii|elbette|aşağıda|umarım|başka\s+bir)\b.{0,40}[:.!]?$/iu.test(l) && !/^#{1,6}\s/.test(l));
  if (!lines.length) return '';
  /* "Tamam.", "Anladım" gibi birkaç sözcüklük cevap özet değildir: boş sayılır, çağıran ilk cümlelerden özet çıkarır ve bunu söyler */
  const body = lines.join(' '); if (body.length < 20 || body.split(/\s+/).length < 3) return '';
  const out = []; let n = 0;
  for (const l of lines) { const row = '- ' + l; if (n + row.length + 1 > maxSummary && out.length) break; out.push(clipAt(row, maxSummary)); n += row.length + 1; }
  return out.join('\n');
}

/** Model yokken (ya da model boş / bozuk cevap verince) kullanılan özet: her mesajın ilk cümlesi; sığmazsa kullanıcının yazdıkları ve en yeni mesajlar öncelikli. */
export function digest(msgs, maxSummary = 1000, prev = '') {
  const list = summarizable(msgs);
  const first = (t, n) => { const s = oneLine(t); const m = /^(.{12,}?[.!?…])(?:\s|$)/u.exec(s); return clipAt(m && m[1].length <= n ? m[1] : s, n); };
  const head = prev ? clipAt(String(prev).trim(), Math.floor(maxSummary * 0.4)) + '\n' : '';
  const room = Math.max(120, maxSummary - head.length);
  let per = Math.min(160, Math.max(50, Math.floor(room / Math.max(1, list.length)) - 14));
  let rows = list.map((m) => ({ m, row: `- ${m.role === 'user' ? 'Kullanıcı' : 'Class'}: ${first(m.text, per)}` }));
  const size = () => rows.reduce((n, r) => n + r.row.length + 1, 0);
  /* sığmıyorsa: önce en eski Class cevapları, sonra en eski kullanıcı mesajları atılır */
  for (const role of ['assistant', 'user']) for (let i = 0; i < rows.length && size() > room;) { if (rows[i].m.role === role && i < rows.length - 2) rows.splice(i, 1); else i++; }
  while (rows.length > 1 && size() > room) rows.shift();
  return (head + rows.map((r) => r.row).join('\n')).trim();
}

/** Modelin sistem notuna eklenen blok (özet yoksa ''). */
export function summaryNote(text) {
  const s = String(text || '').trim(); if (!s) return '';
  return `\n\nÖNCEKİ KONUŞMANIN ÖZETİ (bu sohbetin daha eski, artık gönderilmeyen mesajlarından çıkarıldı; gerektiğinde kullan, buna bilgi ekleme):\n${s}`;
}

/** Sohbetteki son özet mesajının yeri; yoksa -1. */
export const lastSumIndex = (chat) => { for (let i = (chat || []).length - 1; i >= 0; i--) if (chat[i]?.sum) return i; return -1; };

/** Modele giden geçmiş. main: konu yanıtları, hatalar ve kartlar ayıklanmış ana akış.
    Pencere içerik mesajlarıyla sayılır (keep): araya giren uygulama komutları pencereyi doldurup asıl konuşmayı dışarı itmez,
    ama pencerenin içinde kalanlar korunur (ör. "hesapla 12*7" cevabı); toplam en çok cap mesaj.
    Özet varsa: özetten sonraki mesajlar + (yer varsa) özetten hemen önceki son içerik mesajları (takip sorusu "bunu biraz aç" anlaşılsın diye).
    Dönen: { summary, pool } */
export function contextWindow(main, keep = 6, carry = 2, cap = 12, { dropChatter = false } = {}) {
  const all = main || [];
  const k = lastSumIndex(all);
  let tail = (k < 0 ? all : all.slice(k + 1)).filter((m) => !m.sum);
  if (dropChatter) tail = tail.filter((m, i) => !isChatter(m, tail[i + 1])); /* küçük yerel model: uygulama komutları hiç gönderilmez */
  let n = 0, start = tail.length;
  for (let i = tail.length - 1; i >= 0 && n < keep; i--) if (!isChatter(tail[i], tail[i + 1])) { n++; start = i; }
  let pool = tail.slice(start).slice(-cap);
  if (k < 0) return { summary: '', pool };
  const need = Math.max(0, Math.min(carry, keep - n));
  if (need) pool = [...summarizable(all.slice(0, k)).slice(-need), ...pool];
  return { summary: String(all[k].sumText || '').trim(), pool };
}

/* ---------- yerel modelin bağlamına sığdırma ----------
   İstek modelin bağlamını aşarsa yerel çalıştırıcı hiç cevap vermez ("request exceeds the available context size").
   Bu yüzden istek gönderilmeden ölçülür ve sığana dek küçültülür. */
const msgText = (m) => (Array.isArray(m?.content) ? m.content.filter((p) => p?.type === 'text').map((p) => p.text || '').join('\n') : String(m?.content ?? ''));
/** İstem için token sınırı: bağlamın bir kısmı cevaba ayrılır (en çok %30'u ya da maxTokens, hangisi küçükse). */
export const promptLimit = (nctx, maxTokens = 0) => { const n = Number(nctx) || 0; if (n < 256) return 0; return n - Math.min(Number(maxTokens) || 0, Math.floor(n * 0.3)) - 32; };
/** messages: [system?, …geçmiş, şimdiki tur]. count(text) → token sayısı (kesin ya da tahmin; async olabilir). limit: istem için en çok token.
    Sıra: (1) en eski geçmiş atılır (son `tail` mesaj kalır), (2) en uzun mesaj kırpılır (kaynak parçaları, araç sonucu, soru),
    (3) hâlâ sığmıyorsa son mesaj dışındakiler de atılır, (4) yeniden kırpılır.
    Dönen: { messages, dropped, clipped, tokens, fits } — girdi değiştirilmez. */
export async function fitMessages(messages, { count, limit, perMsg = 8, base = 16, tail = 3, minChars = 240 } = {}) {
  const list = (messages || []).map((m) => ({ ...m }));
  const sizes = []; for (const m of list) sizes.push((await count(msgText(m))) + perMsg);
  const total = () => sizes.reduce((a, b) => a + b, base);
  let dropped = 0, clipped = 0;
  const done = () => ({ messages: list, dropped, clipped, tokens: total(), fits: total() <= limit });
  if (!(limit > 0) || total() <= limit) return done();
  const dropOld = (keepLast) => {
    while (total() > limit) {
      const i = list.findIndex((m) => m.role !== 'system');
      if (i < 0 || list.length - i <= keepLast) break;
      list.splice(i, 1); sizes.splice(i, 1); dropped++;
    }
  };
  const clip = async () => {
    for (let guard = 0; guard < 8 && total() > limit; guard++) {
      let j = -1; for (let i = 0; i < list.length; i++) if (typeof list[i].content === 'string' && list[i].content.length > minChars && (j < 0 || sizes[i] > sizes[j])) j = i;
      if (j < 0) return;
      const cur = sizes[j] - perMsg; const want = cur - (total() - limit) - 12;
      const s = list[j].content; const chars = Math.max(minChars, Math.floor(s.length * Math.max(0, want) / Math.max(1, cur) * 0.96));
      if (chars >= s.length) return;
      list[j].content = s.slice(0, chars).replace(/\s+\S*$/, '') + (list[j].role === 'system' ? '\n[… bağlama sığmayan kısım atlandı]' : ' […]');
      sizes[j] = (await count(list[j].content)) + perMsg; clipped++;
    }
  };
  dropOld(tail); await clip();
  if (total() > limit) { dropOld(1); await clip(); }
  return done();
}

/** Otomatik sıkıştırma zamanı mı? since: son özetten (yoksa baştan) beri özetlenebilir mesaj sayısı. */
export const autoDue = (since, { on = false, min = 20 } = {}) => !!on && since >= min;

/** Sohbette gösterilen sonuç satırı: "34 mesaj (9.240 karakter) → 612 karakterlik özet". */
export function compactStat(msgs, summary) {
  const list = summarizable(msgs); const chars = list.reduce((n, m) => n + oneLine(m.text).length, 0);
  const f = (n) => n.toLocaleString('tr-TR');
  return `${f(list.length)} mesaj (${f(chars)} karakter) → ${f(String(summary || '').length)} karakterlik özet`;
}

/* ---------- küçük yerel model: yalın istek ----------
   Tarayıcıda (özellikle telefonda) çalışan model her isteği baştan okur ve okuması yavaştır; gönderilen yazı ne kadar kısaysa ilk sözcük
   o kadar çabuk gelir. Ölçüm (v2.1.27, telefon, 8 kaynaklı defter, "Merhaba"): araç listesi + ilgisiz kaynak parçalarıyla 4.700 karakter
   gidiyordu; en küçük model bile bir dakikadan uzun "Düşünüyor…" diye bekletiyordu. */
/** Motor, bağlam ve ekran kartına göre istek profili. lite: araç listesi ve uzun yönergeler gönderilmez (uygulama komutları zaten modelsiz, yazıyla çalışır);
    keep / clip / cap: geçmişten kaç içerik mesajı, mesaj başına en çok kaç karakter, en çok kaç mesaj; chunkMax: kaynak parçalarına ayrılan en çok karakter. */
export function promptProfile({ kind = '', nctx = 0, gpu } = {}) {
  const n = Number(nctx) || 0;
  /* dar bağlam (telefon varsayılanı) ya da ekran kartı kullanılmıyor (gpu === false): model yazıyı işlemciyle, yavaş okur */
  if (kind === 'wllama' && ((n > 0 && n <= 2048) || gpu === false)) return { lite: true, keep: 4, clip: 500, cap: 6, dropChatter: true, chunkMax: 1500, imageHint: false };
  return { lite: false, keep: 6, clip: 1200, cap: 12, dropChatter: false, chunkMax: Infinity, imageHint: true };
}

const TALK = '(?:merhaba(?:lar)?|meraba|mrb|selam(?:lar)?|slm|sa|as|selamun aleykum|selamin aleykum|aleykum selam|hey|hi|hello|gunaydin|tunaydin|iyi (?:gunler|aksamlar|geceler|sabahlar|calismalar)|hayirli (?:gunler|aksamlar|sabahlar|geceler|isler)|kolay gelsin|nasilsin(?:iz)?|naber|ne haber|napiyorsun|ne yapiyorsun|iyi misin|iyiyim|tesekkur(?:ler)?(?: ederim| ederiz)?|cok tesekkur(?:ler)?(?: ederim)?|sagol(?:asin)?|sag ol(?:asin)?|eyvallah|eyv|eline saglik|tamam(?:dir)?|tmm|ok(?:ey)?|olur|peki|anladim|anlasildi|super|harika|guzel|gorusuruz|hosca kal|bay bay|bye|test|deneme|orada misin|burada misin|sen kimsin|kimsin|adin ne)';
const VOC = '(?:class|jarvis|asistan|dostum|kanka|kardesim|hocam|abi|reis|babus|bro)';
const SMALLTALK = new RegExp(`^(?:${VOC}\\s+)?${TALK}(?:\\s+(?:${TALK}|${VOC}))*$`);
/* kısa sözü karşılaştırmaya hazırlar: emoji, gülen yüz, noktalama, parantez boşluğa döner ("Merhaba 👋", "Selam :)", "(tamam)") */
const plainTalk = (raw) => foldTr(raw.replace(/[^\p{L}\p{N}\s]+/gu, ' '));
/** Selamlaşma / teşekkür / kısa onay gibi, kaynaklara bakmayı gerektirmeyen söz mü? ("Merhaba", "selam nasılsın", "teşekkürler Class", "Merhaba 👋")
    Harf ve rakam içermeyen kısa mesaj da (yalnız emoji, ":)") böyle sayılır: kaynaklarda aranacak bir şey yoktur. */
export function isSmallTalk(text) {
  const raw = String(text || '').trim(); if (!raw || raw.length > 40 || /\n/.test(raw)) return false;
  const t = plainTalk(raw);
  return !t || SMALLTALK.test(t);
}
/* asistanın sorusuna / teklifine verilen kısa onay: "olur", "evet anlat", "tamam devam et" */
const ACK = '(?:tamam(?:dir)?|tmm|ok(?:ey)?|olur|peki|anladim|anlasildi|evet|aynen|tabii?(?: ki)?|elbette|hadi|lutfen|anlat|acikla|devam(?: et)?|goster|yap|isterim|istiyorum)';
const ACKS = new RegExp(`^${ACK}(?:\\s+${ACK})*$`);
/** Kısa onay mı? Asistan soruyla bitirdiyse ("… anlatayım mı?") bu bir cevaptır, selamlaşma değil: istek kaynaklarla gider. */
export function isAck(text) {
  const raw = String(text || '').trim(); if (!raw || raw.length > 40 || /\n/.test(raw)) return false;
  if (/^[\u{1F44D}\u{1F44C}\u{2705}\u{2714}\u{FE0F}\u{1F3FB}-\u{1F3FF}\s]+$/u.test(raw)) return true; /* 👍 👌 ✅ ✔ */
  return ACKS.test(plainTalk(raw));
}

/** Yerel model soruyu okurken canlı mesajda görünen ilerleme. total / cache / processed: çalıştırıcının bildirdiği sözcük parçası sayıları
    (cache: önceki istekten hazır olan, yeniden okunmayan kısım); elapsedMs: okuma başlayalı geçen süre. */
export function readingLabel({ total = 0, cache = 0, processed = 0, elapsedMs = 0 } = {}) {
  const all = Math.max(0, total - cache), done = Math.max(0, Math.min(all, processed - cache));
  if (!all) return 'Model soruyu okuyor…';
  const pct = Math.floor((done / all) * 100);
  let eta = '';
  if (done > 0 && done < all && elapsedMs >= 1500) {
    const left = Math.round((((all - done) / done) * elapsedMs) / 1000);
    if (left >= 2) eta = ` · yaklaşık ${left >= 90 ? Math.round(left / 60) + ' dk' : left + ' sn'} kaldı`;
  }
  return `Model soruyu okuyor… %${pct}${eta}`;
}

/** Yerel modelin son cevabındaki hız, sade bir cümleyle ("sohbet özeti" durumunda görünür; yavaşlık şikâyetinde ne olduğunu gösterir).
    promptN / promptMs: okunan token ve süresi; cacheN: önceki istekten hazır olan; outN / outMs: yazılan token ve süresi. */
export function speedNote({ promptN = 0, promptMs = 0, cacheN = 0, outN = 0, outMs = 0 } = {}) {
  if (!(promptN > 0) && !(outN > 0)) return '';
  const sec = (ms) => { const s = ms / 1000; return (s >= 10 ? String(Math.round(s)) : s.toFixed(1).replace('.', ',')) + ' sn'; };
  const parts = [];
  if (promptN > 0) parts.push(`${promptN} token okudu (${sec(promptMs)})`);
  if (outN > 0) parts.push(`${outN} token yazdı (${sec(outMs)})`);
  return `Son cevapta model ${parts.join(', ')}.${cacheN > 0 ? ` ${cacheN} token önceki sorudan hazırdı, yeniden okunmadı.` : ''}`;
}
