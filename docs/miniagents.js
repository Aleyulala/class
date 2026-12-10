/* Mini görev ajanları (saf, Node'da sınanır).
   Mini ajan = sade dille tanımlanmış küçük bir iş + yalnız izin verilen kaynaklar + sonucun gideceği yer (sohbet, not, e-posta taslağı).
   Defter başına saklanır (kv: "mini:<defter>"), yedeğe girer. Ana asistanın (seçili model) bir parçası olarak çalışır:
   modele YALNIZ izin verilen kaynakların metni gider; diğer kaynaklar istemde hiç yer almaz.
   Ekip işi: bir iş alt görevlere bölünür, alt görevler (bulut modelde aynı anda, yerel modelde sırayla) yapılır, sonra birleştirilir.
   Class e-posta göndermez: e-posta taslağı nota yazılır, kopyalayıp kendi e-posta uygulamandan gönderirsin. */
import { fold } from './translate-chat.js';

export const OUTS = {
  chat: { id: 'chat', label: 'Sohbete', sub: 'sonuç bu sohbette mesaj olarak gelir' },
  note: { id: 'note', label: 'Nota (doküman)', sub: 'sonuç Notlar’a yeni bir not olarak kaydedilir' },
  mail: { id: 'mail', label: 'E-posta taslağı', sub: 'konu + metin nota yazılır; kopyalayıp kendin gönderirsin (Class e-posta göndermez)' },
};
const clean = (s) => String(s || '').replace(/^[\s"'“”‘’«»:;,.\-–—]+|[\s"'“”‘’«»;,.\-–—]+$/g, '').replace(/\s+/g, ' ').trim();
const norm = (s) => fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Ad: 2–30 karakter, en çok 3 kelime; harf, rakam, boşluk, tire. Geçersizse ''. */
export function cleanName(s) {
  const n = clean(String(s || '').replace(/^@+/, '')).replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, ' ').trim();
  if (n.length < 2 || n.length > 30 || n.split(' ').length > 3 || !/\p{L}/u.test(n)) return '';
  return n.charAt(0).toLocaleUpperCase('tr') + n.slice(1);
}
const ROLE = [
  [/ozet/, 'Özetçi'], [/e-?posta|mail|mektup/, 'Postacı'], [/yapilacak|plan|takvim|program/, 'Planlayıcı'], [/arastir|kaynak bul/, 'Araştırmacı'],
  [/soru|sinav|quiz|test hazirla/, 'Soru Ustası'], [/rapor/, 'Raporcu'], [/duzelt|redakte|imla|yazim/, 'Editör'], [/madde|liste/, 'Listeci'],
  [/kod|program yaz/, 'Kodcu'], [/sunum|slayt/, 'Sunucu'], [/tablo|karsilastir/, 'Karşılaştırıcı'],
];
/** Görevden ad önerisi; var olan adlarla çakışırsa sonuna sayı eklenir */
export function suggestName(task, taken = []) {
  const f = fold(task); const base = (ROLE.find(([rx]) => rx.test(f)) || [null, 'Yardımcı'])[1];
  const used = new Set(taken.map((x) => norm(x)));
  if (!used.has(norm(base))) return base;
  for (let i = 2; i < 100; i++) if (!used.has(norm(`${base} ${i}`))) return `${base} ${i}`;
  return base;
}

/** Kaynak seçimi cevabı: "1,3", "1 ve 3", "2-4", "hepsi", "hiçbiri", kaynak adından parça → { all } | { none } | { ids } | null */
export function pickSources(answer, sources = []) {
  const s = fold(answer).replace(/[.!?]+$/, '').trim();
  if (!s) return null;
  if (/^(?:hepsi|hepsini|tumu|tumunu|hepsine|tum kaynaklar|butun kaynaklar|hepsi olsun|tamami)$/.test(s)) return { all: true };
  if (/^(?:hicbiri|hicbirine|hicbirini|yok|hic|kaynaksiz|kaynak yok|sadece sohbet|yalniz sohbet)$/.test(s)) return { none: true };
  const ids = new Set();
  if (/^[\d\s,;-]+(?:ve\s+[\d\s,;-]+)*$/.test(s.replace(/\bve\b/g, ','))) {
    for (const part of s.replace(/\bve\b/g, ',').split(/[,;\s]+/).filter(Boolean)) {
      const r = part.match(/^(\d+)-(\d+)$/);
      const nums = r ? Array.from({ length: Math.max(0, +r[2] - +r[1] + 1) }, (_, i) => +r[1] + i) : [+part];
      for (const n of nums) if (n >= 1 && n <= sources.length) ids.add(sources[n - 1].id);
    }
    return ids.size ? { ids: [...ids] } : null;
  }
  const q = norm(answer); if (q.length < 3) return null;
  for (const x of sources) { const t = norm(x.title); if (t && (t.includes(q) || q.includes(t))) ids.add(x.id); }
  return ids.size ? { ids: [...ids] } : null;
}
/** İzin: ajan.src = 'all' | 'none' | [kaynak kimlikleri]. Yalnız izinli ve hâlâ var olan kaynaklar döner. */
export function allowedSources(agent, sources = []) {
  if (!agent) return [];
  if (agent.src === 'all') return sources.slice();
  if (!Array.isArray(agent.src)) return [];
  const ok = new Set(agent.src); return sources.filter((s) => ok.has(s.id));
}
export function permText(agent, sources = []) {
  if (agent?.src === 'all') return 'bu defterdeki tüm kaynaklar (sonradan eklenenler dahil)';
  const xs = allowedSources(agent, sources);
  if (!xs.length) return Array.isArray(agent?.src) && agent.src.length ? 'izin verilen kaynaklar artık yok (silinmiş)' : 'hiçbir kaynak (yalnız sohbette yazdığın)';
  return xs.map((s) => `“${s.title}”`).join(', ');
}

/** Ajanın sistem istemi. ctx: izinli kaynaklardan seçilmiş metin parçaları ([{ title, text }]) */
export function agentMessages(agent, task, ctx = [], { mail = false } = {}) {
  const lines = [
    `Sen Class'ta “${agent.name}” adlı bir mini görev ajanısın. Kullanıcının tanımladığı görevin: ${agent.task}`,
    ctx.length ? 'Yalnız aşağıdaki kaynak parçalarını kullan; başka dosyaya ya da veriye erişimin yok. Kaynakta olmayan bilgiyi uydurma; yoksa “kaynaklarda yok” de. Kullandığın kaynağı [ad] biçiminde belirt.'
      : 'Sana hiçbir kaynak verilmedi; yalnız kullanıcının bu mesajda yazdıklarını kullan. Kaynak uydurma.',
    mail ? 'Çıktın bir e-posta taslağı: ilk satır “Konu: …” olsun, sonra boş satır ve e-posta metni. Göndermeyeceksin; yalnız taslak yaz.' : '',
    'Türkçe, kısa ve düzenli yaz.',
  ].filter(Boolean);
  const src = ctx.map((c) => `[${c.title}]\n${c.text}`).join('\n\n');
  return [
    { role: 'system', content: lines.join('\n') + (src ? `\n\n--- İZİNLİ KAYNAKLAR ---\n${src}` : '') },
    { role: 'user', content: String(task || '').trim() || agent.task },
  ];
}

/** "Konu: …\n\nmetin" → { subject, body } */
export function parseMail(text) {
  const s = String(text || '').trim();
  const m = s.match(/^\s*(?:\*\*)?\s*(?:konu|subject)\s*(?:\*\*)?\s*[:：]\s*(?:\*\*)?\s*(.+?)\s*(?:\*\*)?\s*(?:\n|$)/i);
  if (!m) return { subject: '', body: s };
  return { subject: clean(m[1]).replace(/\*+/g, ''), body: s.slice(m.index + m[0].length).trim() };
}

/* ---------- ekip işi: alt görevler ---------- */
/** Model cevabından alt görevler: JSON dizisi (metin ya da {başlık, görev}) ya da numaralı / madde satırları */
export function parsePlan(text, max = 5) {
  const s = String(text || '');
  const out = [];
  const push = (title, task) => { const tk = clean(task || title), tt = clean(title || task); if (tk.length < 4 || out.some((o) => norm(o.task) === norm(tk))) return; out.push({ title: tt.length > 60 ? tt.slice(0, 57) + '…' : tt, task: tk }); };
  const j = s.match(/\[[\s\S]*\]/);
  if (j) {
    try {
      const arr = JSON.parse(j[0]);
      if (Array.isArray(arr)) for (const x of arr) {
        if (typeof x === 'string') push(x, x);
        else if (x && typeof x === 'object') push(x.title || x.baslik || x['başlık'] || x.ad || '', x.task || x.gorev || x['görev'] || x.is || x['iş'] || x.title || '');
      }
    } catch { /* düz satırlara düş */ }
  }
  if (!out.length) for (const line of s.split('\n')) { const m = line.match(/^\s*(?:\d+[.)]|[-*•])\s+(.+)$/); if (m) { const [a, b] = m[1].split(/\s*[:–—]\s+/); push(b ? a : m[1], b ? b : m[1]); } }
  return out.slice(0, max);
}
/** Model yokken ya da bölemezse: yazılan işi virgül, noktalı virgül ve "ve"den böler (en az iki kelimelik parçalar) */
export function splitFallback(t, max = 5) {
  const parts = String(t || '').split(/\s*(?:;|\n|,|\bve\s+(?:sonra|ardından)?|\bsonra\b|\bardından\b)\s*/i).map(clean).filter((p) => p.split(' ').length >= 2);
  const out = (parts.length >= 2 ? parts : [clean(t)]).filter(Boolean).slice(0, max);
  return out.map((p) => ({ title: p.length > 60 ? p.slice(0, 57) + '…' : p, task: p }));
}
export function planMessages(task, n = 4) {
  return [
    { role: 'system', content: `Bir işi birbirinden bağımsız yapılabilecek 2 ile ${n} arası alt göreve böl. Yalnız JSON dizisi döndür: [{"title":"kısa başlık","task":"alt görevin tam tarifi"}]. Açıklama yazma.` },
    { role: 'user', content: String(task || '') },
  ];
}
export function mergeMessages(task, results, { mail = false } = {}) {
  const body = results.map((r, i) => `### ${i + 1}. ${r.title}\n${r.text || '(sonuç yok)'}`).join('\n\n');
  return [
    { role: 'system', content: 'Alt görevlerin sonuçlarını tek, düzenli bir cevapta birleştir. Tekrarları at, çelişki varsa belirt, yeni bilgi uydurma. Türkçe yaz.' + (mail ? ' Çıktı bir e-posta taslağı: ilk satır “Konu: …”, sonra boş satır ve metin.' : '') },
    { role: 'user', content: `Ana iş: ${task}\n\n${body}` },
  ];
}
/** Bulutta aynı anda en çok `limit` iş; yerelde 1 (sırayla). fn(item, index) → söz */
export async function runLimited(items, limit, fn) {
  const out = new Array(items.length); let next = 0;
  const worker = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  return out;
}

