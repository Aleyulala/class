/* Bildirimler sohbet kutusunun içinde: yazı kutusu boşken yer tutucu yazının ("Bir şey sor ya da görsel üret") yerine geçer,
   yazı yazılıyorsa kutunun alt satırında (+ ile Gönder arasında) tek satır görünür. Sohbet kutusunun üstüne açılır pencere çıkmaz.
   Açılır pencere (snackbar) yalnız sohbet kutusu görünmüyorsa (ana sayfa, telefonda başka sekme) ya da modal bir pencere açıksa
   kullanılır; o zaman pencerenin içine eklenir, böylece hem görünür hem tıklanabilir kalır.
   Ekran okuyucu: hata role="alert" (hemen), diğerleri role="status" (sırası gelince) ile duyurulur.
   Kalıcı durum (ör. "2 model iniyor · %37") notifyStatus(anahtar, metin, { pct }) ile yazılır; kısa bildirim bitince geri gelir. */
let host = null;
const MAX = 3;
const modalOpen = () => [...document.querySelectorAll('dialog[open]')].filter((d) => { try { return d.matches(':modal'); } catch { return false; } }).pop() || null;

function place() {
  if (!host) { host = document.createElement('div'); host.className = 'snackHost'; host.setAttribute('popover', 'manual'); }
  const parent = modalOpen() || document.body;
  if (host.parentNode !== parent) parent.append(host);
  /* kayan oynatıcı tarayıcının en üst katmanında: bildirim de oraya, her seferinde en üste çıkar (yoksa "Geri al" altında kalıp basılamıyordu) */
  if (host.showPopover) try { if (host.matches(':popover-open')) host.hidePopover(); host.showPopover(); } catch { /* eski tarayıcı: sıradan katmanda görünür */ }
  return host;
}
const lifetime = (kind, action, timeout) => timeout ?? (kind === 'err' ? 9000 : action ? 8000 : 4500);

/* ---------- eski yol: açılır bildirim (sohbet kutusu görünmüyorken) ---------- */
function snack(text, { kind = 'info', action = null, timeout } = {}) {
  const h = place();
  const box = document.createElement('div');
  box.className = `snack ${kind}`;
  box.setAttribute('role', kind === 'err' ? 'alert' : 'status');
  const msg = document.createElement('span'); msg.className = 'snackT';
  box.append(msg);
  let timer = 0, left = lifetime(kind, action, timeout), started = 0;
  const close = () => { clearTimeout(timer); box.classList.add('out'); setTimeout(() => box.remove(), 180); };
  if (action?.label) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'snackA'; b.textContent = action.label;
    b.onclick = () => { close(); try { action.run?.(); } catch (e) { notify(String(e?.message || e), { kind: 'err' }); } };
    box.append(b);
  }
  const x = document.createElement('button'); x.type = 'button'; x.className = 'snackX'; x.setAttribute('aria-label', 'Bildirimi kapat'); x.textContent = '×'; x.onclick = close;
  box.append(x);
  const run = () => { started = Date.now(); timer = setTimeout(close, left); };
  const pause = () => { clearTimeout(timer); left = Math.max(1500, left - (Date.now() - started)); };
  box.addEventListener('pointerenter', pause); box.addEventListener('pointerleave', run);
  box.addEventListener('focusin', pause); box.addEventListener('focusout', run);
  while (h.children.length >= MAX) h.firstElementChild.remove();
  h.append(box);
  /* boş eklenip sonra doldurulan canlı bölge, ekran okuyucularda daha güvenilir duyurulur */
  requestAnimationFrame(() => { msg.textContent = String(text); });
  run();
  return { close };
}

