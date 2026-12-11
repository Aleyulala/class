/* Medya vitrini: ana sayfa slaytındaki fotoğrafların tam ekran görünümü.
   Saved'deki UniversalMediaModal ile aynı düğmeler ve kısayollar:
   sağ üstte Uzaklaştır (-), Yakınlaştır (+), Sola / Sağa döndür (L / R), İndir, Bağlantıyı kopyala, Kayan pencere, Tam ekran (F);
   iki yanda Önceki / Sonraki (← →); altta "N / 10 • Fotoğraf — başlık" sayacı ve #Medya çubuğu (Kapat, Esc).
   Resme dokununca 1× ↔ 1,8× büyür (Z de aynısını yapar); büyükken sürüklenerek gezilir.
   Kayan pencere sayfanın köşesinde durur, üst şeridinden sürüklenir; Önceki, Sonraki, Tam ekrana büyüt ve Kapat düğmeleri vardır.
   Class'ta ek olarak: telefonda yana kaydırınca önceki / sonraki fotoğraf; İndir dosyayı gerçekten indirmeyi dener,
   olmazsa (site izin vermezse) Saved'deki gibi yeni sekmede açar; bağlantı kopyalanınca sayaçta "Bağlantı kopyalandı" yazar. */
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null || v === false) continue; if (n.includes('-')) e.setAttribute(n, v === true ? '' : v); else e[n] = v; } e.append(...k.filter((x) => x != null && x !== false)); return e; };
const sv = (d, n = 18, w = 2) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  zout: sv('<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M8 11h6"/>'),
  zin: sv('<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/>'),
  rl: sv('<path d="M3 12a9 9 0 1 0 9-9c-2.52 0-4.93 1-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
  rr: sv('<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>'),
  dl: sv('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>'),
  link: sv('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
  pip: sv('<rect x="3" y="4" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="5" rx="1"/>'),
  full: sv('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
  prev: sv('<path d="M15 18l-6-6 6-6"/>', 20, 2.2),
  next: sv('<path d="M9 18l6-6-6-6"/>', 20, 2.2),
  x: sv('<path d="M18 6 6 18M6 6l12 12"/>'),
};
const top = 'showPopover' in HTMLElement.prototype;
const POS = 'class-vtr-pos';
const ZMIN = 1, ZMAX = 3.5, ZSTEP = 0.35, ZTAP = 1.8;
const r2 = (n) => Math.round(n * 100) / 100;

let items = [], idx = 0, zoom = 1, rot = 0, pan = { x: 0, y: 0 }, mode = null; /* mode: null | 'fs' | 'fl' */
let FS = null, FL = null, lastFocus = null, copyT = 0, img = null, flImg = null, ownFull = false; /* ownFull: tarayıcı tam ekranını vitrin mi açtı */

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
  const dl = btn('vtrTool', 'İndir', 'İndir', I.dl, () => download());
  const cp = btn('vtrTool', 'Bağlantıyı Kopyala', 'Bağlantıyı Kopyala', I.link, () => copyLink());
  const pip = btn('vtrTool', 'Kayan Pencere', 'Kayan Pencere', I.pip, () => float());
  const full = btn('vtrTool', 'Tam Ekran (F)', 'Tam Ekran', I.full, () => toggleFull());
  const prev = btn('vtrNav vtrPrev', 'Önceki (Sol Ok)', 'Önceki', I.prev, () => go(-1));
  const next = btn('vtrNav vtrNext', 'Sonraki (Sağ Ok)', 'Sonraki', I.next, () => go(1));
  const x = btn('vtrClose', 'Kapat (Esc)', 'Kapat (Esc)', I.x, () => close());
  const stage = el('div', { className: 'vtrStage' });
  const count = el('div', { className: 'vtrCount', 'aria-live': 'polite' });
  const root = el('div', { className: 'vtr', id: 'vtr', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Medya Vitrini', tabIndex: -1, hidden: true },
    stage,
    el('div', { className: 'vtrBar', role: 'toolbar', 'aria-label': 'Fotoğraf araçları' }, zout, zin, rl, rr, dl, cp, pip, full),
    prev, next, count,
    el('div', { className: 'vtrFoot' }, el('span', { className: 'vtrFootT', textContent: '#Medya' }), x));
  if (top) root.setAttribute('popover', 'manual');
  /* boş alana dokununca kapanır (Saved'de de öyle) */
  root.addEventListener('click', (e) => { if (e.target === root || e.target === stage) close(); });
  document.body.append(root);
  FS = { root, stage, count, zout, zin, cp, prev, next }; return FS;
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
function apply() {
  if (FS) {
    FS.zout.disabled = zoom <= 1;
    FS.root.dataset.zoom = String(zoom); FS.root.dataset.rot = String(((rot % 360) + 360) % 360);
  }
  if (!img) return;
  img.style.transform = `scale(${zoom}) rotate(${rot}deg) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`;
  img.style.touchAction = zoom > 1 ? 'none' : 'pan-y pinch-zoom';
  img.classList.toggle('zoomed', zoom > 1);
}
function setZoom(z) { zoom = r2(Math.max(ZMIN, Math.min(ZMAX, z))); if (zoom <= 1) pan = { x: 0, y: 0 }; apply(); }
const zoomBy = (d) => setZoom(zoom + d);
function rotate(d) { rot += d; apply(); }

function counter(note) {
  if (!FS) return;
  const it = items[idx]; if (!it) return;
  FS.count.textContent = note || `${idx + 1} / ${items.length} • Fotoğraf — ${it.title || 'Görsel'}`;
  FS.count.classList.toggle('note', !!note);
}
function render() {
  const it = items[idx]; if (!it) return;
  if (mode === 'fs') {
    const fs = ensureFs();
    fs.stage.replaceChildren();
    fs.stage.classList.add('loading');
    img = el('img', { className: 'vtrImg', src: it.url, alt: it.title || 'Görsel', draggable: false, decoding: 'async' });
    img.addEventListener('load', () => fs.stage.classList.remove('loading'), { once: true });
    img.addEventListener('error', () => {
      fs.stage.classList.remove('loading'); img = null;
      fs.stage.replaceChildren(el('div', { className: 'vtrFail' }, el('p', { textContent: 'Görsel yüklenemedi.' }),
        el('a', { className: 'vtrFailA', href: it.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Yeni sekmede aç', onclick: (e) => e.stopPropagation() })));
    }, { once: true });
    imgEvents(img);
    fs.stage.append(img, el('span', { className: 'vtrSpin', 'aria-hidden': 'true' }));
    const many = items.length > 1; fs.prev.hidden = !many; fs.next.hidden = !many;
    fs.root.dataset.index = String(idx);
    clearTimeout(copyT); fs.cp.classList.remove('on'); fs.cp.title = 'Bağlantıyı Kopyala';
    counter(); apply();
  } else if (mode === 'fl') {
    const fl = ensureFl();
    flImg = el('img', { className: 'vtrFlImg', src: it.url, alt: it.title || 'Görsel', draggable: false, decoding: 'async' });
    flImg.addEventListener('error', () => { fl.box.classList.add('fail'); }, { once: true });
    fl.box.classList.remove('fail');
    fl.media.replaceChildren(flImg, el('span', { className: 'vtrFlFail', textContent: 'Görsel yüklenemedi.' }));
    fl.prev.hidden = fl.next.hidden = items.length <= 1;
    fl.box.dataset.index = String(idx);
  }
}
function go(d) {
  if (items.length <= 1) return;
  idx = (idx + d + items.length) % items.length;
  zoom = 1; rot = 0; pan = { x: 0, y: 0 };
  render();
}

/* İndir: önce dosyayı alıp gerçekten indirir; site izin vermezse Saved'deki gibi yeni sekmede açar */
async function download() {
  const it = items[idx]; if (!it) return;
  const name = (it.title || 'gorsel').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60) + '.jpg';
  const save = (href, nm) => { const a = el('a', { href, download: nm, rel: 'noopener noreferrer' }); if (!nm) a.target = '_blank'; document.body.append(a); a.click(); a.remove(); };
  try {
    const r = await fetch(it.url, { mode: 'cors', credentials: 'omit' });
    if (!r.ok) throw new Error(String(r.status));
    const u = URL.createObjectURL(await r.blob());
    save(u, name); setTimeout(() => URL.revokeObjectURL(u), 30000);
    counter('İndiriliyor: ' + name); setTimeout(() => counter(), 2000);
  } catch {
    save(it.url, '');
    counter('Doğrudan indirilemedi; yeni sekmede açıldı'); setTimeout(() => counter(), 2500);
  }
}
async function copyLink() {
  const it = items[idx]; if (!it || !FS) return;
  let ok = false;
  try { await navigator.clipboard.writeText(it.url); ok = true; } catch {
    try { const t = el('textarea', { value: it.url }); t.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; FS.root.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch {}
  }
  clearTimeout(copyT);
  FS.cp.classList.toggle('on', ok); FS.cp.title = ok ? 'Kopyalandı!' : 'Kopyalanamadı';
  counter(ok ? 'Bağlantı kopyalandı' : 'Bağlantı kopyalanamadı');
  copyT = setTimeout(() => { FS.cp.classList.remove('on'); FS.cp.title = 'Bağlantıyı Kopyala'; counter(); }, 2000);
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

/* ---------- kayan pencere ---------- */
function ensureFl() {
  if (FL) return FL;
  const prev = btn('vtrFlBtn', 'Önceki', 'Önceki', I.prev, () => go(-1));
  const next = btn('vtrFlBtn', 'Sonraki', 'Sonraki', I.next, () => go(1));
  const full = btn('vtrFlBtn', 'Tam ekrana büyüt', 'Tam ekrana büyüt', I.full, () => expand());
  const x = btn('vtrFlBtn vtrFlX', 'Kapat', 'Kayan pencereyi kapat', I.x, () => close());
  const grip = el('div', { className: 'vtrGrip', title: 'Sürükleyerek taşı' }, el('i'));
  const media = el('div', { className: 'vtrFlMedia', title: 'Tam ekrana büyüt' });
  const box = el('div', { className: 'vtrFl', id: 'vtrFl', role: 'region', 'aria-label': 'Kayan fotoğraf penceresi', tabIndex: -1, hidden: true },
    media, grip, el('div', { className: 'vtrFlBar' }, prev, next, full, x));
  if (top) box.setAttribute('popover', 'manual');
  media.addEventListener('click', () => expand());
  document.body.append(box);
  drag(grip, box);
  addEventListener('resize', () => { if (mode === 'fl') clamp(box); });
  FL = { box, media, prev, next }; return FL;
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
function float() {
  if (!items.length) return;
  if (FS) popHide(FS.root);
  lock(false);
  mode = 'fl'; img = null;
  const fl = ensureFl(); render(); popShow(fl.box); place(fl.box);
  leaveFull();
  setTimeout(() => fl.box.querySelector('.vtrFlBtn:last-child')?.focus({ preventScroll: true }), 30);
}
function expand() {
  if (!items.length) return;
  if (FL) popHide(FL.box);
  mode = 'fs'; zoom = 1; rot = 0; pan = { x: 0, y: 0 };
  const fs = ensureFs(); render(); popShow(fs.root); lock(true);
  setTimeout(() => fs.root.focus({ preventScroll: true }), 30);
}
/** items: [{ url, title }], i: başlangıç sırası */
export function open(list, i = 0, { floating = false } = {}) {
  items = (list || []).filter((x) => x && x.url); if (!items.length) return;
  idx = Math.max(0, Math.min(items.length - 1, i | 0));
  if (!mode) lastFocus = document.activeElement;
  if (floating) float(); else expand();
}
export function close() {
  if (!mode) return;
  mode = null; img = null; flImg = null; clearTimeout(copyT);
  if (FS) { popHide(FS.root); FS.stage.replaceChildren(); }
  if (FL) { popHide(FL.box); FL.media.replaceChildren(); }
  lock(false);
  leaveFull();
  const f = lastFocus; lastFocus = null;
  if (f && document.contains(f)) { try { f.focus({ preventScroll: true }); } catch {} }
}
/* nav.js geri / Esc buraya sorar: tam ekran açıksa kapanır */
export function back() { if (mode !== 'fs') return false; close(); return true; }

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
  if (k === 'Escape' || k === 'Backspace') run(close);
  else if (k === 'ArrowLeft') run(() => go(-1));
  else if (k === 'ArrowRight') run(() => go(1));
  else if (K === 'z') run(() => setZoom(zoom > 1 ? 1 : ZTAP));
  else if (k === '+' || k === '=') run(() => zoomBy(ZSTEP));
  else if (k === '-' || k === '_') run(() => zoomBy(-ZSTEP));
  else if (K === 'r') run(() => rotate(90));
  else if (K === 'l') run(() => rotate(-90));
  else if (K === 'f') run(toggleFull);
  else if (k === 'Tab' && FS) {
    /* odak vitrinin içinde dolaşsın */
    const f = [...FS.root.querySelectorAll('button:not([hidden]):not(:disabled),a[href]')].filter((b) => b.getClientRects().length > 0); /* sabit konumlu düğmelerde offsetParent boş olur */
    if (!f.length) return;
    const a = document.activeElement, i = f.indexOf(a);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
  }
}, true);

window.classVitrin = {
  open, close, back,
  state: () => ({ open: !!mode, mode, index: idx, count: items.length, zoom, rot: ((rot % 360) + 360) % 360, pan: { ...pan }, url: items[idx]?.url || '' }),
};
