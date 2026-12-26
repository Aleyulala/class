/* Plus UI 4 — blog. Temanın <head> bölümünden, ilk boyamadan önce çalışır: kartlar sayfa okunurken renklenir, sonradan hiçbir şey zıplamaz.
   Temanın parçalarını silmez ve taşımaz; yalnız işaret ekler, birkaç yardımcı düğme koyar. Yalnız textContent; dışarıya istek atılmaz (tek istek blogun kendi yazı listesine: etiket rafları). */
(() => {
  'use strict';
  const D = document, K = D.documentElement, stil = D.querySelector('link[rel="stylesheet"][href*="blog-4.css"]');
  /* betik stil dosyasından önce geldiyse onu bekler (4 sn içinde gelmezse temadaki betik vazgeçer, önceki görünüm kalır) */
  if (stil && !stil.sheet) stil.addEventListener('load', kur, { once: true }); else kur();
  function kur() {
  if (!K.dataset.plus4 || K.dataset.pn4) return;
  /* eski tarayıcı (katman, :has, svh bilmeyen televizyon ve telefonlar) ya da gelmeyen stil dosyası: önceki görünüm olduğu gibi kalır */
  if (!window.CSSLayerBlockRule || !CSS.supports('selector(:has(a))') || !CSS.supports('height:1svh') || !CSS.supports('color:color-mix(in srgb,red,blue)') || !CSS.supports('selector(:nth-child(even of a))') || !getComputedStyle(K).getPropertyValue('--pn-g').trim()) { if (stil) stil.disabled = true; K.removeAttribute('data-plus4'); return; }
  K.dataset.pn4 = '1';
  /* Renk. Blogun kendi rengi, tanıtımdaki profil resminden: ALİ YILDIZ altın sarısı (4), NSONE petrol yeşili (9). Renk seçmemiş okur ile bizim daha önce
     maviye (11) çevirdiğimiz okur bir kez bu renge geçer; sonradan başka renk seçen onda kalır.
     Temanın kumanda betiği kayıtlı 11'i her açılışta griye (0) çevirir: mavi seçen okurun mavisi, o betikten sonra (boyamadan önce) geri konur.
     Son görülen renk saklanır: temanın betiği gelene kadar sayfa yanlış renkte görünmesin. */
  const yaz4 = (k, v) => { try { localStorage.setItem(k, v); } catch { /* depolama kapalı */ } }, oku4 = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const KENDI = K.dataset.plus4 === 'ali' ? 4 : 9, TON = { 4: '#ecb22e #dda21f', 9: '#4fa9ad #2f7478', 11: '#60cdff #1a73e8' };
  const GOR = 'PLUS_UI_APPEARANCE', gor = () => { try { const p = JSON.parse(oku4(GOR) || '{}'); return p && typeof p === 'object' && !Array.isArray(p) ? p : null; } catch { return null; /* bozuk kayıt: temaya bırakılır */ } };
  if (oku4('pn4-renk') !== '3') { yaz4('pn4-renk', '3'); const p = gor(); if (p && (!p.theme || p.theme === 11)) { yaz4(GOR, JSON.stringify({ ...p, theme: KENDI })); yaz4('pn4-ac', TON[KENDI]); } }
  let mavi = gor()?.theme === 11;
  const maviKal = () => { if (!mavi) return; const p = gor(); if (p && !p.theme) yaz4(GOR, JSON.stringify({ ...p, theme: 11 })); if (!K.classList.contains('th0')) return; const u = window.PU?.ui; if (typeof u?.sT === 'function') u.sT(11); if (K.classList.contains('th0')) K.classList.replace('th0', 'th11'); };
  D.addEventListener('click', (e) => { const t = e.target.closest?.('.thmP [data-theme]'); if (t) mavi = t.dataset.theme === '11'; }, true);
  D.addEventListener('DOMContentLoaded', () => setTimeout(maviKal)); addEventListener('load', maviKal); addEventListener('pagehide', maviKal);
  /* başka sekmede renk seçildiyse bu sekme onu geri çevirmez */
  addEventListener('storage', (e) => { if (e.key === GOR) mavi = gor()?.theme === 11; });
  { const m = /^(#[0-9a-f]{6}) (#[0-9a-f]{6})$/i.exec(oku4('pn4-ac') || ''); if (m) { K.style.setProperty('--pn-a0', m[1]); K.style.setProperty('--pn-a1', m[2]); } }
  const sakla = () => { if (!K.classList.contains('thS')) return; const s = getComputedStyle(K), n = [4, 9, 11].find((x) => K.classList.contains('th' + x)), r = n ? TON[n] : [14, 22].map((n) => s.getPropertyValue('--th-' + n).trim()).join(' '); if (oku4('pn4-ac') !== r) yaz4('pn4-ac', r); };
  addEventListener('load', sakla); new MutationObserver(() => { maviKal(); sakla(); }).observe(K, { attributes: true, attributeFilter: ['class'] });
  const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)], az = matchMedia('(prefers-reduced-motion:reduce)'), yum = () => (az.matches ? 'instant' : 'smooth');
  const el = (t, o = {}, ...c) => { const e = D.createElement(t); for (const [k, v] of Object.entries(o)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k === 'class' ? (e.className = v) : e.setAttribute(k, v); e.append(...c); return e; };

  /* kategori -> çizim (bkz. ortak.css): bilinen adlar elle seçildi, yenileri adından hesaplanır (hep aynı çizim). Renk tektir: temanın rengi */
  const BIL = { bilgisayar: 9, oyun: 8, 'öneri': 14, programlama: 3, teknoloji: 7, videolar: 13, telefon: 15, televizyon: 10, dersler: 12, bilim: 0, haber: 11, felsefe: 4, 'sağlık': 1, 'mühendislik': 6, sanat: 5, ticaret: 2 };
  const cizim = (ad) => { ad = String(ad || '').trim().toLocaleLowerCase('tr'); if (Object.hasOwn(BIL, ad)) return BIL[ad]; let h = 7; for (const c of ad) h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 8; };
  const etiket = (a) => { const m = /\/search\/label\/([^?#]+)/.exec(a?.getAttribute('href') || ''); try { return m ? decodeURIComponent(m[1]) : ''; } catch { return ''; } };
  const boya = (e, k) => { k = String(k); if (e.getAttribute('data-pk') !== k) e.setAttribute('data-pk', k); };

  /* gelmeyen resmin yerinde tarayıcının kırık resim simgesi durmaz (yazının içindekiler olduğu gibi kalır: açıklaması okunur) */
  const kirik = (i) => { if (i.tagName === 'IMG' && (!i.closest('#postBody,.pS,dialog') || i.closest('.post-media-slider')) && !i.classList.contains('imgThm')) i.classList.toggle('pn-kirik', !i.naturalWidth); };
  D.addEventListener('error', (e) => kirik(e.target), true); D.addEventListener('load', (e) => { if (e.target.classList?.contains('pn-kirik')) kirik(e.target); }, true); D.querySelectorAll('img').forEach((i) => { if (i.complete && i.getAttribute('src')) kirik(i); });
  /* resim gelmediyse kart yazıyla, kendi çizimiyle durur */
  const resim = (a) => { const i = $('.imgThm', a); if (!i || i.pn) return; i.pn = 1; const yok = () => { a.classList.add('pn-yok'); }; i.addEventListener('error', yok); i.addEventListener('load', () => { if (i.naturalWidth > 1) { a.classList.remove('pn-yok'); a.classList.toggle('pn-dik', i.naturalWidth < i.naturalHeight); } }); if (i.complete && i.src && !/^data:/.test(i.src)) i.naturalWidth ? a.classList.toggle('pn-dik', i.naturalWidth < i.naturalHeight) : yok(); };

  /* etiketler başlangıç ekranı gibi: en çok yazısı olan büyük kare, sonraki geniş, adı kısa iki tanesi küçük kare, ötekiler geniş (ölçüler ev-nsone.css'te) */
  const karele = (S) => {
    /* ALİ: en çok yazısı olan boydan boya, ötekiler ikişer ikişer; tek kalan son etiket de boydan boya. Tonlar dama tahtası gibi dizilir (ölçüler ev-kapak.css'te) */
    if (K.dataset.plus4 === 'ali') return S.forEach((a, i) => { a.dataset.b = !i ? 'b' : i === S.length - 1 && i % 2 ? 'gg' : 'g'; a.dataset.tn = !i ? 0 : [1, 2, 2, 0, 1, 2][(i - 1) % 6]; });
    if (K.dataset.plus4 !== 'nsone') return;
    const kisa = S.length > 4 ? S.slice(2).filter((a) => etiket(a).length <= 9).slice(0, 2) : [], iki = kisa.length === 2; let birim = 0;
    S.forEach((a, i) => { const b = !i ? 'b' : iki && kisa.includes(a) ? 'k' : 'g'; a.dataset.b = b; birim += { b: 4, g: 2, k: 1 }[b]; if (b === 'k') a.style.order = 1; });
    if (birim % 4 && S.length > 1) S.filter((a) => a.dataset.b === 'g').at(-1).dataset.b = 'gg';
  };

  function isle() {
    for (const a of $$('article.ntry:not(.ps),article.itm')) { resim(a); if (a.hasAttribute('data-pk')) continue; const l = etiket($('.pLbls a', a)) || $('.pLbls [data-text]', a)?.getAttribute('data-text'); if (l) boya(a, cizim(l)); else if (D.readyState !== 'loading' && $('.pTtl,.iTtl', a)) boya(a, cizim(a.textContent.slice(0, 40))); }
    /* sıra: dolu, hafif, kutu rengi — yan yana iki kart aynı tonda olmaz. Hepsi aynı kategorideyse kutu renginde durur */
    for (const l of $$('#Blog01>.blogP,.aCat .blogP,.itemRp')) { const A = $$(':scope>article[data-pk]', l); if (A.length === l.pnN) continue; l.pnN = A.length; const tek = A.length > 1 && (D.body.matches('.onMt') && /^\/search\/label\//.test(location.pathname) || A.length > 3) && new Set(A.map((a) => a.dataset.pk)).size === 1; l.classList.toggle('pn-tek', tek); A.forEach((a, n) => { a.classList.toggle('pn-sade', tek || n % 3 === 2); a.classList.toggle('pn-hf', !tek && n % 3 === 1); }); }
    $$('.sldA:not([data-pk])').forEach((s) => { const l = $('.sldL', s); if (l) boya(s, cizim(etiket(l) || s.getAttribute('data-raw-title'))); });
    { const L = $$('.wL.Label .lbL>.s'); if (L.length && L.length !== isle.n) { isle.n = L.length; const S = L.map((a) => [a, +a.getAttribute('data-count') || 1]).sort((x, y) => y[1] - x[1]), en = S[0][1]; S.forEach(([a, n], i) => { boya(a, cizim(etiket(a))); if (!$('.pn-cz', a)) a.prepend(el('i', { class: 'pn-cz', 'aria-hidden': 'true' })); a.dataset.tn = i < 2 ? 0 : 1 + i % 2; a.style.setProperty('--n', n); a.style.setProperty('--y', (n / en).toFixed(3)); a.style.order = i; }); karele(S.map((x) => x[0])); } }
    $$('#tags .hL>a.s:not([data-pk])').forEach((a) => boya(a, cizim(etiket(a))));
    const bp = $('.onIt .blogP'); if (bp && !bp.hasAttribute('data-pk')) { const l = $('.brdCmb .lb a', bp); if (l) boya(bp, cizim(etiket(l))); else if (D.readyState !== 'loading') boya(bp, cizim($('h1.pTtl', bp)?.textContent)); }
    const bt = $('.onMt .blogT.hm'), h2 = bt && $('.title', bt); if (h2 && h2.textContent.trim() && !bt.hasAttribute('data-ust')) { const et = /^\/search\/label\/([^/?#]+)/.exec(location.pathname); let ad = h2.textContent.trim(); try { if (et) ad = decodeURIComponent(et[1]); } catch { /* bozuk adres: başlık kullanılır */ } boya(bt, cizim(ad)); bt.setAttribute('data-ust', et ? 'Etiket' : /[?&]q=/.test(location.search) ? 'Arama' : ''); }
    $$('.post-auto-tabs:not([data-pt])').forEach((s) => { s.dataset.pt = '4'; }); /* medya ve yazı alt alta: sekme hareketleri kurulmaz */
    kaydir(); raf(); etiketler(); yorum();
  }

  /* öne çıkanlar: slaytlar yan yana, parmağı birebir izler, sıradaki kenardan görünür. Temanın kendi seçimi (tam ekran düğmesi onu kullanır) kayma bitince eşitlenir. */
  const kutu = (ad, sinif, is) => { const b = el('button', { type: 'button', 'aria-label': ad, class: sinif, onclick: is }); return b; };
  function kaydir() {
    const w = $('.sldW'), o = w && $('.sldO', w); if (!o || w.pn || D.readyState === 'loading') return; const l = $$('.sldA', o), r = $$(':scope>input[type=radio]', w).slice(0, l.length); if (l.length < 2) return;
    w.pn = 1; w.classList.add('pt-var'); w.dataset.videoPlaying = '1'; /* temanın iki zamanlayıcısı durur, dönmeyi aşağıdaki tek zamanlayıcı yapar */
    let i = 0, z = 0, son = 0, dur = az.matches; const s = el('span', { class: 'pn-say', 'aria-hidden': 'true', onclick: (e) => e.stopPropagation() }), adim = () => l[1].offsetLeft - l[0].offsetLeft || 1, sonda = () => o.scrollWidth > o.clientWidth + 2 && o.scrollLeft + o.clientWidth >= o.scrollWidth - 2, /* yatayda iki slayt yan yana: şerit son slayt başa gelmeden biter */
      yer = () => (sonda() ? l.length - 1 : Math.min(l.length - 1, Math.max(0, Math.round(o.scrollLeft / adim())))), geri = () => (sonda() ? Math.ceil(o.scrollLeft / adim() - .1) : i) - 1;
    const yaz = () => { s.textContent = `${i + 1} / ${l.length}`; }, git = (n, b = yum()) => o.scrollTo({ left: n * adim(), behavior: b }), kul = (n) => { dur = true; git((n + l.length) % l.length); };
    w.append(el('div', { class: 'pn-kz', role: 'group', 'aria-label': 'Öne çıkanlar' }, kutu('Önceki', 'pn-ok geri', () => kul(geri())), s, kutu('Sonraki', 'pn-ok', () => kul(i + 1)))); yaz();
    const otur = () => { clearTimeout(z); if (r[i] && !r[i].checked) { r[i].checked = true; r[i].dispatchEvent(new Event('change', { bubbles: true })); w.dataset.videoPlaying = '1'; } };
    o.addEventListener('scroll', () => { const n = yer(); if (n !== i) { i = n; yaz(); } clearTimeout(z); z = setTimeout(otur, 160); }, { passive: true }); o.addEventListener('scrollend', otur);
    w.addEventListener('change', () => { const n = r.findIndex((x) => x.checked); if (n >= 0 && n !== i) git(n); });
    for (const t of ['touchstart', 'pointerdown', 'wheel', 'keydown', 'focusin']) w.addEventListener(t, () => { son = Date.now(); if (t !== 'focusin') dur = true; }, { passive: true, capture: true });
    for (const t of ['touchstart', 'touchmove', 'touchend']) addEventListener(t, (e) => { if (o.contains(e.target)) { if (t === 'touchstart') dur = true; e.stopImmediatePropagation(); } }, { passive: true, capture: true }); /* temanın "bırakınca değiştir" hareketi karışmasın */
    new ResizeObserver(() => { if (Math.abs(o.scrollLeft - i * adim()) > 2) git(i, 'instant'); }).observe(o);
    let gor = false; new IntersectionObserver((e) => { gor = e[0].isIntersecting; }, { threshold: .6 }).observe(w); const say = setInterval(() => { if (dur || az.matches) return clearInterval(say); if (gor && !D.hidden && !D.querySelector('dialog[open]') && !w.matches(':hover') && Date.now() - son > 6000) git((i + 1) % l.length, i + 1 < l.length ? yum() : 'instant'); }, 6000);
  }

  /* raflar: parmakla kayar; fareli ekranda başlığın yanında iki ok. Kenarda solar: sağda daha varsa sağı, başa dönülebiliyorsa solu */
  const OKLU = matchMedia('(hover:hover) and (pointer:fine)');
  function raf() {
    if (D.readyState === 'loading') return;
    for (const [r, t] of [...$$('.aCat').map((a) => [$('.blogP', a), $('.blogT', a)]), [$('.itemPp'), $('#PopularPosts01>.title')], [$('#Label01>.lbL.pn-kap'), $('#Label01>.title')]]) {
      if (!r || !t || r.pnOk) continue; r.pnOk = 1; const g = kutu('Geri kaydır', 'pn-ok geri', () => it(-1)), i = kutu('İleri kaydır', 'pn-ok', () => it(1)), k = el('span', { class: 'pn-oklar' }, g, i), it = (y) => r.scrollBy({ left: y * r.clientWidth * .85, behavior: yum() }); if (OKLU.matches) t.append(k);
      const bak = () => { const s = r.scrollLeft, son = r.scrollWidth - r.clientWidth; k.hidden = son <= 4; g.disabled = s < 8; i.disabled = s > son - 8; r.classList.toggle('pn-sag', s < son - 8); r.classList.toggle('pn-sol', s > 8); }; bak(); r.addEventListener('scroll', bak, { passive: true }); new ResizeObserver(bak).observe(r);
    }
  }

  /* etiketler "Konu dışı" gibi: her etiketin yazıları kendi rafında, yana kayar; etiket kutularının arkasında da o etiketin en yeni kapağı durur.
     Blogun kendi yazı listesi bir kez istenir (tema da aynı adresi istiyor, tarayıcı çoğu zaman saklanan yanıtı verir); bölüm ekrana yaklaşınca. Liste gelmezse rakamlı kutular olduğu gibi kalır. */
  const LISTE = '/feeds/posts/summary?alt=json&max-results=150', KAPAK = 'https://blogger.googleusercontent.com/img/', DISI = 'öneri', kucuk = (s) => String(s || '').trim().toLocaleLowerCase('tr');
  const kapak = (u, en) => (typeof u === 'string' && u.startsWith(KAPAK) ? u.replace(/\/(?:w|h|s)\d+[\w-]*\/([^/]*)$/, `/w${en}-rw/$1`).replace(/=(?:w|h|s)\d+[\w-]*$/, `=w${en}-rw`) : '');
  const duz = (s, n, html) => { const y = (!html ? String(s ?? '') : new DOMParser().parseFromString(String(s ?? '').replace(/></g, '> <'), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); /* başlık düz yazıdır, özet HTML parçasıdır */ return y.length > n ? y.slice(0, n).replace(/\s\S*$/, '') + '…' : y; };
  const buradan = (u) => { try { const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) && x.host === location.host ? x.href : ''; } catch { return ''; } };
  const etiketYolu = (e) => '/search/label/' + encodeURIComponent(e) + (/[?&]m=1\b/.test(location.search) ? '?m=1' : '');
  const yaziKarti = (y, et) => { const m = /[?&]m=1\b/.test(location.search) ? y.href + '?m=1' : y.href, r = kapak(y.r, 640), im = r && el('img', { class: 'imgThm', src: r, alt: '', width: '640', height: '360', loading: 'lazy', decoding: 'async' });
    return el('article', { class: 'ntry pn-r' + (r ? '' : ' pn-yok'), 'data-id': y.no, 'data-pk': String(cizim(et)) }, el('div', { class: 'pThmb' }, el('a', { class: 'thmb', href: m, tabindex: '-1', 'aria-hidden': 'true' }, ...(im ? [im] : []))), el('div', { class: 'pCntn' }, el('h3', { class: 'pTtl' }, el('a', { href: m }, y.ad)), el('div', { class: 'pSnpt' }, y.oz), el('div', { class: 'pn-alt' }, el('a', { class: 'pn-et', href: etiketYolu(et) }, et), el('time', { datetime: y.t }, new Date(y.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/^(\d+) (\S+) /, '$2 $1, '))))); };
  const rafKur = (ad, L, et) => { const no = 'pn-raf-' + ad.replace(/[^\p{L}\p{N}]+/gu, '-'), a = el('section', { class: 'aCat pn-raf', 'aria-labelledby': no }, el('div', { class: 'blogT' }, el('h2', { class: 'title', id: no }, ad), el('span', { class: 'pn-n' }, `${L.length} yazı`), ...(et ? [el('a', { href: etiketYolu(et), 'aria-label': `${ad}: tümünü göster` })] : [])), el('div', { class: 'blogP' }, ...L.slice(0, 12).map((y) => yaziKarti(y, y.et)))); return a; };
  let rafta = 0;
  function etiketler() {
    const Y = $('#LinkList07'), E = $('#Label01>.lbL'); if (rafta || D.readyState === 'loading' || !D.body.classList.contains('onHm') || (!Y && !E)) return; rafta = 1;
    const g = new IntersectionObserver((k) => { if (k.some((x) => x.isIntersecting)) { g.disconnect(); getir(); } }, { rootMargin: '1400px 0px' }); for (const x of [Y, E]) if (x) g.observe(x);
    const getir = async () => {
      let j; try { const r = await fetch(LISTE, { credentials: 'omit' }); if (!r.ok) return; j = await r.json(); } catch { return; /* çevrimdışı: eski kutular durur */ }
      const M = new Map(); for (const e of j?.feed?.entry || []) { const href = buradan((e.link || []).find((l) => l.rel === 'alternate')?.href), ad = duz(e.title?.$t, 140), t = e.published?.$t; if (!href || !ad || !(Date.parse(t) > 0)) continue; for (const c of e.category || []) { const et = String(c.term || '').trim(); if (!et) continue; if (!M.has(et)) M.set(et, []); M.get(et).push({ href, ad, t, et, oz: duz(e.summary?.$t, 150, true), r: e.media$thumbnail?.url, no: /post-(\d+)$/.exec(e.id?.$t || '')?.[1] || '' }); } }
      if (!M.size) return; const L = [...M].sort((a, b) => b[1].length - a[1].length);
      /* etiket kutuları: en yeni kapak kutuyu doldurur, adı ve sayısı altta */
      if (E) { let n = 0; for (const a of $$('.s', E)) { const et = etiket(a), r = kapak(M.get([...M.keys()].find((k) => kucuk(k) === kucuk(et)))?.find((y) => kapak(y.r, 480))?.r, 480); if (!r || $('.pn-kr', a)) continue; const i = el('img', { class: 'pn-kr', src: r, alt: '', loading: 'lazy', decoding: 'async' }); a.prepend(i); n++; } if (n) { E.classList.add('pn-kap'); raf(); } }
      if (!Y) return; const buyuk = L.filter(([e, l]) => kucuk(e) !== DISI && l.length > 2), az = L.filter(([e, l]) => kucuk(e) !== DISI && l.length < 3).flatMap(([, l]) => l), ilk = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
      Y.append(...buyuk.map(([e, l]) => rafKur(ilk(e), l, e)), ...(az.length ? [rafKur('Öteki etiketler', az)] : [])); isle();
    };
  }

  /* Yorumlar düğmesi panelin gölge ağacında: kutu biçimi oraya eklenir */
  function yorum() {
    const g = $('plus-yorum')?.shadowRoot; if (!g || g.querySelector('style[data-pn]') || !$('.pk-ac', g)) return; const s = el('style', { 'data-pn': '1' });
    s.textContent = '@layer pano{:host{display:block!important;height:100%!important}section{height:100%!important}.pk-ac{display:grid!important;grid-template:1fr auto/auto 1fr!important;align-items:end!important;gap:0 6px!important;width:100%!important;height:100%!important;min-height:80px!important;margin:0!important;padding:12px!important;border:0!important;border-radius:4px!important;background:var(--pn-v)!important;color:var(--pn-vf)!important;text-align:start!important}.pk-ac svg{width:22px!important;height:22px!important;align-self:start!important;color:inherit!important}.pk-ac svg:last-of-type{display:none!important}.pk-ac small{grid-area:1/2!important;align-self:start!important;margin:0!important;padding:0!important;background:none!important;color:inherit!important;font-size:18px!important;font-weight:700!important;line-height:22px!important;opacity:1!important}.pk-ac b{grid-area:2/1/3/3!important;font-size:12px!important;font-weight:700!important;line-height:16px!important;color:inherit!important}.pk-ac:active{transform:scale(.97)!important}@media (min-width:897px){.pk-ac b{font-size:15px!important;line-height:20px!important}}}';
    g.append(s); $('.pk-ac', g).addEventListener('keydown', (o) => { if (o.key === 'Enter' || o.key === ' ') { o.preventDefault(); o.currentTarget.click(); } });
  }

  /* kardeş siteler: Class ve Saved'deki panelin aynısı. Yalnız bağlantıdır, dışarıya istek atılmaz */
  const GS = 'https://script.google.com/macros/s/', GH = 'https://aleyulala.github.io/', SITE = [['NSONE', 'negronshow.blogspot.com', 'kol', 'https://negronshow.blogspot.com/', 'nsone'], ['ALİ YILDIZ', 'aleyulala.blogspot.com', 'yildiz', 'https://aleyulala.blogspot.com/', 'ali'], ['Saved', '', 'bayrak', GH + 'saved/'], ['Class', '', 'kitap', GH + 'class/docs/'], ['Feed', '', 'gazete', GS + 'AKfycbyaUSFxtkX8oUuB5OksKBqPIarPwpV_DRiCvpyElHYUG3m-l1Rv1vw_GTsIjYt4vJ5V/exec?source=ali'], ['Chat', '', 'sohbet', GS + 'AKfycby2BbaRplWrOLZDiTba4Wnn9LAy6m2IuIBDmhFS6aSYr-fagSGVKbw_PYb9aajK39jZ/exec']];
  const siteler = () => el('section', { class: 'pn-site', 'aria-label': 'Sitelerimiz' }, el('h2', {}, 'Sitelerimiz'), el('div', {}, ...SITE.map(([ad, alt, cz, href, bu]) => { const ic = [el('b', {}, ad), ...(alt ? [el('span', {}, alt)] : [])]; return bu && bu === K.dataset.plus4 ? el('div', { class: 'pn-sk burada', 'data-cz': cz, 'aria-current': 'page' }, ...ic) : el('a', { class: 'pn-sk', 'data-cz': cz, href, target: '_blank', rel: 'noopener', 'aria-label': `${ad} (yeni sekmede açılır)` }, ...ic); })));

  /* Sayfa Düzeni'nden eklenen RSS (Akış) kutusu. Blogger listeyi sayfa sonunda <kutu>_feedItemListDisplay kimlikli yere yazar; temada o yer yoktu, yerine "desteklenmiyor" yazıyordu.
     Yer burada açılır, liste gelince kareye çevrilir. Abonelik kutusunda da iki hazır bağlantı durur. */
  function akis() {
    for (const w of $$('.widget.Feed,.widget.Subscribe')) {
      const n = $('.note', w), a = w.classList.contains('Subscribe');
      if (n && a) n.replaceWith(el('div', { class: 'widget-content pn-ab' }, ...[['Yazılar', 'posts'], ['Yorumlar', 'comments']].map(([ad, y]) => el('a', { href: `/feeds/${y}/default?alt=rss`, target: '_blank', rel: 'noopener', 'aria-label': `${ad} için RSS (yeni sekmede açılır)` }, el('b', {}, ad), el('span', {}, 'RSS')))));
      else if (n) n.replaceWith(el('div', { class: 'widget-content pn-rs', id: w.id + '_feedItemListDisplay' }, 'Yükleniyor…'));
      if (a) continue; const k = D.getElementById(w.id + '_feedItemListDisplay'); if (!k) continue; k.classList.add('pn-rs');
      const u = $('ul', k); if (!u) { if (/^Error loading/.test(k.textContent)) k.textContent = 'Akış şu an yüklenemedi.'; continue; } if (u.pn) continue; u.pn = 1;
      for (const e of $$('.item-date,.item-author', u)) e.textContent = e.textContent.replace(/^[\s\u00a0-]+/, '');
    }
  }

  /* reklam panelleri: temanın üst üste binen iki karesi yerine yana kayan kareler, "1 / 4". Panelde reklam yoksa ana sayfada kendi sitelerimiz tanıtılır (yalnız ilk açık panelde);
     öteki sayfalarda ve kapalı panelde hiçbir şey görünmez. Sayfa Düzeni'nde adresi düz bağlantı olan satır da kare olur; adı "Başlık | açıklama" diye yazılır. Gerçek reklam kendiliğinden kaymaz. */
  const TANIT = { NSONE: 'Bilgisayar, oyun ve teknoloji', 'ALİ YILDIZ': 'Bilim, dersler ve öneriler', Saved: 'Beğendiğin bağlantılar tek yerde', Class: 'Notlarını yükle, sor, öğren', Feed: 'Haberler ve yazılar bir arada', Chat: 'Mesaj bırak, sohbete katıl' };
  const tanit = (ust, ad, alt, cz, href) => el('a', { class: 'pn-rkk', 'data-cz': cz, href, target: '_blank', rel: 'noopener', 'aria-label': `${ad} (yeni sekmede açılır)` }, el('small', {}, ust), el('b', {}, ad), ...(alt ? [el('span', {}, alt)] : []));
  function reklam() {
    for (const w of $$('.ad-slider-wrap')) {
      w.dataset.adSliderInit = '1'; const t = $('.ad-slider-track', w); if (w.pn || !t || (D.readyState === 'loading' && !w.nextSibling)) continue; w.pn = 1;
      let L = [...t.children]; const CZ = ['roket', 'simsek', 'kristal', 'yildiz', 'kol'];
      L.forEach((s, i) => { const y = s.textContent.trim(); if (s.children.length || !/^https?:\/\/\S+$/.test(y)) return; let u; try { u = new URL(y); } catch { return; } const [ad, alt] = (s.dataset.ad || '').split('|').map((x) => x.trim()); s.replaceChildren(tanit('Tanıtım', ad && ad !== 'noamp' ? ad : u.hostname.replace(/^www\./, ''), alt, CZ[i % 5], u.href)); });
      const dolu = (s) => !$('.adB', s) && (s.children.length > 0 || !!s.textContent.trim()), ayni = L.length === 2 && dolu(L[0]) && L[0].firstElementChild && L[1].firstElementChild?.isEqualNode(L[0].firstElementChild);
      L.forEach((s, i) => { if (!dolu(s) || (ayni && i)) s.classList.add('pn-bos'); }); L = L.filter((s) => !s.classList.contains('pn-bos')); const bos = !L.length;
      if (bos) { if (!D.body.classList.contains('onHm') || !w.closest('#LinkList81,#LinkList82,#LinkList83,#LinkList85') || $('.pn-rk.tanit')) { (w.closest('.widget') || w).classList.add('pn-gizle'); continue; } L = ['Class', 'Saved', K.dataset.plus4 === 'ali' ? 'NSONE' : 'ALİ YILDIZ', 'Feed', 'Chat'].map((x) => SITE.find((s) => s[0] === x)).map(([ad, , cz, href]) => el('div', { class: 'ad-slide' }, tanit('Sitelerimizden', ad, TANIT[ad], cz, href))); t.append(...L); w.classList.add('tanit'); }
      w.classList.add('pn-rk'); w.classList.toggle('kendi', L.every((s) => $(':scope>.pn-rkk', s))); if (L.length > 1) serit(w, t, L, w.classList.contains('kendi'));
    }
  }
  function serit(w, t, L, oto) {
    let i = 0, son = 0, dur = !oto || az.matches; const s = el('span', { class: 'pn-say', 'aria-hidden': 'true' }), adim = () => L[1].offsetLeft - L[0].offsetLeft || 1, uc = () => t.scrollLeft + t.clientWidth > t.scrollWidth - 4;
    const yaz = () => { s.textContent = `${i + 1} / ${L.length}`; }, git = (n) => t.scrollTo({ left: n * adim(), behavior: yum() }), ok = (y) => () => { dur = true; git(y > 0 && uc() ? 0 : Math.max(0, i + y)); };
    w.append(el('div', { class: 'pn-kz', role: 'group', 'aria-label': oto ? 'Tanıtımlar' : 'Reklamlar' }, kutu('Önceki', 'pn-ok geri', ok(-1)), s, kutu('Sonraki', 'pn-ok', ok(1)))); yaz();
    t.addEventListener('scroll', () => { const n = uc() ? L.length - 1 : Math.min(L.length - 1, Math.round(t.scrollLeft / adim())); if (n !== i) { i = n; yaz(); } }, { passive: true });
    for (const x of ['touchstart', 'pointerdown', 'wheel', 'keydown', 'focusin']) w.addEventListener(x, () => { son = Date.now(); if (x !== 'focusin') dur = true; }, { passive: true, capture: true });
    if (dur) return; let gor = false; new IntersectionObserver((e) => { gor = e[0].isIntersecting; }, { threshold: .6 }).observe(t);
    const z = setInterval(() => { if (dur || az.matches) return clearInterval(z); if (gor && !D.hidden && !D.querySelector('dialog[open]') && !w.matches(':hover') && Date.now() - son > 7000) git(uc() ? 0 : i + 1); }, 7000);
  }

  /* yazıdaki çizimde kapanmamış etiketler iç içe düşüyor ve görünmüyordu (Öneriler sayfasındaki yıldız): sırası bozulmadan yan yana dizilir */
  const SEK = /^(circle|path|rect|line|ellipse|polygon|polyline|stop)$/i;
  const onar = () => { for (const s of $$('#postBody svg:not([data-pn])')) { s.dataset.pn = '1'; for (const e of $$('circle,path,rect,line,ellipse,polygon,polyline,stop', s)) { let u = e.parentNode; if (!SEK.test(u.nodeName)) continue; while (SEK.test(u.nodeName)) u = u.parentNode; u.append(e); } } };

  const selam = () => { const h = new Date().getHours(); return h < 4 ? 'İyi uykular' : h < 12 ? 'Günaydın' : h < 17 ? 'İyi günler' : h < 22 ? 'İyi akşamlar' : 'İyi geceler'; };
  /* temanın kumanda betiği aynı tuşta kutuya kendisi de basabiliyor: basmadıysa biz basarız (iki kez basılırsa pencere açılıp kapanıyordu) */
  const tus = (e) => { let son = 0; e.tabIndex = 0; e.setAttribute('role', 'button'); e.addEventListener('click', () => { son = performance.now(); }); e.addEventListener('keydown', (o) => { if (o.repeat || (o.key !== 'Enter' && o.key !== ' ')) return; o.preventDefault(); setTimeout(() => { if (son < o.timeStamp) e.click(); }, 40); }); return e; };
  function ekler() {
    const m = $('.mainB'); if (m && D.body.classList.contains('onHm') && !$('.pn-selam')) { const t = new Date(), s = t.getHours(); m.append(el('button', { type: 'button', 'aria-label': 'İpuçları', 'aria-haspopup': 'dialog', class: 'pn pn-selam' + (s < 6 || s > 18 ? ' gece' : ''), onclick: (e) => { const ip = window.plusTema?.ipuclari; ip ? ip(!e.detail) : window.TVNav?.api?.help?.(); } }, el('b', {}, selam()), el('span', {}, t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })))); } /* temanın kendi selam sınıfı verilmez: o, tuş listesini açıyor */
    if (m && D.readyState !== 'loading' && D.body.classList.contains('onHm') && !$('.pn-site')) m.append(siteler());
    const f = $('.mainF .fotN'); if (f && !$('.pn-gor')) f.append(tus(el('label', { class: 'pn pn-gor', for: 'forAppearance' }, el('i'), el('b', {}, 'Görünüm'))));
    if (f && !$('.pn-duz') && $('.qeF')) f.append(tus(el('label', { class: 'pn pn-duz', for: 'offQEdit' }, el('i'), el('b', {}, 'Düzenle'))));
  }

  /* Yorumlar panelde açılır; temanın eski penceresi hiç gösterilmez (ev-pencere.css). Panel yolda ise "açılıyor" denir, gelince kendisi açar; hiç gelmezse kutunun işareti kalkar (yoksa sayfa kaydırılamıyordu). */
  let yrmSaat = 0; const yrmNot = (m) => { let n = $('.pn-not'); if (!m) { n?.remove(); return; } if (!n) D.body.append(n = el('div', { class: 'pn-not', role: 'status' })); n.textContent = m; };
  const yrmBak = () => { const k = D.getElementById('forComments'), bizde = () => Object.hasOwn(k, 'checked'); if (!k || yrmSaat || bizde() || !k.checked) return; const t0 = Date.now(); yrmNot('Yorumlar açılıyor…');
    yrmSaat = setInterval(() => { if (bizde() || !k.checked) yrmNot(''); else if (Date.now() - t0 < 12000) return; else { k.checked = false; k.dispatchEvent(new Event('change', { bubbles: true })); yrmNot('Yorumlar açılamadı. Bağlantını denetleyip sayfayı yenile.'); setTimeout(yrmNot, 6000, ''); } clearInterval(yrmSaat); yrmSaat = 0; }, 200); };
  for (const x of ['change', 'click']) D.addEventListener(x, () => setTimeout(yrmBak, 60), true); addEventListener('load', () => setTimeout(yrmBak, 1500));

  /* alt menünün adları tema çevirisi gelene kadar İngilizce görünüyordu: okunurken Türkçeye çevrilir */
  const AD = { Home: 'Ana sayfa', Search: 'Ara', Menu: 'Menü', Mode: 'Gece modu', Top: 'Yukarı', Comments: 'Yorumlar' };
  const adlar = () => { if (!/^tr/i.test(K.lang || 'tr')) return; for (const e of $$('.mobM .mobC li>[data-text]')) { const y = AD[e.getAttribute('data-text')]; if (y) { e.setAttribute('data-text', y); if (AD[e.getAttribute('aria-label')]) e.setAttribute('aria-label', y); } } };
  /* orta bölüm baştan sona okununca aşağıdaki kutular da görünür (bkz. ev-ilk.css) */
  const tam = () => { if (!K.hasAttribute('data-pn-tam') && (D.readyState !== 'loading' || $('.mainF'))) K.setAttribute('data-pn-tam', ''); };

  /* bağlantı sayfanın ortasında koparsa gelen kutular gizli kalmasın: 4 sn hiçbir şey gelmezse hepsi gösterilir */
  let son = 0; const sayac = () => { clearTimeout(son); if (!K.hasAttribute('data-pn-tam')) son = setTimeout(() => K.setAttribute('data-pn-tam', ''), 4000); };

  let bekle = 0; const hemen = () => { if (D.body) try { ekler(); isle(); akis(); reklam(); adlar(); if (D.readyState !== 'loading') onar(); } finally { tam(); sayac(); } }; /* bir parça beklenmedik çıksa da sayfa gizli kalmaz */
  new MutationObserver(() => { if (D.readyState === 'loading') return hemen(); if (!bekle) bekle = requestAnimationFrame(() => { bekle = 0; hemen(); }); }).observe(K, { childList: true, subtree: true });
  D.addEventListener('DOMContentLoaded', hemen); addEventListener('load', hemen);
  if (D.body) hemen(); /* dosya geç geldiyse sayfa zaten okunmuş olabilir */
  }
})();
