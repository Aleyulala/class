// Klavye (Tab, ok tuşları, Enter, Esc) ve oyun kolu ile gezinme — Blogger şablonundaki TV/oyun kolu gezinmesinin Class karşılığı.
// Nereye gidileceğine bütün Plus UI sitelerinin ortak dosyası karar verir: panel/gez-1.js (iki blog ve Saved de onu kullanır).
// Oyun kolu: D-pad / sol çubuk = odağı taşı, A = seç, B = geri, X = yeni, Y = ara, LB/RB = sekme, Start = ayarlar,
// Select = tema, sağ çubuk = kaydır, L3 = yardım. Klavye: oklar = taşı, Enter/Boşluk = seç, Esc/Backspace = geri.
import './panel/gez-1.js'; /* window.plusGez */
const CFG = { deadzone: 0.45, padDelay: 340, padRepeat: 140, keyRepeat: 90 };
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
const $ = (s, r = document) => r.querySelector(s);
const S = { cur: null, pointer: false, held: {}, padOn: false, prevPressed: {}, last: 0 };

/* ---- görünürlük / kapsam ---- */
const visible = (e) => { const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; return !e.closest('[hidden],[inert]'); };
/* En üstteki açık katman: oklar, kol ve Tab yalnız onun içinde gezer (eskiden karartmanın arkasındaki düğmeye geçip onu çalıştırabiliyordu) */
const first = (l) => l.map((s) => $(s)).find(Boolean);
const scope = () => first(['.iz:not([hidden],.iz-kayan) .iz-ic', '#cpFs:not([hidden])', '.menu', '.aprPop', '.tcPop', '.popX']) || [...document.querySelectorAll('dialog[open]')].pop()
  || first(['.sheetWrap .sheet', 'body.genOpen #genSide.over', '.drWrap.in .drawer', '#hubSheet.on', '#offQEdit:checked~.qeL']) || document.body;
function list() { const sc = scope(); return [...sc.querySelectorAll(FOCUSABLE)].filter((e) => visible(e) && !(e.tagName === 'INPUT' && e.type === 'checkbox' && getComputedStyle(e).opacity === '0')); }
/* ---- duyuru. Seçilen öğe açık renk çerçeve alır (style.css, pano.css); ayrıca bir nokta gösterilmez ---- */
let live = null;
function ensureUi() {
  if (!live) { live = document.createElement('div'); live.className = 'srOnly'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); document.body.append(live); }
}
function label(e) { return (e.getAttribute('aria-label') || e.title || e.textContent || e.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 60); }
function announce(t) { ensureUi(); live.textContent = ''; setTimeout(() => (live.textContent = t), 30); }
function pick(e) { if (!e) return false; S.cur = e; try { e.focus({ preventScroll: true, focusVisible: true }); } catch {} e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); S.pointer = false; return true; }
const YON = { up: 'yukari', down: 'asagi', left: 'sol', right: 'sag' };
function move(dir) {
  const a = document.activeElement;
  if (a?.type === 'range' && (dir === 'left' || dir === 'right')) { a[dir === 'right' ? 'stepUp' : 'stepDown'](); for (const t of ['input', 'change']) a.dispatchEvent(new Event(t, { bubbles: true })); return true; } /* oyun kolu kaydırıcıyı ayarlar */
  const yazi = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' ? a : null; yazi?.blur();
  const from = a && a !== document.body && document.contains(a) ? a : S.cur && document.contains(S.cur) && visible(S.cur) ? S.cur : null;
  const sonuc = window.plusGez.git(YON[dir], { kok: scope(), kim: from, atla: '.srOnly,input[type=checkbox].offI' }); S.pointer = false;
  if (sonuc?.nodeType) { S.cur = sonuc; return true; }
  yazi?.focus({ preventScroll: true }); /* gidecek yer yok: imleç kutuda kalır */
  if (sonuc) return true; /* öğe yok, sayfa kaydı */
  const k = (dir === 'up' || dir === 'down') && kayanIc(from); if (k) { k.scrollBy({ top: dir === 'down' ? 240 : -240, behavior: 'smooth' }); return true; } /* pencerede seçilecek başka şey yok: içindeki yazı kayar */
  return false;
}
const kayar = (n) => n.scrollHeight > n.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(n).overflowY);
function kayanIc(from) { const sc = scope(); if (sc === document.body) return null; for (let n = from; n && sc.contains(n); n = n.parentElement) if (kayar(n)) return n; return [sc, ...sc.querySelectorAll('*')].find((n) => n.clientHeight > 60 && visible(n) && kayar(n)) || null; }
function activate() {
  const e = S.cur && document.contains(S.cur) ? S.cur : document.activeElement; if (!e || e === document.body) return move('down');
  if (/^(INPUT|TEXTAREA)$/.test(e.tagName) && e.type !== 'checkbox') { e.focus(); return; }
  e.click(); announce('Seçildi: ' + label(e)); setTimeout(() => { const n = document.activeElement; if (n && n !== document.body) S.cur = n; }, 60);
}
function scrollable(from) { let n = from; while (n && n !== document.body) { const cs = getComputedStyle(n); if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 2) return n; n = n.parentElement; } return $('.vwBody[open]') || $('dialog[open] .vwBody') || $('#home:not([hidden])') || $('.msgs') || document.scrollingElement; }

