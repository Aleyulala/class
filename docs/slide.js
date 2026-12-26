/* Class: telefonda alttan açılan sayfalar.
   - Sohbet her zaman ana alan.
   - Stüdyo paneli ve alt menüdeki Stüdyo düğmesi kaldırıldı: stüdyolar sohbete yazarak çalışır. "ses stüdyosunu aç" gibi
     yazınca o stüdyonun ayar paneli alttan açılan sayfada açılır.
   - Kaynaklar ve (altındaki) Notlar alttan açılan sayfada (başlığı üstte).
   - Sayfa yukarı çekince tam ekran olur, aşağı çekince kapanır (sheet.js); arka plana dokununca ya da Esc ile de kapanır.
   - Üretim çubuğu (… hazırlanıyor · Durdur) her ekranda sohbetin Tümü / Konular / Tepkiler satırının altında (index.html).
   Geniş ekranda dock.js (pencere düzeni) devreye girer; bu dosya yalnızca telefon düzeninde çalışır (ekran.js). */
import { phone } from './ekran.js';
import { pullSheet } from './sheet.js';
const $ = (s, r = document) => r.querySelector(s);
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null || v === false) continue; if (n.includes('-')) e.setAttribute(n, v === true ? '' : v); else e[n] = v; } e.append(...k.filter((x) => x != null && x !== false)); return e; };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const sv = (d, n = 18) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const KEY = 'class-slide';
const cols = () => document.getElementById('cols');
const enabled = () => lsGet(KEY, 'on') !== 'off';
const active = () => enabled() && phone() && !!cols() && !cols().hidden;
/* Kaynaklar sayfası kapanınca odak alt menüdeki Kaynaklar'a döner */
const focusMob = (k) => { if (k === 'sources') $('#mobM .mobB[aria-label="Kaynaklar"], #mobM .mobB[aria-label="Dosyalar"]')?.focus({ preventScroll: true }); };
const DESC = {
  image: 'Edge SD-Turbo / metinden görsel üret',
  tts: 'Antalia Mini / metni seslendir',
  stt: 'Whisper Tiny / ses ve videoyu metne dök',
  music: 'MusicGen Small / müzik ve efekt',
  video: 'AnimateDiff / metinden kısa video',
  convert: 'Görsel, PDF, ses, video dönüştür',
  web: 'Web araması, adresten kaynak ekle',
  models: 'Google Edge Gallery GGUF modelleri',
  system: 'Güncelleme, temizlik, donanım',
};
/* Stüdyo listesi (Görsel, Ses, Yazıya dök…): alttan açılan sayfada gösterilir */
let TL = null;
function toolsList() {
  if (TL) return TL;
  const Hb = window.defterHub; const all = Hb?.PANELS || []; if (!all.length) return null;
  /* sohbette yazıyla çalışan stüdyolar listede görünmez: sohbete yazılan iş ilgili ajana gider */
  const byText = Hb.byText || [], P = all.filter((t) => !byText.includes(t.id));
  if (!P.length) return null; /* hepsi sohbette: liste yok, sayfa Kaynaklar'ı (ve altındaki Notlar'ı) gösterir */
  TL = el('section', { className: 'tlPanel', id: 'panelTools', 'aria-label': 'Stüdyo' },
    el('div', { className: 'ph' }, el('h2', { textContent: 'Stüdyo' }), el('span', { className: 'muted', textContent: `${P.length} stüdyo · ${all.length - P.length} tanesi sohbette` })),
    el('ul', { className: 'tlList' }, ...P.map((t) => el('li', {}, el('button', { type: 'button', className: 'tlItem', 'data-id': t.id, onclick: () => H?.show(t.id) },
      el('span', { className: 'tlIc', innerHTML: t.icon }), el('span', { className: 'tlTx' }, el('b', { textContent: t.title }), el('small', { textContent: DESC[t.id] || '' })))))));
  return TL;
}
function sync() {
  const c = cols(); if (!c) return;
  const on = enabled() && phone();
  if (on) c.dataset.slide = 'on'; else delete c.dataset.slide;
  if (c.dataset.tab === 'studio') c.dataset.tab = 'chat'; /* eski kayıt / eklenti: Stüdyo sekmesi yok */
  if (on && c.dataset.tab === 'sources') { c.dataset.tab = 'chat'; showSheet('sources'); }
  if (!on && H?.cur) H.hide();
}
/* app.js setTab buraya sorar: kayan modda Kaynaklar alttan sayfa olur */
function take(t) {
  if (!active()) return false;
  if (t === 'sources') { if (H?.sheet.classList.contains('on') && H.cur === t) H.hide(); else showSheet(t); return true; }
  H?.hide(); return false;
}
function showSheet(t) { if (t === 'tools' && !(window.defterHub?.PANELS || []).length) return; hubSheet().show(t); }

