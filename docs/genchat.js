/* Genel sohbet ekranı (v2.1.33): sade sohbet uygulaması düzeni, görünümü plusui.css'ten (pu- sınıfları).
   Üstte sohbetin adı ve çalışan model, solda sohbet listesi, ortada yalnız konuşma. Telefonda liste soldan açılır (☰, sağa kaydırma ya da yan çevrilince
   sol menüdeki Sohbetler); bilgisayarda sohbetin yanında durur ve ☰ ile gizlenir. Kayıt işleri app.js'tedir (defterApp.gen); burada yalnız ekran var.
   Ekran, app.js'in "class-gen" haberiyle yenilenir: sohbet, liste, model ya da görünüm değiştiğinde. */
import { plainModel } from './providers.js';
import { wide } from './ekran.js';
import { greet, groupChats, NAME_MAX } from './chatlist.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null) continue; if (n.includes('-') || n === 'role') e.setAttribute(n, v); else e[n] = v; } e.append(...k); return e; };
const A = () => window.defterApp, G = () => A()?.gen;
const sv = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  bars: sv('<path d="M4 7h16M4 12h10M4 17h16"/>'), pen: sv('<path d="M20 11.5V17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h5.5M18.3 3.7a1.7 1.7 0 0 1 2.4 2.4L13 13.8l-3.2.8.8-3.2z"/>'),
  dots: sv('<circle cx="12" cy="5.5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="18.5" r="1"/>'), ara: sv('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
  home: sv('<path d="M9 2.8 3.6 7C2.7 7.7 2 9.2 2 10.4v7.4C2 20.1 3.9 22 6.2 22h11.6c2.3 0 4.2-1.9 4.2-4.2v-7.3c0-1.2-.8-2.8-1.8-3.5l-6.2-4.3c-1.4-1-3.7-1-5 .1zM12 17.5v-3"/>'),
  src: sv('<path d="M5 4h11l3 3v13H5zM8 11h8M8 15h5"/>'), menu: sv('<circle cx="7.5" cy="7.5" r="3.5"/><circle cx="16.5" cy="7.5" r="3.5"/><circle cx="7.5" cy="16.5" r="3.5"/><circle cx="16.5" cy="16.5" r="3.5"/>'),
  gear: sv('<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  book: sv('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5.9 1.2.9 1.9h5.4c0-.7.3-1.4.9-1.9A6 6 0 0 0 12 3z"/>'), yaz: sv('<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5 4 20z"/>'),
  plan: sv('<path d="M9 6h11M9 12h11M9 18h11M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>'), help: sv('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.8-2.4 2.3-2.4 3.8M12 17.5h.01"/>'),
};
const ib = (id, icon, label, run, cls = '') => el('button', { type: 'button', id, className: ('pu-ib ' + cls).trim(), title: label, 'aria-label': label, innerHTML: I[icon], onclick: (e) => { e.stopPropagation(); run(e.currentTarget); } });

/* ---------- Boş ekran: selam ve başlatan düğmeler. Düğme cümleyi kutuya yazar, kullanıcı tamamlar; kendiliğinden gönderilmez ---------- */
const CHIPS = [
  ['book', 'Konu anlat', (g) => g.fill('Bana şunu basitçe anlat: ')],
  ['yaz', 'Yazı yaz', (g) => g.fill('Şunu yaz: ')],
  ['plan', 'Plan yap', (g) => g.fill('Şunun için adım adım plan yap: ')],
  ['src', 'Dosya özetle', (g) => { g.fill('Bu dosyayı özetle'); $('#chatFile')?.click(); }],
  ['help', 'Neler yapabilirsin?', (g) => g.cmd('neler yapabilirsin')],
];
export function genEmpty() {
  return el('div', { className: 'welcome pu pu-empty' }, el('h2', {}, greet() + ',', el('br'), 'ne yapalım?'),
    el('div', { className: 'pu-chips' }, ...CHIPS.map(([ic, t, run]) => { const b = el('button', { type: 'button', className: 'pu-chip', innerHTML: I[ic], onclick: () => run(G()) }); b.append(t); return b; })));
}

/* ---------- Parçalar ---------- */
let top, name, side, scrim, list, find, open = false, drawnKey = '', hitsKey = '', query = '', hits = null, T = 0, tok = 0;
const gone = new Map(); /* az önce silinen sohbetler: yerinde "Geri al" satırı durur */
const PREF = 'class-gen-list';
const pref = () => { try { return localStorage.getItem(PREF) !== '0'; } catch { return true; } };
/** Liste sohbetin üstüne mi açılıyor (telefon; bilgisayarda pencere düzeni açıkken) yoksa yanında mı duruyor? */
const over = () => !wide() || document.body.classList.contains('docked');
const modelName = (m) => { const t = plainModel(m?.label); return !t || t === 'Model yüklenmedi' ? 'Model seçilmedi' : t; };

/* ad ve liste kullanıcının yazılarıdır: Google Çeviri açıksa da çevrilmez, Google'a gitmez (translate.js OWN) */
function build() {
  name = el('button', { type: 'button', id: 'genName', className: 'pu-name notranslate', translate: false, title: 'Bu sohbet: adı, modeli, indirme, silme', 'aria-haspopup': 'menu', onclick: nameMenu }, el('b'), el('small'));
  top = el('header', { className: 'pu pu-top', id: 'genTop' }, ib('genList', 'bars', 'Sohbetler', toggle), name,
    el('div', { className: 'pu-grp' }, ib('genNew', 'pen', 'Yeni sohbet', fresh), ib('genMore', 'dots', 'Daha fazla', () => G().more())));
  $('#panelChat').prepend(top);
  find = el('input', { type: 'search', placeholder: 'Sohbetlerde ara', 'aria-label': 'Sohbetlerde ara', autocomplete: 'off', enterKeyHint: 'search', oninput: () => { clearTimeout(T); T = setTimeout(seek, 160); } });
  list = el('div', { className: 'gsList' });
  const f = (k, icon, t, run) => el('button', { type: 'button', className: 'gsF', 'data-k': k, onclick: () => { hide(); run(); } }, el('span', { innerHTML: I[icon] }), el('span', { textContent: t }));
  side = el('aside', { className: 'pu pu-side notranslate', translate: false, id: 'genSide', 'aria-label': 'Sohbetler' },
    el('div', { className: 'gsHd' }, el('b', { textContent: 'Sohbetler' }), ib('gsNew', 'pen', 'Yeni sohbet', () => { hide(); fresh(); })),
    el('label', { className: 'gsFind' }, el('span', { innerHTML: I.ara }), find), list,
    el('div', { className: 'gsFoot' }, f('home', 'home', 'Ana sayfa', () => A().goHome()), f('files', 'src', 'Dosyalar', () => A().setTab('sources')),
      f('menu', 'menu', 'Menü', () => window.defterShell?.menu()), f('set', 'gear', 'Ayarlar', () => window.defterSettings?.open())));
  side.addEventListener('keydown', key);
  scrim = el('div', { className: 'gsScrim', onclick: () => hide() });
  document.body.append(scrim, side); swipe();
}
const fresh = () => A().newChat();

/* ---------- Aç / kapat ---------- */
function apply() {
  const o = over(); side.classList.toggle('over', o); document.body.classList.toggle('genOpen', open);
  if (o ? side.parentNode !== document.body : side.parentNode?.id !== 'cols') { if (o) document.body.append(side); else $('#cols').prepend(side); }
  if (o) { side.setAttribute('role', 'dialog'); side.setAttribute('aria-modal', 'true'); } else { side.removeAttribute('role'); side.removeAttribute('aria-modal'); }
  $('#genList').setAttribute('aria-expanded', String(open)); window.defterShell?.nav?.();
}
let wasOver = null;
/** Ekran türü değişti (döndürme, pencere düzeni): üstte açılan liste kapalı başlar, yanda duran son hâlini korur. */
function fit() { const o = over(); if (o !== wasOver) { wasOver = o; open = o ? false : pref(); } apply(); }
function show({ focus = true } = {}) {
  if (!G()?.on()) return; if (open) { if (!over() && focus) find.focus(); return; }
  open = true; if (over()) document.activeElement?.blur?.(); else try { localStorage.setItem(PREF, '1'); } catch { /* yok say */ }
  apply(); paint(true); if (over()) $('#gsNew').focus({ preventScroll: true, focusVisible: false });
}
function hide() {
  if (!open || !over()) return false;
  open = false; gone.clear(); clearFind(); apply(); return true;
}
function toggle() { if (!open) return show(); if (hide()) { $('#genList').focus({ preventScroll: true, focusVisible: false }); return; } open = false; try { localStorage.setItem(PREF, '0'); } catch { /* yok say */ } apply(); }
function key(e) {
  if (!open || $('.menu')) return;
  if (e.key === 'Escape') { if (e.target.matches('.pu-in') || (!find.value && !over())) return; e.preventDefault(); e.stopPropagation(); if (find.value) { clearFind(); paint(true); } else toggle(); return; }
  if (e.key !== 'Tab' || !over()) return;
  const f = [...side.querySelectorAll('button,input')].filter((b) => b.offsetParent && !b.disabled), i = f.indexOf(document.activeElement);
  if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
}
/* Sağa çekince liste parmakla birlikte gelir, sola çekince gider; az çekip bırakan eski hâlini bulur, hızlı itme yeter.
   Yana kayan şerit, tablo, kod ve yazı alanından başlayan hareket sayılmaz. Dinleyiciler dokunulan öğededir: cevap yazılırken o öğe yenilense de parmağın kalktığı duyulur */
function swipe() {
  const start = (e) => {
    if (!G()?.on() || !over() || e.touches.length > 1) return;
    for (let x = e.target; x && x !== e.currentTarget; x = x.parentElement) if (x.matches('input,textarea,select,canvas,video,audio,iframe,[contenteditable]') || (x.scrollWidth > x.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(x).overflowX))) return;
    const n = e.target, f = e.touches[0], x0 = f.clientX, y0 = f.clientY, t0 = Date.now(), was = open, dir = document.documentElement.dir === 'rtl' ? -1 : 1;
    const follow = !matchMedia('(max-height:500px)').matches; /* yan tutulan telefonda liste yerinde belirir: parmağı izlemez, sonucu aynıdır */
    let dx = 0, w = 0;
    const move = (v) => {
      const q = v.touches[0]; dx = (q.clientX - x0) * dir; const dy = Math.abs(q.clientY - y0);
      if (!w) {
        if (dy > 12 && dy > Math.abs(dx)) { end(); return; } if (Math.abs(dx) < 14 || Math.abs(dx) < dy * 2 || dx > 0 === was) return; /* sohbet kaydırılıyor / henüz belli değil */
        w = side.offsetWidth || 1; if (follow) { if (!was) draw(); for (const s of [side, scrim]) s.style.transition = 'none'; }
      }
      if (follow) { const k = Math.max(0, Math.min(1, (was ? 1 : 0) + dx / w)); side.style.visibility = 'visible'; side.style.transform = `translateX(${(k - 1) * 100 * dir}%)`; scrim.style.setProperty('opacity', k, 'important'); }
    };
    const end = (v) => {
      if (v?.type === 'touchend' && !w) move({ touches: v.changedTouches }); /* çok hızlı itmede ara hareket gelmeyebilir */
      n.removeEventListener('touchmove', move); n.removeEventListener('touchend', end); n.removeEventListener('touchcancel', end); if (!w) return;
      const fast = Math.abs(dx) / Math.max(1, Date.now() - t0) > .25, to = Math.abs(dx) > (fast ? 48 : w * .35) ? dx > 0 : was; w = 0;
      for (const s of [side, scrim]) for (const k of ['transition', 'transform', 'visibility', 'opacity']) s.style.removeProperty(k);
      if (v?.type === 'touchend' && to !== open && !String(getSelection?.() || '').trim()) { if (to) show(); else hide(); }
    };
    n.addEventListener('touchmove', move, { passive: true }); n.addEventListener('touchend', end); n.addEventListener('touchcancel', end);
  };
  for (const n of [$('#panelChat'), side]) n.addEventListener('touchstart', start, { passive: true });
}

