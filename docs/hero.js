/* Ana sayfa slaytı: Saved'deki on resim. Slaytlar yan yanadır, parmağı birebir izler; sıradaki kenardan görünür.
   6 saniyede bir kendiliğinden geçer; dokununca, odaklanınca ya da üzerine gelince durur. Çizgi/nokta dizisi yoktur, yalnız "1 / 10" yazar.
   ← → tuşları ve bilgisayarda ok düğmeleriyle gezilir; resme dokununca, F ya da sağ üstteki düğmeyle tam ekran açılır.
   Tam ekran on resmin hepsini gezen medya vitrinidir (vitrin.js: yakınlaştır, döndür, indir, kopyala, kayan pencere…).
   Alttaki renkli başlık slaytın Blogger etiket sayfasını açar. */
import { open as openVitrin } from './vitrin.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) { if (v == null) continue; if (n.includes('-')) e.setAttribute(n, v); else e[n] = v; } e.append(...k); return e; };

const U = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1920&q=85`;
const B = (l) => 'https://negronshow.blogspot.com/search/label/' + l;
/* Saved'deki BLOGGER_SLIDES ile aynı (Blogger sec_Carousel: Image01–Image10) */
const SLIDES = [
  ['Sinema', 'Video', U('1536440136628-849c177e76a1'), B('%C3%B6neri')],
  ['NSONE', 'Keşif', U('1508739773434-c26b3d09e071'), B('videolar')],
  ['Oyun', 'Eğlence', U('1538481199705-c710c4e965fc'), B('oyun')],
  ['Sistem', 'Terminal', U('1587202372775-e229f172b9d7'), B('bilgisayar')],
  ['YapayZeka', 'İnovasyon', U('1620712943543-bcc4688e7485'), B('teknoloji')],
  ['Mobil', 'Android', U('1556656793-08538906a9f8'), B('telefon')],
  ['Kod', 'Yazılım', U('1555066931-4365d14bab8c'), B('programlama')],
  ['Medya', 'Televizyon', U('1461151304267-38535e780c79'), B('televizyon')],
  ['Tasarım', 'Sanat', U('1579783900882-c0d3dad7b119'), B('sanat')],
  ['Finans', 'Ekonomi', U('1642543492481-44e81e3914a7'), B('ticaret')],
];
const FALLBACK = U('1526374965328-7f61d4dc18c5');
const ZOOM = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';

const OK = (yon) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${yon < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
const RENK = [2, 5, 1, 0, 4, 6, 3, 7, 2, 5];

function build() {
  const home = $('.homeIn'); if (!home || $('#sldW')) return;
  const azM = matchMedia('(prefers-reduced-motion:reduce)'), az = { get matches() { return azM.matches || document.documentElement.classList.contains('noMotion'); } }; let cur = 0, yazan = -1, son = 0, dur = false, oturma = 0;
  const slides = SLIDES.map(([title, sub, img, href], i) => {
    const im = el('img', { className: 'okI', src: img, alt: '', draggable: false, decoding: 'async', loading: i ? 'lazy' : 'eager' });
    im.onerror = () => { if (im.dataset.fb !== '1') { im.dataset.fb = '1'; im.src = FALLBACK; } else im.style.visibility = 'hidden'; };
    return el('div', { className: 'okS', role: 'group', 'aria-label': `${title}, ${i + 1} / ${SLIDES.length}`, 'data-pk': RENK[i] }, el('div', { className: 'okR' }, im),
      el('a', { className: 'sldL okL', href, target: '_blank', rel: 'noopener noreferrer', title, draggable: false, 'aria-label': title + ' etiketini aç' }, el('b', { textContent: title }), el('span', { textContent: sub })));
  });
  const o = el('div', { className: 'okO' }, ...slides), say = el('span', { className: 'okN', 'aria-hidden': 'true' });
  const prev = el('button', { type: 'button', className: 'car-btn', 'aria-label': 'Önceki slayt', title: 'Önceki', innerHTML: OK(-1) }), next = el('button', { type: 'button', className: 'car-btn', 'aria-label': 'Sonraki slayt', title: 'Sonraki', innerHTML: OK(1) });
  const zoom = el('button', { type: 'button', className: 'sldZoom', title: 'Tam ekran', 'aria-label': 'Tam ekran', innerHTML: ZOOM });
  const w = el('div', { className: 'okW', id: 'sldW', tabIndex: 0, role: 'region', 'aria-roledescription': 'carousel', 'aria-label': 'Öne çıkanlar' }, o, el('div', { className: 'car-nav' }, prev, say, next, zoom));

  const adim = () => slides[1].offsetLeft - slides[0].offsetLeft || 1, yer = () => Math.min(slides.length - 1, Math.max(0, Math.round(o.scrollLeft / adim())));
  /* bilgisayarda üç resim yan yana durur: şerit 8. resimde biter. Sona gelince "10 / 10" yazar, ileri gidince başa döner */
  const sonda = () => o.clientWidth > 0 && o.scrollWidth > o.clientWidth + 2 && Math.abs(o.scrollLeft) >= o.scrollWidth - o.clientWidth - 2, no = () => (sonda() ? slides.length - 1 : cur), ileri = () => (sonda() ? 0 : cur + 1);
  const yaz = () => { yazan = no(); say.textContent = `${yazan + 1} / ${slides.length}`; slides.forEach((s, i) => s.classList.toggle('is-active', i === cur)); };
  const git = (n, b = az.matches ? 'instant' : 'smooth') => o.scrollTo({ left: n * adim(), behavior: b }), kul = (n) => { dur = true; const h = (n + slides.length) % slides.length; git(h, Math.abs(h - cur) > 1 ? 'instant' : undefined); };
  o.addEventListener('scroll', () => { const n = yer(); if (n !== cur || no() !== yazan) { cur = n; yaz(); } }, { passive: true });
  /* ekran dönünce ya da ana sayfa yeniden görününce aynı slaytta kalır */
  new ResizeObserver(() => { clearTimeout(oturma); if (o.clientWidth && Math.abs(o.scrollLeft - cur * adim()) > 2) { const c = cur; oturma = setTimeout(() => git(c, 'instant')); } }).observe(o);
  const viewer = (n = cur) => openVitrin(SLIDES.map(([title, , img], i) => ({ title, label: 'Fotoğraf', url: slides[i].querySelector('img').dataset.fb === '1' ? FALLBACK : img })), n);
  prev.onclick = () => kul(cur - 1); next.onclick = () => kul(ileri()); zoom.onclick = () => viewer(no());
  o.addEventListener('click', (e) => { const s = e.target.closest('.okS'); if (s && !e.target.closest('a')) viewer(slides.indexOf(s)); }); /* dokunulan resim açılır */
  for (const t of ['touchstart', 'pointerdown', 'wheel']) w.addEventListener(t, () => { dur = true; }, { passive: true });
  w.addEventListener('focusin', () => { son = Date.now(); });
  w.dataset.yan = ''; /* nav.js: ← → sayfayı çevirir */
  w.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); kul(cur - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); kul(ileri()); }
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); viewer(no()); }
  });
  /* görünürken kendiliğinden döner; ilk dokunuştan sonra bir daha dönmez */
  let gor = false; new IntersectionObserver((e) => { gor = e[0].isIntersecting; }, { threshold: .6 }).observe(w);
  const t = setInterval(() => { if (dur || az.matches || !w.isConnected) return clearInterval(t); if (gor && !document.hidden && !w.matches(':hover,:focus-within') && Date.now() - son > 6000 && !document.querySelector('dialog[open]') && !/cpOpen|vtrOpen/.test(document.documentElement.className)) { const n = ileri() % slides.length; git(n, n ? undefined : 'instant'); } }, 6000);

  const ntf = $('#ntf', home);
  const hiz = $('.pnHiz', home); if (ntf && ntf.parentElement === home) ntf.after(w); else if (hiz) hiz.before(w); else home.prepend(w);
  yaz();
}
window.defterHero = { slides: SLIDES };
if (window.defterApp) build(); else document.addEventListener('defter-ready', build, { once: true });
setTimeout(build, 0);
