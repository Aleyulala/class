/* Medya vitrini: Class'ın tek tam ekran görüntüleyicisi. Ana sayfa slaytındaki fotoğraflar ve sohbetteki her dosya burada açılır:
   görsel, video, ses, 3D model, PDF, metin / kod, belge, arşiv, yazı tipi ve bilinmeyen dosyalar (görsel, video ve ses dışındakiler
   preview.js çizicileriyle: PDF sayfa sayfa, 3D döndürülür, arşivin içindeki dosya açılır…).
   Saved'deki UniversalMediaModal ile aynı düğmeler ve kısayollar:
   sağ üstte Uzaklaştır (-), Yakınlaştır (+), Sola / Sağa döndür (L / R), İndir, Bağlantıyı kopyala, Kayan pencere, Tam ekran (F);
   iki yanda Önceki / Sonraki (← →); altta "N / M • tür — ad" sayacı ve #Medya çubuğu (Kapat, Esc).
   Bir düğme o dosyada işe yaramıyorsa görünmez (PDF'te döndür yok; yakınlaştırma yalnız görselde, döndürme görselde ve videoda).
   Sohbette ek olarak "Ayrıntılar (I)": dosyanın codec, çözünürlük, meta veri, SHA-256 bilgileri; Önceki / Sonraki sohbetteki
   bütün medya ve dosyaları sırayla gezer. Ses ve video kayan pencereye geçince oynatma kesilmez (aynı öğe taşınır);
   oynarken Esc / Geri kayan pencereye küçültür (sohbetteki oynatıcının kuralı), Kapat düğmesi kapatır.
   Resme dokununca 1× ↔ 1,8× büyür (Z de aynısını yapar); büyükken sürüklenerek gezilir; telefonda yana kaydırınca önceki / sonraki.
   İndir dosyayı gerçekten indirir; başka siteden gelen görselde site izin vermezse yeni sekmede açar. */
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null || v === false) continue; if (n.includes('-')) e.setAttribute(n, v === true ? '' : v); else e[n] = v; } e.append(...k.filter((x) => x != null && x !== false)); return e; };
const sv = (d, n = 18, w = 2) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  zout: sv('<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M8 11h6"/>'),
  zin: sv('<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/>'),
  rl: sv('<path d="M3 12a9 9 0 1 0 9-9c-2.52 0-4.93 1-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
  rr: sv('<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>'),
  info: sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6h.01"/>'),
  dl: sv('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>'),
  link: sv('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
  copy: sv('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'),
  pip: sv('<rect x="3" y="4" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="5" rx="1"/>'),
  full: sv('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
  prev: sv('<path d="M15 18l-6-6 6-6"/>', 20, 2.2),
  next: sv('<path d="M9 18l6-6-6-6"/>', 20, 2.2),
  x: sv('<path d="M18 6 6 18M6 6l12 12"/>'),
  aud: sv('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>', 40, 1.6),
};
const top = 'showPopover' in HTMLElement.prototype;
const POS = 'class-vtr-pos';
const ZMIN = 1, ZMAX = 3.5, ZSTEP = 0.35, ZTAP = 1.8;
const r2 = (n) => Math.round(n * 100) / 100;

/* ---------- dosya türü ---------- */
const KL = { image: 'Görsel', video: 'Video', audio: 'Ses', '3d': '3D model', pdf: 'PDF', file: 'Dosya' };
const BARE = new Set(['image', 'video', 'audio']); /* bunlar çıplak gösterilir; ötekiler preview.js paneliyle */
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
/* dosyanın kendisi elde mi (bu cihazda / bu sitede): ayrıntılar, görseli kopyala, gerçek indirme bunlarda çalışır */
const local = (it) => !!(it && (it.blob || it.get || /^(data|blob):/i.test(it.url || '') || (it.url && sameOrigin(it.url))));
const linkOf = (it) => { if (!it || it.blob || !it.url) return ''; try { const u = new URL(it.url, location.href); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
async function blobOf(it) {
  if (it.blob instanceof Blob) return it.blob;
  try {
    if (it.get) { const b = await it.get(); const x = b instanceof Blob ? b : b?.blob instanceof Blob ? b.blob : null; if (x) { it.blob = x; return x; } }
    else if (local(it)) { const r = await fetch(it.url); if (r.ok) { it.blob = await r.blob(); return it.blob; } }
  } catch {}
  return null;
}
function copyKind(it, k) {
  if (linkOf(it)) return 'link';
  if (!local(it)) return '';
  if (k === 'image' && window.ClipboardItem && navigator.clipboard?.write) return 'image';
  const t = String(it.blob?.type || it.type || '');
  if ((/^text\/|json|xml|javascript|x-subrip/.test(t) || TXT.test(ext(it.name))) && !(it.blob && it.blob.size > 2 << 20)) return 'text';
  return '';
}

let items = [], idx = 0, zoom = 1, rot = 0, pan = { x: 0, y: 0 }, mode = null, info = false; /* mode: null | 'fs' | 'fl' */
let FS = null, FL = null, V = null, lastFocus = null, copyT = 0, noteT = 0, ownFull = false; /* ownFull: tarayıcı tam ekranını vitrin mi açtı */

function popShow(r) { r.hidden = false; if (top) { try { r.hidePopover(); } catch {} try { r.showPopover(); } catch {} } }
function popHide(r) { if (top) { try { r.hidePopover(); } catch {} } r.hidden = true; }
const btn = (cls, title, aria, icon, on) => el('button', { type: 'button', className: cls, title, 'aria-label': aria, innerHTML: icon, onclick: (e) => { e.stopPropagation(); on(e); } });

/* ---------- tam ekran ---------- */
function ensureFs() {
  if (FS) return FS;
  const zout = btn('vtrTool', 'Uzaklaştır (-)', 'Uzaklaştır', I.zout, () => zoomBy(-ZSTEP));
  const zin = btn('vtrTool', 'Yakınlaştır (+)', 'Yakınlaştır', I.zin, () => zoomBy(ZSTEP));
  const rl = btn('vtrTool', 'Sola Döndür (L)', 'Sola Döndür', I.rl, () => rotate(-90));
  const rr = btn('vtrTool', 'Sağa Döndür (R)', 'Sağa Döndür', I.rr, () => rotate(90));
  const inf = btn('vtrTool', 'Ayrıntılar (I): codec, boyut, meta veri', 'Ayrıntılar', I.info, () => toggleInfo());
  inf.setAttribute('aria-pressed', 'false');
  const dl = btn('vtrTool', 'İndir', 'İndir', I.dl, () => download());
  const cp = btn('vtrTool', 'Bağlantıyı Kopyala', 'Bağlantıyı Kopyala', I.link, () => copyIt());
  const pip = btn('vtrTool', 'Kayan Pencere', 'Kayan Pencere', I.pip, () => float());
  const full = btn('vtrTool', 'Tam Ekran (F)', 'Tam Ekran', I.full, () => toggleFull());
  const prev = btn('vtrNav vtrPrev', 'Önceki (Sol Ok)', 'Önceki', I.prev, () => go(-1));
  const next = btn('vtrNav vtrNext', 'Sonraki (Sağ Ok)', 'Sonraki', I.next, () => go(1));
  const x = btn('vtrClose', 'Kapat (Esc)', 'Kapat (Esc)', I.x, () => close());
  const stage = el('div', { className: 'vtrStage' });
  const count = el('div', { className: 'vtrCount', 'aria-live': 'polite' });
  const root = el('div', { className: 'vtr', id: 'vtr', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Medya Vitrini', tabIndex: -1, hidden: true },
    stage,
    el('div', { className: 'vtrBar', role: 'toolbar', 'aria-label': 'Medya araçları' }, zout, zin, rl, rr, inf, dl, cp, pip, full),
    prev, next, count,
    el('div', { className: 'vtrFoot' }, el('span', { className: 'vtrFootT', textContent: '#Medya' }), x));
  if (top) root.setAttribute('popover', 'manual');
  /* boş alana dokununca kapanır (Saved'de de öyle) */
  root.addEventListener('click', (e) => { if (e.target === root || e.target === stage) close(); });
  document.body.append(root);
  FS = { root, stage, count, zout, zin, rl, rr, inf, cp, prev, next }; return FS;
}

/* resim: dokun → 1× ↔ 1,8×; büyükken sürükle → gez; 1×'te yana kaydır → önceki / sonraki */
function imgEvents(im) {
  let s = null, moved = false;
  im.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    s = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, id: e.pointerId, z: zoom };
    moved = false;
    if (zoom > 1) { try { im.setPointerCapture(e.pointerId); } catch {} im.classList.add('drag'); }
  });
  im.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
    if (s.z > 1) { pan = { x: s.px + dx, y: s.py + dy }; apply(); }
  });
  /* dokunma pointerup'ta anlaşılır: telefonda kaydırmanın hemen ardından gelen dokunuşta tarayıcı "click" göndermeyebiliyor */
  const end = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, z = s.z; s = null; im.classList.remove('drag');
    if (e.type !== 'pointerup') return;
    if (z <= 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3 && items.length > 1) { go(dx < 0 ? 1 : -1); return; }
    if (!moved) setZoom(zoom === 1 ? ZTAP : 1);
  };
  im.addEventListener('pointerup', end); im.addEventListener('pointercancel', end);
  /* tıklama arka plana geçip vitrini kapatmasın */
  im.addEventListener('click', (e) => e.stopPropagation());
  im.addEventListener('dragstart', (e) => e.preventDefault());
}
const nrot = () => ((rot % 360) + 360) % 360;
const isImg = () => !!(V && V.kind === 'image' && !V.panel && V.img);
const isVid = () => !!(V && V.kind === 'video' && !V.panel && V.media);
/* yan döndürülen görsel / video kendi kutusuna sığsın (kırpılmasın) */
function fitF(x) { if (nrot() % 180 === 0) return 1; const w = x.offsetWidth, h = x.offsetHeight; return w && h ? Math.min(1, Math.min(w, h) / Math.max(w, h)) : 1; }
function apply() {
  if (FS) {
    FS.zout.disabled = zoom <= 1;
    FS.root.dataset.zoom = String(zoom); FS.root.dataset.rot = String(nrot());
  }
  const x = V && !V.panel ? V.xf : null; if (!x) return;
  x.style.transform = `scale(${r2(zoom * fitF(x))}) rotate(${rot}deg) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`;
  if (x === V.img) { x.style.touchAction = zoom > 1 ? 'none' : 'pan-y pinch-zoom'; x.classList.toggle('zoomed', zoom > 1); }
}
function setZoom(z) { if (!isImg()) return; zoom = r2(Math.max(ZMIN, Math.min(ZMAX, z))); if (zoom <= 1) pan = { x: 0, y: 0 }; apply(); }
const zoomBy = (d) => setZoom(zoom + d);
function rotate(d) { if (!isImg() && !isVid()) return; rot += d; apply(); }

