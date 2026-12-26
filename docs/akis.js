/* Ana sayfanın dört bölümü: "Yazılar" (iki blogun son yazıları), "Konu dışı" (etiketi "öneri" olanlar), "Forum" (Saved tartışmaları) ve "Sitelerimiz".
   Yazı kartları bloglardakiyle aynıdır: kapak resmi bütün görünür (kesilmez), yazısı altındadır; resim gelmezse yerinde yazının konusunun çizimi durur.
   Yazılar site sahibinin kendi okuyucusundan (Google Apps Script), forum GitHub'ın herkese açık listesinden okunur; hiçbir şey gönderilmez.
   Gelen her şey güvenilmez veridir: yalnız textContent ile yazılır, yalnız https adresleri açılır. Liste bir saat saklanır;
   internet yoksa saklanan liste, o da yoksa yalnız sabit bağlantılar durur. Çizgi/nokta dizisi yoktur, yalnız "1 / 12" yazar. */
const $ = (s, r = document) => r.querySelector(s);
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null) continue; if (n.includes('-')) e.setAttribute(n, v); else e[n] = v; } e.append(...k.filter(Boolean)); return e; };

export const FEED = 'https://script.google.com/macros/s/AKfycbyaUSFxtkX8oUuB5OksKBqPIarPwpV_DRiCvpyElHYUG3m-l1Rv1vw_GTsIjYt4vJ5V/exec';
const CHAT = 'https://script.google.com/macros/s/AKfycby2BbaRplWrOLZDiTba4Wnn9LAy6m2IuIBDmhFS6aSYr-fagSGVKbw_PYb9aajK39jZ/exec';
const KONU = 'https://api.github.com/repos/Aleyulala/saved/discussions?per_page=10', TART = 'https://github.com/Aleyulala/saved/discussions';
const KEY = 'class-akis', SAAT = 36e5, BICIM = 2; /* saklanan listenin biçimi: 2'den beri resim ve etiket taşır */
/* çizim adları pano.css'teki [data-cz] kurallarındadır */
export const SITELER = [
  { ad: 'NSONE', alt: 'negronshow.blogspot.com', cz: 'kol', href: 'https://negronshow.blogspot.com/' },
  { ad: 'ALİ YILDIZ', alt: 'aleyulala.blogspot.com', cz: 'yildiz', href: 'https://aleyulala.blogspot.com/' },
  { ad: 'Saved', cz: 'bayrak', href: 'https://aleyulala.github.io/saved/' },
  { ad: 'Feed', cz: 'gazete', href: FEED + '?source=ali' },
  { ad: 'Chat', cz: 'sohbet', href: CHAT },
  { ad: 'Class', cz: 'kitap', burada: true },
];
/* forumun değişmeyen sayfaları (alt bilgideki "Forum" sütunuyla aynı) */
const SABIT = [
  { ad: 'Yeni konu aç', alt: 'Forum', cz: 'arti', href: TART + '/new/choose', dolu: true },
  { ad: 'İstekler', alt: 'Forum', cz: 'hedef', href: TART + '/?pli=1' },
  { ad: 'Topluluk', alt: 'Matrix odası', cz: 'kulaklik', href: 'https://matrix.to/#/#negronn-show:matrix.org' },
  { ad: 'Muhabbet', alt: 'NSONE', cz: 'sohbet', href: 'https://negronshow.blogspot.com/p/muhabbet.html' },
  { ad: 'Hakkında', alt: 'NSONE', cz: 'kitap', href: 'https://negronshow.blogspot.com/p/hakknda.html' },
];