/* ---------- yeni yol: sohbet kutusunun içindeki bildirim satırı ---------- */
const N = { el: null, dot: null, t: null, a: null, x: null, bar: null, fill: null, cur: null, sticky: new Map(), timer: 0, left: 0, started: 0, shown: '', seq: 0 };
const cmp = () => document.getElementById('composer');
/** Sohbet kutusu ekranda mı (ana sayfada ve telefonda başka sekmede gizlidir, alçak ekranda kaydırınca ekrandan çıkar) ve üstünde modal pencere yok mu */
export function composerVisible() {
  const c = cmp(); if (!c || modalOpen()) return false;
  const r = c.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 64 && r.top < innerHeight && c.getClientRects().length > 0 && getComputedStyle(c).visibility !== 'hidden';
}
function build() {
  if (N.el) return N.el;
  const el = document.createElement('div'); el.className = 'cmpNote'; el.id = 'cmpNote'; el.setAttribute('role', 'status'); el.hidden = true;
  N.dot = document.createElement('i'); N.dot.className = 'cnDot'; N.dot.setAttribute('aria-hidden', 'true');
  N.t = document.createElement('span'); N.t.className = 'cnT';
  N.a = document.createElement('button'); N.a.type = 'button'; N.a.className = 'cnA'; N.a.hidden = true;
  N.x = document.createElement('button'); N.x.type = 'button'; N.x.className = 'cnX'; N.x.setAttribute('aria-label', 'Bildirimi kapat'); N.x.textContent = '×';
  N.bar = document.createElement('b'); N.bar.className = 'cnBar'; N.bar.hidden = true; N.bar.setAttribute('aria-hidden', 'true');
  N.fill = document.createElement('i'); N.bar.append(N.fill);
  el.append(N.dot, N.t, N.a, N.x, N.bar);
  N.x.onclick = () => { if (N.cur) closeCur(); else { const k = [...N.sticky.keys()].pop(); if (k != null) N.sticky.get(k).hidden = true; render(); } };
  el.addEventListener('pointerenter', pause); el.addEventListener('pointerleave', resume);
  el.addEventListener('focusin', pause); el.addEventListener('focusout', resume);
  /* boşken yer tutucunun yerinde; yazı yazılınca alt satıra geçer */
  document.addEventListener('input', (e) => { if (e.target?.id === 'q' && !N.el.hidden) position(); });
  addEventListener('resize', () => { if (!N.el.hidden) position(); });
  return (N.el = el);
}
function position() {
  const c = cmp(); const q = document.getElementById('q'); const el = N.el; if (!c || !q || !el) return;
  const row = c.querySelector('.cmpRow'); const foot = c.querySelector('.cmpFoot');
  if (!q.value && row) {
    if (el.parentNode !== row) row.append(el);
    el.classList.add('inRow'); el.classList.remove('inFoot');
    el.style.left = q.offsetLeft + 'px'; el.style.top = q.offsetTop + 'px'; el.style.width = q.offsetWidth + 'px'; el.style.minHeight = q.offsetHeight + 'px';
    c.classList.add('noting');
    /* uzun bildirim iki satıra kadar yazı kutusunu büyütür (taşmasın) */
    q.style.minHeight = ''; const h = el.offsetHeight; if (h > q.offsetHeight + 1) q.style.minHeight = h + 'px';
  } else if (foot) {
    const before = foot.querySelector('#sciChip') || foot.querySelector('#send');
    if (el.parentNode !== foot || el.nextSibling !== before) foot.insertBefore(el, before || null);
    el.classList.add('inFoot'); el.classList.remove('inRow');
    el.style.left = el.style.top = el.style.width = el.style.minHeight = '';
    c.classList.remove('noting'); q.style.minHeight = '';
  }
}
function hide() {
  if (!N.el) return;
  N.el.hidden = true; N.shown = '';
  const c = cmp(); c?.classList.remove('noting');
  const q = document.getElementById('q'); if (q) q.style.minHeight = '';
}
function current() {
  if (N.cur) return N.cur;
  const s = [...N.sticky.values()].filter((x) => !x.hidden).pop();
  return s || null;
}
function render() {
  const it = current();
  if (!it || !composerVisible()) { hide(); return; }
  const el = build();
  const sig = `${it.id}|${it.kind}|${it.text}|${it.action?.label || ''}`;
  el.className = `cmpNote ${it.kind}${it.pct != null ? ' prog' : ''}`;
  el.setAttribute('role', it.kind === 'err' ? 'alert' : 'status');
  el.title = it.text;
  N.a.hidden = !it.action?.label; N.a.textContent = it.action?.label || '';
  N.a.onclick = () => { const a = it.action; if (it === N.cur) closeCur(); try { a?.run?.(); } catch (e) { notify(String(e?.message || e), { kind: 'err' }); } };
  N.x.hidden = it.sticky && it.noClose;
  N.bar.hidden = it.pct == null; if (it.pct != null) N.fill.style.width = Math.max(0, Math.min(100, it.pct)) + '%';
  const fresh = el.hidden || N.shown.split('|')[0] !== String(it.id);
  el.hidden = false;
  position();
  if (sig !== N.shown) {
    /* yeni bildirim hafifçe belirir; aynı bildirimin yüzdesi değişince yalnız çubuk ilerler */
    if (fresh) { el.classList.remove('cnIn'); void el.offsetWidth; el.classList.add('cnIn'); }
    /* boş bırakıp sonra doldurmak ekran okuyucuya duyurtur */
    if (fresh) { N.t.textContent = ''; const id = it.id; requestAnimationFrame(() => { if (current()?.id === id) { N.t.textContent = it.text; position(); } }); }
    else N.t.textContent = it.text;
    N.shown = sig;
  }
}
function closeCur() { clearTimeout(N.timer); N.cur = null; render(); }
function pause() { if (!N.cur) return; clearTimeout(N.timer); N.left = Math.max(1500, N.left - (Date.now() - N.started)); }
function resume() { if (!N.cur) return; clearTimeout(N.timer); N.started = Date.now(); const id = N.cur.id; N.timer = setTimeout(() => { if (N.cur?.id === id) closeCur(); }, N.left); }

