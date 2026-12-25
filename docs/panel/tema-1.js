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
})();
