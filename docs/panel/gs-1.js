/* Plus UI — Google Script sayfaları (Feed ve Chat): gs-1.css ile birlikte tek satırda takılır.
   Feed'in ana sayfasına bloglardaki "Yazılar" ve "Konu dışı" raflarını ve "Sitelerimiz" panelini ekler; sayfanın koduna ve verisine dokunmaz.
   Raflar için tek bir istek atılır: Feed'in kendi herkese açık listesi okunur (Class ve Saved'in okuduğu adres), hiçbir şey gönderilmez.
   Gelen her şey güvenilmez veridir: yalnız textContent ile yazılır, yalnız https adresleri açılır. Liste gelmezse raflar çıkmaz, sayfa olduğu gibi kalır. */
(() => {
  'use strict';
  const D = document, GS = 'https://script.google.com/macros/s/', GH = 'https://aleyulala.github.io/';
  const SITE = [['NSONE', 'negronshow.blogspot.com', 'kol', 'https://negronshow.blogspot.com/'], ['ALİ YILDIZ', 'aleyulala.blogspot.com', 'yildiz', 'https://aleyulala.blogspot.com/'], ['Saved', '', 'bayrak', GH + 'saved/'], ['Class', '', 'kitap', GH + 'class/docs/'], ['Feed', '', 'gazete', ''], ['Chat', '', 'sohbet', GS + 'AKfycby2BbaRplWrOLZDiTba4Wnn9LAy6m2IuIBDmhFS6aSYr-fagSGVKbw_PYb9aajK39jZ/exec']];
  const el = (ad, oz, ...ic) => { const e = D.createElement(ad); for (const [a, v] of Object.entries(oz)) e.setAttribute(a, v); e.append(...ic); return e; };
  /* ---- raflar: kapak 16:9 ve bütün görünür, yazısı altındadır; resim gelmezse yerinde bir çizim durur ---- */
  const LISTE = GS + 'AKfycbyaUSFxtkX8oUuB5OksKBqPIarPwpV_DRiCvpyElHYUG3m-l1Rv1vw_GTsIjYt4vJ5V/exec?format=json', RESIM = 'https://blogger.googleusercontent.com/img/';
  const CZ = { oyun: 'kol', 'öneri': 'yildiz', dersler: 'kitap', bilim: 'kitap' }, kucuk = (s) => s.toLocaleLowerCase('tr');
  const yaz = (s, n) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const guvenli = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x.href : ''; } catch { return ''; } };
  const kapak = (u) => { const h = guvenli(u); return h.startsWith(RESIM) ? h.replace(/\/(?:w|h|s)\d+[\w-]*\/([^/]*)$/, '/w640-rw/$1') : ''; };
  const yazilar = (j) => (Array.isArray(j?.blogYazilari) ? j.blogYazilari : []).map((y) => ({ et: (Array.isArray(y?.etiketler) ? y.etiketler : []).map((e) => yaz(e, 30)).filter(Boolean), r: kapak(y?.resim), ad: yaz(y?.baslik, 120), alt: y?.blogId === 'ali' ? 'ALİ YILDIZ' : y?.blogId === 'negron' ? 'NSONE' : yaz(y?.blogAd, 30), ozet: yaz(y?.ozet, 160), href: guvenli(y?.link), t: Number(y?.tarih) || 0 })).filter((y) => y.ad && y.href).sort((a, b) => b.t - a.t);
  const gun = (t) => { const d = new Date(t); return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }); };
  const kart = (y) => {
    const r = el('span', { class: 'gs-kr' }), a = el('a', { class: 'gs-kart', href: y.href, target: '_blank', rel: 'noopener noreferrer', draggable: 'false', 'data-cz': CZ[kucuk(y.et[0] || '')] || 'gazete' }, r, ...(y.et[0] ? [el('span', { class: 'gs-ke' }, y.et[0])] : []), el('b', {}, y.ad), ...(y.ozet ? [el('p', {}, y.ozet)] : []), el('span', { class: 'gs-ka' }, el('span', {}, y.alt), ...(y.t ? [el('time', {}, gun(y.t))] : [])));
    if (!y.r) { a.classList.add('yok'); return a; }
    const i = el('img', { alt: '', width: '640', height: '360', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' }); i.addEventListener('error', () => { i.remove(); a.classList.add('yok'); }); i.src = y.r; r.append(i); return a;
  };
  const raf = (ad, sinif, L) => {
    const o = el('div', { class: 'gs-ray' }, ...L.map(kart)), say = el('span', { class: 'gs-say', 'aria-hidden': 'true' }), son = () => Math.abs(o.scrollLeft) >= o.scrollWidth - o.clientWidth - 2;
    const d = (y, yon, s) => { const b = el('button', { type: 'button', class: 'car-btn ' + s, title: yon, 'aria-label': ad + ': ' + yon.toLocaleLowerCase('tr') }); b.addEventListener('click', () => o.scrollTo({ left: y > 0 && son() ? 0 : o.scrollLeft + y * Math.max(o.firstElementChild.offsetWidth, o.clientWidth * .7), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' })); return b; };
    const no = () => { const k = [...o.children], q = o.getBoundingClientRect(); let n = k.findIndex((x) => x.getBoundingClientRect().left >= q.left - 4); if (o.scrollWidth > o.clientWidth + 2 && son()) n = k.length - 1; say.textContent = Math.max(0, n) + 1 + ' / ' + k.length; };
    o.addEventListener('scroll', no, { passive: true }); new ResizeObserver(no).observe(o);
    return el('section', { class: 'gs-raf ' + sinif, 'aria-label': ad }, el('div', { class: 'gs-rb' }, el('h2', {}, ad), say, d(-1, 'Geri', 'car-prev'), d(1, 'İleri', 'car-next')), o);
  };
  const raflar = async (once) => {
    let L; try { const r = await fetch(LISTE, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) }); L = yazilar(r.ok ? await r.json() : null); } catch { return; }
    const disi = (y) => y.et.some((e) => kucuk(e) === 'öneri'), A = L.filter((y) => !disi(y)).slice(0, 12), B = L.filter(disi).slice(0, 12);
    if (A.length) once.before(raf('Yazılar', 'gs-yazi', A)); if (B.length) once.before(raf('Konu dışı', 'gs-disi', B));
  };
  const kur = () => {
    const m = D.querySelector('.izgara > main'), l = D.getElementById('liste'); if (!m || !l || l.parentNode !== m || D.querySelector('.gs-site')) return;
    m.insertBefore(el('section', { class: 'gs-site', 'aria-label': 'Sitelerimiz' }, el('h2', {}, 'Sitelerimiz'), el('div', {}, ...SITE.map(([ad, alt, cz, href]) => { const ic = [el('b', {}, ad), ...(alt ? [el('span', {}, alt)] : [])]; return href ? el('a', { class: 'gs-sk', 'data-cz': cz, href, target: '_blank', rel: 'noopener', 'aria-label': ad + ' (yeni sekmede açılır)' }, ...ic) : el('div', { class: 'gs-sk burada', 'data-cz': cz, 'aria-current': 'page' }, ...ic); }))), l);
    raflar(m.querySelector('.gs-site'));
  };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', kur); else kur();
})();
