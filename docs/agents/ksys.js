/* Bilgi sistemi: defterdeki kaynakları dolgusuz, 4 bölümlü ve kaynak atıflı bir yapıya dönüştürür
   (yönetici sentezi · uygulanabilir mimari · çelişkiler ve boşluklar · hemen uygulanacak çıktı).
   Saf parçalar (DOM'suz; Node'da sınanır: tests/ksys.test.mjs): istem, hedef ayıklama, yapıştırılan istemi tanıma
   ve modelin çıktısını denetleme. Denetim uydurma atıfları ("[7]" ama 3 kaynak var) ve kaynağa bağlanmamış bölümleri
   açıkça işaretler; Class bu bölümleri "doğrulanmamış" diye bildirir. */

export const KSYS_SECTIONS = ['Yönetici sentezi', 'Uygulanabilir mimari', 'Çelişkiler ve boşluklar', 'Hemen uygulanacak çıktı'];

/* başlık tanıma (küçük harfe çevrilmiş satırda) */
const KEYS = [/yönetici\s+sentez/, /(?:uygulanabilir\s+)?mimari/, /çelişki/, /hemen\s+uygulan|uygulanacak\s+çıktı/];
const lowerTr = (s) => String(s || '').toLocaleLowerCase('tr-TR');

/* uzun istem yapıştırıldı mı: en az iki bölüm adı (İngilizce ya da Türkçe) geçmeli */
const MARKERS = [
  /executive\s+synthesis|yönetici\s+sentez/i,
  /actionable\s+architecture|uygulanabilir\s+mimari/i,
  /contradictions?\s*(?:&|and)\s*gaps|çelişki(?:ler)?\s+ve\s+boşluk/i,
  /high[-\s]leverage\s+output|hemen\s+uygulanacak\s+çıktı/i,
  /structured\s+knowledge\s+system|yapılandırılmış\s+bilgi\s+sistem/i,
];
export function ksysPasted(t) {
  const s = String(t || '');
  return MARKERS.filter((rx) => rx.test(s)).length >= 2;
}

