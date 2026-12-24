// Yapılandırılmış Stüdyo çıktıları: şema, istem, doğrulama ve demo üreticileri.
// Model JSON döndürür (wllama json_schema ile biçime zorlanır); burada temizlenip sınırlanır.

const S = (o) => o;
export const TYPES = {
  podcast: { label: 'Sesli özet', sub: 'İki sesli sohbet', emoji: '🎧', max: 1100,
    prompt: 'Kaynaklara dayanarak iki kişinin (Ayşe ve Can) sohbet ettiği kısa bir podcast metni yaz. Samimi ama bilgili olsun, 12 ile 20 arası söz sırası, her söz en fazla 3 cümle. Yalnızca kaynaklardaki bilgileri kullan.',
    schema: S({ type: 'object', properties: { title: { type: 'string' }, turns: { type: 'array', items: { type: 'object', properties: { speaker: { type: 'string', enum: ['Ayşe', 'Can'] }, text: { type: 'string' } }, required: ['speaker', 'text'] } } }, required: ['title', 'turns'] }) },
  map: { label: 'Zihin haritası', sub: 'Görsel ana hat', emoji: '🧠', max: 900,
    prompt: 'Kaynakların zihin haritasını çıkar: ana konu başlığı, 4 ile 6 dal; her dalda 2 ile 4 kısa alt madde (en fazla 8 kelime).',
    schema: S({ type: 'object', properties: { title: { type: 'string' }, branches: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, children: { type: 'array', items: { type: 'string' } } }, required: ['title', 'children'] } } }, required: ['title', 'branches'] }) },
  infographic: { label: 'Görsel özet', sub: 'İndirilebilir bilgi kartı', emoji: '🖼️', max: 900,
    prompt: 'Kaynaklar için tek sayfalık bir bilgi grafiği (infografik) içeriği hazırla: kısa başlık, tek cümlelik alt başlık, 4 ile 6 ana nokta (her birinde uygun bir emoji, en fazla 4 kelimelik başlık ve en fazla 20 kelimelik açıklama) ve tek cümlelik çıkarım.',
    schema: S({ type: 'object', properties: { title: { type: 'string' }, subtitle: { type: 'string' }, points: { type: 'array', items: { type: 'object', properties: { emoji: { type: 'string' }, title: { type: 'string' }, text: { type: 'string' } }, required: ['emoji', 'title', 'text'] } }, takeaway: { type: 'string' } }, required: ['title', 'points'] }) },
  cards: { label: 'Bilgi kartları', sub: 'Çevir ve tekrar et', emoji: '🗂️', max: 1000,
    prompt: 'Kaynaklardan 10 adet bilgi kartı (flashcard) üret. Ön yüz kısa bir soru ya da kavram, arka yüz kısa ve doğru cevap (en fazla 2 cümle) olsun.',
    schema: S({ type: 'object', properties: { title: { type: 'string' }, cards: { type: 'array', items: { type: 'object', properties: { front: { type: 'string' }, back: { type: 'string' } }, required: ['front', 'back'] } } }, required: ['title', 'cards'] }) },
  quiz: { label: 'Quiz', sub: 'Puanlı, çoktan seçmeli', emoji: '✅', max: 1100,
    prompt: 'Kaynaklara dayanan 6 çoktan seçmeli soru hazırla. Her soruda tam 4 şık, doğru şıkkın sıra numarası (0-3) ve tek cümlelik açıklama olsun.',
    schema: S({ type: 'object', properties: { title: { type: 'string' }, questions: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, options: { type: 'array', items: { type: 'string' } }, answer: { type: 'integer' }, explanation: { type: 'string' } }, required: ['q', 'options', 'answer'] } } }, required: ['title', 'questions'] }) },
};