/* ---- geri / kısayollar ---- */
function click(sel) { const e = $(sel); if (e && !e.hidden && !e.disabled) { e.click(); return true; } return false; }
/* Pencere sayılmayan küçük açılırlar: menü, +, Görünüm, tema rengi, Çeviri, Yazarlar, tepki ve kaynak balonu */
const POPS = '.menu, #plusPop:not([hidden]), .aprPop, .tcPop, .popX, .rxBub, .chatBub, .qeI:checked';
/** En üstteki açık katmanı kapatır (vitrin, oynatıcı, menü, pencere, sohbet listesi, alttan sayfa). Dönen: kapattıysa true. */
function closeLayer() {
  if (window.classVitrin?.back()) return true; /* tam ekran görüntüleyici kapanır */
  if (window.classPlayer?.back()) return true; /* tam ekran oynatıcı: ses/video kayan pencereye küçülür */
  if ($(POPS)) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); return true; } /* her biri kendi Esc'ini dinler */
  const dlg = [...document.querySelectorAll('dialog[open]')].pop(); if (dlg) { dlg.close(); return true; }
  if (click('.sheetWrap .sheetScrim')) return true; /* "uygulama olarak kur" sorusu */
  if (window.defterGen?.back()) return true; /* telefonda açık sohbet listesi */
  if (window.defterShell?.closeMenu?.()) return true; /* sol çekmece */
  if (window.defterSlide?.back()) return true; /* telefonda açık kayan panel / stüdyo sayfası */
  return false;
}
window.defterNav = { closeLayer };
/* Telefonun Geri tuşu, geçmiş boşken (uygulama yeni açılmış, ana sayfada): popstate hiç gelmez, Geri uygulamadan çıkarırdı.
   Chrome'un "kapat isteği" (CloseWatcher) açık katman varken Geri'yi bize verir. Yalnız dokunmatikte; bilgisayarda Esc yolu aynı kalır. */
const LAYER = POPS + ', .sheetWrap, .drWrap, body.genOpen #genSide.over, #hubSheet.on, .iz:not([hidden],.iz-kayan) .iz-ic, #cpFs:not([hidden])';
let closing = null;
function watchBack() {
  const on = !!$(LAYER);
  if (on && !closing) { closing = new CloseWatcher(); closing.onclose = () => { closing = null; closeLayer(); watchBack(); }; }
  else if (!on && closing) { closing.destroy(); closing = null; }
}
if (window.CloseWatcher && matchMedia('(pointer:coarse)').matches) {
  const at = { attributes: true, attributeFilter: ['class', 'data-hs'] }, mo = new MutationObserver(watchBack);
  mo.observe(document.body, { childList: true, ...at }); mo.observe(document.documentElement, at);
  for (const t of ['click', 'keyup', 'change']) document.addEventListener(t, () => setTimeout(watchBack), true); /* + balonu ve hızlı menü sınıf değiştirmeden açılır */
}
function goBack() {
  if (closeLayer()) return true;
  if (click('#backBtn')) return true;
  if (!$('#searchBar')?.hidden && click('#searchClose')) return true;
  return false;
}
function switchTab(d) { const tabs = [...document.querySelectorAll('#tabs button')]; if (!tabs.length || $('#tabs')?.hidden || !visible($('#tabs'))) return false; const i = tabs.findIndex((b) => b.classList.contains('on')); const n = tabs[Math.max(0, Math.min(tabs.length - 1, i + d))]; n?.click(); return true; }
function inNb() { return document.body.classList.contains('in-nb'); }
const actions = {
  search: () => (inNb() ? (switchTab(-9), $('#q')?.focus()) : click('#searchBtn')),
  create: () => (inNb() ? click('#addFile') : (click('#newPill') || click('.nbNew'))),
  menu: () => { window.defterSettings?.open?.(); return true; }, /* Ayarlar artık sohbette adım adım */
  theme: () => { const r = document.documentElement; const dark = r.getAttribute('data-theme') ? r.getAttribute('data-theme') === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; const t = dark ? 'light' : 'dark'; try { localStorage.setItem('defter-theme', t); } catch {} r.setAttribute('data-theme', t); announce(t === 'dark' ? 'Koyu tema' : 'Açık tema'); },
  home: () => click('#homeLink') || click('#backBtn'),
  top: () => (scrollable(S.cur) || document.scrollingElement).scrollTo({ top: 0, behavior: 'smooth' }),
};