function counter(t) {
  if (!FS) return;
  const it = items[idx]; if (!it) return;
  FS.count.textContent = t || `${idx + 1} / ${items.length} • ${it.label || KL[kindOf(it)]} — ${titleOf(it)}`;
  FS.count.classList.toggle('note', !!t);
}
function note(t, ms = 2000) { clearTimeout(noteT); counter(t); noteT = setTimeout(() => counter(), ms); }
/* düğmeler o dosyaya göre: işe yaramayan düğme görünmez, kopyala düğmesi bağlantı / görsel / metin kopyalar */
const CT = { link: 'Bağlantıyı Kopyala', image: 'Görseli Kopyala', text: 'Metni Kopyala' };
function tools() {
  if (!FS || !V) return;
  const im = isImg(), vid = isVid();
  FS.zout.hidden = FS.zin.hidden = !im;
  FS.rl.hidden = FS.rr.hidden = !(im || vid);
  FS.inf.hidden = !local(V.it);
  FS.inf.classList.toggle('on', info); FS.inf.setAttribute('aria-pressed', String(info));
  const ck = copyKind(V.it, V.kind);
  clearTimeout(copyT); FS.cp.classList.remove('on');
  FS.cp.disabled = !ck; FS.cp.innerHTML = ck === 'image' || ck === 'text' ? I.copy : I.link;
  FS.cp.title = ck ? CT[ck] : 'Kopyalanacak bağlantı yok (dosya bu cihazda)'; FS.cp.setAttribute('aria-label', CT[ck] || CT.link);
  FS.root.classList.toggle('isDoc', !!V.panel);
  FS.root.dataset.kind = V.kind;
}