/* sonda yarım kalan emoji (tek başına ilk yarısı) atılır */
const str = (v, n = 300) => (typeof v === 'string' ? v : v == null ? '' : String(v)).replace(/\s+/g, ' ').trim().slice(0, n).replace(/[\uD800-\uDBFF]$/, '');
const arr = (v) => (Array.isArray(v) ? v.filter((x) => x != null) : []);
/** İlk simge, bütün parçalarıyla (aile, bayrak, tuş emojileri birkaç karakterdir). Harf ya da noktalama emoji sayılmaz. */
const glyph = (v) => {
  const s = str(v, 60); let g = [...s][0] || '';
  try { g = new Intl.Segmenter('tr', { granularity: 'grapheme' }).segment(s)[Symbol.iterator]().next().value?.segment || ''; } catch { /* eski tarayıcı: ilk karakter */ }
  return /^[\p{L}\p{N}\p{P}]*$/u.test(g) ? '•' : g;
};

/** Her türün asıl listesi ve yarıda kesilen cevabı yeterli saymak için gereken en az öğe */
const LIST = { podcast: ['turns', 6], map: ['branches', 3], infographic: ['points', 3], cards: ['cards', 5], quiz: ['questions', 3] };
export const enough = (type, d) => normalize(type, d)[LIST[type][0]].length >= LIST[type][1];

