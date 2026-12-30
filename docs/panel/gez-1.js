/* gez-1.js: ok tuşları ve oyun koluyla gezinme. Plus UI sitelerinin (iki blog, Class, Saved) hepsi bu dosyayı kullanır, böylece seçim her yerde aynı davranır.
   Kullanımı: plusGez.git('sag'|'sol'|'yukari'|'asagi', { kok, atla }) → seçilen öğe, 'kaydi' (öğe yok, sayfa kaydı) ya da null (gidilecek yer yok).
   Kurallar: ← → bulunulan satırda kalır, rafın sonunda başka yere sıçramaz; ↑ ↓ en yakın satıra, aynı hizaya iner; bir kartta bir kez durulur;
   seçilen kart yapışık çubukların altında kalmaz; kenar menüsünden → ile çıkılınca girilen karta dönülür. */
(() => {
  'use strict';
  const W = window, D = document; if (W.plusGez) return;
  const ODAK = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]';
  const ATLA = '.pn-ok,.svLkP,[data-gez-atla]', KART = 'article:has(>.pThmb):not(.ps),.svLk', BAS = '.blogT,.title,.vt-rb,[data-gez-bas]';
  const M = Math, yum = () => (W.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth');
  let bak = null, X = null, donus = null, elle = false; /* X: ↑ ↓ sürerken tutulan hiza · donus: kenar menüsüne girilen öğe */

  const stil = (e) => { let s = bak.s.get(e); if (!s) { const c = getComputedStyle(e), r = c.position === 'static' ? null : e.getBoundingClientRect(); s = { sabit: /fixed|sticky/.test(c.position) || (!!r && r.height > innerHeight * .5 && r.width < 120), /* kenar menüsü: çubuğun içinde ya da sayfanın yanında durabilir */ y: /auto|scroll/.test(c.overflowY), x: /auto|scroll|hidden|clip/.test(c.overflowX) }; bak.s.set(e, s); } return s; };
  const gorunur = (e) => { const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || e.closest('[hidden],[inert],[aria-hidden="true"]')) return false; return e.checkVisibility ? e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : getComputedStyle(e).visibility !== 'hidden'; };
  const kart = (e) => e.closest(KART) || e, kutu = (e) => { let r = bak.r.get(e); if (!r) { r = kart(e).getBoundingClientRect(); bak.r.set(e, r); } return r; };
  /* bölge: öğenin içinde kaydığı alan ya da yapışık çubuk; yoksa sayfanın kendisi */
  const bolge = (e) => { let b = bak.b.get(e); if (b) return b; b = bak.kok; for (let x = e.parentElement; x && x !== bak.kok && x !== D.body && x !== D.documentElement; x = x.parentElement) { const s = stil(x); if (s.sabit || (s.y && x.scrollHeight > x.clientHeight + 2 && x.clientHeight > innerHeight * .3)) { b = x; break; } } bak.b.set(e, b); return b; };
  /* öğe, "kim"in içinde olmadığı bir kayan alanın dışına taşmış mı (rafın görünmeyen ucu) */
  const kirpik = (e, kim) => { const r = kutu(e), cx = r.left + r.width / 2, cy = r.top + r.height / 2; for (let x = e.parentElement; x && x !== D.body && x !== D.documentElement; x = x.parentElement) { const s = stil(x); if (!(s.x || s.y) || x.contains(kim)) continue; const k = x.getBoundingClientRect(); if (k.width && (cx < k.left - 1 || cx > k.right + 1 || cy < k.top - 1 || cy > k.bottom + 1)) return true; } return false; };
  const ustte = (e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, u = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && D.elementFromPoint(x, y); return !!u && (kart(e).contains(u) || u.contains(e)); };
  function liste(kok, atla) {
    const L = [], K = new Set();
    for (const e of kok.querySelectorAll(ODAK)) {
      if (e.tabIndex < 0 || e.matches(ATLA) || (atla && e.matches(atla)) || !gorunur(e)) continue; const k = e.closest(KART);
      if (k) { if (K.has(k)) continue; const b = k.querySelector('.pTtl a,.svLkA') || e; if (b !== e && b.tabIndex >= 0) { K.add(k); L.push(b); continue; } K.add(k); } L.push(e);
    }
    return L;
  }
  /* yapışık çubukların kapladığı pay */
  function pay(e) { const b = bolge(e), kap = b === bak.kok ? { top: 0, bottom: innerHeight } : b.getBoundingClientRect(); let u = 0, a = 0; if (bolge(e) === bak.kok || !stil(b).sabit) for (const x of new Set(bak.b.values())) if (x !== b && x !== bak.kok && stil(x).sabit) { const r = x.getBoundingClientRect(); if (r.width < innerWidth * .5 || r.height > innerHeight * .4) continue; if (r.top < 140) u = M.max(u, r.bottom - kap.top); else if (r.bottom > innerHeight - 40) a = M.max(a, kap.bottom - r.top); } return [M.max(0, u), M.max(0, a)]; }
  const kayan = (e) => { const b = bolge(e); return b === bak.kok && (b === D.body || !stil(b).y) ? D.scrollingElement : b; };
  function sec(e, yon) {
    const k = kart(e), s = kayan(e), [u, a] = pay(e), sb = !!e.closest('.vt-sn,[data-gez-butun]') && e.closest('.vt-sn,[data-gez-butun]'), yer = (s === D.scrollingElement ? innerHeight : s.clientHeight) - u - a;
    const h = sb && sb.offsetHeight <= yer ? sb : k, pt = h.style.scrollMarginTop, pb = h.style.scrollMarginBottom;
    e.focus({ preventScroll: true, focusVisible: true });
    if (!stil(bolge(e)).sabit || bolge(e).scrollHeight > bolge(e).clientHeight + 2) { h.style.scrollMarginTop = u + (h === sb ? 8 : 60) + 'px'; h.style.scrollMarginBottom = a + 16 + 'px'; h.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: yum() }); h.style.scrollMarginTop = pt; h.style.scrollMarginBottom = pb; if (h !== k) k.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: yum() }); }
    if (yon === 'sag' || yon === 'sol') X = null; else if (X != null) { const r = k.getBoundingClientRect(); if (X < r.left - 60 || X > r.right + 60) X = null; } return e; /* başka sütuna geçildiyse hiza oradan sürer */
  }
  const ort = (r) => r.left + r.width / 2;
  function dikey(yon, f, L, kim) { /* en yakın satır, onun içinde aynı hiza */
    const as = yon === 'asagi', x = X ?? ort(f); let en = null, p = Infinity;
    for (const e of L) { if (e === kim || kart(e) === kart(kim)) continue; const r = kutu(e), ara = as ? r.top - f.bottom : f.top - r.bottom; if (ara < -M.min(f.height, r.height) * .5 || (as ? r.bottom <= f.bottom + 2 : r.top >= f.top - 2)) continue; const yan = M.max(0, r.left - x, x - r.right), q = M.max(0, ara) + yan * .6 + M.abs(ort(r) - x) * .04 + (e.closest(BAS) ? 160 : 0); if (q < p) { p = q; en = e; } }
    return en;
  }
  function yatay(yon, f, L, kim, ort2) { /* aynı satır: dikeyde örtüşen en yakın */
    const sg = yon === 'sag'; let en = null, p = Infinity;
    for (const e of L) { if (e === kim || kart(e) === kart(kim)) continue; const r = kutu(e), ara = sg ? r.left - f.right : f.left - r.right; if (ara < -4) continue; const ust = M.min(f.bottom, r.bottom) - M.max(f.top, r.top), ok = ust > M.min(f.height, r.height) * .3; if (!ok && (!ort2 || (ort2 === 2 && -ust > M.max(180, innerHeight * .35)))) continue; /* 2: aynı bölümün içinde yan tuş uzağa atlamaz */ const q = M.max(0, ara) + (ok ? 0 : -ust * 2) + M.abs(r.top + r.height / 2 - f.top - f.height / 2) * .3; if (q < p) { p = q; en = e; } }
    return en;
  }
  function git(yon, o = {}) {
    const kok = o.kok || D.body; bak = { s: new Map(), r: new Map(), b: new Map(), kok }; elle = true;
    try {
      const L = liste(kok, o.atla); if (!L.length) return null; for (const e of L) bolge(e); let a = o.kim || D.activeElement; if (!a || a === D.body || a === kok || !kok.contains(a) || !gorunur(a)) a = null;
      if (!a) { X = null; const s = L.find((e) => !stil(bolge(e)).sabit && ustte(e)) || L.find(ustte) || L[0]; return sec(s, yon); }
      const b = bolge(a), ic = L.filter((e) => bolge(e) === b), dis = L.filter((e) => bolge(e) !== b), f = kutu(a), dik = yon === 'asagi' || yon === 'yukari', kenar = (e) => { const x = bolge(e); if (x === kok) return false; const r = x.getBoundingClientRect(); return stil(x).sabit && r.height > r.width * 1.5; };
      if (dik) {
        X ??= ort(f); const as = yon === 'asagi', s = kayan(a), H = s === D.scrollingElement ? innerHeight : s.clientHeight, kal = as ? s.scrollHeight - s.clientHeight - s.scrollTop : s.scrollTop, kayar = kal > 4 && (s === D.scrollingElement || stil(s).y), en = dikey(yon, f, ic.filter((e) => !kirpik(e, a)), a);
        if (en) { const r = kutu(en), [u, al] = pay(a), kap = s === D.scrollingElement ? { top: 0, bottom: innerHeight } : s.getBoundingClientRect(), uzak = as ? r.top - (kap.bottom - al) : kap.top + u - r.bottom; if (uzak > H * .85 && kayar) { s.scrollBy({ top: (as ? .7 : -.7) * H, behavior: yum() }); return 'kaydi'; } /* arada okunacak yazı var */
          const son = sec(en, yon); if (!as && kayar && !dikey(yon, kutu(en), ic, en) && s.scrollTop < H * .6) s.scrollTo({ top: 0, behavior: yum() }); return son; }
        if (kayar && kal > (as ? 40 : H * .3)) { s.scrollBy({ top: (as ? .7 : -.7) * H, behavior: yum() }); return 'kaydi'; } if (kayar && !as) s.scrollTo({ top: 0, behavior: yum() });
        if (kenar(a)) return null; const d = dikey(yon, f, dis.filter((e) => !kenar(e) && !kirpik(e, a) && ustte(e)), a); return d ? sec(d, yon) : null;
      }
      X = null; if (yon === 'sag' && kenar(a) && donus?.isConnected && gorunur(donus) && ustte(donus)) { const d = donus; donus = null; return sec(d, yon); }
      let en = yatay(yon, f, ic, a); if (en) return sec(en, yon);
      const bl = a.closest('section,.vt-sn,[data-gez-butun]'); if (bl) { en = yatay(yon, f, ic.filter((e) => bl.contains(e) && !e.closest(BAS)), a, 2); if (en && !kirpik(en, a)) return sec(en, yon); if (yon === 'sag') { const t = ic.find((e) => bl.contains(e) && e.closest(BAS) && e !== a); if (t && !a.closest(BAS)) return sec(t, yon); } }
      if (kenar(a) && yon === 'sag') { en = yatay(yon, f, ic.length ? dis.filter((e) => !kirpik(e, a) && ustte(e)) : dis, a, true); return en ? sec(en, yon) : null; }
      en = yatay(yon, f, dis.filter((e) => !kirpik(e, a) && ustte(e)), a); const kn = yon === 'sol' && (!en || kenar(en)) ? yatay(yon, f, dis.filter((e) => kenar(e) && ustte(e)), a, true) : null; if (kn) { donus = a; return sec(kn, yon); }
      return en ? sec(en, yon) : null;
    } finally { bak = null; }
  }
  for (const t of ['pointerdown', 'touchstart', 'mousedown']) W.addEventListener(t, () => { elle = false; X = null; donus = null; }, { capture: true, passive: true });
  D.addEventListener('focusout', () => { if (!bak) X = null; }, true);
  W.addEventListener('keydown', (e) => { if (e.key === 'Tab') elle = true; }, true);
  W.plusGez = { git, klavyede: () => elle };
})();