/* ---------- sohbet komutları ---------- */
const CREATE_RX = /^(?:bana\s+)?(?:yeni\s+)?(?:bir\s+)?(?:mini\s+(?:gorev\s+)?ajan|gorev\s+ajani|mini\s+asistan)i?\s+(?:olustur|yap|ekle|kur|tanimla|yarat)(?:\s*[:\-–]\s*|\s+)?(.*)$/d;
const CREATE2_RX = /^(.{3,}?)\s+icin\s+(?:bir\s+)?(?:mini\s+)?(?:gorev\s+)?ajan(?:i)?\s+(?:olustur|yap|kur|tanimla)$/d;
const LIST_RX = /^(?:mini\s+)?ajanlar(?:im|imi|i)?(?:\s+(?:goster|listele|neler))?$/;
const TEAM_RX = /^(?:ekip\s+isi|ekip\s+olarak|ajan\s+ekibi|ajan\s+ekibiyle|isi\s+bol|alt\s+gorevlere\s+bol|paralel(?:\s+yap)?|ekiple\s+yap)\s*[:\-–]\s*(.+)$/d;
const DEL_RX = /^(?:mini\s+ajan\s+sil|ajan\s+sil)(?:\s*[:\-–]?\s*(.+))?$|^(.+?)\s+(?:adli\s+)?(?:mini\s+)?ajan(?:i|ini)?\s+sil$/d;
const PERM_RX = /^(.+?)\s+(?:ajaninin\s+|ajani\s+)?izin(?:ler)?(?:i|ini|lerini)?(?:\s+(?:degistir|duzenle|goster|neler))?$/d;