/* ---------- görünüm: o an açık dosyanın sahnesi (tam ekranla kayan pencere arasında taşınır) ---------- */
function newView() {
  const it = items[idx], kind = kindOf(it);
  const v = { idx, it, kind, panel: info || !BARE.has(kind), node: el('div', { className: 'vtrView' }), img: null, xf: null, media: null, card: null, doc: null, ctl: null, url: '', urls: [], loaded: false, wantPanel: false, dead: false };
  v.ready = fill(v);
  return v;
}
function srcUrl(v) { const it = v.it; if (it.blob) { const u = URL.createObjectURL(it.blob); v.urls.push(u); return u; } return it.url || ''; }
function done(v) { v.loaded = true; if (v === V && FS) FS.stage.classList.remove('loading'); }
function refresh(v) { if (v !== V) return; if (mode === 'fs') { tools(); counter(); apply(); } else if (mode === 'fl') flFill(v); }
async function fill(v) {
  const it = v.it;
  if (it.get && !it.blob) { await blobOf(it); if (v.dead) return; }
  if (!it.blob && !it.url) { failView(v, it.missing || 'Bu dosya artık bu cihazda yok.'); return; }
  if (v.panel) { if (mode === 'fs' && v === V) await panel(v); else v.wantPanel = true; return; }
  if (v.kind === 'image') bareImg(v); else bareAV(v);
  refresh(v);
}
/* tarayıcı bu görseli / medyayı açamadıysa preview.js nedenini yazar (HEIC, codec, bozuk dosya) ve varsa dönüştürmeyi önerir */
function toPanel(v) {
  v.img = v.xf = v.media = v.card = null; v.panel = true; v.node.replaceChildren();
  if (mode === 'fs' && v === V) panel(v); else v.wantPanel = true;
  refresh(v);
}
function bareImg(v) {
  const it = v.it; v.url = srcUrl(v);
  const im = el('img', { className: 'vtrImg', src: v.url, alt: titleOf(it), draggable: false, decoding: 'async' });
  im.addEventListener('load', () => { if (v.dead) return; done(v); if (v === V) apply(); }, { once: true });
  im.addEventListener('error', () => { if (v.dead) return; if (local(it)) toPanel(v); else failView(v, 'Görsel yüklenemedi.', it.url); }, { once: true });
  imgEvents(im); v.img = v.xf = im;
  v.node.append(im);
}
function bareAV(v) {
  const it = v.it, video = v.kind === 'video'; v.url = srcUrl(v);
  const m = el(video ? 'video' : 'audio', { className: video ? 'vtrVid' : 'vtrAudEl', src: v.url, controls: true, autoplay: true, preload: 'auto' });
  if (video) m.playsInline = true;
  m.addEventListener('loadedmetadata', () => { if (v.dead) return; done(v); if (v === V) apply(); }, { once: true });
  m.addEventListener('error', () => { if (v.dead || !v.media) return; if (local(it)) toPanel(v); else failView(v, 'Bu medya oynatılamadı.', it.url); }, { once: true });
  m.addEventListener('play', mark); m.addEventListener('pause', mark); m.addEventListener('ended', mark);
  m.addEventListener('click', (e) => e.stopPropagation());
  v.media = m;
  if (video) { v.xf = m; v.node.append(m); }
  else { v.card = el('div', { className: 'vtrAud' }, el('span', { className: 'vtrDisc', innerHTML: I.aud }), el('b', { textContent: titleOf(it) }), m); v.node.append(v.card); }
  /* açan dokunuş oynatma izni verir; izin yoksa (ör. sessiz açılış kuralı) sessiz başlar, ses düğmesi açılır */
  m.play?.().catch(() => { if (v.dead || v.media !== m) return; m.muted = true; m.play().catch(() => {}); });
}
async function panel(v) {
  v.wantPanel = false;
  const it = v.it, host = el('div', { className: 'vtrDoc' });
  v.doc = host; v.node.replaceChildren(host);
  if (v === V && FS) FS.stage.classList.add('loading');
  try {
    const P = await import('./preview.js');
    const ctl = await P.mount(host, it.blob ? { blob: it.blob, name: it.name || titleOf(it) } : { url: it.url, name: it.name || '' }, { fill: true });
    if (v.dead) { ctl.dispose(); return; }
    v.ctl = ctl;
    if (info) host.querySelector('details.pvInfo')?.setAttribute('open', '');
  } catch (e) {
    if (v.dead) return;
    host.replaceChildren(el('div', { className: 'vtrFail' }, el('p', { textContent: `Önizleme açılamadı: ${e?.message || e}` })));
  }
  done(v); refresh(v);
}
function failView(v, text, href) {
  v.img = v.xf = v.media = v.card = null; v.panel = false;
  v.node.replaceChildren(el('div', { className: 'vtrFail' }, el('p', { textContent: text }),
    href ? el('a', { className: 'vtrFailA', href, target: '_blank', rel: 'noopener noreferrer', textContent: 'Yeni sekmede aç', onclick: (e) => e.stopPropagation() }) : null));
  done(v); refresh(v);
}
function dispose(v) {
  if (!v) return; v.dead = true;
  const m = v.media; if (m) { try { m.pause(); } catch {} m.removeAttribute('src'); try { m.load(); } catch {} m.remove(); }
  try { v.ctl?.dispose(); } catch {}
  v.card?.remove(); v.node.remove();
  for (const u of v.urls) URL.revokeObjectURL(u);
  if (V === v) V = null;
}
const sameItem = (a, b) => a === b || (!!a?.key && a.key === b?.key);
function present() {
  if (V && V.idx === idx && sameItem(V.it, items[idx])) items[idx] = V.it; /* aynı dosya yeniden açıldı: oynatma sürer */
  else { dispose(V); V = newView(); }
  const v = V;
  if (mode === 'fs') {
    const fs = ensureFs();
    if (v.card) { if (v.card.parentNode !== v.node) v.node.append(v.card); }
    else if (v.media && v.media.parentNode !== v.node) v.node.append(v.media);
    if (v.node.parentNode !== fs.stage) fs.stage.replaceChildren(v.node, el('span', { className: 'vtrSpin', 'aria-hidden': 'true' }));
    fs.stage.classList.toggle('loading', !v.loaded);
    if (v.wantPanel) panel(v);
    const many = items.length > 1; fs.prev.hidden = !many; fs.next.hidden = !many;
    fs.root.dataset.index = String(idx);
    clearTimeout(noteT);
    tools(); counter(); apply();
  } else if (mode === 'fl') flFill(v);
  mark();
}
function go(d) {
  if (items.length <= 1) return;
  idx = (idx + d + items.length) % items.length;
  zoom = 1; rot = 0; pan = { x: 0, y: 0 };
  present();
}
function toggleInfo() {
  if (!V || !local(V.it)) return;
  info = !info;
  if (!BARE.has(V.kind) && V.doc) { const d = V.doc.querySelector('details.pvInfo'); if (d) d.open = info; tools(); return; }
  zoom = 1; rot = 0; pan = { x: 0, y: 0 };
  dispose(V); present();
}

