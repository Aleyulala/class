/* Alttan açılan bütün pencerelerin ortak çekme davranışı (menüler, Görünüm, Kaynaklar sayfası, Ayarlar, Ara, Model…):
   - pencerenin herhangi bir yerinde parmak yukarı gidince tam ekran olur; içerik kendi içinde kaymaya devam eder
   - aşağı çekince (tutamaç, başlık ya da en üstteki içerik) önce eski boyuna döner, bir daha çekince kapanır
   - tutamaca dokunmak / Enter tam ekranı açar ve kapatır; fareyle tutamaç ve başlık sürüklenir
   Esc, Geri ve dışarı dokunmak pencerenin kendi işidir: doğrudan kapatır. */
import { phone } from './ekran.js';
export const alwaysSheet = () => true;

const HEAD = '.cGrip, .fsGrip, .hsGrip, .cHead, .popH, .fsBar, [data-drag]'; /* touch-action:none (style.css): buradan sürükleme işaretçiyle izlenir */
const UP = 28, EASE = 'cubic-bezier(.2,.8,.2,1)';
const still = () => document.documentElement.classList.contains('noMotion') || matchMedia('(prefers-reduced-motion:reduce)').matches;

/** m: alttan açılan pencere, grip: tutamacı, close: kapatan iş. on: o an alttan pencere mi. slide: kapanış hareketini pencerenin kendi stili mi yapar.
    Dönüş: { reset } — pencere yeniden kullanılacaksa eski boyuna döndürür (dialog kapanınca kendiliğinden). */
