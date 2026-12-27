/* Ana sayfanın bloglardan ve forumdan gelen kısmı: kanallar, sahne, "Yazılar", "Konu dışı" (etiketi "öneri" olanlar), "Forum", "Etiketler" ve "Sitelerimiz".
   Düzen ve kartlar bloglardakiyle aynıdır (tv.js): kapak bütün görünür, adı ve tek satır bilgisi altındadır; resim gelmezse yerinde konunun çizimi durur.
   Yazılar site sahibinin kendi okuyucusundan (Google Apps Script), forum GitHub'ın herkese açık listesinden okunur; hiçbir şey gönderilmez.
   Gelen her şey güvenilmez veridir: yalnız textContent ile yazılır, yalnız https adresleri açılır. Liste bir saat saklanır;
   internet yoksa saklanan liste, o da yoksa yalnız sabit bağlantılar durur. */
import { $, el, temiz as yaz, guvenli, kapak, kucuk, DISI, ilk, gun, kart, raf, oklar, sahne, kanallar, doseme } from './tv.js';
export { guvenli, kapak };

export const FEED = 'https://script.google.com/macros/s/AKfycbyaUSFxtkX8oUuB5OksKBqPIarPwpV_DRiCvpyElHYUG3m-l1Rv1vw_GTsIjYt4vJ5V/exec';
const CHAT = 'https://script.google.com/macros/s/AKfycby2BbaRplWrOLZDiTba4Wnn9LAy6m2IuIBDmhFS6aSYr-fagSGVKbw_PYb9aajK39jZ/exec';
const KONU = 'https://api.github.com/repos/Aleyulala/saved/discussions?per_page=10', TART = 'https://github.com/Aleyulala/saved/discussions';
const KEY = 'class-akis', SAAT = 36e5, BICIM = 3; /* saklanan listenin biçimi: 3'ten beri tek listedir (24 yazı, resim ve etiketle) */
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

