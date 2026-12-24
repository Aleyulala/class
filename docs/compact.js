/* Sohbeti sıkıştır: uzun sohbetin eski mesajlarını kısa bir özete çevirir (saf, DOM'suz; Node'da sınanır: tests/compact.test.mjs).
   Neden: modele her istekte yalnız son birkaç mesaj gider (app.js ctxPool); sohbet uzayınca model baştaki bilgileri unutur.
   Sıkıştırınca eski mesajların özeti sohbete tek bir "Sohbet özeti" mesajı olarak düşer (m.sum). Model sonraki isteklerde
   özeti + özetten sonraki mesajları görür; ekranda özetten önceki mesajlar tek satıra katlanır. Hiçbir mesaj silinmez. */

const FOLD = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
/** küçük harf + Türkçe karaktersiz + tek boşluk + sondaki noktalama atılmış */
export const foldTr = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => FOLD[c]).replace(/[’'`"“”]/g, '').replace(/[.!?…]+\s*$/u, '').replace(/\s+/g, ' ').trim();

/* nesne: sohbeti / konuşmayı / bağlamı / geçmişi / mesajları (katlanmış yazımla) */
const PRE = '(?:(?:bu|tum|butun|eski|onceki|uzun)\\s+)?';
const OBJ = `${PRE}(?:sohbet(?:i|imizi|\\s+gecmisini)|konusma(?:yi|mizi|\\s+gecmisini)|muhabbet(?:i|imizi)|yazisma(?:yi|mizi)|baglami|gecmisi|mesajlari|konusulanlari)`;
/* "kısalt / toparla / daralt" gündelik dilde başka anlama da gelir ("mesajları kısalt" = daha kısa yaz, "konuşmayı toparla" = konuyu bağla):
   bu fiiller yalnız sohbetin kendisini açıkça gösteren nesneyle komut sayılır. "sıkıştır" her nesneyle açıktır. */
const OBJ_CHAT = `${PRE}(?:sohbet(?:i|imizi|\\s+gecmisini)|konusma\\s+gecmisini|baglami)`;
const SOFT = '(?:kisalt|daralt|toparla)';
const VERB = '(?:sikistir|kisalt|daralt|toparla)';
const POLITE = '(?:i?r\\s*misin(?:iz)?|sana|y?alim|y?abilir\\s*misin(?:iz)?)?'; /* soru eki bitişik de yazılır: "sıkıştırırmısın" */
/* "sohbeti özetle": sohbetin özeti istenir → sıkıştırma tam bunu üretir (eskiden kaynak özeti ajanına gidiyordu).
   Nesne sohbetin kendisi olmalı: "konuşmayı / yazışmayı / muhabbeti / konuşulanları özetle" kaynaklardaki bir konuşmayı (söyleşi, ders kaydı,
   e-posta ya da WhatsApp dökümü) da gösterebilir, o yüzden buraya düşmez; "-mız" ekliler ("yazışmamızı", "konuştuklarımızı") bu sohbeti gösterir. */
const OBJ_SUM = `${PRE}(?:sohbet(?:i|imizi|\\s+gecmisini)|konusma(?:mizi|\\s+gecmisini)|muhabbetimizi|yazismamizi|(?:(?:simdiye|buraya|bugune|su\\s+ana)\\s+kadar\\s+|bugun\\s+)?konustuklarimizi)`;
const MID = '(?:(?:kisaca|bana|bir|hemen)\\s+)?'; /* "sohbeti kısaca özetle", "sohbeti bana özetle" */
const OZETLE = 'ozetle(?:r\\s*misin(?:iz)?|sene|yelim|yebilir\\s*misin(?:iz)?|yiver)?';
/* kibar ekler fiile göre: çıkar-ır / yap-ar / yaz-ar / ver-ir mısın, çıkar-sana / ver-sene, çıkar-abilir / ver-ebilir misin */
const ASKV = (stem, aor, dim, abil) => `${stem}(?:${aor}\\s*misin(?:iz)?|${dim}|${abil}bilir\\s*misin(?:iz)?)?`;
const V_CIKAR = ASKV('cikar', 'ir', 'sana', 'a'), V_YAP = ASKV('yap', 'ar', 'sana', 'a'), V_YAZ = ASKV('yaz', 'ar', 'sana', 'a'), V_VER = ASKV('ver', 'ir', 'sene', 'e');
const OZET_OF = `(?:(?:bu\\s+)?(?:sohbet(?:in|imizin)|konusmamizin|yazismamizin|muhabbetimizin|konustuklarimizin)\\s+ozetini\\s+(?:${V_CIKAR}|${V_YAP}|${V_YAZ}|${V_VER})|sohbet\\s+ozeti(?:ni)?\\s+(?:${V_CIKAR}|${V_YAP}|${V_YAZ}))`;
const WAKE = '^(?:(?:hey\\s+)?(?:jarvis|class|asistan)\\s*[,:-]?\\s*)?(?:lutfen\\s+|simdi\\s+|hadi\\s+)?';
const TAIL = '(?:\\s+lutfen)?$';
const RUN = new RegExp(`${WAKE}(?:${OBJ}\\s+(?:ozetle(?:yip|\\s+ve)\\s+)?sikistir${POLITE}|${OBJ_CHAT}\\s+(?:ozetle(?:yip|\\s+ve)\\s+)?${SOFT}${POLITE}|\\/(?:sikistir|compact|kisalt))${TAIL}`);
/* "özetle" ile gelen istek (soft): sohbet sıkıştırılamayacak kadar kısaysa ve defterde kaynak varsa çağıran bunu kaynak özetine bırakabilir */
const RUN_SUM = new RegExp(`${WAKE}(?:${OBJ_SUM}\\s+${MID}${OZETLE}|${OZET_OF})${TAIL}`);
const STATUS = new RegExp(`${WAKE}(?:sikistirma\\s+(?:durumu|ne\\s+durumda|bilgisi)|sohbet\\s+ozeti(?:ni)?(?:\\s+(?:goster|ac|oku|ne|nedir))?|(?:baglam|sohbet)\\s+(?:durumu|ne\\s+kadar\\s+(?:uzun|doldu|dolu))|model\\s+(?:neyi|neleri|ne\\s+kadarini)\\s+(?:hatirliyor|goruyor))${TAIL}`);
/* geri alma: "özeti sil" tek başına başka bir özeti (kaynak özeti, not) de gösterebilir → "sohbet" ya da "sıkıştırma" sözcüğü şart */
/* kibar biçimler fiile göre: "geri alır mısın", "kaldırabilir misin", "siler misin", "iptal eder misin", "unutur musun" (olumsuzu — "geri alma" — komut değildir) */
const QM = '\\s*m[iu]s[iu]n(?:[iu]z)?';
const U_AL = `al(?:ir${QM}|sana|abilir${QM})?`, U_KALDIR = `kaldir(?:ir${QM}|sana|abilir${QM})?`, U_SIL = `sil(?:er${QM}|sene|ebilir${QM})?`;
const U_IPTAL = `iptal\\s+(?:et(?:sene)?|eder${QM}|edebilir${QM})`, U_UNUT = `unut(?:ur${QM}|sana|abilir${QM})?`;
const UNDO = new RegExp(`${WAKE}(?:sikistirma(?:yi)?\\s+(?:tamamen\\s+)?(?:geri\\s+${U_AL}|${U_KALDIR}|${U_IPTAL}|${U_SIL})|sohbet\\s+ozeti(?:ni)?\\s+(?:tamamen\\s+)?(?:${U_SIL}|${U_KALDIR}|${U_UNUT}))${TAIL}`);
/* özetlenen mesajlar cihazda yokken geri alma sorar; kullanıcı bunu açıkça yazarsa özet yine de kaldırılır.
   "tamamen" buraya girmez: "özeti tamamen sil" uyarıyı hiç görmemiş birinin de yazabileceği olağan bir cümledir (sıradan geri alma sayılır, uyarı çıkar). */
const UNDO_F = new RegExp(`${WAKE}(?:sikistirma(?:yi)?|sohbet\\s+ozeti(?:ni)?)\\s+(?:kalici\\s+olarak|yine\\s+de)\\s+(?:${U_KALDIR}|${U_SIL})${TAIL}`);
const SHOW = new RegExp(`${WAKE}(?:eski|onceki|katlanan|gizli)\\s+mesajlari\\s+(?:geri\\s+)?(goster|ac|getir|gizle|katla|kapat)${TAIL}`);
/* otomatik: nesne şart ("kendin kısalt", "otomatik toparla" modele yazılmış sıradan sözlerdir; kalıcı ayarı açmamalı) */
const AUTO = new RegExp(`${WAKE}(?:otomatik\\s+sikistirma(?:yi)?\\s*(ac|kapat|acik|kapali|baslat|durdur)?|${OBJ}\\s+(?:otomatik|kendiliginden|kendin)\\s+${VERB}(ma)?|otomatik\\s+sikistir(ma)?)${TAIL}`);

/** Sohbete yazılan cümle sıkıştırma komutu mu?  { kind: 'run' | 'status' | 'undo' | 'show' | 'hide' | 'auto', on?, force?, soft? } ya da null.
    soft: istek "özetle / özetini çıkar" ile geldi ("sıkıştır" denmedi).
    Yalnız kısa ve kalıba tam uyan cümleler; "pdf'i sıkıştır", "kaynakları özetle", "mesajları kısalt" buraya düşmez. */
export function compactIntent(text) {
  const raw = String(text || '').trim(); if (!raw || raw.length > 70 || /\n/.test(raw)) return null;
  const t = foldTr(raw);
  let m = AUTO.exec(t);
  if (m) { const w = m[1] || ''; const off = /kapa|durdur/.test(w) || !!m[2] || !!m[3]; return { kind: 'auto', on: w ? !off : !(m[2] || m[3]) }; }
  if (UNDO_F.test(t)) return { kind: 'undo', force: true };
  if (UNDO.test(t)) return { kind: 'undo' };
  m = SHOW.exec(t);
  if (m) return { kind: /gizle|katla|kapat/.test(m[1]) ? 'hide' : 'show' };
  if (STATUS.test(t)) return { kind: 'status' };
  if (RUN.test(t)) return { kind: 'run' };
  if (RUN_SUM.test(t)) return { kind: 'run', soft: true };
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

/* giriş / başlık / kapanış satırları (Türkçe küçük harfe çevrilmiş metinde aranır: "İşte" → "işte") */
const INTRO_RX = /^(?:işte|tabii(?: ki)?|elbette|aşağıda|buyurun?)(?!\p{L})(?:[\s,!.:]*$|.{0,50}[^\p{L}](?:özet|madde)\S*.{0,20}$)/u;
const TITLE_RX = /^(?:(?:konuşma(?:nın)?|sohbet(?:in)?)\s+)?özet(?:i)?\s*[:.]?$/u;
const OUTRO_RX = /^(?:umarım(?!\p{L}).{0,80}|başka\s+bir\s+(?:sorun(?:uz)?|soru|şey(?:e\s+ihtiyac\p{L}*)?|konu(?:da\s+yardımcı)?|isteğin(?:iz)?)(?!\p{L}).{0,60}|yardımcı\s+olabil.{0,60})$/u;
const BULLET_RX = /^(?:[-*•–]|\d+[.)])\s+/u;
/** Modelin yazdığı özeti temizler: düşünce etiketleri, başlık / giriş / kapanış satırları atılır, madde biçimine getirilir, boyut sınırlanır. Kullanılamıyorsa ''.
    Madde imiyle başlayan satır içeriktir ("- Özet 12 Mart sınavı için hazırlandı." atılmaz); giriş / kapanış süzgeci yalnız madde imi taşımayan ilk ve son satıra bakar. */
export function cleanSummary(text, maxSummary = 1000) {
  const s = String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '').replace(/```[a-z]*\n?|```/gi, '');
  /* önce kalın işaretleri, sonra madde imi: "**Özet:**" başlık olarak tanınsın ("- *Özet:" diye madde olmasın) */
  const rows = s.split('\n').map((l) => l.replace(/\*\*|__/g, '').trim()).filter((l) => l && !/^#{1,6}\s/.test(l))
    .map((l) => ({ bullet: BULLET_RX.test(l), text: l.replace(/^(?:[-*•–]|\d+[.)])\s*/u, '').replace(/^\*+|\*+$/g, '').trim() })).filter((r) => r.text.length > 3);
  const lines = rows.filter((r, i) => {
    const low = r.text.toLocaleLowerCase('tr');
    if ((/:$/.test(low) && low.length <= 40) || TITLE_RX.test(low)) return false; /* "Özet:", "İşte konuşmanın özeti:", "Konuşma Özeti" */
    if (r.bullet) return true;
    return !((i === 0 && INTRO_RX.test(low)) || (i === rows.length - 1 && rows.length > 1 && OUTRO_RX.test(low)) || (i === 0 && rows.length === 1 && INTRO_RX.test(low)));
  }).map((r) => r.text);
  if (!lines.length) return '';
  /* "Tamam.", "Anladım" gibi birkaç sözcüklük cevap özet değildir: boş sayılır, çağıran ilk cümlelerden özet çıkarır ve bunu söyler */
  const body = lines.join(' '); if (body.length < 20 || body.split(/\s+/).length < 3) return '';
  const out = []; let n = 0;
  for (const l of lines) { const row = '- ' + l; if (n + row.length + 1 > maxSummary && out.length) break; out.push(clipAt(row, maxSummary)); n += row.length + 1; }
  return out.join('\n');
}

/** Model yokken (ya da model boş / bozuk cevap verince) kullanılan özet: her mesajın ilk cümlesi; sığmazsa kullanıcının yazdıkları ve en yeni mesajlar öncelikli.
    Önceki özet madde madde taşınır (payı en çok yarı); sığmazsa en eski maddeleri atılır — art arda kullanımda aradaki dönemler tümden silinmez. */
export function digest(msgs, maxSummary = 1000, prev = '') {
  const list = summarizable(msgs);
  const first = (t, n) => { const s = oneLine(t); const m = /^(.{12,}?[.!?…])(?:\s|$)/u.exec(s); return clipAt(m && m[1].length <= n ? m[1] : s, n); };
  const cap = Math.floor(maxSummary * 0.5); const old = String(prev || '').split('\n').map((l) => l.trim()).filter(Boolean);
  while (old.length > 1 && old.join('\n').length > cap) old.shift();
  const head = old.length ? clipAt(old.join('\n'), cap) + '\n' : '';
  const room = Math.max(120, maxSummary - head.length);
  let per = Math.min(160, Math.max(50, Math.floor(room / Math.max(1, list.length)) - 14));
  let rows = list.map((m) => ({ m, row: `- ${m.role === 'user' ? 'Kullanıcı' : 'Class'}: ${first(m.text, per)}` }));
  const size = () => rows.reduce((n, r) => n + r.row.length + 1, 0);
  /* sığmıyorsa: önce en eski Class cevapları, sonra en eski kullanıcı mesajları atılır */
  for (const role of ['assistant', 'user']) for (let i = 0; i < rows.length && size() > room;) { if (rows[i].m.role === role && i < rows.length - 2) rows.splice(i, 1); else i++; }
  while (rows.length > 1 && size() > room) rows.shift();
  return (head + rows.map((r) => r.row).join('\n')).trim();
}

const SUM_MARK = 'ÖNCEKİ KONUŞMANIN ÖZETİ';
/** Modelin sistem notuna eklenen blok (özet yoksa ''). Özet tek blok hâlindedir (içinde boş satır yoktur). */
export function summaryNote(text) {
  const s = String(text || '').trim(); if (!s) return '';
  return `\n\n${SUM_MARK} (bu sohbetin daha eski, artık gönderilmeyen mesajlarından çıkarıldı; gerektiğinde kullan, buna bilgi ekleme):\n${s}`;
}
/** Sistem notunda özet notunun bittiği yer (karakter); özet yoksa 0. Sığdırma sırasında notun bu noktaya kadarki başı (kurallar + özet) korunur. */
export function summaryEnd(sys) {
  const s = String(sys || ''); const a = s.indexOf(SUM_MARK); if (a < 0) return 0;
  const b = s.indexOf('\n\n', a); return b < 0 ? s.length : b;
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
    turnAt: kullanıcının sorusunun yeri (ajanın araç turlarında soru sondan 3., 5. … sırada kalır; verilmezse korunan tek mesaj sonuncudur).
    Sıra: (1) sorudan önceki en eski geçmiş atılır (son `tail` mesaj kalır); (2) uzun mesajlar kırpılır — önce sistem dışındakiler (araç sonucu,
    geçmiş; yük uzun mesajlara paylaştırılır), sonra sistem notunun sonu (kaynak parçaları); notun başı (çalışma kuralları + sohbet özeti) korunur;
    (3) hâlâ sığmıyorsa kalan geçmiş ve soru ile son mesaj arasındaki eski araç turları atılır; yeri bildirilen soru (turnAt) ancak bundan sonra kırpılır:
    kullanıcının kendi sözü kaynak parçalarından önce kısaltılmaz; (4) son çare: sistem notunun korunan başı da kırpılır.
    Soru ve son mesaj hiçbir zaman atılmaz. Dönen: { messages, dropped, clipped, tokens, fits } — girdi değiştirilmez. */
const SYS_CUT = '\n[… bağlama sığmayan kısım atlandı]';
export async function fitMessages(messages, { count, limit, perMsg = 8, base = 16, tail = 3, minChars = 240, turnAt = -1 } = {}) {
  const list = (messages || []).map((m) => ({ ...m }));
  const sizes = []; for (const m of list) sizes.push((await count(msgText(m))) + perMsg);
  const total = () => sizes.reduce((a, b) => a + b, base);
  let dropped = 0, clipped = 0;
  const done = () => ({ messages: list, dropped, clipped, tokens: total(), fits: total() <= limit });
  if (!(limit > 0) || total() <= limit) return done();
  const first = list.findIndex((m) => m.role !== 'system');
  const hard = first >= 0 ? list[turnAt >= first && turnAt < list.length ? turnAt : list.length - 1] : null; /* soru: asla atılmaz */
  const soft = hard ? list[Math.max(first, Math.min(list.indexOf(hard), list.length - tail))] : null;        /* buradan sonrası ilk aşamada kalır */
  /* sorunun yeri bildirildiyse soru en son kırpılır (bildirilmediyse son mesaj uzun bir araç sonucu da olabilir: o ilk sırada kırpılır) */
  const ask = first >= 0 && turnAt >= first && turnAt < list.length ? hard : null;
  const drop = (i) => { list.splice(i, 1); sizes.splice(i, 1); dropped++; };
  const dropBefore = (stop) => { while (total() > limit) { const i = list.findIndex((m) => m.role !== 'system'); if (i < 0 || list[i] === stop || list[i] === hard) break; drop(i); } };
  const clipOne = async (j, floor) => {
    const s = list[j].content; const cur = Math.max(1, sizes[j] - perMsg); const over = total() - limit;
    const want = Math.max(cur - over - 12, Math.floor(cur / 2)); /* bir adımda en çok yarısı: yük tek mesaja binmez */
    const chars = Math.max(floor, Math.floor((s.length * Math.max(0, want)) / cur * 0.96));
    if (chars >= s.length) return false;
    const sysm = list[j].role === 'system';
    const atHead = sysm && chars === floor && floor > minChars; /* tam özetin sonuna inildi: özetin son sözcüğü kesilmez */
    const next = (atHead ? s.slice(0, chars) : s.slice(0, chars).replace(/\s+\S*$/, '')) + (sysm ? SYS_CUT : ' […]');
    if (next.length >= s.length) return false;
    list[j].content = next;
    sizes[j] = (await count(list[j].content)) + perMsg; clipped++; return true;
  };
  const clip = async (keepHead, spare = null) => {
    for (let guard = 0; guard < 24 && total() > limit; guard++) {
      let j = -1, floor = minChars;
      for (let i = 0; i < list.length; i++) { const c = list[i].content; if (list[i].role !== 'system' && list[i] !== spare && typeof c === 'string' && c.length > minChars + 8 && (j < 0 || sizes[i] > sizes[j])) j = i; }
      if (j < 0) for (let i = 0; i < list.length; i++) { /* sistem dışında kırpılacak yer kalmadı: sıra sistem notunda */
        const c = list[i].content; if (list[i].role !== 'system' || typeof c !== 'string') continue;
        const f = Math.max(minChars, keepHead ? summaryEnd(c) : 0);
        if (c.length > f + 8 && !(c.endsWith(SYS_CUT) && c.length <= f + SYS_CUT.length) && (j < 0 || sizes[i] > sizes[j])) { j = i; floor = f; } /* korunan başına inmiş not yeniden seçilmez */
      }
      if (j < 0 || !(await clipOne(j, floor))) return;
    }
  };
  dropBefore(soft); await clip(true, ask);
  if (total() > limit) {
    dropBefore(hard);
    /* soru ile son mesaj arasındaki eski araç turları: çağrı + sonucu birlikte gider */
    while (total() > limit) {
      const a = list.indexOf(hard); if (a < 0 || a + 1 >= list.length - 1) break;
      drop(a + 1); while (a + 1 < list.length - 1 && list[a + 1].role !== 'assistant') drop(a + 1);
    }
    await clip(true, ask);
    if (total() > limit) await clip(true); /* başka kırpılacak yer kalmadı: sıra soruda */
  }
  if (total() > limit) await clip(false);
  return done();
}

/** Otomatik sıkıştırma eşiği: son özetten beri bu kadar içerik mesajı birikince (uygulamada tek yerden kullanılır). */
export const AUTO_MIN = 16;
/** Otomatik sıkıştırma zamanı mı? since: son özetten (yoksa baştan) beri özetlenebilir mesaj sayısı. */
export const autoDue = (since, { on = false, min = AUTO_MIN } = {}) => !!on && since >= min;

/** Sohbette gösterilen sonuç satırı: "34 mesaj (9.240 karakter) → 612 karakterlik özet".
    filtered: liste zaten özetlenebilir mesajlardan oluşuyor (yeniden süzülmez; sayı, özet mesajına yazılan sumN ile aynı kalır). */
export function compactStat(msgs, summary, { filtered = false } = {}) {
  const list = filtered ? (msgs || []) : summarizable(msgs); const chars = list.reduce((n, m) => n + oneLine(m.text).length, 0);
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

/* Yalın kipte model araç kullanamaz (not kaydedemez, web sayfası okuyamaz). Bu iki istek modele gitmeden karşılanır:
   'noteLast': "bunu not al", "son cevabı notlara kaydet"…  'url': içinde adres olan kısa mesaj ("https://… ne anlatıyor").
   "not al: süt al", "toplantıyı not al", içinde adres geçen uzun soru ve YouTube adresi buraya düşmez (kendi yolları var). */
const NOTE_WHAT = '(?:bunu|sunu|onu|(?:(?:bu|son)\\s+)?(?:cevab|yanit|mesaj)(?:i|ini))'; /* "son cevabı", "son cevabını" */
const NOTE_VERB = '(?:not\\s+(?:al|alir\\s*misin|alabilir\\s*misin|alsana|et|eder\\s*misin|edebilir\\s*misin|etsene)'
  + '|(?:nota|notlara|notlarima)\\s+(?:ekle|ekler\\s*misin|ekleyebilir\\s*misin|eklesene|kaydet|kaydeder\\s*misin|kaydedebilir\\s*misin|kaydetsene)'
  + '|not\\s+olarak\\s+(?:kaydet|kaydeder\\s*misin|kaydedebilir\\s*misin|ekle|ekler\\s*misin))';
/* başta uyandırma sözcüğü / "lütfen, şimdi, hadi", nesneden sonra "da / de" olabilir: "Jarvis, son cevabı da not al" */
const NOTE_LAST = new RegExp(`${WAKE}${NOTE_WHAT}\\s+(?:d[ae]\\s+)?(?:lutfen\\s+)?${NOTE_VERB}${TAIL}`);
const LEAN_URL = /https?:\/\/[^\s<>"']+/i;
/* kıvrık tırnak, « » ya da ` içinde yapıştırılan adres kapanan eşinde biter; açılışı yoksa bu işaretler adresin parçasıdır ("…/Türkiye’nin_illeri") */
const QUOTE_PAIR = { '“': '”', '”': '”', '‘': '’', '’': '’', '«': '»', '`': '`' };
/** Cümle içinden alınan adresin sonundaki noktalama ve tırnak atılır; ")" yalnız adreste eşi "(" yoksa atılır ("…/Merkür_(gezegen)" bozulmasın). */
const URL_END = /[.,;:!?\]"'“”‘’«»`]+$/;
export function trimUrl(u) {
  u = String(u || '').replace(URL_END, '');
  while (u.endsWith(')') && (u.match(/\(/g) || []).length < (u.match(/\)/g) || []).length) u = u.slice(0, -1).replace(URL_END, '');
  return u;
}
/* kod / komut içindeki adres sayfa okuma isteği değildir: "curl https://… ne yapar", "fetch('https://…') neden hata veriyor" */
const CODEY = /(?:^|[^\p{L}])(?:curl|wget|npm|npx|pip|fetch|href|src|import|require|docker|ssh|ping|echo|printf|println|puts|define|proxy_pass|server_name|git\s+(?:clone|pull|push|fetch|remote|checkout))(?![\p{L}])/iu;
/* tırnaklı adresin hemen önündeki sözcük: kod anahtarı (baseURL:, base_url:, "url":, url:) ya da komut / deyim (return "…", open "…") */
const CODE_KEY = /(?:["'`]|(?:^|[^\p{L}])(?:[a-z]+[A-Z][A-Za-z]*|[A-Za-z]+[_.][\w.]*))\s*:$/u;
const CODE_KEY_I = /(?:^|[^\p{L}])(?:url|uri|href|src|endpoint|origin|host|homepage|repository|registry|proxy|api)\s*:$/iu;
const CODE_WORD = /(?:^|[^\p{L}])(?:print|return|open|case|from|include|source|export|set|const|let|var|yield|throw|new)$/iu;
/** Dönen: { kind: 'noteLast', explicit } | { kind: 'url', url } | null.
    explicit: cümle cevabı açıkça gösteriyor ("son cevabı …"); "bunu / şunu / onu" ile kurulduysa false (neyin kastedildiğine araç kullanabilen model karar verebilir). */
export function leanIntent(text) {
  const raw = String(text || '').trim(); if (!raw || raw.length > 300 || /\n/.test(raw)) return null;
  const t = foldTr(raw);
  if (NOTE_LAST.test(t)) return { kind: 'noteLast', explicit: /(?:cevab|yanit|mesaj)(?:i|ini)\s/.test(t) };
  const m = LEAN_URL.exec(raw);
  if (m && !/youtu\.?be/i.test(m[0])) {
    let hit = m[0];
    const close = QUOTE_PAIR[raw[m.index - 1]];
    if (close) { const k = hit.indexOf(close); if (k > 0) hit = hit.slice(0, k); }
    const url = trimUrl(hit);
    const host = (/^https?:\/\/([^/?#:@]+)/i.exec(url) || [])[1] || '';
    /* gerçek bir sayfa adresi mi? yalnız şema ("https://…"), localhost, IP adresi ve kod içindeki adres değildir.
       Kod: adres =, + ardından gelir; ya da tırnağın içindedir ve tırnak ( = + [ { ardından, açık parantez içindeki virgülden sonra,
       bir kod anahtarından (baseURL: "…", "url": "…") ya da deyimden (return "…", echo "…") sonra açılır, ya da kapanan tırnağı + ; ) izler
       ("…" + id); süslü parantez; curl, fetch… Düz yazıda tırnağa alınmış adres ("https://…" ne anlatıyor; şu sayfa: "…"; şuna bak, "…")
       koddan sayılmaz: yapıştırırken tırnak koymak olağandır. */
    const before = raw.slice(0, m.index).trimEnd(), after = raw.slice(m.index + hit.length);
    const quoted = /["'`“”‘’«]$/.test(before);
    const pre = quoted ? before.slice(0, -1).trimEnd() : before;
    const post = quoted ? after.replace(/^["'`”’»]/, '').trimStart() : '';
    const code = /[=+]$/.test(before) || /[{}]/.test(raw) || CODEY.test(raw)
      || (quoted && (/[(=+[{]$/.test(pre) || /[([][^)\]]*,$/.test(pre) || CODE_KEY.test(pre) || CODE_KEY_I.test(pre) || CODE_WORD.test(pre) || /^[+;)\]]/.test(post)));
    const page = /\.[a-z]{2,}$/i.test(host) && !code;
    const rest = (raw.slice(0, m.index) + ' ' + after).replace(/[:,;.!?()<>"'“”‘’«»`]/g, ' ').trim();
    if (page && rest.split(/\s+/).filter(Boolean).length <= 6) return { kind: 'url', url };
  }
  return null;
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
export function readingLabel({ total = 0, cache = 0, processed = 0, elapsedMs = 0 } = {}, head = 'Model soruyu okuyor…') {
  const all = Math.max(0, total - cache), done = Math.max(0, Math.min(all, processed - cache));
  if (!all) return head;
  const pct = Math.floor((done / all) * 100);
  let eta = '';
  if (done > 0 && done < all && elapsedMs >= 1500) {
    const left = Math.round((((all - done) / done) * elapsedMs) / 1000);
    if (left >= 2) eta = ` · yaklaşık ${left >= 90 ? Math.round(left / 60) + ' dk' : left + ' sn'} kaldı`;
  }
  return `${head} %${pct}${eta}`;
}

/** Yerel modelin son cevabındaki hız, sade bir cümleyle ("sohbet özeti" durumunda görünür; yavaşlık şikâyetinde ne olduğunu gösterir).
    promptN / promptMs: okunan sözcük parçası sayısı ve süresi; cacheN: önceki istekten hazır olan; outN / outMs: yazılan ve süresi. */
export function speedNote({ promptN = 0, promptMs = 0, cacheN = 0, outN = 0, outMs = 0 } = {}) {
  if (!(promptN > 0) && !(outN > 0)) return '';
  const sec = (ms) => { const s = ms / 1000; return (s >= 10 ? String(Math.round(s)) : s.toFixed(1).replace('.', ',')) + ' sn'; };
  const parts = [];
  if (promptN > 0) parts.push(`soruyu ${sec(promptMs)} okudu (${promptN} sözcük parçası)`);
  if (outN > 0) parts.push(`cevabı ${sec(outMs)} yazdı (${outN} sözcük parçası)`);
  return `Son cevapta model ${parts.join(', ')}.${cacheN > 0 ? ` ${cacheN} sözcük parçası önceki sorudan hazırdı, yeniden okunmadı.` : ''}`;
}
