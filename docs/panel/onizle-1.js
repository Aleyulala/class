/* Plus UI — kapakta video önizlemesi (YouTube'daki gibi). Videosu olan kartın üzerinde durunca (fare, klavye, kumanda) ya da telefonda kart ekranın ortasında durunca
   önce videonun kendi üç karesi sırayla görünür, bağlantı iyiyse ardından video sessizce oynar. Aynı anda tek önizleme; bırakınca kapak geri gelir. Dokunma ve bağlantı karta aittir.
   Kullanım: plusOnizle.bagla({ sec: 'kart seçicisi', kutu: (kart) => kapağın kutusu, kimlik: async (kart) => YouTube numarası ya da '', bilinen: (kart) => videosu var mı (true / false), bilinmiyorsa undefined }).
   Hareketi azalt, veri tasarrufu ve arka plandaki sekmede çalışmaz. Metin basmaz, bir şey saklamaz; yalnız i.ytimg.com kareleri ve youtube-nocookie.com oynatıcısı. */
(() => {
  'use strict';
  if (window.plusOnizle) return;
  const D = document, KARE = 'https://i.ytimg.com/vi/', OYN = 'https://www.youtube-nocookie.com', NO = /^[\w-]{11}$/, az = matchMedia('(prefers-reduced-motion:reduce)'), dokun = matchMedia('(hover:none)');
  const ag = () => navigator.connection || {}, olur = () => !az.matches && !D.hidden && !ag().saveData && !D.documentElement.classList.contains('noMotion'), hizli = () => !/2g|3g/.test(ag().effectiveType || '');
  let A = null, sira = 0, bekle = 0, uzerinde = null; const B = [];

  /* yazıdaki ilk YouTube videosunun numarası (gömme, izleme, kısa bağlantı, Shorts, canlı) */
  const numara = (m) => /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|live\/|v\/|watch\?(?:[^"'\s<>]*?(?:&amp;|&))?v=)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(String(m || ''))?.[1] || '';

  function dur() {
    sira++; clearTimeout(bekle); bekle = 0; if (!A) return; const a = A; A = null; a.z.forEach(clearTimeout); clearInterval(a.don); clearInterval(a.sor); removeEventListener('message', a.ileti);
    a.cer?.remove(); a.ev.style.setProperty('opacity', '0', 'important'); setTimeout(() => a.ev.remove(), 220);
  }

  const kare = (id, i) => new Promise((tamam) => { const g = new Image(); g.alt = ''; g.decoding = 'async'; g.referrerPolicy = 'no-referrer'; g.onload = () => tamam(g.naturalWidth > 120 ? g : null); /* olmayan kare 120 piksellik gri resimdir */ g.onerror = () => tamam(null); g.src = `${KARE}${id}/hq${i}.jpg`; });

  async function baslat(kart, o) {
    if (A?.kart === kart) return; dur(); if (!olur()) return; const n = sira; let id = ''; try { id = await o.kimlik(kart); } catch { return; } if (n !== sira || !NO.test(id || '')) return;
    const G = (await Promise.all([1, 2, 3].map((i) => kare(id, i)))).filter(Boolean), kutu = o.kutu(kart); if (n !== sira || !G.length || !kutu?.isConnected || !olur()) return;
    const ev = D.createElement('plus-onizle'), g = ev.attachShadow({ mode: 'open' }), s = D.createElement('style'); ev.setAttribute('aria-hidden', 'true');
    for (const [k, v] of [['position', 'absolute'], ['inset', '0'], ['z-index', '2'], ['display', 'block'], ['margin', '0'], ['overflow', 'hidden'], ['border-radius', 'inherit'], ['pointer-events', 'none'], ['opacity', '0'], ['transition', 'opacity .2s linear']]) ev.style.setProperty(k, v, 'important');
    /* karelerin üst ve altındaki siyah şerit (4:3) kutunun dışında kalır; oynatıcı iki kat büyük kurulup yarıya küçültülür: kendi yazıları küçük kalır, en az boy kuralı tutulur */
    s.textContent = 'img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .28s linear}img.a{opacity:1}iframe{position:absolute;inset:0;width:200%;height:200%;border:0;transform:scale(.5);transform-origin:0 0;opacity:0;transition:opacity .3s linear}iframe.a{opacity:1}'; g.append(s, ...G); kutu.append(ev);
    const a = A = { kart, ev, z: [], don: 0, sor: 0, cer: null, ileti: null }; let i = 0; G[0].className = 'a'; requestAnimationFrame(() => requestAnimationFrame(() => { if (A === a) ev.style.setProperty('opacity', '1', 'important'); }));
    if (G.length > 1) a.don = setInterval(() => { G[i].className = ''; i = (i + 1) % G.length; G[i].className = 'a'; }, 900);
    if (hizli()) a.z.push(setTimeout(oynat, 1000, a, g, id)); a.z.push(setTimeout(() => { if (A === a) dur(); }, 45000));
  }

  /* gerçek video: sessiz ve denetimsiz. Oynadığını kendi söyleyince (ve açılıştaki adı kaybolunca) karelerin üstüne yumuşakça gelir; söylemezse kareler sürer */
  function oynat(a, g, id) {
    if (A !== a) return; const f = D.createElement('iframe'), p = new URLSearchParams({ autoplay: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, loop: 1, playlist: id, start: 6, enablejsapi: 1, origin: location.origin }); let basla = 0;
    f.title = 'Önizleme'; f.tabIndex = -1; f.allow = 'autoplay; encrypted-media'; f.referrerPolicy = 'strict-origin-when-cross-origin'; if (window.crossOriginIsolated && 'credentialless' in f) f.credentialless = true;
    a.ileti = (e) => { if (e.origin !== OYN || e.source !== f.contentWindow || A !== a) return; let j; try { j = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; } clearInterval(a.sor); if (j?.event === 'onError') { f.remove(); return; } const d = j?.event === 'onStateChange' ? j.info : j?.info?.playerState; if (d === 1 && !basla) { basla = 1; a.z.push(setTimeout(() => { if (A === a && f.isConnected) { f.className = 'a'; clearInterval(a.don); } }, 2800)); } };
    addEventListener('message', a.ileti); /* oynatıcının kendi betiği geç yüklenir: cevap verene kadar (en çok 10 saniye) yeniden sorulur */ let kez = 0; f.onload = () => { clearInterval(a.sor); if (A !== a) return; a.sor = setInterval(() => { if (A !== a || ++kez > 40) return clearInterval(a.sor); f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), OYN); }, 250); }; f.src = `${OYN}/embed/${id}?${p}`; a.cer = f; g.append(f);
  }

  const bul = (e) => { for (const o of B) { const k = e?.closest?.(o.sec); if (k && o.kutu(k)) return [k, o]; } return null; }, kur = (x, ms) => { clearTimeout(bekle); bekle = setTimeout(baslat, ms, ...x); };

  function dinle() {
    /* fare */
    D.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const x = bul(e.target); if ((x?.[0] || null) === uzerinde) return; uzerinde = x?.[0] || null; if (A && A.kart !== uzerinde) dur(); if (x) kur(x, 420); else { clearTimeout(bekle); sira++; } }, { passive: true });
    D.documentElement.addEventListener('pointerleave', () => { uzerinde = null; dur(); });
    /* klavye, kumanda */
    D.addEventListener('focusin', (e) => { const x = e.target.matches?.(':focus-visible') && bul(e.target); if (x) kur(x, 700); }); D.addEventListener('focusout', (e) => { if (!uzerinde && !A?.kart.contains(e.relatedTarget)) dur(); });
    /* parmak: kaydırma durunca kapağı bütün görünen kartlardan, videosu olduğu bilinenlerin ekranın ortasına en yakını; öylesi yoksa henüz bilinmeyenlerin en yakını */
    let z = 0, eliyle = false; const sec = () => {
      if (!eliyle || !dokun.matches || !olur()) return; const X = innerWidth / 2, Y = innerHeight / 2; let en = null, uz = 1e9, bil = false;
      for (const o of B) for (const k of D.querySelectorAll(o.sec)) { const q = o.kutu(k)?.getBoundingClientRect(); if (!q || q.width < 120 || q.top < 0 || q.bottom > innerHeight || q.left < -16 || q.right > innerWidth + 16) continue; const v = o.bilinen?.(k); if (v === false || (bil && !v)) continue; if (v && !bil) { bil = true; uz = 1e9; } const u = Math.hypot((q.left + q.right) / 2 - X, ((q.top + q.bottom) / 2 - Y) * 1.4); if (u < uz) { uz = u; en = [k, o, q]; } }
      if (!en) return dur(); if (A?.kart === en[0]) return; const q = en[2], t = D.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2); if (t && en[0].contains(t)) kur(en, 250); else dur();
    };
    addEventListener('touchstart', () => { eliyle = true; }, { passive: true, capture: true });
    addEventListener('scroll', () => { if (!dokun.matches) return; if (A) { const q = A.ev.getBoundingClientRect(); if (q.bottom < q.height * .4 || q.top > innerHeight - q.height * .4 || q.right < q.width * .4 || q.left > innerWidth - q.width * .4) dur(); } else clearTimeout(bekle); clearTimeout(z); z = setTimeout(sec, 550); }, { passive: true, capture: true });
    D.addEventListener('visibilitychange', () => { if (D.hidden) dur(); }); addEventListener('pagehide', dur); az.addEventListener?.('change', dur);
  }

  window.plusOnizle = { bagla(o) { if (!B.length) dinle(); B.push(o); }, numara, dur, get acik() { return A?.kart || null; } };
  dispatchEvent(new Event('plus-onizle'));
})();
