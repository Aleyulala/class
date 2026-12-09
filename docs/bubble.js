/* Sohbet içi balon (Discord'daki gibi): bir düğmenin hemen üstünde (yer yoksa altında) açılan küçük kart.
   - body'ye eklenir: sohbetin kaydırma alanı onu kesmez; ekran kenarına taşmaz, uzun içerik balonun içinde kayar.
   - Dışarı dokununca, Esc ile, sohbet kayınca, ekran boyutu değişince ya da odak balondan çıkınca kapanır.
   - Açıldıktan sonra içerik büyürse (Özet açıldı, Atıf satırı eklendi) aynı tarafta kalır, yeri yeniden hesaplanır.
   Telefonda alttan açılan sayfa yerine kullanılır: okuduğun cümlenin yanında kalırsın. */
let cur = null;
const G = 8; // ekran kenarı ve düğmeyle arasındaki boşluk
const MOVE = 48; // çip bundan fazla kayarsa balon kapanır

export function closeBubble({ focus = false } = {}) {
  if (!cur) return;
  const { el, anchor, ro } = cur; cur = null;
  try { ro?.disconnect(); } catch {}
  anchor.setAttribute('aria-expanded', 'false');
  el.remove();
  if (focus && anchor.isConnected) anchor.focus({ preventScroll: true });
}
export const bubbleEl = () => cur?.el || null;

function place() {
  if (!cur) return;
  const { el: b, anchor, inner } = cur;
  if (!anchor.isConnected) { closeBubble(); return; }
  const r = anchor.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  const roomUp = r.top - G * 2, roomDown = H - r.bottom - G * 2;
  inner.style.maxHeight = '';
  const natural = b.offsetHeight;
  /* yön bir kez seçilir (önce üst); sonradan içerik büyüyünce balon zıplamasın */
  if (cur.up == null) cur.up = natural <= roomUp || (natural > roomDown && roomUp >= roomDown);
  const room = Math.max(120, cur.up ? roomUp : roomDown);
  if (natural > room) inner.style.maxHeight = Math.max(80, room - (natural - inner.offsetHeight)) + 'px';
  const bw = b.offsetWidth, bh = b.offsetHeight;
  const left = Math.max(G, Math.min(W - bw - G, r.left + r.width / 2 - bw / 2));
  const top = cur.up ? Math.max(G, r.top - bh - G) : Math.min(H - bh - G, r.bottom + G);
  b.style.left = left + 'px'; b.style.top = top + 'px';
  b.style.setProperty('--ax', Math.max(16, Math.min(bw - 16, r.left + r.width / 2 - left)) + 'px');
  b.classList.toggle('up', cur.up); b.classList.toggle('down', !cur.up);
}

/** anchor: balonu açan düğme; content: içerik düğümü. Aynı düğmeye ikinci dokunuş balonu kapatır (null döner). */
export function openBubble(anchor, content, { label = '', className = '' } = {}) {
  if (cur?.anchor === anchor) { closeBubble(); return null; }
  closeBubble();
  const b = document.createElement('div');
  b.className = 'chatBub' + (className ? ' ' + className : '');
  b.setAttribute('role', 'dialog');
  if (label) b.setAttribute('aria-label', label);
  const inner = document.createElement('div');
  inner.className = 'chatBubIn';
  inner.append(content);
  b.append(inner);
  document.body.append(b);
  anchor.setAttribute('aria-haspopup', 'dialog');
  anchor.setAttribute('aria-expanded', 'true');
  cur = { el: b, anchor, inner, up: null, ro: null, y0: anchor.getBoundingClientRect().top };
  place();
  if (typeof ResizeObserver === 'function') {
    let last = inner.scrollHeight;
    cur.ro = new ResizeObserver(() => { const h = inner.scrollHeight; if (h !== last) { last = h; place(); } });
    cur.ro.observe(inner.firstElementChild || inner);
  }
  /* klavyeyle açıldıysa odak balona geçer (dokunmatikte odak verilmez: ekran klavyesi/kaydırma tetiklenmesin) */
  if (!matchMedia('(pointer: coarse)').matches) (b.querySelector('button:not(:disabled),a[href],summary') || b).focus?.({ preventScroll: true });
  return b;
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => {
    if (cur && !cur.el.contains(e.target) && !cur.anchor.contains(e.target)) closeBubble();
  }, true);
  /* Esc yalnız balonu kapatır (nav.js'in Esc = geri kısayoluna gitmez) */
  document.addEventListener('keydown', (e) => {
    if (cur && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeBubble({ focus: true }); }
  }, true);
  document.addEventListener('focusin', (e) => {
    if (cur && !cur.el.contains(e.target) && !cur.anchor.contains(e.target)) closeBubble();
  }, true);
  /* Sohbet kayınca: küçük kayma (dokunmadan hemen önceki ekrana getirme, parmak kaydırmayı bitirirken dokunma) balonu
     kapatmaz, balon çipi izler; çip belirgin şekilde kayınca ya da ekrandan çıkınca kapanır. */
  let raf = 0;
  document.addEventListener('scroll', (e) => {
    if (!cur || (e.target instanceof Node && cur.el.contains(e.target)) || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0; if (!cur) return;
      const r = cur.anchor.getBoundingClientRect();
      if (!cur.anchor.isConnected || Math.abs(r.top - cur.y0) > MOVE || r.bottom < 0 || r.top > innerHeight) closeBubble();
      else place();
    });
  }, true);
  addEventListener('resize', () => closeBubble());
}