export function pullSheet(m, { grip, close, on = () => true, slide = false }) {
  let full = false, anim = null, gone = 0;
  const mark = () => { const t = full ? 'Küçült' : 'Tam ekran yap'; grip.title = t; grip.setAttribute('aria-label', t); grip.setAttribute('aria-expanded', String(full)); };
  const top = () => m.getBoundingClientRect().top;
  const inside = (p) => { const r = m.getBoundingClientRect(); return p.clientX >= r.left && p.clientX <= r.right && p.clientY >= r.top && p.clientY <= r.bottom; }; /* dialog'un karartması da dialog'un kendisidir */
  const rest = () => { anim?.cancel(); anim = null; m.style.transform = ''; m.classList.toggle('tam', full); }; /* yarıda kesilen küçülme de gerçek boyuna oturur */
  const move = (from, to, done) => {
    const end = () => { rest(); m.style.transition = ''; done?.(); dispatchEvent(new Event('class-sheet')); }; /* nav.js: odak noktası öğeyle gelsin */
    if (still() || !m.animate || Math.abs(from - to) < 1) { end(); return; }
    m.style.transition = 'none';
    anim = m.animate([{ transform: `translate3d(0,${from}px,0)` }, { transform: `translate3d(0,${to}px,0)` }], { duration: 180, easing: EASE, fill: 'forwards' });
    anim.onfinish = end;
  };
  /* boy hep yerleşimle değişir, hareketi yalnız kaydırma (transform) yapar: yavaş telefonda da takılmaz */
  const size = (v) => {
    if (v === full) return;
    const t0 = top(); full = v; mark();
    m.classList.add('held'); m.style.transition = 'none'; rest();
    const t1 = top();
    if (v || t0 > t1) { move(t0 - t1, 0); return; }
    m.classList.add('tam'); const t2 = top(); move(t0 - t2, t1 - t2);
  };
  const shut = (dy) => {
    if (slide) { m.style.transition = ''; m.style.transform = ''; close(); return; }
    move(dy, m.offsetHeight + 24, () => { if (m.isConnected) close(); });
  };
  const reset = () => { full = false; rest(); m.classList.remove('held'); m.style.transition = ''; mark(); };

  /* bir çekme: yukarı UP kadar gidince büyür; aşağıda pencere parmağı izler */
  const begin = (y) => ({ y, t: performance.now(), dy: 0, held: false, done: false });
  const drag = (k, y) => {
    if (k.done) return true;
    const dy = y - k.y;
    if (dy <= -UP && !full) { k.done = true; size(true); return true; }
    if (!k.held && dy < 5) return false;
    if (!k.held) { k.held = true; rest(); m.classList.add('held'); m.style.transition = 'none'; }
    k.dy = Math.max(0, dy); m.style.transform = `translate3d(0,${k.dy}px,0)`; return true;
  };
  const drop = (k, ok) => {
    if (!k.done && !k.held) return;
    gone = Date.now(); if (k.done) return;
    const fast = k.dy / Math.max(1, performance.now() - k.t) > 0.5 && k.dy > 30;
    if (!ok || !(fast || k.dy > Math.min(140, m.offsetHeight * 0.25))) { move(k.dy, 0); return; }
    if (full) size(false); else shut(k.dy);
  };

  let busy = false;
  m.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || busy || !on()) return;
    const t = e.target, head = t.closest?.(HEAD);
    if (!(head && m.contains(head)) && !(t === m && e.pointerType === 'mouse' && inside(e))) return;
    if (t.closest('button:not(.fsGrip,.hsGrip), a, input, select, textarea')) return;
    const id = e.pointerId, k = begin(e.clientY); busy = true;
    const mv = (v) => { if (v.pointerId === id && drag(k, v.clientY) && v.cancelable) v.preventDefault(); };
    const up = (v) => { if (v.pointerId !== id) return; busy = false; for (const n of ['pointerup', 'pointercancel']) removeEventListener(n, up, true); removeEventListener('pointermove', mv, true); drop(k, v.type === 'pointerup'); };
    addEventListener('pointermove', mv, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, up, true);
  });

  /* içerikten: yukarı kaydırma engellenmez; aşağı çekme yalnız içerik en üstteyken pencereyi oynatır */
  const own = (t) => { const y = t.closest('textarea'); if (y && y.scrollHeight > y.clientHeight + 2) return true; /* boş ya da kısa yazı kutusu kaymaz: parmak pencereyi büyütebilir */ if (t.closest('select,canvas,input[type=range],[contenteditable="true"]')) return true; for (let n = t; n && n !== m; n = n.parentElement) if (/none|pan-x/.test(getComputedStyle(n).touchAction)) return true; return false; };
  const atTop = (t) => { for (let n = t; n; n = n === m ? null : n.parentElement) if (n.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return false; return true; };
  let k = null;
  m.addEventListener('touchstart', (e) => {
    if (k?.held) drop(k, false);
    k = null; const t = e.target, p = e.touches[0];
    if (e.touches.length > 1 || !on() || !t.closest || !inside(p) || own(t)) return;
    k = Object.assign(begin(p.clientY), { x: p.clientX, dir: 0, pull: !t.closest('input,textarea') && atTop(t), t0: t });
    const son = (v) => { for (const n of ['touchend', 'touchcancel']) t.removeEventListener(n, son); if (!m.contains(t)) lift(v); }; /* parmağın altındaki satır yeniden çizilince olaylar pencereye ulaşmaz: pencere yarıda kalmasın */
    for (const n of ['touchend', 'touchcancel']) t.addEventListener(n, son);
  }, { passive: true });
  m.addEventListener('touchmove', (e) => {
    if (!k) return; const p = e.touches[0], dx = p.clientX - k.x, dy = p.clientY - k.y;
    if (!k.dir) {
      if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) || (dy > 0 ? !k.pull || !atTop(k.t0) : full)) { k = null; return; }
      k.dir = dy > 0 ? 1 : -1;
    }
    if (k.dir < 0) { if (dy <= -UP) { k = null; gone = Date.now(); size(true); } return; }
    if (e.cancelable) e.preventDefault();
    drag(k, p.clientY);
  }, { passive: false });
  const lift = (e) => { const g = k; k = null; if (g?.dir > 0) drop(g, e.type === 'touchend'); };
  m.addEventListener('touchend', lift); m.addEventListener('touchcancel', lift);

  /* çekmenin sonundaki tıklama bir seçeneği çalıştırmasın, tutamacı da geri çevirmesin */
  m.addEventListener('click', (e) => { if (Date.now() - gone < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
  grip.addEventListener('click', () => size(!full));
  if (grip.localName !== 'button') { /* menülerde <button> değil: seçeneklerle karışmasın */
    grip.setAttribute('role', 'button'); grip.tabIndex = 0;
    grip.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); size(!full); } });
  }
  if (m.localName === 'dialog') m.addEventListener('close', reset);
  /* pencerenin kendisi kayıyorsa (kısa ekranda uzun menü) satırlar tutamacın altından geçer: o sırada tutamaç şeridi düz dolgudur */
  m.addEventListener('scroll', () => m.classList.toggle('kaydi', m.scrollTop > 2), { passive: true });
  mark();
  return { reset };
}

/** Bir kutuyu alttan açılan pencere yapar: üstüne tutamaç (ve verilirse başlık) koyar. */
export function sheetize(m, { close, title } = {}) {
  if (m.classList.contains('cSheet') || m.querySelector(':scope > .cGrip')) return m;
  m.classList.add('cSheet');
  const g = document.createElement('div'); g.className = 'cGrip'; g.append(document.createElement('span'));
  const parts = [g];
  if (title) { const h = document.createElement('div'); h.className = 'cHead'; h.textContent = title; parts.push(h); }
  m.prepend(...parts);
  pullSheet(m, { grip: g, close: () => close?.(), on: () => m.classList.contains('cSheet') });
  return m;
}

window.defterSheet = { sheetize, phone, alwaysSheet };