/* ---------- Liste ---------- */
const say = (e) => A().toast?.(String(e?.message || e || 'Yapılamadı').replace(/^./, (c) => c.toLocaleUpperCase('tr')) + '.');
function clearFind() { clearTimeout(T); tok++; query = ''; hits = null; if (find.value) find.value = ''; }
async function seek() {
  const q = find.value.trim(), k = ++tok; if (q.length < 2) { query = ''; hits = null; paint(true); return; }
  const at = listKey(), r = await G().search(q).catch(() => []); if (k !== tok) return; query = q; hits = r; hitsKey = at; paint(true);
}
/* listenin hâli: bir sohbet açılınca, silinince, adı değişince değişir */
const listKey = () => { const c = G().cur(); return JSON.stringify([c.title, c.fid, c.at && new Date(c.at).toDateString(), G().list().map((x) => [x.id, x.title]), new Date().toDateString()]); };
/** Adı yerinde değiştirir: Enter ya da dışarı dokunma kaydeder, Esc vazgeçer. */
function edit(host, x) {
  const was = x.title || '', inp = el('input', { type: 'text', className: 'pu-in', value: was, maxLength: NAME_MAX, 'aria-label': 'Sohbetin adı', autocomplete: 'off', enterKeyHint: 'done' });
  let done = false;
  const end = async (ok) => {
    if (done) return; done = true; const t = inp.value.trim(); inp.replaceWith(host); drawnKey = '';
    if (ok && t && t !== was) try { const undo = await G().rename(x.id, t, x.fid); if (undo) window.defterJarvis?.record?.({ said: `sohbetin adını “${t}” yap`, label: 'Sohbetin adını değiştir', undo, act: 'chatRename' }); } catch (e) { say(e); }
    paint(true);
  };
  inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); } };
  inp.onblur = () => end(true); host.replaceWith(inp); inp.focus(); inp.select();
}
async function drop(x) {
  const put = await G().remove(x.id, { fid: x.fid }).catch((e) => { say(e); return null; }); if (!put) return;
  const k = Symbol('silinen'); gone.set(k, { x, put }); setTimeout(() => { if (gone.delete(k)) paint(true); }, 12000); paint(true);
}
const acts = (x, host) => [
  { icon: 'edit', label: 'Adını değiştir', run: () => edit(host, x) },
  { icon: 'share', label: 'İndir (.md)', run: () => G().save(x.id).catch(say) },
  '-', { icon: 'trash', label: 'Sil', sub: '“Geri al” ile döner', danger: true, run: () => drop(x) }];