/* İndir: dosya eldeyse gerçek adıyla indirir; başka siteden gelen görsel önce alınır, site izin vermezse Saved'deki gibi yeni sekmede açılır */
async function download() {
  const it = items[idx]; if (!it) return;
  const name = it.name ? it.name.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) : (it.title || 'gorsel').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60) + (kindOf(it) === 'image' ? '.jpg' : '');
  const save = (href, nm) => { const a = el('a', { href, download: nm, rel: 'noopener noreferrer' }); if (!nm) a.target = '_blank'; document.body.append(a); a.click(); a.remove(); };
  if (local(it)) {
    const b = await blobOf(it);
    if (b) { const u = URL.createObjectURL(b); save(u, name); setTimeout(() => URL.revokeObjectURL(u), 30000); note('İndiriliyor: ' + name); return; }
    if (it.get || !it.url) { note('Dosya bu cihazda bulunamadı', 2500); return; }
  }
  try {
    const r = await fetch(it.url, { mode: 'cors', credentials: 'omit' });
    if (!r.ok) throw new Error(String(r.status));
    const u = URL.createObjectURL(await r.blob());
    save(u, name); setTimeout(() => URL.revokeObjectURL(u), 30000);
    note('İndiriliyor: ' + name);
  } catch {
    save(it.url, '');
    note('Doğrudan indirilemedi; yeni sekmede açıldı', 2500);
  }
}
async function writeText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch {
    try { const x = el('textarea', { value: t }); x.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; (FS?.root || document.body).append(x); x.select(); const ok = document.execCommand('copy'); x.remove(); return ok; } catch { return false; }
  }
}
/* panoya yalnız PNG konabiliyor: başka biçim önce PNG'ye çizilir */
async function toPng(b) {
  if (!b) throw new Error('dosya yok');
  if (b.type === 'image/png') return b;
  const u = URL.createObjectURL(b);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth || 512; c.height = im.naturalHeight || 512;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const p = await new Promise((r) => c.toBlob(r, 'image/png')); if (!p) throw new Error('PNG yapılamadı'); return p;
  } finally { URL.revokeObjectURL(u); }
}
async function copyIt() {
  const it = items[idx]; if (!it || !FS || !V) return;
  const ck = copyKind(it, V.kind); if (!ck) return;
  const what = { link: 'Bağlantı', image: 'Görsel', text: 'Metin' }[ck];
  let ok = false;
  try {
    if (ck === 'link') ok = await writeText(linkOf(it));
    else if (ck === 'text') { const b = await blobOf(it); ok = !!b && await writeText(await b.text()); }
    /* görsel: Safari'de kullanıcı dokunuşunun izni sürsün diye pano öğesine söz (Promise) verilir */
    else { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobOf(it).then(toPng) })]); ok = true; }
  } catch { ok = false; }
  if (!FS || items[idx] !== it) return;
  clearTimeout(copyT);
  FS.cp.classList.toggle('on', ok); FS.cp.title = ok ? 'Kopyalandı!' : 'Kopyalanamadı';
  note(ok ? `${what} kopyalandı` : `${what} kopyalanamadı`);
  copyT = setTimeout(() => { if (!FS) return; FS.cp.classList.remove('on'); FS.cp.title = CT[ck]; }, 2000);
}
function toggleFull() {
  try {
    if (!document.fullscreenElement) { ownFull = true; document.documentElement.requestFullscreen?.().catch(() => { ownFull = false; }); }
    else { ownFull = false; document.exitFullscreen?.().catch(() => {}); }
  } catch {}
}
/* vitrin kapanınca / küçülünce yalnız kendi açtığı tam ekrandan çıkar; kişi tarayıcıyı zaten tam ekranda kullanıyorsa dokunmaz */
function leaveFull() { if (ownFull && document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); ownFull = false; }
/* tarayıcı tam ekrana geçince sayfa en üst katmana çıkar; vitrin yeniden en üste alınır */
document.addEventListener('fullscreenchange', () => { if (mode === 'fs' && FS) popShow(FS.root); else if (mode === 'fl' && FL) popShow(FL.box); });
addEventListener('resize', () => { if (mode === 'fs') apply(); });

