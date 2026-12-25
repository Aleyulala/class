/* Web araştırması: sorudan arama sözcükleri, sunucusuz arama (Vikipedi, CORS açık), kaynaklı cevap (saf; Node'da sınanır: tests/webanswer.test.mjs).
   Eski akış bir .md özet dosyası gönderiyordu; model yokken de parçalardan cümle seçip tekrar eden sözcüklerle dolu bir metin çıkıyordu.
   Yeni akış: sohbette doğrudan cevap + numaralı kaynak kartları.
   - Model varsa: soruyu yalnız kaynaklara dayanarak cevaplar, her bilginin sonunda [n]; "şunları yapabilirsiniz" türü genel öğüt yazmaz.
   - Model yoksa: bunu açıkça söyler ve her kaynağın ilk cümlelerini (tekrarsız) gösterir; uydurma özet yazmaz. */

/* "X hakkında kaynak bul", "bana X ile ilgili kaynaklar getirir misin", "kaynak bul: X" gibi istek kalıpları. Bunlar aramaya
   karışınca ("fotosentez hakkında kaynak") Vikipedi "kaynak" sözcüğü geçen alakasız maddeler döndürüyordu. */
const SRC_W = '(?:birkaç\\s+|biraz\\s+|yeni\\s+|güvenilir\\s+|iyi\\s+)?(?:web\\s+)?(?:kaynak|kaynaklar|kaynakları|kaynaklari|kaynağı|kaynagi|makale|makaleler|makaleleri|sayfa|sayfalar|sayfaları)';
const SRC_V = '(?:bul|ara|getir|ekle|öner|oner|keşfet|kesfet|göster|listele)[a-zçğıöşü]*(?:\\s+m[ıiuü]s[ıiuü]n[a-zçğıöşü]*)?';
const ABOUT = '(?:\\s+(?:hakkında|hakkinda|ile\\s+ilgili|için|icin|konusunda|konulu|üzerine|uzerine)|[’\']?y?l[ae]\\s+ilgili)';
export const ABOUT_RX = new RegExp(`${ABOUT}\\s+(?:bana\\s+)?${SRC_W}(?:\\s*${SRC_V})?\\s*[.!?]*$`, 'i');
export const ASK_RX = new RegExp(`(?:^|\\s+)(?:bana\\s+)?${SRC_W}\\s*${SRC_V}\\s*[.!?]*$`, 'i');
const LEAD_RX = new RegExp(`^(?:bana\\s+)?${SRC_W}\\s+(?:bul|ara|getir|öner|göster)(?:\\s*[:,-])?\\s+(?=\\S)`, 'i');
const DEICTIC = /^(?:(?:bu|şu|o)(?:\s+(?:konu|konuyla|konuya|konuda|konunun|konular|başlık|mesaj|cevap|soru))?|bununla|buna|bunun|bunlarla|onunla|ona)$/i;

