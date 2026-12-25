/* Çeviri: sağ üstteki Çeviri düğmesi. Dil seçilip onaylanınca sayfanın menü ve düğmeleri Google Çeviri ile o dile çevrilir; "Türkçe" asıl metne döner.
   Google'ın betiği yalnız onaydan sonra yüklenir, sayfa yenilenince kendiliğinden gelmez. Kullanıcının kendi yazıları çevrilmez (keepOwn). */
const $ = (s, r = document) => r.querySelector(s);
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null) continue; if (n.includes('-')) e.setAttribute(n, v); else e[n] = v; } e.append(...k); return e; };

const LANGUAGES = [
  ['tr', 'Türkçe'], ['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français'], ['es', 'Español'], ['ru', 'Русский'],
  ['ar', 'العربية'], ['it', 'Italiano'], ['ja', '日本語'], ['ko', '한국어'], ['pt', 'Português'], ['zh-CN', '中文'],
];
/* Blogger › svg.translate-1 birebir: 22px, 1.25 çizgi, sayfadaki "G" ve "文" harfleri vurgu renginde (.trAc → --ac) */
const ICON = '<svg class="trIc" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" style="width:22px;height:22px;stroke-width:1.25"><path d="M.5,2V18A1.5,1.5,0,0,0,2,19.5H17L10.5.5H2A1.5,1.5,0,0,0,.5,2Z"/><path d="M12,4.5H22A1.5,1.5,0,0,1,23.5,6V22A1.5,1.5,0,0,1,22,23.5H13.5l-1.5-4"/><line x1="17" x2="13.5" y1="19.5" y2="23.5"/><g class="trAc"><line x1="14.5" x2="21.5" y1="10.5" y2="10.5"/><line x1="17.5" x2="17.5" y1="9.5" y2="10.5"/><path d="M20,10.5c0,1.1-1.77,4.42-4,6"/><path d="M16,13c.54,1.33,4,4.5,4,4.5"/><path d="M10.1,7.46a4,4,0,1,0,1.4,3h-4"/></g></svg>';
const TICK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