/* ---------- kayan pencere ---------- */
function ensureFl() {
  if (FL) return FL;
  const prev = btn('vtrFlBtn', 'Önceki', 'Önceki', I.prev, () => go(-1));
  const next = btn('vtrFlBtn', 'Sonraki', 'Sonraki', I.next, () => go(1));
  const full = btn('vtrFlBtn', 'Tam ekrana büyüt', 'Tam ekrana büyüt', I.full, () => expand());
  const x = btn('vtrFlBtn vtrFlX', 'Kapat', 'Kayan pencereyi kapat', I.x, () => close());
  const grip = el('div', { className: 'vtrGrip', title: 'Sürükleyerek taşı' }, el('i'));
  const media = el('div', { className: 'vtrFlMedia', title: 'Tam ekrana büyüt' });
  const box = el('div', { className: 'vtrFl', id: 'vtrFl', role: 'region', 'aria-label': 'Kayan medya penceresi', tabIndex: -1, hidden: true },
    media, grip, el('div', { className: 'vtrFlBar' }, prev, next, full, x));
  if (top) box.setAttribute('popover', 'manual');
  /* videoya / sese dokunmak oynatıcıyı kullanır, büyütmez */
  media.addEventListener('click', (e) => { if (e.target.closest('video,audio')) return; expand(); });
  document.body.append(box);
  drag(grip, box);
  addEventListener('resize', () => { if (mode === 'fl') clamp(box); });
  FL = { box, media, prev, next }; return FL;
}
function flFill(v) {
  const fl = ensureFl();
  fl.box.classList.remove('fail'); fl.box.dataset.index = String(idx); fl.box.dataset.kind = v.kind;
  fl.prev.hidden = fl.next.hidden = items.length <= 1;
  if (v.media && !v.panel) { fl.media.replaceChildren(v.card || v.media); return; }
  if (v.kind === 'image' && !v.panel && v.url) {
    const im = el('img', { className: 'vtrFlImg', src: v.url, alt: titleOf(v.it), draggable: false, decoding: 'async' });
    im.addEventListener('error', () => fl.box.classList.add('fail'), { once: true });
    fl.media.replaceChildren(im, el('span', { className: 'vtrFlFail', textContent: 'Görsel yüklenemedi.' }));
    return;
  }
  fl.media.replaceChildren(el('div', { className: 'vtrFlDoc' },
    el('span', { className: 'vtrFlExt', textContent: (ext(v.it.name) || KL[v.kind]).slice(0, 4).toUpperCase() }),
    el('b', { textContent: titleOf(v.it) }), el('small', { textContent: `${KL[v.kind]} · büyütmek için dokun` })));
}
function setPos(b, right, bottom) { b.style.right = Math.round(right) + 'px'; b.style.bottom = Math.round(bottom) + 'px'; }
function clamp(b) {
  if (b.hidden) return; const r = b.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  setPos(b, Math.max(8, Math.min(W - r.width - 8, W - r.right)), Math.max(8, Math.min(H - r.height - 8, H - r.bottom)));
}
function drag(grip, box) {
  let d = null;
  grip.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const r = box.getBoundingClientRect();
    d = { x: e.clientX, y: e.clientY, right: innerWidth - r.right, bottom: innerHeight - r.bottom, id: e.pointerId, nr: null, nb: null };
    try { grip.setPointerCapture(e.pointerId); } catch {}
    box.classList.add('drag');
  });
  grip.addEventListener('pointermove', (e) => {
    if (!d || e.pointerId !== d.id) return;
    const w = box.offsetWidth, h = box.offsetHeight;
    d.nr = Math.max(8, Math.min(innerWidth - w - 8, d.right - (e.clientX - d.x)));
    d.nb = Math.max(8, Math.min(innerHeight - h - 8, d.bottom - (e.clientY - d.y)));
    setPos(box, d.nr, d.nb);
  });
  const up = (e) => {
    if (!d || e.pointerId !== d.id) return;
    if (d.nr != null) { try { localStorage.setItem(POS, JSON.stringify({ right: d.nr, bottom: d.nb })); } catch {} }
    d = null; box.classList.remove('drag');
  };
  grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
}
function place(box) {
  let p = null; try { p = JSON.parse(localStorage.getItem(POS)); } catch {}
  if (p && typeof p.right === 'number' && typeof p.bottom === 'number') setPos(box, p.right, p.bottom);
  else {
    box.style.right = ''; box.style.bottom = '';
    /* sohbetteki kayan oynatıcı açıksa onun soluna yerleş, üst üste binmesin */
    const pf = document.getElementById('cpFl');
    if (pf && !pf.hidden) { const b = pf.getBoundingClientRect(), mine = box.getBoundingClientRect(); setPos(box, innerWidth - b.left + 12, innerHeight - b.bottom); if (innerWidth - b.left + 12 + mine.width + 8 > innerWidth) setPos(box, innerWidth - b.right, innerHeight - b.top + 12); }
  }
  requestAnimationFrame(() => clamp(box));
}