/** Ad önekinde kayıtlı ajan arar ("@Özetçi …", "Özetçi: …", "Özetçi, …"); en uzun ad önce */
export function findAgentCall(t, agents = []) {
  const raw = String(t || '').trim(); const f = fold(raw);
  const names = agents.slice().sort((a, b) => b.name.length - a.name.length);
  for (const a of names) {
    const n = fold(a.name);
    for (const pre of ['@' + n, n]) {
      if (!f.startsWith(pre)) continue;
      const rest = raw.slice(pre.length);
      if (pre[0] === '@') { if (rest && !/^[\s:,]/.test(rest)) continue; return { agent: a, task: clean(rest) }; }
      const m = rest.match(/^\s*[:,]\s*(.*)$/s); if (m) return { agent: a, task: clean(m[1]) };
    }
  }
  return null;
}
const nameRef = (s, agents) => { const q = norm(s); return agents.find((a) => norm(a.name) === q) || agents.find((a) => q && norm(a.name).startsWith(q)) || null; };

const RESERVED = new Set(['cevir', 'ceviri', 'not', 'ara', 'ciz', 'seslendir', 'video', 'muzik', 'kaynak', 'gorev', 'yapilacak', 'hatirlat', 'godmode', 'jarvis', 'ekip isi', 'paralel', 'tamam', 'hayir', 'evet', 'iptal', 'vazgec', 'model', 'ayarlar']);
/** Ad ayrılmış bir komut sözcüğü mü (çevir, not, ara…) */
export const reservedName = (n) => RESERVED.has(norm(n));