const cookieLang = () => { const m = document.cookie.match(/(?:^|;\s*)googtrans=([^;]*)/); const v = m && decodeURIComponent(m[1]).split('/').pop(); return v || 'tr'; };
function setCookie(v) {
  const h = location.hostname, exp = v ? '' : '; expires=Thu, 01 Jan 1970 00:00:00 UTC', val = v ? `/auto/${v}` : '';
  document.cookie = `googtrans=${val}; path=/${exp}`;
  if (h && h !== 'localhost' && !/^[\d.]+$/.test(h)) { document.cookie = `googtrans=${val}; domain=.${h}; path=/${exp}`; document.cookie = `googtrans=${val}; domain=${h}; path=/${exp}`; }
}
/* Google'a gitmesin: kullanıcının yazıları (sohbet, kaynak, not, defter adı; menüde seçilen şeyin adı) */
const OWN = 'title, #nbTitle, #hiTx, #nbGrid, #homePopList, #homeTags, #usageHome, #srcList, #noteList, #outList, #msgs, #chPane, #genName, #genSide, #genBar, #replyBar, #attList, #composer, .menu .cHead, .menu small';
/* çevrilen yerler; gövdedeki öteki her şey (geçmiş, dosya, stüdyo pencereleri… sonradan açılanlar da) çeviri dışında kalır */
const UI = '#top, #tabs, #home, #cols, #mobM, #rail, .drWrap, .menu, .aprPop, .tcPop';
function keepOwn() { for (const x of [...document.querySelectorAll(OWN), ...[...document.body.children].filter((e) => !e.matches(UI))]) { x.classList.add('notranslate'); x.setAttribute('translate', 'no'); } }
const loaded = () => !!$('#google-translate-script');
let want = '';
/* Google Çeviri bileşeni: yalnız dil seçilip onaylanınca yüklenir */
function loadWidget(lang) {
  want = lang; const apply = () => { const s = $('.goog-te-combo'); if (!s) return false; s.value = want; s.dispatchEvent(new Event('change')); return true; };
  if (loaded()) { apply(); return; }
  keepOwn(); new MutationObserver(keepOwn).observe(document.body, { childList: true });
  if (!$('#google_translate_element')) document.body.append(el('div', { id: 'google_translate_element', hidden: true }));
  window.googleTranslateElementInit = () => {
    try {
      new window.google.translate.TranslateElement({ pageLanguage: 'tr', autoDisplay: false }, 'google_translate_element');
      let n = 0; const t = setInterval(() => { if (apply() || ++n > 20) clearInterval(t); }, 250);
    } catch (e) { console.warn('Google Çeviri başlatılamadı', e); }
  };
  document.body.append(el('script', { id: 'google-translate-script', src: 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit', async: true, onerror: (e) => { e.target.remove(); setCookie(''); sync(); window.defterApp?.toast?.('Google Çeviri açılamadı. İnternet bağlantını denetle, sonra yeniden dene.'); } }));
}
function select(code) {
  close();
  if (code === 'tr') { setCookie(''); location.reload(); return; }
  setCookie(code); loadWidget(code); sync();
}

/* ilk dil seçiminde: yazıların nereye gideceği söylenir, onay istenir */
function ask(code, name) {
  const item = (text, onclick) => el('button', { type: 'button', className: 'popItem', role: 'menuitem', onclick }, el('span', { className: 'popTick' }), el('span', { textContent: text }));
  $('.popH span', pop).textContent = `Çeviri · ${name}`;
  $('.popBody', pop).replaceChildren(el('p', { className: 'hint small trAsk', style: 'margin:0;padding:4px 21px 10px', textContent: 'Sayfadaki menü ve düğme yazıları çeviri için Google’a gider. Sohbetin, kaynakların ve notların çevrilmez.' }), item('Çevir', () => select(code)), item('Vazgeç', close));
  $('.popItem', pop).focus({ preventScroll: true });
}

let btn = null, pop = null, bd = null;
function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); btn?.focus(); } }
function close() {
  if (!pop) return;
  pop.remove(); bd?.remove(); pop = bd = null;
  btn?.classList.remove('is-active'); btn?.setAttribute('aria-expanded', 'false');
  document.removeEventListener('keydown', key, true);
}
function open() {
  if (pop) { close(); return; }
  window.defterApp?.closeMenu?.(); window.defterAuthors?.close?.();
  const cur = cookieLang();
  bd = el('div', { className: 'auBd', onclick: close });
  pop = el('div', { className: 'popX popTrans notranslate', role: 'menu', 'aria-label': 'Çeviri', translate: 'no' },
    el('div', { className: 'popH', 'data-drag': '1' }, el('span', { textContent: 'Çeviri' })),
    el('div', { className: 'popBody popList' }, ...LANGUAGES.map(([code, name]) => el('button', {
      type: 'button', className: 'popItem', role: 'menuitemradio', 'aria-checked': String(code === cur), lang: code, onclick: () => (code === 'tr' || loaded() ? select(code) : ask(code, name)),
    }, el('span', { className: 'popTick', innerHTML: code === cur ? TICK : '' }), el('span', { textContent: name })))));
  if (window.defterSheet?.sheetize) window.defterSheet.sheetize(pop, { close });
  document.body.append(bd, pop);
  btn?.classList.add('is-active'); btn?.setAttribute('aria-expanded', 'true');
  document.addEventListener('keydown', key, true);
  (pop.querySelector('[aria-checked="true"]') || pop.querySelector('.popItem'))?.focus({ preventScroll: true });
}
function sync() { if (btn) { const c = cookieLang(); btn.title = c === 'tr' ? 'Dili Çevir' : 'Dili Çevir · ' + (LANGUAGES.find(([k]) => k === c)?.[1] || c); } }

/* Başlıkta en sağdaki düğme (Saved'deki gibi) */
function build() {
  const tr = $('#top .tr'); if (!tr || $('#transBtn')) return;
  btn = el('button', { type: 'button', className: 'ib trBtn notranslate', id: 'transBtn', 'aria-label': 'Dili Çevir', title: 'Dili Çevir', 'aria-haspopup': 'menu', 'aria-expanded': 'false', translate: 'no', innerHTML: ICON, onclick: open });
  const label = $('#modelLabel', tr);
  tr.insertBefore(btn, label && label.parentElement === tr ? label : null);
  if (cookieLang() !== 'tr') setCookie(''); /* eski sürümün çerezi: betik onaysız yüklenmez */
  sync();
}
window.defterTranslate = { open, close, select, current: cookieLang, languages: LANGUAGES };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
