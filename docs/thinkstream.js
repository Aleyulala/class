/* Akıl yürüten (düşünen) modeller ve takılan istekler için saf yardımcılar.
   - DeepSeek R1, Qwen3, QwQ, gpt-oss gibi modeller cevaptan önce düşünür.
     Düşünce ya ayrı alanda gelir (delta.reasoning_content / reasoning / thinking / reasoning_details)
     ya da metnin içinde <think>…</think> etiketleriyle. Kullanıcıya cevap gösterilir, düşünce gösterilmez;
     düşünürken "Düşünüyor… · N karakter" ilerlemesi görünür.
   - Model hiç cevap yazmazsa ya da hiç yanıt vermezse sahte "Tamam." yerine nedeni ve çözümü yazılır.
   Hepsi saf (DOM yok): Node testleri tests/thinkstream.test.mjs. */

const TAGS = ['think', 'thinking', 'reasoning'];
const OPEN_RX = /<(think|thinking|reasoning)>/i;
/** Ayrı alanda gelen düşünce parçası (OpenAI uyumlu delta / message). Yoksa ''. */
export function reasoningOf(x) {
  if (!x || typeof x !== 'object') return '';
  for (const k of ['reasoning_content', 'reasoning', 'thinking']) {
    const v = x[k];
    if (typeof v === 'string' && v) return v;
    if (v && typeof v === 'object' && typeof v.content === 'string' && v.content) return v.content;
  }
  if (Array.isArray(x.reasoning_details)) return x.reasoning_details.map((r) => (typeof r?.text === 'string' ? r.text : typeof r?.summary === 'string' ? r.summary : '')).join('');
  return '';
}

/* metnin sonu bir etiketin başlangıcı olabilir mi ("<", "<th", "</thi"…): o kısım sonraki parçayı bekler */
function partialAt(s, close) {
  const at = s.lastIndexOf('<');
  if (at < 0 || s.length - at > 14) return -1;
  const tail = s.slice(at).toLowerCase();
  const forms = close ? [`</${close}>`] : TAGS.flatMap((n) => [`<${n}>`, `</${n}>`]);
  return forms.some((f) => f.startsWith(tail) && f !== tail) ? at : -1;
}

/** Akış hâlinde gelen metinden <think>…</think> bölümlerini ayırır (etiket iki parçaya bölünse de).
    push(parça) → { text, think }; done() → kalan. */
export function thinkSplitter() {
  let inThink = '', hold = '', shown = false;
  const out = (o, kind, s) => {
    if (!s) return;
    if (kind === 'text') { if (!shown) { s = s.replace(/^\s+/, ''); if (!s) return; shown = true; } o.text += s; }
    else o.think += s;
  };
  const push = (chunk) => {
    let s = hold + String(chunk ?? ''); hold = '';
    const o = { text: '', think: '' };
    for (;;) {
      if (!inThink) {
        const m = OPEN_RX.exec(s);
        if (m) { out(o, 'text', s.slice(0, m.index)); s = s.slice(m.index + m[0].length); inThink = m[1].toLowerCase(); continue; }
        /* açılışı istemde kalan modeller (DeepSeek R1 damıtmaları, llama.cpp) yalnız kapanışı yazar: "…</think>" metinde kalır,
           alan taraf dropThinkHead ile önceki kısmı (düşünceyi) atar — etiket bütün gelsin diye parçası beklenir */
        const p = partialAt(s, '');
        if (p >= 0) { hold = s.slice(p); s = s.slice(0, p); }
        out(o, 'text', s);
        return o;
      }
      const close = `</${inThink}>`;
      const at = s.toLowerCase().indexOf(close);
      if (at >= 0) { out(o, 'think', s.slice(0, at)); s = s.slice(at + close.length); inThink = ''; continue; }
      const p = partialAt(s, inThink);
      if (p >= 0) { hold = s.slice(p); s = s.slice(0, p); }
      out(o, 'think', s);
      return o;
    }
  };
  const done = () => { const o = { text: '', think: '' }; const h = hold; hold = ''; out(o, inThink ? 'think' : 'text', h); return o; };
  return { push, done, thinking: () => !!inThink };
}