/* ---------- aç / kapat ---------- */
function lock(on) { document.documentElement.classList.toggle('vtrOpen', on); }
/* oynayan ses / videonun kartında "Oynatılıyor" yazar */
export function mark() {
  const m = mode && V && !V.panel ? V.media : null, k = m && !m.paused && !m.ended ? V.it.key : '';
  document.querySelectorAll('[data-vtr-key]').forEach((c) => c.classList.toggle('vtrNow', !!k && c.dataset.vtrKey === k));
}
function float() {
  if (!items.length) return;
  /* ayrıntılar paneli küçük pencereye sığmaz: kayan pencerede dosyanın kendisi oynar */
  if (info) { info = false; if (V && BARE.has(V.kind)) dispose(V); }
  if (FS) popHide(FS.root);
  lock(false);
  mode = 'fl';
  const fl = ensureFl(); present(); popShow(fl.box); place(fl.box);
  leaveFull();
  setTimeout(() => fl.box.querySelector('.vtrFlBtn:last-child')?.focus({ preventScroll: true }), 30);
}
function expand() {
  if (!items.length) return;
  if (FL) popHide(FL.box);
  mode = 'fs'; zoom = 1; rot = 0; pan = { x: 0, y: 0 };
  const fs = ensureFs(); popShow(fs.root); present(); lock(true);
  setTimeout(() => fs.root.focus({ preventScroll: true }), 30);
}
/** list: [{ url | blob | get, name, title, kind?, label?, key?, missing? }], i: başlangıç sırası.
    get: dosyayı sonradan getiren işlev (ör. sohbet eki IndexedDB'de). { floating } kayan pencerede, { info } ayrıntılarla açar. */