const clip = (x, n = 80) => (x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x);
const tidy = (x) => String(x || '').replace(/\s+/g, ' ').replace(/\s+için$/i, '').replace(/^["“'‘\s]+|["”'’.!?\s]+$/g, '').trim();
/** Hedef kullanım / platform: "Google TV için bilgi sistemi çıkar", "bilgi sistemi çıkar: X", "(X için)",
 *  yapıştırılan İngilizce istemde "workflow for X". Köşeli parantezli yer tutucu ("[TARGET_USE_CASE …]") hedef sayılmaz. */
export function ksysTarget(t) {
  const s = String(t || '');
  const en = s.match(/workflow\s+for\s+([^\n]+?)(?:\.\s|\.$|\n|$)/i);
  if (en) { const x = en[1].trim(); return /^\[|TARGET_USE_CASE/i.test(x) ? '' : clip(tidy(x)); }
  const m = s.match(/bilgi\s+sistem\S*/i); if (!m) return '';
  const pre = s.slice(0, m.index).trim(); const post = s.slice(m.index + m[0].length).trim();
  let x = '';
  const pm = pre.match(/^(.*\S)\s+için$/i);
  if (pm) x = pm[1];
  else { const c = post.match(/[:：—–]\s*(.+)$/); if (c) x = c[1]; else { const p = post.match(/\(([^)]+)\)/); if (p) x = p[1]; } }
  return clip(tidy(x));
}

/** Modele giden görev (kullanıcı iletisi). */
export function ksysPrompt(target) {
  const goal = target ? `Hedef kullanım / platform: ${target}.` : 'Hedef kullanım: kaynakların kendi konusu.';
  return `Bir ürün mimarı ve yapay zekâ sistem tasarımcısı gibi çalış. ${goal}
Bu defterdeki ham kaynakları dolgusuz, yapılandırılmış bir bilgi sistemine dönüştür. Tam olarak şu dört bölümü, bu başlıklarla yaz:

## 1. ${KSYS_SECTIONS[0]}
Ana tez, verilen kararlar ve ilk bakışta görülmeyen içgörüler — yalnız kaynaklara dayanarak.

## 2. ${KSYS_SECTIONS[1]}
Bulguları modüler bileşenlere, net iş akışlarına ya da uygulama adımlarına böl. Her biri için girdi, çıktı ve bağımlılık yaz; uygunsa tablo kullan: | Bileşen | Girdi | Çıktı | Bağımlılık |

## 3. ${KSYS_SECTIONS[2]}
Kaynaklar arasında çelişen iddiaları, eksik verileri ve doğrulanmamış varsayımları listele. Çelişki yoksa “Kaynaklarda çelişki bulunamadı” yaz.

## 4. ${KSYS_SECTIONS[3]}
Hemen uygulanabilecek kısa bir brif, şartname ya da betik.

Kurallar:
- Her önemli iddianın sonuna dayandığı kaynağın numarasını köşeli parantezle yaz: [1], [2]. Yalnız verilen kaynak numaralarını kullan.
- Kaynaklarda olmayan bilgiyi yazma, uydurma; emin değilsen “kaynaklarda yok” de.
- Uzun paragraf yerine kısa maddeler, tablolar ve net hiyerarşi kullan.
- Abartı, dolgu ve genel geçer tavsiye yok. Türkçe yaz.`;
}

/** sources: [{title,text}] → { messages, cites:[{n,title,text}], cut } — kaynaklar [1], [2]… diye numaralanır. */
export function ksysMessages(sources, { target = '', cap = 12000 } = {}) {
  const on = (sources || []).filter((s) => s && String(s.text || '').trim());
  if (!on.length) return { messages: [], cites: [], cut: false };
  const per = Math.max(200, Math.floor(cap / on.length));
  const cites = on.map((s, i) => ({ n: i + 1, title: String(s.title || `Kaynak ${i + 1}`), text: String(s.text).slice(0, per) }));
  const body = cites.map((c) => `[${c.n}] ${c.title}\n${c.text}`).join('\n\n');
  const sys = `Sen kullanıcının kaynaklarıyla çalışan bir araştırma yardımcısısın. Yalnızca aşağıdaki numaralı kaynaklara dayan, Türkçe yaz, uydurma.\n\nKAYNAKLAR:\n${body}`;
  return { messages: [{ role: 'system', content: sys }, { role: 'user', content: ksysPrompt(target) }], cites, cut: on.some((s) => String(s.text).length > per) };
}

const CITE_RX = /\[(\d{1,3}(?:\s*[,;]\s*\d{1,3})*)\]/g;
const nums = (g) => g.split(/\s*[,;]\s*/).map(Number);
/** Model çıktısını denetler. n: kaynak sayısı.
 *  Dönen: { text (geçersiz atıflar işaretli, grup atıflar ayrı), missing, invalid, uncited, cites, summary } */
export function ksysAudit(text, n) {
  const src = String(text || '');
  const lines = src.split('\n');
  /* başlıklar: "## 1. Yönetici sentezi", "**Yönetici Sentezi**", "ÇELİŞKİLER VE BOŞLUKLAR"… (madde ve cümle satırları sayılmaz) */
  const found = KEYS.map(() => -1); let pos = 0; const starts = [];
  lines.forEach((ln) => {
    const lo = lowerTr(ln).trim();
    const head = lo.length <= 80 && !/[.]$/.test(lo) && /^(?:#{1,6}\s*)?(?:\*\*\s*)?(?:\d+[.)]\s*)?(?:\*\*\s*)?\S/.test(lo) && !/^[-*•]\s/.test(lo);
    if (head) {
      const bare = lo.replace(/^(?:#{1,6}\s*)?(?:\*\*\s*)?(?:\d+[.)]\s*)?(?:\*\*\s*)?/, '');
      KEYS.forEach((rx, k) => { if (found[k] < 0 && bare.search(rx) === 0) { found[k] = pos; starts.push(pos); } });
    }
    pos += ln.length + 1;
  });
  starts.sort((a, b) => a - b);
  const bodyOf = (k) => { const a = found[k]; const b = starts.find((x) => x > a) ?? src.length; return src.slice(a, b); };
  const missing = KSYS_SECTIONS.filter((_, k) => found[k] < 0);
  const valid = (k) => k >= 1 && k <= n;
  let cites = 0; const bad = new Set();
  const out = src.replace(CITE_RX, (_, g) => nums(g).map((k) => { if (valid(k)) { cites++; return `[${k}]`; } bad.add(k); return `[${k} — böyle bir kaynak yok]`; }).join(''));
  const hasCite = (s) => [...s.matchAll(CITE_RX)].some((m) => nums(m[1]).some(valid));
  const uncited = KSYS_SECTIONS.slice(0, 3).filter((_, k) => found[k] >= 0 && !hasCite(bodyOf(k)));
  const invalid = [...bad].sort((a, b) => a - b);
  const parts = [`${KSYS_SECTIONS.length - missing.length}/${KSYS_SECTIONS.length} bölüm`, `${cites} atıf`];
  if (!invalid.length) parts.push('geçersiz atıf yok');
  const sum = [`**Denetim (Class):** ${parts.join(' · ')}.`];
  if (missing.length) sum.push(`⚠ Eksik bölüm: ${missing.join(', ')}.`);
  if (invalid.length) sum.push(`⚠ Geçersiz atıf: ${invalid.map((k) => k + ' numaralı kaynak').join(', ')} — defterde ${n} kaynak var; bu iddiaları doğrulanmamış say.`);
  if (uncited.length) sum.push(`⚠ Kaynağa bağlanmamış bölüm: ${uncited.join(', ')} — bu bölümdeki iddiaları doğrulanmamış say.`);
  if (!cites) sum.push('⚠ Hiç geçerli atıf yok — raporun tamamını doğrulanmamış say.');
  return { text: out, missing, invalid, uncited, cites, summary: sum.join('\n') };
}