/** Bitmiş metinden düşünceyi atar: kapalı bloklar, kapanmamış blok (sınır dolunca) ve açılışı olmayan "…</think>". */
export function stripThink(text) {
  let s = String(text ?? '');
  s = s.replace(/<(think|thinking|reasoning)>[\s\S]*?<\/\1>/gi, '');
  const open = OPEN_RX.exec(s); if (open) s = s.slice(0, open.index);
  const stray = /<\/(think|thinking|reasoning)>/i.exec(s); if (stray) s = s.slice(stray.index + stray[0].length);
  return s.replace(/^\s+/, '');
}

const STRAY = /<\/(think|thinking|reasoning)>/i;
/** Akış sürerken: metinde açılışı olmayan kapanış etiketi varsa ondan öncesi düşüncedir → atılır. Yoksa metin aynen döner. */
export function dropThinkHead(text) {
  const s = String(text ?? '');
  return STRAY.test(s) ? stripThink(s) : s;
}

/** Bekleme sınırları (saniye): hint = "gecikiyor" notu, first = hiç yanıt yokken iptal, stall = yanıt başladıktan sonra sessizlik.
    Düşünce parçaları da "yanıt" sayılır. Tarayıcıdaki model (wllama) işlemciyle yavaş olabilir: sınırı uzun. */
export function idleLimits(kind, over) {
  const base = kind === 'openai' ? { hint: 20, first: 120, stall: 60 }
    : kind === 'server' ? { hint: 25, first: 180, stall: 120 }
    : kind === 'wllama' ? { hint: 25, first: 300, stall: 180 }
    : { hint: 20, first: 120, stall: 60 };
  return over && typeof over === 'object' ? { ...base, ...Object.fromEntries(Object.entries(over).filter(([, v]) => Number.isFinite(v) && v > 0)) } : base;
}
/** Şu an ne durumdayız: 'ok' | 'hint' | 'timeout'. idle: son yanıttan beri saniye, got: herhangi bir şey geldi mi. */
export function idleState({ idle, got, limits }) {
  if (idle >= (got ? limits.stall : limits.first)) return 'timeout';
  if (!got && idle >= limits.hint) return 'hint';
  return 'ok';
}

const fmtK = (n) => (n >= 1000 ? `${(n / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} bin` : String(n));
/** Canlı mesajdaki ilerleme yazısı */
export function thinkLabel({ chars = 0, secs = 0 } = {}) {
  const t = secs > 0 ? ` · ${secs} sn` : '';
  return chars > 0 ? `Düşünüyor… model akıl yürütüyor (${fmtK(chars)} karakter)${t}` : `Düşünüyor…${t}`;
}
/* Öğütler yalnız gerçekten işe yarayan adımları söyler. "Sohbeti sıkıştır" burada önerilmez: modele her istekte zaten yalnız son birkaç
   mesaj gider; sıkıştırma isteği kısaltmaz (üstüne özeti ekler) ve yerel modelde kendisi de uzun sürer. */
