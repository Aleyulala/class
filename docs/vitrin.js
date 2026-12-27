/* Medya vitrini: ana sayfa slaytındaki fotoğraflar ve sohbetteki her dosya tam ekranda buradan açılır.
   Görüntüleyicinin kendisi bütün Plus UI sitelerinde ortaktır: panel/izle-1.js (yakınlaştır, döndür, indir, küçük pencere, tuşlar…).
   Burada yalnız Class'a özel olan vardır: dosyanın türünü bulmak, cihazda saklanan eki getirmek, PDF / 3D / metin / arşiv gibi dosyaları
   preview.js ile göstermek, "Dosya bilgileri" (codec, meta veri, SHA-256), görseli ya da metni kopyalamak ve oynayan kartın işareti. */
import './panel/izle-1.js'; /* window.plusIzle; stili index.html'de, sitenin bütün stillerinden önce */

/* ---------- dosya türü ---------- */
const KL = { image: 'Görsel', video: 'Video', audio: 'Ses', '3d': '3D model', pdf: 'PDF', file: 'Dosya', youtube: 'YouTube videosu' };
const TUR = { image: 'resim', video: 'video', audio: 'ses', youtube: 'youtube' }; /* ötekileri preview.js çizer */
const ext = (n) => (/\.([a-z0-9]{1,8})$/i.exec(n || '')?.[1] || '').toLowerCase();
const TXT = /^(txt|md|markdown|csv|tsv|json|jsonl|xml|ya?ml|toml|ini|log|srt|vtt|html?|css|js|mjs|cjs|ts|tsx|jsx|py|sh|bat|ps1|c|h|cc|cpp|hpp|java|kt|go|rs|rb|php|sql|tex|bib|ris)$/;
const pathOf = (u) => { try { return /^(data|blob):/i.test(u || '') ? '' : new URL(u, location.href).pathname; } catch { return ''; } };
/** { kind } verilmezse türü, adından / MIME türünden bulur (görsel dışı dosyanın gerçek türünü preview.js içine bakarak ayrıca bulur) */
export function kindOf(it) {
  if (it.kind) return it.kind;
  const t = String(it.type || it.blob?.type || '').toLowerCase(), x = ext(it.name || pathOf(it.url));
  if (/^data:image\//i.test(it.url || '')) return 'image';
  if (/^(glb|gltf|stl|obj)$/.test(x) || /^model\//.test(t)) return '3d';
  if (t === 'application/pdf' || x === 'pdf') return 'pdf';
  if (/^image\//.test(t) || /^(png|jpe?g|jfif|webp|gif|bmp|avif|svg|ico|heic|heif)$/.test(x)) return 'image';
  if (/^video\//.test(t) || /^(mp4|webm|mov|m4v|mkv|ogv|avi)$/.test(x)) return 'video';
  if (/^audio\//.test(t) || /^(mp3|wav|ogg|oga|m4a|aac|flac|opus|weba)$/.test(x)) return 'audio';
  if (!it.blob && !it.get && !it.name && it.url) return 'image'; /* ana sayfa slaytı: yalnız adres ve başlık */
  return 'file';
}
const titleOf = (it) => it.title || it.name || KL[kindOf(it)];
const sameOrigin = (u) => { try { return new URL(u, location.href).origin === location.origin; } catch { return false; } };
/* dosyanın kendisi elde mi (bu cihazda / bu sitede): bilgiler ve görseli kopyala bunlarda çalışır */
const local = (it) => !!(it && (it.blob || it.get || /^(data|blob):/i.test(it.url || '') || (it.url && sameOrigin(it.url))));
async function blobOf(it) {
  if (it.blob instanceof Blob) return it.blob;
  try {
    if (it.get) { const b = await it.get(); const x = b instanceof Blob ? b : b?.blob instanceof Blob ? b.blob : null; if (x) { it.blob = x; return x; } }
    else if (local(it)) { const r = await fetch(it.url); if (r.ok) { it.blob = await r.blob(); return it.blob; } }
  } catch {}
  return null;
}

/* ---------- Class'ın dosyası → görüntüleyicinin ögesi ---------- */
let items = [], idx = 0, mode = null, playing = false, withInfo = false; /* mode: null | 'fs' | 'fl' */
const urls = new Map(); /* blob → adres; vitrin kapanınca bırakılır */
const urlOf = (b) => { let u = urls.get(b); if (!u) urls.set(b, u = URL.createObjectURL(b)); return u; };
const GONE = 'Bu dosya artık bu cihazda yok.';
/* preview.js paneli: PDF sayfa sayfa, 3D döndürülür, arşivin içindeki dosya açılır; açılmayan görsel / videonun nedenini yazar */
const panel = (it, info) => async (kutu, api) => {
  const b = await blobOf(it); if (!b && (it.get || !it.url)) { api.hata(it.missing || GONE); return null; }
  kutu.classList.add('vtrDoc'); if (b) api.adres(urlOf(b)); /* İndir düğmesi çıksın */
  const P = await import('./preview.js'), c = await P.mount(kutu, b ? { blob: b, name: it.name || titleOf(it) } : { url: it.url, name: it.name || '' }, { fill: true });
  if (info) kutu.querySelector('details.pvInfo')?.setAttribute('open', '');
  return { bitir: () => c.dispose() };
};
/* panoya yalnız PNG konabiliyor: başka biçim önce PNG'ye çizilir */
async function toPng(b) {
  if (!b) throw new Error('dosya yok');
  if (b.type === 'image/png') return b;
  const im = new Image(); im.src = urlOf(b); await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth || 512; c.height = im.naturalHeight || 512;
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  const p = await new Promise((r) => c.toBlob(r, 'image/png')); if (!p) throw new Error('PNG yapılamadı'); return p;
}
async function copy(it, what, api) {
  let ok = false;
  try {
    if (what === 'Metin') { const b = await blobOf(it); await navigator.clipboard.writeText(await b.text()); ok = true; }
    /* Safari'de kullanıcı dokunuşunun izni sürsün diye pano öğesine söz (Promise) verilir */
    else { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobOf(it).then(toPng) })]); ok = true; }
  } catch {}
  api.bildir(`${what} ${ok ? 'kopyalandı' : 'kopyalanamadı'}`);
}
function acts(it, kind, info) {
  const l = []; if (!local(it)) return l;
  if (kind === 'image' && window.ClipboardItem && navigator.clipboard?.write) l.push({ ad: 'Görseli kopyala', simge: 'resim', is: (o, api) => copy(it, 'Görsel', api) });
  if ((/^text\/|json|xml|javascript|x-subrip/.test(String(it.blob?.type || it.type || '')) || TXT.test(ext(it.name))) && !(it.blob && it.blob.size > 2 << 20)) l.push({ ad: 'Metni kopyala', simge: 'yazi', is: (o, api) => copy(it, 'Metin', api) });
  if (TUR[kind]) l.push(info ? { ad: 'Dosyayı göster', simge: kind === 'audio' ? 'nota' : kind === 'video' ? 'oynat' : 'resim', is: () => open(items, idx) } : { ad: 'Dosya bilgileri', simge: 'yazi', is: () => open(items, idx, { info: true }) });
  return l;
}
function oge(it, info) {
  const kind = kindOf(it), dogru = TUR[kind] && !info, o = { it, ad: titleOf(it), dosyaAdi: it.name || '', tur: dogru ? TUR[kind] : 'ozel', eylemler: acts(it, kind, info), url: it.blob ? urlOf(it.blob) : it.url || '' };
  if (kind === 'youtube') Object.assign(o, { yt: it.yt, dik: it.dik, basla: it.basla });
  if (it.link) { o.git = it.link; o.gitAd = kind === 'youtube' ? 'YouTube’da aç' : 'Yeni sekmede aç'; } /* sohbette yazılı bağlantı */
  if (!o.url && it.get && dogru) o.getir = async () => { const b = await blobOf(it); if (!b) throw new Error(it.missing || GONE); return urlOf(b); };
  if (!dogru) o.kur = panel(it, info); else if (local(it)) o.yedek = panel(it);
  return o;
}

/* oynayan ses / videonun kartında "Oynatılıyor" yazar */
export function mark() {
  const k = mode && playing ? items[idx]?.key : '';
  document.querySelectorAll('[data-vtr-key]').forEach((c) => c.classList.toggle('vtrNow', !!k && c.dataset.vtrKey === k));
}
document.addEventListener('plus-izle', ({ detail: d }) => { if (!items.length) return; mode = !d.acik ? null : d.kayan ? 'fl' : 'fs'; if (d.acik) idx = d.i; playing = !!d.oynuyor; mark(); });

/* ---------- aç / kapat ---------- */
/** list: [{ url | blob | get, name, title, kind?, label?, key?, missing? }], i: başlangıç sırası.
    get: dosyayı sonradan getiren işlev (ör. sohbet eki IndexedDB'de). { floating } küçük pencerede, { info } dosya bilgileriyle açar.
    { kaynak(i) } resmin sayfadaki yeri: oradan büyüyerek açılır, oraya küçülerek kapanır. { degisince(i) } başka dosyaya geçilince. */
export function open(list, i = 0, { floating = false, info = false, kaynak = null, degisince = null } = {}) {
  const hep = (list || []).filter((x) => x && (x.url || x.blob || x.get)); if (!hep.length) return;
  const ilk = hep[Math.max(0, Math.min(hep.length - 1, i | 0))];
  /* sohbette yazılı resim bağlantıları listeye yalnız kendileri açılırken girer: şerit ve yandaki sayfa resmi hemen ister, okur dokunmadan o siteye istek gitmemeli */
  const next = hep.filter((x) => x === ilk || !(x.link && kindOf(x) === 'image')), at = next.indexOf(ilk); yerAyir(); items = next; idx = at; withInfo = !!info;
  window.plusIzle.ac(next.map((x, j) => oge(x, info && j === at)), at, { kayan: floating, kaynak, degisince, kapaninca: () => { setTimeout(() => { if (!window.plusIzle.acik()) { for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); } }, 1000); } });
}
/* sohbetteyken küçük pencere yazı kutusunun ve alt menünün üstünde durur: yazmayı ve Gönder'i kapatmaz */
const yerAyir = () => { const c = document.getElementById('composer'), r = c?.getClientRects().length ? c.getBoundingClientRect() : null, k = document.documentElement.style; if (r && r.top < innerHeight && innerHeight - r.bottom < 160) k.setProperty('--iz-kayan-alt', Math.round(innerHeight - r.top + 10) + 'px'); else k.removeProperty('--iz-kayan-alt'); };
addEventListener('resize', yerAyir);
export function close() { window.plusIzle.kapat(); }
/* nav.js geri / Esc buraya sorar: tam ekrandaki görsel, dosya ya da video kapanır; küçük pencere sayfanın parçasıdır */
export function back() { if (!window.plusIzle.acik() || window.plusIzle.kayan()) return false; window.plusIzle.kapat(); return true; }

window.classVitrin = {
  open, close, back, mark, kindOf,
  state: () => ({ open: !!mode, mode, index: idx, count: items.length, url: items[idx]?.url || '', kind: items[idx] ? kindOf(items[idx]) : null, info: withInfo, key: items[idx]?.key || '', name: items[idx] ? titleOf(items[idx]) : '', playing }),
};