/** Yalnız konu: istek ve rica sözcükleri atılır; geriye konu kalmazsa ya da "bu konu" gibi bir işaretse '' */
export function topicOf(text) {
  let q = String(text || '').replace(/\s+/g, ' ').trim();
  q = q.replace(/^(?:lütfen\s+)?(?:bana\s+)?/i, '').replace(/[,\s]+(?:bana|lütfen|acaba)\s*([.!?]*)$/i, '$1');
  q = q.replace(/^(?:web(?:'?de|’?de|de)?|internet(?:te|ten)?|google(?:'?da|’?da|da)?|bing(?:'?de|de)?|çevrimiçi|online)\s+/i, '');
  q = q.replace(LEAD_RX, '').replace(ABOUT_RX, '').replace(ASK_RX, '');
  q = q.replace(/\s+(?:hakkında|ile\s+ilgili|konusunda)?\s*(?:web(?:'?de|de)?\s+)?(?:bir\s+)?(?:ara|araştır|araştırma\s+yap|arat|bul|bak)(?:[ıi]?r\s*m[ıi]s[ıi]n(?:[ıi]z)?|ar\s*m[ıi]s[ıi]n|sana|[ıi]n)?\s*[.!?]*$/i, '');
  q = q.replace(/^(?:ara|araştır|arat)\s*[:,-]?\s*/i, '');
  q = q.replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();
  return DEICTIC.test(q) ? '' : q;
}
/** "webde yapay zeka nedir ara", "internette X araştır", "X hakkında kaynak bul" → arama sözcükleri */
export function searchTerms(text) {
  return topicOf(text) || String(text || '').trim();
}

/* ---------- konuya göre süzme ---------- */
/** Türkçe küçük harf + şapka/çengel/nokta atılır: "Değişikliği" → "degisikligi", "zekâ" → "zeka" */
export const fold = (s) => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
const STOP = new Set(('hakkinda ilgili icin ile ve veya ya da de ki bir bu su o ne nedir nelerdir nasil neden niye hangi kim kac gibi olan olarak uzerine konusunda '
  + 'en cok daha az mi mu bana lutfen kaynak kaynaklar kaynaklari makale makaleler bilgi sayfa bul ara getir oner '
  + 'the of and or in on for to a an is are what how why who about with').split(' '));
const SUFFIX = ['lerinin', 'larinin', 'lerini', 'larini', 'lerine', 'larina', 'lerin', 'larin', 'leri', 'lari', 'ler', 'lar', 'nin', 'nun', 'den', 'dan', 'ten', 'tan', 'si', 'su', 'yi', 'yu', 'ni', 'nu', 'in', 'un', 'de', 'da', 'te', 'ta', 'e', 'a', 'i', 'u'];
/** Konunun arama anahtarları: dolgu sözcükleri atılır, ekler kırpılır (delikler → deli, etiği → eti), sondan bir harf payı bırakılır */
export function topicKeys(query) {
  const out = [];
  for (const w of fold(query).split(/[^\p{L}\p{N}]+/u)) {
    if (!w || STOP.has(w) || (w.length < 3 && !/\d/.test(w))) continue;
    let stem = w;
    const suf = SUFFIX.find((s) => w.endsWith(s) && w.length - s.length >= 4);
    if (suf) { stem = w.slice(0, -suf.length); if (/^[aeiu]/.test(suf) && /[gbcd]$/.test(stem)) stem = stem.slice(0, -1); } /* yumuşama: etiği → etik */
    const key = stem.length >= 5 ? stem.slice(0, -1) : stem;
    if (!out.includes(key)) out.push(key);
  }
  return out;
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Konuyla ilgili sonuçlar: konu sözcüklerinin yeterincesi başlık + özet + içerikte geçmeli (1–2 sözcükte hepsi, fazlasında %60);
 *  başlıkta geçenler öne alınır, eşitlikte arama sırası korunur. Konu sözcüğü çıkarılamazsa liste olduğu gibi döner. */
export function relevantRows(rows, query) {
  const list = Array.isArray(rows) ? rows : [];
  const keys = topicKeys(topicOf(query) || query); if (!keys.length) return list.slice();
  const need = keys.length <= 2 ? keys.length : Math.ceil(keys.length * 0.6);
  const rx = keys.map((k) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${esc(k)}`, 'u'));
  const whole = fold(topicOf(query) || query).replace(/\s+/g, ' ').trim();
  return list.map((r, i) => {
    const t = fold(r?.title), body = `${t} ${fold(r?.snippet)} ${fold(r?.content)}`;
    const inT = rx.filter((x) => x.test(t)).length, inB = rx.filter((x) => x.test(body)).length;
    return { r, i, ok: inB >= need, score: inT * 3 + inB + (t === whole ? 5 : 0) };
  }).filter((x) => x.ok).sort((a, b) => b.score - a.score || a.i - b.i).map((x) => x.r);
}

const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

/** Vikipedi araması (MediaWiki API, origin=* ile tarayıcıdan doğrudan; anahtar gerekmez). */
export async function wikiSearch(query, { fetch: f = globalThis.fetch, lang = 'tr', limit = 5, signal } = {}) {
  const base = `https://${lang}.wikipedia.org/w/api.php`;
  const p = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: query, gsrlimit: String(limit), prop: 'extracts|info', exintro: '1', explaintext: '1', exlimit: String(limit), inprop: 'url', redirects: '1' });
  const r = await f(`${base}?${p}`, { signal });
  if (!r.ok) throw new Error(`Vikipedi araması başarısız (HTTP ${r.status}).`);
  const j = await r.json();
  const pages = Object.values(j?.query?.pages || {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  return pages.map((pg) => ({ title: pg.title, url: pg.fullurl || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(String(pg.title).replace(/ /g, '_'))}`, snippet: strip(pg.extract).slice(0, 240), content: strip(pg.extract).slice(0, 6000), via: `Vikipedi (${lang})` }))
    .filter((x) => x.content.length > 40);
}

/** Türkçe Vikipedi azsa İngilizceyle tamamlar. İstek sözcükleri atılır; konuyla ilgisiz sonuç (her iki dilde) listeye girmez. */
export async function browserSearch(query, opts = {}) {
  const q = searchTerms(query); let rows = [];
  try { rows = relevantRows(await wikiSearch(q, { ...opts, lang: 'tr', limit: 8 }), q); } catch (e) { if (opts.signal?.aborted) throw e; }
  if (rows.length < 3) { try { rows = rows.concat(relevantRows(await wikiSearch(q, { ...opts, lang: 'en', limit: 5 }), q)); } catch (e) { if (opts.signal?.aborted) throw e; if (!rows.length) throw e; } }
  return rows.slice(0, 6);
}

/* ---------- metin temizliği ---------- */
const words = (s) => String(s || '').toLocaleLowerCase('tr').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2);
/** Aynı ya da çok benzer cümleleri atar (sözcük kümesi örtüşmesi ≥ %60). */
export function dedupeSentences(list) {
  const out = [], sets = [];
  for (const s of list) {
    const w = new Set(words(s)); if (!w.size) continue;
    const dup = sets.some((o) => { let n = 0; for (const x of w) if (o.has(x)) n++; return n / Math.min(w.size, o.size) >= 0.6; });
    if (!dup) { out.push(s); sets.push(w); }
  }
  return out;
}
/** "çok çok çok" → "çok"; art arda yinelenen 2-4 sözcüklük öbekler ve satırlar tekilleşir. */
export function collapseRepeats(text) {
  let t = String(text || '');
  for (let n = 4; n >= 1; n--) {
    const rx = new RegExp(`((?:[\\p{L}\\p{N}'’-]+[\\s,;]+){${n - 1}}[\\p{L}\\p{N}'’-]+)(?:[\\s,;]+\\1(?![\\p{L}\\p{N}])){1,}`, 'giu');
    t = t.replace(rx, '$1');
  }
  const seen = new Set();
  return t.split('\n').filter((l) => { const k = l.trim().toLocaleLowerCase('tr'); if (!k || k.length < 12) return true; if (seen.has(k)) return false; seen.add(k); return true; }).join('\n');
}
const sentencesOf = (t) => String(t || '').split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter((s) => s.length > 20);

/** Model mesajları: yalnız kaynaklara dayalı, numaralı atıflı, genel öğütsüz cevap. */
export function answerMessages(question, sources) {
  const body = sources.map((s, i) => `[${i + 1}] ${s.title} (${s.url})\n${String(s.content || s.snippet || '').slice(0, 2400)}`).join('\n\n');
  return [
    { role: 'system', content: 'Sen bir araştırma yardımcısısın. Soruyu YALNIZ verilen kaynaklara dayanarak Türkçe cevapla. Her bilginin sonuna kaynağının numarasını [1] biçiminde koy. Kaynakları sırayla tekrar etme, birleştirip doğrudan cevap ver. "Şunları yapabilirsiniz", "daha fazla bilgi için" gibi genel öğütler ve kapanış cümleleri yazma. Kaynaklarda cevap yoksa "Bulunan kaynaklarda bunun cevabı yok." de. En fazla 180 kelime.' },
    { role: 'user', content: `Soru: ${question}\n\nKaynaklar:\n${body}` },
  ];
}
const FLUFF = /^(?:[-*•]\s*)?(?:(?:bu\s+konuda\s+)?(?:şunları|aşağıdakileri)\s+yapabilirsiniz|daha\s+fazla\s+bilgi\s+(?:için|almak)|umarım\s+(?:bu|yardımcı)|başka\s+(?:bir\s+)?sorunuz|herhangi\s+bir\s+sorunuz|yardımcı\s+olabileceğim\s+başka)/i;
/** Model çıktısını temizler: kaynak dışı numaraları, genel öğüt satırlarını ve tekrarları atar. */
export function cleanAnswer(text, nSources) {
  let t = collapseRepeats(String(text || '').trim());
  t = t.replace(/\[(\d+)\]/g, (m, d) => (Number(d) >= 1 && Number(d) <= nSources ? m : ''));
  t = t.split('\n').filter((l) => !FLUFF.test(l.trim())).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return t;
}
/** Model yokken: uydurmadan, her kaynağın ilk (tekrarsız) cümleleri. */
export function sourceDigest(question, sources) {
  if (!sources.length) return `“${question}” için kaynak bulunamadı. Başka sözcüklerle dene ya da Class sunucusuyla tüm web’de ara.`;
  const used = [];
  const parts = sources.slice(0, 5).map((s, i) => {
    const fresh = dedupeSentences([...used, ...sentencesOf(s.content || s.snippet)]).slice(used.length, used.length + 2);
    used.push(...fresh);
    return `**[${i + 1}] ${s.title}** — ${collapseRepeats(fresh.join(' ')) || String(s.snippet || '').slice(0, 200)}`;
  });
  return `Bağlı bir model olmadığı için kaynakları birleştiren bir cevap yazılmadı; bulunan kaynakların ilk cümleleri:\n\n${parts.join('\n\n')}`;
}