/* ---------- stüdyo docker sayfası (alttan) ---------- */
let H = null;
function hubSheet() {
  if (H) return H;
  const tabs = el('div', { className: 'hsTabs', role: 'tablist', 'aria-label': 'Stüdyolar' });
  const body = el('div', { className: 'hsBody' });
  const grip = el('button', { type: 'button', className: 'hsGrip' }, el('span'));
  const homeB = el('button', { type: 'button', className: 'hsHome', title: 'Stüdyo', 'aria-label': 'Stüdyo listesine dön', hidden: true, innerHTML: sv('<path d="M15 18l-6-6 6-6"/>'), onclick: () => show('tools') });
  const barT = el('b', { textContent: 'Stüdyolar' });
  const bar = el('div', { className: 'fsBar hsBar' }, homeB, barT,
    el('button', { type: 'button', title: 'Kapat (Esc)', 'aria-label': 'Kapat (Esc)', innerHTML: sv('<path d="M18 6 6 18M6 6l12 12"/>'), onclick: () => hide() }));
  const sheet = el('section', { className: 'hubSheet', id: 'hubSheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Stüdyolar' }, grip, tabs, body, bar);
  const back = el('div', { className: 'slScrim hsScrim', 'aria-hidden': 'true' }); back.onclick = () => hide();
  document.body.append(back, sheet);
  const P = () => window.defterHub?.PANELS || [];
  /* Stüdyo listesi sayfanın ana görünümü: bir stüdyoya (Görsel, Ses…) girilince alttaki ‹ ile, geri ya da Esc ile listeye dönülür.
     Kaynaklar da aynı sayfada açılır: #panelSources (altındaki Notlar'la) içeri taşınır, kapanınca yerine döner. */
  const marks = {};
  const lend = (id) => { const st = document.getElementById(id); if (!st) return null; if (!marks[id]) { marks[id] = document.createComment(id); st.before(marks[id]); } st.classList.add('inSheet'); return st; };
  const giveBack = () => { for (const id of Object.keys(marks)) { const st = document.getElementById(id); if (st && st.classList.contains('inSheet')) { marks[id].after(st); st.classList.remove('inSheet'); } } };
  const pull = pullSheet(sheet, { grip, close: () => hide(), slide: true });
  function show(id) {
    if (!tabs.childElementCount && id !== 'sources') P().forEach((p) => { const b = el('button', { type: 'button', className: 'hbTab', role: 'tab', 'data-id': p.id, innerHTML: p.icon }, el('span', { textContent: p.title })); b.onclick = () => show(H.cur === p.id && H.home ? 'tools' : p.id); tabs.append(b); });
    if (id !== 'sources' && id !== 'tools') try { localStorage.setItem('class-hub-tab', id); } catch {}
    tabs.querySelectorAll('.hbTab').forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
    if (!sheet.classList.contains('on')) H.home = id === 'tools'; else if (id === 'tools') H.home = true;
    if (id === 'sources') H.home = false;
    giveBack(); H.cur = id; document.body.dataset.hs = id;
    const src = id === 'sources', list = id === 'tools', srcT = document.body.classList.contains('gen') ? 'Dosyalar' : 'Kaynaklar';
    sheet.dataset.v = src ? 'sources' : list ? 'tools' : 'hub'; sheet.setAttribute('aria-label', src ? srcT : list ? 'Stüdyo' : 'Stüdyolar');
    homeB.hidden = src || list || !H.home;
    barT.textContent = src ? srcT : list ? 'Stüdyo' : P().find((x) => x.id === id)?.title || 'Stüdyolar';
    let pe;
    if (list) pe = toolsList() || el('div', { className: 'hsSrcNotes' }, lend('panelSources'));
    else if (src) pe = el('div', { className: 'hsSrcNotes' }, lend('panelSources')); /* Notlar #panelSources'ın içinde */
    else { pe = window.defterHub.panelEl(id); const d = document.getElementById('hubDlg'); if (d?.open && d.contains(pe)) d.close(); }
    body.replaceChildren(el('div', { className: 'dlg hsIn' + (list ? ' hsTools' : src ? ' hsSources' : '') }, pe)); body.scrollTop = 0;
    if (!sheet.classList.contains('on')) { pull.reset(); sheet.classList.add('on'); back.classList.add('on'); document.addEventListener('keydown', key, true); setTimeout(() => (src || list ? pe.querySelector('button:not([disabled])') : tabs.querySelector('.on'))?.focus({ preventScroll: true }), 60); }
  }
  function hide() { const was = H.cur, inside = sheet.contains(document.activeElement); sheet.classList.remove('on'); back.classList.remove('on'); document.removeEventListener('keydown', key, true); giveBack(); H.cur = ''; delete document.body.dataset.hs; if (inside) focusMob(was); }
  /* Esc: önce dolu bir arama/yazı alanı kendini temizlesin (ör. kaynak arama); boşsa ya da alan dışındaysa sayfa geri gider */
  const key = (e) => { if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return; const t = e.target; if (t?.matches?.('input[type=search],input[type=text],textarea') && t.value) return; e.stopPropagation(); back1(); };
  /* geri: bir stüdyodaysa önce Stüdyo listesine, oradaysa kapat */
  let lastBack = 0; /* aynı Esc hem bu dinleyiciye hem nav.js'e ulaşır: tek adım say */
  const back1 = () => { const t = performance.now(); if (t - lastBack < 120) return; lastBack = t; if (H.home && H.cur !== 'tools') show('tools'); else hide(); };
  H = { show, hide, back1, sheet, cur: '', home: false }; return H;
}

