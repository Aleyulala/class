/* Plus UI 4 — blog. Temanın <head> bölümünden, ilk boyamadan önce çalışır: kartlar sayfa okunurken renklenir, sonradan hiçbir şey zıplamaz.
   Temanın parçalarını silmez ve taşımaz; yalnız işaret ekler, birkaç yardımcı düğme koyar. Yalnız textContent. İstekler: blogun kendi yazı listesi (etiket rafları); kapakta video önizlemesi için bu dosyanın yanındaki hazır liste ve blogun yalnız o yazıya ait kaydı. */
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
    for (const a of $$('#postBody a[href*="google."]:not([data-pn-as])')) { a.setAttribute('data-pn-as', ''); const u = asil(a.href); if (u !== a.href) a.href = u; }
    for (const a of $$('article.ntry:not(.ps),article.itm')) { resim(a); if (a.hasAttribute('data-pk')) continue; const l = etiket($('.pLbls a', a)) || $('.pLbls [data-text]', a)?.getAttribute('data-text'); if (l) boya(a, cizim(l)); else if (D.readyState !== 'loading' && $('.pTtl,.iTtl', a)) boya(a, cizim(a.textContent.slice(0, 40))); }
    /* sıra: dolu, hafif, kutu rengi — yan yana iki kart aynı tonda olmaz. Hepsi aynı kategorideyse kutu renginde durur */
    for (const l of $$('#Blog01>.blogP,.aCat .blogP,.itemRp')) { const A = $$(':scope>article[data-pk]', l); if (A.length === l.pnN) continue; l.pnN = A.length; const tek = A.length > 1 && (D.body.matches('.onMt') && /^\/search\/label\//.test(location.pathname) || A.length > 3) && new Set(A.map((a) => a.dataset.pk)).size === 1; l.classList.toggle('pn-tek', tek); A.forEach((a, n) => { a.classList.toggle('pn-sade', tek || n % 3 === 2); a.classList.toggle('pn-hf', !tek && n % 3 === 1); }); }
    $$('.sldA:not([data-pk])').forEach((s) => { const l = $('.sldL', s); if (l) boya(s, cizim(etiket(l) || s.getAttribute('data-raw-title'))); });
    { const L = $$('.wL.Label .lbL>.s'); if (L.length && L.length !== isle.n) { isle.n = L.length; const S = L.map((a) => [a, +a.getAttribute('data-count') || 1]).sort((x, y) => y[1] - x[1]), en = S[0][1]; etSay(L.length, en, etiket(S[0][0])); S.forEach(([a, n], i) => { boya(a, cizim(etiket(a))); if (!$('.pn-cz', a)) a.prepend(el('i', { class: 'pn-cz', 'aria-hidden': 'true' })); a.dataset.tn = i < 2 ? 0 : 1 + i % 2; a.style.setProperty('--n', n); a.style.setProperty('--y', (n / en).toFixed(3)); a.style.order = i; }); karele(S.map((x) => x[0])); if (VT) { kanalYaz(S.map(([a]) => [etiket(a)])); dose(S.map((x) => x[0])); } } }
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
    w.pn = 1; if (r.length) resimSakla(l); w.classList.add('pt-var'); w.dataset.videoPlaying = '1'; /* temanın iki zamanlayıcısı durur, dönmeyi aşağıdaki tek zamanlayıcı yapar */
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
    if (VT || D.readyState === 'loading' || !DAR.matches) return;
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
    return el('article', { class: 'ntry pn-r' + (r ? '' : ' pn-yok'), 'data-id': y.no, 'data-pk': String(cizim(et)) }, el('div', { class: 'pThmb' }, el('a', { class: 'thmb', href: m, tabindex: '-1', 'aria-hidden': 'true' }, ...(im ? [im] : []))), el('div', { class: 'pCntn' }, el('h3', { class: 'pTtl' }, el('a', { href: m }, y.ad)), el('div', { class: 'pSnpt' }, y.oz), el('div', { class: 'pn-alt' }, el('a', { class: 'pn-et', href: etiketYolu(et) }, el('span', {}, VT ? ilk(et) : et)), el('time', { datetime: y.t }, VT ? kisaGun(y.t) : new Date(y.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/^(\d+) (\S+) /, '$2 $1, '))))); };
  const rafKur = (ad, L, et) => { const no = 'pn-raf-' + ad.replace(/[^\p{L}\p{N}]+/gu, '-'), a = el('section', { class: 'aCat pn-raf', 'aria-labelledby': no }, el('div', { class: 'blogT', 'data-pk': String(cizim(et || ad)) }, el('h2', { class: 'title', id: no }, ad), el('span', { class: 'pn-n' }, `${L.length} yazı`), ...(et ? [el('a', { href: etiketYolu(et), 'aria-label': `${ad}: tümünü göster` })] : [])), el('div', { class: 'blogP' }, ...L.slice(0, 12).map((y) => yaziKarti(y, y.et)))); a.toggleAttribute('data-vt-az', L.length < 8); return a; };
  /* listenin özeti saklanır: ikinci gelişte raflar beklemeden kurulur, yeni liste gelince yalnız değiştiyse yenilenir */
  const OZET = 'pn4-liste', ozetle = (j) => { const Y = []; for (const e of j?.feed?.entry || []) { const href = buradan((e.link || []).find((l) => l.rel === 'alternate')?.href), ad = duz(e.title?.$t, 140), t = e.published?.$t; if (!href || !ad || !(Date.parse(t) > 0)) continue; Y.push({ href, ad, t, ets: (e.category || []).map((c) => String(c.term || '').trim()).filter(Boolean), oz: duz(e.summary?.$t, 150, true), r: e.media$thumbnail?.url || '', no: /post-(\d+)$/.exec(e.id?.$t || '')?.[1] || '' }); } return Y; };
  const harita = (Y) => { const M = new Map(); for (const { ets, ...y } of Y) for (const et of ets) { if (!M.has(et)) M.set(et, []); M.get(et).push({ ...y, et }); } return M; };
  const sakli = () => { try { const Y = JSON.parse(oku4(OZET) || '[]'); return Array.isArray(Y) ? Y.filter((y) => y && buradan(y.href) && typeof y.ad === 'string' && Array.isArray(y.ets) && y.ets.every((x) => typeof x === 'string') && Date.parse(y.t) > 0) : []; } catch { return []; } };
  let rafta = 0;
  function etiketler() {
    const ev = D.body.classList.contains('onHm'), Y = ev && $('#LinkList07'), E = $('#Label01>.lbL'), P = $('.itemPp'), Q = VT && $('.vt-si'); const adsiz = VT && D.body.matches('.onMt') && !$('.vt-kn a'); if (rafta || D.readyState === 'loading' || !(D.body.matches('.onHm,.onIt') || adsiz) || (!Y && !E && !P && !Q && !adsiz)) return; rafta = 1;
    const getir = async () => {
      let j; try { const r = await fetch(LISTE, { credentials: 'omit' }); if (!r.ok) return; j = await r.json(); } catch { return; /* çevrimdışı: eski kutular ya da saklanan raflar durur */ }
      { const n = +j?.feed?.openSearch$totalResults?.$t || 0; if (n) { sayi('pn-yz', n); if (oku4('pn4-yazi') !== String(n)) yaz4('pn4-yazi', String(n)); } }
      const T = ozetle(j); if (!T.length) return; const im = JSON.stringify(T); if (im !== oku4(OZET)) yaz4(OZET, im); if (im !== doldur.im) { doldur.im = im; doldur(harita(T), 1); }
    };
    const doldur = (M, agdan) => {
      if (!M.size) return; KM = M; const L = [...M].sort((a, b) => b[1].length - a[1].length); if (VT) kanalYaz(L.map(([e]) => [e])); if (VT && ev && BAS) { BAS = karma(L); $('.vt-sn')?.removeAttribute('data-bek'); if (!KN && !(SN?.i > 0)) sahne(BAS); }
      /* etiket kutuları: en yeni kapak kutuyu doldurur, adı ve sayısı altta */
      if (E && (ev || DAR.matches || VT)) { let n = 0; for (const a of $$('.s', E)) { const et = etiket(a), r = kapak(M.get([...M.keys()].find((k) => kucuk(k) === kucuk(et)))?.find((y) => kapak(y.r, 480))?.r, 480); if (!r || $('.pn-kr', a)) continue; const i = el('img', { class: 'pn-kr', src: r, alt: '', loading: 'lazy', decoding: 'async' }); a.prepend(i); n++; } if (n) { E.classList.add('pn-kap'); raf(); } }
      /* en çok okunanlar: her sıranın kapağı bütün, küçük; kapağı olmayanda kendi çizimi */
      { const NO = new Map([...M.values()].flat().map((y) => [y.no, y])); for (const a of $$('.itemPp>article')) { if ($('.pn-pk', a)) continue; const r = kapak(NO.get(a.getAttribute('data-id'))?.r, VT ? 480 : 320), bos = () => el('i', { class: 'pn-pk bos', 'aria-hidden': 'true' }); a.append(r ? el('img', { class: 'pn-pk', src: r, alt: '', width: '320', height: '180', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.replaceWith(bos()) }) : bos()); } }
      if (VT) { siradaki(); const k = history.state?.vtK; if (ev && k && !KN && M.get(bulEt(k))) kanal(bulEt(k), 1); }
      if (!Y) return; const buyukMu = (l) => l.length > 2, ayri = VT ? '' : DISI; if (!VT) { const b = $('.aCat>.blogT', Y), n = M.get([...M.keys()].find((k) => kucuk(k) === DISI))?.length; if (b && n && !$('.pn-n', b)) { boya(b, cizim(DISI)); $('.title', b)?.after(el('span', { class: 'pn-n' }, `${n} yazı`)); } } const buyuk = L.filter(([e, l]) => kucuk(e) !== ayri && buyukMu(l)), az = L.filter(([e, l]) => kucuk(e) !== ayri && !buyukMu(l)).flatMap(([, l]) => l), bas = (s) => (VT ? ilk(s) : s.charAt(0).toLocaleUpperCase('tr') + s.slice(1));
      const R = [...buyuk.map(([e, l]) => rafKur(bas(e), l, e)), ...(az.length > (VT ? 2 : 0) ? [rafKur('Öteki etiketler', VT ? tekil(az) : az)] : [])]; if (VT) { const gec = agdan && ev && scrollY > 300 && !$(':scope>.pn-raf', Y); for (const a of $$(':scope>.pn-raf', Y)) a.remove(); /* liste geç geldiyse ve okur aşağıdaysa raflar baktığı yerin üstüne değil, altına gelir */ if (gec) for (const a of R) a.style.setProperty('order', '13', 'important'); R.forEach((a, i) => a.setAttribute('data-vt-r', i)); Y.setAttribute('data-vt-d', ''); } Y.append(...R); isle(); if (VT && !agdan) yerineDon();
    };
    if (VT) { const T = sakli(); if (T.length) { doldur.im = JSON.stringify(T); doldur(harita(T)); } if (ev || adsiz || !DAR.matches) return void getir(); }
    const g = new IntersectionObserver((k) => { if (k.some((x) => x.isIntersecting)) { g.disconnect(); getir(); } }, { rootMargin: ev || VT ? '1400px 0px' : '700px 0px' }); for (const x of [Y, E, P, $('.pn-bant'), Q && $('#tags')]) if (x) g.observe(x);
  }

  /* Yorumlar düğmesi panelin gölge ağacında: kutu biçimi oraya eklenir */
  function yorum() {
    const g = $('plus-yorum')?.shadowRoot; if (!g || g.querySelector('style[data-pn]') || !$('.pk-ac', g)) return; const s = el('style', { 'data-pn': '1' });
    s.textContent = '@layer pano{:host{display:block!important;height:100%!important}section{height:100%!important}.pk-ac{display:grid!important;grid-template:24px 16px/1fr 1fr!important;align-content:center!important;align-items:center!important;gap:4px 6px!important;width:100%!important;height:100%!important;min-height:0!important;margin:0!important;padding:0 4px!important;border:0!important;border-radius:var(--gx-k,12px)!important;background:var(--gx-tk,var(--pn-v))!important;color:var(--gx-ty,var(--pn-vf))!important}.pk-ac svg{grid-area:1/1!important;justify-self:end!important;width:24px!important;height:24px!important;color:inherit!important}.pk-ac:not(:has(small:not(:empty))) svg{grid-column:1/3!important;justify-self:center!important}.pk-ac svg:last-of-type{display:none!important}.pk-ac small{grid-area:1/2!important;margin:0!important;padding:0!important;background:none!important;color:inherit!important;font-size:14px!important;font-weight:500!important;line-height:20px!important;opacity:1!important}.pk-ac small:empty{display:none!important}.pk-ac b{grid-area:2/1/3/3!important;justify-self:center!important;font-size:13px!important;font-weight:500!important;line-height:16px!important;color:inherit!important}@media (min-width:1200px) and (min-height:501px){.pk-ac{display:flex!important;justify-content:center!important;gap:10px!important;padding:0 12px!important}.pk-ac b{font-size:14px!important;line-height:20px!important}}}}';
    g.append(s); $('.pk-ac', g).addEventListener('keydown', (o) => { if (o.key === 'Enter' || o.key === ' ') { o.preventDefault(); o.currentTarget.click(); } });
  }

  /* yorum paneli de öteki pencerelerle aynı camdır: arkası buzlu, kendisi yarı saydam (kendi süzgeci yok), seçili sekme vurgu tonunda. Biçim panelin gölge ağacına bir kez eklenir; ışık, zemin ve ton blogun belirteçlerinden gelir */
  function panelCam() {
    const g = window.plusPanel?.kok; if (!g?.querySelector || !g.querySelector('dialog') || g.querySelector('style[data-pn]')) return; const s = el('style', { 'data-pn': '1' });
    s.textContent = 'dialog.pp::backdrop{background:var(--gx-ark,rgb(6 7 9/.6))!important;-webkit-backdrop-filter:var(--gx-fa,blur(24px));backdrop-filter:var(--gx-fa,blur(24px))}dialog.pp .sheet{--pu-at:var(--gx-pen);--pu-s2:var(--gx-d1);--pu-s3:var(--gx-d2);background:var(--gx-pen)!important;border-color:transparent!important;box-shadow:none!important}dialog.pp .sheet .pu-panel{background:none!important}dialog.pp .pu-top::after{content:none!important}dialog.pp .pp-so{background:var(--gx-dol,var(--pu-bg))!important}dialog.pp .pp-tabs [aria-selected=true]{background:var(--gx-sec),var(--gx-d1)!important}dialog.pp .pp-tabs .pu-chip{font-size:14px}@media (prefers-reduced-transparency:reduce){dialog.pp::backdrop{-webkit-backdrop-filter:none;backdrop-filter:none}}';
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

  /* reklam panelleri: temanın üst üste binen iki karesi yerine yana kayan kareler, "1 / 4". Sayfa Düzeni'nde adresi düz bağlantı olan satır da kare olur; adı "Başlık | açıklama" diye yazılır. Gerçek reklam kendiliğinden kaymaz.
     Panelde reklam yoksa yerinde sahibinin resim kaydırıcısı durur (Plus UI'nin geniş şeridi): ana sayfada temanın kendi kaydırıcısı o yere geçer. Etiket ve arama sayfasında tema onu basmaz; ana sayfada görülen resimler cihazda durur ve şerit onlardan kurulur, hiç görülmediyse yer boş kalmaz, gizlenir. */
  const RSM = 'pn4-resim', resimSakla = (l) => { const L = l.map((a) => { const i = $('.sldI', a), t = $('.sldT', a); return { r: i?.getAttribute('data-src') || i?.getAttribute('src') || '', ad: t?.dataset.title || '', alt: t?.dataset.caption || '', href: $('.sldL', a)?.getAttribute('href') || '' }; }).filter((x) => /^https:/.test(x.r)); if (L.length > 1) yaz4(RSM, JSON.stringify(L)); };
  const resimler = () => { try { const L = JSON.parse(oku4(RSM) || '[]'); return Array.isArray(L) ? L.filter((x) => x && /^https:/.test(x.r) && typeof x.ad === 'string').slice(0, 10) : []; } catch { return []; } };
  const resimSeridi = () => { const L = resimler(); return L.length < 2 ? null : el('div', { class: 'sldW' }, el('div', { class: 'sldO', role: 'group', 'aria-label': 'Öne çıkanlar' }, ...L.map((x, i) => el('div', { class: 'sldA' }, el('img', { class: 'sldI', src: x.r, alt: '', width: '1080', height: '432', loading: i ? 'lazy' : 'eager', decoding: 'async' }), el('div', { class: 'sldT', 'data-title': duz(x.ad, 60), 'data-caption': duz(x.alt, 90) }), ...(/^https?:/.test(x.href) ? [el('a', { class: 'sldL', href: x.href, 'aria-label': duz(x.ad, 60) })] : []))))); };
  const tanit = (ust, ad, alt, cz, href) => el('a', { class: 'pn-rkk', 'data-cz': cz, href, target: '_blank', rel: 'noopener', 'aria-label': `${ad} (yeni sekmede açılır)` }, el('small', {}, ust), el('b', {}, ad), ...(alt ? [el('span', {}, alt)] : []));
  function reklam() {
    for (const w of $$('.ad-slider-wrap')) {
      w.dataset.adSliderInit = '1'; const t = $('.ad-slider-track', w); if (w.pn || !t || (D.readyState === 'loading' && !w.nextSibling)) continue; w.pn = 1;
      let L = [...t.children]; const CZ = ['roket', 'simsek', 'kristal', 'yildiz', 'kol'];
      L.forEach((s, i) => { const y = s.textContent.trim(); if (s.children.length || !/^https?:\/\/\S+$/.test(y)) return; let u; try { u = new URL(y); } catch { return; } const [ad, alt] = (s.dataset.ad || '').split('|').map((x) => x.trim()); s.replaceChildren(tanit('Tanıtım', ad && ad !== 'noamp' ? ad : u.hostname.replace(/^www\./, ''), alt, CZ[i % 5], u.href)); });
      const dolu = (s) => !$('.adB', s) && (s.children.length > 0 || !!s.textContent.trim()), ayni = L.length === 2 && dolu(L[0]) && L[0].firstElementChild && L[1].firstElementChild?.isEqualNode(L[0].firstElementChild);
      L.forEach((s, i) => { if (!dolu(s) || (ayni && i)) s.classList.add('pn-bos'); }); L = L.filter((s) => !s.classList.contains('pn-bos')); const bos = !L.length;
      if (bos) { const g = w.closest('.widget') || w; g.classList.add('pn-gizle'); if (g.matches('#LinkList81,#LinkList82,#LinkList83,#LinkList85')) { if (evde()) K.setAttribute('data-vt-rb', ''); else if (VT && D.body.classList.contains('onMt') && !$('.sldW')) { const y = resimSeridi(); if (y) { g.after(y); kaydir(); } } } continue; }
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
    m[VT ? 'append' : 'before'](el('section', { class: 'pn-bant', 'aria-label': 'Özet' }, el('i', { class: 'pn-bz', 'aria-hidden': 'true' }),
      el('div', { class: 'pn-sy', 'data-pn-bos': '' }, goz('pn-yz', 'yazı', '/search' + (/[?&]m=1\b/.test(location.search) ? '?m=1' : '')), goz('pn-es', 'etiket', '#Label01'), goz('pn-en', '', '#Label01'))));
    K.setAttribute('data-pn-bant', ''); setTimeout(() => $('.pn-sy')?.setAttribute('data-pn-dar', ''), 8000); const n = +oku4('pn4-yazi'), [e, d, ad] = (oku4('pn4-et') || '').split('|'); if (n) sayi('pn-yz', n); etSay(+e, +d, ad);
  }
  /* bandın ve sol çekmece başlığının zemini: en yeni yazının kapağının 24 piksellik kopyası (büyük resim bulanıklaştırılmaz) */
  let isikli = 0; const zemin = () => { if (isikli) return; const r = $('.onIt .blogP') ? null : $('#Blog01>.blogP>.ntry .imgThm'), i = isikYolu(r ? r.dataset.src || r.src : $('.onIt .blogP') ? $('meta[property="og:image"]')?.content || '' : ''); if (i) { isikli = 1; D.body.style.setProperty('--pn-kk', i); if (!r) D.body.style.setProperty('--pn-vk', isikYolu($('meta[property="og:image"]')?.content || '', 640)); } };

  /* TV gibi ana sayfa (görünüşü ev-tv.css'te; o dosya gelmediyse hiçbiri yapılmaz). Vitrin: Sayfa Düzeni'ndeki sabit yazı varsa sayfanın en üstüne çıkar, kapağı büyük boyda istenir; yoksa düzen eskisi gibidir. */
  const TV = getComputedStyle(K).getPropertyValue('--pn-tv').trim() === '1';
  function vitrin() {
    if (!TV || VT || K.hasAttribute('data-pn-vit') || !D.body.classList.contains('onHm')) return; const a = $('#FeaturedPost01 .itemFt>article'), var_ = !!a && !!$('.pTtl a[href]', a); if (!var_ && !$('#Blog01') && D.readyState === 'loading') return;
    if (var_) { const i = $('.imgThm', a); for (const k of ['data-src', 'src']) { const u = kapak(i?.getAttribute(k), 1280); if (u) i.setAttribute(k, u); } } K.setAttribute('data-pn-vit', var_ ? '1' : '0');
  }
  let KM = null;

  /* ================= TELEVİZYON ARAYÜZÜ (görünüşü ev-vt.css'te; o dosya gelmediyse hiçbiri kurulmaz, önceki düzen kalır) =================
     Üstte kanallar (etiketler), altında sahne (büyük kapak + küçük kapak şeridi), sonra raflar. Kanal seçilince sayfa yenilenmeden sahne ve liste o etiketin yazılarına döner.
     Her şey sayfadaki kartlardan ve rafların zaten istediği tek listeden kurulur; ek istek yok. Sahne kendiliğinden ilerlemez. */
  const VT = TV && getComputedStyle(K).getPropertyValue('--pn-vt').trim() === '1', MB = /[?&]m=1\b/.test(location.search); if (VT) K.setAttribute('data-vt', '');
  const yol = (h) => (MB ? h + '?m=1' : h), yal = (h) => buradan(h).split(/[?#]/)[0], ilk = (s) => (kucuk(s) === DISI ? 'Konu dışı' : s.charAt(0).toLocaleUpperCase('tr') + s.slice(1)), gun = (t) => (Date.parse(t) > 0 ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const kayit = (a) => { const l = $('.pTtl a[href],.iTtl a[href]', a), href = l ? yal(l.href) : '', i = $('.imgThm', a), r = i?.getAttribute('data-src') || i?.getAttribute('src') || ''; return href ? { href, ad: duz(l.textContent, 140), t: a.getAttribute('data-published') || $('time[datetime]', a)?.getAttribute('datetime') || '', et: etiket($('.pLbls a', a)) || $('.pLbls [data-text]', a)?.getAttribute('data-text') || '', oz: duz($('.pSnpt', a)?.textContent, 170), r: /^data:/.test(r) ? '' : r, no: a.getAttribute('data-id') || '' } : null; };
  const kisaGun = (t) => (Date.parse(t) > 0 ? new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''), tarihle = () => { for (const a of $$('#Blog01>.blogP>.ntry[data-published]:not(.ps)')) if (!a.pnT) { a.pnT = 1; a.append(el('time', { class: 'vt-t', datetime: a.dataset.published }, kisaGun(a.dataset.published))); } };
  const tekil = (L) => { const G = new Set(); return L.filter((y) => y && !G.has(y.href) && G.add(y.href)); };
  const ETK = () => { try { return /^\/search\/label\/([^/?#]+)/.test(location.pathname) ? decodeURIComponent(RegExp.$1) : ''; } catch { return ''; } }, evde = () => D.body.classList.contains('onHm');

  /* ---- sahne ---- */
  let SN = null, KN = '', BAS = null, SAY = null;
  /* ana sayfanın sahnesi: sabit yazı, sonra her kanalın en yeni yazısı. Hemen altındaki "En Son Yayınlar" ilk kartları sahnede yinelenmez. Liste gelene kadar yalnız ilk yazı durur (en çok 2,5 sn), sonra sayfadaki yazılar */
  const karma = (L) => { SAY ||= BAS; const A = SAY.filter((y) => !y.sabit), on = new Set(A.slice(0, 4).map((y) => y.href)), S = SAY.filter((y) => y.sabit); if (!S.length) S.push(...A.splice(0, 1)); for (const [, l] of L) { const y = S.length < 6 && l.find((x) => kapak(x.r, 320) && !on.has(x.href) && !S.some((z) => z.href === x.href)); if (y) S.push(y); } return S.length > 3 ? S : SAY; };
  const beklet = () => { const k = $('.vt-sn[data-bek]'); if (!k) return; k.removeAttribute('data-bek'); if (!KN) sahne(BAS); };
  function sahne(L) {
    const kok = $('.vt-sn'); L = tekil(L).slice(0, 6); if (!kok || !L.length) return; const im = L.map((y) => y.href).join(' '); if (SN?.im === im) return; const S = SN = { im, i: -1, kil: 0 }, n = L.length, no = el('span', { class: 'vt-no', 'aria-hidden': 'true' });
    const bos = (e) => e.target.parentNode?.classList.add('vt-yok'), buyuk = (y) => kapak(y.r, DAR.matches ? 960 : 1280) || (/^https:/.test(y.r) ? y.r : '');
    const eski = $('.vt-k', kok); S.k = L.map((y, i) => { if (!i && eski?.pnH === y.href) { eski.setAttribute('aria-label', `1 / ${n}`); eski.removeAttribute('data-a'); return eski; } const r = buyuk(y), h = yol(y.href); return el('div', { class: 'vt-k', role: 'group', 'data-id': y.no || '', 'aria-label': `${i + 1} / ${n}`, 'data-pk': String(cizim(y.et || y.ad)) },
      el('a', { class: 'vt-r' + (r ? '' : ' vt-yok'), href: h, tabindex: '-1', 'aria-hidden': 'true' }, ...(r ? [el('img', { alt: '', width: '1280', height: '720', decoding: 'async', onerror: bos, ...(i ? { 'data-r': r } : { src: r, fetchpriority: 'high' }) })] : [])),
      el('div', { class: 'vt-y' }, el('p', { class: 'vt-u' }, y.sabit ? 'Öne çıkan' : y.et ? ilk(y.et) : 'Yeni'), el('h2', {}, el('a', { href: h, tabindex: '-1' }, y.ad)), el('p', { class: 'vt-o' }, y.oz || ''), el('div', { class: 'vt-b' }, el('a', { class: 'vt-ok', href: h, 'aria-label': `Oku: ${y.ad}` }, 'Oku'), el('time', { datetime: y.t || '' }, gun(y.t))))); });
    /* büyük kapak gelene kadar şeritteki küçük kopyası durur */ S.k.forEach((k, i) => { const u = isikYolu(L[i].r, 320); if (u) k.firstChild.style.setProperty('--n', u); });
    S.m = L.map((y, i) => { const r = kapak(y.r, 320) || (/^https:/.test(y.r) ? y.r : ''); return el('a', { class: 'vt-m' + (r ? '' : ' vt-yok'), href: yol(y.href), 'aria-label': y.ad, 'data-pk': String(cizim(y.et || y.ad)), onpointerenter: (e) => { if (e.pointerType === 'mouse') { clearTimeout(S.z); S.z = setTimeout(sec, 110, i); } }, onpointerleave: () => clearTimeout(S.z), onpointerdown: (e) => { S.p = e.pointerType; }, onfocus: (e) => { if (e.target.matches(':focus-visible')) sec(i, true); },
      /* dokunmada ilk basış yazıyı sahneye getirir, sahnedekine basınca yazı açılır; farede ve kumandada seçim zaten üzerine gelince olur */
      onclick: (e) => { if (S.p && S.p !== 'mouse' && i !== S.i) { e.preventDefault(); sec(i, true); } S.p = ''; } }, ...(r ? [el('img', { src: r, alt: '', width: '320', height: '180', decoding: 'async', onerror: bos })] : []), el('b', { 'aria-hidden': 'true' }, y.ad)); });
    const ak = el('div', { class: 'vt-ak' }, ...S.k), sr = el('div', { class: 'vt-sr' }, ...S.m), yukle = (i) => { const x = S.k[i] && $('img[data-r]', S.k[i]); if (x) { x.src = x.getAttribute('data-r'); x.removeAttribute('data-r'); } };
    const sec = (i, kay) => { if (!S.k[i] || SN !== S) return; if (kay && DAR.matches) { S.kil = Date.now() + 700; ak.scrollTo({ left: i * ak.clientWidth, behavior: yum() }); } if (i === S.i) return; S.k[S.i]?.removeAttribute('data-a'); S.m[S.i]?.removeAttribute('aria-current'); S.i = i; S.k[i].setAttribute('data-a', ''); S.m[i].setAttribute('aria-current', 'true'); no.textContent = `${i + 1} / ${n}`; for (const x of [i, i + 1, i - 1]) yukle(x); const a = S.m[i]; sr.scrollTo({ left: a.offsetLeft - (sr.clientWidth - a.offsetWidth) / 2, behavior: yum() }); };
    ak.addEventListener('scroll', () => { if (Date.now() > S.kil && DAR.matches) sec(Math.round(ak.scrollLeft / (ak.clientWidth || 1))); }, { passive: true }); ak.addEventListener('scrollend', () => { S.kil = 0; });
    S.k[0].pnH = L[0].href; kok.replaceChildren(ak, no, sr); kok.removeAttribute('data-bos'); sec(0);
  }
  /* tablet dik çevrilince sıra seçili yazıda durur */
  DAR.addEventListener('change', () => { const a = DAR.matches && SN?.i > 0 && $('.vt-ak'); if (a) a.scrollTo({ left: SN.i * a.clientWidth, behavior: 'instant' }); });
  /* sahnenin arkası: seçili kapağın 24 piksellik kopyası, vurgu tonunda; iki yüzey sırayla görünür, geçiş yumuşaktır */

  /* ---- kanallar: etiketler gerçek bağlantıdır; ana sayfada liste elimizdeyse sayfa yenilenmeden seçilir ---- */
  function kanalYaz(L) {
    const n = $('.vt-kn>div'); if (!n || !L.length) return; const im = L.map((x) => x[0]).join('|'); if (n.pnI === im) return; n.pnI = im; const bu = kucuk(evde() ? KN : ETK());
    n.replaceChildren(...[['', 0], ...L].map(([et]) => el('a', { href: et ? etiketYolu(et) : MB ? '/?m=1' : '/', 'data-et': et, ...(kucuk(et) === bu && (et || evde()) ? { 'aria-current': 'page' } : {}) }, et ? ilk(et) : evde() || !bu ? 'Tümü' : 'Ana sayfa'))); ortala();
    if (oku4('pn4-kn') !== im) yaz4('pn4-kn', im);
  }
  const ortala = () => { const n = $('.vt-kn>div'), a = n && $('[aria-current]', n); if (a) n.scrollTo({ left: a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2, behavior: 'instant' }); };
  const bulEt = (et) => (KM && [...KM.keys()].find((k) => kucuk(k) === kucuk(et))) || '';
  /* geri: tarayıcının Geri / İleri tuşundan ya da sayfa yeniden açılınca gelindi, okurun yeri korunur */
  const kanalOdak = () => $('.vt-kn [aria-current]')?.focus({ preventScroll: true });
  function kanal(et, geri) {
    const od = D.activeElement?.closest?.('.vt-sn,.mainB'); KN = et; const iz = $('.vt-iz'), L = et ? KM.get(bulEt(et)) || [] : []; K.toggleAttribute('data-vt-k', !!et); for (const a of $$('.vt-kn a')) kucuk(a.dataset.et) === kucuk(et) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); ortala();
    iz?.replaceChildren(...(et ? [el('div', { class: 'vt-ib' }, el('h2', { tabindex: '-1' }, ilk(et)), el('span', {}, `${L.length} yazı`)), el('div', { class: 'vt-ig' }, ...L.map((y) => yaziKarti(y, y.et)))] : [])); sahne(et ? L : BAS || []); if (!geri) scrollTo({ top: 0, behavior: 'instant' }); if (et) isle(); if (od) kanalOdak(); const s = $('.vt-ses'); if (s) s.textContent = et ? `${ilk(et)}, ${L.length} yazı` : '';
  }
  /* kanaldayken Ana sayfa düğmesi ve site adı da ana sayfaya döndürür */
  D.addEventListener('click', (e) => { const a = e.target.closest?.('.vt-kn a') || (KN && e.target.closest?.('.mobM li.mH,.vt-rl a,.headT') && $('.vt-kn a')); if (!a || !evde() || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; const et = a.dataset.et; if (et && !KM?.get(bulEt(et))?.length) return; e.preventDefault(); if (kucuk(et) === kucuk(KN)) return scrollTo({ top: 0, behavior: yum() }); history.pushState({ vtK: et }, ''); kanal(et); });
  addEventListener('popstate', (e) => { const et = e.state?.vtK || ''; if (VT && KM && D.body.classList.contains('onHm') && kucuk(et) !== kucuk(KN)) kanal(et, 1); });

  /* ---- kaldığın yerden: yazının ne kadarı okunduğu yalnız bu cihazda durur; bitince ya da çarpıya basınca listeden çıkar ---- */
  const OK_ = 'pn4-okuma', okunan = () => { try { const j = JSON.parse(oku4(OK_) || '[]'); return Array.isArray(j) ? j.filter((y) => y && buradan(y.href) && typeof y.ad === 'string' && y.y > 0 && y.y < 1).slice(0, 10) : []; } catch { return []; } };
  function okuma() {
    if (!VT || okuma.k || D.readyState === 'loading' || !D.body.matches('.onIt:not(.onPg)')) return; const g = $('#postBody'), h = $('h1.pTtl'); if (!g || !h) return; okuma.k = 1;
    const href = yal(location.href), olc = () => { const t = $('.tabC-2', g), a = t || g.firstElementChild, b = t || g.lastElementChild; if (!a) return null; const u = a.getBoundingClientRect().top, d = b.getBoundingClientRect().bottom - u; return { u, d, y: d > innerHeight * 1.4 ? (innerHeight * .75 - u) / d : 0 }; };
    const kisi = okunan().find((y) => y.href === href); let el_ = false, z = 0, son = 0;
    const yaz = () => { z = 0; const o = olc(); if (!o || !el_) return; const y = Math.min(1, Math.max(0, o.y)); if (Math.abs(y - son) < .01) return; son = y; const L = okunan().filter((x) => x.href !== href); if (y > .06 && y < .96) L.unshift({ href, ad: duz(h.textContent, 140), r: $('meta[property="og:image"]')?.content || '', et: etiket($('.brdCmb .lb a')), y: +y.toFixed(3) }); yaz4(OK_, JSON.stringify(L.slice(0, 10))); };
    for (const t of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(t, () => { el_ = true; }, { passive: true, capture: true }); addEventListener('scroll', () => { z ||= setTimeout(yaz, 500); }, { passive: true }); addEventListener('pagehide', yaz);
    /* listeden gelindiyse kalınan yere inilir; okur bir şeye dokunduysa karışılmaz */
    let d = ''; try { d = sessionStorage.getItem('pn4-devam') || ''; sessionStorage.removeItem('pn4-devam'); } catch { /* depolama kapalı */ } if (d !== href || !kisi) return; const in_ = () => { const o = !el_ && olc(); if (o) scrollTo({ top: scrollY + o.u + o.d * kisi.y - innerHeight * .75, behavior: 'instant' }); }; in_(); for (const n of [300, 900, 1800]) setTimeout(in_, n);
  }
  const devam = () => { const L = okunan(); return el('section', { class: 'vt-dv', 'aria-labelledby': 'vt-dv', ...(L.length ? {} : { hidden: '' }) }, el('div', { class: 'vt-rb' }, el('h2', { id: 'vt-dv' }, 'Kaldığın yerden')), el('div', { class: 'vt-rf' }, ...L.map((y) => { const r = kapak(y.r, 480), k = el('div', { class: 'vt-d' }, el('a', { href: yol(y.href), onclick: () => { try { sessionStorage.setItem('pn4-devam', y.href); } catch { /* yazı baştan açılır */ } } }, el('span', { class: 'vt-dk' + (r ? '' : ' vt-yok'), 'data-pk': String(cizim(y.et || y.ad)) }, ...(r ? [el('img', { src: r, alt: '', width: '480', height: '270', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.parentNode?.classList.add('vt-yok') })] : [])), el('i', { class: 'vt-dc', style: `--y:${y.y}` }), el('b', {}, y.ad), el('small', {}, `Yüzde ${Math.round(y.y * 100)} okundu`)),
    el('button', { type: 'button', class: 'vt-dx', 'aria-label': `Listeden çıkar: ${y.ad}`, onclick: () => { yaz4(OK_, JSON.stringify(okunan().filter((x) => x.href !== y.href))); const s = k.closest('section'); k.remove(); if (!$('.vt-d', s)) { s.hidden = true; kanalOdak(); } } }, svg('M6 6l12 12', 'M18 6L6 18'))); return k; }))); };

  /* tarayıcı ana sayfayı hafızadan geri getirince raf tazelenir */
  addEventListener('pageshow', (e) => { if (e.persisted && VT && evde()) $('.vt-dv')?.replaceWith(devam()); });

  /* ---- sıradaki: aynı etiketin öteki yazıları (önce daha eskiler), yetmezse en yeniler ---- */
  function siradaki() {
    const s = $('.vt-si'); if (!s || !KM || s.pn) return; s.pn = 1; const bu = yal(location.href), H = [...KM.values()].flat().sort((a, b) => (a.t < b.t ? 1 : -1)), ben = H.find((y) => y.href === bu), A = KM.get(bulEt(etiket($('.brdCmb .lb a')) || ben?.et)) || [], L = tekil([...A.filter((y) => ben && y.t < ben.t), ...A, ...H]).filter((y) => y.href !== bu).slice(0, 9); if (!L.length) return;
    s.append(el('h2', { id: 'vt-si' }, 'Sıradaki'), el('div', {}, ...L.map((y, i) => { const r = kapak(y.r, i ? 320 : 960); return el('a', { class: 'vt-s', href: yol(y.href), 'data-id': y.no || '' }, el('span', { class: 'vt-dk' + (r ? '' : ' vt-yok'), 'data-pk': String(cizim(y.et)) }, ...(r ? [el('img', { src: r, alt: '', width: '320', height: '180', loading: 'lazy', decoding: 'async', onerror: (e) => e.target.parentNode?.classList.add('vt-yok') })] : [])), el('b', {}, y.ad), el('small', {}, `${ilk(y.et)} · ${gun(y.t)}`)); }))); s.hidden = false; K.setAttribute('data-vt-s', '');
  }

  /* ---- kapakta video önizlemesi (YouTube'daki gibi): videosu olan yazının kapağında durunca kısa ve sessiz oynar; işi yandaki onizle-1.js yapar. Yazının videosu yandaki hazır listeden,
     orada yoksa blogun yalnız o yazıya ait kaydından (kimliksiz) okunur; sonuç cihazda durur, videosu olmayan yazıya bir hafta sonra yeniden bakılır ---- */
  function onizleme() {
    if (!VT || onizleme.k || !stil?.href || matchMedia('(prefers-reduced-motion:reduce)').matches || navigator.connection?.saveData) return; onizleme.k = 1; const yan = (x) => stil.href.replace(/blog-4\.css.*$/, x), bugun = Math.floor(Date.now() / 864e5); const H = fetch(yan('onizle.json'), { credentials: 'omit' }).then((r) => (r.ok ? r.json() : {})).then((j) => (HZ = j && typeof j === 'object' ? j : {})).catch(() => ({})); let HZ = {};
    const B = (() => { try { const j = JSON.parse(oku4('pn4-vid') || '{}'); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } })();
    const kimlik = async (k) => {
      const no = k.getAttribute('data-id') || ''; if (!/^\d{1,25}$/.test(no)) return ''; const h = (await H)?.[no]; if (typeof h === 'string' && h) return h;
      const b = B[no]; if (Array.isArray(b) && (b[0] || bugun - b[1] < 7)) return String(b[0]); let v = ''; try { const r = await fetch('/feeds/posts/default/' + no + '?alt=json', { credentials: 'omit' }); if (!r.ok) return ''; v = window.plusOnizle.numara((await r.json()).entry?.content?.$t); } catch { return ''; }
      B[no] = [v, bugun]; const A = Object.keys(B); if (A.length > 400) delete B[A[0]]; yaz4('pn4-vid', JSON.stringify(B)); return v;
    };
    D.head.append(el('script', { src: yan('onizle-1.js'), async: '', onload: () => window.plusOnizle?.bagla({ sec: '.ntry[data-id],.vt-k[data-id],.vt-s[data-id]', kutu: (k) => $('.pThmb,.nul,.vt-r,.vt-dk', k), kimlik, bilinen: (k) => { const no = k.getAttribute('data-id') || '', b = B[no]; return !no ? false : HZ[no] || b?.[0] ? true : b && bugun - b[1] < 7 ? false : undefined; } }) }));
  }
  if (VT) { const g = () => (window.requestIdleCallback || setTimeout)(onizleme, { timeout: 3000 }); D.readyState === 'complete' ? g() : addEventListener('load', g, { once: true }); }

  /* etiket döşemesi: telefonda ilki boydan boya, ötekiler ikişer; bilgisayarda büyük kare ile yanında dört küçük, kalanlar satırı tam doldurur */
  const dose = (S) => { const n = S.length, k = Math.max(0, n - 5), son = k % 4 || 4; S.forEach((a, i) => { const t = !i || (i === n - 1 && i % 2) ? 4 : 2, p = n < 6 ? [[12], [6, 6], [4, 4, 4], [3, 3, 3, 3], [6, 6, 4, 4, 4]][n - 1][i] : !i ? 6 : i < 5 ? 3 : i >= n - son ? 12 / son : 3; a.style.setProperty('--st', t); a.style.setProperty('--sp', p); a.style.setProperty('--o', i); a.setAttribute('data-vt-ad', ilk(a.getAttribute('data-label') || etiket(a))); a.setAttribute('data-vs', !i && n > 5 ? 'b' : p > 5 ? 'g' : p > 3 ? 'y' : 'k'); }); };

  /* ---- bilgisayar ve televizyondaki kapalı menü: telefon yan çevrilince solda duran beş ikon ve altta harf, aynı sırayla. Blogger telefonun menüsünü geniş ekrana göndermediği için burada kurulur ---- */
  const cizgi = (...P) => { const N = 'http://www.w3.org/2000/svg', s = D.createElementNS(N, 'svg'), g = D.createElementNS(N, 'g'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'line'); s.setAttribute('aria-hidden', 'true'); for (const [d, c, t] of P) { const p = D.createElementNS(N, 'path'); p.setAttribute('d', d); if (c) p.setAttribute('class', 'c'); if (t) p.setAttribute('transform', t); g.append(p); } s.append(g); return s; };
  function kisaMenu() {
    const H = $('.mainH'), of = $('#offNav'); if ($('.mobM')) { $('.vt-rl')?.remove(); K.removeAttribute('data-vt-rl'); return; } if (!H || !of || $('.vt-rl') || !D.body.matches('.onHm,.onMt,.onIt,.onPg,.onEr')) return; const kr = (x) => `M${x[0] - 3.674} ${x[1]}a3.674 3.674 0 1 0 7.348 0a3.674 3.674 0 1 0-7.348 0Z`, bas = (...s) => () => s.map((x) => $(x)).find(Boolean)?.click(), ad = (a, onclick, ...i) => el('button', { type: 'button', 'aria-label': a, title: a, onclick }, ...i), it = D.body.matches('.onIt:not(.onPg)');
    const mn = ad('Menü', () => of.click(), cizgi([kr([17.326, 6.674])], [kr([6.674, 6.674]), 1], [kr([17.326, 17.262]), 1], [kr([6.674, 17.262])]));
    H.append(el('nav', { class: 'vt-rl', 'aria-label': 'Kısa menü' }, el('a', { href: '/', 'aria-label': 'Ana sayfa', title: 'Ana sayfa', ...(evde() ? { 'aria-current': 'page' } : {}) }, cizgi(['M9.02 2.84004L3.63 7.04004C2.73 7.74004 2 9.23004 2 10.36V17.77C2 20.09 3.89 21.99 6.21 21.99H17.79C20.11 21.99 22 20.09 22 17.78V10.5C22 9.29004 21.19 7.74004 20.2 7.05004L14.02 2.72004C12.62 1.74004 10.37 1.79004 9.02 2.84004Z'], ['M12 17.99V14.99', 1])),
      ad('Ara', bas('#pillSearchTrigger', '.tSrch'), cizgi(['M2 11.362a9.362 9.362 0 1 0 18.724 0a9.362 9.362 0 1 0-18.724 0Z'], ['M22 22L19.933 19.933', 1])), mn,
      ad('Gece modu', bas('#forAppearance'), cizgi(['M183.72453,170.371a10.4306,10.4306,0,0,1-.8987,3.793,11.19849,11.19849,0,0,1-5.73738,5.72881,10.43255,10.43255,0,0,1-3.77582.89138,1.99388,1.99388,0,0,0-1.52447,3.18176,10.82936,10.82936,0,1,0,15.118-15.11819A1.99364,1.99364,0,0,0,183.72453,170.371Z', 0, 'translate(-169.3959 -166.45548)'])),
      it ? ad('Yorumlar', () => (window.plusPanel?.ac ? window.plusPanel.ac() : $('.pIc a.cmnt')?.click()), cizgi(['M22 10V13C22 17 20 19 16 19H15.5C15.19 19 14.89 19.15 14.7 19.4L13.2 21.4C12.54 22.28 11.46 22.28 10.8 21.4L9.3 19.4C9.14 19.18 8.77 19 8.5 19H8C4 19 2 18 2 13V8C2 4 4 2 8 2H14'], ['M19.5 7C20.8807 7 22 5.88071 22 4.5C22 3.11929 20.8807 2 19.5 2C18.1193 2 17 3.11929 17 4.5C17 5.88071 18.1193 7 19.5 7Z', 1])) : ad('Yukarı', () => scrollTo({ top: 0, behavior: yum() }), cizgi(['M12 21C5.506 21 2.957 20.539 2.544 18.203C2.13 15.868 4.774 11.477 5.588 10.028C8.313 5.184 10.164 3 12 3S15.687 5.184 18.412 10.028C19.226 11.477 21.87 15.868 21.456 18.203C21.044 20.539 18.494 21 12 21Z']))));
    K.setAttribute('data-vt-rl', ''); /* menü açılınca şerit yerini menüye bırakır; klavyeyle gelindiyse odak da geçer */ of.addEventListener('change', () => { const o = D.activeElement; if (o === D.body || H.contains(o)) (of.checked ? $('.headL .tNav', H) : mn)?.focus({ preventScroll: true }); });
    /* öteki sayfalardan harfe basılınca ana sayfaya #profil ile gelinir: telefonda pencereyi tema-1.js açar, burada kısa menü */
    const prof = () => setTimeout(() => { const k = $('#forProfile'); if (!k || location.hash !== '#profil') return; history.replaceState(history.state, '', location.pathname + location.search); if (!k.checked) k.click(); }, 60);
    if (evde() && location.hash === '#profil') D.readyState === 'loading' ? D.addEventListener('DOMContentLoaded', prof, { once: true }) : prof();
  }

  /* yazıdan ana sayfaya Geri: tarayıcı yeri raflar kurulmadan önce buluyor, raflar gelince sayfa aşağı kayıyordu. Yer her geçmiş kaydı için ayrı saklanır; okur bu arada kendisi kaydırdıysa dokunulmaz */
  let dokundu = 0; const kayitNo = () => window.navigation?.currentEntry?.key || '', yerler = () => { try { return JSON.parse(sessionStorage.getItem('pn4-yer') || '{}') || {}; } catch { return {}; } };
  for (const t of ['touchstart', 'wheel', 'keydown', 'pointerdown']) addEventListener(t, () => { dokundu = 1; }, { passive: true, capture: true });
  addEventListener('pagehide', () => { const a = kayitNo(); if (!VT || !a || !evde()) return; try { sessionStorage.setItem('pn4-yer', JSON.stringify(Object.fromEntries([...Object.entries(yerler()).filter(([k]) => k !== a).slice(-7), [a, Math.round(scrollY)]]))); } catch { /* depolama kapalı */ } });
  const yerineDon = () => { const y = +yerler()[kayitNo()]; if (!dokundu && y > 0 && Math.abs(scrollY - y) > 8) scrollTo({ top: y, behavior: 'instant' }); };

  /* iskelet .mainB görülür görülmez kurulur (boyu baştan bellidir), içi kartlar okununca dolar */
  /* yazının medya kutusunu temanın betiği sonradan kurar: gelene kadar yeri boş tutulur, medyası olmayan yazıda ayrılmaz ya da bırakılır */
  let yer = 0; const yerBirak = () => { yer = 2; K.removeAttribute('data-vt-md'); };
  function yerAyir() {
    if (yer > 1) return; if ($('.post-auto-tabs')) return yerBirak(); if (D.readyState !== 'loading' && !$('#postBody :is(img,iframe,video)')) return yerBirak(); if (yer || !$('meta[property="og:image"][content]')) return;
    yer = 1; K.setAttribute('data-vt-md', ''); const son = () => setTimeout(yerBirak, 1500); D.readyState === 'complete' ? son() : addEventListener('load', son, { once: true }); setTimeout(yerBirak, 8000);
  }
  function tvKur() {
    if (!VT) return; kisaMenu(); const m = $('.mainB'); if (!m) return; const ev = evde(), et = ETK(), liste = D.body.classList.contains('onMt');
    if ((ev || liste) && !$('.vt-kn')) {
      m.before(el('nav', { class: 'vt-kn', 'aria-label': 'Kanallar' }, el('div', {}))); m.before(el('span', { class: 'vt-ses', role: 'status' })); K.setAttribute('data-vt-kn', ''); const l = (oku4('pn4-kn') || '').split('|').filter(Boolean); if (l.length) kanalYaz(l.map((x) => [x]));
      if (ev || et) m.before(el('section', { class: 'vt-sn', 'aria-label': 'Öne çıkan yazılar' })); if (ev) m.append(devam(), el('section', { class: 'vt-iz' }));
    }
    if (D.body.matches('.onIt:not(.onPg)')) yerAyir();
    if (D.body.matches('.onIt:not(.onPg)') && !$('.vt-si')) { const s = el('section', { class: 'vt-si', 'aria-labelledby': 'vt-si', hidden: '' }), y = $('#Blog01', m); y ? y.after(s) : m.append(s); }
    if (!BAS && (ev || et) && (D.readyState !== 'loading' || $('#Blog01>.blogP')?.nextElementSibling || $('#LinkList07'))) { const F = ev && $('#FeaturedPost01 .itemFt>article'), f = F && kayit(F), A = $$('#Blog01>.blogP>.ntry:not(.ps)').map(kayit); if (f) f.sabit = 1; const L = tekil([f, ...A]); if (L.length) { BAS = L; if (ev && L.length > 1 && !KM) { $('.vt-sn').setAttribute('data-bek', ''); setTimeout(beklet, 2500); } if (!KN) sahne(ev && !KM ? L.slice(0, 1) : L); } else if (D.readyState !== 'loading') $('.vt-sn')?.remove(); }
    tarihle(); okuma(); siradaki();
  }

  const selam = () => { const h = new Date().getHours(); return h < 4 ? 'İyi uykular' : h < 12 ? 'Günaydın' : h < 17 ? 'İyi günler' : h < 22 ? 'İyi akşamlar' : 'İyi geceler'; };
  /* temanın kumanda betiği aynı tuşta kutuya kendisi de basabiliyor: basmadıysa biz basarız (iki kez basılırsa pencere açılıp kapanıyordu) */
  const tus = (e) => { let son = 0; e.tabIndex = 0; e.setAttribute('role', 'button'); e.addEventListener('click', () => { son = performance.now(); }); e.addEventListener('keydown', (o) => { if (o.repeat || (o.key !== 'Enter' && o.key !== ' ')) return; o.preventDefault(); setTimeout(() => { if (son < o.timeStamp) e.click(); }, 40); }); return e; };
  function ekler() {
    for (const u of $$('.onIt #postBody ul:not([data-pn-li],ul ul,ol ul,dialog *)')) if (!u.className) u.setAttribute('data-pn-li', ''); const m = $('.mainB'); if (m && D.body.classList.contains('onHm') && !$('.pn-bant')) bant(m); const km = $('.pn-bant'); if (km && !$('.pn-selam')) { const t = new Date(), s = t.getHours(); km.append(el('button', { type: 'button', 'aria-label': 'İpuçları', 'aria-haspopup': 'dialog', class: 'pn pn-selam' + (s < 6 || s > 18 ? ' gece' : ''), onclick: (e) => { const ip = window.plusTema?.ipuclari; ip ? ip(!e.detail) : window.TVNav?.api?.help?.(); } }, el('b', {}, selam()), el('span', {}, t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: innerWidth < 400 ? 'short' : 'long' })))); } /* temanın kendi selam sınıfı verilmez: o, tuş listesini açıyor */
    if (m && D.readyState !== 'loading' && D.body.classList.contains('onHm') && !$('.pn-site')) m.append(siteler());
    /* açıklama kutusu profil kartıdır: sahibinin Sayfa Düzeni'nde yazdığı başlık ve açıklama olduğu gibi durur, üstüne blogun adı, altına takip düğmesi gelir */
    const p = $('#Image21 .abtT'); if (p && !$('.pn-pa', p)) { const t = $('.abtFollowBtn[href]', p), y = $('.tl', p), c = $('.abtCaption', p), s = el('div', { class: 'pn-yr' }); p.prepend(el('b', { class: 'pn-pa' }, SAHIP), s);
      if (y?.textContent.trim() || c?.textContent.trim()) s.append(cizgi(['M12 13.43a3.12 3.12 0 1 0 0-6.24 3.12 3.12 0 0 0 0 6.24Z', 1], ['M3.62 8.49c1.97-8.66 14.8-8.65 16.76.01 1.15 5.08-2.01 9.38-4.78 12.04a5.193 5.193 0 0 1-7.21 0c-2.76-2.66-5.92-6.97-4.77-12.05Z']), ...[y, c].filter((x) => x?.textContent.trim()));
      if (t) { t.append(cizgi(['M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z', 0, 'translate(-2 0)'], ['M1.41 22c0-3.87 3.85-7 8.59-7 .96 0 1.89.13 2.76.37'], ['M18 14.5v7M14.5 18h7', 1]), el('span', { class: 'pn-tk' }, 'Takip et')); t.removeAttribute('title'); p.after(t); } }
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
    if (!TV) return; kopru(); for (const b of $$('.pms-fs-btn:not([data-pn-tam])')) { const v = /^Kayan/.test(b.getAttribute('aria-label') || '') && !$('.pms-poster.is-a', b.parentNode) /* ses küçük pencerede çalar */; b.setAttribute('data-pn-tam', v ? 'v' : ''); if (v) { b.setAttribute('aria-label', 'Tam ekranda izle'); b.title = 'Tam ekranda izle'; b.replaceChildren(svg(...BUYU)); } }
    const m = D.getElementById('fsMediaModal'), k = m && $('.fsBottomBar .fsClose', m); if (!k) return; if (tamda()?.matches('#fsMediaModal.is-floating,.is-floating .fsVideoWrapper')) cik();
    if (!$('.pn-tam', m)) { k.before(el('button', { type: 'button', class: 'pn-tam', onclick: (e) => { e.stopPropagation(); tamEkran(m).then(tamYaz); } }, svg(...BUYU), el('span', {}, 'Tam ekran'))); k.addEventListener('click', () => { if (tamda()) cik(); }, true); for (const [s, ad] of Object.entries(KISA)) $('.' + s, m)?.setAttribute('data-ad', ad); }
    const v = $('.fsVideoWrapper', m), tur = !v ? 'r' : v.matches(SES) ? 's' : 'v'; if (m.dataset.pnTur !== tur) m.dataset.pnTur = tur; const c = $('.fsCounter', m), bv = c && [...c.children].find((x) => x.textContent === 'Blogger Video'); if (bv) bv.textContent = 'Video'; const no = c?.firstElementChild?.textContent.replace(/[\s•]+$/, ''); if (no && c.dataset.pnNo !== no) c.dataset.pnNo = no; const tek = /^\s*1 \/ 1\b/.test(c?.textContent || ''); if (c && c.hasAttribute('data-pn-tek') !== tek) c.toggleAttribute('data-pn-tek', tek);
  }
  /* temanın düğmesi videoyu küçük pencerede açıyor: aynı basışta büyük pencere istenir, oynatıcı kurulunca tam ekrana geçilir (tarayıcı bunu yalnız basışın hemen ardından kabul eder) */
  D.addEventListener('click', (e) => { if (!e.target.closest?.('.pms-fs-btn[data-pn-tam=v]') || typeof window.openMediaModal !== 'function') return; const as = window.openMediaModal, geri = () => { if (window.openMediaModal === yeni) window.openMediaModal = as; }, yeni = function (a, b, c, o) { geri(); if (as.pnK) return as.call(this, a, b, c, { ...o, isFloating: false }); $('#fsMediaModal.is-floating .fsWideBtn', ust())?.click(); const s = as.call(this, a, b, c, { ...o, isFloating: false }); const m = pencere(); if (m) { izle(); tamEkran(m).then(tamYaz); } return s; }; window.openMediaModal = yeni; setTimeout(geri); }, true);
  /* tam ekrandaki videoda sağ/sol ok sayfaya geçmez: tema onu "öbür medya" sayıp oynatıcıyı baştan kuruyordu */
  addEventListener('keydown', (e) => { if (/^Arrow(Left|Right)$/.test(e.key) && tamda()?.matches('.fsVideoWrapper')) return e.stopImmediatePropagation(); const m = pencere(); if (!m || !$('.pn-tam', m) || e.ctrlKey || e.metaKey || e.altKey || !/^f$/i.test(e.key) || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || m.dataset.pnTur === 's') return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) tamEkran(m).then(tamYaz); }, true);

  /* ---- ortak tam ekran görüntüleyici (yandaki izle-1.js; Class ve Saved de onu kullanır). Temanın açtığı her resim, video ve ses onun ögesine çevrilir. Sayfa değişince de süren küçük pencere temanındır:
     görüntüleyicinin düğmesiyle ona geçilir, büyütünce geri gelinir. Dosya inmediyse ya da kaydı tanımıyorsa temanın kendi penceresi açılır. Geri tuşunu tema-1.js yönetir. */
  const DISARI = (m) => /^(linkcard|notebooklm|ycombinator|guilded|google-.*)$/.test(m.type || '') || !!m.isGuilded, OYNAR = (m) => !!(m.videoId || m.videoSrc || m.videoIframeSrc || m.audioSrc || m.isAudio || m.tiktokId || m.instagramUrl || m.facebookUrl);
  const RKOK = (u) => String(u || '').replace(/=[a-z]{1,2}\d[^/]*$/i, '').replace(/\/[a-z]{1,2}\d+[^/]*(?=\/[^/]*$)/i, ''), IZK = (m) => (m.videoId ? 'y' + m.videoId : m.videoSrc || m.audioSrc || m.videoIframeSrc || (DISARI(m) && BAG(m)) || RKOK(m.imgSrc) || BAG(m)); /* resmin boyu adresin içindedir: aynı resmin iki boyu bir sayılır */
  const resmi = (m) => { const e = m.elem, r = e?.matches?.('img') ? e : e?.querySelector?.('img'); if (r?.offsetWidth) return r; const k = RKOK(m.imgSrc); return (k && $$('.pms-slide img,#postBody img,.insta-story-item img,.sldW img').find((x) => x.offsetWidth && RKOK(x.currentSrc || x.src) === k)) || null; };
  /* yazıya "google.com/search?q=https://…" diye yapışmış adres arama sayfasına değil, asıl yerine gider */
  const asil = (u) => { try { const x = new URL(u), q = /(^|\.)google\.[a-z.]+$/.test(x.hostname) && /^\/(search|url)$/.test(x.pathname) ? (x.searchParams.get('q') || x.searchParams.get('url') || '').trim() : ''; return /^https:\/\/\S+$/.test(q) ? new URL(q).href : u; } catch { return u; } };
  const BAG = (m) => asil(m.openUrl || m.cardUrl || ''), YTB = /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i;
  /* yazının kapağı bir YouTube videosunun kapağıysa o videonun numarası: aynı kanala giden bağlantı o videoyu oynatır */
  const kapakYt = () => { for (const e of $$('.pS img,#postBody img')) { const m = /(?:\/|_)([\w-]{11})-(?:HD|hqdefault|maxresdefault|sddefault)\.(?:jpe?g|webp)/i.exec(e.currentSrc || e.src) || /\/vi\/([\w-]{11})\//.exec(e.currentSrc || e.src); if (m) return m[1]; } return ''; };
  function izOge(m, b) {
    const a = m.elem?.closest?.('.sldW') && $('a[href]', m.elem), o = { m, ad: String(m.title || m.alt || '').trim() || b, alt: String(m.caption || '').trim(), dik: !!m.isShorts }; if (a && /^https?:/.test(a.href)) { o.git = a.href; o.gitAd = a.host === location.host ? 'Yazıya git' : 'Bağlantıyı aç'; }
    if (/^https?:/.test(BAG(m))) { o.git = BAG(m); o.gitAd = YTB.test(o.git) ? 'Kanalı aç' : 'Bağlantıyı aç'; }
    if (m.videoId && !/^\d+$/.test(m.videoId)) return { ...o, tur: 'youtube', yt: m.videoId }; if (m.audioSrc || (m.isAudio && m.videoSrc)) return { ...o, tur: 'ses', url: m.audioSrc || m.videoSrc, kucuk: m.imgSrc || '' }; if (m.videoSrc) return { ...o, tur: 'video', url: m.videoSrc, kucuk: m.imgSrc || '' };
    if (OYNAR(m)) { const u = m.videoIframeSrc || (m.instagramUrl ? m.instagramUrl.replace(/\/?$/, '/embed/') : ''); return u ? { ...o, tur: 'cerceve', url: u, dik: o.dik || !!(m.tiktokId || m.instagramUrl) } : null; }
    if (DISARI(m) || (!m.imgSrc && o.git)) { if (!o.git) return null; const yt = YTB.test(o.git) && kapakYt(); return yt ? { ...o, tur: 'youtube', yt } : { ...o, tur: 'ozel', kucuk: /favicon/i.test(m.thumbSrc) ? '' : m.thumbSrc || '', kur: (k) => { const h = new URL(o.git).host.replace(/^www\./, ''), a = o.ad === b ? h : o.ad, r = el('i', {}, cizgi(['M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7'], ['M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7']), m.thumbSrc ? el('img', { src: m.thumbSrc, alt: '', onload: (e) => e.target.classList.add('v'), onerror: (e) => e.target.remove() }) : ''); k.append(el('div', { class: 'pn-bk' }, r, el('b', {}, a), a.includes(h) ? '' : el('span', {}, h), el('a', { href: o.git, target: '_blank', rel: 'noopener noreferrer' }, 'Bağlantıyı aç'))); } }; }
    const r = resmi(m); return m.imgSrc ? { ...o, tur: 'resim', url: m.imgSrc, kucuk: r?.currentSrc || r?.src || '' } : null;
  }
  function goster(m, g, i, o) {
    const L0 = Array.isArray(g) && g.length ? g : $$('.pS,.post-body,#postBody').flatMap((e) => (Array.isArray(e._pmsMediaList) ? e._pmsMediaList : [])); m ||= L0[i] || L0[0]; if (!m || (DISARI(m) && !/^https?:/.test(BAG(m)))) return false;
    const av = OYNAR(m), k0 = IZK(m), S = new Set(), b = $('h1.pTtl')?.textContent.trim() || '', L = L0.filter((x) => { if (!x || (!OYNAR(x) && !DISARI(x) && x !== m && /img\.youtube\.com|ytimg\.com|\/s2\/favicons/i.test(x.imgSrc))) return false; const k = IZK(x); return !S.has(k) && S.add(k); }); if (!S.has(k0)) L.unshift(m);
    const C = L.map((x) => izOge(IZK(x) === k0 && m.elem ? m : x, b)).filter(Boolean), s = C.findIndex((x) => IZK(x.m) === k0); if (s < 0) return false;
    const now = (x) => D.dispatchEvent(new CustomEvent('pms-now', { detail: x || null })), kay = (j) => { const e = C[j]?.m.elem, w = e?.closest?.('.sldW'); if (w && typeof w._setActiveSlide === 'function') w._setActiveSlide([...w.querySelectorAll('.sldA')].indexOf(e), 1); };
    window.plusOnizle?.dur?.(); if (av) try { const d = ust(); if (d.querySelector('#fsMediaModal.is-floating')) d.defaultView.closeMediaModal?.(true); } catch { /* küçük pencere yok */ }
    const ok = window.plusIzle.ac(C, s, { kaynak: (j) => C[j] && resmi(C[j].m), basla: o?.currentTime || 0, degisince: (j) => { kay(j); now(C[j] && OYNAR(C[j].m) && C[j].m); }, kapaninca: (j) => { now(); kay(j); }, kayanaGec: (x, z) => { const O = L.filter(OYNAR), v = OYNAR(x.m) || !x.yt ? x.m : { ...x.m, type: 'youtube', videoId: x.yt } /* kanal bağlantısı: küçük pencerede de kapağın videosu oynar */; if (v !== x.m) O.push(v); window.openMediaModal(v, O, O.indexOf(v), { isFloating: true, currentTime: z?.zaman || 0, isPaused: z?.oynuyor === false }); } }); if (ok && av) now(m); return !!ok;
  }
  /* temanın işlevi sonradan yeniden sarılabilir (sayfa kabuğu): en dışta köprü durur */
  function kopru() { const as = window.openMediaModal; if (typeof as !== 'function' || as.pnB || !window.plusIzle) return; const y = function (m, g, i, o) { const a = i && typeof i === 'object' && !o; try { if (!(a ? i : o)?.isFloating && goster(m, g, a ? undefined : i, a ? i : o)) return undefined; } catch (h) { console.warn('görüntüleyici:', h); } return as.apply(this, arguments); }; y.pnK = y.pnB = y.__nsUnified = 1; window.openMediaModal = y; }
  /* temanın küçük penceresini büyütünce görüntüleyici kaldığı saniyeden açılır */
  const buyut = (e) => {
    const c = e.target.closest?.('#fsMediaModal.is-floating .fsModalContent'); if (!c || !window.plusIzle || !window.openMediaModal?.pnK || e.target.closest('.fsFloatClose')) return; const b = e.target.closest('.fsFloatExpand,.fsWideBtn'); if (!b && (e.type === 'touchend' || c._fsDragged || e.target.closest('a,button,input,video,audio'))) return;
    let st = null; for (const d of ['sessionStorage', 'localStorage']) try { st ||= JSON.parse(window[d].getItem('PLUS_FLOATING_MEDIA')); } catch { /* depolama kapalı */ } if (!st?.media || !OYNAR(st.media)) return; const v = $('video,audio', c), z = v ? v.currentTime : (+st.currentTime || 0) + (st.isPaused ? 0 : Math.max(0, Date.now() - st.ts) / 1000);
    e.preventDefault(); e.stopImmediatePropagation(); window.closeMediaModal?.(true); window.openMediaModal(st.media, st.gallery, st.index, { currentTime: z });
  };
  D.addEventListener('click', buyut, true); D.addEventListener('touchend', buyut, { capture: true, passive: false });
  if (TV && stil?.href) { const yukle = () => D.head.append(el('script', { src: stil.href.replace(/blog-4\.css.*$/, 'izle-1.js'), async: '', onload: kopru }), el('script', { src: stil.href.replace(/blog-4\.css.*$/, 'gez-1.js'), async: '' })); D.body?.classList.contains('onHm') && D.readyState !== 'complete' ? addEventListener('load', yukle, { once: true }) : yukle(); }

  /* Yorumlar panelde açılır; temanın eski penceresi hiç gösterilmez (ev-pencere.css). Panel yolda ise "açılıyor" denir, gelince kendisi açar; hiç gelmezse kutunun işareti kalkar (yoksa sayfa kaydırılamıyordu). */
  let yrmSaat = 0; const yrmNot = (m) => { let n = $('.pn-not'); if (!m) { n?.remove(); return; } if (!n) D.body.append(n = el('div', { class: 'pn-not', role: 'status' })); n.textContent = m; };
  const yrmBak = () => { const k = D.getElementById('forComments'), bizde = () => Object.hasOwn(k, 'checked'); if (!k || yrmSaat || bizde() || !k.checked) return; const t0 = Date.now(); yrmNot('Yorumlar açılıyor…');
    yrmSaat = setInterval(() => { if (bizde() || !k.checked) yrmNot(''); else if (Date.now() - t0 < 12000) return; else { k.checked = false; k.dispatchEvent(new Event('change', { bubbles: true })); yrmNot('Yorumlar açılamadı. Bağlantını denetleyip sayfayı yenile.'); setTimeout(yrmNot, 6000, ''); } clearInterval(yrmSaat); yrmSaat = 0; }, 200); };
  for (const x of ['change', 'click']) D.addEventListener(x, () => setTimeout(yrmBak, 60), true); addEventListener('load', () => setTimeout(yrmBak, 1500));

  /* ---- ok tuşları ve kumandayla gezinme: işi yandaki gez-1.js yapar (Class ve Saved de onu kullanır). Temanın kumanda betiği kartın her bağlantısında ayrı duruyor, rafın sonunda üst çubuğa sıçrıyordu ---- */
  const YONT = { ArrowRight: 'sag', ArrowLeft: 'sol', ArrowUp: 'yukari', ArrowDown: 'asagi' }, KUMANDA = /TV|Tizen|Web0S|AFT|BRAVIA|CrKey/i.test(navigator.userAgent), YAZILIR = (e) => !!e?.matches?.('textarea,select,[contenteditable=""],[contenteditable=true],input:not([type=checkbox],[type=button],[type=submit],[type=reset])');
  const PNC = '.ctxSh,.shBri,.qeL,#advSearchModal.is-open .adv-card,#ContactForm2.cf-spotlight,.tv-nav-hud.on .in,dialog[open]', dar = matchMedia('(max-width:896px)');
  /* en üstteki açık pencere: ortası gerçekten görünen */
  const ustPen = () => { let u = null; if (dar.matches && $('#offNav')?.checked) u = $('.mainL'); for (const e of $$(PNC)) { const r = e.getBoundingClientRect(); if (r.width < 40 || r.height < 40 || r.top > innerHeight - 40 || r.bottom < 40 || getComputedStyle(e).visibility === 'hidden') continue; const x = D.elementFromPoint(r.left + r.width / 2, Math.max(2, Math.min(innerHeight - 2, r.top + Math.min(r.height / 2, 60)))); if (x && e.contains(x)) u = e; } return u; };
  const odaklar = (k) => $$('a[href],button:not([disabled]),input:not([disabled],[type=hidden]),select,textarea,iframe,summary,[tabindex]', k).filter((e) => e.tabIndex >= 0 && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  const yorumda = () => !!window.plusPanel?.kok?.querySelector?.('dialog[open]'); /* yorum paneli kendi köküne açılır: tuşlar onundur */
  let acan = null, penOnce = null; const penBak = () => { const u = ustPen(); if (penOnce && !u && acan?.isConnected && window.plusGez?.klavyede()) { const a = D.activeElement; if (!a || a === D.body || penOnce.contains(a)) acan.focus({ preventScroll: true }); } if (!u) acan = null; penOnce = u; };
  addEventListener('keydown', (e) => {
    if (e.isComposing || yorumda() || window.plusIzle?.acik?.() && !window.plusIzle.kayan()) return; const a = D.activeElement, u = ustPen(); if (!u && a && a !== D.body) acan = a; setTimeout(penBak, 120); setTimeout(penBak, 500);
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      for (const t of $$('article>.pThmb>a.thmb:not([tabindex])')) if (t.closest('article').querySelector('.pTtl a[href]')) t.tabIndex = -1; /* kart Tab ile bir kez seçilir: adı seçilince çerçeve kapaktadır */
      if (!u || u.matches('dialog')) return; const L = odaklar(u), i = L.indexOf(a); if (L.length && (i < 0 || i === (e.shiftKey ? 0 : L.length - 1))) { e.preventDefault(); L[i < 0 && !e.shiftKey ? 0 : e.shiftKey ? L.length - 1 : 0].focus({ focusVisible: true }); } return; /* açık pencerede Tab arkaya kaçmaz */
    }
    const y = YONT[e.key], h = e.target; if (!y || !window.plusGez || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented || YAZILIR(a) || YAZILIR(h) || h.closest?.('#comment-blogger,.btt-search-wrap,#advSearchModal,.btt-native-panel,video,audio,[role=tablist]')) return;
    if ((y === 'sag' || y === 'sol') && (h.closest?.('.post-media-slider,#ntfSlider,.insta-story-container,#fsMediaModal,.sldW') || $('.post-media-slider:hover,#ntfSlider:hover,.insta-story-container:hover'))) return;
    if (!window.plusGez.klavyede() && !KUMANDA) return; /* fareyle gezen okurda oklar sayfayı kaydırır */
    e.preventDefault(); e.stopImmediatePropagation(); D.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' })); window.plusGez.git(y, { kok: u || D.body }); /* boş tuş: temanın betiği de "klavyede" sayar, seçileni bilir */
  }, true);

  /* ---- içi başka sayfa olan pencereler (Feed, İletişim): parmak hareketi çerçevede kaldığı için pencere büyümüyordu. Tam ekran olana kadar çerçevenin üstünde saydam bir kat durur:
     yukarı kaydırınca ya da dokununca pencere tam ekran olur, kat kalkar ---- */
  const kat = (el_, f) => { if (!f || f.pnKat) return; f.pnKat = 1; const k = el('div', { class: 'pn-ort', 'aria-hidden': 'true' }); f.parentNode.insertBefore(k, f.nextSibling); k.addEventListener('click', () => (el_.plusCek ? el_.plusCek.buyut() : k.remove())); /* sürükleme betiği gelmediyse kat kalkar, pencere kullanılır */ };
  const tamDugme = (e, sinif) => { const b = el('button', { type: 'button', class: sinif, title: 'Tam ekran', 'aria-label': 'Tam ekran yap', onclick: () => { const c = e.plusCek; if (!c) e.classList.toggle('tam'); else if (c.tam()) c.kucult(); else c.buyut(); } }, cizgi(['M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7'])); return b; };

  /* ---- Feed: akış, sayfadan çıkmadan alttan açılan pencerede. Adres ve kaynak temadaki #FreeroamModal öğesinden okunur ---- */
  window.__freeroamModalReady = true; /* 30 Aralık temasındaki eski betik çalışmasın: işi burada */
  const FY = "a.rss-credit,a[href='#Freeroam' i]"; let FP = null;
  const fRenk = () => { try { const t = window.__bttReadContactTheme?.(); if (t) return t; } catch { /* temanın işlevi yok */ } const k = !K.classList.contains('lgT'); return { theme: k ? 'dark' : 'light', accent: getComputedStyle(K).getPropertyValue('--ac').trim(), bg: k ? '#1e1e1e' : '#ffffff', customTheme: false }; };
  const fAdres = (gom) => { const b = FP.taban, u = new URL(b, location.href), t = fRenk(); for (const [k, v] of [['source', FP.kaynak], ['theme', t.theme], ['accent', t.accent], ['bg', t.bg], ['thS', t.customTheme ? '1' : '0'], ...(gom ? [['embed', '1']] : [])]) u.searchParams.set(k, v); return u.href; };
  const fHaber = () => { const t = fRenk(), w = FP?.f.contentWindow; if (w && FP.yuklu) for (const type of ['topicroom_theme_sync', 'freeroam_theme_sync']) try { w.postMessage({ type, theme: t.theme, accent: t.accent, bg: t.bg, customTheme: t.customTheme }, '*'); } catch { /* çerçeve gitti */ } }; /* yalnız renk bilgisi */
  function feedKur() {
    if (FP) return FP; const m = $('#FreeroamModal'); if (!m || !window.HTMLDialogElement?.prototype.showModal) return null; const taban = m.getAttribute(m.getAttribute('data-use-github') === '1' ? 'data-github-url' : 'data-apps-url') || ''; if (!/^https:\/\//.test(taban)) return null;
    const f = el('iframe', { class: 'pn-fdF', title: 'Feed', allow: 'clipboard-write' }), tut = el('div', { class: 'ctxGrip' }, el('i')), yeni = el('a', { class: 'pn-fdB', target: '_blank', rel: 'noopener noreferrer', title: 'Yeni sekmede aç', 'aria-label': 'Yeni sekmede aç' }, cizgi(['M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'], ['M15 3h6v6M10 14L21 3'])), not = el('p', { class: 'pn-fdN', role: 'status' }, 'Akış açılıyor…'), d = el('dialog', { id: 'plusFeed', class: 'pn-fd', 'aria-label': 'Feed' });
    d.append(tut, el('div', { class: 'pn-fdU pt-ust' }, el('b', {}, 'Feed'), yeni, tamDugme(d, 'pn-fdB pn-fdT'), el('button', { type: 'button', class: 'pn-fdB', title: 'Kapat (Esc)', 'aria-label': 'Kapat', onclick: () => feed.kapat() }, cizgi(['M19 5L5 19M5 5l14 14']))), el('div', { class: 'pn-fdG' }, not, f));
    m.remove(); $('#frBackdrop')?.remove(); D.body.append(d); FP = { d, f, yeni, not, taban, kaynak: m.getAttribute('data-source') || (K.dataset.plus4 === 'ali' ? 'ali' : 'negron'), yuklu: false }; kat(d, f);
    f.addEventListener('load', () => { if (!f.src || /^about:/.test(f.src)) return; FP.yuklu = true; clearTimeout(FP.z); not.hidden = true; fHaber(); }); d.addEventListener('click', (e) => { if (e.target === d) feed.kapat(); }); d.addEventListener('cancel', (e) => { e.preventDefault(); feed.kapat(); });
    d.addEventListener('close', () => { K.classList.remove('pn-fdK'); d.plusCek?.birak(); d.style.translate = ''; }); new MutationObserver(fHaber).observe(K, { attributes: true, attributeFilter: ['class'] });
    addEventListener('message', (e) => { const t = e.data?.type; if (t !== 'freeroam_fullscreen_toggle' && t !== 'freeroam_widget_ready') return; let w = e.source, ic = false; for (let i = 0; w && i < 6; i++) { if (w === f.contentWindow) { ic = true; break; } if (w === w.parent) break; w = w.parent; } if (!ic) return; /* yalnız kendi çerçevemiz */ if (t === 'freeroam_widget_ready') fHaber(); else d.plusCek && (d.plusCek.tam() ? d.plusCek.kucult() : d.plusCek.buyut()); });
    return FP;
  }
  const feed = window.plusFeed = {
    ac() { if (!feedKur()) return false; const { d, f, yeni, not } = FP; if (d.open) return true; yeni.href = fAdres(false); if (!FP.yuklu) { not.hidden = false; not.textContent = 'Akış açılıyor…'; clearTimeout(FP.z); FP.z = setTimeout(() => { if (!FP.yuklu) not.textContent = 'Akış gelmedi. Bağlantını denetle ya da yukarıdan yeni sekmede aç.'; }, 15000); f.src = fAdres(true); } else fHaber();
      if (!d.plusCek && window.plusCek) window.plusCek(d, { tut: $('.ctxGrip', d), bas: '.ctxGrip,.pn-fdU', kapat: () => feed.kapat(), uygun: () => d.open }); K.classList.add('pn-fdK'); d.showModal(); dispatchEvent(new Event('plus:pencere')); return true; },
    kapat() { if (FP?.d.open) FP.d.close(); }, acik: () => !!FP?.d.open,
  };
  addEventListener('click', (e) => { const a = e.target.closest?.(FY); if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || !feed.ac()) return; e.preventDefault(); e.stopImmediatePropagation(); }, true);

  /* temanın sürükleme betiği basışı pencereye bağladığı için tutamaca tıklamak tutamaca ulaşmıyordu: aynı yerde bırakılan basış pencereyi büyütür, küçültür */
  let basY = 0; addEventListener('pointerdown', (e) => { basY = e.clientY; }, true);
  addEventListener('click', (e) => { const p = e.target, c = p?.plusCek, g = c && $(':scope>.ctxGrip', p); if (!g || !e.isTrusted || Math.abs(e.clientY - basY) > 6) return; const r = g.getBoundingClientRect(); if (r.height && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { if (c.tam()) c.kucult(); else c.buyut(); } }, true);

  /* Ctrl F de blogun kendi aramasını açar (Ctrl K gibi); pencere açıkken tarayıcınındır */
  addEventListener('keydown', (e) => { if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || !/^f$/i.test(e.key) || e.defaultPrevented || !window.openAdvSearch || yorumda() || $('.pi-acik,dialog[open],#advSearchModal.is-open')) return; e.preventDefault(); window.openAdvSearch(); }, true);

  /* 30 Aralık temasının <body> sonundaki düzeltme stili artık ev-oda.css'te. Yeni stil geldiyse eskisi kapatılır (o katman bizimkini ezer) */
  const eskiOda = () => { const s = D.getElementById('freeroam-blogger-fixes'); if (s && s.media !== 'not all' && getComputedStyle(K).getPropertyValue('--pn-oda').trim()) s.media = 'not all'; };
  const iletisim = () => { const c = $('#ContactForm2'), b = c && $('.cf-blogger-bottom-bar', c); if (!b) return; kat(c, $('#bttContactWidgetIframe', c)); if (!$('.pn-ilT,.cf-bh-expand', b)) $('.cf-bh-close', b)?.before(tamDugme(c, 'pn-ilT')); };

  /* alt menünün adları tema çevirisi gelene kadar İngilizce görünüyordu: okunurken Türkçeye çevrilir */
  const AD = { Home: 'Ana sayfa', Search: 'Ara', Menu: 'Menü', Mode: 'Gece modu', Top: 'Yukarı', Comments: 'Yorumlar' };
  const adlar = () => { for (const e of $$('.mobM li>span[role=button]:not([tabindex])')) e.tabIndex = 0; /* bulunulan sayfa da seçilebilir */ if (!/^tr/i.test(K.lang || 'tr')) return; for (const e of $$('.mobM .mobC li>[data-text]')) { const y = AD[e.getAttribute('data-text')]; if (y) { e.setAttribute('data-text', y); if (AD[e.getAttribute('aria-label')]) e.setAttribute('aria-label', y); } } };
  /* orta bölüm baştan sona okununca aşağıdaki kutular da görünür (bkz. ev-ilk.css) */
  const tam = () => { if (!K.hasAttribute('data-pn-tam') && (D.readyState !== 'loading' || $('.mainF'))) K.setAttribute('data-pn-tam', ''); };

  /* bağlantı sayfanın ortasında koparsa gelen kutular gizli kalmasın: 4 sn hiçbir şey gelmezse hepsi gösterilir */
  let son = 0; const sayac = () => { clearTimeout(son); if (!K.hasAttribute('data-pn-tam')) son = setTimeout(() => K.setAttribute('data-pn-tam', ''), 4000); };

  let bekle = 0; const hemen = () => { if (D.body) try { eskiOda(); vitrin(); tvKur(); ekler(); iletisim(); zemin(); isle(); izle(); akis(); reklam(); adlar(); if (D.readyState !== 'loading') onar(); } finally { tam(); sayac(); } }; /* bir parça beklenmedik çıksa da sayfa gizli kalmaz */
  new MutationObserver(() => { if (D.readyState === 'loading') return hemen(); if (!bekle) bekle = requestAnimationFrame(() => { bekle = 0; hemen(); }); }).observe(K, { childList: true, subtree: true });
  D.addEventListener('DOMContentLoaded', hemen); addEventListener('load', hemen);
  if (D.body) hemen(); /* dosya geç geldiyse sayfa zaten okunmuş olabilir */
  }
})();
