/* Televizyon arayüzünün ortak parçaları: kanallar, sahne, raf ve kart. Bloglardakiyle (docs/panel/blog-4.js) aynı düzendir; görünüşü pano.css'in "tv" katmanındadır.
   Class ve Saved bunu kendi içeriğiyle kullanır. Gelen her şey yalnız textContent ile yazılır, yalnız https adresleri açılır. Sahne kendiliğinden ilerlemez, çizgi/nokta dizisi yoktur, yalnız "1 / 6". */
export const $ = (s, r = document) => r.querySelector(s);
/** el('a', { class, href, onclick, text }, ...çocuklar); boş (null / false) değerler yazılmaz */
export const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null || v === false) continue; if (n === 'text') e.textContent = v; else if (n.startsWith('on')) e[n] = v; else e.setAttribute(n, v === true ? '' : v); } e.append(...k.flat().filter(Boolean)); return e; };
export const temiz = (s, n) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
export const guvenli = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x.href : ''; } catch { return ''; } };
/* kapak yalnız Blogger'ın resim sunucusundan gelir; kırpılmamış hâli istenir */
const RESIM = 'https://blogger.googleusercontent.com/img/';
export const kapak = (u, en = 640) => { const h = guvenli(u); return h.startsWith(RESIM) ? h.replace(/\/(?:w|h|s)\d+[\w-]*\/([^/]*)$/, `/w${en}-rw/$1`) : ''; };
export const kucuk = (s) => String(s || '').toLocaleLowerCase('tr');
export const DISI = 'öneri';
export const ilk = (s) => (kucuk(s) === DISI ? 'Konu dışı' : s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : '');
/* konu → çizim; adlar stil dosyasındaki [data-cz] kurallarındadır */
const KONU_CZ = { bilgisayar: 'cip', oyun: 'kol', 'öneri': 'yildiz', programlama: 'kup', teknoloji: 'simsek', videolar: 'resim', telefon: 'sohbet', televizyon: 'kulaklik', dersler: 'kitap', bilim: 'kristal', haber: 'gazete', felsefe: 'hedef', 'sağlık': 'kalkan', 'mühendislik': 'roket', sanat: 'kilic', ticaret: 'kupa' };
export const cizim = (et) => KONU_CZ[kucuk(et)] || 'gazete';
const tarih = (t, ay) => (t > 0 ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: ay, year: 'numeric' }) : '');
export const gun = (t) => tarih(t, 'short'), uzunGun = (t) => tarih(t, 'long');
const DAR = typeof matchMedia === 'function' ? matchMedia('(max-width:900px),(pointer:coarse) and (max-height:500px) and (min-width:560px)') : { matches: false, addEventListener() {} }; /* Node testleri */
const yum = () => (matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('noMotion') ? 'instant' : 'smooth');
const gelmedi = (e) => e.target.parentNode?.classList.add('vt-yok');
/* dış adres yeni sekmede açılır; "is" verilirse düğmedir ve o çalışır */
const hedef = (y) => (y.is ? { type: 'button', onclick: y.is } : { href: y.href, target: '_blank', rel: 'noopener noreferrer' });
const etk = (y) => (y.is ? 'button' : 'a');
const resim = (src, w, h, ek = {}) => el('img', { alt: '', width: w, height: h, decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false', onerror: gelmedi, ...ek, src });

/** Fareli ekranda raf başlığının sonunda iki ok (bloglardaki gibi): kayacak yer yoksa görünmez, uçta söner. Dokunmalı ekranda hiç kurulmaz, kaydırırken bir şey ölçülmez. */
const OKLU = typeof matchMedia === 'function' && matchMedia('(hover:hover) and (pointer:fine)').matches;
export function oklar(o, ad) {
  if (!OKLU) return null;
  const git = (y) => o.scrollBy({ left: y * (getComputedStyle(o).direction === 'rtl' ? -1 : 1) * o.clientWidth * 0.85, behavior: yum() });
  const ok = (s, t, y) => el('button', { type: 'button', class: 'pn-ok' + s, title: t, 'aria-label': `${ad}: ${t.toLocaleLowerCase('tr')}`, onclick: () => git(y) }), g = ok(' geri', 'Geri', -1), i = ok('', 'İleri', 1), k = el('span', { class: 'pn-oklar' }, g, i);
  o.pnBak = () => { const y = Math.abs(o.scrollLeft), son = o.scrollWidth - o.clientWidth; k.hidden = son <= 4; g.disabled = y < 8; i.disabled = y > son - 8; };
  o.addEventListener('scroll', o.pnBak, { passive: true }); new ResizeObserver(o.pnBak).observe(o); return k;
}

/** Kapak kutusu: resim bütün görünür; yoksa ya da gelmezse yerinde konunun çizimi durur. */
export function kapakKutusu(y, en = 480) { const r = kapak(y.r, en) || y.src || ''; return el('span', { class: 'vt-dk' + (r ? '' : ' vt-yok') }, r && resim(r, 640, 360, { loading: 'lazy' })); }

/** Kart: bütün kapak + ad + tek satır bilgi. y: { ad, href | is, alt, r, cz, id } */
export function kart(y, en) {
  return el(etk(y), { class: 'vt-c' + (y.sinif ? ' ' + y.sinif : ''), 'data-cz': y.cz || cizim(y.et), 'data-id': y.no, draggable: 'false', ...hedef(y) }, kapakKutusu(y, en), el('b', { text: y.ad }), y.alt && el('small', { text: y.alt }));
}

/** Raf: başlık (yalnız yazı, sayı ve "Tümü") + yana kayan kartlar. bicim: iri | iki | uc | sira | (boş) orta */
export function raf({ id, baslik, bicim, tumu, sinif }) {
  const n = el('span', { class: 'vt-n' }), o = el('div', { class: 'vt-rf' }), t = tumu && el('button', { class: 'vt-tm', type: 'button', text: 'Tümü', 'aria-label': `Tümü: ${baslik}`, onclick: tumu }), k = oklar(o, baslik);
  const s = el('section', { class: 'vt-raf' + (sinif ? ' ' + sinif : ''), id, 'data-b': bicim, 'aria-labelledby': id + '-b', hidden: true }, el('div', { class: 'vt-rb' }, el('h2', { id: id + '-b', text: baslik }), n, t, k), o);
  return { s, o, koy(L, { say = '', yap = kart } = {}) { const im = L.map((x) => [x.href, x.ad, x.alt, x.r].join()).join('|'); if (o.pnI === im) return; o.pnI = im; o.replaceChildren(...L.map((x) => yap(x))); n.textContent = say; s.hidden = !L.length; s.toggleAttribute('data-az', L.length < 7); o.scrollLeft = 0; o.pnBak?.(); } };
}

/** Sahne: seçili yazının bütün kapağı, adı ve düğmesi; altında (ALİ yerleşiminde bilgisayarda yanında) küçük kapaklar.
    L: [{ ad, href | is, et, oz, t, r, dugme, bilgi, cz }] (en çok 6). Aynı liste yeniden verilirse hiçbir şey olmaz. */
export function sahne(kok) {
  let SN = null;
  /* tablet dik çevrilince (Saved'de sahne sayfaya geri takılınca) sıra seçili yazıda durur */
  const yerles = () => { const a = DAR.matches && SN?.i > 0 && $('.vt-ak', kok); if (a) a.scrollTo({ left: SN.i * a.clientWidth, behavior: 'instant' }); }; DAR.addEventListener('change', yerles);
  return {
    yerles,
    /* okur sahneye dokunduysa ya da ilk slaytta değilse altından değiştirilmez */
    get elde() { return !!SN && (SN.el || SN.i > 0); }, get im() { return SN?.im || ''; },
    koy(L) {
      L = L.slice(0, 6); const im = L.map((y) => (y.href || '') + y.ad).join(' '); if (!L.length || SN?.im === im) return; const S = SN = { im, i: -1, kil: 0, el: false }, n = L.length, no = el('span', { class: 'vt-no', 'aria-hidden': 'true' });
      const buyuk = (y) => kapak(y.r, DAR.matches ? 960 : 1280);
      S.k = L.map((y, i) => { const r = buyuk(y), kck = kapak(y.r, 320), d = y.dugme || 'Oku', k = el('div', { class: 'vt-k', role: 'group', 'data-id': y.no, 'aria-label': `${i + 1} / ${n}`, 'data-cz': y.cz || cizim(y.et) },
        el(etk(y), { class: 'vt-r' + (r ? '' : ' vt-yok'), tabindex: '-1', 'aria-hidden': 'true', ...hedef(y) }, r && kck && el('img', { class: 'vt-kc', alt: '', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false', onerror: (e) => e.target.remove(), src: kck }), r && el('img', { alt: '', width: 1280, height: 720, decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false', onerror: gelmedi, ...(i ? { 'data-r': r } : { fetchpriority: 'high', src: r }) })),
        el('div', { class: 'vt-y' }, el('p', { class: 'vt-u', text: y.ust || ilk(y.et) || 'Yeni' }), el('h2', {}, el(etk(y), { tabindex: '-1', text: y.ad, ...hedef(y) })), el('p', { class: 'vt-o', text: y.oz || '' }), el('div', { class: 'vt-b' }, el(etk(y), { class: 'vt-ok', 'aria-label': `${d}: ${y.ad}`, text: d, ...hedef(y) }), el('time', { text: y.bilgi || uzunGun(y.t) })))); /* büyük kapak gelene kadar arkasında küçük kopyası durur */ return k; });
      const sec = (i, kay) => { if (!S.k[i] || SN !== S) return; if (kay && DAR.matches) { S.kil = Date.now() + 700; ak.scrollTo({ left: i * ak.clientWidth, behavior: yum() }); } if (i === S.i) return; S.k[S.i]?.removeAttribute('data-a'); S.m[S.i]?.removeAttribute('aria-current'); S.i = i; S.k[i].setAttribute('data-a', ''); S.m[i].setAttribute('aria-current', 'true'); no.textContent = `${i + 1} / ${n}`; for (const x of [i, i + 1, i - 1]) { const g = S.k[x] && $('img[data-r]', S.k[x]); if (g) { g.src = g.getAttribute('data-r'); g.removeAttribute('data-r'); } } const a = S.m[i]; sr.scrollTo({ left: a.offsetLeft - (sr.clientWidth - a.offsetWidth) / 2, behavior: yum() }); };
      /* dokunmada ilk basış yazıyı sahneye getirir, sahnedekine basınca açılır; farede ve kumandada seçim üzerine gelince olur */
      S.m = L.map((y, i) => { const r = kapak(y.r, 320), h = hedef(y), a = el(etk(y), { class: 'vt-m' + (r ? '' : ' vt-yok'), 'aria-label': y.ad, 'data-cz': y.cz || cizim(y.et), draggable: 'false', ...h }, r && resim(r, 320, 180), el('b', { 'aria-hidden': 'true', text: y.ad }));
        a.onpointerenter = (e) => { if (e.pointerType === 'mouse') { clearTimeout(S.z); S.z = setTimeout(() => { S.el = true; sec(i); }, 110); } }; a.onpointerleave = () => clearTimeout(S.z); a.onpointerdown = (e) => { S.p = e.pointerType; }; a.onfocus = () => { if (a.matches(':focus-visible')) { S.el = true; sec(i, true); } };
        a.onclick = (e) => { S.el = true; const dk = S.p && S.p !== 'mouse' && i !== S.i; S.p = ''; if (dk) { e.preventDefault(); sec(i, true); } else h.onclick?.(e); }; return a; });
      const ak = el('div', { class: 'vt-ak' }, S.k), sr = el('div', { class: 'vt-sr' }, S.m);
      ak.addEventListener('touchstart', () => { S.el = true; }, { passive: true }); ak.addEventListener('scroll', () => { if (Date.now() > S.kil && DAR.matches) sec(Math.round(ak.scrollLeft / (ak.clientWidth || 1))); }, { passive: true }); ak.addEventListener('scrollend', () => { S.kil = 0; });
      kok.replaceChildren(ak, no, sr); kok.hidden = false; sec(0);
    },
  };
}

/** Kanallar: L = [[anahtar, ad]…]; sec(anahtar) okur seçince çağrılır. */
export function kanallar(nav, sec) {
  const ic = nav.firstElementChild || nav.appendChild(el('div')); let bu = '';
  const isaretle = () => { for (const b of ic.children) b.dataset.kn === bu ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); const a = $('[aria-current]', ic); if (a) ic.scrollTo({ left: a.offsetLeft - (ic.clientWidth - a.offsetWidth) / 2, behavior: 'instant' }); };
  return {
    koy(L) { const im = L.join('|'); if (ic.pnI === im) return; ic.pnI = im; const od = ic.contains(document.activeElement) && document.activeElement.dataset.kn; ic.replaceChildren(...L.map(([k, ad]) => el('button', { type: 'button', 'data-kn': k, text: ad, onclick: () => sec(k) }))); isaretle(); if (od != null && od !== false) [...ic.children].find((b) => b.dataset.kn === od)?.focus({ preventScroll: true }); },
    sec(k) { bu = k; isaretle(); }, odak() { $('[aria-current]', ic)?.focus({ preventScroll: true }); },
  };
}

/** Etiket döşemesi: L = [{ ad, n, r, is }] (en çok yazısı olan önce). Boylar bloglardaki gibidir: telefonda ilki boydan boya, geniş ekranda biri büyük, biri geniş. */
export function doseme(o, L) {
  const im = L.map((x) => x.ad + x.n).join('|'); if (o.pnI === im) return; o.pnI = im; const m = L.length, tek = m % 2 === 1; /* geniş ekranda 12 sütun: 7+ kutuda ilki büyük (6 sütun, iki satır), gerisi 3'er */
  const son = m >= 5 ? (m - 5) % 4 : m % 4;
  o.replaceChildren(...L.map((x, i) => { const r = kapak(x.r, 480), b = m >= 5 && !i, kalan = m >= 5 ? i >= m - son : m < 5, sp = b ? 6 : kalan && (m < 5 ? m : son) ? 12 / (m < 5 ? m : son) : 3;
    return el('button', { type: 'button', class: 'vt-e' + (r ? '' : ' vt-yok'), 'data-cz': cizim(x.et), 'data-vs': b ? 'b' : sp > 4 ? 'g' : null, style: `--st:${tek && !i ? 4 : 2};--sp:${sp}`, onclick: x.is, 'aria-label': `${x.ad}: ${x.n} yazı` }, r && resim(r, 480, 270, { loading: 'lazy' }), el('b', { text: x.ad }), el('small', { text: x.n })); }));
}