const yaz = (s, n) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
export const guvenli = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x.href : ''; } catch { return ''; } };
/* kapak yalnız Blogger'ın resim sunucusundan gelir; kırpılmamış hâli istenir (küçük ve bütün) */
const RESIM = 'https://blogger.googleusercontent.com/img/';
export const kapak = (u) => { const h = guvenli(u); return h.startsWith(RESIM) ? h.replace(/\/(?:w|h|s)\d+[\w-]*\/([^/]*)$/, '/w640-rw/$1') : ''; };
/* konu → çizim (bloglardakiyle aynı); adlar pano.css'teki [data-cz] kurallarındadır */
const KONU_CZ = { bilgisayar: 'cip', oyun: 'kol', 'öneri': 'yildiz', programlama: 'kup', teknoloji: 'simsek', videolar: 'resim', telefon: 'sohbet', televizyon: 'kulaklik', dersler: 'kitap', bilim: 'kristal', haber: 'gazete', felsefe: 'hedef', 'sağlık': 'kalkan', 'mühendislik': 'roket', sanat: 'kilic', ticaret: 'kupa' };
const DISI = 'öneri', kucuk = (s) => s.toLocaleLowerCase('tr');
/** Okuyucunun yanıtı → [{ ad, alt, ozet, href, t, et, r }] (en yeni önce, en çok 12; adresi ya da başlığı bozuk olan atılır).
    disi: true → yalnız "Konu dışı" yazılar, false → onların dışındakiler, verilmezse hepsi. Süzme, 12'ye kesmeden önce yapılır. */