/* ---- yardım penceresi ---- */
const HELP = [['Oklar / D-pad / sol çubuk', 'Odağı taşı'], ['Tab / Shift+Tab', 'Sıradaki / önceki öğe'], ['Enter, Boşluk / A', 'Seç'], ['Esc, Backspace / B', 'Geri, pencereyi kapat'], ['Y, / , s', 'Ara (not defterinde yazma alanı)'], ['X', 'Yeni not defteri / kaynak ekle'], ['LB / RB, [ ve ]', 'Önceki / sonraki sekme'], ['Start, m', 'Ayarlar (sohbette)'], ['Select, d', 'Açık / koyu tema'], ['h', 'Ana ekran'], ['t', 'En üste kaydır'], ['Sağ çubuk', 'Kaydır'], ['L3, ?', 'Bu yardım']];
function help() {
  let d = $('#navHelp');
  if (!d) { d = document.createElement('dialog'); d.id = 'navHelp'; d.className = 'fs'; d.dataset.title = 'Kısayollar'; const form = document.createElement('form'); form.method = 'dialog'; form.className = 'dlg'; form.innerHTML = '<table class="helpT"><tbody>' + HELP.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('') + '</tbody></table>'; d.append(form); document.body.append(d); }
  if (d.open) d.close(); else { d.showModal(); d.scrollTop = 0; }
}
window.defterHelp = help;

/* ---- klavye ---- */
const KUMANDA = /TV|Tizen|Web0S|AFT|BRAVIA|CrKey/i.test(navigator.userAgent);
const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const editable = (e) => e && (e.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && e.type !== 'checkbox' && e.type !== 'radio'));
document.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const a = document.activeElement; const k = ev.key;
  if (k === 'Escape' && closing && !$('dialog[open]')) ev.preventDefault(); /* katmanı aşağıdaki yol kapatır; tarayıcının kapat isteği aynı Esc'te ikinciyi kapatmasın */
  if (k === 'Tab') {
    S.pointer = false; const sc = scope();
    if (sc !== document.body && sc.tagName !== 'DIALOG') { const f = list(), i = f.indexOf(a); if (f.length && (i < 0 || i === (ev.shiftKey ? 0 : f.length - 1))) { ev.preventDefault(); pick(f[ev.shiftKey ? f.length - 1 : 0]); return; } }
    setTimeout(() => { const n = document.activeElement; if (n && n !== document.body) S.cur = n; }, 0); return; }
  if (editable(a)) {
    if (k === 'Escape') { if (a.closest?.('dialog') || a.matches('.pu-in')) return; ev.preventDefault(); a.blur(); return; } /* pu-in: yerinde ad yazma; Esc'i kendisi "vazgeç" sayar */
    if (a.tagName === 'SELECT' || a.isContentEditable) return;
    const d = DIRS[k], side = d === 'left' || d === 'right';
    if (d && (/^(number|date|time)$/.test(a.type) || (a.type === 'range' && side) || (a.getAttribute('role') === 'combobox' && !side))) return; /* sayı ve kaydırıcı okla değişir, aramada ↑ ↓ sonuç seçer */
    if (side && a.value && /^(text|search|url|email|tel|password)$/.test(a.type)) return; /* yazının içinde imleç gezer */
    if (d && (a.tagName === 'INPUT' || !a.value)) { ev.preventDefault(); S.pointer = false; S.cur = a; move(d); }
    return; /* yazı yazmak klavyeyle gezinme sayılmaz (dokunup yazan kişide odak noktası çıkmasın) */
  }
  const now = Date.now(); if (now - S.last < CFG.keyRepeat) return;
  if (DIRS[k]) { if (a && /^(SELECT)$/.test(a.tagName)) return;
    if (/^Arrow(Left|Right)$/.test(k) && (a?.closest?.('[data-yan]') || $('dialog[open] [data-yan]'))) return; /* ← → burada sayfa/kart çevirir: aynı tuş odağı da taşımasın */
    /* fareyle ya da parmakla gezende (Tab'a hiç basmamış) ↑ ↓ sayfayı kaydırır, seçim başlatmaz */
    if ((!a || a === document.body) && !window.plusGez.klavyede() && !S.padOn && !KUMANDA) { const y = DIRS[k] === 'up' ? -1 : DIRS[k] === 'down' ? 1 : 0; if (y) { ev.preventDefault(); (scrollable(null) || document.scrollingElement).scrollBy({ top: y * 120, behavior: ev.repeat ? 'instant' : 'smooth' }); } return; }
    ev.preventDefault(); S.last = now; move(DIRS[k]); return; }
  if (k === 'Backspace' || (k === 'Escape' && !document.querySelector('dialog[open]') && !$(POPS))) { if (goBack()) ev.preventDefault(); return; }
  if ((k === 'Enter' || k === ' ') && a && a !== document.body && /^(A|BUTTON|SUMMARY|INPUT)$/.test(a.tagName)) return; // yerel davranış
  if (k === 'Enter' || k === ' ') { if (a && a !== document.body) { S.cur = a; ev.stopPropagation(); } /* öğenin kendi Enter dinleyicisi aynı işi ikinci kez yapmasın (kaynak balonu açılıp kapanıyordu) */ if (S.cur) { ev.preventDefault(); activate(); } return; }
  if (document.querySelector('dialog[open]') && k !== '?') return;
  const map = { '/': 'search', s: 'search', S: 'search', m: 'menu', M: 'menu', d: 'theme', D: 'theme', h: 'home', H: 'home', t: 'top', T: 'top', n: 'create', N: 'create' };
  if (k === '?' || k === 'F1') { ev.preventDefault(); help(); return; }
  if (k === '[') { switchTab(-1); return; } if (k === ']') { switchTab(1); return; }
  if (map[k]) { ev.preventDefault(); actions[map[k]](); }
}, true);
['mousedown', 'touchstart', 'pointerdown'].forEach((t) => document.addEventListener(t, () => { S.pointer = true; }, true));
document.addEventListener('focusin', (e) => { if (!S.pointer && e.target !== document.body) S.cur = e.target; });