const load = (t) => { try { return JSON.parse(t); } catch { try { return JSON.parse(t.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1')); } catch { return undefined; } } };
/** i'deki ayracın kapandığı yer (yazıların içindeki ayraçlar sayılmaz); metin önce biterse -1 */
const endOf = (t, i) => {
  for (let k = i, d = 0, q = false; k < t.length; k++) {
    const c = t[k];
    if (q) { if (c === '\\') k++; else if (c === '"') q = false; }
    else if (c === '"') q = true;
    else if (c === '{' || c === '[') d++;
    else if ((c === '}' || c === ']') && --d === 0) return k + 1;
  }
  return -1;
};
const find = (v, ok, d = 0) => { if (ok(v)) return v; if (v && typeof v === 'object' && !Array.isArray(v) && d < 3) for (const x of Object.values(v)) { const r = find(x, ok, d + 1); if (r) return r; } return null; };
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** Listenin yalnız TAMAMLANAN öğeleri tek tek okunur: yarım kalan ya da bozuk olan atılır, öbürleri kullanılır (şıkları kesilmiş soru alınmaz) */
function rescue(t, start, key) {
  const m = t.match(start); if (!m) return null; const list = [], from = m.index + m[0].length;
  for (let k = from; k < t.length && t[k] !== ']'; ) { if (t[k] !== '{') { k++; continue; } const e = endOf(t, k); if (e < 0) break; const v = load(t.slice(k, e)); if (v) list.push(v); k = e; }
  const title = t.slice(0, from).match(/"title"\s*:\s*("(?:[^"\\]|\\.)*")/);
  return list.length ? { title: title ? load(title[1]) : '', [key]: list } : null;
}
/** Model çıktısını okur: kod çiti, öncesi / sonrası düz yazı, sarılmış ({"quiz":{…}}) ya da yalın ([…]) liste ve yarıda kesilmiş cevap olabilir.
    Dönen nesne normalize'dan geçer; kullanılabilir bir şey yoksa sade bir hata fırlatır. */
export function parseJson(text, type) {
  const t = String(text || '').replace(/```(?:json)?/gi, '').trim(), key = LIST[type][0], tops = [];
  for (let i = t.search(/[{[]/), e; i >= 0 && tops.length < 80 && (e = endOf(t, i)) > 0; ) { const v = load(t.slice(i, e)); if (v) tops.push(v); const n = t.slice(e).search(/[{[]/); i = n < 0 ? -1 : e + n; }
  const named = (v) => { const x = find(v, (y) => Array.isArray(y?.[key])); return x && { ...x, title: x.title || v.title }; };
  const other = (v) => { const x = find(v, (y) => Array.isArray(y) && y.some(isObj)); return x && { ...(isObj(v) ? v : {}), [key]: x }; };
  let why = new Error('Model istenen biçimde cevap vermedi');
  for (const d of [...tops.map(named), rescue(t, new RegExp(`"${key}"\\s*:\\s*\\[`), key), ...tops.map(other), rescue(t, /\[\s*(?=\{)/, key), { [key]: tops.filter(isObj) }]) {
    if (!d?.[key].length) continue;
    try { normalize(type, d); return d; } catch (e) { why = e; }
  }
  throw why;
}

/** Doğru şıkkın sırası. Şema 0-3 ister; küçük modeller şıkkın kendisini ("Mitokondri"), harfini ("B", "B)") ya da 1'den sayılmış sırasını yazabiliyor.
    → { i, num }: num, 1'den sayılmış olabilecek yalın sayı demektir; anlaşılamazsa i = -1. */
export function answerIndex(raw, options) {
  if (Number.isInteger(raw)) return { i: raw, num: true };
  const key = (v) => str(v, 200).toLocaleLowerCase('tr').replace(/^\(?([a-d]|[1-4])[).:]\s+/, '').replace(/[.\s]+$/, '');
  const s = str(raw, 200); if (!s) return { i: -1 };
  const same = options.findIndex((o) => o.toLocaleLowerCase('tr') === s.toLocaleLowerCase('tr')); if (same >= 0) return { i: same };
  const hit = options.map(key).reduce((a, o, k) => (o === key(s) ? [...a, k] : a), []); if (hit.length === 1) return { i: hit[0] };
  if (/^\d+$/.test(s)) return { i: Number(s), num: true };
  const L = s.match(/^\(?([A-Da-d])(?=$|[).:\s-])/); return { i: L ? L[1].toUpperCase().charCodeAt(0) - 65 : -1 };
}

export function normalize(type, d) {
  const title = str(d.title, 90) || TYPES[type].label;
  if (type === 'podcast') {
    const turns = arr(d.turns).map((t) => ({ speaker: /can/i.test(str(t.speaker, 20)) ? 'Can' : 'Ayşe', text: str(t.text, 420) })).filter((t) => t.text).slice(0, 26);
    if (turns.length < 2) throw new Error('Sohbet metni çok kısa');
    return { title, turns };
  }
  if (type === 'map') {
    const branches = arr(d.branches).map((b) => ({ title: str(b.title, 50), children: arr(b.children).map((c) => str(c, 60)).filter(Boolean).slice(0, 5) })).filter((b) => b.title).slice(0, 7);
    if (branches.length < 2) throw new Error('Harita için yeterli dal yok');
    return { title, branches };
  }
  if (type === 'infographic') {
    const points = arr(d.points).map((p) => ({ emoji: glyph(p.emoji), title: str(p.title, 40), text: str(p.text, 160) })).filter((p) => p.title || p.text).slice(0, 6);
    if (points.length < 2) throw new Error('Görsel için yeterli nokta yok');
    return { title, subtitle: str(d.subtitle, 140), points, takeaway: str(d.takeaway, 200) };
  }
  if (type === 'cards') {
    const cards = arr(d.cards).map((c) => ({ front: str(c.front, 200), back: str(c.back, 360) })).filter((c) => c.front && c.back).slice(0, 16);
    if (cards.length < 2) throw new Error('Yeterli kart üretilemedi');
    return { title, cards };
  }
  const rows = arr(d.questions).map((q) => {
    const options = arr(q.options).map((o) => str(o, 160)).filter(Boolean).slice(0, 4);
    return { q: str(q.q, 260), options, raw: answerIndex(q.answer, options), explanation: str(q.explanation, 260) };
  }).filter((q) => q.q && q.options.length >= 2);
  /* sayılar 1'den başlıyorsa (hiç 0 yok ve biri şık sayısına eşit) hepsi bir eksiltilir */
  const nums = rows.filter((q) => q.raw.num).map((q) => [q.raw.i, q.options.length]), one = nums.length && nums.every(([i]) => i !== 0) && nums.some(([i, n]) => i === n);
  const questions = rows.map(({ raw, ...q }) => ({ ...q, answer: raw.num && one ? raw.i - 1 : raw.i })).filter((q) => q.answer >= 0 && q.answer < q.options.length) /* cevabı anlaşılamayan soru atılır: A doğru sayılmaz */
    .map((q) => ({ q: q.q, options: q.options, answer: q.answer, explanation: q.explanation })).slice(0, 10);
  if (questions.length < 1) throw new Error('Yeterli soru üretilemedi');
  return { title, questions };
}

/** Çıktının düz yazısı: kopya, not, sohbet dosyası ve modele giden geçmiş bunu okur (sohbette kart çizilir, bu yazı ekranda görünmez).
    Quizde sorular ve cevaplar önce, açıklamalar sonda: geçmişte mesajın başı kalır, son sorunun cevabı kesilmesin. */
export function outline(type, d) {
  const L = arr(d?.[LIST[type]?.[0]]).filter(isObj); if (!L.length) return '';
  if (type === 'podcast') return L.map((t) => `${t.speaker}: ${t.text}`).join('\n');
  if (type === 'map') return L.map((b) => [b.title, ...arr(b.children).map((c) => `- ${c}`)].join('\n')).join('\n\n');
  if (type === 'infographic') return [d.subtitle, ...L.map((p) => `${p.emoji || '•'} ${[p.title, p.text].filter(Boolean).join(': ')}`), d.takeaway ? `Çıkarım: ${d.takeaway}` : ''].filter(Boolean).join('\n');
  if (type === 'cards') return L.map((c, i) => `Kart ${i + 1}: ${c.front}\n${c.back}`).join('\n\n');
  const opt = (q, k) => (arr(q.options)[k] == null ? '' : `${'ABCD'[k] || k + 1}) ${q.options[k]}`), ex = L.map((q, i) => (q.explanation ? `${i + 1}. soru: ${q.explanation}` : '')).filter(Boolean);
  return [...L.map((q, i) => `Soru ${i + 1}: ${q.q}\n${arr(q.options).map((_, k) => opt(q, k)).join(' · ')}\nDoğru cevap: ${opt(q, q.answer)}`), ex.length ? `Açıklamalar\n${ex.join('\n')}` : ''].filter(Boolean).join('\n\n');
}

/* ---- Demo kipi: model olmadan, kaynak metinlerinden örnek çıktı ---- */
function sentences(sources) {
  const out = [];
  sources.forEach((s) => s.text.replace(/\s+/g, ' ').split(/(?<=[.!?…])\s+/).forEach((x) => { x = x.trim(); if (x.length > 25 && x.length < 260) out.push({ t: x, src: s.title }); }));
  return out.slice(0, 40);
}
export function demo(type, sources) {
  const ss = sentences(sources); const names = sources.map((s) => s.title);
  const title = names[0] ? names[0].replace(/\.\w+$/, '') : 'Örnek';
  const pad = ss.length ? ss : [{ t: 'Kaynaklarda okunabilir cümle bulunamadı.', src: title }];
  const emojis = ['📌', '🔎', '💡', '📊', '🧩', '🎯'];
  if (type === 'podcast') return { title, turns: pad.slice(0, 10).map((s, i) => ({ speaker: i % 2 ? 'Can' : 'Ayşe', text: i === 0 ? `Bugün ${title} üzerine konuşuyoruz. ${s.t}` : s.t })) };
  if (type === 'map') return { title, branches: pad.slice(0, 5).map((s, i) => ({ title: s.src.replace(/\.\w+$/, '').slice(0, 30) + ` ${i + 1}`, children: [s.t.slice(0, 50), (pad[i + 1] || s).t.slice(0, 50)] })) };
  if (type === 'infographic') return { title, subtitle: 'Demo kipi örnek görseli', points: pad.slice(0, 5).map((s, i) => ({ emoji: emojis[i % 6], title: `Nokta ${i + 1}`, text: s.t.slice(0, 120) })), takeaway: pad[0].t.slice(0, 140) };
  if (type === 'cards') return { title, cards: pad.slice(0, 8).map((s, i) => ({ front: `Kart ${i + 1}: ${s.t.split(/[,;:]/)[0].slice(0, 60)} …`, back: s.t })) };
  return { title, questions: pad.slice(0, 5).map((s, i) => { const opts = [s.t.slice(0, 70), (pad[(i + 1) % pad.length].t).slice(0, 70), 'Hiçbiri', 'Hepsi']; return { q: `Kaynağa göre hangisi doğrudur? (${i + 1})`, options: opts, answer: 0, explanation: `Kaynak: ${s.src}` }; }) };
}