export function yazilar(j, disi) {
  const et = (y) => (Array.isArray(y?.etiketler) ? y.etiketler.map((e) => yaz(e, 30)).filter(Boolean) : []);
  return (Array.isArray(j?.blogYazilari) ? j.blogYazilari : []).filter((y) => disi == null || et(y).some((e) => kucuk(e) === DISI) === disi).map((y) => ({ et: et(y)[0] || '', r: kapak(y?.resim),  ad: yaz(y?.baslik, 120), alt: y?.blogId === 'ali' ? 'ALİ YILDIZ' : y?.blogId === 'negron' ? 'NSONE' : yaz(y?.blogAd, 30), ozet: yaz(y?.ozet, 160), href: guvenli(y?.link), t: Number(y?.tarih) || 0 }))
    .filter((y) => y.ad && y.href).sort((a, b) => b.t - a.t).slice(0, 12);
}
/** GitHub tartışmaları → [{ ad, alt, href, t }]; baştaki "#" (başlık işareti) atılır */
export function konular(j) {
  return (Array.isArray(j) ? j : []).map((k) => ({ ad: yaz(k?.title, 140).replace(/^#+\s*/, ''), alt: k?.comments > 0 ? `${Math.floor(k.comments)} cevap` : 'Konu', href: guvenli(k?.html_url), t: Date.parse(k?.created_at) || 0 }))
    .filter((k) => k.ad && k.href.startsWith(TART + '/')).slice(0, 10);
}
/* kimliksiz okuma sınırına takılırsa ya da internet yoksa: forumda bugün duran konu */
const YEDEK_KONU = [{ ad: '👋 SAVED Tartışmalarına Hoş Geldin!', alt: 'Konu', href: TART + '/1', t: Date.UTC(2026, 10, 6) }];

const sakli = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'), tem = (L) => (Array.isArray(L) ? L.filter((x) => typeof x?.ad === 'string' && guvenli(x.href)) : []); return { t: v.b === BICIM ? Number(v.t) || 0 : 0, b: v.b === BICIM ? BICIM : 0, y: tem(v.y), k: tem(v.k), f: tem(v.f) }; } catch { return { t: 0, b: 0, y: [], k: [], f: [] }; } };
const al = async (u) => { const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const gun = (t) => { if (!t) return ''; const d = new Date(t), b = new Date(); return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', ...(d.getFullYear() === b.getFullYear() ? {} : { year: 'numeric' }) }); };
const OK = (y) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${y < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
const dis = (p) => ({ target: '_blank', rel: 'noopener noreferrer', ...p });

const kare = (x, cz) => el('a', dis({ className: 'akK' + (x.dolu ? ' dolu' : ''), href: x.href, 'data-cz': x.cz || cz, draggable: false }),
  el('span', { className: 'akA' }, el('span', { textContent: x.alt || '' }), x.t ? el('time', { textContent: gun(x.t) }) : null), el('b', { textContent: x.ad }), x.ozet ? el('p', { textContent: x.ozet }) : null);

/* yazı kartı (blogdakinin aynısı): üstte bütün kapak, altında başlık, iki satır özet, en altta etiket kutusu, blog adı ve tarih. Kapağın üstüne hiçbir şey konmaz */
function kart(x) {
  const r = el('span', { className: 'akR' }), a = el('a', dis({ className: 'akK akP', href: x.href, 'data-cz': KONU_CZ[kucuk(x.et || '')] || 'gazete', draggable: false }), r,
    el('b', { textContent: x.ad }), x.ozet ? el('p', { textContent: x.ozet }) : null, el('span', { className: 'akA' }, x.et ? el('span', { className: 'akE', textContent: x.et }) : null, el('span', { className: 'akY' }, el('span', { textContent: x.alt || '' })), x.t ? el('time', { textContent: gun(x.t) }) : null));
  const src = kapak(x.r); if (!src) a.classList.add('yok');
  else { const i = el('img', { alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer', draggable: false, width: 640, height: 360 }); i.onerror = () => { i.remove(); a.classList.add('yok'); }; i.src = src; r.append(i); }
  return a;
}

/* ekranda TEK etkin kart: görünen rafların ortaya en yakın olanında baştaki kart */
const RAF = []; let secili = null;
function etkin() {
  const h = $('#home'); if (!h || h.hidden) return; const b = h.getBoundingClientRect(), m = b.top + b.height * .46; let en = null, u = 1e9;
  for (const o of RAF) { const r = o.getBoundingClientRect(); if (!r.height || r.bottom < b.top + 120 || r.top > b.bottom - 140) continue; const d = Math.abs((r.top + r.bottom) / 2 - m); if (d < u) { u = d; en = o; } }
  const k = en?.querySelector('[data-se]') || null; if (k === secili) return; secili?.removeAttribute('data-is'); k?.setAttribute('data-is', ''); secili = k;
}
const goz = typeof IntersectionObserver === 'function' ? new IntersectionObserver(etkin, { threshold: [0, .25, .5, .75, 1] }) : null;
/* selamın arkasındaki ışık: en yeni kapağın 24 piksellik kopyası. Adres sızmasın diye başvuru bilgisi gönderilmeden okunur; gelmezse düz ton durur */
let isik = '';
async function bant(u) {
  const k = kapak(u).replace('/w640-rw/', '/w24-rw/'); if (!k || k === isik) return; isik = k;
  try { const r = await fetch(k, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.ok && /^image\//.test(r.headers.get('content-type') || '')) document.documentElement.style.setProperty('--gx-kapak', `url("${URL.createObjectURL(await r.blob())}")`); } catch {}
}

/* yan yana kayan kareler; parmağı izler, sıradaki kenardan görünür */
function serit(id, baslik, yap = kare) {
  const o = el('div', { className: 'akO' }), say = el('span', { className: 'okN akN', 'aria-hidden': 'true' });
  const git = (y) => { const w = o.firstElementChild, a = w ? w.offsetWidth : 200, sonda = Math.abs(o.scrollLeft) >= o.scrollWidth - o.clientWidth - 2; o.scrollTo({ left: y > 0 && sonda ? 0 : o.scrollLeft + y * Math.max(a, o.clientWidth * .7), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('noMotion') ? 'instant' : 'smooth' }); };
  const d = (y, ad) => el('button', { type: 'button', className: 'car-btn akD', title: ad, 'aria-label': `${baslik}: ${ad.toLocaleLowerCase('tr')}`, innerHTML: OK(y), onclick: () => git(y) });
  const s = el('section', { className: 'akB', id, hidden: true, 'aria-label': baslik }, el('div', { className: 'hRow' }, el('h2', { textContent: baslik }), say, d(-1, 'Geri'), d(1, 'İleri')), o);
  const no = () => { const k = [...o.children]; if (!k.length) return; const sonda = o.scrollWidth > o.clientWidth + 2 && Math.abs(o.scrollLeft) >= o.scrollWidth - o.clientWidth - 2; let n = k.findIndex((x) => { const y = x.offsetLeft - k[0].offsetLeft, e = o.scrollLeft; return e < 0 ? y <= e + 4 : y >= e - 4; }); if (sonda) n = k.length - 1; n = Math.max(0, n); say.textContent = `${n + 1} / ${k.length}`;
    /* baştaki kart (yalnız değişince yazılır): görünümü pano.css "RAF" */
    if (k[n].hasAttribute('data-se')) return; o.querySelector('[data-se]')?.removeAttribute('data-se'); k[n].setAttribute('data-se', ''); o.style.setProperty('--gx-s', n); etkin(); };
  o.addEventListener('scroll', no, { passive: true }); new ResizeObserver(no).observe(o); RAF.push(o); goz?.observe(o);
  return { s, koy(L, cz) { const y = L.map((x) => x.href + x.ad + (x.r || '')).join('|'); if (o.dataset.y === y) return; o.dataset.y = y; o.replaceChildren(...L.map((x, i) => { const e = yap(x, cz); e.style.setProperty('--gx-i', i); return e; })); s.hidden = !L.length; o.scrollLeft = 0; no(); } };
}
function siteler() {
  const s = el('section', { className: 'akB', id: 'akSite', 'aria-label': 'Sitelerimiz' }, el('div', { className: 'hRow' }, el('h2', { textContent: 'Sitelerimiz' })));
  s.append(el('div', { className: 'akS' }, ...SITELER.map((x) => (x.burada
    ? el('div', { className: 'akK burada', 'data-cz': x.cz, 'aria-current': 'page' }, el('b', { textContent: x.ad }))
    : el('a', dis({ className: 'akK', href: x.href, 'data-cz': x.cz, 'aria-label': `${x.ad} (yeni sekmede açılır)` }), el('b', { textContent: x.ad }), x.alt ? el('span', { className: 'akA', textContent: x.alt }) : null)))));
  return s;
}

function build() {
  const home = $('.homeMain'); if (!home || $('#akSite')) return;
  const Y = serit('akYazi', 'Yazılar', kart), K = serit('akDisi', 'Konu dışı', kart), F = serit('akForum', 'Forum'), v = sakli();
  const ciz = () => { Y.koy(v.y); K.koy(v.k); bant([...v.y].sort((a, b) => b.t - a.t).find((x) => x.r)?.r); F.koy([...(v.f.length ? v.f : YEDEK_KONU), ...SABIT], 'forum'); };
  home.append(Y.s, K.s, F.s, siteler()); ciz();
  let calisiyor = false;
  const tazele = async () => {
    if (calisiyor || document.hidden || navigator.onLine === false || Date.now() - v.t < SAAT || $('#home')?.hidden) return; calisiyor = true;
    const [y, f] = await Promise.allSettled([al(FEED + '?format=json').then((j) => ({ y: yazilar(j, false), k: yazilar(j, true) })), al(KONU).then(konular)]); calisiyor = false;
    const yeni = y.value && (y.value.y.length || y.value.k.length); if (yeni) { v.y = y.value.y; v.k = y.value.k; v.b = BICIM; } if (f.value?.length) v.f = f.value;
    /* biri bile geldiyse bir saat beklenir; ikisi de gelmediyse ya da eldeki yazılar hâlâ eski biçimdeyse 10 dakika sonra yeniden denenir */
    v.t = yeni || (f.value?.length && v.b === BICIM) ? Date.now() : Date.now() - SAAT + 6e5; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {}
    ciz();
  };
  /* sayfa açılışını yavaşlatmaz: ana sayfa çizildikten sonra, boş anda okunur */
  setTimeout(() => (window.requestIdleCallback || setTimeout)(tazele), 1500); addEventListener('online', tazele); document.addEventListener('visibilitychange', tazele);
  /* Class başka bir ekranla açıldıysa (ilk açılış, defter adresi) akış ana sayfaya gelince okunur */ const ev = $('#home'); if (ev) new MutationObserver(tazele).observe(ev, { attributes: true, attributeFilter: ['hidden'] });
}
if (typeof document !== 'undefined') { if (window.defterApp) build(); else document.addEventListener('defter-ready', build, { once: true }); }
