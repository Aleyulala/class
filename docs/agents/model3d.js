/* 3D model (sand3d): "masa 3D modeli yap", "3D model yap: kupa", "/3d dişli", "bir sandalyenin üç boyutlu modelini oluştur".
   Akış: niyet → dil modeli kısa bir sand3d programı yazar → yerel sunucu Python + Blender (bpy) ile çalıştırıp GLB döndürür →
   sohbette 3D kart. Program hata verirse hata metni modele bir kez geri verilip düzeltmesi istenir.
   sand3d: Sandflow-ai, Apache-2.0 — https://github.com/Sandflow-ai/sand3d. Aşağıdaki kısa başvuru onun docs/api.md
   belgesinden (küçük yerel modellerin bağlamına sığacak kadar) özetlendi. */

const N3 = '(?:3\\s*-?\\s*[dD]|üç\\s+boyutlu|3\\s+boyutlu|uc\\s+boyutlu)';
const VERB = '(?:yap|oluştur|olustur|üret|uret|çiz|ciz|tasarla|hazırla|hazirla|modelle|çıkar|cikar|kur)(?:[ae]bilir|[ıiuü]r|ar|er)?(?:\\s*m[ıiuü]s[ıiuü]n(?:[ıiuü]z)?)?(?:\\s+(?:lütfen|bana|hemen))*';
const RX = [
  new RegExp(`^/3d\\s+(.+)$`, 'i'),
  new RegExp(`^${N3}\\s*(?:bir\\s+)?model(?:i|ini)?\\s*(?:${VERB})?\\s*[:：]\\s*(.+)$`, 'i'), // "3D model yap: kupa"
  new RegExp(`^(?:bana\\s+)?(?:bir\\s+)?(.+?)\\s+${N3}\\s*(?:model(?:i|ini|ı|ını)?|bask[ıi]\\s+dosyas[ıi](?:n[ıi])?)?\\s*${VERB}\\s*[.!?]*$`, 'i'), // "masa 3D modeli yap", "bir sandalyenin 3 boyutlu modelini oluştur"
  new RegExp(`^(?:bana\\s+)?${N3}\\s+(?:bir\\s+)?(.+?)\\s+(?:model(?:i|ini)?\\s+)?${VERB}\\s*[.!?]*$`, 'i'), // "3D bir kupa yap", "üç boyutlu masa modeli oluştur"
];
const NOT_SUBJECT = /^(?:model|bir\s+model|bunu|şunu|sunu|onu|bir\s+şey|bir\s+sey)$/i;
/* "3D görsel çiz", "3D logo yap": 3D görünümlü resim isteği; görsel üretimine bırakılır */
const NOT_MODEL = /^(?:görsel|gorsel|resim|fotoğraf|fotograf|foto|logo|poster|afiş|afis|çizim|cizim|illüstrasyon|animasyon|video|film|yazı|yazi)\b/i;