function nameMenu() {
  const c = G().cur(), g = G();
  A().showMenu(name, [
    { icon: 'cpu', label: 'Modeli değiştir', sub: modelName(g.model()), run: () => window.defterModels?.open() },
    { icon: 'edit', label: 'Adını değiştir', run: () => edit(name, c) },
    ...(c.n ? [{ icon: 'search', label: 'Bu sohbette ara', run: () => g.find() }, { icon: 'share', label: 'İndir (.md)', run: () => g.save().catch(say) },
      '-', { icon: 'trash', label: 'Sohbeti sil', sub: '“Geri al” ile döner', danger: true, run: () => drop(c) }] : []),
  ], { title: c.title || 'Yeni sohbet' });
}
function row(x, on) {
  const go = el('button', { type: 'button', className: 'pu-go', title: x.title, 'aria-current': on ? 'true' : null, onclick: async () => { if (await G().open(x).catch((e) => { say(e); return false; })) { hide(); paint(true); } } },
    el('span', { textContent: x.title }), ...(x.snip ? [el('small', { textContent: x.snip })] : []));
  const mo = ib(null, 'dots', `“${x.title}” sohbetinin işlemleri`, () => A().showMenu(mo, acts(x, go), { title: x.title }), 'bare gsMo');
  return el('div', { className: 'pu-row' + (on ? ' on' : ''), 'data-id': x.id }, go, mo);
}
const goneRow = (k, { x, put }) => el('div', { className: 'pu-row gsGone', role: 'status' }, el('span', { textContent: `“${x.title}” silindi` }),
  el('button', { type: 'button', className: 'pu-chip', textContent: 'Geri al', onclick: async () => { gone.delete(k); await put().catch(say); paint(true); } }));