/** Bildirim gösterir. kind: 'ok' | 'err' | 'info'. action: { label, run }. Dönen nesnenin close() ile kapatılır.
    Sohbet kutusu görünüyorsa onun içinde (yer tutucu yazının yerinde), görünmüyorsa açılır bildirim olarak. */
export function notify(text, { kind = 'info', action = null, timeout } = {}) {
  text = String(text ?? '').trim();
  if (!text) return { close() {} };
  /* telefonda Kaynaklar alt sayfası açıkken kutu sayfanın arkasındadır: bildirim görünmez, “Geri al”a dokunulamazdı */
  if (!composerVisible() || document.querySelector('.hubSheet.on')) return snack(text, { kind, action, timeout });
  clearTimeout(N.timer);
  const it = { id: ++N.seq, text, kind, action };
  N.cur = it; N.left = lifetime(kind, action, timeout);
  render(); resume();
  return { close: () => { if (N.cur === it) closeCur(); } };
}
/** Kalıcı durum satırı (ör. arka planda inen modeller). Metin boşsa kaldırılır. pct verilirse ince ilerleme çubuğu çizilir.
    Kısa bildirimler bunun önüne geçer, bitince durum satırı geri gelir. Sohbet kutusu görünmüyorsa yalnız saklanır. */
export function notifyStatus(key, text, { kind = 'info', pct = null, action = null } = {}) {
  if (!text) { N.sticky.delete(key); render(); return; }
  const old = N.sticky.get(key);
  const it = { id: old?.id ?? ++N.seq, text: String(text), kind, pct, action, sticky: true, noClose: false, hidden: old?.hidden && old.text.split(' ·')[0] === String(text).split(' ·')[0] };
  N.sticky.delete(key); N.sticky.set(key, it);
  render();
}
/** Sohbet kutusu görünür olunca (sekme, not defteri değişti) bekleyen bildirim yeniden çizilir */
export function refreshNotes() { render(); }
/** Şu an sohbet kutusunda görünen bildirimin metni (yoksa boş) — testler ve ekran okuyucu dışı denetim için */
export function noteText() { return N.el && !N.el.hidden ? (current()?.text || '') : ''; }