export function open(list, i = 0, { floating = false, info: withInfo = false } = {}) {
  const next = (list || []).filter((x) => x && (x.url || x.blob || x.get));
  if (!next.length) return;
  const at = Math.max(0, Math.min(next.length - 1, i | 0));
  if (!(V && sameItem(V.it, next[at]) && !withInfo && !info)) { dispose(V); V = null; }
  items = next; idx = at; info = !!withInfo;
  if (V) V.idx = idx;
  if (!mode) lastFocus = document.activeElement;
  if (floating) float(); else expand();
}
export function close() {
  if (!mode) return;
  mode = null; info = false; clearTimeout(copyT); clearTimeout(noteT);
  dispose(V);
  if (FS) { popHide(FS.root); FS.stage.replaceChildren(); }
  if (FL) { popHide(FL.box); FL.media.replaceChildren(); }
  lock(false);
  leaveFull();
  mark();
  const f = lastFocus; lastFocus = null;
  if (f && document.contains(f)) { try { f.focus({ preventScroll: true }); } catch {} }
}
/* nav.js geri / Esc buraya sorar: tam ekrandaki görsel ve dosya kapanır, oynayan ses / video kayan pencereye küçülür */
export function back() {
  if (mode !== 'fs') return false;
  const m = V && !V.panel ? V.media : null;
  if (m && !m.paused && !m.ended) float(); else close();
  return true;
}

