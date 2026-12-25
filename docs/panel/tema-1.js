/* Plus teması (Blogger) — arama, yatay menü. Panelin betiği yalnız Plus UI temasında yükler; sitelere ayrıca bir şey eklenmez.
   Kurallar: temanın kendi kimlikleri, düğmeleri ve işlevleri (oyun kolu, klavye) çalışmayı sürdürür; buradan çıkan her metin düz metindir;
   bütün kutular etiket kutuları gibidir (4px köşe, düz dolgu, görünür kenar yok). Bir bölüm bozulursa yalnız o bölüm durur, tema eskisi gibi kalır. */
(() => {
  'use strict';
  const D = document, K = D.documentElement, W = window; if (W.plusTema) return; W.plusTema = { surum: 1 };
  const $ = (s, k = D) => k.querySelector(s), $$ = (s, k = D) => [...k.querySelectorAll(s)];
  const h = (ad, oz = {}, ...ic) => { const e = D.createElement(ad); for (const [a, v] of Object.entries(oz)) { if (v == null || v === false) continue; if (typeof v === 'function') e.addEventListener(a, v); else if (a in e && !/^(aria-|data-|for$)/.test(a)) e[a] = v; else e.setAttribute(a, v); } e.append(...ic.flat().filter((x) => x != null && x !== false)); return e; };
  const YOL = { x: 'M6 6l12 12M18 6L6 18', ara: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.200 16.200L20.500 20.500', yazi: 'M7 3.500h7l4.500 4.500v11a1.500 1.500 0 0 1-1.500 1.500H7A1.500 1.500 0 0 1 5.500 19V5A1.500 1.500 0 0 1 7 3.500zM14 3.500V8h4.500M9 12.500h6M9 16h4', git: 'M7 17L17 7M9 7h8v8' };
  const ikon = (ad) => { const N = 'http://www.w3.org/2000/svg', s = D.createElementNS(N, 'svg'), p = D.createElementNS(N, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'pt-i'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', YOL[ad]); s.append(p); return s; };
  const kucult = (s) => String(s).toLocaleLowerCase('tr').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');
  const bolum = (ad, is) => { try { is(); } catch (e) { console.warn('plus teması: ' + ad, e); } };
  const ana = () => /^\/(index\.html)?$/.test(location.pathname) && !/[?&]q=/.test(location.search);

  /* ---------- yatay telefonda sol menü: bulunulan yer belli, altta profil ---------- */
  bolum('menü', () => {
    const ul = $('.mobM .mobC ul'); if (!ul || $('.pt-li', ul)) return;
    const ad = ($('.headN,.headTtl,.Header .headT,header h1,header h2')?.textContent || D.querySelector('meta[property="og:site_name"]')?.content || D.title || 'P').trim(), harf = ad.split(/\s+/).slice(0, 2).map((x) => [...x][0]).join('').toLocaleUpperCase('tr');
    const prf = h('li', { className: 'pt-li pt-prf' }, h('button', { type: 'button', 'aria-label': 'Yazarlar', title: 'Yazarlar', textContent: harf, click: () => { const k = $('#forProfile'); if (k) k.click(); else location.href = '/#profil'; } }));
    ul.append(prf); if (ana()) $('li.mH', ul)?.classList.add('pt-secili');
    if (location.hash === '#profil') { history.replaceState(history.state, '', location.pathname + location.search); $('#forProfile')?.click(); }
  });

  /* ---------- arama: temanın penceresi, yeni görünüm; bir harf hatayı hoş görür, yazının özetinde de arar ---------- */
  bolum('arama', () => {
    const M = $('#advSearchModal'), I = $('#advSearchInput'), L = $('#advResultsItems'), S = $('#advResultsCount'), P = $('#advPillsRow'), kart = M && $('.adv-card', M); if (!kart || !I || !L || !P || !W.openAdvSearch) return;
    M.classList.add('pt-ara'); const kapat = h('button', { type: 'button', className: 'pt-x', 'aria-label': 'Kapat', click: () => W.closeAdvSearch() }, ikon('x'));
    kart.prepend(h('header', { className: 'pt-ust' }, h('b', { textContent: 'Ara' }), kapat)); I.placeholder = 'Yazılarda ara'; I.enterKeyHint = 'search'; I.setAttribute('aria-label', 'Ara'); I.setAttribute('aria-controls', L.id);
    const blogda = () => $('.adv-pill.is-active', P)?.dataset.url === 'blog', bant = $('#advSearchBanner'), bantIc = $('#advBannerContent');

    /* yazılar: başlık, etiketler, tarih, özet ve küçük resim; bir kez istenir, sekme boyunca saklanır */
    const SAK = 'plus-tema:yazilar'; let yazilar = null, yolda = null, hata = false; try { const x = JSON.parse(sessionStorage.getItem(SAK) || 'null'); if (x && Date.now() - x.z < 6e5) yazilar = x.l; } catch { /* saklama kapalı */ }
    const kucukResim = (u) => (/\/s72(-[a-z-]+)?\//.test(u) ? u.replace(/\/s72(-[a-z-]+)?\//, '/w144-h104-p-k-no-nu/') : /=s72(-[a-z-]+)?$/.test(u) ? u.replace(/=s72(-[a-z-]+)?$/, '=w144-h104-p-k-no-nu') : u);
    const duz = (t) => new DOMParser().parseFromString(String(t || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
    const al = () => (yazilar ? Promise.resolve() : (yolda ||= fetch('/feeds/posts/summary?alt=json&max-results=150', { credentials: 'omit' }).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((j) => {
      yazilar = (j.feed?.entry || []).map((e) => { const u = e.link?.find((x) => x.rel === 'alternate')?.href || ''; return { b: duz(e.title?.$t), u, e: (e.category || []).map((c) => c.term).filter(Boolean), z: Date.parse(e.published?.$t) || 0, o: duz(e.summary?.$t).slice(0, 400), r: e.media$thumbnail?.url || '' }; }).filter((x) => x.b && /^https?:/.test(x.u)); hata = false;
      try { sessionStorage.setItem(SAK, JSON.stringify({ z: Date.now(), l: yazilar })); } catch { /* yer yok */ }
    }).catch(() => { hata = true; }).finally(() => { yolda = null; if (acik()) ciz(); })));

    /* eşleşme: her söz başlıkta, etikette ya da özette geçmeli; 4 harften uzun sözlerde tek harf hatası sayılmaz */
    const yakin = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, f = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++f > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } return f + (a.length - i) + (b.length - j) <= 1; };
    const say = (w, s) => { const i = s.indexOf(w); if (i === 0 || (i > 0 && !/[a-z0-9]/.test(s[i - 1]))) return 3; if (i > 0) return 2; return w.length > 3 && s.split(/[^a-z0-9]+/).some((x) => yakin(w, x) || (x.length > w.length + 1 && yakin(w, x.slice(0, w.length)))) ? 1 : 0; };
    const bul = (q) => {
      if (!yazilar) return []; const et = q[0] === '@', w = kucult(et ? q.slice(1) : q).split(/\s+/).filter(Boolean); if (!w.length) return yazilar.slice(0, 8);
      return yazilar.map((y) => { let p = 0; const b = kucult(y.b), e = kucult(y.e.join(' ')), o = et ? '' : kucult(y.o); for (const x of w) { const s = Math.max(et ? 0 : say(x, b) * 4, say(x, e) * 3, o && o.includes(x) ? 2 : 0); if (!s) return null; p += s; } return { y, p }; }).filter(Boolean).sort((a, b) => b.p - a.p || b.y.z - a.y.z).slice(0, 20).map((x) => x.y);
    };
    /* başlıkta aranan sözü belirt: harf harf eşlenir, metin değişmez */
    const vurgula = (t, q) => { const w = kucult(q.replace(/^@/, '')).split(/\s+/).filter((x) => x.length > 1); if (!w.length) return [t]; const H = [...t], k = [], y = []; H.forEach((c, i) => { for (const x of kucult(c)) { k.push(x); y.push(i); } }); const s = k.join(''), iz = new Set(); for (const x of w) { let i = -1; while ((i = s.indexOf(x, i + 1)) >= 0) for (let j = i; j < i + x.length; j++) iz.add(y[j]); } const cik = []; H.forEach((c, i) => { const v = iz.has(i), son = cik[cik.length - 1]; if (son && son.v === v) son.t += c; else cik.push({ v, t: c }); }); return cik.map((x) => (x.v ? h('mark', { textContent: x.t }) : x.t)); };
    const gun = (z) => (z ? new Date(z).toLocaleDateString('tr', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
    const satir = (y, q, i) => { const r = h('span', { className: 'pt-rs' }, ikon('yazi')); if (y.r) { const g = h('img', { alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer', error: () => g.remove() }); g.src = kucukResim(y.r); r.append(g); } return h('a', { className: 'adv-item pt-s' + (i === secili ? ' is-selected' : ''), href: y.u, id: 'pt-s' + i }, r, h('span', { className: 'pt-y' }, h('b', {}, vurgula(y.b, q)), h('small', { textContent: [y.e[0], gun(y.z)].filter(Boolean).join(' · ') }))); };

    let secili = -1, liste = [], ben = false, sonQ = null; const acik = () => M.classList.contains('is-open');
    const etiketler = () => { const n = new Map(); for (const y of yazilar || []) for (const e of y.e) n.set(e, (n.get(e) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([e]) => h('button', { type: 'button', className: 'pt-c', textContent: e, click: () => { I.value = '@' + e; I.dispatchEvent(new Event('input', { bubbles: true })); } })); };
    function ciz() {
      const q = I.value.trim(), b = blogda(); if (q !== sonQ) { secili = -1; sonQ = q; } M.classList.toggle('pt-blog', b); M.classList.toggle('pt-dolu', !!q); if (b && I.placeholder !== 'Yazılarda ara') I.placeholder = 'Yazılarda ara';
      const bilgi = !!$('.adv-banner-hint-label', bantIc) || /Hesap Sonucu|Doğrudan Web/.test(bantIc?.textContent || ''); M.classList.toggle('pt-bilgi', !!q && bilgi);
      if (!b) { liste = []; return; } liste = bul(q); if (secili >= liste.length) secili = liste.length - 1; ben = true;
      S.textContent = liste.length ? (q ? `${liste.length} yazı` : 'Son yazılar') : '';
      L.replaceChildren(...(liste.length ? [...liste.map((y, i) => satir(y, q, i)), !q && h('div', { className: 'pt-et' }, h('span', { textContent: 'Etiketler' }), etiketler())].filter(Boolean) : !yazilar && !hata ? [1, 2, 3].map(() => h('div', { className: 'pt-isk' }, h('i'), h('span', {}, h('i'), h('i')))) : q && bilgi ? [] : [h('p', { className: 'pt-yok', textContent: hata && !yazilar ? 'Yazılar alınamadı.' : 'Bu sözle yazı bulunamadı.' }), h('div', { className: 'pt-et' }, hata && !yazilar && h('button', { type: 'button', className: 'pt-c', textContent: 'Yeniden dene', click: () => { hata = false; ciz(); al(); } }), q && h('a', { className: 'pt-c', href: '/search?q=' + encodeURIComponent(q), textContent: 'Yazıların içinde ara' }), q && h('a', { className: 'pt-c', target: '_blank', rel: 'noopener noreferrer', href: 'https://www.google.com/search?q=' + encodeURIComponent(q), textContent: 'Google’da ara' }))])); I.setAttribute('aria-activedescendant', secili >= 0 ? 'pt-s' + secili : '');
      ben = false; goz.takeRecords();
    }
    /* tema kendi sonuçlarını her yazdığında yerine bizimkiler konur (aynı karede, gözle görülmez) */
    const goz = new MutationObserver(() => { if (!ben) ciz(); }); goz.observe(L, { childList: true }); if (bantIc) goz.observe(bantIc, { childList: true, characterData: true, subtree: true });
    const boy = () => { const v = W.visualViewport; if (v) M.style.setProperty('--pt-vv', Math.round(v.height) + 'px'); };
    let ilk = false; new MutationObserver(() => { const a = acik(); if (a === ilk) return; ilk = a; if (a) { secili = -1; sonQ = null; boy(); W.visualViewport?.addEventListener('resize', boy); al(); ciz(); L.closest('.adv-results-list').scrollTop = 0; } else W.visualViewport?.removeEventListener('resize', boy); }).observe(M, { attributes: true, attributeFilter: ['class'] });
    const oynat = (d) => { if (!liste.length) return; secili = Math.max(-1, Math.min(liste.length - 1, secili + d)); $$('.pt-s', L).forEach((e, i) => e.classList.toggle('is-selected', i === secili)); I.setAttribute('aria-activedescendant', secili >= 0 ? 'pt-s' + secili : ''); $('.pt-s.is-selected', L)?.scrollIntoView({ block: 'nearest' }); };
    const ac = () => { const y = blogda() && liste[secili]; if (!y) return false; W.closeAdvSearch(); location.href = y.u; return true; };
    /* tuşlar en önde yakalanır: temanın kumanda betiği yazı kutusundaki Enter'ı yutuyor, "Ara" tuşu hiçbir şey yapmıyordu */
    const enter = () => {
      if (blogda() && I.value.trim() && !M.classList.contains('pt-bilgi') && liste.length) { if (secili < 0 && liste.length === 1) secili = 0; if (secili < 0 && matchMedia('(pointer:coarse)').matches) return I.blur(); } /* telefonda klavye iner, sonuçlar görünür */
      W.advExecuteCurrent();
    };
    W.addEventListener('keydown', (e) => { if (e.target !== I || !acik() || e.isComposing) return; const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); enter(); } else if (d && blogda() && liste.length) { e.preventDefault(); e.stopImmediatePropagation(); oynat(d); } }, true);
    for (const [ad, d] of [['advNextResult', 1], ['advPrevResult', -1]]) { const o = W[ad]; W[ad] = (...a) => (blogda() ? oynat(d) : o?.(...a)); } const oE = W.advExecuteCurrent; W.advExecuteCurrent = (...a) => { if (!ac()) oE?.(...a); };
    bant?.addEventListener('click', (e) => { if (!e.target.closest('.adv-banner-chip') && I.value.trim()) $('#advSearchSubmit')?.click(); }); if (acik()) { ilk = true; al(); ciz(); }
  });

  /* ---------- pencereler: başlık solda, çarpı sağda üstte; üstteki çubuktan aşağı çekince kapanır (arama penceresi ayrı, ona dokunulmaz) ---------- */
  bolum('pencere', () => {
    const giris = (id) => D.getElementById(id), kapa = (k) => { if (k?.checked) { k.checked = false; k.dispatchEvent(new Event('change', { bubbles: true })); } };
    /* başlığı ya da çarpısı olmayan pencerelere gerçek başlık satırı */
    for (const [s, ad, id] of [['.aprW', 'Görünüm', 'forAppearance'], ['.thmW', 'Tema', 'forTheme'], ['.mnBrs', 'Menü', 'offNav'], ['.qeL', 'Hızlı düzenleme', 'offQEdit']]) {
      const p = $(s), k = giris(id); if (p && k && !$('.pt-b', p)) p.append(h('div', { className: 'pt-b hud-head' }, h('b', { textContent: ad }), h('button', { type: 'button', className: 'pt-k', 'aria-label': 'Kapat', click: () => kapa(k) }, ikon('x'))));
    }
    /* olanlarda: aynı çubuk (hud-head: temanın sürükleme betiği buradan tutar), aynı çarpı, # işaretsiz başlık */
    for (const e of $$('.prfH,.transH,.bkmH,.sh-blogger-bottom-bar,#ContactForm2 .cf-blogger-bottom-bar,.ckBar')) e.classList.add('pt-b', 'hud-head');
    for (const e of $$('.pt-b label.c,.shBri .cf-bh-close,#ContactForm2 .cf-bh-close,.ckX,.cmBri .cmH label.x,.notif-panel-pills>label.c')) { e.classList.add(e.parentElement.matches('.notif-panel-pills') ? 'pt-kk' : 'pt-k'); e.replaceChildren(ikon('x'));
      if (e.htmlFor) { e.tabIndex = 0; e.addEventListener('keydown', (v) => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); v.stopPropagation(); kapa(giris(e.htmlFor)); } }); } /* etiketler klavyeden de kapatır */
    }
    for (const e of $$('.shBri .cf-bh-title,#ContactForm2 .cf-bh-title,.ckBar>span')) e.textContent = e.textContent.trim().replace(/^#\s*/, '');
    $('.bkmH')?.setAttribute('data-text', 'Yer imleri'); $('#ContactForm2 .cf-bh-close')?.classList.add('cf-close-btn'); /* kumandanın geri tuşu iletişimi bu adla arıyor */
    for (const a of $$('.qeL>a')) a.dataset.ad = a.title.replace(/\s*\(.*$/, '');
    /* temanın sürüklemesi dışında kalan iki pencere */
    for (const k of [$('.qeL'), $('.ckW')]) {
      const b = k && $('.pt-b', k); b?.addEventListener('pointerdown', (e) => {
        if (e.button > 0 || e.target.closest('.pt-k')) return; const y = e.clientY; let d = 0; try { b.setPointerCapture(e.pointerId); } catch { /* işaretçi gitti */ }
        const git = (v) => { d = Math.max(0, v.clientY - y); k.style.setProperty('transform', `translateY(${d}px)`, 'important'); };
        const bit = (v) => { b.removeEventListener('pointermove', git); b.removeEventListener('pointerup', bit); b.removeEventListener('pointercancel', bit); k.style.removeProperty('transform'); if (v.type === 'pointerup' && d > 70) $('.pt-k', b).click(); };
        b.addEventListener('pointermove', git, { passive: true }); b.addEventListener('pointerup', bit); b.addEventListener('pointercancel', bit);
      });
    }
    /* yatayda sol menü pencerenin yanında açık kalır: başka bir düğmesine basınca açık olan kapanır */
    const hepsi = W.plusTema.kapat = (f) => { /* f: açık kalacak olan; panel de Yorumlar'a basılınca çağırır */
      for (const i of ['forAppearance', 'forTheme', 'forProfile', 'forTranslate', 'forBookmark', 'forShare', 'offNav', 'offQEdit']) if (i !== f) kapa(giris(i));
      $('#ContactForm2.cf-spotlight .pt-k')?.click(); if (!$('#advSearchModal.is-open')) return false; W.closeAdvSearch?.(); return true;
    };
    W.addEventListener('click', (e) => {
      if (!e.target.closest?.('.mobM')) return; const f = e.target.closest('label')?.htmlFor || (e.target.closest('.pt-prf') && 'forProfile');
      if (hepsi(f) && e.target.closest('.mS') && !e.target.closest('button')) { e.preventDefault(); e.stopPropagation(); } /* Ara'ya ikinci basış aramayı kapatır */
    }, true);
  });

  /* ---------- kaydırıcılar, konum çizgileri, sekmeler, tam ekran ve sol çekmece hareketleri ----------
     Temanın öğeleri yerinde kalır; yanlarına çizgi eklenir, iki noktalı düğmeleri gizlenir. Bütün belge izlenmez: her parça kendi öğesini izler. */
  bolum('kaydır', () => {
    const az = matchMedia('(prefers-reduced-motion:reduce)').matches, YUM = az ? 'instant' : 'smooth', ON = { passive: true, capture: true }, olay = (e, t) => e.dispatchEvent(new Event(t)), tek = (i, n) => Math.min(n - 1, Math.max(0, i));
    const sinif = (e, is) => { const g = new MutationObserver(is); g.observe(e, { attributes: true, attributeFilter: ['class'] }); return g; };
    const tut = (e) => e.addEventListener('dragstart', (o) => o.preventDefault()); /* PC: resim sürüklenince fareyle kaydırma yarıda kalıyordu */
    /* konum çizgileri; sığmayacak kadar çoksa "3 / 14" (basınca sonraki) */
    const ciz = (n, git, ad, enCok = 13) => {
      let s = -1; const cok = n > enCok, dugme = (i, oz) => h('button', { type: 'button', ...oz, click: (e) => { e.preventDefault(); e.stopPropagation(); git(i < 0 ? (s + 1) % n : i); } });
      const k = h('div', { className: 'pt-kz', role: 'group', 'aria-label': ad }, cok ? dugme(-1, { className: 'pt-say', title: 'Sonraki' }) : Array.from({ length: n }, (_, i) => dugme(i, { 'aria-label': `${i + 1} / ${n}` })));
      k.sec = (i) => { if (i < 0 || i === s) return; if (cok) k.firstChild.textContent = `${i + 1} / ${n}`; else { k.children[s]?.removeAttribute('aria-current'); k.children[i].setAttribute('aria-current', 'true'); } s = i; }; return k;
    };
    /* parmak kalkınca is(yatay, dikey, süre, basılan öğe, olay); yarım kalan harekette is() */
    const parmak = (e, is) => {
      let b = null; e.addEventListener('touchstart', (o) => { const t = o.touches[0]; b = o.touches.length === 1 ? [t.clientX, t.clientY, Date.now(), o.target] : null; }, ON);
      e.addEventListener('touchend', (o) => { const k = b, c = o.changedTouches[0]; b = null; if (k) is(c.clientX - k[0], c.clientY - k[1], Date.now() - k[2], k[3], o); else is(); }, ON); e.addEventListener('touchcancel', () => { b = null; is(); }, ON);
    };
    /* dokunuşun ardından gelen sahte fare girişi temanın dönmesini tümden durduruyordu */
    const sahte = (w) => { if (!matchMedia('(hover:none)').matches) return; w.addEventListener('mouseenter', (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true); if (!az) olay(w, 'mouseleave'); };
    /* sayfa aşağı kaydırılırken slayt değişmesin: tema yalnız yatay farka bakıyor */
    const egik = (x, y, o) => { const k = Math.abs(y) > Math.abs(x) && Math.abs(x) > 10; if (k) o.stopImmediatePropagation(); return k; };

    /* ana kaydırıcı: temanın iki zamanlayıcısından kullanıcıyı dinlemeyeni (4 sn) susturulur, 5 sn'lik kalır */
    const hero = () => { for (const w of $$('.sldW:not(.pt-var)')) {
      const r = $$('input[type=radio]', w).slice(0, $$('.sldA', w).length); if (r.length < 2 || !w._setActiveSlide) continue; w.classList.add('pt-var');
      const k = ciz(r.length, (i) => { r[i].checked = true; r[i].dispatchEvent(new Event('change', { bubbles: true })); }, 'Öne çıkanlar'), bak = () => { k.sec(r.findIndex((x) => x.checked)); if (az) w.dataset.videoPlaying = '1'; }; w.append(k); w.addEventListener('change', bak); bak();
      const sus = () => { if (!w.classList.contains('a')) return; g.disconnect(); w.addEventListener('mouseout', (e) => e.stopImmediatePropagation(), true); olay(w, 'mouseover'); }, g = sinif(w, sus); sus(); sahte(w);
      let z = 0; parmak(w, (x, y, s, e, o) => { if (o) egik(x, y, o); clearTimeout(z); z = setTimeout(() => olay(w, 'mouseleave'), 3000); }); /* 3 + 5 = 8 sn durur */
    } };

    /* üstteki duyuru şeridi: temanın iki noktası önceki / sonraki; istenen slayta fark kadar basılır */
    const ust = () => {
      const s = $('#bottomBarSlider[data-bar-slider-init="1"]:not(.pt-var)'), d = $$('#ntfSliderDots .dot'), l = s ? $$('.bar-slide', s) : []; if (l.length < 2 || d.length !== 2) return; s.classList.add('pt-var');
      const kap = s.parentElement, bul = () => l.findIndex((x) => x.classList.contains('active')), dur = () => olay(kap, 'mouseenter'); kap.classList.add('pt-serit');
      const k = ciz(l.length, (i) => { for (let f = i - bul(); f; f -= Math.sign(f)) d[f > 0 ? 1 : 0].click(); dur(); }, 'Duyurular'), bak = () => k.sec(bul()); kap.append(k); for (const x of l) sinif(x, bak); bak(); sahte(kap);
      parmak(kap, (x, y, t, e, o) => { const k = !o || egik(x, y, o); if (az) setTimeout(dur, 8100); else if (k) olay(kap, 'mouseleave'); }); if (az) { dur(); for (const t of ['mouseleave', 'focusout']) kap.addEventListener(t, dur); }
    };

    /* serbest kayan şeritler: ince yol, görünen pay ve yer */
    const yol = (t) => {
      if (!t || t.dataset.ptYol) return; t.dataset.ptYol = '1'; const i = h('i'), y = h('div', { className: 'pt-yol', 'aria-hidden': 'true', click: (e) => { const r = y.getBoundingClientRect(); t.scrollTo({ left: (e.clientX - r.left) / r.width * t.scrollWidth - t.clientWidth / 2, behavior: YUM }); } }, i);
      const bak = () => { const m = t.scrollWidth - t.clientWidth, g = Math.max(.12, t.clientWidth / (t.scrollWidth || 1)); y.hidden = m < 5; i.style.width = g * 100 + '%'; i.style.transform = `translateX(${m > 0 ? Math.min(1, t.scrollLeft / m) * (1 - g) / g * 100 : 0}%)`; };
      t.after(y); t.parentElement.classList.add('pt-var'); t.addEventListener('scroll', bak, { passive: true }); new ResizeObserver(bak).observe(t); tut(t); bak();
    };
    const kartlar = () => { for (const t of $$('#Label01 .lbL,.wL.Label .lbL')) if (t.scrollWidth > t.clientWidth + 4) yol(t);
      for (const k of $$('.aCat:not([data-pt]),.aRps:not([data-pt])')) { k.dataset.pt = '1'; const g = new MutationObserver(() => bak()), bak = () => { const t = $('.cat-showcase-track', k); if (t) { g.disconnect(); yol(t); } }; g.observe(k, { childList: true, attributes: true, attributeFilter: ['class'] }); bak(); } };

    /* yazı içi medya: çizgiler, etkin hikâye ortada, bakılanlar işaretli */
    const medya = () => { for (const s of $$('.post-media-slider:not(.pt-var)')) {
      const t = $('.pms-track', s), a = $('.insta-story-container', s), n = t ? $$('.pms-slide', t).length : 0; if (n < 2) continue; s.classList.add('pt-var');
      const k = ciz(n, (i) => t.scrollTo({ left: i * t.clientWidth, behavior: YUM }), 'Medya'); s.append(k); tut(s); let son = -1, z = 0, en = 0;
      const ortala = (o, b) => { if (!o) return; const r = a.getBoundingClientRect(), q = o.getBoundingClientRect(); a.scrollBy({ left: q.left - r.left + (q.width - r.width) / 2, top: q.top - r.top + (q.height - r.height) / 2, behavior: b }); };
      const bak = (b) => { const w = t.clientWidth; if (!w || (b !== 'instant' && w !== en)) return; const i = tek(Math.round(t.scrollLeft / w), n); clearTimeout(z); z = setTimeout(() => { const o = a?.children[i]; if (o) o.dataset.isViewed = 'true'; }, 250); if (i === son) return; son = i; k.sec(i); ortala(a?.children[i], b === 'instant' ? b : YUM); };
      t.addEventListener('scroll', () => bak(), { passive: true }); new ResizeObserver(() => { const i = son, w = t.clientWidth; if (!w) return; en = w; if (i > 0 && Math.abs(t.scrollLeft - i * w) > 2) t.scrollTo({ left: i * w, behavior: 'instant' }); /* çevirince aynı resimde kalır */ son = -1; bak('instant'); olay(t, 'scroll'); if (a) olay(a, 'scroll'); }).observe(t); /* tema başlangıç durumunu öğe görünmeden hesaplıyor, burada tazelenir */
    } };

    /* Medya | Yazı sekmeleri: klavye, parmakla geçiş, kalınan yer. Kod ve tablo kutularında parmak kutunundur */
    const KATI = '.insta-story-container,.toc-slider-bar,.ad-slider-wrap,.sldW,input,textarea,select,iframe,video,audio,[contenteditable]';
    const kayar = (e, son, yon) => { for (; e && e !== son; e = e.parentElement) { const m = e.scrollWidth - e.clientWidth; if (m > 4 && (!e.matches('.pms-track') || (yon > 0 ? e.scrollLeft < m - 4 : e.scrollLeft > 4)) && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true; } return false; };
    const sekme = () => { for (const s of $$('.post-auto-tabs:not([data-pt])')) {
      const r = $$(':scope>input[type=radio]', s), b = $(':scope>div', s), l = b ? $$(':scope>label', b) : [], Y = []; if (r.length < 2 || l.length !== r.length) continue; s.dataset.pt = '1'; b.setAttribute('role', 'tablist'); let on = r.findIndex((x) => x.checked);
      const bas = () => s.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(b).top) || 0), bak = () => l.forEach((x, i) => { x.setAttribute('aria-selected', r[i].checked); x.tabIndex = r[i].checked ? 0 : -1; });
      l.forEach((x, i) => { x.setAttribute('role', 'tab'); x.setAttribute('aria-label', x.dataset.text || x.textContent.trim()); x.id ||= r[i].id + '-ad'; const p = $(`:scope>[class$="-${i + 1}"]`, s); p?.setAttribute('role', 'tabpanel'); p?.setAttribute('aria-labelledby', x.id); }); bak();
      b.addEventListener('click', () => { if (on >= 0) Y[on] = scrollY - bas(); }, true); /* sayfa kısalmadan önce */
      s.addEventListener('change', (e) => { const i = r.indexOf(e.target); if (i < 0 || i === on) return; const a = Y[on] > 0 || Y[i] > 0; on = i; bak(); if (a) scrollTo({ top: bas() + Math.max(0, Y[i] || 0), behavior: 'instant' }); });
      W.addEventListener('keydown', (e) => { const i = l.indexOf(e.target); if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return; const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1, Enter: i, ' ': i }[e.key]; if (j === undefined) return; e.preventDefault(); e.stopImmediatePropagation(); if (l[j]) { l[j].click(); l[j].focus(); } }, true); /* en önde: temanın kumanda betiği okları alıyor */
      let sol = 0, sag = 0, x0 = 0; s.addEventListener('touchstart', (e) => { const h = e.target; x0 = e.touches[0].clientX; sol = sag = !!h.closest(KATI) || x0 < 24 || x0 > innerWidth - 24 || !!String(getSelection()); if (!sol) { sol = kayar(h, s, 1); sag = kayar(h, s, -1); } }, ON);
      parmak(s, (x, y, t) => { if (!(Math.abs(x) >= 60) || Math.abs(x) < 1.8 * Math.abs(y) || t > 700 || (x < 0 ? sol : sag)) return; l[on + (x < 0 ? 1 : -1)]?.click(); });
    } };

    /* tam ekran medya: geri tuşu pencereyi kapatır, aşağı çekince kapanır, yavaş kaydırma da sayılır */
    const tamEkran = () => {
      const V = D.body; if (V.dataset.ptTam) return; V.dataset.ptTam = '1'; let kayit = false, donus = false, m = null; const acik = () => (m?.isConnected && m.classList.contains('active') && !m.classList.contains('is-floating') ? m : null);
      const bak = () => { if (acik()) { if (!kayit && !W.__bttShellActive) { kayit = true; history.pushState({ ...history.state, ptTam: 1 }, ''); } } else if (kayit) { kayit = false; if (history.state?.ptTam) { donus = true; history.back(); } } };
      const gor = () => { const y = V.classList.contains('fs-media-active') && $('#fsMediaModal'); if (y && y !== m) { m = y; sinif(m, bak); hareket(m); } if (m) { if (acik() && !$('.pt-geri', m)) m.prepend(h('span', { className: 'pt-geri', 'aria-label': 'Kapat', click: (e) => { e.stopPropagation(); W.closeMediaModal(); } })); bak(); } }; /* kumandanın ve oyun kolunun geri tuşu penceredeki ilk düğmeye basıyor: ilk düğme resmi küçültüyordu */
      W.addEventListener('popstate', (e) => { if (!donus && !kayit) return; e.stopImmediatePropagation(); if (donus) donus = false; else { kayit = false; if (acik()) W.closeMediaModal(true); } }, true);
      const hareket = (e) => {
        let x0 = 0, y0 = 0, c = null; const buyuk = () => +(/scale\(([\d.]+)/.exec($('.fsImg', e)?.style.cssText || '')?.[1] || 1) > 1, uygun = (h) => acik() && !buyuk() && !h.closest('button,a,video,iframe,.fsSwipe');
        e.addEventListener('touchstart', (o) => { x0 = o.touches[0].clientX; y0 = o.touches[0].clientY; c = o.touches.length === 1 && uygun(o.target) ? $('.fsModalContent', e) : null; }, ON);
        e.addEventListener('touchmove', (o) => { if (!c) return; if (o.touches.length > 1) { c.style.translate = ''; c = null; return; } const y = o.touches[0].clientY - y0; c.style.translate = y > 12 && y > 1.6 * Math.abs(o.touches[0].clientX - x0) ? `0 ${y}px` : ''; }, ON);
        parmak(e, (x, y, t, h, o) => { const v = c; c = null; if (!v) return; if (o && y > 90 && y > 1.6 * Math.abs(x)) { o.stopPropagation(); W.closeMediaModal(); return; } v.style.translate = ''; if (o && t >= 600 && Math.abs(x) > 35 && Math.abs(x) > Math.abs(y)) { o.stopPropagation(); e.dispatchEvent(new KeyboardEvent('keydown', { key: x < 0 ? 'ArrowRight' : 'ArrowLeft', bubbles: true, cancelable: true })); } });
      };
      sinif(V, gor); gor();
    };

    /* sol çekmece sola itince kapanır; altındaki dönen iki satır kayar */
    const cekmece = () => {
      const n = $('#offNav'), c = $('.mainL'); if (n && c && !c.dataset.pt) { c.dataset.pt = '1'; parmak(c, (x, y, t, h) => { if (n.checked && x < -60 && -x > 1.6 * Math.abs(y) && innerWidth <= 896 && !h.closest('.pl2-slider-wrap')) { n.checked = false; n.dispatchEvent(new Event('change', { bubbles: true })); } }); }
      for (const [id, ad] of [['pl2SliderWrap', 'bttNextPl2Slide'], ['socSliderWrap', 'bttNextSocSlide']]) {
        const w = D.getElementById(id), l = w ? $$('.pl2-slide', w) : [], ileri = W[ad]; if (l.length < 2 || !ileri || w.classList.contains('pt-var')) continue; w.classList.add('pt-var');
        let dur = 0, bas = false; const bul = () => l.findIndex((x) => x.classList.contains('active')), git = (i) => { dur = Date.now() + 8000; for (let f = (i - bul() + l.length) % l.length; f > 0; f--) ileri(); bak(); }, k = ciz(l.length, git, 'Seçenekler', 4), bak = () => k.sec(bul());
        W[ad] = () => { if (bas || (!az && Date.now() > dur)) { ileri(); bak(); } }; w.addEventListener('click', () => { bas = true; dur = Date.now() + 8000; setTimeout(() => { bas = false; }); }, true); /* zamanlayıcı da düğme de bu işlevi çağırıyor */
        w.append(k); bak(); parmak(w, (x, y) => { dur = Date.now() + 8000; if (Math.abs(x) > 35 && Math.abs(x) > 1.6 * Math.abs(y)) git((bul() + (x < 0 ? 1 : -1) + l.length) % l.length); });
      }
    };

    /* tema bu parçaları farklı anlarda kuruyor: birkaç kez bakılır, sonra durulur */
    const kur = () => { for (const [ad, is] of Object.entries({ hero, ust, kartlar, medya, sekme, tamEkran, cekmece })) bolum('kaydır/' + ad, is); };
    if (D.body) kur(); D.addEventListener('DOMContentLoaded', kur); W.addEventListener('load', kur); for (const t of [400, 1200, 3000, 6000]) setTimeout(kur, t);
  });

  /* ---------- kalan İngilizce adlar: yalnız tam eşleşen kısa sözler çevrilir ---------- */
  bolum('dil', () => {
    const S = { Search: 'Ara', Mode: 'Gece modu', Translate: 'Çeviri', Home: 'Ana sayfa', Menu: 'Menü', Top: 'Yukarı', Profile: 'Yazarlar', Bookmark: 'Yer imleri', Chat: 'Sohbet', Comments: 'Yorumlar', Previous: 'Önceki', Next: 'Sonraki', Share: 'Paylaş', Tweet: 'Paylaş', Email: 'E-posta', Saved: 'Kaydedildi', 'Blogger comment': 'Yorum yaz' }, A = ['aria-label', 'title', 'data-text'], T = [['Published on: ', 'Yayın: '], ['Updated on: ', 'Güncelleme: ']];
    const cevir = W.plusTema.cevir = (k) => { for (const e of k.querySelectorAll(A.map((a) => `[${a}]`).join())) for (const a of A) { const v = e.getAttribute(a); if (!v) continue; const t = Object.hasOwn(S, v) ? S[v] : a === 'title' ? T.reduce((s, [x, y]) => (s.startsWith(x) ? y + s.slice(x.length) : s), v) : v; if (t !== v) e.setAttribute(a, t); } };
    cevir(D.body); for (const e of $$('.aRps,.aCat')) new MutationObserver(() => cevir(e)).observe(e, { childList: true }); /* bu iki kutunun kartlarını tema sonradan getirir */
    const m =[...($('.creator')?.childNodes || [])].find((n) => n.nodeType === 3 && n.nodeValue.trim() === 'Developed by'); if (m) m.nodeValue = m.nodeValue.replace('Developed by', 'Geliştiren');
  });

  /* ---------- yazı listeleri: sayfa numarası yerine sunucunun kendi "sonraki" zinciri; arama ve etiket korunur, hiçbir yazı atlanmaz ---------- */
  bolum('daha', () => {
    const P = $('#Blog01 .blogP') || $('.Blog .blogP'), M = P?.closest('.section'); if (!P || !M || $('.post-body,.pHead')) return;
    const oku = (d) => { const x = JSON.parse(d.getElementById('json:blogpager').textContent); return { old: x.old || '', yeni: x.new || '' }; }, kart = (k) => $$('.Blog .blogP>[data-id]', k);
    const ilk = oku(D), var_ = new Set(kart(D).map((e) => e.dataset.id)), SAK = 'plus-tema:liste'; let sira = ilk.old, is = false, n = 0;
    /* sayfa ~1,1 MB; yalnız yazı listesinin olduğu parça çözümlenir (yavaş telefonda ~0,3 sn yerine ~0,03 sn) */
    const kes = (t) => { const i = t.search(/<div [^>]*id=.Blog01\b/), j = t.indexOf('</script>', t.search(/id=.json:blogpager\b/)); return i > 0 && j > i ? t.slice(i, j + 9) : t; };
    const al = async (u, cache) => { const c = new AbortController(), z = setTimeout(() => c.abort(), 25e3); try { const r = await fetch(u, { signal: c.signal, cache }); if (!r.ok) throw new Error(r.status); const d = new DOMParser().parseFromString(kes(await r.text()), 'text/html'); return { ...oku(d), k: kart(d) }; } finally { clearTimeout(z); } };
    const B = h('button', { type: 'button', className: 'pt-daha blog-pager-older-link', click: (e) => daha(!e.detail) }), son = h('span', { className: 'pt-son', textContent: 'Hepsi bu kadar', hidden: true });
    let basildi = false; const yaz = (t) => { B.textContent = t; B.hidden = !sira; son.hidden = !!sira || !basildi; B.setAttribute('aria-busy', is); };
    async function daha(odak, cache = 'default') { basildi = true;
      if (is || !sira) return; is = true; yaz('Yükleniyor…'); let y = [], hata = false;
      try { for (let i = 0; i < 6 && sira && !y.length; i++) { const s = await al(sira, cache); y = s.k.filter((e) => !var_.has(e.dataset.id) && var_.add(e.dataset.id)); sira = s.old === sira ? '' : s.old; } } catch (e) { hata = true; console.warn('plus teması: daha', e); }
      is = false; if (y.length) {
        n++; const bas = D.activeElement === B; /* tarayıcı ekranı düğmeye göre tutmasın: yeni yazılar düğmenin durduğu yerde başlar */ K.style.overflowAnchor = 'none'; setTimeout(() => { K.style.overflowAnchor = ''; }, 400);
        const X = W.PU?.x, Y = y.map((e) => { $$('script,noscript', e).forEach((s) => s.remove()); return D.importNode(e, true); }); P.append(...Y); W.plusTema.cevir?.(P);
        try { X?.bkm?.s?.(); if (X?.rVc) for (const e of Y) $$('.fb-views', e).forEach((v) => X.rVc(v)); } catch { /* temanın betiği daha gelmemiş: gelince kendisi bağlar */ }
        yaz('Daha fazla göster'); if (odak || (bas && !sira)) ($('.pTtl a', Y[0]) || $('a[href]', Y[0]))?.focus({ preventScroll: true });
      } else yaz(hata ? 'Yeniden dene' : 'Daha fazla göster');
      return !hata;
    }
    P.after(h('div', { className: 'pt-dahaK', 'aria-live': 'polite' }, B, ilk.yeni && h('a', { className: 'pt-daha blog-pager-newer-link', href: ilk.yeni, textContent: 'Daha yeni yazılar' }), son)); yaz('Daha fazla göster'); M.classList.add('pt-liste');
    /* yazıdan geri dönünce liste kaldığı yerden sürer */
    addEventListener('pagehide', () => { try { if (n) sessionStorage.setItem(SAK, JSON.stringify({ u: location.href, n, y: scrollY })); else sessionStorage.removeItem(SAK); } catch { /* saklama kapalı */ } });
    let s = null; try { s = JSON.parse(sessionStorage.getItem(SAK)); } catch { /* saklama kapalı */ }
    if (s?.u === location.href && performance.getEntriesByType('navigation')[0]?.type === 'back_forward') (async () => { let el = false; for (const t of ['touchstart', 'wheel', 'keydown']) addEventListener(t, () => { el = true; }, { once: true, passive: true }); for (let i = 0; i < Math.min(s.n, 12) && (await daha(false, 'force-cache')); i++); if (!el) scrollTo({ top: s.y, behavior: 'instant' }); })();
  });

  /* ---------- yazının kendisi: gizlenen bağlantılar, Google aramasından geçen adresler, sıkışık satırlar, tablolar, #başlık ---------- */
  bolum('yazı', () => {
    const B = $('#postBody'); if (!B) return; B.closest('.blogB')?.classList.add('pt-yaziS'); const az = matchMedia('(prefers-reduced-motion:reduce)'); let g = null;
    const coz = (u) => { try { const x = new URL(u, location.href), q = (x.searchParams.get('q') || '').trim(); if (/(^|\.)google\.[a-z.]+$/.test(x.hostname) && x.pathname === '/search' && /^https?:\/\/[^\s/]+\.\S+$/i.test(q)) return new URL(q); } catch { /* bozuk adres */ } return null; };
    const ev = (x) => x.hostname.replace(/^www\./, ''), simge = (s, x) => s.replace(/domain=[^&]*/, 'domain=' + encodeURIComponent(x.hostname));
    function duzelt() {
      const yazi = !/^\/p\//.test(location.pathname);
      /* tema bağlantıyı Medya'ya alırken metindekini gizliyor; satır boş kalıyordu */
      for (const a of $$('a[data-story-hidden="true"]', g)) if (a.textContent.trim() && !a.closest('.btt-yt-card,.btt-img-card')) for (let e = a; e && e !== g; e = e.parentElement) if (e.dataset.storyHidden) { delete e.dataset.storyHidden; e.removeAttribute('aria-hidden'); e.style.removeProperty('display'); }
      for (const a of $$('a[href*="google."]', B)) { const x = coz(a.href); if (!x) continue; a.href = x.href; const k = $('.plc-host', a), i = $('.plc-ico img', a); if (k) k.textContent = ev(x); if (i) i.src = simge(i.src, x); }
      (B._pmsMediaList || []).forEach((m, i) => { const x = m.cardUrl && coz(m.cardUrl); if (!x) return; m.cardUrl = x.href; m.host = ev(x); if (m.thumbSrc) m.thumbSrc = simge(m.thumbSrc, x); const r = $$('.insta-story-item', B)[i]?.querySelector('img'); if (r && /favicons/.test(r.src)) r.src = simge(r.src, x); });
      if (yazi) {
        g.dataset.ptMetin = ''; /* sınıf eklenmez: tema sekmeyi "sınıfı -2 ile biten" diye buluyor */
        /* yapıştırılan metnin getirdiği 1.15 satır aralığı ve olmayan yazı tipi; kodun ölçüsü kalır */
        for (const e of $$('[style]', g)) { const s = e.style; if (/Google Sans/.test(s.fontFamily)) s.removeProperty('font-family'); if (s.lineHeight === '1.15' && !e.closest('pre,code,#postTocSliderBar,.toc')) { s.removeProperty('line-height'); s.removeProperty('margin'); } }
        for (const t of $$('table', g)) { if (t.closest('.pt-tablo,.table,pre')) continue; const k = h('div', { className: 'pt-tablo', tabIndex: 0, role: 'region', 'aria-label': 'Tablo' }); k.style.setProperty('--n', Math.max(1, ...[...t.rows].map((r) => r.cells.length))); t.before(k); k.append(t); }
        /* kapak Medya'ya taşınınca metnin başında yalnız kalan ayırıcı */
        for (const c of $$('hr', g)) { const r = D.createRange(), t = $('#postTocSliderBar', g); if (t) r.setStartAfter(t); else r.setStart(g, 0); r.setEndBefore(c); const o = r.cloneContents(); if (o.textContent.trim() || $('img:not([data-story-hidden]),video:not([data-story-hidden]),iframe:not([data-story-hidden])', o)) break; c.style.setProperty('display', 'none', 'important'); }
      }
      const ad = $('h1.pTtl')?.textContent.trim(); if (ad) for (const i of $$('img', B)) if (!i.alt.trim() && !i.closest('.plc-ico,.insta-story-item')) i.alt = ad;
      kare();
    }
    /* başlığa git: yapışkan Medya/Yazı şeridi kadar pay bırakılır */
    const git = (e, yavas) => { const s = $('.post-auto-tabs>div', B), pay = s ? (parseFloat(getComputedStyle(s).top) || 0) + s.offsetHeight + 14 : 70; scrollTo({ top: Math.max(0, e.getBoundingClientRect().top + scrollY - pay), behavior: yavas && !az.matches ? 'smooth' : 'instant' }); };
    const bul = (a) => { try { return D.getElementById(decodeURIComponent(a.slice(1))); } catch { return null; } };
    let tur = 0; const kare = (n = 0) => { const no = ++tur; if (location.hash.length < 2 || !g) return; const e = bul(location.hash), r = $('#tabT-2'); if (!e) { if (n < 8) setTimeout(kare, 250, n + 1); return; } if (e === g || !g.contains(e)) return; if (r && !r.checked && g !== B) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
      /* üstteki kutular sonradan boy değiştiriyor: okuyan dokunana kadar birkaç kez yerine oturtulur */
      let el = false; for (const t of ['touchstart', 'wheel', 'keydown', 'mousedown']) addEventListener(t, () => { el = true; }, { once: true, passive: true, capture: true }); for (const t of [80, 500, 1500, 3000]) setTimeout(() => { if (!el && no === tur) git(e); }, t); };
    addEventListener('hashchange', () => kare());
    addEventListener('click', (o) => { const a = o.target.closest?.('#postTocTrack a.toc-chip'), e = a && bul(a.getAttribute('href') || ''); if (e) setTimeout(git, 0, e, true); });
    const bak = () => { const t = $('.post-auto-tabs>.tabC-2', B); if (t && !g) { G.disconnect(); g = t; duzelt(); } }, G = new MutationObserver(bak); bak(); if (!g) { G.observe(B, { childList: true }); setTimeout(() => { G.disconnect(); if (!g) { g = B; duzelt(); } }, 3000); }
  });

  /* ---------- ortak pencere: plusTema.pencere(başlık, içerik, { sinif }), plusTema.pencere.kapat(sonra).
     Geri tuşu için geçmişe bir kayıt eklenir; kapanınca o geri alınır, "sonra" ancak ondan sonra çalışır (yoksa yeni açılanı kapatır) ---------- */
  bolum('ortak pencere', () => {
    if (!W.HTMLDialogElement?.prototype.showModal) return;
    let d, ust, ic, x, eski = null, acik = false, itildi = false, bekle = null, saat = 0, gizli = [], bosa = false;
    const kabukta = () => { try { return !!(W.__bttShellActive || W.top.__bttShellActive); } catch { return false; } };
    const dondu = () => { clearTimeout(saat); itildi = false; const f = bekle; bekle = null; if (f) setTimeout(f, 0); };
    const kapat = (sonra) => {
      if (!acik) return; acik = false; W.removeEventListener('keydown', tus, true); for (const e of gizli) e.removeAttribute('aria-hidden'); gizli = []; K.classList.remove('pt-ipkilit');
      if (d.open) d.close(); if (eski?.isConnected) eski.focus({ preventScroll: true }); eski = null; bekle = typeof sonra === 'function' ? sonra : null;
      if (itildi && history.state?.ptPencere) { saat = setTimeout(dondu, 500); history.back(); } else dondu();
    };
    /* yalnız bizim kaydımız: temanın adres dinleyicisi yorumlara karışmasın */
    W.addEventListener('popstate', (e) => { if (!itildi || e.state?.bttShell) return; e.stopImmediatePropagation(); if (acik) { itildi = false; kapat(); } else dondu(); }, true);
    /* temanın harf kısayolları arkada iş yapmasın; oklar satırlarda gezer */
    const tus = (e) => {
      const y = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], k = /^(Escape|GoBack|BrowserBack)$/.test(e.key); if (e.key !== 'Tab') e.stopImmediatePropagation(); if (k || y) e.preventDefault();
      if (k) kapat(); else if (y) { const l = $$('button,a[href]', d).filter((b) => b.offsetWidth), i = l.indexOf(D.activeElement); l[i < 0 ? 0 : (i + y + l.length) % l.length]?.focus(); }
    };
    const tik = (e) => {
      if (e.target === d) { const r = d.getBoundingClientRect(); if (bosa && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) kapat(() => D.elementFromPoint(e.clientX, e.clientY)?.closest('.mobM :is(a,button,label)')?.click()); return; }
      const a = e.target.closest('a[href]'); if (!a || a.target || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; if (e.defaultPrevented) return kapat(); /* kayan video: sayfayı tema geçirir */
      e.preventDefault(); const u = a.href; kapat(() => { if (W.bttGo) W.bttGo(u); else location.href = u; });
    };
    const pencere = (baslik, icerik, { sinif = '' } = {}) => {
      if (itildi && !acik) { bekle = () => pencere(baslik, icerik, { sinif }); return; }
      if (!d) { x = h('button', { type: 'button', className: 'pt-x', 'aria-label': 'Kapat', click: () => kapat() }, ikon('x')); ust = h('b', { id: 'pt-pb' }); ic = h('div', { className: 'pt-ipic' }); d = h('dialog', { 'aria-labelledby': 'pt-pb', cancel: (e) => { e.preventDefault(); kapat(); }, close: () => kapat(), pointerdown: (e) => { bosa = e.target === d; }, click: tik }, h('header', { className: 'pt-ust' }, ust, x), ic); D.body.append(d); }
      const tusla = !!D.activeElement?.matches(':focus-visible'); d.className = 'pt-pencere ' + sinif; ust.textContent = baslik; ic.replaceChildren(...[icerik].flat().filter(Boolean)); ic.scrollTop = 0;
      if (!acik) {
        eski = D.activeElement === D.body ? null : D.activeElement; d.showModal(); acik = true; K.classList.add('pt-ipkilit'); W.addEventListener('keydown', tus, true);
        gizli = [...D.body.children].filter((e) => e !== d && !e.hasAttribute('aria-hidden') && !/^(SCRIPT|STYLE|LINK|NOSCRIPT)$/.test(e.tagName)); for (const e of gizli) e.setAttribute('aria-hidden', 'true'); /* oyun kolu arkadaki düğmelere geçmesin */
        if (!kabukta()) { if (!history.state?.ptPencere) history.pushState({ ptPencere: 1 }, ''); itildi = true; }
      }
      ((tusla && $('button,a[href]', ic)) || x).focus({ preventScroll: true });
    };
    pencere.kapat = kapat; W.plusTema.pencere = pencere;
  });

  /* ---------- RSS ile takip et: alt bilgi, etiket sayfası, yazının etiketleri ---------- */
  bolum('rss', () => {
    const P = W.plusTema.pencere; if (!P) return;
    Object.assign(YOL, { 'ip-rss': 'M5 4.5A14.5 14.5 0 0 1 19.5 19M5 10.5A8.5 8.5 0 0 1 13.5 19M5.2 18a1 1 0 1 0 2 0 1 1 0 1 0-2 0z', 'ip-kopya': 'M9 9h10.5v10.5H9zM5.5 15h-1V4.5H15v1' });
    const coz = (yol) => { try { return decodeURIComponent((yol.match(/^\/search\/label\/([^/?]+)/)?.[1] || '').replace(/\+/g, ' ')); } catch { return ''; } }, etiket = coz(location.pathname);
    const etiketler = () => (etiket ? [etiket] : [...new Set($$('#tags .hL>a[href]').map((a) => coz(a.pathname)))].filter(Boolean));
    const adres = (tur, e) => `/feeds/posts/${tur}${e ? '/-/' + encodeURIComponent(e) : ''}`, duz = (t) => new DOMParser().parseFromString(String(t || ''), 'text/html').body.textContent.trim();
    const sak = new Map(), al = (e) => { if (!sak.has(e)) sak.set(e, fetch(adres('summary', e) + '?alt=json&max-results=5', { credentials: 'omit' }).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((j) => (j.feed?.entry || []).map((y) => ({ b: duz(y.title?.$t), z: Date.parse(y.published?.$t) || 0, u: y.link?.find((l) => l.rel === 'alternate')?.href || '', r: (y.media$thumbnail?.url || '').replace(/([/=])s72(-[a-z-]+)?(?=\/|$)/, '$1w144-h104-p-k-no-nu') })).filter((y) => /^https?:/.test(y.u))).catch((h) => { sak.delete(e); throw h; })); return sak.get(e); };
    const satir = (y) => { const r = h('span', { className: 'pt-rs' }, ikon('yazi')); if (y.r) { const g = h('img', { alt: '', decoding: 'async', referrerPolicy: 'no-referrer', error: () => g.remove() }); g.src = y.r; r.append(g); } return h('a', { className: 'pt-ips pt-ipr', href: y.u }, r, h('span', { className: 'pt-y' }, h('b', { textContent: y.b || 'Yazı' }), h('small', { textContent: y.z ? new Date(y.z).toLocaleDateString('tr', { day: 'numeric', month: 'long', year: 'numeric' }) : '' }))); };
    const ac = (secili = '') => {
      const l = [...etiketler(), ''], ad = (e) => e || 'Bütün yazılar', cip = l.map((e) => h('button', { type: 'button', className: 'pt-c', textContent: ad(e), click: () => goster(e) }));
      const kutu = h('div', { className: 'pt-ipadr' }), not = h('p', { className: 'pt-ipnot', role: 'status' }), liste = h('div', { className: 'pt-ipl' }), yazi = h('span', { textContent: 'Adresi kopyala' }), kop = h('button', { type: 'button', className: 'pt-c', click: () => kopyala() }, ikon('ip-kopya'), yazi), oku = h('a', { className: 'pt-c', target: 'pt-okur', click: () => { not.textContent = 'Okuyucu açılmadıysa adresi kopyalayıp okuyucuya yapıştırın.'; } }, ikon('ip-rss'), 'Okuyucuda aç');
      let simdi, saat; const oldu = (v) => { yazi.textContent = v ? 'Kopyalandı' : 'Adres seçildi'; clearTimeout(saat); saat = setTimeout(() => { yazi.textContent = 'Adresi kopyala'; }, 1800); };
      const kopyala = () => { const sec = () => { getSelection().selectAllChildren(kutu); let v = false; try { v = D.execCommand('copy'); } catch { /* yok */ } oldu(v); }; if (navigator.clipboard?.writeText) navigator.clipboard.writeText(kutu.textContent).then(() => oldu(true), sec); else sec(); };
      const goster = (e) => {
        simdi = e; cip.forEach((c, i) => c.setAttribute('aria-pressed', l[i] === e)); kutu.textContent = location.origin + adres('default', e) + '?alt=rss'; oku.href = 'feed:' + kutu.textContent; not.textContent = '';
        liste.replaceChildren(...[1, 2, 3].map(() => h('div', { className: 'pt-isk' }, h('i'), h('span', {}, h('i'), h('i')))));
        al(e).then((y) => { if (simdi === e) liste.replaceChildren(...(y.length ? y.map(satir) : [h('p', { className: 'pt-yok', textContent: 'Burada henüz yazı yok.' })])); }, () => { if (simdi === e) liste.replaceChildren(h('p', { className: 'pt-yok', textContent: 'Yazılar alınamadı.' })); });
      };
      goster(l.includes(secili) ? secili : ''); /* bağlantı gizli çerçeveye gider: okuyucu yoksa sayfa yerinde kalır */
      P('RSS ile takip et', [h('div', { className: 'pt-et pt-ipakis' }, l.length > 1 ? cip : h('span', { textContent: ad('') })), kutu, h('div', { className: 'pt-ipiki' }, kop, oku), not, h('div', { className: 'pt-et' }, h('span', { textContent: 'Son yazılar' })), liste, h('iframe', { name: 'pt-okur', title: 'RSS', hidden: true, tabIndex: -1 })]);
    };
    W.plusTema.rss = ac; const dugme = (e, sinif = '') => h('button', { type: 'button', className: 'pt-rss ' + sinif, 'aria-haspopup': 'dialog', click: () => ac(e) }, ikon('ip-rss'), 'RSS ile takip et');
    $('a.rss-credit')?.closest('.credit')?.after(dugme(''));
    if (etiket && $('article')) $$('.blogT').find((e) => !e.closest('.aCat'))?.append(dugme(etiket));
    const t = $('#tags .hL'); if (t && etiketler().length) t.append(dugme(etiketler()[0], 's'));
  });

  /* ---------- selam çipi (#postGreeting): bu sayfada gerçekten iş yapan kısayollar ---------- */
  bolum('ipuçları', () => {
    const P = W.plusTema.pencere; if (!P) return;
    Object.assign(YOL, {
      'ip-yorum': 'M5 4.5h14A1.5 1.5 0 0 1 20.5 6v9.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5z', 'ip-im': 'M7.5 4h9a1 1 0 0 1 1 1v15L12 16l-5.5 4V5a1 1 0 0 1 1-1z', 'ip-imler': 'M9 3.5h9a1 1 0 0 1 1 1V16M6 7h8a1 1 0 0 1 1 1v12.5l-5-3.3-5 3.3V8a1 1 0 0 1 1-1z',
      'ip-ay': 'M20 14.5A8.3 8.3 0 0 1 9.5 4 8.3 8.3 0 1 0 20 14.5z', 'ip-gunes': 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4', 'ip-paylas': 'M12 15V4M8 7.5l4-4 4 4M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12',
      'ip-medya': 'M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15 9.2h.01', 'ip-liste': 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', 'ip-tus': 'M3.5 6.5h17v11h-17zM7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8 14h8', 'ip-ok': 'M9 5.5l6.5 6.5L9 18.5', 'ip-kay': 'M4 12h16M7.5 8.5L4 12l3.5 3.5M16.5 8.5L20 12l-3.5 3.5',
    });
    const isaretle = (id) => { const k = $('#' + id); k.checked = true; k.dispatchEvent(new Event('change', { bubbles: true })); };
    const satir = (im, ad, is, kalir) => h('button', { type: 'button', className: 'pt-ips', click: () => (kalir ? is() : P.kapat(is)) }, h('span', { className: 'pt-ipt' }, typeof im === 'string' ? ikon(im) : String(im)), h('span', { textContent: ad }));
    /* önce Yazı sekmesi, sonra başlık yapışan şeridin altında kalmasın */
    const git = (a) => { $('label[for="tabT-2"]')?.click(); a.click(); setTimeout(() => { let e = null; try { e = D.getElementById(decodeURIComponent(a.hash.slice(1))); } catch { /* bozuk */ } if (!e) return; const s = $('.post-auto-tabs>div'), pay = s ? (parseFloat(getComputedStyle(s).top) || 0) + s.offsetHeight + 14 : 80; scrollTo({ top: Math.max(0, e.getBoundingClientRect().top + scrollY - pay), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, 60); };
    const ac = (tusla) => {
      const koyu = K.classList.contains('drK'), ui = W.PU?.ui, im = $('.pInf.ps .bm-button'), L = ($('.pS') || $('#postBody'))?._pmsMediaList || [], simdi = $$('.post-media-slider .insta-story-item').findIndex((e) => e.classList.contains('active')), m = L[simdi] && !L[simdi].cardUrl ? L[simdi] : L.find((y) => !y.cardUrl), resim = L.filter((y) => y.type === 'image').length, bas = $$('#postTocTrack a.toc-chip'), iz = $('.pms-track');
      const klavye = tusla || matchMedia('(hover:hover) and (pointer:fine)').matches || [...(navigator.getGamepads?.() || [])].some(Boolean) || /TV|Tizen|Web0S|AFT|BRAVIA|CrKey/i.test(navigator.userAgent), kayar = iz && matchMedia('(any-pointer:coarse)').matches && /pan-x|auto|manipulation/.test(getComputedStyle(iz).touchAction);
      const bilgi = [kayar && iz.children.length > 1 && ['ip-kay', 'Medyada parmakla sağa sola kaydırın.'], resim && ['ip-medya', 'Resme basınca tam ekran açılır.'], kayar && resim > 1 && ['ip-kay', 'Tam ekranda kaydırınca sıradaki resim gelir.'], im && ['ip-imler', 'Yer imleri yalnız bu cihazda durur.']].filter(Boolean).slice(0, 3);
      P('İpuçları', [h('div', { className: 'pt-ipl' }, [
        W.openAdvSearch && satir('ara', 'Yazılarda ara', () => W.openAdvSearch()),
        $('#forComments') && satir('ip-yorum', 'Yorum yaz', () => (W.plusPanel?.ac ? W.plusPanel.ac() : isaretle('forComments'))),
        im && satir('ip-im', im.classList.contains('added') ? 'Bu yazıyı yer imlerinden çıkar' : 'Bu yazıyı yer imlerine ekle', () => im.click()),
        $('#forBookmark') && satir('ip-imler', 'Yer imlerim', () => isaretle('forBookmark')),
        ui?.lM && ui.dM && satir(koyu ? 'ip-gunes' : 'ip-ay', koyu ? 'Açık temaya geç' : 'Koyu temaya geç', () => (koyu ? ui.lM() : ui.dM())),
        $('#forShare') && satir('ip-paylas', 'Paylaş', () => isaretle('forShare')),
        m && W.openMediaModal && satir('ip-medya', m.type === 'image' ? 'Resmi tam ekran aç' : 'Videoyu aç', () => W.openMediaModal(m)),
        bas.length > 1 && satir('ip-liste', 'Yazının başlıkları', () => P('Yazının başlıkları', h('div', { className: 'pt-ipl pt-ipbas' }, bas.map((a, i) => satir(i + 1, ($('.toc-chip-txt', a) || a).textContent.trim(), () => git(a))))), true),
        W.plusTema.rss && satir('ip-rss', 'RSS ile takip et', () => W.plusTema.rss(), true),
        klavye && W.TVNav?.api?.help && satir('ip-tus', 'Klavye ve oyun kolu tuşları', () => W.TVNav.api.help()),
      ].filter(Boolean)), bilgi.length && h('div', { className: 'pt-ipbil' }, bilgi.map(([i, t]) => h('p', {}, ikon(i), t)))]);
    };
    W.plusTema.ipuclari = ac; const cip = $('#postGreeting'); if (!cip) return; cip.append(ikon('ip-ok')); cip.setAttribute('aria-label', 'İpuçları'); cip.setAttribute('aria-haspopup', 'dialog');
    /* tema aynı düğmeye tuş listesini bağlıyor: basış en önde yakalanır */
    const bas = (e) => { if (!e.target.closest?.('#postGreeting') || (e.type === 'keydown' && !/^(Enter| )$/.test(e.key))) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) ac(e.type === 'keydown'); };
    W.addEventListener('click', bas, true); W.addEventListener('keydown', bas, true);
  });
})();
