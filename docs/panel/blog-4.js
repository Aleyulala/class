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
  /* sayfadan sayfaya geçişte üst ve alt çubuk yerinde durur. Ad yalnız geçiş sürerken verilir: sürekli dursaydı çubuğun camı arkasını göremezdi */
  addEventListener('pageswap', (e) => { if (e.viewTransition) K.setAttribute('data-pn-gec', ''); });
  addEventListener('pagereveal', (e) => { if (!e.viewTransition) return K.removeAttribute('data-pn-gec'); K.setAttribute('data-pn-gec', ''); const bit = () => K.removeAttribute('data-pn-gec'); e.viewTransition.finished.then(bit, bit); });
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
  const resim = (a) => { const i = $('.imgThm', a); if (!i) { const n = $(':scope>.nul:not([data-pn-bos])', a); if (n && !$('img', n)) n.setAttribute('data-pn-bos', ''); return; } if (i.pn) return; i.pn = 1; const yok = () => { a.classList.add('pn-yok'); }; if (i.tagName !== 'IMG') return yok(); i.addEventListener('error', yok); i.addEventListener('load', () => { if (i.naturalWidth > 1) { a.classList.remove('pn-yok'); a.classList.toggle('pn-dik', i.naturalWidth < i.naturalHeight); } }); if (i.complete && i.src && !/^data:/.test(i.src)) i.naturalWidth ? (a.classList.remove('pn-yok'), a.classList.toggle('pn-dik', i.naturalWidth < i.naturalHeight)) : yok(); };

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
    { const L = $$('.wL.Label .lbL>.s'); if (L.length && L.length !== isle.n) { isle.n = L.length; const S = L.map((a) => [a, +a.getAttribute('data-count') || 1]).sort((x, y) => y[1] - x[1]), en = S[0][1]; etSay(L.length, en, etiket(S[0][0])); S.forEach(([a, n], i) => { boya(a, cizim(etiket(a))); if (!$('.pn-cz', a)) a.prepend(el('i', { class: 'pn-cz', 'aria-hidden': 'true' })); a.dataset.tn = i < 2 ? 0 : 1 + i % 2; a.style.setProperty('--n', n); a.style.setProperty('--y', (n / en).toFixed(3)); a.style.order = i; }); karele(S.map((x) => x[0])); } }
    $$('#tags .hL>a.s:not([data-pk])').forEach((a) => boya(a, cizim(etiket(a))));
    const bp = $('.onIt .blogP'); if (bp && !bp.hasAttribute('data-pk')) { const l = $('.brdCmb .lb a', bp); if (l) boya(bp, cizim(etiket(l))); else if (D.readyState !== 'loading') boya(bp, cizim($('h1.pTtl', bp)?.textContent)); }
    const bt = $('.onMt .blogT.hm'), h2 = bt && $('.title', bt); if (h2 && h2.textContent.trim() && !bt.hasAttribute('data-ust')) { const et = /^\/search\/label\/([^/?#]+)/.exec(location.pathname); let ad = h2.textContent.trim(); try { if (et) ad = decodeURIComponent(et[1]); } catch { /* bozuk adres: başlık kullanılır */ } boya(bt, cizim(ad)); bt.setAttribute('data-ust', et ? 'Etiket' : /[?&]q=/.test(location.search) ? 'Arama' : ''); }
    $$('.post-auto-tabs:not([data-pt])').forEach((s) => { s.dataset.pt = '4'; }); /* medya ve yazı alt alta: sekme hareketleri kurulmaz */
    kaydir(); raf(); etiketler(); yorum(); panelCam(); arama(); dip(); sec();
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
      if (!OKLU.matches) continue; /* dokunmalı ekranda ok yok: kaydırırken hiçbir şey ölçülmez */
      const bak = () => { const s = r.scrollLeft, son = r.scrollWidth - r.clientWidth, u = (s < son - 8 ? 'sag' : '') + (s > 8 ? 'sol' : ''); if (k.hidden !== son <= 4) k.hidden = son <= 4; g.disabled = s < 8; i.disabled = s > son - 8; if (r.getAttribute('data-pn-uc') !== u) r.setAttribute('data-pn-uc', u); }; bak(); r.addEventListener('scroll', bak, { passive: true }); new ResizeObserver(bak).observe(r);
    }
  }

  /* konsol menüsü gibi: her rafın baştaki kartı seçilidir (büyük durur), ötekiler geride; ekranda aynı anda yalnız bir rafın seçili kartı vurgu kenarı alır: ortadaki bölüm.
     Durum data-pn-se (seçili kart) ve data-pn-is (vurgu kenarlı tek kart) niteliğiyle yalnız kartın kendisine, yalnız değişince yazılır; rafa yazılsa bütün rafın biçimi yeniden hesaplanırdı: temanın gözlemcileri sınıfları izliyor. Kaydırırken yerleşim ölçülmez, kesişim gözlemcisi haber verir. */
  const DAR = matchMedia('not all and (min-width:897px) and (not ((pointer:coarse) and (max-height:500px)))'); let akG = null, ak = null, is = null;
  const isi = () => { const a = !ak ? null : ak.matches('.itemFt') ? $('article', ak) : ak.matches('.ntry') ? ak : ak.pnS || null; if (a === is) return; is?.removeAttribute('data-pn-is'); is = a; is?.setAttribute('data-pn-is', ''); };
  /* --i: kartın görünen sırası (etiketler CSS order ile dizili), --s: seçili kartın sırası. Seçilenden sonraki kartlar ikisinin farkı kadar sola yaslanır, aralar hep eşit kalır (ev-cam.css) */
  const seciliYap = (r, a) => { if (r.pnS === a) return; r.pnS?.removeAttribute('data-pn-se'); r.pnS = a; a.setAttribute('data-pn-se', ''); r.style.setProperty('--s', a.pnI | 0); if (r === ak) isi(); };
  const sirala = (r) => { const L = [...r.children].map((a, n) => [a, +getComputedStyle(a).order || 0, n]).sort((x, y) => x[1] - y[1] || x[2] - y[2]); L.forEach(([a], i) => { if (a.pnI !== i) { a.pnI = i; a.style.setProperty('--i', i); } }); return L[0]?.[0]; };
  function sec() {
    if (D.readyState === 'loading' || !DAR.matches) return;
    akG ||= new IntersectionObserver((E) => { for (const e of E) if (e.isIntersecting && e.target !== ak) { ak = e.target; isi(); } }, { rootMargin: '-56% 0px -36% 0px' });
    for (const b of $$('.onHm #Blog01>.blogP,.itemFt,.aCat .blogP,#Label01>.lbL.pn-kap,[data-plus4=nsone] .onHm .itemPp,#related .itemRp,.onMt #Blog01>.blogP>.ntry:is(:nth-child(6n+1),:nth-child(6n+4))')) if (!b.pnAk) { b.pnAk = 1; akG.observe(b); }
    for (const r of $$('.onHm #Blog01>.blogP,.aCat .blogP,#Label01>.lbL.pn-kap,[data-plus4=nsone] .onHm .itemPp,#related .itemRp')) {
      if (!r.children.length) continue; const imza = r.children.length + ':' + r.children[0].style.order; if (r.pnD !== imza) { r.pnD = imza; const ilk = sirala(r); if (!r.pnS?.isConnected) seciliYap(r, ilk); else r.style.setProperty('--s', r.pnS.pnI | 0); }
      if (r.children.length < 2) continue; if (!r.pnG) { const ic = new Set(); r.pnG = new IntersectionObserver((E) => { for (const e of E) e.isIntersecting ? ic.add(e.target) : ic.delete(e.target); let a = null; for (const x of ic) if (!a || x.pnI < a.pnI) a = x; if (a) seciliYap(r, a); }, { root: r, rootMargin: '0px -72% 0px -16%' }); }
      for (const a of r.children) if (!a.pnG) { a.pnG = 1; r.pnG.observe(a); }
      if (r.pnEk && r.children.length > r.pnEk) { const a = r.children[r.pnEk]; r.pnEk = 0; r.scrollTo({ left: a.offsetLeft - 16, behavior: yum() }); }
    }
  }
  /* "Daha fazla göster": yeni kapaklar rafın sonuna eklenir, raf ilk yeni kapağa kayar */
  D.addEventListener('click', (e) => { if (DAR.matches && e.target.closest?.('.pt-daha')) { const r = $('.onHm #Blog01>.blogP'); if (r) r.pnEk = r.children.length; } }, true);
  /* kartın boş yerine basınca da yazı açılır (bağlantı ve düğmeler kendi işini yapar, yazı seçerken açılmaz). Raf kartlarında aynı işi temanın kendi işleyicisi yapıyor (karta el imlecini o koyar):
     onlara karışılmaz, yoksa bir basış iki kez işlenirdi. Ctrl / Shift ya da orta tuş yalnız yeni sekme açar; temanın işleyicisi bu tuşları bilmediği için olay ondan önce alınır. */
  const KART = '#Blog01>.blogP>.ntry:not(.ps),.itemFt>article,.itemRp>article,.itemPp>article,.aCat .blogP>article';
  const bosluk = (h) => (!h.closest || h.closest('a,button,label,input,summary') ? null : h.closest(KART)), kartAc = (k, e, yeni) => k.querySelector('.pTtl a[href],.iTtl a[href]')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, ctrlKey: yeni || e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }));
  D.addEventListener('click', (e) => { if (!(e.ctrlKey || e.metaKey || e.shiftKey) || !e.isTrusted) return; const k = bosluk(e.target); if (!k || k.parentNode.classList.contains('is-dragging')) return; e.preventDefault(); e.stopPropagation(); kartAc(k, e); }, true);
  D.addEventListener('click', (e) => { if (e.defaultPrevented || e.button || String(getSelection())) return; const k = bosluk(e.target); if (k && !(k.style.cursor === 'pointer' && k.closest('.aCat,.aRps'))) kartAc(k, e); });
  D.addEventListener('mousedown', (e) => { if (e.button === 1 && bosluk(e.target)) e.preventDefault(); }, true); D.addEventListener('auxclick', (e) => { const k = e.button === 1 && bosluk(e.target); if (k) kartAc(k, e, true); });

  /* etiketler "Konu dışı" gibi: her etiketin yazıları kendi rafında, yana kayar; etiket kutularının arkasında da o etiketin en yeni kapağı durur.
     Blogun kendi yazı listesi bir kez istenir (tema da aynı adresi istiyor, tarayıcı çoğu zaman saklanan yanıtı verir); bölüm ekrana yaklaşınca. Liste gelmezse rakamlı kutular olduğu gibi kalır. */
  const LISTE = '/feeds/posts/summary?alt=json&max-results=150', KAPAK = 'https://blogger.googleusercontent.com/img/', DISI = 'öneri', kucuk = (s) => String(s || '').trim().toLocaleLowerCase('tr');
  const kapak = (u, en) => (typeof u === 'string' && u.startsWith(KAPAK) ? u.replace(/\/(?:w|h|s)\d+[\w-]*\/([^/]*)$/, `/w${en}-rw/$1`).replace(/=(?:w|h|s)\d+[\w-]*$/, `=w${en}-rw`) : '');
  const duz = (s, n, html) => { const y = (!html ? String(s ?? '') : new DOMParser().parseFromString(String(s ?? '').replace(/></g, '> <'), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); /* başlık düz yazıdır, özet HTML parçasıdır */ return y.length > n ? y.slice(0, n).replace(/\s\S*$/, '') + '…' : y; };
  const buradan = (u) => { try { const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) && x.host === location.host ? x.href : ''; } catch { return ''; } };
  const etiketYolu = (e) => '/search/label/' + encodeURIComponent(e) + (/[?&]m=1\b/.test(location.search) ? '?m=1' : '');
  const yaziKarti = (y, et) => { const m = /[?&]m=1\b/.test(location.search) ? y.href + '?m=1' : y.href, r = kapak(y.r, 640), im = r && el('img', { class: 'imgThm', src: r, alt: '', width: '640', height: '360', loading: 'lazy', decoding: 'async' });
    return el('article', { class: 'ntry pn-r' + (r ? '' : ' pn-yok'), 'data-id': y.no, 'data-pk': String(cizim(et)) }, el('div', { class: 'pThmb' }, el('a', { class: 'thmb', href: m, tabindex: '-1', 'aria-hidden': 'true' }, ...(im ? [im] : []))), el('div', { class: 'pCntn' }, el('h3', { class: 'pTtl' }, el('a', { href: m }, y.ad)), el('div', { class: 'pSnpt' }, y.oz), el('div', { class: 'pn-alt' }, el('a', { class: 'pn-et', href: etiketYolu(et) }, el('span', {}, et)), el('time', { datetime: y.t }, new Date(y.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/^(\d+) (\S+) /, '$2 $1, '))))); };
  const rafKur = (ad, L, et) => { const no = 'pn-raf-' + ad.replace(/[^\p{L}\p{N}]+/gu, '-'), a = el('section', { class: 'aCat pn-raf', 'aria-labelledby': no }, el('div', { class: 'blogT', 'data-pk': String(cizim(et || ad)) }, el('h2', { class: 'title', id: no }, ad), el('span', { class: 'pn-n' }, `${L.length} yazı`), ...(et ? [el('a', { href: etiketYolu(et), 'aria-label': `${ad}: tümünü göster` })] : [])), el('div', { class: 'blogP' }, ...L.slice(0, 12).map((y) => yaziKarti(y, y.et)))); return a; };
  let rafta = 0;
  function etiketler() {
    const ev = D.body.classList.contains('onHm'), Y = ev && $('#LinkList07'), E = $('#Label01>.lbL'), P = $('.itemPp'); if (rafta || D.readyState === 'loading' || !D.body.matches('.onHm,.onIt') || (!Y && !E && !P)) return; rafta = 1;
    const g = new IntersectionObserver((k) => { if (k.some((x) => x.isIntersecting)) { g.disconnect(); getir(); } }, { rootMargin: ev ? '1400px 0px' : '700px 0px' }); for (const x of [Y, E, P, $('.pn-bant')]) if (x) g.observe(x);
    const getir = async () => {
      let j; try { const r = await fetch(LISTE, { credentials: 'omit' }); if (!r.ok) return; j = await r.json(); } catch { return; /* çevrimdışı: eski kutular durur */ }
      { const n = +j?.feed?.openSearch$totalResults?.$t || 0; if (n) { sayi('pn-yz', n); if (oku4('pn4-yazi') !== String(n)) yaz4('pn4-yazi', String(n)); } }
      const M = new Map(); for (const e of j?.feed?.entry || []) { const href = buradan((e.link || []).find((l) => l.rel === 'alternate')?.href), ad = duz(e.title?.$t, 140), t = e.published?.$t; if (!href || !ad || !(Date.parse(t) > 0)) continue; for (const c of e.category || []) { const et = String(c.term || '').trim(); if (!et) continue; if (!M.has(et)) M.set(et, []); M.get(et).push({ href, ad, t, et, oz: duz(e.summary?.$t, 150, true), r: e.media$thumbnail?.url, no: /post-(\d+)$/.exec(e.id?.$t || '')?.[1] || '' }); } }
      if (!M.size) return; KM = M; const L = [...M].sort((a, b) => b[1].length - a[1].length);
      /* etiket kutuları: en yeni kapak kutuyu doldurur, adı ve sayısı altta */
      if (E && (ev || DAR.matches)) { let n = 0; for (const a of $$('.s', E)) { const et = etiket(a), r = kapak(M.get([...M.keys()].find((k) => kucuk(k) === kucuk(et)))?.find((y) => kapak(y.r, 480))?.r, 480); if (!r || $('.pn-kr', a)) continue; const i = el('img', { class: 'pn-kr', src: r, alt: '', loading: 'lazy', decoding: 'async' }); a.prepend(i); n++; } if (n) { E.classList.add('pn-kap'); raf(); } }
      /* en çok okunanlar: her sıranın kapağı bütün, küçük; kapağı olmayanda kendi çizimi */
      { const NO = new Map([...M.values()].flat().map((y) => [y.no, y])); for (const a of $$('.itemPp>article')) { if ($('.pn-pk', a)) continue; const r = kapak(NO.get(a.getAttribute('data-id'))?.r, 320), bos = () => el('i', { class: 'pn-pk bos', 'aria-hidden': 'true' }); a.append(r ? el('img', { class: 'pn-pk', src: r, alt: '', width: '320', height: '180', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.replaceWith(bos()) }) : bos()); } }
      if (!Y) return; { const b = $('.aCat>.blogT', Y), n = M.get([...M.keys()].find((k) => kucuk(k) === DISI))?.length; if (b && n && !$('.pn-n', b)) { boya(b, cizim(DISI)); $('.title', b)?.after(el('span', { class: 'pn-n' }, `${n} yazı`)); } } const buyuk = L.filter(([e, l]) => kucuk(e) !== DISI && l.length > 2), az = L.filter(([e, l]) => kucuk(e) !== DISI && l.length < 3).flatMap(([, l]) => l), ilk = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
      Y.append(...buyuk.map(([e, l]) => rafKur(ilk(e), l, e)), ...(az.length ? [rafKur('Öteki etiketler', az)] : [])); isle();
    };
  }

  /* Yorumlar düğmesi panelin gölge ağacında: kutu biçimi oraya eklenir */
  function yorum() {
    const g = $('plus-yorum')?.shadowRoot; if (!g || g.querySelector('style[data-pn]') || !$('.pk-ac', g)) return; const s = el('style', { 'data-pn': '1' });
    s.textContent = '@layer pano{:host{display:block!important;height:100%!important}section{height:100%!important}.pk-ac{display:grid!important;grid-template:1fr auto/auto 1fr!important;align-items:end!important;gap:0 6px!important;width:100%!important;height:100%!important;min-height:80px!important;margin:0!important;padding:12px!important;border:0!important;border-radius:4px!important;background:var(--pn-v)!important;color:var(--pn-vf)!important;text-align:start!important}.pk-ac svg{width:22px!important;height:22px!important;align-self:start!important;color:inherit!important}.pk-ac svg:last-of-type{display:none!important}.pk-ac small{grid-area:1/2!important;align-self:start!important;margin:0!important;padding:0!important;background:none!important;color:inherit!important;font-size:18px!important;font-weight:700!important;line-height:22px!important;opacity:1!important}.pk-ac b{grid-area:2/1/3/3!important;font-size:13px!important;font-weight:700!important;line-height:16px!important;color:inherit!important}.pk-ac:active{transform:scale(.97)!important}@media (min-width:897px){.pk-ac b{font-size:15px!important;line-height:20px!important}}}';
    g.append(s); $('.pk-ac', g).addEventListener('keydown', (o) => { if (o.key === 'Enter' || o.key === ' ') { o.preventDefault(); o.currentTarget.click(); } });
  }

  /* yorum paneli de öteki pencerelerle aynı camdır: arkası buzlu, kendisi yarı saydam (kendi süzgeci yok), seçili sekme vurgu tonunda. Biçim panelin gölge ağacına bir kez eklenir; ışık, zemin ve ton blogun belirteçlerinden gelir */
  function panelCam() {
    const g = window.plusPanel?.kok; if (!g?.querySelector || !g.querySelector('dialog') || g.querySelector('style[data-pn]')) return; const s = el('style', { 'data-pn': '1' });
    s.textContent = 'dialog.pp::backdrop{background:var(--gx-ark,rgb(6 7 9/.6))!important;-webkit-backdrop-filter:var(--gx-fa,blur(24px));backdrop-filter:var(--gx-fa,blur(24px))}dialog.pp .sheet{--pu-at:var(--gx-pen);--pu-s2:var(--gx-d1);--pu-s3:var(--gx-d2);background:var(--gx-pen)!important;border-color:transparent!important;box-shadow:inset 0 1px 0 var(--gx-kn),0 0 10px rgb(0 0 0/.25)!important}dialog.pp .sheet .pu-panel{background:none!important}dialog.pp .pu-top::after{content:none!important}dialog.pp .pp-so{background:var(--gx-dol,var(--pu-bg))!important}dialog.pp .pp-tabs [aria-selected=true]{background:var(--gx-sec),var(--gx-d1)!important}dialog.pp .pp-tabs .pu-chip{font-size:14px}@media (prefers-reduced-transparency:reduce){dialog.pp::backdrop{-webkit-backdrop-filter:none;backdrop-filter:none}}';
    g.append(s);
  }

  /* arama kutusu: telefonda klavye kendiliğinden açılmaz (kutuya basınca açılır), farede ve klavyede pencere açılınca yazı kutusu hazırdır. Escape sol menüyü de kapatır */
  const DOKUN = matchMedia('(pointer:coarse)'); let elle = -1e4;
  for (const t of ['pointerdown', 'keydown']) D.addEventListener(t, (e) => { if (t === 'keydown' || e.target.closest?.('.adv-input-wrap')) elle = performance.now(); }, true);
  D.addEventListener('focusin', (e) => { if (e.target.id === 'advSearchInput' && DOKUN.matches && performance.now() - elle > 900) e.target.blur(); }, true);
  function arama() {
    const m = D.getElementById('advSearchModal'), i = D.getElementById('advSearchInput'); if (!m || !i || m.pn) return; m.pn = 1; let acik = false;
    new MutationObserver(() => { const a = m.classList.contains('is-open'); if (a === acik) return; acik = a; if (a && !DOKUN.matches) for (const n of [90, 260]) setTimeout(() => { if (m.classList.contains('is-open') && !m.contains(D.activeElement)) i.focus({ preventScroll: true }); }, n); }).observe(m, { attributes: true, attributeFilter: ['class'] });
  }
  addEventListener('keydown', (e) => {
    const k = D.getElementById('offNav'); if (e.key !== 'Escape' || e.repeat || !k?.checked || D.querySelector('dialog[open],#advSearchModal.is-open,#forAppearance:checked,#forTheme:checked,#forProfile:checked,#forTranslate:checked,#forBookmark:checked,#forShare:checked,#offQEdit:checked') || window.plusPanel?.kok?.querySelector?.('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target !== k) return;
    k.checked = false; k.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);

  /* yukarı düğmesi altbilginin üstüne binmesin: altbilgi görününce çekilir */
  let dipG = 0; const dip = () => { const f = $('.mainF'); if (dipG || !f || !$('.tTb')) return; dipG = new IntersectionObserver((E) => { const a = E.at(-1).isIntersecting; if (K.hasAttribute('data-pn-dip') !== a) K.toggleAttribute('data-pn-dip', a); }, { rootMargin: '0px 0px -70px' }); dipG.observe(f); };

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

  /* sayfanın başı: bulanık kapak zemini, selam (basınca ipuçları) ve üç gerçek sayı. Bant .mainB görülür görülmez kurulur: boyu hep aynıdır, sonradan gelen kapak rengi ve sayılar hiçbir şeyi itmez.
     Sayılar: etiketler sayfanın kendi kutusundan, yazı sayısı rafların zaten istediği listeden (ek istek yok). Son bilinenler saklanır; bilinmeyen sayının yeri hiç görünmez. */
  const isikYolu = (u, en = 24) => { const k = kapak(u, en); return /^[\w\-./:%=~+!,@&]+$/.test(k) ? `url("${k}")` : ''; };
  const sayi = (sinif, n, ad, yol) => { const e = $('.pn-bant .' + sinif); if (!e || !(n > 0)) return; const [b, t] = e.children; if (b.textContent !== String(n)) b.textContent = n; if (ad && t.textContent !== ad) t.textContent = ad; if (yol && e.getAttribute('href') !== yol) e.setAttribute('href', yol); if (e.hidden) { e.hidden = false; e.parentNode.removeAttribute('data-pn-bos'); } };
  const etSay = (n, en, ad) => { if (!(n > 0) || !ad) return; sayi('pn-es', n); sayi('pn-en', en, ad, etiketYolu(ad)); boya($('.pn-en') || el('i'), cizim(ad)); const s = `${n}|${en}|${ad}`; if (oku4('pn4-et') !== s) yaz4('pn4-et', s); };
  const SAHIP = K.dataset.plus4 === 'ali' ? 'ALİ YILDIZ' : 'NSONE';
  function bant(m) {
    const goz = (sinif, ad, href) => el('a', { class: 'pn-gz ' + sinif, href, hidden: '' }, el('b'), el('span', {}, ad));
    m.before(el('section', { class: 'pn-bant', 'aria-label': 'Özet' }, el('i', { class: 'pn-bz', 'aria-hidden': 'true' }),
      el('div', { class: 'pn-sy', 'data-pn-bos': '' }, goz('pn-yz', 'yazı', '/search' + (/[?&]m=1\b/.test(location.search) ? '?m=1' : '')), goz('pn-es', 'etiket', '#Label01'), goz('pn-en', '', '#Label01'))));
    K.setAttribute('data-pn-bant', ''); setTimeout(() => $('.pn-sy')?.setAttribute('data-pn-dar', ''), 8000); const n = +oku4('pn4-yazi'), [e, d, ad] = (oku4('pn4-et') || '').split('|'); if (n) sayi('pn-yz', n); etSay(+e, +d, ad);
  }
  /* bandın ve sol çekmece başlığının zemini: en yeni yazının kapağının 24 piksellik kopyası (büyük resim bulanıklaştırılmaz) */
  let isikli = 0; const zemin = () => { if (isikli) return; const r = $('.onIt .blogP') ? null : $('#Blog01>.blogP>.ntry .imgThm'), i = isikYolu(r ? r.dataset.src || r.src : $('.onIt .blogP') ? $('meta[property="og:image"]')?.content || '' : ''); if (i) { isikli = 1; D.body.style.setProperty('--pn-kk', i); if (!r) D.body.style.setProperty('--pn-vk', isikYolu($('meta[property="og:image"]')?.content || '', 640)); } };

  /* TV gibi ana sayfa (görünüşü ev-tv.css'te; o dosya gelmediyse hiçbiri yapılmaz). Vitrin: Sayfa Düzeni'ndeki sabit yazı varsa sayfanın en üstüne çıkar, kapağı büyük boyda istenir; yoksa düzen eskisi gibidir. */
  const TV = getComputedStyle(K).getPropertyValue('--pn-tv').trim() === '1';
  function vitrin() {
    if (!TV || K.hasAttribute('data-pn-vit') || !D.body.classList.contains('onHm')) return; const a = $('#FeaturedPost01 .itemFt>article'), var_ = !!a && !!$('.pTtl a[href]', a); if (!var_ && !$('#Blog01') && D.readyState === 'loading') return;
    if (var_) { const i = $('.imgThm', a); for (const k of ['data-src', 'src']) { const u = kapak(i?.getAttribute(k), 1280); if (u) i.setAttribute(k, u); } } K.setAttribute('data-pn-vit', var_ ? '1' : '0');
  }
  /* eğik kapak zemini: blogun kendi kapaklarının küçük kopyaları (160 piksel), sayfada zaten duran kartlardan; ayrı istek ve <img> yok, ekran okuyucu görmez.
     Sayı kutusunda ve kapağı olmayan yazıların boş karesinde durur (önce aynı etiketin kapakları, yetmezse sayfadakiler). Dörtten az kapak varsa kurulmaz: eski çizim kalır */
  let KM = null; const essiz = (L) => [...new Set(L.filter(Boolean))].slice(0, 12), kucukler = () => essiz($$('#Blog01>.blogP>.ntry:not(.pn-yok) .imgThm,.itemFt>article:not(.pn-yok) .imgThm,.aCat .blogP>article:not(.pn-yok) .imgThm,.itemRp>article:not(.pn-yok) .imgThm').map((i) => isikYolu(i.dataset.src || i.getAttribute('src'), 160)));
  const kolaj = (L, n) => { const g = el('span'), at = (L.length >> 1) + 1; for (let r = 0; r < n; r++) for (let c = 0; c < 6; c++) { const i = el('i'); i.style.setProperty('--r', L[(c + r * at) % L.length]); g.append(i); } return el('span', { class: 'pn-ko', 'aria-hidden': 'true' }, g); };
  function zeminler() {
    if (!TV || D.readyState === 'loading') return; let L; const s = $('.pn-sy:not([data-pn-kt])'); if (s && (L = kucukler()).length > 3) { s.setAttribute('data-pn-kt', ''); s.prepend(kolaj(L, 4)); }
    for (const a of $$('article.pn-yok .thmb,article>.nul[data-pn-bos]')) { if ($('.pn-ko', a) || a.closest('.itemPp')) continue; const k = a.closest('article'), et = kucuk(etiket($('.pLbls a,.pn-et', k)) || $('.pLbls [data-text]', k)?.getAttribute('data-text')), Y = KM && et ? essiz((KM.get([...KM.keys()].find((x) => kucuk(x) === et)) || []).map((y) => isikYolu(y.r, 160))) : [], T = Y.length > 3 ? Y : (L ||= kucukler()); if (T.length > 3) a.append(kolaj(T, 5)); }
  }

  const selam = () => { const h = new Date().getHours(); return h < 4 ? 'İyi uykular' : h < 12 ? 'Günaydın' : h < 17 ? 'İyi günler' : h < 22 ? 'İyi akşamlar' : 'İyi geceler'; };
  /* temanın kumanda betiği aynı tuşta kutuya kendisi de basabiliyor: basmadıysa biz basarız (iki kez basılırsa pencere açılıp kapanıyordu) */
  const tus = (e) => { let son = 0; e.tabIndex = 0; e.setAttribute('role', 'button'); e.addEventListener('click', () => { son = performance.now(); }); e.addEventListener('keydown', (o) => { if (o.repeat || (o.key !== 'Enter' && o.key !== ' ')) return; o.preventDefault(); setTimeout(() => { if (son < o.timeStamp) e.click(); }, 40); }); return e; };
  function ekler() {
    for (const u of $$('.onIt #postBody ul:not([data-pn-li],ul ul,ol ul,dialog *)')) if (!u.className) u.setAttribute('data-pn-li', ''); const m = $('.mainB'); if (m && D.body.classList.contains('onHm') && !$('.pn-bant')) bant(m); const km = $('.pn-bant'); if (km && !$('.pn-selam')) { const t = new Date(), s = t.getHours(); km.append(el('button', { type: 'button', 'aria-label': 'İpuçları', 'aria-haspopup': 'dialog', class: 'pn pn-selam' + (s < 6 || s > 18 ? ' gece' : ''), onclick: (e) => { const ip = window.plusTema?.ipuclari; ip ? ip(!e.detail) : window.TVNav?.api?.help?.(); } }, el('b', {}, selam()), el('span', {}, t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: innerWidth < 400 ? 'short' : 'long' })))); } /* temanın kendi selam sınıfı verilmez: o, tuş listesini açıyor */
    if (m && D.readyState !== 'loading' && D.body.classList.contains('onHm') && !$('.pn-site')) m.append(siteler());
    /* açıklama kutusu profil kartıdır: sahibinin Sayfa Düzeni'nde yazdığı başlık ve açıklama olduğu gibi durur, üstüne blogun adı, altına takip düğmesi gelir */
    const p = $('#Image21 .abtT'); if (p && !$('.pn-pa', p)) { p.prepend(el('b', { class: 'pn-pa' }, SAHIP)); const t = $('.abtFollowBtn[href]', p); if (t) t.append(el('span', { class: 'pn-tk' }, 'Takip et')); }
    const sr = $('.shBr .shP .imgThm'); if (sr && !sr.pnB) { sr.pnB = 1; for (const k of ['data-src', 'src']) { const u = kapak(sr.getAttribute(k), 320); if (u) sr.setAttribute(k, u); } } /* tema bu resmi kareye kesilmiş istiyor */
    const f = $('.mainF .fotN'); if (f && !$('.pn-gor')) f.append(tus(el('label', { class: 'pn pn-gor', for: 'forAppearance' }, el('i'), el('b', {}, 'Görünüm'))));
    if (f && !$('.pn-duz') && $('.qeF')) f.append(tus(el('label', { class: 'pn pn-duz', for: 'offQEdit' }, el('i'), el('b', {}, 'Düzenle'))));
  }

  /* resim ve video penceresi: "Tam ekran" gerçekten bütün ekranı kaplar. Videoda yalnız oynatıcı büyür ve telefon yan döner; resimde pencerenin kendisi büyür.
     Tam ekranı bilmeyen tarayıcıda (iPhone) video kendi tam ekranına geçer, o da yoksa pencere sayfayı bütünüyle kaplar. Yazıdaki "Medya" bölümünün video düğmesi de küçük pencere yerine doğrudan tam ekran açar; küçük pencere, büyük pencerenin düğmesinde durur. */
  const SES = '.is-audio-card,.is-audio-embed,.is-notebooklm-card', DIK = '.is-shorts,.is-tiktok-embed,.is-ig-embed', /* küçük pencere açıkken başka yazıya geçilince tema o yazıyı çerçevede açar: pencere üst belgede kalır */ ust = () => { try { return window.top.__bttShellActive ? window.top.document : D; } catch { return D; } },
    tamda = () => { const d = ust(); return d.fullscreenElement || d.webkitFullscreenElement || null; }, cik = () => { const d = ust(); (d.exitFullscreen || d.webkitExitFullscreen)?.call(d)?.catch?.(() => {}); };
  const svg = (...d) => { const N = 'http://www.w3.org/2000/svg', s = D.createElementNS(N, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'line'); for (const x of d) { const p = D.createElementNS(N, 'path'); p.setAttribute('d', x); s.append(p); } return s; }, BUYU = ['M9 3H4v5', 'M15 3h5v5', 'M9 21H4v-5', 'M15 21h5v-5'];
  const pencere = () => { const m = ust().getElementById('fsMediaModal'); return m && !m.classList.contains('is-floating') ? m : null; };
  async function tamEkran(m) {
    if (tamda()) return cik(); if (m.hasAttribute('data-pn-dolu')) return m.removeAttribute('data-pn-dolu'); const v = $(`.fsVideoWrapper:not(${SES})`, m), h = v || m, f = h.requestFullscreen || h.webkitRequestFullscreen, vd = v && $('video', v);
    try { if (!f) throw 0; await f.call(h, { navigationUI: 'hide' }); } catch { if (vd?.webkitEnterFullscreen) try { return vd.webkitEnterFullscreen(); } catch { /* video daha yüklenmedi */ } if (m.isConnected) m.setAttribute('data-pn-dolu', ''); return; }
    if (v && !v.matches(DIK) && !$('iframe[src*="instagram.com"]', v)) try { await screen.orientation.lock('landscape'); } catch { /* bilgisayar ya da izin vermeyen tarayıcı: ekran olduğu gibi kalır */ }
  }
  const tamYaz = () => { const b = $('#fsMediaModal .pn-tam'); if (!b) return; const a = !!tamda() || !!b.closest('[data-pn-dolu]'), y = a ? 'Küçült' : 'Tam ekran'; if (b.lastChild.textContent !== y) b.lastChild.textContent = y; };
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(t, tamYaz);
  const KISA = { fsZoomOutBtn: 'Uzaklaştır', fsZoomInBtn: 'Yakınlaştır', fsRotateBtn: 'Döndür', fsDownloadBtn: 'İndir', fsCopyLinkBtn: 'Kopyala', fsOpenTabBtn: 'Yeni sekme', fsWideBtn: 'Küçük pencere' };
  function izle() {
    if (!TV) return; for (const b of $$('.pms-fs-btn:not([data-pn-tam])')) { const v = /^Kayan/.test(b.getAttribute('aria-label') || '') && !$('.pms-poster.is-a', b.parentNode) /* ses küçük pencerede çalar */; b.setAttribute('data-pn-tam', v ? 'v' : ''); if (v) { b.setAttribute('aria-label', 'Tam ekranda izle'); b.title = 'Tam ekranda izle'; b.replaceChildren(svg(...BUYU)); } }
    const m = D.getElementById('fsMediaModal'), k = m && $('.fsBottomBar .fsClose', m); if (!k) return; if (tamda()?.matches('#fsMediaModal.is-floating,.is-floating .fsVideoWrapper')) cik();
    if (!$('.pn-tam', m)) { k.before(el('button', { type: 'button', class: 'pn-tam', onclick: (e) => { e.stopPropagation(); tamEkran(m).then(tamYaz); } }, svg(...BUYU), el('span', {}, 'Tam ekran'))); k.addEventListener('click', () => { if (tamda()) cik(); }, true); for (const [s, ad] of Object.entries(KISA)) $('.' + s, m)?.setAttribute('data-ad', ad); }
    const v = $('.fsVideoWrapper', m), tur = !v ? 'r' : v.matches(SES) ? 's' : 'v'; if (m.dataset.pnTur !== tur) m.dataset.pnTur = tur; const c = $('.fsCounter', m), bv = c && [...c.children].find((x) => x.textContent === 'Blogger Video'); if (bv) bv.textContent = 'Video'; const no = c?.firstElementChild?.textContent.replace(/[\s•]+$/, ''); if (no && c.dataset.pnNo !== no) c.dataset.pnNo = no; const tek = /^\s*1 \/ 1\b/.test(c?.textContent || ''); if (c && c.hasAttribute('data-pn-tek') !== tek) c.toggleAttribute('data-pn-tek', tek);
  }
  /* temanın düğmesi videoyu küçük pencerede açıyor: aynı basışta büyük pencere istenir, oynatıcı kurulunca tam ekrana geçilir (tarayıcı bunu yalnız basışın hemen ardından kabul eder) */
  D.addEventListener('click', (e) => { if (!e.target.closest?.('.pms-fs-btn[data-pn-tam=v]') || typeof window.openMediaModal !== 'function') return; const as = window.openMediaModal, geri = () => { if (window.openMediaModal === yeni) window.openMediaModal = as; }, yeni = function (a, b, c, o) { geri(); $('#fsMediaModal.is-floating .fsWideBtn', ust())?.click(); const s = as.call(this, a, b, c, { ...o, isFloating: false }); const m = pencere(); if (m) { izle(); tamEkran(m).then(tamYaz); } return s; }; window.openMediaModal = yeni; setTimeout(geri); }, true);
  /* tam ekrandaki videoda sağ/sol ok sayfaya geçmez: tema onu "öbür medya" sayıp oynatıcıyı baştan kuruyordu */
  addEventListener('keydown', (e) => { if (/^Arrow(Left|Right)$/.test(e.key) && tamda()?.matches('.fsVideoWrapper')) return e.stopImmediatePropagation(); const m = pencere(); if (!m || !$('.pn-tam', m) || e.ctrlKey || e.metaKey || e.altKey || !/^f$/i.test(e.key) || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || m.dataset.pnTur === 's') return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) tamEkran(m).then(tamYaz); }, true);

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

  let bekle = 0; const hemen = () => { if (D.body) try { vitrin(); ekler(); zemin(); isle(); zeminler(); izle(); akis(); reklam(); adlar(); if (D.readyState !== 'loading') onar(); } finally { tam(); sayac(); } }; /* bir parça beklenmedik çıksa da sayfa gizli kalmaz */
  new MutationObserver(() => { if (D.readyState === 'loading') return hemen(); if (!bekle) bekle = requestAnimationFrame(() => { bekle = 0; hemen(); }); }).observe(K, { childList: true, subtree: true });
  D.addEventListener('DOMContentLoaded', hemen); addEventListener('load', hemen);
  if (D.body) hemen(); /* dosya geç geldiyse sayfa zaten okunmuş olabilir */
  }
})();