/** "3D motorunu kur", "sand3d kur", "3d motoru yükle" */
export function model3dInstallIntent(text) {
  return /^(?:(?:3\s*-?\s*d|üç\s+boyut(?:lu)?|sand3d)\s+(?:motor(?:u|unu)?\s+)?(?:kur|yükle|yukle)(?:ar\s*m[ıi]s[ıi]n|ur\s*musun|sana)?|sand3d(?:'?[yi]i)?\s+kur)\s*[.!?]*$/i.test(String(text || '').trim());
}

/** { subject } ya da null. Konu yoksa subject: '' (sohbet ne istediğini sorar). */
export function model3dIntent(text) {
  const t = String(text || '').trim();
  if (!t || t.length > 300 || !new RegExp(N3, 'i').test(t) && !/^\/3d\b/i.test(t)) return null;
  if (/^\/3d\s*$/i.test(t)) return { subject: '' };
  if (new RegExp(`^${N3}\\s*(?:bir\\s+)?model(?:i)?\\s*${VERB}\\s*[.!?]*$`, 'i').test(t)) return { subject: '' }; // "3D model yap"
  for (const rx of RX) {
    const m = rx.exec(t);
    if (!m) continue;
    let s = m[1].trim().replace(/[.!?]+$/, '').replace(/^(?:bana\s+)?(?:bir\s+)?/i, '').replace(/\s+(?:için|icin)$/i, '').trim();
    s = s.replace(/(?:'|’)?(?:n[ıiuü]n|[ıiuü]n)$/i, (x) => (/['’]/.test(x) ? '' : x)); // "Ali'nin" → "Ali"; "masanın" kalır, aşağıda
    s = s.replace(/(\S{3,})(?:n[ıiuü]n)$/i, '$1');
    if (NOT_MODEL.test(s)) return null;
    if (!s || NOT_SUBJECT.test(s)) return { subject: '' };
    return { subject: s.slice(0, 160) };
  }
  return null;
}

export const SAND3D_PROMPT = `You write short Python programs with the sand3d library (3D modeling over Blender's bpy). Reply with ONE \`\`\`python code block and nothing else.

Rules:
- Start with \`import sand3d as s3d\` (you may also import math, random). No other imports, no files, no classes, no names starting with _.
- Lengths are millimetres. Every solid starts at z = 0, centred in x and y. Names are short English words ("seat", "leg").
- Assign the finished root object to \`model\` at the end. Do NOT call s3d.export (the runner exports).
- Keep it simple and solid: 3 to 15 parts. Use real-world sizes. Join or group parts.
- What a verb uses up (cut/join tools) no longer exists; always use the object a verb returns. \`at\` moves, \`copy\` duplicates.

Profiles (2D): rect(w, d, r=0) · circle(d) · ellipse(w, d) · slot(l, d) · polygon(n, d) · poly([(x,y),...]) · text(s, size)
Solids: box(name, w, d, h) · cylinder(name, d, h) · tube(name, d, d_in, h) · cone(name, d, h, d2=0) · sphere(name, d) · torus(name, d, d_wire) · dome(name, d, h) · wedge(name, w, d, h, top=0)
  extrude(name, profile, h) · revolve(name, [(radius, height), ...]) (profile in X radius / Y height, turned about Z) · loft(name, *sections) with station(z, w, d) · sweep(name, profile, path) · wire(name, [(x,y,z),...], d)
Edits: cut(ob, *tools) · join(ob, *others) (returns the fused object) · intersect(ob, tool) · hole(ob, d, on=frames) · fillet(ob, r, edges="top") · chamfer(ob, d) · shell(ob, t, open="top") · soften(ob, r) · scale(ob, s) · copy(ob)
Placement: at(ob, x=, y=, z=, rx=, ry=, rz=, on=frame) (returns the placed object; with on=[frames] returns a list of copies) · transform(ob, mirror="x") · bbox(ob, "+Z") (frame on a side) · ob.face("top") (frame on a face)
Frames: Frame((x, y, z)) · grid(nx, ny, px, py) · ring(n, r) · along(path, count=n)
Materials: material(ob, kind, color="#rrggbb") kinds: oak walnut pine steel brushed_steel chrome aluminium brass copper painted_metal plastic glossy_plastic rubber glass ceramic fabric leather marble concrete
Grouping: group(name, *parts) · assembly(name, *parts, anchor=Frame(...))

Example (a small table):
\`\`\`python
import sand3d as s3d
top = s3d.box("top", 800, 500, 25)
top = s3d.at(top, z=700)
s3d.fillet(top, 3, edges="top")
legs = s3d.at(s3d.box("leg", 45, 45, 700), on=s3d.grid(2, 2, 700, 400))
s3d.material(top, "oak")
model = s3d.group("table", top, *legs)
\`\`\`

Example (a mug):
\`\`\`python
import sand3d as s3d
body = s3d.shell(s3d.cylinder("body", 80, 95), 4, open="top")
handle = s3d.at(s3d.torus("handle", 50, 10), x=45, z=48, rx=90)
mug = s3d.join(body, handle)
s3d.material(mug, "ceramic", color="#e8e4dc")
model = mug
\`\`\``;

/** Modele gidecek mesajlar. prev: { code, error } verilirse hatayı düzeltmesi istenir. */
export function model3dMessages(subject, prev = null) {
  const msgs = [{ role: 'system', content: SAND3D_PROMPT }, { role: 'user', content: `Object to model: ${subject}\nThe user wrote this in Turkish; translate it in your head and build a plausible, simple 3D model of it.` }];
  if (prev?.code) {
    msgs.push({ role: 'assistant', content: '```python\n' + prev.code + '\n```' });
    msgs.push({ role: 'user', content: `Running it failed:\n${String(prev.error || '').slice(0, 800)}\nFix the program. Keep it simpler if needed. Reply with ONE python code block.` });
  }
  return msgs;
}

/** Model cevabından programı çıkarır; bulunamazsa ''. */
export function extractProgram(reply) {
  const t = String(reply || '');
  const blocks = [...t.matchAll(/```(?:python|py)?\s*\n([\s\S]*?)```/gi)].map((m) => m[1].trim()).filter(Boolean);
  const pick = blocks.find((b) => /sand3d|s3d\./.test(b)) || blocks[0];
  if (pick) return pick;
  const i = t.search(/import\s+sand3d/);
  return i >= 0 ? t.slice(i).replace(/```[\s\S]*$/, '').trim() : '';
}

/** Dosya adı için: "Ahşap masa" → "ahsap-masa" */
export function fileSlug(s) {
  return String(s || 'model').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'model';
}

/** "80 × 40 × 6 mm" — ölçüler program biriminde (sand3d varsayılanı mm); büyükse cm / m */
export function fmtSize(size = [], unit = 'mm') {
  const [x, y, z] = size.map(Number);
  if (![x, y, z].every(Number.isFinite)) return '';
  const k = unit === 'm' ? 1000 : unit === 'cm' ? 10 : 1; const mmMax = Math.max(x, y, z) * k;
  const [u, d] = mmMax >= 2000 ? ['m', 1000] : mmMax >= 200 ? ['cm', 10] : ['mm', 1];
  const f = (v) => Number((v * k / d).toFixed(1)).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  return `${f(x)} × ${f(y)} × ${f(z)} ${u}`;
}