/** agents: bu defterin mini ajanları → { kind: create|list|delete|perm|run|team, … } */
export function miniIntent(t, agents = []) {
  const raw = String(t || '').trim(); if (!raw || raw.length > 4000) return null;
  const call = findAgentCall(raw, agents); if (call) return { kind: 'run', ...call };
  const r = raw.replace(/\s+/g, ' ').replace(/[.!?…]+$/g, '').trim();
  const s = fold(r); /* fold uzunluğu korur: eşleşen parçalar r'den aynı konumdan alınır */
  const grp = (m, i) => (m.indices?.[i] ? clean(r.slice(...m.indices[i])) : '');
  let m = s.match(TEAM_RX); if (m) return { kind: 'team', task: grp(m, 1) };
  if (s.length > 160) return null;
  m = s.match(CREATE_RX); if (m) return { kind: 'create', task: grp(m, 1) };
  m = s.match(CREATE2_RX); if (m) return { kind: 'create', task: grp(m, 1) };
  if (LIST_RX.test(s)) return { kind: 'list' };
  m = s.match(DEL_RX);
  if (m) { const name = grp(m, 1) || grp(m, 2); return { kind: 'delete', agent: name ? nameRef(name, agents) : null, name }; }
  m = s.match(PERM_RX);
  if (m) { const a = nameRef(grp(m, 1), agents); if (a) return { kind: 'perm', agent: a }; }
  return null;
}