/* window'da ve yakalama evresinde dinlenir: nav.js'in ok tuşu gezintisinden (document, yakalama) önce çalışır,
   yoksa oklar odağı vitrinin arkasındaki sayfaya taşır ve sayfa kayar */
addEventListener('keydown', (e) => {
  if (!mode || e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode === 'fl') {
    /* kayan pencere açıkken sayfa kullanılır: yalnız odak pencerenin içindeyse Esc kapatır */
    if (e.key === 'Escape' && FL && FL.box.contains(document.activeElement)) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
    return;
  }
  const k = e.key, K = k.toLowerCase();
  const run = (f) => { e.preventDefault(); e.stopImmediatePropagation(); f(); };
  /* tam ekran açıkken arkadaki sayfanın kısayolları (h, d, m, / …) çalışmasın; Enter / Boşluk düğmeye basar */
  e.stopImmediatePropagation();
  if (k === 'Escape') { run(back); return; }
  if (k === 'Tab' && FS) {
    /* odak vitrinin içinde dolaşsın */
    const f = [...FS.root.querySelectorAll('button:not([hidden]):not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea,summary,video[controls],audio[controls],[tabindex]:not([tabindex="-1"])')]
      .filter((b) => b.getClientRects().length > 0); /* sabit konumlu düğmelerde offsetParent boş olur */
    if (!f.length) return;
    const a = document.activeElement, i = f.indexOf(a);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
    return;
  }
  /* PDF parolası gibi bir alana yazılırken harfler kısayol olmaz */
  if (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable="true"],[contenteditable=""]')) return;
  if (k === 'Backspace') run(back);
  else if (k === 'ArrowLeft') run(() => go(-1));
  else if (k === 'ArrowRight') run(() => go(1));
  else if (K === 'z') run(() => setZoom(zoom > 1 ? 1 : ZTAP));
  else if (k === '+' || k === '=') run(() => zoomBy(ZSTEP));
  else if (k === '-' || k === '_') run(() => zoomBy(-ZSTEP));
  else if (K === 'r') run(() => rotate(90));
  else if (K === 'l') run(() => rotate(-90));
  else if (K === 'f') run(toggleFull);
  else if (K === 'i') run(toggleInfo);
  else if (k === ' ' && e.target === FS?.root && V?.media && !V.panel) run(() => (V.media.paused ? V.media.play().catch(() => {}) : V.media.pause()));
}, true);

window.classVitrin = {
  open, close, back, mark, kindOf,
  state: () => ({ open: !!mode, mode, index: idx, count: items.length, zoom, rot: nrot(), pan: { ...pan }, url: items[idx]?.url || '', kind: V?.kind || (items[idx] ? kindOf(items[idx]) : null), panel: !!V?.panel, info, key: items[idx]?.key || '', name: items[idx] ? titleOf(items[idx]) : '' }),
};
