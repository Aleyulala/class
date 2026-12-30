/* Class: Blogger/Plus UI bileşenleri — hızlı menü (qeF), bildirim şeridi (ntf), karşılama çipleri, tema düğmesi */
import { pullSheet } from './sheet.js';
import { phone, land } from './ekran.js';
const $ = (s, r = document) => r.querySelector(s);
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null) continue; if (n.includes('-')) e.setAttribute(n, v); else e[n] = v; } e.append(...k); return e; };
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const A = () => window.defterApp, S = () => window.defterShell;
const svg = (p) => `<svg class="line" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const P = {
  gear: '<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 13a8 8 0 1 1-10-10 7 7 0 0 0 10 10z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  /* Saved ChatBloggerIcon (Blogger XML) — şeritteki ve alt menüdeki #Sohbet */
  bchat: '<g transform="translate(2 2)"><path d="M17.07 17.07C14.02 20.13 9.49 20.79 5.79 19.07 5.24 18.85 1.7 19.83.93 19.07.17 18.3 1.15 14.76.93 14.21-.79 10.51-.13 5.98 2.93 2.93 6.83-.98 13.17-.98 17.07 2.93 20.98 6.84 20.97 13.17 17.07 17.07z"/></g>',
  /* Saved SmsEditIcon — şeritteki #İletişim */
  smsEdit: '<path d="M12 20.5H7C4 20.5 2 19 2 15.5V8.5C2 5 4 3.5 7 3.5H17C20 3.5 22 5 22 8.5V11.5"/><path d="M17 9L13.87 11.5C12.84 12.32 11.15 12.32 10.12 11.5L7 9"/><path d="M19.21 14.77L15.67 18.31C15.53 18.45 15.4 18.71 15.37 18.9L15.18 20.25C15.11 20.74 15.45 21.08 15.94 21.01L17.29 20.82C17.48 20.79 17.75 20.66 17.88 20.52L21.42 16.98C22.03 16.37 22.32 15.66 21.42 14.76 20.53 13.87 19.82 14.16 19.21 14.77Z"/><path d="M18.7 15.28C19 16.36 19.84 17.2 20.92 17.5"/>',
};
/* ---------- Tema rengi (Saved'deki THEME_COLORS ile aynı renk adları) ---------- */
/* Renk seçilmemişse '' durur ve Class'ın kendi rengi kullanılır: ALİ avatarının altın sarısı (style.css --ac: açıkta #dda21f, koyuda #ecb22e).
   --acT: açık temada yazı olarak kullanılan koyu tonu; parlak renk beyazda okunmaz, --acK kadar koyulaştırılır. */
const COLORS = [['', 'Varsayılan (altın)'], ['#9aa0a6', 'Gri'], ['#ea4335', 'Kırmızı'], ['#1e8e3e', 'Yeşil'], ['#4285f4', 'Mavi'], ['#f9ab00', 'Sarı'], ['#9334e6', 'Mor'], ['#e52592', 'Pembe'], ['#12b5cb', 'Camgöbeği'], ['#fa7b17', 'Turuncu'], ['#00897b', 'Teal'], ['#3949ab', 'İndigo'], ['#1a73e8', 'Google Mavi'], ['#188038', 'Koyu Yeşil'], ['#1967d2', 'Derin Mavi'], ['#a142f4', 'Açık Mor'], ['#d93025', 'Koyu Kırmızı'], ['#60cdff', 'Açık Mavi']];
const curColor = () => lsGet('class-theme-color', '') || '';
const lum = (h) => { const n = parseInt(h.slice(1), 16); const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f((n >> 8) & 255) + .0722 * f(n & 255); };
function applyAccent() {
  const r = document.documentElement.style, c = curColor();
  ['--ac', '--ac2', '--acfg', '--ca', '--cb', '--acK'].forEach((k) => r.removeProperty(k)); if (!c) return;
  r.setProperty('--ac', c); r.setProperty('--ac2', c); r.setProperty('--acfg', lum(c) > .184 ? '#0a0a0b' : '#ffffff'); r.setProperty('--acK', lum(c) > .4 ? '55%' : lum(c) > .184 ? '72%' : '100%');
  r.setProperty('--ca', `color-mix(in srgb, ${c} 28%, var(--bg))`); r.setProperty('--cb', `color-mix(in srgb, ${c} 14%, var(--bg))`);
}
let pop = null;
function closePop() { if (!pop) return; pop.remove(); pop = null; document.querySelector('.tcScrim')?.remove(); document.removeEventListener('pointerdown', outPop, true); document.removeEventListener('keydown', keyPop, true); }
const outPop = (e) => { if (pop && !pop.contains(e.target) && !e.target.closest?.('.menuScrim')) closePop(); };
const keyPop = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } };
function openThemeColors(anchor) {
  if (pop) { closePop(); return; }
  const cur = curColor();
  pop = el('div', { className: 'tcPop', role: 'dialog', 'aria-label': 'Tema rengi' }, el('h4', { textContent: 'Tema rengi' }),
    ...COLORS.map(([hex, name]) => {
      const b = el('button', { type: 'button', className: 'tcDot' + (hex === cur ? ' on' : ''), title: name, 'aria-label': name, 'aria-pressed': String(hex === cur) });
      b.style.setProperty('--c', hex || 'var(--acDef)');
      b.onclick = () => { lsSet('class-theme-color', hex); applyAccent(); closePop(); $('#themeBtn')?.focus({ preventScroll: true }); }; return b;
    }));
  if (window.defterSheet?.sheetize) { window.defterSheet.sheetize(pop, { close: closePop }); pop.querySelector('h4').dataset.drag = '1'; document.body.append(el('div', { className: 'menuScrim tcScrim', onclick: closePop })); }
  document.body.append(pop);
  document.addEventListener('pointerdown', outPop, true); document.addEventListener('keydown', keyPop, true); pop.tabIndex = -1; pop.focus({ preventScroll: true });
}
/* ---------- Görünüm (Saved'deki .aprW 1:1): Aydınlık · Karanlık · Sistem · Tema → renk paleti ---------- */
let apr = null;
function closeApr() { if (!apr) return; apr.remove(); apr = null; document.querySelector('.aprScrim')?.remove(); document.removeEventListener('pointerdown', outApr, true); document.removeEventListener('keydown', keyApr, true); $('#themeBtn')?.classList.remove('on'); }
const outApr = (e) => { if (apr && !apr.contains(e.target) && !e.target.closest?.('#themeBtn,.menuScrim')) closeApr(); };
const keyApr = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeApr(); $('#themeBtn')?.focus(); } };
function openAppearance() {
  if (apr) { closeApr(); return; }
  closePop();
  const cur = A().getTheme();
  const row = (label, on, run, role = 'menuitemradio') => el('button', { type: 'button', className: 'aprO', role, ...(role === 'menuitemradio' ? { 'aria-checked': String(on) } : {}), onclick: run },
    el('i', { className: 'aprTick', 'aria-hidden': 'true', innerHTML: role === 'menuitemradio' ? svg(P.check) : '' }), el('span', { textContent: label }));
  const mode = (v, label) => row(label, cur === v, () => { A().setTheme(v); closeApr(); $('#themeBtn')?.focus({ preventScroll: true }); });
  apr = el('div', { className: 'aprPop', role: 'menu', 'aria-label': 'Görünüm' }, el('h4', { textContent: 'Görünüm' }),
    mode('light', 'Aydınlık'), mode('dark', 'Karanlık'), mode('system', 'Sistem'),
    row('Tema', false, () => { closeApr(); openThemeColors(); }, 'menuitem'));
  if (window.defterSheet?.sheetize) { window.defterSheet.sheetize(apr, { close: closeApr }); apr.querySelector('h4').dataset.drag = '1'; document.body.append(el('div', { className: 'menuScrim aprScrim', onclick: closeApr })); }
  document.body.append(apr); $('#themeBtn')?.classList.add('on');
  document.addEventListener('pointerdown', outApr, true); document.addEventListener('keydown', keyApr, true);
  (apr.querySelector('.aprO[aria-checked="true"]') || apr.querySelector('.aprO'))?.focus({ preventScroll: true });
}
window.defterTheme = { open: openThemeColors, appearance: openAppearance, apply: applyAccent, colors: COLORS, current: curColor };
const isDark = () => { const t = A().getTheme(); return t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme:dark)').matches); };
const nbView = () => $('#cols') && !$('#cols').hidden;

/* ---------- Hızlı işler (dişli, ana sayfadaki kare): alttan açılan kareler. cz: pano.css'teki çizimin adı ---------- */
function items() {
  const a = A(), s = S() || {}, L = [];
  L.push({ t: 'Yeni not defteri', cz: 'arti', run: () => a.createNb() });
  L.push({ t: 'Ara  (Ctrl+K)', cz: 'hedef', run: () => window.defterSearch?.open() });
  if (nbView()) {
    L.push({ t: 'Kaynak ekle', cz: 'kitap', run: () => $('#addFile')?.click() });
    L.push({ t: 'Not oluştur', cz: 'gazete', run: () => $('#addNote')?.click() });
    L.push({ t: 'Sohbeti indir (.md)', cz: 'forum', run: () => $('#expChat')?.click() });
    L.push({ t: 'Tüm not defterleri', cz: 'bayrak', run: () => a.goHome() });
  }
  L.push({ t: 'Stüdyolar', cz: 'resim', run: () => window.defterHub?.open() });
  L.push({ t: 'Ayarlar', cz: 'ayar', run: () => window.defterSettings?.open() });
  L.push({ t: 'Model seç', cz: 'cip', run: () => a.openModel() });
  L.push({ t: isDark() ? 'Açık mod' : 'Koyu mod', cz: isDark() ? 'gunes' : 'ay', run: () => a.setTheme(isDark() ? 'light' : 'dark') });
  if (s.wide?.()) L.push({ t: 'Pencere düzeni', cz: 'kup', run: () => s.toggleWm?.() });
  L.push({ t: 'Tema rengi', cz: 'kristal', run: () => openThemeColors($('.qeT')) });
  L.push({ t: 'Klavye ve oyun kolu', cz: 'kol', run: () => window.defterHelp?.() });
  if (!s.standalone?.()) L.push({ t: 'Uygulama olarak kur', cz: 'roket', run: () => s.install?.() });
  L.push({ t: 'İletişim', cz: 'sohbet', run: () => window.defterContact?.open() });
  L.push({ t: 'Çerez politikası', cz: 'kalkan', run: () => document.getElementById('cookieDlg')?.showModal() });
  return L.slice(0, 15);
}
function buildFab() {
  if ($('.qeF')) return;
  const input = el('input', { className: 'qeI', id: 'offQEdit', type: 'checkbox', hidden: true });
  const toggle = el('label', { className: 'qeT', htmlFor: 'offQEdit', role: 'button', tabIndex: 0, 'aria-label': 'Hızlı menü', title: 'Hızlı menü' });
  toggle.innerHTML = `<span class="g1">${svg(P.gear)}</span><span class="g2">${svg(P.x)}</span>`;
  /* dişli ve ana sayfadaki "Hızlı işler" karesi: Enter ya da Boşluk da açar */
  for (const l of [toggle, ...document.querySelectorAll('label[for="offQEdit"][role="button"]')]) l.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.checked = !input.checked; input.dispatchEvent(new Event('change', { bubbles: true })); } });
  /* dik telefonda öteki pencereler gibi: yukarı çekince tam ekran, aşağı çekince küçülür, sonra kapanır */
  const grip = el('div', { className: 'cGrip' }, el('span')), list = el('div', { className: 'qeL' }, grip);
  const pull = pullSheet(list, { grip, slide: true, on: () => phone() && !land(), close: () => { input.checked = false; input.dispatchEvent(new Event('change', { bubbles: true })); } });
  addEventListener('resize', () => { if (list.classList.contains('tam') && (!phone() || land())) pull.reset(); }); /* tam ekranken telefon çevrilirse yan düzene döner */
  const fab = el('div', { className: 'qeF' }, input, el('label', { className: 'fCls', htmlFor: 'offQEdit' }), toggle, list);
  function fill() {
    list.replaceChildren(grip, ...items().map((it) => {
      const b = el('button', { type: 'button', title: it.t, 'aria-label': it.t, 'data-cz': it.cz });
      b.onclick = () => { input.checked = false; it.run(); }; return b;
    }));
  }
  let acan = null; /* klavye ya da kumandayla açılınca odak listeye geçer, kapanınca açan düğmeye döner */
  input.addEventListener('change', () => {
    if (input.checked) { pull.reset(); list.scrollTop = 0; fill(); const f = document.activeElement; acan = f?.matches?.('label[for="offQEdit"]:focus-visible') ? f : null; if (acan) setTimeout(() => { if (input.checked) list.querySelector('button')?.focus({ preventScroll: true }); }, 60); }
    else if (acan && list.contains(document.activeElement)) { acan.focus({ preventScroll: true }); acan = null; }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && input.checked) { input.checked = false; e.stopPropagation(); (acan || toggle).focus(); acan = null; } }, true);
  fill(); document.body.append(fab);
}

/* ---------- #Sohbet: aleyulala bloğundaki muhabbet sayfasının yorum (sohbet) bölümü, yeni sekmede (çerçeve yok) ----------
   Saved'deki #Sohbet aynı sayfanın negronshow karşılığını açar; yalnız adres farklı. */
const SOHBET_URL = 'https://aleyulala.blogspot.com/p/muhabbet.html#comments';
window.defterSohbet = { url: SOHBET_URL, open: () => window.open(SOHBET_URL, '_blank', 'noopener') };

/* ---------- Bildirim şeridi (Blogger .ntf / Saved: CLASS & SAVED, ALİ & NSONE, #Sohbet, #İletişim + kapat + 2 çizgi düğme) ---------- */
function buildNtf() {
  const home = $('#home'); if (!home || $('#ntf') || lsGet('class-ntf-x', 0) > Date.now() - 864e5) return;
  const slides = [['CLASS', 'https://github.com/Aleyulala/Class', 'SAVED', 'https://aleyulala.github.io/saved/'], ['ALİ', 'https://aleyulala.blogspot.com/', 'NSONE', 'https://negronshow.blogspot.com/']];
  const wrap = el('div', { className: 'ntfS' });
  slides.forEach((s, i) => wrap.append(el('div', { className: 'ntfSl' + (i ? '' : ' on') },
    el('a', { href: s[1], target: '_blank', rel: 'noopener noreferrer', textContent: s[0] }), el('span', { className: 'ntfAmp', textContent: '&' }), el('a', { href: s[3], target: '_blank', rel: 'noopener noreferrer', textContent: s[2] }))));
  /* Saved'deki şeridin #Sohbet slaytı: aleyulala muhabbet sayfasını yeni sekmede açar */
  const chat = el('a', { href: SOHBET_URL, target: '_blank', rel: 'noopener noreferrer', className: 'ntfChat', title: '#Sohbet — aleyulala muhabbet sayfasını açar', innerHTML: svg(P.bchat) }, el('span', {}, el('span', { className: 'punct', textContent: '#' }), 'Sohbet'));
  /* Saved'deki #İletişim slaytı: Class'ın İletişim penceresini açar */
  const contact = el('button', { type: 'button', className: 'ntfChat', title: '#İletişim — iletişim penceresini açar', innerHTML: svg(P.smsEdit), onclick: () => window.defterContact?.open() }, el('span', {}, el('span', { className: 'punct', textContent: '#' }), 'İletişim'));
  wrap.append(el('div', { className: 'ntfSl' }, chat), el('div', { className: 'ntfSl' }, contact));
  const n = wrap.childElementCount;
  const bar = el('div', { className: 'ntfBar', id: 'ntf' }, el('button', { type: 'button', className: 'ntfX', 'aria-label': 'Kapat', innerHTML: svg(P.x), onclick: () => { lsSet('class-ntf-x', Date.now()); bar.remove(); } }), wrap);
  let cur = 0; const go = (k) => { cur = (k + n) % n; [...wrap.children].forEach((c, i) => c.classList.toggle('on', i === cur)); };
  /* parmakla sağa / sola kaydırma (Saved gibi) */
  let sx = null; bar.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  bar.addEventListener('touchend', (e) => { if (sx == null) return; const d = sx - e.changedTouches[0].clientX; sx = null; if (Math.abs(d) > 35) go(cur + (d > 0 ? 1 : -1)); }, { passive: true });
  const t = setInterval(() => { if (!bar.isConnected) clearInterval(t); else if (!matchMedia('(prefers-reduced-motion:reduce)').matches && !document.documentElement.classList.contains('noMotion')) go((cur + 1) % n); }, 5000);
  $('[data-yer="ntf"]')?.replaceWith(bar);
}

/* ---------- Genel sohbet düğmesi (index.html "Araçlar") ---------- */
function buildChips() {
  const c = $('#chipChat'); if (!c || c.onclick) return;
  /* sohbete tek dokunuş: bir deftere bağlı olmayan sorular (app.js generalNb). Ana sayfada yazı kutusu yoktur. */
  c.onclick = () => A().general();
  const upd = () => { c.firstElementChild.textContent = A().notebooks().find((x) => x.general)?.title || 'Genel sohbet'; };
  upd(); new MutationObserver(upd).observe($('#nbGrid'), { childList: true });
}

/* ---------- Üst çubuk: tema düğmesi ---------- */
function buildThemeBtn() {
  const g = $('#modelLabel'); if (!g || $('#themeBtn')) return; /* dişli (Ayarlar) düğmesi kalktı; tema düğmesi üst çubuğun sonunda */
  const b = el('button', { className: 'ib', id: 'themeBtn', type: 'button', 'aria-label': 'Görünüm ve Tema Modu', title: 'Görünüm ve Tema Ayarları', 'aria-haspopup': 'menu' });
  const upd = () => { b.innerHTML = svg(isDark() ? P.moon : P.sun); const g = getComputedStyle(document.documentElement).getPropertyValue('--gx-g').trim(), m = $('meta[name=theme-color]'); if (m && g) m.content = g; }; /* tarayıcının kendi çubuğu da sayfanın renginde */
  b.onclick = () => openAppearance();
  g.before(b); upd(); new MutationObserver(upd).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', upd);
}

/* "Tümü" filtresi üst çubuktan çıkar, ana ekranda başlık satırına (sıralama düğmesinin yanına) taşınır */
function moveFilter() {
  const f = $('#filterBtn'), r = $('#rfNb .vt-rb'), srt = $('#sortBtn'); if (!f || !r || !srt || f.parentElement === r) return;
  f.classList.add('inRow'); r.insertBefore(f, srt);
}

/* ---------- Alt bilgi (Blogger footer: profil bloğu, bağlantı satırı, başlıklı sütunlar, Feed) ---------- */
/* Alt bilgi: aleyulala.blogspot.com'daki tanıtım kutusunun aynısı (ad, Şehir / Neon, Takip et, üç bağlantı) + Forum / Servis / Ödeme + Feed */
const FT = {
  avatar: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiXqu4z46j-GcJ3cxAfPwMWNH9vSQu7t-NC9fVPaK7hoQjpdDGh40-nLgilNiKF0Aa_gEgTgsy0jq4QMrHuC8A4V-OLHLPCYZ6Pn_bqrS3dUpM9oA1HDv4PV07IV5X2M7ONrPafanwFL4gWUOjgJZpx94_OupDQZ7BkqC3NyvalZ8Lazfj0TxH8q4oib8M/s150/228599685.jpg',
  title: 'ALİ YILDIZ', caption: ['Şehir', 'Neon'], follow: 'https://www.blogger.com/followers/follow/560859626649677709?hl=tr',
  social: [['Youtube', 'https://www.youtube.com/@aliyildiz6726/post', 'oynat'], ['Whatsapp', 'https://www.wa.me/+905446412904', 'sohbet'], ['Haritalar', 'https://asgardia.space/en/social/users/1166609', 'harita']],
  cols: [
    ['Forum', [['Hakkında', 'https://aleyulala.blogspot.com/p/hakknda.html'], ['İstekler', 'https://github.com/Aleyulala/saved/discussions/?pli=1'], ['Topluluk', 'https://matrix.to/#/#negronn-show:matrix.org']]],
    ['Servis', [['Öneriler', 'https://aleyulala.blogspot.com/p/muhabbet.html'], ['İçerikler', 'https://aleyulala.blogspot.com/search'], ['Döküman', 'https://classroom.google.com/c/ODk5NDg5NzgzOTg4?cjc=vsdgkwhu']]],
    ['Ödeme', [['Bağışlar', 'https://aleyulala.blogspot.com/p/odeme.html'], ['LinkedIn', 'https://www.linkedin.com/in/ali-yildiz-5531a5285/'], ['Cüzdan', 'https://minepi.com/?u=Aleyyulala']]],
  ],
};
/* çizgi simge: [yol, vurgu renginde mi] */
function cizgi(...L) { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); for (const [d, c] of L) { const p = document.createElementNS(N, 'path'); p.setAttribute('d', d); if (c) p.setAttribute('class', 'c'); s.append(p); } return s; }
function buildFooter() {
  const home = $('.homeShell') || $('.homeIn'); if (!home || $('#ftr')) return;
  const L = (t, h, c) => el('a', { href: h, target: '_blank', rel: 'noopener noreferrer', textContent: t, ...(c ? { className: c } : {}) });
  const col = (title, items) => el('div', { className: 'ftrW ftrSec' }, el('h3', { className: 'ftrTt', textContent: title }), el('ul', {}, ...items.map(([t, h]) => el('li', {}, L(t, h)))));
  const f = el('footer', { className: 'ftr', id: 'ftr' },
    el('div', { className: 'ftrW ftrAbt' },
      el('div', { className: 'ftrBrand' }, el('div', { className: 'ftrKim' },
        (() => { const i = el('img', { className: 'ftrAv', src: FT.avatar, alt: FT.title, width: 70, height: 70, loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' }); i.onerror = () => i.replaceWith(el('span', { className: 'ftrAv ftrAvTxt', 'aria-hidden': 'true', textContent: 'AY' })); return i; })(),
        el('div', { className: 'ftrT' }, el('h2', { className: 'ftrTl', textContent: FT.title }),
          el('p', { className: 'ftrD' }, cizgi(['M12 13.43a3.12 3.12 0 1 0 0-6.24 3.12 3.12 0 0 0 0 6.24Z', 1], ['M3.62 8.49c1.97-8.66 14.8-8.65 16.76.01 1.15 5.08-2.01 9.38-4.78 12.04a5.193 5.193 0 0 1-7.21 0c-2.76-2.66-5.92-6.97-4.77-12.05Z']), ...FT.caption.map((t) => el('span', { textContent: t })))),
        el('a', { className: 'ftrFollow', href: FT.follow, target: '_blank', rel: 'nofollow noreferrer noopener', 'aria-label': 'Blogger’da takip et' }, cizgi(['M10 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z'], ['M1.41 22c0-3.87 3.85-7 8.59-7 .96 0 1.89.13 2.76.37'], ['M18 14.5v7M14.5 18h7']), el('span', { textContent: 'Takip et' })))),
      el('ul', { className: 'ftrSL' }, ...FT.social.map(([t, h, cz]) => { const a = L(t, h); a.dataset.cz = cz; return el('li', {}, a); }))),
    ...FT.cols.map(([t, items]) => col(t, items)),
    /* en altta: kendi okuyucumuz (iki blogun yazıları ve seçtiğimiz kaynaklar) ile renk ve aydınlık/karanlık ayarı */
    el('div', { className: 'ftrW ftrAlt' }, L('Feed', 'https://script.google.com/macros/s/AKfycbyaUSFxtkX8oUuB5OksKBqPIarPwpV_DRiCvpyElHYUG3m-l1Rv1vw_GTsIjYt4vJ5V/exec?source=ali', 'ftrFd'),
      el('button', { type: 'button', className: 'ftrGr', 'aria-haspopup': 'menu', textContent: 'Görünümü düzenle', onclick: () => openAppearance() })));
  home.append(f);
}


/* ---------- Yukarı / aşağı düğmesi (Blogger .tTb ile birebir: ilerleme halkası, en üstte aşağı iner) ----------
   Sayfanın ortasında dişli menü gizlenir, bu düğme ise kaydırma boyunca görünür kalır. */
const TTB = "<svg viewBox='0 0 34 34' aria-hidden='true'><g transform='translate(0, 34) rotate(-90)' stroke-width='2.2' stroke='currentColor' stroke-linecap='round'><circle cx='17' cy='17' r='15.92'></circle><circle cx='17' cy='17' r='15.92' fill='none' stroke-dasharray='100, 100'></circle><path transform='translate(34, 34) rotate(180)' d='M15.07,21.06,19.16,17l-4.09-4.06' fill='none' stroke-width='1.25'></path></g></svg>";
const FL_SKIP = 'dialog,.drawer,.rail,.sldTrack,.cmdTrack,.spPills,.hsTabs,.qeF,#panelChat,.dkPane .msgs';
function buildToTop() {
  if ($('.tTb')) return;
  const b = el('button', { type: 'button', className: 'tTb', innerHTML: TTB });
  const qe = () => $('#offQEdit');
  let tgt = null;
  const area = () => {
    if (tgt?.isConnected && tgt.getClientRects().length) return tgt;
    const h = $('#home'); return h && !h.hidden ? h : document.scrollingElement;
  };
  const upd = () => {
    const t = area(); const max = t.scrollHeight - t.clientHeight, y = t.scrollTop;
    const top = y <= 20, lbl = top ? 'Aşağı in' : 'Yukarı çık';
    b.style.setProperty('--progress', max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0);
    b.classList.toggle('b', top); b.classList.toggle('off', max < 40); document.body.classList.toggle('flTop', top || max < 40);
    b.title = lbl; b.setAttribute('aria-label', lbl);
    document.body.classList.toggle('flMid', max >= 40 && !top && y < max - 24 && !qe()?.checked);
  };
  document.addEventListener('scroll', (e) => {
    const t = e.target === document ? document.scrollingElement : e.target;
    if (!(t instanceof Element) || t.closest(FL_SKIP)) return;
    tgt = t; upd();
  }, { capture: true, passive: true });
  b.onclick = () => { const t = area(); t.scrollTo({ top: t.scrollTop <= 20 ? t.scrollHeight : 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  document.addEventListener('change', (e) => { if (e.target === qe()) upd(); });
  addEventListener('resize', upd);
  for (const v of [$('#cols'), $('#home')]) if (v) new MutationObserver(() => { tgt = null; upd(); }).observe(v, { attributes: true, attributeFilter: ['hidden'] });
  document.body.append(b); upd();
}

applyAccent(); /* kareler ilk çizimde seçili renkte olsun */
function boot() { applyAccent(); buildThemeBtn(); buildChips(); moveFilter(); buildNtf(); buildFooter(); buildFab(); buildToTop(); }
if (window.defterApp) boot(); else document.addEventListener('defter-ready', boot, { once: true });