window.defterSlide = {
  enabled, active, take,
  set: (on) => { lsSet(KEY, on ? 'on' : 'off'); sync(); },
  /* hub.js sorar: hem mobil hem PC'de (dock kapalıyken) mobil tarzı temiz Stüdyo sayfası açılır */
  /* force: Genel sohbette dosyalar her ayarda sayfada açılır (orada başka yeri yok) */
  openHub: (id, force = false) => { if (!window.defterHub) return false; if (phone() && !enabled() && !force) return false; hubSheet().show(id || 'tools'); return true; },
  hideHub: () => H?.hide(),
  back: () => { if (!H?.sheet.classList.contains('on')) return false; const was = H.cur; H.back1(); if (!H.cur) focusMob(was); return true; },
};
function boot() {
  sync(); addEventListener('resize', sync);
  const c = cols(); if (!c) return;
  new MutationObserver(() => { if (c.hidden) H?.hide(); sync(); }).observe(c, { attributes: true, attributeFilter: ['hidden'] });
  /* sekme başka yoldan Kaynaklar yapılırsa (eski kod, eklenti, test) kayan panele çevir; Stüdyo sekmesi artık yok → Sohbet */
  new MutationObserver(() => { const t = c.dataset.tab; if (t === 'studio') { c.dataset.tab = 'chat'; return; } if (active() && t === 'sources') { c.dataset.tab = 'chat'; showSheet('sources'); } }).observe(c, { attributes: true, attributeFilter: ['data-tab'] });
}
if (window.defterApp) boot(); else document.addEventListener('defter-ready', boot, { once: true });