/** Okuyucunun yanıtı → [{ ad, alt, ozet, href, t, et, r, d }] (en yeni önce, en çok 24; adresi ya da başlığı bozuk olan atılır). d: 1 → "Konu dışı" */
export function yazilar(j) {
  const et = (y) => (Array.isArray(y?.etiketler) ? y.etiketler.map((e) => yaz(e, 30)).filter(Boolean) : []);
  return (Array.isArray(j?.blogYazilari) ? j.blogYazilari : []).map((y) => ({ et: et(y)[0] || '', d: et(y).some((e) => kucuk(e) === DISI) ? 1 : 0, r: kapak(y?.resim), ad: yaz(y?.baslik, 120), alt: y?.blogId === 'ali' ? 'ALİ YILDIZ' : y?.blogId === 'negron' ? 'NSONE' : yaz(y?.blogAd, 30), ozet: yaz(y?.ozet, 160), href: guvenli(y?.link), t: Number(y?.tarih) || 0 }))
    .filter((y) => y.ad && y.href).sort((a, b) => b.t - a.t).slice(0, 24);
}
/** GitHub tartışmaları → [{ ad, alt, href, t }]; baştaki "#" (başlık işareti) atılır */
export function konular(j) {
  return (Array.isArray(j) ? j : []).map((k) => ({ ad: yaz(k?.title, 140).replace(/^#+\s*/, ''), alt: k?.comments > 0 ? `${Math.floor(k.comments)} cevap` : 'Konu', href: guvenli(k?.html_url), t: Date.parse(k?.created_at) || 0 }))
    .filter((k) => k.ad && k.href.startsWith(TART + '/')).slice(0, 10);
}
/* kimliksiz okuma sınırına takılırsa ya da internet yoksa: forumda bugün duran konu */
const YEDEK_KONU = [{ ad: '👋 SAVED Tartışmalarına Hoş Geldin!', alt: 'Konu', href: TART + '/1', t: Date.UTC(2026, 10, 6) }];

const sakli = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'), tem = (L) => (Array.isArray(L) ? L.filter((x) => typeof x?.ad === 'string' && guvenli(x.href)) : []); return { t: v.b === BICIM ? Number(v.t) || 0 : 0, b: v.b === BICIM ? BICIM : 0, y: tem(v.y), f: tem(v.f) }; } catch { return { t: 0, b: 0, y: [], f: [] }; } };
const al = async (u) => { const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const A = () => window.defterApp;

/* yazı ve konu → kart; ikisi de yeni sekmede açılır */
const yaziK = (y) => ({ ...y, alt: [ilk(y.et), gun(y.t)].filter(Boolean).join(' · '), sinif: 'akP' });
const konuK = (k) => ({ ...k, cz: k.cz || 'forum', r: '', alt: [k.alt, gun(k.t)].filter(Boolean).join(' · ') });
/** Sahneye çıkan altı yazı: kapağı olanlardan, önce ALİ blogu, her etiketten bir tane; yetmezse en yenilerle dolar */
export function secme(L) {
  const s = [], g = new Set(), var_ = L.filter((y) => y.r), sira = [...var_.filter((y) => y.alt === 'ALİ YILDIZ'), ...var_.filter((y) => y.alt !== 'ALİ YILDIZ')];
  for (const y of sira) if (!g.has(kucuk(y.et))) { g.add(kucuk(y.et)); s.push(y); }
  for (const y of sira) if (!s.includes(y)) s.push(y);
  return s.slice(0, 6);
}
/** En az iki yazısı olan etiketler, çok yazılı önce: [{ et, ad, L }] */
export function etiketler(L) {
  const m = new Map(); for (const y of L) { const k = kucuk(y.et); if (k) m.set(k, [...(m.get(k) || []), y]); }
  return [...m].filter(([, l]) => l.length > 1).sort((a, b) => b[1].length - a[1].length).map(([et, l]) => ({ et, ad: ilk(et), L: l }));
}

function siteler() {
  return el('section', { class: 'vt-raf', id: 'akSite', 'aria-labelledby': 'akSiteB' }, el('div', { class: 'vt-rb' }, el('h2', { id: 'akSiteB', text: 'Sitelerimiz' })),
    el('div', { class: 'vt-ks' }, SITELER.map((x, i) => (x.burada
      ? el('div', { class: 'vt-q', 'data-cz': x.cz, 'aria-current': 'page' }, el('b', { text: x.ad }))
      : el('a', { class: 'vt-q', 'data-g': i < 2 && '1', href: x.href, target: '_blank', rel: 'noopener noreferrer', 'data-cz': x.cz, 'aria-label': `${x.ad} (yeni sekmede açılır)` }, el('b', { text: x.ad }), x.alt && el('small', { text: x.alt }))))));
}

function build() {
  const hm = $('#home'); if (!hm || !$('#vtKn') || $('#akSite')) return;
  const v = sakli(), S = sahne($('#vtSn')), iz = $('#vtIz'), azalt = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('noMotion');
  let kn = '', yer = 0, E = [];
  const Y = raf({ id: 'akYazi', baslik: 'Yazılar', bicim: 'iki' }), K = raf({ id: 'akDisi', baslik: 'Konu dışı', bicim: 'iri', tumu: () => sec('e:' + DISI) }), F = raf({ id: 'akForum', baslik: 'Forum', bicim: 'uc' }), T = raf({ id: 'akEt', baslik: 'Etiketler', bicim: 'et' });
  for (const s of [Y.s, K.s, F.s, T.s, siteler()]) $(`[data-yer="${s.id}"]`)?.replaceWith(s);

  /* ---- kanallar: "Tümü" ana sayfadır; bir kanal seçilince yalnız o liste kalır, telefonun Geri tuşu ana sayfaya döndürür ---- */
  const N = kanallar($('#vtKn'), (k) => sec(k));
  const izCiz = () => {
    const e = kn.startsWith('e:') && E.find((x) => 'e:' + x.et === kn); iz.hidden = !e; if (!e) { iz.replaceChildren(); iz.pnI = ''; return; }
    const im = kn + e.L.map((y) => y.href).join(); if (iz.pnI === im) return; iz.pnI = im;
    iz.replaceChildren(el('div', { class: 'vt-ib' }, el('h2', { id: 'vtIzB', tabindex: '-1', text: e.ad }), el('span', { text: `${e.L.length} yazı` })), el('div', { class: 'vt-ig' }, e.L.map((y) => kart(yaziK(y)))));
  };
  function koy(k) { /* görünen kanalı değiştirir; geçmişe dokunmaz */
    if (k !== 'defter' && k && !E.some((e) => 'e:' + e.et === k)) k = '';
    if (k === kn) return; const eski = kn; if (!kn) yer = hm.scrollTop; kn = k;
    if (k) hm.dataset.kn = k === 'defter' ? 'defter' : 'et'; else delete hm.dataset.kn;
    N.sec(k); izCiz(); if (eski === 'defter' || k === 'defter') A()?.renderHome?.();
    hm.scrollTo({ top: k ? 0 : yer, behavior: 'instant' });
  }
  function sec(k) {
    if (k === kn) { hm.scrollTo({ top: 0, behavior: azalt() ? 'instant' : 'smooth' }); return; }
    const eski = kn; koy(k); if (kn === eski) return;
    if (kn) history[eski ? 'replaceState' : 'pushState']({ vtK: kn }, ''); else { yer = 0; hm.scrollTo({ top: 0, behavior: 'instant' }); if (history.state?.vtK) history.back(); }
  }
  /* app.js: Geri tuşu (don), ana sayfaya dönüş (sifirla), açık pencere kapanınca geri konan geçmiş kaydı (durum) */
  window.defterKanal = { get bu() { return kn; }, sec, don(k) { koy(typeof k === 'string' ? k : ''); if (kn && history.state?.vtK !== kn) history.replaceState({ vtK: kn }, ''); }, durum: () => (kn ? { vtK: kn } : null), sifirla() { if (!kn) return; koy(''); if (history.state?.vtK) history.replaceState(null, ''); } };
  $('#nbTum').onclick = () => sec('defter');
  /* defter rafı da öteki raflar gibi fareyle ilerler (tv.js oklar) */
  { const g = $('#nbGrid'), k = oklar(g, 'Not defterlerin'); if (k) { $('#rfNb .vt-rb').append(k); new MutationObserver(g.pnBak).observe(g, { childList: true, attributes: true, attributeFilter: ['class'] }); } }

  let ilkCizim = true;
  const ciz = (son) => {
    E = etiketler(v.y); N.koy([['', 'Tümü'], ['defter', 'Defterler'], ...E.map((e) => ['e:' + e.et, e.ad])]); N.sec(kn); izCiz();
    /* geç gelen liste, okur sahneye dokunduysa ya da aşağıdaysa gösterileni değiştirmez */
    if (ilkCizim || !S.im || (!S.elde && hm.scrollTop < 8 && !kn)) S.koy(secme(v.y).map((y) => ({ ...y, oz: y.ozet })));
    ilkCizim = false; const sn = $('#vtSn'); if (S.im || son) { sn.classList.remove('bekle'); sn.hidden = !S.im; }
    const Kd = v.y.filter((y) => y.d); Y.koy(v.y.filter((y) => !y.d).slice(0, 12).map(yaziK)); K.koy(Kd.map(yaziK), { say: Kd.length > 1 ? `${Kd.length} yazı` : '' });
    F.koy([...(v.f.length ? v.f : YEDEK_KONU), ...SABIT].map(konuK));
    doseme(T.o, E.map((e, i) => ({ ad: e.ad, et: e.et, n: e.L.length, r: e.L.find((y) => y.r)?.r, is: () => sec('e:' + e.et), i }))); T.s.hidden = E.length < 2;
  };
  ciz();
  let calisiyor = false;
  const tazele = async () => {
    if (navigator.onLine === false) return ciz(true);
    if (calisiyor || document.hidden || Date.now() - v.t < SAAT || hm.hidden) return; calisiyor = true;
    const [y, f] = await Promise.allSettled([al(FEED + '?format=json').then(yazilar), al(KONU).then(konular)]); calisiyor = false;
    const yeni = y.value?.length; if (yeni) { v.y = y.value; v.b = BICIM; } if (f.value?.length) v.f = f.value;
    /* biri bile geldiyse bir saat beklenir; ikisi de gelmediyse ya da eldeki yazılar hâlâ eski biçimdeyse 10 dakika sonra yeniden denenir */
    v.t = yeni || (f.value?.length && v.b === BICIM) ? Date.now() : Date.now() - SAAT + 6e5; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {}
    ciz(true);
  };
  /* sayfa açılışını yavaşlatmaz: ana sayfa çizildikten sonra, boş anda okunur. Saklanan liste yoksa sahne boş durmasın diye hemen */
  setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(() => tazele(), { timeout: 1500 }) : tazele()), v.y.length ? 1500 : 150); addEventListener('online', tazele); document.addEventListener('visibilitychange', tazele);
  /* Class başka bir ekranla açıldıysa (ilk açılış, defter adresi) akış ana sayfaya gelince okunur */ new MutationObserver(tazele).observe(hm, { attributes: true, attributeFilter: ['hidden'] });

  /* telefonda ad çubuğu sayfayla birlikte yukarı kayar, kanallar en üstte kalır (bloglardaki gibi) */
  const ust = $('#top'), DAR = matchMedia('(max-width:900px),(pointer:coarse) and (max-height:500px) and (min-width:560px)');
  const kay = () => { const y = !hm.hidden && DAR.matches && ust ? Math.min(hm.scrollTop, ust.offsetHeight) : 0; ust.style.translate = y > 0 ? `0 ${-y}px` : ''; };
  hm.addEventListener('scroll', kay, { passive: true }); DAR.addEventListener('change', kay); new MutationObserver(kay).observe(hm, { attributes: true, attributeFilter: ['hidden'] });
  document.dispatchEvent(new Event('class-kanal'));
}
if (typeof document !== 'undefined') { if (window.defterApp) build(); else document.addEventListener('defter-ready', build, { once: true }); }