function draw() {
  for (const [k, g] of gone) if (g.put.done) gone.delete(k); /* bildirimden ya da yazarak geri alındı */
  const c = G().cur(), out = [...gone].map(([k, g]) => goneRow(k, g));
  if (hits) { out.push(...hits.map((x) => row(x, x.id === ''))); if (!hits.length) out.push(el('p', { className: 'gsNone', textContent: `“${query}” hiçbir sohbette geçmiyor.` })); }
  else {
    const all = [...(c.n ? [c] : []), ...G().list()];
    for (const g of groupChats(all)) out.push(el('h3', { textContent: g.t }), ...g.rows.map((x) => row(x, x.id === '')));
    if (!all.length && !out.length) out.push(el('p', { className: 'gsNone', textContent: 'Sohbetlerin burada listelenir.' }));
  }
  const y = list.scrollTop; list.replaceChildren(...out); list.scrollTop = y;
}
function paint(force = false) {
  const g = G(); if (!top || !g?.on()) { if (open && side && over()) { open = false; clearFind(); gone.clear(); apply(); } return; }
  const c = g.cur(), n = g.files(); fit();
  name.firstChild.textContent = c.title || 'Yeni sohbet'; name.lastChild.textContent = modelName(g.model());
  $('.gsF[data-k="files"]', side).lastChild.textContent = n ? `Dosyalar (${n})` : 'Dosyalar';
  if (!open || list.querySelector('.pu-in')) return; /* kapalı liste çizilmez; ad yazılırken satır yerinde kalır */
  const k = listKey(); if (force || k !== drawnKey) { drawnKey = k; draw(); if (hits && k !== hitsKey) seek(); } /* arama açıkken liste değişti: sonuçlar tazelenir (eski satır başka sohbeti gösterebilir) */
}
/* yazıyla istenince (app.js appOp): ad kutusunu açar; listeyi aranan sözle açar */
const rename = () => { if (G()?.on()) edit(name, G().cur()); };
function search(t) {
  if (!G()?.on()) return; if (!open) show();
  find.value = t; if (t) seek(); else { clearFind(); paint(true); find.focus({ preventScroll: true }); }
}
window.defterGen = { show, toggle, rename, search, isOpen: () => open && over(), back: () => { if (!open || !over() || !G()?.on()) return false; toggle(); return true; } };

function boot() {
  build(); document.addEventListener('class-gen', () => paint()); addEventListener('resize', () => { if (G()?.on()) paint(); });
  new MutationObserver(() => { if (G()?.on()) paint(); }).observe($('#cols'), { attributes: true, attributeFilter: ['data-wm'] });
  paint();
}
if (window.defterApp) boot(); else document.addEventListener('defter-ready', boot, { once: true });
