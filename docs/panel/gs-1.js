/* Plus UI — Google Script sayfaları (Feed ve Chat): gs-1.css ile birlikte tek satırda takılır.
   Feed'in ana sayfasına bloglardaki "Sitelerimiz" panelini ekler. Yalnız bağlantıdır: dışarıya istek atmaz, sayfanın koduna ve verisine dokunmaz. */
(() => {
  'use strict';
  const D = document, GS = 'https://script.google.com/macros/s/', GH = 'https://aleyulala.github.io/';
  const SITE = [['NSONE', 'negronshow.blogspot.com', 'kol', 'https://negronshow.blogspot.com/'], ['ALİ YILDIZ', 'aleyulala.blogspot.com', 'yildiz', 'https://aleyulala.blogspot.com/'], ['Saved', '', 'bayrak', GH + 'saved/'], ['Class', '', 'kitap', GH + 'class/docs/'], ['Feed', '', 'gazete', ''], ['Chat', '', 'sohbet', GS + 'AKfycby2BbaRplWrOLZDiTba4Wnn9LAy6m2IuIBDmhFS6aSYr-fagSGVKbw_PYb9aajK39jZ/exec']];
  const el = (ad, oz, ...ic) => { const e = D.createElement(ad); for (const [a, v] of Object.entries(oz)) e.setAttribute(a, v); e.append(...ic); return e; };
  const kur = () => {
    const m = D.querySelector('.izgara > main'), l = D.getElementById('liste'); if (!m || !l || l.parentNode !== m || D.querySelector('.gs-site')) return;
    m.insertBefore(el('section', { class: 'gs-site', 'aria-label': 'Sitelerimiz' }, el('h2', {}, 'Sitelerimiz'), el('div', {}, ...SITE.map(([ad, alt, cz, href]) => { const ic = [el('b', {}, ad), ...(alt ? [el('span', {}, alt)] : [])]; return href ? el('a', { class: 'gs-sk', 'data-cz': cz, href, target: '_blank', rel: 'noopener', 'aria-label': ad + ' (yeni sekmede açılır)' }, ...ic) : el('div', { class: 'gs-sk burada', 'data-cz': cz, 'aria-current': 'page' }, ...ic); }))), l);
  };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', kur); else kur();
})();