/* ---- oyun kolu ---- */
function fire(id, fn) { const now = Date.now(); const h = S.held[id]; if (!h) { S.held[id] = { t0: now, last: now }; fn(); return; } if (now - h.t0 >= CFG.padDelay && now - h.last >= CFG.padRepeat) { h.last = now; fn(); } }
function poll(gp) {
  const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed); const live = [];
  const once = (id, i, fn) => { if (b(i)) { live.push(id); if (!S.prevPressed[id]) fn(); S.prevPressed[id] = true; } else S.prevPressed[id] = false; };
  const rep = (id, i, fn) => { if (b(i)) { live.push(id); fire(id, fn); } };
  const lx = gp.axes[0] || 0, ly = gp.axes[1] || 0, rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
  /* tam ekran görüntüleyici tuşlarını kendisi yönetir: kolun basışları onun tuşlarına çevrilir, LB / RB önceki / sonraki dosyaya geçer */
  if (window.plusIzle?.acik() && !window.plusIzle.kayan()) {
    const h = document.activeElement || document.body, t = (key) => () => h.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })), git = (d) => () => window.plusIzle.git(window.classVitrin.state().index + d);
    once('A', 0, () => (h.matches('button,a') ? h.click() : t('Enter')())); once('B', 1, t('Escape')); once('LB', 4, git(-1)); once('RB', 5, git(1));
    [['Up', 12], ['Down', 13], ['Left', 14], ['Right', 15]].forEach(([ad, i]) => rep(ad, i, t('Arrow' + ad)));
    for (const k in S.held) if (!live.includes(k)) delete S.held[k];
    return;
  }
  once('A', 0, () => { S.pointer = false; activate(); });
  once('B', 1, () => { if (!goBack()) announce('Geri gidilecek yer yok'); });
  once('X', 2, () => actions.create()); once('Y', 3, () => actions.search());
  once('LB', 4, () => switchTab(-1)); once('RB', 5, () => switchTab(1));
  once('Select', 8, () => actions.theme()); once('Start', 9, () => actions.menu()); once('L3', 10, () => help());
  rep('Up', 12, () => move('up')); rep('Down', 13, () => move('down')); rep('Left', 14, () => move('left')); rep('Right', 15, () => move('right'));
  if (Math.abs(lx) > CFG.deadzone || Math.abs(ly) > CFG.deadzone) { if (Math.abs(lx) >= Math.abs(ly)) { live.push('ax-x'); fire('ax-x', () => move(lx > 0 ? 'right' : 'left')); } else { live.push('ax-y'); fire('ax-y', () => move(ly > 0 ? 'down' : 'up')); } }
  if (Math.abs(ry) > 0.2 || Math.abs(rx) > 0.2) (scrollable(S.cur) || document.scrollingElement).scrollBy(rx * 18, ry * 24);
  for (const k in S.held) if (!live.includes(k)) delete S.held[k];
}
function frame() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : []; let any = false;
  for (const gp of gps) if (gp && gp.connected) { any = true; poll(gp); }
  if (any && !S.padOn) { S.padOn = true; announce('Oyun kolu bağlandı. Yardım için L3 ya da soru işareti.'); }
  requestAnimationFrame(frame);
}
if (navigator.getGamepads) { addEventListener('gamepadconnected', () => {}); requestAnimationFrame(frame); }