const KIND_TIP = {
  openai: 'Sunucu meşgul olabilir ya da bağlantı kopmuş olabilir. Yeniden gönder; sürerse sunucu programını yeniden başlat ya da daha küçük bir model seç (“model seç” yaz).',
  server: 'Class sunucusundaki model hâlâ yükleniyor ya da takılmış olabilir. Sunucu penceresine bak; gerekirse sunucuyu yeniden başlat.',
  wllama: 'Tarayıcıdaki model bu cihazda çok yavaş çalışıyor olabilir. Daha kısa bir soru dene; soru kaynaklarla ilgili değilse Kaynaklar’da “Tümünü seç” işaretini kaldır. Sürerse “model seç” yaz: daha küçük bir model ya da bilgisayarındaki Ollama / LM Studio daha hızlı olabilir.',
};
/** Zaman aşımı açıklaması (markdown). got: önceden bir şey gelmiş miydi. */
export function timeoutText({ kind, secs, got, thinkChars = 0 }) {
  const tip = KIND_TIP[kind] || KIND_TIP.openai;
  if (got && thinkChars > 0) return `**Model ${secs} saniyedir yeni bir şey göndermedi; istek durduruldu.** Düşünmeye başlamıştı (${fmtK(thinkChars)} karakter) ama cevaba geçmedi.\n\n${tip}`;
  if (got) return `**Yanıt yarıda kesildi:** model ${secs} saniyedir yeni bir şey göndermedi, istek durduruldu.\n\n${tip}`;
  return `**Model ${secs} saniyedir hiç yanıt vermedi; istek durduruldu.**\n\n${tip}`;
}
/** Model cevap metni yazmadan bittiğinde dürüst açıklama (markdown). Sahte "Tamam." yok. */
export function emptyAnswerText({ thinkChars = 0, finish = '', maxTokens = 0 } = {}) {
  const f = String(finish || '').toLowerCase();
  const raise = maxTokens >= 8192 ? 'Soruyu daha küçük parçalara böl' : `“cevap uzunluğu ${Math.min(8192, Math.max(2000, (maxTokens || 0) * 2))}” yaz (Ayarlar → Sohbet → En uzun cevap)`; /* ayarın üst sınırı 8192 */
  if (thinkChars > 0 && (f === 'length' || f === 'max_tokens')) return `**Model cevap yazmaya başlamadan sınırına ulaştı.** Bu model önce düşünüyor; izin verilen${maxTokens ? ` ${maxTokens}` : ''} token’ın hepsi düşünmeye (${fmtK(thinkChars)} karakter) gitti, cevaba sıra gelmedi.\n\nNe yapabilirsin:\n- ${raise} ve yeniden gönder,\n- ya da düşünmeyen, daha hızlı bir model seç (“model seç” yaz).`;
  if (thinkChars > 0) return `**Model düşündü (${fmtK(thinkChars)} karakter) ama cevap yazmadı.** Soruyu yeniden gönder; sürerse başka bir model seç (“model seç” yaz).`;
  if (f === 'length' || f === 'max_tokens') return `**Cevap sınırı doldu ama metin gelmedi.** ${raise} ve yeniden gönder.`;
  if (f === 'content_filter' || f === 'safety') return '**Sunucu cevabı içerik süzgecine takıldığı için göndermedi.** Soruyu farklı yaz ya da başka bir model seç (“model seç” yaz).';
  return '**Model boş cevap döndürdü.** Soruyu yeniden göndermeyi ya da başka bir model seçmeyi dene (“model seç” yaz).';
}
/** "Gecikiyor" notu (henüz hiçbir şey gelmediyse, hint saniyesinde) */
export function hintText(kind) {
  return kind === 'openai'
    ? 'Sunucudan henüz yanıt gelmedi; modeli yüklüyor olabilir. Biraz daha bekleyebilir ya da **Durdur**’a basıp daha küçük bir model seçebilirsin.'
    : kind === 'wllama'
      ? 'İlk sözcük gecikiyor: model önce soruyu, son mesajları ve kaynak parçalarını okur; işlemciyle çalışırken bu yavaş olabilir. Bekleyebilir ya da **Durdur** ile iptal edebilirsin. Soru kaynaklarla ilgili değilse Kaynaklar’da “Tümünü seç” işaretini kaldırmak okunacak yazıyı azaltır.'
      : 'İlk sözcük gecikiyor. Model hâlâ yükleniyor ya da işlemciyle çalışıyor olabilir; **Durdur** ile iptal edip daha küçük bir model deneyebilirsin.';
}
