/* Topicroom sohbeti (Google Script sayfası): Chat.html bu dosyayı çağırır, sunucu işleri aynı projedeki Sohbet.gs'dedir.
   Gelen her şey güvenilmez veridir: yalnız textContent ile yazılır, yalnız http/https bağlantı açılır, yazılı bağlantılara okur dokunmadan gidilmez (tek istisna YouTube kapak resmi).
   Kimlik: tarayıcıda gizli bir anahtar durur, başkasına hiç gösterilmez. Başka hiçbir yere istek atılmaz. */
(() => {
  'use strict';
  const D = document, K = D.documentElement, W = window;
  const EXEC = 'https://script.google.com/macros/s/AKfycby2BbaRplWrOLZDiTba4Wnn9LAy6m2IuIBDmhFS6aSYr-fagSGVKbw_PYb9aajK39jZ/exec', PANEL = 'https://aleyulala.github.io/class/docs/panel/';
  const KOK = D.getElementById('sohbet'), AY = D.getElementById('tc-meta'), ay = (k) => (AY?.getAttribute('data-' + k) || '').trim();
  const kucuk = (s) => s.toLocaleLowerCase('tr'), sade = (s) => kucuk(s).replace(/[ıi̇]/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  /* ---- düğüm kurma: gelen her şey yalnız metin olarak yazılır ---- */
  const el = (ad, oz, ...ic) => {
    const e = D.createElement(ad);
    for (const [a, v] of Object.entries(oz || {})) { if (v === null || v === undefined || v === false) continue; if (a.startsWith('on')) e.addEventListener(a.slice(2), v); else if (a === 'value') e.value = v; else e.setAttribute(a, v === true ? '' : v); }
    e.append(...ic.flat().filter((x) => x !== null && x !== undefined && x !== false && x !== '')); return e;
  };
  const CZ = {
    menu: 'M4 7h16M4 12h16M4 17h10', arti: 'M12 5.5v13M5.5 12h13', gonder: 'M12 19V5.5M6 11.5l6-6 6 6', ev: 'M4.5 10.5L12 4l7.5 6.5V18a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2zM12 14.5v2', izgara: 'M7.5 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16.5 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7.5 19.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16.5 19.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', odalar: 'M9.5 15.5H8L4 18.5V9a3.5 3.5 0 0 1 3.5-3.5h4A3.5 3.5 0 0 1 15 9M12 12.5a3 3 0 0 1 3-3h2.5a3 3 0 0 1 3 3v7l-3-2.5H15a3 3 0 0 1-3-3z', cark: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3.5l1 2.6 2 .8 2.5-1.2 1.8 1.8-1.2 2.5.8 2 2.6 1-2.6 1-.8 2 1.2 2.5-1.8 1.8-2.5-1.2-2 .8-1 2.6-1-2.6-2-.8-2.5 1.2-1.8-1.8 1.2-2.5-.8-2-2.6-1 2.6-1 .8-2-1.2-2.5 1.8-1.8 2.5 1.2 2-.8z', dinle: 'M4.5 9.5v5h3.5l4.5 4v-13L8 9.5zM16 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11', dur: 'M7 7h10v10H7z', nokta: 'M12 5.5h.01M12 12h.01M12 18.5h.01', kapat: 'M6.5 6.5l11 11M17.5 6.5l-11 11', asagi: 'M12 5v14M6 13l6 6 6-6', geri: 'M15 5l-7 7 7 7',
    sohbet: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-8l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5z', yardim: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.7.3-1 .8-1 1.7M12 16.8h.01', yildiz: 'M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5L3.5 12l6.5-2z',
    oynat: 'M8 5.5v13l10.5-6.5z', kitap: 'M12 6.5C10 5 7 4.5 3.5 4.5v13.5c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5zM12 6.5V20', zarf: 'M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5', kare: 'M9.5 4L8 20M16 4l-1.5 16M4.5 9h15.5M4 15h15.5',
    anket: 'M5 20V11M12 20V4M19 20v-6', kamera: 'M3.5 7h11v10h-11zM14.5 10.5l6-3v9l-6-3', form: 'M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h3.5', gulen: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14c.8 1.3 2 2 3.5 2s2.7-.7 3.5-2M9 9.800h.01M15 9.800h.01', mikrofon: 'M12 14.5a3 3 0 0 0 3-3v-5a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zM6 11.5a6 6 0 0 0 12 0M12 17.5V21',
    yanitla: 'M9.5 6L4 11.5 9.5 17M4.5 11.5H14a6 6 0 0 1 6 6V19', kopya: 'M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4', kalem: 'M4 20l1-4.5L16 4.5 19.5 8 8.5 19zM14 6.5L17.5 10', cop: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5', ara: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20',
    kisi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.8-3.8 3.7-5.5 7.5-5.5s6.7 1.7 7.5 5.5', ses: 'M6 17V10.5a6 6 0 0 1 12 0V17l1.5 1.5h-15zM10.3 21h3.4', ay: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z', indir: 'M12 4v11M7 10.5l5 5 5-5M5 20h14', paylas: 'M10 14l9.5-9.5M13.5 4.5h6v6M18 14v5.5H4.5V6H10', kilit: 'M6 10.5h12v10H6zM8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3', saat: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.5l3.5 2', uyari: 'M12 4L2.8 20h18.400zM12 10v4.5M12 17.300h.01', tamam: 'M5 12.5l4.5 4.5L19 7', resim: 'M4 5h16v14H4zM4 16l5-5 4.5 4.5L16 13l4 4M15.5 9h.01', bag: 'M10 14a4 4 0 0 0 5.7 0l3.3-3.300a4 4 0 0 0-5.7-5.700L12 6.300M14 10a4 4 0 0 0-5.7 0L5 13.300A4 4 0 0 0 10.7 19L12 17.7', yenile: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.300M19.5 4v4h-4', buyut: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7'
  };
  const cz = (ad, sinif) => { const s = D.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = D.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'cz' + (sinif ? ' ' + sinif : '') + (ad === 'nokta' ? ' kln' : '')); p.setAttribute('d', CZ[ad] || CZ.kare); s.append(p); return s; };
  const dg = (ad, cizim, is, sinif) => el('button', { type: 'button', class: 'dg' + (sinif ? ' ' + sinif : ''), 'aria-label': ad, title: ad, onclick: is }, cz(cizim));

  /* ---- saklama: gömülü sayfada kapalı olabilir, o zaman yalnız bu açılışta hatırlar ---- */
  const bellek = {};
  const sak = { al: (k, y) => { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch {} return k in bellek ? bellek[k] : y; }, koy: (k, v) => { bellek[k] = String(v); try { localStorage.setItem(k, String(v)); } catch {} }, js: (k, y) => { try { return JSON.parse(sak.al(k, '')) ?? y; } catch { return y; } }, jsKoy: (k, v) => sak.koy(k, JSON.stringify(v)) };
  const rasgele = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => (x % 36).toString(36)).join('');
  let ANAHTAR = sak.al('tc_key_v2', ''); if (!/^[\w-]{24,80}$/.test(ANAHTAR)) { ANAHTAR = rasgele(40); sak.koy('tc_key_v2', ANAHTAR); }
  const yeniNo = () => 'm' + Date.now().toString(36) + rasgele(5);
  const TELEFON = matchMedia('(hover:none) and (pointer:coarse)'), SAKIN = matchMedia('(prefers-reduced-motion:reduce)');

  /* ---- sunucu ---- */
  class Hata extends Error { constructor(m, kod) { super(m); this.kod = kod; } }
  const cagir = (is, r) => new Promise((tamam, olmaz) => {
    const run = W.google?.script?.run, veri = JSON.parse(JSON.stringify({ ...r, k: ANAHTAR, ad: adim() })); let bitti = false;
    const son = (f) => (x) => { if (bitti) return; bitti = true; clearTimeout(sure); f(x); };
    const sure = setTimeout(son(() => olmaz(new Hata('Sunucu cevap vermedi.', 'ag'))), is === 'sohbetSor' || is === 'sohbetForm' ? 90000 : 30000);
    if (!run) return son(() => olmaz(new Hata('Bu sayfa yalnız Google üzerinde çalışır.', 'kurulum')))();
    try { run.withSuccessHandler(son((c) => { if (c && c.ok) tamam(c); else olmaz(new Hata(c?.error || 'Sunucu cevap vermedi.', c?.kod || (c ? 'red' : 'ag'))); })).withFailureHandler(son((e) => olmaz(new Hata(/not a function|bulunamad|not found/i.test(e?.message || '') ? 'Kurulum eksik.' : 'Bağlantı kurulamadı.', /not a function|bulunamad|not found/i.test(e?.message || '') ? 'kurulum' : 'ag'))))[is](veri); }
    catch (e) { son(() => olmaz(new Hata('Kurulum eksik.', 'kurulum')))(); }
  });

  /* ---- görünüm: sitenin rengi, koyu / açık ---- */
  const HEX = /^#[0-9a-f]{3,8}$/i, parlak = (h) => { h = h.slice(1); if (h.length < 6) h = [...h].slice(0, 3).map((x) => x + x).join(''); const [r, g, b] = [0, 2, 4].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const tema = { hal: 'dark', renk: '', zemin: '',
    kur(hal, renk, zemin) {
      if (['dark', 'light', 'auto'].includes(hal)) tema.hal = hal; if (HEX.test(renk || '')) tema.renk = renk; if (HEX.test(zemin || '')) tema.zemin = zemin;
      const acik = tema.hal === 'light' || (tema.hal === 'auto' && matchMedia('(prefers-color-scheme:light)').matches); K.setAttribute('data-theme', acik ? 'light' : 'dark');
      const st = K.style, l = tema.renk ? parlak(tema.renk) : -1, z = tema.zemin ? parlak(tema.zemin) : -1;
      /* gelen renk okunmayacak kadar silikse (siyah, beyaz, gri) sitenin kendi rengi kalır */
      const uygun = l >= 0 && (acik ? l < .6 : l > .06); if (uygun) { st.setProperty('--ac', tema.renk); st.setProperty('--acf', l > .3 ? '#101113' : '#fff'); } else { st.removeProperty('--ac'); st.removeProperty('--acf'); }
      if (z >= 0 && (acik ? z > .75 : z < .06)) st.setProperty('--z', tema.zemin); else st.removeProperty('--z');
    } };

  /* ---- zaman ---- */
  const saat = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), gunNo = (t) => { const d = new Date(t); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const gunAd = (t) => { const g = gunNo(t); if (g === gunNo(Date.now())) return 'Bugün'; if (g === gunNo(Date.now() - 864e5)) return 'Dün'; const d = new Date(t), bu = d.getFullYear() === new Date().getFullYear(); return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(bu ? { weekday: 'long' } : { year: 'numeric' }) }); };
  const kisaZaman = (t) => !t ? '' : gunNo(t) === gunNo(Date.now()) ? saat(t) : gunNo(t) === gunNo(Date.now() - 864e5) ? 'Dün' : new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

  const S = {
    ad: sak.al('tc_name_v1', '').trim().slice(0, 32), oda: 'genel', odalar: [], L: [], E: new Map(), v: '', ov: '', eski: false, eskiNo: null, burada: 1, yazan: [], yonetici: false,
    bekleyen: sak.js('tc_bekleyen_v1', []), yerel: [], taslak: sak.js('tc_taslak_v1', {}), gorulen: sak.js('tc_gorulen_v1', null), benim: new Set(sak.js('tc_benim_v1', [])),
    yanit: null, duz: null, sira: 0, yeni: 0, sonGor: 0, kopuk: false, hazir: false, ses: sak.al('tc_sound_v1', '1') !== '0'
  };
  const odaAl = (id) => S.odalar.find((o) => o.id === id) || null;
  const KAYNAK = ['ali', 'negron', 'class', 'saved'].includes(ay('source')) ? ay('source') : 'class';
  const misafir = () => 'Misafir-' + ANAHTAR.slice(-3), adim = () => S.ad || misafir();

  /* ---- yazı biçimi: **kalın**, *eğik*, ~~üstü çizili~~, `kod`, liste, alıntı, bağlantı ---- */
  const guvenli = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !x.username && !x.password ? x : null; } catch { return null; } };
  const kisaAdres = (x) => { const y = decodeURI_(x.host.replace(/^www\./, '') + (x.pathname === '/' ? '' : x.pathname) + x.search); return y.length > 46 ? y.slice(0, 44) + '…' : y; };
  const decodeURI_ = (s) => { try { return decodeURI(s); } catch { return s; } };
  const baglanti = (u, ad) => { const x = guvenli(u); return x ? el('a', { href: x.href, target: '_blank', rel: 'noopener noreferrer nofollow' }, ad || kisaAdres(x)) : u; };
  const SATIR = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(~~[^~\n]+~~)|(https?:\/\/[^\s<>"']+)|((?:^|(?<=[\s(]))\*[^*\s][^*\n]*\*(?=$|[\s.,!?;:)]))|((?:^|(?<=[\s(]))@[\p{L}\p{N}_-]{2,32})/gu;
  const satir = (s) => {
    const C = []; let i = 0; SATIR.lastIndex = 0;
    for (const m of s.matchAll(SATIR)) {
      if (m.index > i) C.push(s.slice(i, m.index)); i = m.index + m[0].length; const [t, kod, kalin, cizili, url, egik, kisi] = m;
      if (kod) C.push(el('code', {}, t.slice(1, -1))); else if (kalin) C.push(el('b', {}, satir(t.slice(2, -2)))); else if (cizili) C.push(el('s', {}, satir(t.slice(2, -2)))); else if (egik) C.push(el('i', {}, satir(t.slice(1, -1))));
      else if (url) { const son = t.match(/[.,!?;:)\]]+$/)?.[0] || '', u = son.startsWith(')') && t.includes('(') ? t : t.slice(0, t.length - son.length); C.push(baglanti(u)); if (u !== t) C.push(son); }
      else if (kisi) C.push(el('span', { class: 'at' + (sade(t.slice(1)) === sade(adim()).replace(/\s+/g, '') ? ' ban' : '') }, t));
    }
    if (i < s.length) C.push(s.slice(i)); return C;
  };
  const yazi = (ham) => {
    const C = [], P = ham.replace(/\r/g, '').split(/```(?:[\w+-]*\n)?/);
    P.forEach((p, n) => {
      if (n % 2) { const k = p.replace(/\n$/, ''); C.push(el('div', { class: 'kod' }, el('pre', {}, el('code', {}, k)), dg('Kodu kopyala', 'kopya', () => kopyala(k), 'kodK'))); return; }
      let ul = null, q = null, pr = null; const bitir = () => { ul = q = pr = null; };
      for (const s of p.replace(/^\n|\n$/g, '').split('\n')) {
        let m;
        if ((m = s.match(/^\s*(?:[-*•]|(\d{1,2})[.)])\s+(.+)/))) { const t = m[1] ? 'ol' : 'ul'; if (!ul || ul.localName !== t) { bitir(); ul = el(t, m[1] ? { start: m[1] } : {}); C.push(ul); } ul.append(el('li', {}, satir(m[2]))); }
        else if ((m = s.match(/^>\s?(.*)/))) { if (!q) { bitir(); q = el('blockquote', {}); C.push(q); } else q.append(el('br')); q.append(...satir(m[1])); }
        else if ((m = s.match(/^#{1,4}\s+(.+)/))) { bitir(); C.push(el('p', { class: 'bs' }, satir(m[1]))); }
        else if (!s.trim()) bitir();
        else { if (!pr) { bitir(); pr = el('p', {}); C.push(pr); } else pr.append(el('br')); pr.append(...satir(s)); }
      }
    });
    return C;
  };
  /* yalnız emojiden oluşan kısa mesaj büyük görünür */
  const yalnizEmoji = (s) => s.length < 40 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|[\u{1F1E6}-\u{1F1FF}]|\s)+$/u.test(s) && [...new Intl.Segmenter('tr').segment(s.replace(/\s/g, ''))].length <= 6;

  /* ---- ekler ---- */
  const ytNo = (u) => { const x = guvenli(u); if (!x) return ''; const h = x.host.replace(/^(www|m|music)\./, ''); const n = h === 'youtu.be' ? x.pathname.slice(1) : h === 'youtube.com' ? x.searchParams.get('v') || x.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1] || '' : ''; return /^[\w-]{11}$/.test(n) ? n : ''; };
  let izleYol = null;
  const izleyici = () => izleYol ||= new Promise((tamam, olmaz) => {
    if (W.plusIzle) return tamam(W.plusIzle);
    D.head.append(el('link', { rel: 'stylesheet', href: PANEL + 'izle-1.css' })); const s = el('script', { src: PANEL + 'izle-1.js' }); s.onload = () => (W.plusIzle ? tamam(W.plusIzle) : olmaz()); s.onerror = () => { izleYol = null; s.remove(); olmaz(); }; D.head.append(s);
  });
  const gor = (oge, dugme) => { dugme?.setAttribute('aria-busy', 'true'); izleyici().then((p) => p.ac([oge], 0, {})).catch(() => W.open(oge.git || oge.url, '_blank', 'noopener,noreferrer')).finally(() => dugme?.removeAttribute('aria-busy')); };
  const kart = (cizim, ad, alt, is, son) => el('button', { type: 'button', class: 'ek', onclick: is }, el('span', { class: 'ekC' }, cz(cizim)), el('span', { class: 'ekY' }, el('b', {}, ad), el('span', {}, alt)), son ? cz(son, 'ekS') : null);
  const dis = (u) => { const x = guvenli(u); return x && (() => W.open(x.href, '_blank', 'noopener,noreferrer')); };
  const HIZMET = [[/^docs\.google\.com\/document/, 'Google Dokümanlar', 'form'], [/^docs\.google\.com\/spreadsheets/, 'Google E-Tablolar', 'anket'], [/^docs\.google\.com\/presentation/, 'Google Slaytlar', 'resim'], [/^(docs\.google\.com\/forms|forms\.gle)/, 'Google Form', 'form'], [/^drive\.google\.com/, 'Google Drive', 'indir'], [/^meet\.google\.com\/[a-z]/, 'Google Meet', 'kamera'], [/^meet\.jit\.si\//, 'Görüntülü görüşme', 'kamera']];
  const eklerden = (m) => {
    const C = []; let n = 0;
    for (const u of new Set(m.metin.match(/https?:\/\/[^\s<>"']+/g) || [])) {
      if (n > 2) break; const x = guvenli(u.replace(/[.,!?;:)\]]+$/, '')); if (!x) continue; const yt = ytNo(x.href), h = x.host.replace(/^www\./, ''), uz = x.pathname.toLowerCase().match(/\.(\w{2,5})$/)?.[1] || '', dosya = decodeURI_(x.pathname.split('/').pop());
      if (yt) {
        const r = el('img', { alt: '', width: 480, height: 270, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', src: 'https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg' }); r.addEventListener('error', () => r.remove());
        C.push(el('button', { type: 'button', class: 'vd', 'aria-label': 'Videoyu oynat', onclick: (e) => gor({ tur: 'youtube', yt, url: 'https://www.youtube.com/watch?v=' + yt, git: 'https://www.youtube.com/watch?v=' + yt, gitAd: "YouTube'da aç", ad: 'YouTube videosu', kucuk: r.src }, e.currentTarget) }, r, el('span', { class: 'vdO' }, cz('oynat')))); n++;
      } else if (/^(png|jpe?g|webp|gif|avif)$/.test(uz)) { C.push(kart('resim', 'Resmi aç', dosya + ' · ' + h, (e) => gor({ tur: 'resim', url: x.href, git: x.href, ad: dosya }, e.currentTarget))); n++; }
      else if (/^(mp4|webm|mov|m4v)$/.test(uz)) { C.push(kart('oynat', 'Videoyu aç', dosya + ' · ' + h, (e) => gor({ tur: 'video', url: x.href, git: x.href, ad: dosya }, e.currentTarget))); n++; }
      else if (/^(mp3|m4a|ogg|wav|opus)$/.test(uz)) { C.push(kart('oynat', 'Sesi dinle', dosya + ' · ' + h, (e) => gor({ tur: 'ses', url: x.href, git: x.href, ad: dosya }, e.currentTarget))); n++; }
      else { const z = HIZMET.find(([r]) => r.test(h + x.pathname)); if (z) { C.push(kart(z[2], z[1], 'Yeni sekmede açılır', dis(x.href), 'paylas')); n++; } }
    }
    return C;
  };

  /* ---- anket: oy gelince yalnız sayılar ve çubuklar değişir, kutu yeniden kurulmaz ---- */
  const anketKur = (m) => {
    const T = m.ek.sec.map((s, i) => { const d = el('button', { type: 'button', class: 'oy', onclick: () => oyVer(m.id, i) }, el('span', { class: 'oyC' }), el('span', { class: 'oyT' }, el('span', {}, String(i + 1)), cz('tamam')), el('span', { class: 'oyM' }, s.m), el('span', { class: 'oyN' })); return d; });
    const alt = el('div', { class: 'oyA' }), k = el('div', { class: 'anket', role: 'group', 'aria-label': 'Anket: ' + m.ek.soru }, el('b', { class: 'anS' }, m.ek.soru), ...T, alt);
    k._yaz = (ek) => { const hep = ek.sec.reduce((a, s) => a + s.n, 0); ek.sec.forEach((s, i) => { const y = hep ? Math.round(s.n / hep * 100) : 0; T[i].style.setProperty('--y', y + '%'); T[i].classList.toggle('ben', !!s.ben); T[i].setAttribute('aria-pressed', s.ben ? 'true' : 'false'); T[i].lastChild.textContent = hep ? y + '%' : ''; T[i].title = s.n + ' oy'; }); alt.textContent = hep ? hep + ' oy' + (ek.sec.some((s) => s.ben) ? ' · oyunu değiştirebilirsin' : '') : 'İlk oyu sen ver'; };
    k._yaz(m.ek); return k;
  };
  const icerik = (m) => {
    const E = m.ek || {}; if (m.tur === 'poll' && Array.isArray(E.sec)) return [anketKur(m)];
    if (m.tur === 'jitsi' || m.tur === 'meet') return [kart('kamera', E.baslik || 'Görüntülü görüşme', m.tur === 'meet' ? 'Google Meet · yeni sekmede açılır' : 'Yeni sekmede açılır', dis(E.url), 'paylas')];
    if (m.tur === 'form') return [kart('form', E.baslik || m.metin, [E.aciklama, E.soru ? E.soru + ' soru' : 'Google Form'].filter(Boolean).join(' · '), E.cerceve && guvenli(E.url) ? () => formGoster(E) : dis(E.url), E.cerceve ? 'buyut' : 'paylas')];
    return [...yazi(m.metin), ...eklerden(m)];
  };

  /* ---- kişi dairesi: harf + tema renginin bir tonu ---- */
  const daire = (ad, iz, ai) => el('span', { class: 'kd' + (ai ? ' kdA' : ''), 'data-t': ai ? null : (parseInt(iz || '0', 16) || 0) % 4, 'aria-hidden': 'true' }, ai ? cz('yildiz') : ([...ad.trim().replace(/^Misafir-/, '')][0] || '?').toLocaleUpperCase('tr'));

  /* ---- bir mesaj ---- */
  const mesajKur = (m, d) => {
    const e = el('div', { class: 'ms' + (m.benim ? ' ben' : '') + (d.bas ? ' bas' : '') + (d.son ? ' son' : '') + (m.ai ? ' ai' : ''), 'data-id': m.id });
    const buyuk = m.tur === 'text' && yalnizEmoji(m.metin), adi = m.benim ? 'Sen' : m.ad;
    e._bl = el('div', { class: 'bl' + (buyuk ? ' buyuk' : '') + (m.tur !== 'text' ? ' bk' : '') }, m.yanit ? el('button', { type: 'button', class: 'yn', onclick: () => git(m.yanit.id) }, el('b', {}, m.yanit.ad || 'Mesaj'), el('span', {}, m.yanit.metin || '…')) : null, ...icerik(m));
    const alt_ = m.ai ? el('div', { class: 'ai_' }, dg('Cevabı kopyala', 'kopya', () => kopyala(m.metin)), W.speechSynthesis ? dg('Sesli oku', 'dinle', (x) => oku(m.metin, x.currentTarget)) : null, dg('Yanıtla', 'yanitla', () => yanitla(m.id)), dg('Seçenekler: ' + adi, 'nokta', () => secenek(m.id), 'sag')) : null;
    e._tp = el('div', { class: 'tp' }); e._dr = el('div', { class: 'dr' });
    e.append(!m.benim && d.bas ? daire(m.ad, m.iz, m.ai) : '', el('div', { class: 'kt' }, d.bas ? el('div', { class: 'us' }, m.benim ? null : el('b', {}, m.ad), m.yon ? el('span', { class: 'rz' }, 'Yönetici') : null, m.ai ? el('span', { class: 'rz' }, 'Yapay zekâ') : null, d.ayni ? el('span', { class: 'iz' }, '#' + m.iz.slice(0, 3)) : null, el('time', { datetime: new Date(m.ts).toISOString() }, saat(m.ts))) : null, e._bl, alt_ || '', e._tp, e._dr),
      m.ai ? '' : el('div', { class: 'ar' }, dg('Tepki ver: ' + adi, 'gulen', () => secenek(m.id, true)), dg('Yanıtla: ' + adi, 'yanitla', () => yanitla(m.id)), dg('Seçenekler: ' + adi, 'nokta', () => secenek(m.id))));
    return e;
  };
  const oku = (t, d) => { const s = W.speechSynthesis, bit = () => d.replaceChildren(cz('dinle')); if (s.speaking) { s.cancel(); return bit(); } const u = new SpeechSynthesisUtterance(t.replace(/[*_~`#>]/g, '').slice(0, 1500)); u.lang = 'tr-TR'; u.onend = u.onerror = bit; d.replaceChildren(cz('dur')); s.speak(u); };
  const tepkiYaz = (e, m) => { const n = [...e._tp.children].indexOf(D.activeElement); if (n >= 0) setTimeout(() => (e._tp.children[n] || e._tp.lastChild || e.querySelector('.ar .dg'))?.focus({ preventScroll: true })); e._tp.replaceChildren(...(m.tepki || []).map((t) => el('button', { type: 'button', class: 'tk' + (t.ben ? ' ben' : ''), 'aria-pressed': t.ben ? 'true' : 'false', 'aria-label': t.e + ' ' + t.n + ' kişi', onclick: () => tepki(m.id, t.e, !t.ben) }, t.e, el('span', {}, String(t.n))))); };
  const durumYaz = (e, m) => {
    const C = []; if (m.hal === 'gidiyor') C.push(cz('saat'), 'Gönderiliyor'); else if (m.hal === 'hata') C.push(cz('uyari'), el('span', {}, m.hata || 'Gönderilemedi'), el('button', { type: 'button', onclick: () => yenidenYolla(m.id) }, 'Yeniden dene'), el('button', { type: 'button', onclick: () => vazgec(m.id) }, 'Sil')); else if (m.duz) C.push('düzenlendi');
    e._dr.className = 'dr' + (m.hal ? ' ' + m.hal : ''); e._dr.replaceChildren(...C);
  };

  /* ---- iskelet ---- */
  const baslikAd = el('b', {}), baslikAlt = el('span', {}), say_ = () => el('span', { class: 'say', hidden: true }), menuSay = say_(), raySay = say_(), odaDg = el('button', { type: 'button', class: 'odB', onclick: () => odaBilgi() }, baslikAd, baslikAlt);
  const evSahibiKapat = () => evSahibi({ type: 'topicroom_contact_close', action: 'close_contact_widget' });
  const ust = el('header', { class: 'ust' }, el('div', { class: 'mnK' }, dg('Odalar', 'menu', () => yanAc(true)), menuSay), odaDg, el('div', { class: 'usS' }, dg('Mesajlarda ara', 'ara', () => araAc(), 'usA'), dg('Seçenekler', 'nokta', () => menuAc()), dg('Kapat', 'kapat', evSahibiKapat, 'usK')));
  /* Class'taki camlı sol şerit: bilgisayarda ve telefon yan çevrilince */
  const rayBen = el('button', { type: 'button', class: 'ryB', title: 'Adın', 'aria-label': 'Adını değiştir', onclick: () => adAc() }), genelD = dg('Genel sohbet', 'ev', () => odaGec('genel'));
  const ray = el('nav', { class: 'ry', 'aria-label': 'Kısayollar' }, el('div', { class: 'mnK ryY' }, dg('Odalar', 'odalar', () => yanAc(!KOK.classList.contains('acik'))), raySay), genelD, dg('Mesajlarda ara', 'ara', () => araAc()), dg('Ekle', 'izgara', () => artiAc()), dg('Koyu / açık görünüm', 'ay', () => { const h = K.getAttribute('data-theme') === 'light' ? 'dark' : 'light'; tema.kur(h); sak.koy('tc_theme_v1', h); }, 'ryP'), el('span', { class: 'bosl' }), rayBen, dg('Seçenekler', 'cark', () => menuAc(), 'ryY'));
  const ic = el('div', { class: 'akI' }), akis = el('div', { class: 'ak', role: 'log', 'aria-label': 'Mesajlar', tabindex: '0' }, ic);
  const asagi = el('button', { type: 'button', class: 'as', hidden: true, onclick: () => { S.yeni = 0; enAlt(true); } }, cz('asagi'), el('span', {}));
  const serit = el('div', { class: 'sr', hidden: true }), oner = el('div', { class: 'on', role: 'listbox', 'aria-label': 'Öneriler', hidden: true });
  const kutu = el('textarea', { class: 'yk', rows: '1', maxlength: '1500', 'aria-label': 'Mesaj', placeholder: 'Mesaj yaz', autocomplete: 'off', enterkeyhint: TELEFON.matches ? 'enter' : 'send' }), sayac = el('span', { class: 'sy', hidden: true });
  const artiD = dg('Ekle', 'arti', () => artiAc(), 'arD'), gonD = dg('Gönder', 'gonder', () => gonder(), 'gnD');
  const alt = el('div', { class: 'alt' }, oner, serit, el('div', { class: 'ky' }, artiD, kutu, sayac, gonD)), kopukS = el('div', { class: 'kp', role: 'status', hidden: true });
  const odaKutu = el('div', { class: 'odL' }), benKutu = el('button', { type: 'button', class: 'ben', onclick: () => adAc() });
  const SITE = [['NSONE', 'kol', 'https://negronshow.blogspot.com/'], ['ALİ YILDIZ', 'yildiz', 'https://aleyulala.blogspot.com/'], ['Class', 'kitap', 'https://aleyulala.github.io/class/docs/'], ['Saved', 'bayrak', 'https://aleyulala.github.io/saved/']];
  const siteler = () => el('div', { class: 'st' }, ...SITE.map(([a, c, h]) => el('a', { href: h, target: '_blank', rel: 'noopener' }, el('span', {}, a), el('i', { class: 'kz', 'data-cz': c }))));
  const yan = el('nav', { class: 'yan', 'aria-label': 'Odalar' }, el('div', { class: 'ynB' }, el('b', {}, 'Odalar'), dg('Yeni oda aç', 'arti', () => odaAcPen(), 'kt_'), dg('Kapat', 'kapat', () => yanAc(false), 'kt_ ynK')), el('div', { class: 'ynO' }, el('button', { type: 'button', class: 'arB', onclick: () => araAc() }, cz('ara'), 'Mesajlarda ara'), odaKutu, el('div', { class: 'odB_' }, 'Sitelerimiz'), siteler()), el('div', { class: 'ynA' }, benKutu));
  const perde = el('div', { class: 'prd', onclick: () => yanAc(false) }), ana = el('main', { class: 'ana' }, ust, kopukS, el('div', { class: 'akK' }, akis, asagi), alt);

  /* ---- kaydırma ---- */
  const altta = () => akis.scrollHeight - akis.scrollTop - akis.clientHeight < 90; let tut = true;
  const enAlt = (yumusak) => { tut = true; akis.scrollTo({ top: akis.scrollHeight, behavior: yumusak && !SAKIN.matches ? 'smooth' : 'instant' }); asagiYaz(); };
  const asagiYaz = () => { const a = tut || altta(); if (a) S.yeni = 0; asagi.hidden = a || !ic.childElementCount; asagi.lastChild.textContent = S.yeni ? S.yeni + ' yeni mesaj' : ''; asagi.setAttribute('aria-label', S.yeni ? S.yeni + ' yeni mesaj, en alta in' : 'En alta in'); if (a) gorduYaz(); };
  akis.addEventListener('scroll', () => { tut = altta(); asagiYaz(); }, { passive: true });
  new ResizeObserver(() => { if (tut) akis.scrollTop = akis.scrollHeight; }).observe(ic); new ResizeObserver(() => { if (tut) akis.scrollTop = akis.scrollHeight; }).observe(akis);

  /* ---- mesaj listesi: numarayla eşlenir, değişmeyen kutuya dokunulmaz ---- */
  const D_ = new Map(); let cizilen = '';
  const hepsi = () => {
    const M = new Map(); for (const m of S.E.values()) M.set(m.id, m); for (const m of S.L) M.set(m.id, m);
    for (const b of S.bekleyen) if (b.oda === S.oda && !M.has(b.id)) M.set(b.id, { ...b, ad: adim(), iz: '', benim: 1 });
    return [...M.values()].map((m) => (S.benim.has(m.id) && !m.benim ? { ...m, benim: 1 } : m)).sort((a, b) => a.ts - b.ts);
  };
  const ayrac = (id, ad, sinif) => { let e = D_.get(id); if (!e) { e = el('div', { class: sinif, role: 'separator' }, el('span', {}, ad)); D_.set(id, e); } else if (e.firstChild.textContent !== ad) e.firstChild.textContent = ad; return e; };
  const ciz = (secim = {}) => {
    const oda = odaAl(S.oda); if (oda?.tur) return;
    const A = hepsi(), sira = [], canli = new Set(); if (cizilen !== S.oda) { D_.clear(); ic.replaceChildren(); cizilen = S.oda; }
    const izler = {}; for (const m of A) if (!m.ai && !m.sistem && !m.benim) (izler[sade(m.ad)] ||= new Set()).add(m.iz);
    if (S.eski) sira.push(['eski', () => { let e = D_.get('eski'); if (!e) { e = el('div', { class: 'esk' }, el('button', { type: 'button', class: 'dgm', onclick: (x) => dahaEski(x.currentTarget) }, 'Daha eski mesajlar')); D_.set('eski', e); } return e; }]);
    A.forEach((m, i) => {
      const o = A[i - 1], s = A[i + 1], g = gunNo(m.ts); if (!o || gunNo(o.ts) !== g) sira.push(['g' + g, () => ayrac('g' + g, gunAd(m.ts), 'gn')]);
      if (S.yeniden && m.ts > S.yeniden && (!o || o.ts <= S.yeniden) && !m.benim) sira.push(['yeni', () => ayrac('yeni', 'Yeni mesajlar', 'gn yn_')]);
      if (m.sistem) return void sira.push([m.id, () => { let e = D_.get(m.id); if (!e) { e = el('div', { class: 'ss', 'data-id': m.id }, satir(m.metin)); D_.set(m.id, e); } return e; }]);
      const ayri = (a, b) => !a || !b || a.sistem || b.sistem || !!a.benim !== !!b.benim || (!a.benim && (a.iz !== b.iz || a.ad !== b.ad)) || !!a.ai !== !!b.ai || Math.abs(b.ts - a.ts) > 6e5 || gunNo(a.ts) !== gunNo(b.ts);
      const d = { bas: ayri(o, m) || !!m.yanit || (S.yeniden && o && o.ts <= S.yeniden && m.ts > S.yeniden && !m.benim), son: ayri(m, s) || !!s?.yanit, ayni: !m.ai && !m.benim && izler[sade(m.ad)]?.size > 1 };
      sira.push([m.id, () => {
        const ek = m.tur === 'poll' ? { ...m.ek, sec: m.ek?.sec?.map((x) => x.m) } : m.ek, im = JSON.stringify([m.ad, m.metin, m.tur, ek, m.yanit, m.ai, m.yon, !!m.benim, d, m.hal ? 0 : m.ts]); let e = D_.get(m.id);
        if (!e || e._im !== im) { const y = mesajKur(m, d); y._im = im; if (e) { const n = [...e.querySelectorAll('button,a')].indexOf(D.activeElement); e.replaceWith(y); if (n >= 0) y._n = n; } D_.set(m.id, y); e = y; e._t = e._h = null; }
        const t = JSON.stringify(m.tepki || 0), h = JSON.stringify([m.hal, m.hata, m.duz]); if (e._t !== t) { e._t = t; tepkiYaz(e, m); } if (e._h !== h) { e._h = h; durumYaz(e, m); } if (e._n >= 0) { const n = e._n; e._n = -1; setTimeout(() => [...e.querySelectorAll('button,a')][n]?.focus({ preventScroll: true })); }
        if (m.tur === 'poll' && m.ek?.sec) e.querySelector('.anket')?._yaz(m.ek); return e;
      }]);
    });
    for (const y of S.yerel) if (y.oda === S.oda) sira.push([y.id, () => yerelKur(y)]);
    if (!A.length && S.hazir) sira.push(['bos', () => bosKur(oda)]); if (!S.hazir && !A.length) sira.push(['bekle', () => { let e = D_.get('bekle'); if (!e) { e = el('div', { class: 'bk_', role: 'status', 'aria-label': 'Mesajlar geliyor' }, ...[62, 44, 78, 50].map((g, i) => el('span', { style: '--g:' + g + '%', class: i % 2 ? 'sg' : null }))); D_.set('bekle', e); } return e; }]);
    const E_ = sira.map(([id, f]) => { canli.add(id); return f(); }); const K_ = new Set(E_); for (const e of [...ic.childNodes]) if (!K_.has(e)) e.remove(); let p = ic.firstChild; for (const e of E_) if (e === p) p = p.nextSibling; else ic.insertBefore(e, p);
    while (p) { const n = p.nextSibling; p.remove(); p = n; } for (const id of [...D_.keys()]) if (!canli.has(id)) D_.delete(id);
    if (secim.alt) enAlt(secim.alt === 2); else if (tut) akis.scrollTop = akis.scrollHeight; asagiYaz();
  };
  /* boş oda: Class'ın karşılaması gibi etiket, başlık, numaralı seçenekler */
  const bosKur = (oda) => { let e = D_.get('bos'); if (e) return e; const ai = oda?.id === 'yapay-zeka', T = ai ? ['Bugün ne izleyebilirim?', 'Kısa bir fıkra anlat', 'Bana bir oyun öner'].map((t) => [t, () => gonder(t)]) : [['Merhaba de', () => gonder('Merhaba!')], ['Anket aç', () => anketAc()], ['Görüntülü görüşme aç', () => gorusmeAc()]]; e = el('div', { class: 'kar' }, el('span', { class: 'rz' }, ai ? 'Yapay zekâ' : 'Yeni sohbet'), el('b', {}, ai ? 'Class AI’ya bir şey sor' : 'İlk mesajı sen yaz'), el('p', {}, oda?.aciklama || ''), el('div', { class: 'no' }, ...T.map(([t, is], i) => el('button', { type: 'button', onclick: is }, el('span', {}, String(i + 1)), t)))); D_.set('bos', e); return e; };
  const yerelKur = (y) => { let e = D_.get(y.id); const im = y.tip + (y.metin || ''); if (e && e._im === im) return e; const n = el('div', { class: 'ms bas son ai' + (y.tip === 'bekle' ? ' yz' : ' ht') }, daire('', '', true), el('div', { class: 'kt' }, el('div', { class: 'us' }, el('b', {}, 'Class AI'), el('span', { class: 'rz' }, 'Yapay zekâ')), y.tip === 'bekle' ? el('div', { class: 'bl', role: 'status', 'aria-label': 'Class AI yazıyor' }, el('i', {}), el('i', {}), el('i', {})) : el('div', { class: 'bl' }, el('p', {}, y.metin), el('div', { class: 'cp' }, y.kod === 'yok' ? null : el('button', { type: 'button', class: 'dgm', onclick: () => sor(y.oda, y.mid) }, 'Yeniden dene'), el('button', { type: 'button', class: 'dgm', onclick: () => { S.yerel = S.yerel.filter((x) => x !== y); ciz(); } }, 'Kapat'))))); n._im = im; if (e) e.replaceWith(n); D_.set(y.id, n); return n; };

  /* ---- odalar ---- */
  const okunmamis = (o) => { const g = S.gorulen?.[o.id]; if (o.tur || !o.t || o.id === S.oda && !D.hidden && tut) return 0; if (!g) return S.gorulen ? (o.n || 1) : 0; return o.t > g[0] ? Math.max(1, o.n - g[1]) : 0; };
  const gorduYaz = () => { const o = odaAl(S.oda); if (!o || o.tur || D.hidden) return; S.gorulen ||= {}; const g = S.gorulen[o.id], t = Math.max(o.t, S.L.at(-1)?.ts || 0); if (!g || g[0] !== t || g[1] !== o.n) { S.gorulen[o.id] = [t, o.n]; sak.jsKoy('tc_gorulen_v1', S.gorulen); odaCiz(); } };
  let odaIm = '';
  const odaCiz = () => {
    const im = JSON.stringify([S.oda, S.odalar.map((o) => [o.id, o.ad, o.t, o.s, okunmamis(o)]), gunNo(Date.now())]); if (im === odaIm) return; odaIm = im; let hep = 0; const odak = odaKutu.contains(D.activeElement) ? D.activeElement.dataset.oda : '';
    const st = (o) => { const n = okunmamis(o); hep += n; return el('button', { type: 'button', class: 'od' + (n ? ' yeni' : ''), 'data-oda': o.id, 'aria-current': o.id === S.oda ? 'page' : null, title: o.ad, onclick: () => odaGec(o.id) }, el('span', { class: 'odC' }, cz(o.ikon)), el('span', { class: 'odY' }, el('b', {}, o.ad), el('span', {}, o.tur ? o.aciklama : o.s ? (o.a && o.a !== 'Sistem' ? o.a + ': ' : '') + o.s : o.aciklama)), el('span', { class: 'odS' }, el('time', {}, o.tur ? '' : kisaZaman(o.t)), n ? el('span', { class: 'say', 'aria-label': n + ' yeni mesaj' }, n > 99 ? '99+' : String(n)) : null)); };
    const sabit = S.odalar.filter((o) => !o.acan), ozel = S.odalar.filter((o) => o.acan).sort((a, b) => b.t - a.t);
    odaKutu.replaceChildren(...sabit.map(st), ...(ozel.length ? [el('div', { class: 'odB_' }, 'Topluluğun odaları'), ...ozel.map(st)] : [])); if (odak) odaKutu.querySelector('[data-oda="' + CSS.escape(odak) + '"]')?.focus();
    for (const x of [menuSay, raySay]) { x.hidden = !hep; x.textContent = hep > 99 ? '99+' : String(hep); } if (S.oda === 'genel') genelD.setAttribute('aria-current', 'page'); else genelD.removeAttribute('aria-current');
  };
  const baslikYaz = () => { const o = odaAl(S.oda); baslikAd.textContent = o?.ad || 'Sohbet'; const a = S.yazan.length ? S.yazan.join(', ') + ' yazıyor…' : o?.tur ? o.aciklama : S.burada > 1 ? S.burada + ' kişi burada' : 'Şu an yalnız sen varsın'; if (baslikAlt.textContent !== a) baslikAlt.textContent = a; baslikAlt.classList.toggle('yz', S.yazan.length > 0); };
  const benCiz = () => { rayBen.replaceChildren(daire(adim(), '0')); benKutu.replaceChildren(daire(adim(), '0'), el('span', {}, el('b', {}, adim()), el('span', {}, S.yonetici ? 'Yönetici' : S.ad ? 'Adını değiştir' : 'Kendine bir ad seç')), cz('kalem')); };
  const yanAc = (a) => { KOK.classList.toggle('acik', a); if (a) { odaCiz(); yan.querySelector('[aria-current]')?.focus({ preventScroll: true }); } else if (yan.contains(D.activeElement)) D.activeElement.blur(); katman(); };

  let gecis = 0; const odaGec = (id, secim = {}) => {
    const o = odaAl(id); if (!o) return; yanAc(false); if (id === S.oda && S.hazir && !secim.zorla) return enAlt(true);
    taslakYaz(); gecis++; S.oda = id; S.L = []; S.E.clear(); S.v = ''; S.eski = false; S.eskiNo = null; S.yanit = S.duz = null; S.yazan = []; S.yeni = 0; S.hazir = !!o.tur; S.sira++; S.yeniden = S.gorulen?.[id] && o.t > S.gorulen[id][0] ? S.gorulen[id][0] : 0; tut = true; sak.koy('tc_oda_v1', id);
    KOK.dataset.tur = o.tur || ''; D_.clear(); ic.replaceChildren(); cizilen = ''; kopukS.hidden = !S.kopuk; seritYaz(); taslakAl(); baslikYaz(); odaIm = ''; odaCiz();
    if (o.tur === 'ozel') mektupCiz(); else if (o.tur === 'akis') dersCiz(); else ciz(); kutuHal(); bakHemen();
  };

  /* ---- sunucudan gelen ---- */
  const bip = () => { if (!S.ses) return; try { bip.c ||= new (W.AudioContext || W.webkitAudioContext)(); const c = bip.c; if (c.state === 'suspended') return void c.resume(); const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(880, t + .07); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .2); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .22); } catch {} };
  const al = (c, secim = {}) => {
    if (c.odalar) { S.odalar = c.odalar; S.ov = c.ov; if (!S.gorulen) { S.gorulen = {}; for (const o of S.odalar) if (!o.tur) S.gorulen[o.id] = [o.t, o.n]; sak.jsKoy('tc_gorulen_v1', S.gorulen); } }
    if (c.burada) { S.burada = c.burada; S.yazan = c.yazan || []; } if ('yonetici' in c) { S.yonetici = c.yonetici; benCiz(); }
    if (c.mesajlar && c.oda === S.oda) {
      const eskiler = new Set(S.L.map((m) => m.id)), ilk = c.mesajlar[0], onceki = S.hazir && S.v;
      /* sunucu sayfayı böldüyse listeden çıkanlar silinmedi, arşive geçti: ekranda kalsın */
      if (c.eski && S.L.length && !c.mesajlar.some((m) => eskiler.has(m.id))) { S.E.clear(); S.eskiNo = null; } else if (c.eski && ilk) for (const m of S.L) if (m.ts < ilk.ts && !(m.ts > c.et) && !c.mesajlar.some((x) => x.id === m.id) && c.silinen !== m.id) S.E.set(m.id, m);
      S.L = c.mesajlar; S.v = c.v; S.hazir = true; if (c.silinen) S.E.delete(c.silinen); if (S.eskiNo === null) S.eski = !!c.eski;
      for (const m of S.L) if (m.benim && !S.benim.has(m.id)) S.benim.add(m.id); if (S.benim.size > 300) S.benim = new Set([...S.benim].slice(-200)); sak.jsKoy('tc_benim_v1', [...S.benim]);
      const n0 = S.bekleyen.length; S.bekleyen = S.bekleyen.filter((b) => !S.L.some((m) => m.id === b.id)); if (S.bekleyen.length !== n0) bekleyenKoy();
      const gelen = onceki ? S.L.filter((m) => !eskiler.has(m.id) && !m.benim && !S.benim.has(m.id) && !S.E.has(m.id)) : []; S.yerel = S.yerel.filter((y) => !S.L.some((m) => m.ai && m.yanit?.id === y.mid));
      if (gelen.length) { if (!tut) S.yeni += gelen.length; bip(); } ciz(secim);
    }
    if (c.mesaj && S.E.has(c.mesaj.id)) { S.E.set(c.mesaj.id, c.mesaj); ciz(); }
    baslikYaz(); odaCiz();
  };

  /* ---- yoklama: konuşma canlıyken sık, sessizken seyrek; sekme gizliyken durur ---- */
  let sayacT = 0, surer = false, sonHareket = Date.now(), dusme = 0, yaziyorT = 0;
  const hareket = () => { sonHareket = Date.now(); };
  const ara_ = () => { if (dusme) return Math.min(30000, 3000 * 2 ** (dusme - 1)); const g = Date.now() - sonHareket; return g < 9e4 ? 3500 : g < 3e5 ? 7000 : g < 9e5 ? 14000 : 30000; };
  const kur = (ms) => { clearTimeout(sayacT); if (!D.hidden && !kur.dur) sayacT = setTimeout(bak, ms ?? ara_()); };
  const bakHemen = () => kur(surer ? 250 : 0);
  const bak = async () => {
    if (surer) return kur(300); if (D.hidden) return; surer = true; const sira = S.sira, oda = S.oda, yaziyor = Date.now() - yaziyorT < 4500;
    try { const c = await cagir('sohbetBak', { oda, v: S.v, ov: S.ov, yaziyor, ilk: S.ilk ? 0 : 1 }); S.ilk = 1; dusme = 0; kopuk(false); if (sira === S.sira && oda === S.oda) { if (c.mesajlar?.some((m) => !S.L.some((x) => x.id === m.id))) hareket(); if (c.oda !== oda && !c.mesajlar) S.v = ''; if (c.oda !== oda) { al(c); return void odaGec(c.oda, { zorla: 1 }); } al(c); bekleyenYolla(); } else if (c.odalar) { S.ov = ''; } }
    catch (e) { dusme++; if (e.kod === 'kurulum') return kurulumEksik(); if (dusme > 1 || !S.hazir) kopuk(true); }
    finally { surer = false; kur(oda !== S.oda || sira !== S.sira && !S.hazir ? 0 : undefined); }
  };
  const kopuk = (k) => { S.kopuk = k; if (!k) { kopukS.hidden = true; return; } if (!kopukS.hidden) return; kopukS.replaceChildren(cz('uyari'), el('span', {}, 'Bağlantı yok. Yazdıkların kaybolmaz.'), el('button', { type: 'button', onclick: () => { dusme = 0; bakHemen(); } }, 'Yeniden dene')); kopukS.hidden = false; };
  D.addEventListener('visibilitychange', () => { if (D.hidden) { clearTimeout(sayacT); taslakYaz(); } else { hareket(); asagiYaz(); bakHemen(); } }); W.addEventListener('online', () => { dusme = 0; bakHemen(); }); W.addEventListener('focus', () => { if (ara_() > 7000) { hareket(); bakHemen(); } });
  const kurulumEksik = () => { kur.dur = 1; clearTimeout(sayacT); KOK.replaceChildren(el('div', { class: 'bos tam' }, cz('uyari'), el('b', {}, 'Kurulum yarım kalmış'), el('p', {}, 'Apps Script’e “Sohbet” adlı kod dosyası eklenmemiş ya da yeni sürüm yayınlanmamış.'), el('a', { class: 'dgm', href: PANEL + 'sohbet-kur.html', target: '_blank', rel: 'noopener' }, 'Kurulum adımları'))); };

  /* ---- gönderme: mesaj hemen görünür; sunucu almadan "gönderildi" sayılmaz ---- */
  const bizim = new Set(S.bekleyen.map((b) => b.id)), bekleyenKoy = () => { for (const b of S.bekleyen) bizim.add(b.id); sak.jsKoy('tc_bekleyen_v1', [...sak.js('tc_bekleyen_v1', []).filter((b) => !bizim.has(b.id)), ...S.bekleyen].slice(-20).map((b) => ({ ...b, yolda: 0 }))); };
  let sirada = Promise.resolve(); const yolla = (b) => { if (b.yolda) return; b.yolda = 1; b.hal = 'gidiyor'; return sirada = sirada.catch(() => {}).then(() => S.bekleyen.includes(b) ? yollaBir(b) : void (b.yolda = 0)); }, yollaBir = async (b) => {
    b.hal = 'gidiyor'; b.hata = ''; hareket(); if (b.oda === S.oda) ciz(); S.sira++;
    try { const c = await cagir('sohbetYolla', { oda: b.oda, id: b.id, metin: b.metin, tur: b.tur, ek: b.ek_, yanit: b.yanit }); S.benim.add(b.id); S.bekleyen = S.bekleyen.filter((x) => x !== b); bekleyenKoy(); S.sira++; kopuk(false); if (c.oda === S.oda) al(c); else { sak.jsKoy('tc_benim_v1', [...S.benim]); if (c.odalar) { S.odalar = c.odalar; odaCiz(); } } if (c.sor) sor(b.oda, b.id); return c; }
    catch (e) { b.hal = 'hata'; b.kod = e.kod; b.hata = e.kod === 'ag' ? 'Gönderilemedi, bağlantı yok' : e.message; bekleyenKoy(); if (b.oda === S.oda) ciz(); if (e.kod === 'ad') adAc(e.message, () => yenidenYolla(b.id)); if (e.kod === 'kurulum') kurulumEksik(); }
    finally { b.yolda = 0; kur(); }
  };
  const mesajYolla = (o) => { const b = { id: yeniNo(), oda: S.oda, ts: Math.max(Date.now(), (hepsi().at(-1)?.ts || 0) + 1), metin: '', tur: 'text', ...o }; S.bekleyen.push(b); bekleyenKoy(); S.yeniden = 0; tut = true; yolla(b); ciz({ alt: 2 }); return b; };
  const yenidenYolla = (id) => { const b = S.bekleyen.find((x) => x.id === id); if (b) yolla(b); };
  const vazgec = (id) => { S.bekleyen = S.bekleyen.filter((x) => x.id !== id); bekleyenKoy(); ciz(); };
  /* bağlantı geri gelince yarım kalanlar sırayla kendiliğinden gider (aynı numarayla: iki kez yazılmaz) */
  const bekleyenYolla = async () => { if (bekleyenYolla.s) return; const L = S.bekleyen.filter((b) => !b.yolda && (b.hal === 'gidiyor' || b.kod === 'ag' || b.kod === 'mesgul')); if (!L.length) return; bekleyenYolla.s = 1; try { for (const b of L) if (S.bekleyen.includes(b) && Date.now() - b.ts < 864e5) { await yolla(b); if (b.hal === 'hata') break; } } finally { bekleyenYolla.s = 0; } };
  const sor = async (oda, mid) => { S.yerel = S.yerel.filter((y) => y.mid !== mid); const y = { id: 'y' + mid, oda, mid, tip: 'bekle' }; S.yerel.push(y); if (oda === S.oda) ciz(tut ? { alt: 2 } : {}); try { const c = await cagir('sohbetSor', { oda, id: mid }); S.yerel = S.yerel.filter((x) => x !== y); S.sira++; if (oda === S.oda) al(c); } catch (e) { if (e.kod === 'surer') { S.yerel = S.yerel.filter((x) => x !== y); if (oda === S.oda) ciz(); return; } y.tip = 'hata'; y.kod = e.kod; y.metin = e.kod === 'ag' ? 'Cevap alınamadı, bağlantı yavaş ya da kopuk.' : e.message; if (oda === S.oda) ciz(tut ? { alt: 2 } : {}); } finally { kur(); } };

  /* ---- tepki, oy, düzenleme, silme: önce ekranda, olmazsa geri alınır ---- */
  const bul = (id) => S.L.find((m) => m.id === id) || S.E.get(id) || S.bekleyen.find((m) => m.id === id);
  const degistir = (id, f) => { const y = (m) => (m.id === id ? f(structuredClone(m)) : m); S.L = S.L.map(y); if (S.E.has(id)) S.E.set(id, y(S.E.get(id))); };
  const isle = async (is, r, geri) => { S.sira++; hareket(); try { const c = await cagir(is, { oda: S.oda, ...r }); S.sira++; al(c); return c; } catch (e) { geri?.(); ciz(); bildir(e.kod === 'ag' ? 'Bağlantı yok, olmadı.' : e.message); throw e; } finally { kur(S.v ? undefined : 0); } };
  const geriAl = () => { const L = S.L, E = new Map(S.E), oda = S.oda; return () => { if (S.oda !== oda) return; S.L = L; S.E = E; S.v = ''; }; };
  const tepki = (id, e, koy) => { const m = bul(id); if (!m || m.hal) return; const g = geriAl(); degistir(id, (x) => { const T = x.tepki ||= []; let t = T.find((y) => y.e === e); if (!t) T.push(t = { e, n: 0, ben: 0 }); if (koy && !t.ben) { t.n++; t.ben = 1; } if (!koy && t.ben) { t.n--; t.ben = 0; } x.tepki = T.filter((y) => y.n > 0); return x; }); ciz(); isle('sohbetTepki', { id, emoji: e, koy }, g).catch(() => {}); };
  const oyVer = (id, i) => { const m = bul(id); if (!m || m.hal) return; const g = geriAl(), geri = m.ek.sec[i].ben; degistir(id, (x) => { x.ek.sec.forEach((s, j) => { if (s.ben) { s.n--; s.ben = 0; } if (j === i && !geri) { s.n++; s.ben = 1; } }); return x; }); ciz(); isle('sohbetOy', { id, sec: geri ? -1 : i }, g).catch(() => {}); };
  const sil = (id) => { const g = geriAl(); S.L = S.L.filter((m) => m.id !== id); S.E.delete(id); if (S.yanit?.id === id) { S.yanit = null; seritYaz(); } ciz(); isle('sohbetSil', { id }, g).then(() => bildir('Mesaj silindi')).catch(() => {}); };
  const dahaEski = async (d) => {
    if (dahaEski.s) return; dahaEski.s = 1; d?.setAttribute('aria-busy', 'true'); let yeni = 0;
    try { while (!yeni && S.eski) { const oda = S.oda, once = S.eskiNo, E = gecis, c = await cagir('sohbetEski', { oda, once }); if (oda !== S.oda || E !== gecis || once !== S.eskiNo) return; for (const m of c.mesajlar) if (!S.E.has(m.id) && !S.L.some((x) => x.id === m.id)) { S.E.set(m.id, m); yeni++; } S.eskiNo = c.no; S.eski = c.eski; } const b = akis.scrollHeight - akis.scrollTop; tut = false; ciz(); akis.scrollTop = akis.scrollHeight - b; }
    catch (e) { bildir(e.message); } finally { dahaEski.s = 0; d?.removeAttribute('aria-busy'); }
  };
  const git = async (id) => { for (let i = 0; i < 12 && !D_.has(id) && S.eski; i++) await dahaEski(); const e = D_.get(id); if (!e) return bildir('Bu mesaj silinmiş.'); tut = false; e.scrollIntoView({ block: 'center', behavior: SAKIN.matches ? 'instant' : 'smooth' }); e.classList.remove('bul'); void e.offsetWidth; e.classList.add('bul'); setTimeout(() => e.classList.remove('bul'), 1800); };

  /* ---- alttan açılan pencere: yukarı çekince tam ekran, aşağı çekince önce eski boy sonra kapanır; Geri tuşu kapatır ---- */
  const pn = el('dialog', { class: 'pn' }), pnIc = el('div', { class: 'pnI' }); pn.append(pnIc); let pnSon = null, odakD = null;
  /* Geri tuşu: açık ne varsa (görüntüleyici, pencere, oda listesi) en üsttekini kapatır; geçmişte en çok bir kayıt tutulur */
  let kayit = false, donus = false;
  const KATMAN = [[() => W.plusIzle?.acik() && !W.plusIzle.kayan?.(), () => W.plusIzle.kapat()], [() => pn.open, () => pnKapat()], [() => KOK.classList.contains('acik') && getComputedStyle(yan).position === 'absolute', () => yanAc(false)]], ustKatman = () => KATMAN.find(([a]) => a());
  const katmanBak = () => { if (donus) return; if (ustKatman()) { if (!kayit) { try { history.pushState({ sb: 1 }, ''); kayit = true; } catch {} } } else if (kayit) { donus = true; try { history.back(); } catch { donus = false; } } };
  const katman = () => { clearTimeout(katman.t); if (ustKatman()) katmanBak(); else katman.t = setTimeout(katmanBak, 250); };
  W.addEventListener('popstate', () => { kayit = false; if (donus) donus = false; else ustKatman()?.[1](); katman(); }); W.addEventListener('plus-izle', katman); D.addEventListener('plus-izle', katman);
  const pencere = (ad, icler, secim = {}) => {
    const b = el('h2', { id: 'pnAd', tabindex: '-1' }, ad); pn.setAttribute('aria-labelledby', 'pnAd'); pn.className = 'pn' + (secim.sinif ? ' ' + secim.sinif : ''); pn.style.removeProperty('--c'); pnIc.replaceChildren(el('div', { class: 'pnB' }, secim.geri ? dg('Geri', 'geri', secim.geri) : null, b, dg('Kapat', 'kapat', () => pnKapat())), el('div', { class: 'pnG' }, ...icler)); pnSon?.(); pnSon = secim.kapaninca || null;
    if (!pn.open) { odakD = D.activeElement; bas = null; pn.showModal(); katman(); }
    const ilk = !TELEFON.matches && pnIc.querySelector('.pnG input,.pnG textarea'); (ilk || b).focus({ preventScroll: true }); return pnIc.lastChild;
  };
  const pnKapat = () => { if (pn.open) pn.close(); };
  pn.addEventListener('close', () => { if (pn.open) return; const f = pnSon; pnSon = null; f?.(); pnIc.replaceChildren(); if (odakD?.isConnected && D.activeElement === D.body) odakD.focus({ preventScroll: true }); katman(); });
  let bas = null; pn.addEventListener('pointerdown', (e) => { bas = e.target; }, true); pn.addEventListener('click', (e) => { if (!bas && e.detail) { e.preventDefault(); e.stopPropagation(); } else if (e.target === pn && bas === pn) pnKapat(); }, true);
  pnIc.addEventListener('scroll', (e) => { if (e.target.classList?.contains('pnG')) e.target.style.touchAction = e.target.scrollTop > 0 ? 'pan-y pinch-zoom' : ''; }, true);
  { let y0 = null, dy = 0, t0 = 0, tam = false; const g = () => pnIc.querySelector('.pnG');
    pnIc.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || e.target.closest('input,textarea,select,.pnB button')) return; if (!e.target.closest('.pnB') && g()?.scrollTop > 0) return; y0 = e.clientY; dy = 0; t0 = e.timeStamp; tam = pn.classList.contains('tam'); });
    pnIc.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = e.clientY - y0; if (Math.abs(dy) < 8) return; if (dy > 0) pn.style.setProperty('--c', dy + 'px'); });
    const bit = (e) => { if (y0 === null) return; y0 = null; pn.style.removeProperty('--c'); const hiz = dy / Math.max(1, e.timeStamp - t0); if (dy < -40 || hiz < -.5 && dy < -20) pn.classList.add('tam'); else if (dy > 90 || hiz > .5 && dy > 30) { if (tam) pn.classList.remove('tam'); else pnKapat(); } };
    pnIc.addEventListener('pointerup', bit); pnIc.addEventListener('pointercancel', bit); }
  let bT = 0; const bild = el('div', { class: 'bd', role: 'status', 'aria-live': 'polite' }), bildir = (m) => { (pn.open ? pn : KOK).append(bild); bild.textContent = m; bild.classList.add('ac'); clearTimeout(bT); bT = setTimeout(() => bild.classList.remove('ac'), 2600 + m.length * 25); };
  const kopyala = async (t) => { try { await navigator.clipboard.writeText(t); bildir('Kopyalandı'); } catch { const a = el('textarea', { class: 'gz' }); a.value = t; (pn.open ? pn : KOK).append(a); a.select(); bildir(D.execCommand('copy') ? 'Kopyalandı' : 'Kopyalanamadı'); a.remove(); } };
  const evSahibi = (v) => { const G = new Set(); let w = W; for (let i = 0; i < 6 && w !== w.parent; i++) { w = w.parent; G.add(w); } for (const x of G) try { x.postMessage(v, '*'); } catch {} };
  const st = (cizim, ad, alt_, is, sinif) => el('button', { type: 'button', class: 'st_' + (sinif ? ' ' + sinif : ''), onclick: is }, cz(cizim), el('span', {}, el('b', {}, ad), alt_ ? el('span', {}, alt_) : null));
  const alan = (ad, oz = {}, cok) => { const g = el(cok ? 'textarea' : 'input', { autocomplete: 'off', ...(cok ? { rows: '3' } : { type: 'text' }), ...oz }); return [el('label', { class: 'al' }, el('span', {}, ad), g), g]; };
  const hataY = () => el('p', { class: 'ht_', role: 'alert' }), ana_ = (ad, is) => { const d = el('button', { type: 'submit', class: 'dgA' }, ad); return d; };
  const formu = (icler, dugme, is) => { const h = hataY(), d = ana_(dugme), f = el('form', { class: 'fr', novalidate: true, onsubmit: async (e) => { e.preventDefault(); if (d.getAttribute('aria-busy')) return; h.textContent = ''; d.setAttribute('aria-busy', 'true'); try { await is(); } catch (x) { h.textContent = x.message || 'Olmadı. Yeniden dene.'; if (!f.isConnected) bildir(h.textContent); } finally { d.removeAttribute('aria-busy'); } } }, ...icler, h, d); return f; };

  /* ---- mesaj seçenekleri ---- */
  const secenek = (id, yalniz) => {
    const m = bul(id); if (!m || m.hal) return; const oda = odaAl(S.oda), tpk = el('div', { class: 'tpS', role: 'group', 'aria-label': 'Tepki ver' }, ...['👍', '❤️', '🔥', '🚀', '😂', '🎉'].map((e) => { const b = !!m.tepki?.find((t) => t.e === e)?.ben; return el('button', { type: 'button', class: b ? 'ben' : null, 'aria-pressed': b ? 'true' : 'false', onclick: () => { pnKapat(); tepki(id, e, !b); } }, e); }));
    pencere(yalniz ? 'Tepki ver' : m.benim ? 'Mesajın' : m.ad, [tpk, yalniz ? null : el('div', { class: 'ls' }, st('yanitla', 'Yanıtla', '', () => { pnKapat(); yanitla(id); }), st('kopya', 'Metni kopyala', '', () => { pnKapat(); kopyala(m.metin); }), m.benim && m.tur === 'text' && !oda?.tur ? st('kalem', 'Düzenle', '', () => { pnKapat(); duzenle(id); }) : null, !m.benim && !m.ai && !m.sistem ? st('sohbet', 'Adıyla seslen', '@' + m.ad.replace(/\s+/g, ''), () => { pnKapat(); ekleYaz('@' + m.ad.replace(/\s+/g, '') + ' '); }) : null, m.benim || S.yonetici ? st('cop', 'Sil', m.benim ? '' : 'Yönetici olarak silersin', () => silSor(id), 'kir') : null), yalniz ? null : el('p', { class: 'nt' }, gunAd(m.ts) + ' ' + saat(m.ts) + (m.duz ? ' · düzenlendi ' + saat(m.duz) : ''))].filter(Boolean));
  };
  const silSor = (id) => pencere('Mesaj silinsin mi?', [el('p', { class: 'nt' }, 'Herkesin ekranından kalkar, geri getirilemez.'), el('div', { class: 'ik' }, el('button', { type: 'button', class: 'dgm', onclick: pnKapat }, 'Vazgeç'), el('button', { type: 'button', class: 'dgA kir', onclick: () => { pnKapat(); sil(id); } }, 'Sil'))]);
  /* basılı tut = seçenekler; sağa çek = yanıtla */
  { let t = 0, e0 = null, x0 = 0, y0 = 0, dx = 0, yon = 0; const birak = () => { clearTimeout(t); if (e0) { const e = e0; e0 = null; e.classList.remove('cek'); e.style.removeProperty('--x'); if (yon === 1 && dx > 56) yanitla(e.dataset.id); } };
    akis.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; const m = e.target.closest('.ms[data-id]'); if (!m || !bul(m.dataset.id) || bul(m.dataset.id).hal) return; e0 = m; x0 = e.clientX; y0 = e.clientY; dx = yon = 0; clearTimeout(t); t = setTimeout(() => { if (e0 && !yon) { const id = e0.dataset.id; e0 = null; navigator.vibrate?.(12); akis._uzun = Date.now(); secenek(id); } }, 460); });
    akis.addEventListener('pointermove', (e) => { if (!e0) return; dx = e.clientX - x0; const dy = e.clientY - y0; if (!yon && Math.hypot(dx, dy) > 9) { yon = Math.abs(dx) > Math.abs(dy) * 1.4 && dx > 0 ? 1 : 2; clearTimeout(t); if (yon === 1) e0.classList.add('cek'); } if (yon === 1) e0.style.setProperty('--x', Math.max(0, Math.min(72, dx * .8)) + 'px'); });
    for (const o of ['pointerup', 'pointercancel']) akis.addEventListener(o, birak); akis.addEventListener('contextmenu', (e) => { const m = e.target.closest('.ms[data-id]'); if (!m || e.target.closest('a')) return; if (TELEFON.matches) e.preventDefault(); });
    akis.addEventListener('click', (e) => { if (Date.now() - (akis._uzun || 0) < 700) { e.preventDefault(); e.stopPropagation(); } }, true); }

  /* ---- yazı kutusu ---- */
  const boyla = () => { kutu.style.height = 'auto'; kutu.style.height = Math.min(kutu.scrollHeight, Math.max(44, Math.min(168, innerHeight * .34))) + 'px'; const n = kutu.value.length; sayac.hidden = n < 1300; sayac.textContent = String(1500 - n); gonD.classList.toggle('dolu', !!kutu.value.trim()); };
  const taslakYaz = () => { if (S.duz) return; const v = kutu.value; if (v.trim() && S.oda !== 'iletisim') S.taslak[S.oda] = v; else delete S.taslak[S.oda]; sak.jsKoy('tc_taslak_v1', S.taslak); }, taslakAl = () => { kutu.value = S.taslak[S.oda] || ''; boyla(); };
  const ekleYaz = (t) => { const a = kutu.selectionStart ?? kutu.value.length, v = kutu.value; kutu.value = v.slice(0, a) + (a && !/\s$/.test(v.slice(0, a)) && t.startsWith('@') ? ' ' : '') + t + v.slice(kutu.selectionEnd ?? a); kutu.focus(); const p = kutu.value.length - (v.length - (kutu.selectionEnd ?? a)); boyla(); taslakYaz(); void p; };
  const seritYaz = () => { const y = S.duz || S.yanit; serit.hidden = !y; if (!y) return serit.replaceChildren(); serit.replaceChildren(cz(S.duz ? 'kalem' : 'yanitla'), el('span', {}, el('b', {}, S.duz ? 'Mesajı düzenliyorsun' : (y.benim ? 'Kendi mesajını' : y.ad) + (y.benim ? ' yanıtlıyorsun' : ' adlı kişiye yanıt')), el('span', {}, y.metin.replace(/\s+/g, ' ').slice(0, 120))), dg('Vazgeç', 'kapat', () => { if (S.duz) { S.duz = null; taslakAl(); } S.yanit = null; seritYaz(); kutu.focus(); })); };
  const yanitla = (id) => { const m = bul(id); if (!m || m.hal) return; if (S.duz) { S.duz = null; taslakAl(); } S.yanit = m; seritYaz(); kutu.focus(); if (tut) enAlt(); };
  const duzenle = (id) => { const m = bul(id); if (!m) return; taslakYaz(); S.yanit = null; S.duz = m; kutu.value = m.metin; boyla(); seritYaz(); kutu.focus(); kutu.setSelectionRange(m.metin.length, m.metin.length); };
  const kutuHal = () => { const o = odaAl(S.oda); alt.classList.toggle('yok', o?.tur === 'akis'); kutu.placeholder = o?.tur === 'ozel' ? MK.ipucu() : o?.id === 'yapay-zeka' ? 'Class AI’ya sor' : 'Mesaj yaz'; kutu.setAttribute('aria-label', kutu.placeholder); artiD.hidden = o?.tur === 'ozel'; boyla(); };
  const KOMUT = [['anket', 'Anket aç', 'anket', () => anketAc()], ['gorusme', 'Görüntülü görüşme', 'kamera', () => gorusmeAc()], ['form', 'Google Form', 'form', () => formAc()], ['oda', 'Yeni oda aç', 'kare', () => odaAcPen()], ['ara', 'Mesajlarda ara', 'ara', () => araAc()], ['iletisim', 'Yöneticiye yaz', 'zarf', () => odaGec('iletisim')], ['ad', 'Adını değiştir', 'kisi', () => adAc()]];
  let onL = [], onI = 0; const onKapat = () => { onL = []; oner.hidden = true; oner.replaceChildren(); kutu.removeAttribute('aria-activedescendant'); };
  const onCiz = () => { oner.replaceChildren(...onL.map((x, i) => el('button', { type: 'button', role: 'option', id: 'on' + i, tabindex: '-1', 'aria-selected': i === onI ? 'true' : 'false', onpointerdown: (e) => e.preventDefault(), onclick: () => onSec(i) }, cz(x.c), el('b', {}, x.ad), x.alt ? el('span', {}, x.alt) : null))); oner.hidden = !onL.length; if (onL.length) kutu.setAttribute('aria-activedescendant', 'on' + onI); };
  const onSec = (i) => { const x = onL[i]; onKapat(); if (x) x.is(); };
  const onBak = () => {
    const o = odaAl(S.oda); if (o?.tur || S.duz) return onKapat(); const v = kutu.value.slice(0, kutu.selectionStart); let m;
    if ((m = v.match(/^\/([\p{L}]*)$/u))) onL = KOMUT.filter((k) => k[0].startsWith(sade(m[1]))).map((k) => ({ ad: k[1], alt: '/' + k[0], c: k[2], is: () => { kutu.value = kutu.value.slice(m[0].length).trimStart(); boyla(); taslakYaz(); k[3](); } }));
    else if ((m = v.match(/(?:^|\s)@([\p{L}\p{N}_-]{0,20})$/u))) { const q = sade(m[1]), ad = new Map([['ai', { ad: '@ai', alt: 'Yapay zekâ yanıtlar', c: 'yildiz' }]]); for (const x of hepsi().reverse()) if (!x.benim && !x.ai && !x.sistem && ad.size < 6) { const k = x.ad.replace(/\s+/g, ''); if (!ad.has(sade(k))) ad.set(sade(k), { ad: '@' + k, c: 'kisi' }); } onL = [...ad].filter(([k]) => k.startsWith(q)).map(([, x]) => ({ ...x, is: () => { const b = kutu.selectionStart, bas = b - m[1].length - 1; kutu.value = kutu.value.slice(0, bas) + x.ad + ' ' + kutu.value.slice(b); const p = bas + x.ad.length + 1; kutu.focus(); kutu.setSelectionRange(p, p); boyla(); taslakYaz(); } })); }
    else onL = []; onI = 0; onCiz();
  };
  kutu.addEventListener('input', () => { boyla(); taslakYaz(); onBak(); if (kutu.value.trim()) { if (Date.now() - yaziyorT > 4500) { yaziyorT = Date.now(); hareket(); if (S.burada > 1) bakHemen(); } else yaziyorT = Date.now(); } else yaziyorT = 0; });
  kutu.addEventListener('blur', () => setTimeout(onKapat, 150));
  kutu.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (onL.length) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); onI = (onI + (e.key === 'ArrowDown' ? 1 : -1) + onL.length) % onL.length; return onCiz(); } if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); return onSec(onI); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return onKapat(); } }
    if (e.key === 'Enter' && !e.shiftKey && !TELEFON.matches) { e.preventDefault(); gonder(); }
    if (e.key === 'Escape' && (S.duz || S.yanit)) { e.preventDefault(); if (S.duz) { S.duz = null; taslakAl(); } S.yanit = null; seritYaz(); }
    if (e.key === 'ArrowUp' && !kutu.value) { const m = [...S.L].reverse().find((x) => x.benim && x.tur === 'text'); if (m) { e.preventDefault(); duzenle(m.id); } }
  });
  const gonder = async (soz) => {
    const hazir = typeof soz === 'string', v = (hazir ? soz : kutu.value).trim(), o = odaAl(S.oda); if (!v || !o || o.tur === 'akis') return void kutu.focus(); onKapat();
    const bosalt = () => { if (hazir) return; kutu.value = ''; boyla(); taslakYaz(); yaziyorT = 0; };
    if (o.tur === 'ozel') { if (MK.is) return void bildir('Önceki mesaj gidiyor.'); bosalt(); return MK.yaz(v); }
    if (S.duz) { const m = S.duz, oda = S.oda; if (v === m.metin) { S.duz = null; seritYaz(); return taslakAl(); } const g = geriAl(); S.duz = null; seritYaz(); taslakAl(); degistir(m.id, (x) => ({ ...x, metin: v, duz: Date.now() })); ciz(); return void isle('sohbetDuzenle', { id: m.id, metin: v }, g).catch(() => { if (S.oda !== oda) return; duzenle(m.id); kutu.value = v; boyla(); }); }
    const git_ = () => { const y = S.yanit; bosalt(); S.yanit = null; seritYaz(); mesajYolla({ metin: v, yanit: y ? { id: y.id, ad: y.benim ? adim() : y.ad, metin: y.metin.replace(/\s+/g, ' ').slice(0, 100) } : null }); if (!TELEFON.matches || D.activeElement === kutu) kutu.focus(); };
    if (!S.ad && !sak.al('tc_misafir', '')) return adAc('', git_, true); git_();
  };

  /* ---- "+" menüsü ---- */
  const kare = (cizim, ad, is) => el('button', { type: 'button', class: 'kr', onclick: is }, el('span', {}, cz(cizim)), ad);
  const sesVar = () => { const T = W.SpeechRecognition || W.webkitSpeechRecognition, p = D.permissionsPolicy || D.featurePolicy; return T && (!p?.allowsFeature || p.allowsFeature('microphone')) ? T : null; };
  const artiAc = () => odaAl(S.oda)?.tur ? bildir('Bu odaya mesaj yazılmıyor.') : pencere('Ekle', [el('div', { class: 'krL' }, kare('yildiz', 'Class AI’ya sor', () => { pnKapat(); if (S.oda !== 'yapay-zeka' && !/@ai\b/.test(kutu.value)) { if (kutu.value.length > 1496) return bildir('Mesaj çok uzun, biraz kısalt.'); kutu.value = '@ai ' + kutu.value; boyla(); taslakYaz(); } kutu.focus(); }), kare('anket', 'Anket', () => anketAc()), kare('kamera', 'Görüşme', () => gorusmeAc()), kare('form', 'Google Form', () => formAc()), kare('gulen', 'Emoji', () => emojiAc()), sesVar() ? kare('mikrofon', 'Sesle yaz', () => { pnKapat(); sesle(); }) : null, kare('kare', 'Yeni oda', () => odaAcPen()), kare('zarf', 'Yöneticiye yaz', () => { pnKapat(); odaGec('iletisim'); }))]);
  const emojiAc = () => pencere('Emoji', [el('div', { class: 'em' }, ...[...new Intl.Segmenter('tr').segment('😀😄😁😂🤣😊😉😍😘🥰😎🤩🥳🙂🙃😅😇🤔🤨😐😴😢😭😤😡🥺😱🤯🤗🤝👍👎👌✌️🤞👏🙌🙏💪👋❤️🧡💛💚💙💜🔥✨🎉🎁🎮🎧🎬🚀⚽☕🍕🌙☀️🌈✅❌❗❓')].map((x) => el('button', { type: 'button', 'aria-label': x.segment, onclick: () => { ekleYaz(x.segment); bildir(x.segment + ' eklendi'); } }, x.segment)))], { geri: () => artiAc() });
  const sesle = () => { const T = sesVar(); if (!T) return; try { const r = new T(); r.lang = 'tr-TR'; r.interimResults = false; r.onresult = (e) => ekleYaz(e.results[0][0].transcript + ' '); r.onerror = (e) => bildir(e.error === 'not-allowed' ? 'Mikrofon izni verilmedi.' : 'Ses anlaşılamadı.'); r.start(); bildir('Dinliyorum…'); } catch { bildir('Bu cihazda sesle yazma açılamadı.'); } };
  const paylasSonu = (b) => { pnKapat(); void b; };
  const anketAc = () => {
    const [sE, s] = alan('Soru', { maxlength: '180', placeholder: 'Cuma ne oynayalım?' }), L = el('div', { class: 'cL' }), ekle = el('button', { type: 'button', class: 'dgm', onclick: () => sec(true) }, cz('arti'), 'Seçenek ekle');
    const sec = (odak) => { const n = L.childElementCount; if (n >= 6) return; const [e, g] = alan('Seçenek ' + (n + 1), { maxlength: '80' }); L.append(e); ekle.hidden = n + 1 >= 6; if (odak) g.focus(); }; sec(); sec();
    pencere('Anket aç', [formu([sE, L, ekle], 'Anketi paylaş', async () => { const T = [...L.querySelectorAll('input')].map((x) => x.value.trim()).filter(Boolean), q = s.value.trim(); if (!q) throw new Error('Bir soru yaz.'); if (new Set(T.map(sade)).size < 2) throw new Error('En az iki ayrı seçenek yaz.'); mesajYolla({ metin: q, tur: 'poll', ek_: { soru: q, sec: T }, ek: { soru: q, sec: T.map((m) => ({ m, n: 0, ben: 0 })) } }); paylasSonu(); })], { geri: () => artiAc() });
  };
  const gorusmeAc = () => {
    const [bE, b] = alan('Görüşmenin adı (istersen)', { maxlength: '90', placeholder: 'Oyun gecesi' }), [uE, u] = alan('Google Meet bağlantın varsa yapıştır', { maxlength: '300', inputmode: 'url', placeholder: 'meet.google.com/abc-defg-hij' });
    pencere('Görüntülü görüşme', [formu([bE, uE, el('p', { class: 'nt' }, 'Bağlantı yazmazsan ücretsiz bir Jitsi odası açılır; odaya ilk giren kişi oturum açar.')], 'Görüşmeyi paylaş', async () => { let a = u.value.trim(); if (a && !/^https?:/i.test(a)) a = 'https://' + a; if (a && !/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i.test(a)) throw new Error('Bağlantı meet.google.com/abc-defg-hij gibi olmalı.'); const ad = b.value.trim() || 'Görüntülü görüşme', tur = a ? 'meet' : 'jitsi'; mesajYolla({ metin: ad, tur, ek_: { baslik: ad, url: a }, ek: { baslik: ad, url: a } }); paylasSonu(); })], { geri: () => artiAc() });
  };
  const formAc = () => {
    const [uE, u] = alan('Hazır formun bağlantısı', { maxlength: '400', inputmode: 'url', placeholder: 'forms.gle/…' }), [bE, b] = alan('Başlık', { maxlength: '120', placeholder: 'Görüş anketi' }), [aE, a] = alan('Açıklama (istersen)', { maxlength: '260' }), L = el('div', { class: 'cL' });
    const soru = (odak) => { const n = L.childElementCount; if (n >= 10) return; const [e, g] = alan('Soru ' + (n + 1), { maxlength: '200' }), [sE, s] = alan('Seçenekler (virgülle ayır)', { maxlength: '600' }), t = el('select', { 'aria-label': 'Soru ' + (n + 1) + ' cevap türü', onchange: () => { sE.hidden = t.value !== 'secim'; } }, el('option', { value: 'kisa' }, 'Kısa cevap'), el('option', { value: 'uzun' }, 'Uzun cevap'), el('option', { value: 'secim' }, 'Seçmeli')); sE.hidden = true; const k = el('div', { class: 'so' }, e, t, sE); k._al = () => ({ metin: g.value.trim(), tip: t.value, sec: s.value.split(',').map((x) => x.trim()).filter(Boolean) }); L.append(k); if (odak) g.focus(); }; soru();
    const yeni = formu([bE, aE, L, el('button', { type: 'button', class: 'dgm', onclick: () => soru(true) }, cz('arti'), 'Soru ekle')], 'Formu aç ve paylaş', async () => { if (!b.value.trim()) throw new Error('Formun bir başlığı olmalı.'); const Q = [...L.children].map((x) => x._al()).filter((x) => x.metin); if (!Q.length) throw new Error('En az bir soru yaz.'); if (Q.some((q) => q.tip === 'secim' && q.sec.length < 2)) throw new Error('Seçmeli soruya en az iki seçenek yaz.'); const c = await cagir('sohbetForm', { oda: S.oda, id: yeniNo(), baslik: b.value, aciklama: a.value, sorular: Q }); S.sira++; tut = true; al(c, { alt: 2 }); if (yeni.isConnected) pnKapat(); else bildir('Form paylaşıldı'); });
    const hazir = formu([uE], 'Bağlantıyı paylaş', async () => { let x = u.value.trim(); if (x && !/^https?:/i.test(x)) x = 'https://' + x; if (!/^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/i.test(x)) throw new Error('Bu bir Google Form bağlantısı değil.'); if (/\/edit/i.test(x)) throw new Error('Bu, formu düzenleme bağlantısı. Google Forms’ta “Gönder” düğmesindeki bağlantıyı yapıştır.'); mesajYolla({ metin: 'Google Form', tur: 'form', ek_: { baslik: 'Google Form', url: x }, ek: { baslik: 'Google Form', url: x } }); pnKapat(); });
    hazir.hidden = true; pencere('Google Form', [sekme([['Yeni form', yeni], ['Hazır form', hazir]]), yeni, hazir], { geri: () => artiAc() });
  };
  const sekme = (T, secili = 0, is) => { const B = T.map(([ad, h], i) => el('button', { type: 'button', 'aria-pressed': i === secili ? 'true' : 'false', onclick: () => { B.forEach((b, j) => b.setAttribute('aria-pressed', i === j ? 'true' : 'false')); if (is) is(h); else T.forEach(([, x], j) => { x.hidden = i !== j; }); } }, ad)); return el('div', { class: 'sk', role: 'group' }, ...B); };
  const formGoster = (e) => { const u = guvenli(e.cerceve); if (!u || u.host !== 'docs.google.com') return dis(e.url)?.(); pencere(e.baslik, [el('iframe', { class: 'cr', src: u.href, title: e.baslik, loading: 'lazy' }), el('a', { class: 'dgm', href: guvenli(e.url)?.href || null, target: '_blank', rel: 'noopener noreferrer' }, cz('paylas'), 'Yeni sekmede aç')], { sinif: 'genis tam' }); };

  /* ---- ad, oda, arama, menü ---- */
  const adAc = (neden, sonra, ilk) => {
    const [e, g] = alan('Adın', { maxlength: '32', placeholder: misafir(), value: S.ad, autocomplete: 'nickname' }); let oldu = false;
    const koy = (v) => { S.ad = v; sak.koy('tc_name_v1', v); if (!v) sak.koy('tc_misafir', '1'); oldu = true; benCiz(); ciz(); };
    pencere(ilk ? 'Sana nasıl seslenelim?' : 'Adın', [neden ? el('p', { class: 'nt' }, neden) : null, formu([e], ilk ? 'Kaydet ve gönder' : 'Kaydet', async () => { const v = g.value.replace(/\s+/g, ' ').trim(); if (v && v.length < 2) throw new Error('En az iki harf yaz.'); koy(v); pnKapat(); sonra?.(); if (!sonra) bildir(v ? 'Adın: ' + v : 'Misafir olarak devam ediyorsun'); }), ilk ? el('button', { type: 'button', class: 'dgm', onclick: () => { koy(''); pnKapat(); sonra?.(); } }, 'Misafir olarak gönder') : null].filter(Boolean)); void oldu; if (TELEFON.matches) g.focus();
  };
  const odaAcPen = () => { yanAc(false); const [aE, a] = alan('Odanın adı', { maxlength: '36', placeholder: 'Oyun gecesi' }), [cE, c] = alan('Ne konuşulacak? (istersen)', { maxlength: '120' }); pencere('Yeni oda', [formu([aE, cE, el('p', { class: 'nt' }, 'Odayı herkes görür. Sonra yalnız sen silebilirsin.')], 'Odayı aç', async () => { if (a.value.trim().length < 2) throw new Error('Oda adı en az iki harf olmalı.'); const r = await cagir('sohbetOdaAc', { odaAd: a.value, aciklama: c.value }); S.odalar = r.odalar; S.ov = r.ov; pnKapat(); odaGec(r.oda); })]); };
  const odaBilgi = () => { const o = odaAl(S.oda); if (!o) return; pencere(o.ad, [el('p', { class: 'nt' }, o.aciklama + (o.acan ? ' · ' + o.acan + ' açtı' : '')), el('div', { class: 'ls' }, o.tur ? null : st('ara', 'Mesajlarda ara', '', () => araAc()), st('bag', 'Odanın bağlantısını kopyala', '', () => { pnKapat(); kopyala(EXEC + '?room=' + encodeURIComponent(o.id)); }), o.tur ? null : st('indir', 'Konuşmayı indir', 'Ekrandaki mesajlar, yazı dosyası olarak', () => { pnKapat(); indir(); }), o.benim || (o.acan && S.yonetici) ? st('cop', 'Odayı sil', 'Bütün mesajlarıyla', () => pencere('“' + o.ad + '” silinsin mi?', [el('p', { class: 'nt' }, 'Oda ve içindeki bütün mesajlar herkes için silinir, geri getirilemez.'), formu([], 'Odayı sil', async () => { const c = await cagir('sohbetOdaSil', { oda: o.id }); S.odalar = c.odalar; S.ov = c.ov; delete S.gorulen[o.id]; pnKapat(); odaGec('genel', { zorla: 1 }); bildir('Oda silindi'); })]), 'kir') : null)]); };
  const indir = () => { const a = el('a', { download: 'sohbet-' + S.oda + '.txt', href: URL.createObjectURL(new Blob([hepsi().map((m) => '[' + new Date(m.ts).toLocaleString('tr-TR') + '] ' + m.ad + ': ' + m.metin).join('\n')], { type: 'text/plain;charset=utf-8' })) }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); bildir('İndiriliyor'); };
  const araAc = () => {
    const g = el('input', { type: 'search', class: 'arK', placeholder: 'Bütün odalarda ara', 'aria-label': 'Bütün odalarda ara', maxlength: '60', autocomplete: 'off', enterkeyhint: 'search' }), L = el('div', { class: 'arL', role: 'status' }); let t = 0, n = 0;
    const isaret = (s, q) => { const i = sade(s).indexOf(q); return i < 0 || sade(s).length !== s.length ? [s] : [s.slice(0, i), el('mark', {}, s.slice(i, i + q.length)), s.slice(i + q.length)]; };
    const ara = async () => { const v = g.value.trim(), no = ++n; if (v.length < 2) return L.replaceChildren(el('p', { class: 'nt' }, 'En az iki harf yaz.')); L.setAttribute('aria-busy', 'true'); try { const c = await cagir('sohbetAra', { metin: v }); if (no !== n) return; L.replaceChildren(...(c.sonuc.length ? [el('p', { class: 'nt' }, c.hepsi + ' mesaj' + (c.hepsi > c.sonuc.length ? ', en yeni ' + c.sonuc.length : '')), ...c.sonuc.map((x) => el('button', { type: 'button', class: 'arS', onclick: async () => { pnKapat(); yanAc(false); if (S.oda !== x.oda) { odaGec(x.oda); for (let i = 0; i < 60 && !S.hazir; i++) await new Promise((r) => setTimeout(r, 100)); } git(x.id); } }, el('span', {}, el('b', {}, x.ad), el('span', {}, x.odaAd + ' · ' + kisaZaman(x.ts))), el('span', {}, ...isaret(x.metin, sade(v)))))] : [el('p', { class: 'nt' }, 'Sonuç yok.')])); } catch (e) { if (no === n) L.replaceChildren(el('p', { class: 'ht_' }, e.message)); } finally { if (no === n) L.removeAttribute('aria-busy'); } };
    g.addEventListener('input', () => { clearTimeout(t); t = setTimeout(ara, 350); }); g.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(t); ara(); } }); pencere('Ara', [g, L], { sinif: 'uzun' }); g.focus();
  };
  const menuAc = () => pencere('Seçenekler', [el('div', { class: 'ls' }, st('ara', 'Mesajlarda ara', '', () => araAc()), st('kisi', 'Adın', adim(), () => adAc()), st('bag', 'Bu oda', odaAl(S.oda)?.ad || '', () => odaBilgi()), st('zarf', 'Yöneticiye yaz', 'Mesajın yalnız yöneticiye gider', () => { pnKapat(); odaGec('iletisim'); }),
    el('button', { type: 'button', class: 'st_', role: 'switch', 'aria-checked': S.ses ? 'true' : 'false', onclick: (e) => { S.ses = !S.ses; sak.koy('tc_sound_v1', S.ses ? '1' : '0'); e.currentTarget.setAttribute('aria-checked', S.ses ? 'true' : 'false'); if (S.ses) bip(); } }, cz('ses'), el('span', {}, el('b', {}, 'Yeni mesaj sesi')), el('span', { class: 'an', 'aria-hidden': 'true' })),
    el('div', { class: 'st_ dz' }, cz('ay'), el('span', {}, el('b', {}, 'Görünüm')), sekme([['Koyu', 'dark'], ['Açık', 'light'], ['Otomatik', 'auto']], ['dark', 'light', 'auto'].indexOf(tema.hal), (h) => { tema.kur(h); sak.koy('tc_theme_v1', h); })),
    S.yonetici ? st('kilit', 'Yönetici modundan çık', 'Bu cihazda açık', async () => { pnKapat(); try { await cagir('sohbetYonetici', { adim: 'cik' }); S.yonetici = false; benCiz(); bildir('Yönetici modu kapandı'); } catch (e) { bildir(e.message); } }) : st('kilit', 'Yönetici girişi', 'Site sahibinin e-postasına kod gider', () => yoneticiAc()))]);
  const yoneticiAc = () => pencere('Yönetici girişi', [formu([el('p', { class: 'nt' }, 'Site sahibinin e-postasına altı haneli bir kod gönderilir. Kodu yazınca bu cihazda her mesajı ve odayı silebilirsin.')], 'Kodu gönder', async () => { await cagir('sohbetYonetici', { adim: 'iste' }); const [e, g] = alan('E-postana gelen kod', { inputmode: 'numeric', maxlength: '7', autocomplete: 'one-time-code' }); pencere('Kodu yaz', [formu([e], 'Giriş yap', async () => { await cagir('sohbetYonetici', { adim: 'gir', kod: g.value }); S.yonetici = true; benCiz(); pnKapat(); bildir('Yönetici modu açık'); })], { geri: () => yoneticiAc() }); g.focus(); })], { geri: () => menuAc() });

  /* ---- yöneticiye yaz: üç adım, sohbet gibi ---- */
  const MK = { L: [], adim: 'ad', ad: '', ep: '', son: '', is: false,
    ipucu: () => ({ ad: 'Adını yaz', ep: 'E-posta adresin', metin: 'Mesajını yaz' }[MK.adim]),
    de: (metin, cip) => MK.L.push({ id: 'k' + MK.L.length, ad: 'Topicroom', iz: '0', metin, ts: Date.now(), tur: 'text', cip }), ben: (metin, hal) => { const m = { id: 'k' + MK.L.length, ad: 'Sen', benim: 1, metin, ts: Date.now(), tur: 'text', hal }; MK.L.push(m); return m; },
    bas() { MK.L = []; MK.adim = 'ad'; MK.ep = sak.al('tc_email_v1', ''); MK.de('Merhaba! Mesajını yalnız yönetici görecek. Üç kısa adım var.\n**Adın ne?**', S.ad ? [[S.ad, () => MK.yaz(S.ad)]] : null); },
    async yaz(v) {
      if (MK.is) return;
      if (MK.adim === 'ad') { MK.ben(v); if (v.length < 2) MK.de('En az iki harf yaz.'); else { MK.ad = v.slice(0, 60); MK.adim = 'ep'; MK.de('Memnun oldum, ' + MK.ad.replace(/[*_~`]/g, '') + '.\n**Sana dönebilmemiz için e-posta adresin?**', [...(MK.ep ? [[MK.ep, () => MK.yaz(MK.ep)]] : []), ['Yazmak istemiyorum', () => { MK.ben('Yazmak istemiyorum'); MK.ep = ''; MK.adim = 'metin'; MK.de('Olur, ama sana dönemeyiz.\n**Mesajını yaz.**', MK.tur()); mektupCiz(); }]]); } }
      else if (MK.adim === 'ep') { MK.ben(v); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) MK.de('Bu bir e-posta adresine benzemiyor. ornek@posta.com gibi yaz.'); else { MK.ep = v; sak.koy('tc_email_v1', v); MK.adim = 'metin'; MK.de('**Mesajını yaz**, doğrudan yöneticiye gitsin.', MK.tur()); } }
      else { const m = MK.ben(v, 'gidiyor'); MK.is = true; mektupCiz(); try { const c = await cagir('sohbetIletisim', { source: KAYNAK, name: MK.ad, email: MK.ep, message: v }); m.hal = ''; MK.de(c.message + (c.mailSent && MK.ep ? '\nCevap ' + MK.ep + ' adresine gelecek.' : '') + '\nEklemek istediğin bir şey varsa yazabilirsin.', [['Genel sohbete dön', () => odaGec('genel')]]); } catch (e) { m.hal = 'hata'; m.hata = e.kod === 'ag' ? 'İletilemedi, bağlantı yok' : e.message; if (e.kod === 'kurulum') return kurulumEksik(); } finally { MK.is = false; } }
      mektupCiz();
    },
    tur: () => ['Öneri', 'Hata bildirimi', 'İş birliği'].map((t) => [t, () => { kutu.value = t + ': '; boyla(); kutu.focus(); }]) };
  const mektupCiz = () => {
    if (S.oda !== 'iletisim') return; if (!MK.L.length) MK.bas(); D_.clear(); cizilen = '';
    ic.replaceChildren(...MK.L.map((m, i) => { const o = MK.L[i - 1], s = MK.L[i + 1], e = mesajKur(m, { bas: !o || !!o.benim !== !!m.benim, son: !s || !!s.benim !== !!m.benim }); e.querySelector('.ar')?.remove(); delete e.dataset.id; if (m.hal === 'hata') { e._dr.className = 'dr hata'; e._dr.append(cz('uyari'), el('span', {}, m.hata), el('button', { type: 'button', onclick: () => { MK.L.splice(i, 1); MK.yaz(m.metin); } }, 'Yeniden dene')); } else if (m.hal) durumYaz(e, m); if (m.cip && i === MK.L.length - 1) e.querySelector('.kt').append(el('div', { class: 'cp' }, ...m.cip.map(([a, is]) => el('button', { type: 'button', class: 'dgm', onclick: is }, a)))); return e; }));
    kutuHal(); enAlt();
  };

  /* ---- Classroom akışı ---- */
  const DR = { c: null, hata: '', is: false };
  const dersCiz = async (yenile) => {
    const goster = () => { if (S.oda !== 'classroom') return; const L = DR.c?.liste || []; ic.replaceChildren(...(L.length ? L.map((x) => el('article', { class: 'ds' }, el('div', { class: 'us' }, el('b', {}, x.kisi || x.ders || 'Classroom'), x.ts ? el('time', {}, gunAd(x.ts) + ' ' + saat(x.ts)) : null), x.baslik ? el('h3', {}, x.baslik) : null, el('div', { class: 'bl' }, ...yazi(x.metin), ...eklerden({ metin: x.metin })), x.url ? baglanti(x.url, 'Classroom’da aç') : null)) : [el('div', { class: 'bos' }, cz('kitap'), el('b', {}, DR.is ? 'Yükleniyor…' : DR.hata || 'Henüz paylaşım yok'))]), DR.is ? '' : el('div', { class: 'cp or' }, el('button', { type: 'button', class: 'dgm', onclick: () => dersCiz(true) }, cz('yenile'), 'Yenile'), el('button', { type: 'button', class: 'dgm', onclick: () => odaGec('genel') }, 'Genel sohbette konuş'))); akis.scrollTop = 0; tut = false; asagi.hidden = true; };
    if (DR.is) return goster(); if (DR.c && !yenile) return goster(); DR.is = true; DR.hata = ''; goster(); try { DR.c = await cagir('sohbetDers', { yenile: !!yenile }); } catch (e) { DR.hata = e.message; } finally { DR.is = false; goster(); }
  };

  /* ---- başlangıç ---- */
  const kisayol = (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); araAc(); } if (e.key === 'Escape' && KOK.classList.contains('acik')) yanAc(false); };
  D.addEventListener('keydown', kisayol); kutu.addEventListener('focus', () => { if (tut) setTimeout(() => enAlt(), 250); });
  W.addEventListener('message', (e) => { const v = e.data; if (v && typeof v === 'object' && (v.type === 'topicroom_theme_sync' || v.type === 'freeroam_theme_sync')) tema.kur(v.theme, v.accent, v.bg); });
  matchMedia('(prefers-color-scheme:light)').addEventListener('change', () => tema.kur());
  /* oda listesini de parmakla kapat */
  { let x0 = null; yan.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') x0 = e.clientX; }); yan.addEventListener('pointerup', (e) => { if (x0 !== null && x0 - e.clientX > 60) yanAc(false); x0 = null; }); }
  const gomulu = () => { if (ay('embed') === '1') return true; const A = location.ancestorOrigins; return A ? [...A].some((o) => !/(^|\.)(google|googleusercontent)\.com$/.test(o.replace(/^https?:\/\//, ''))) : false; };
  tema.kur(ay('theme') || sak.al('tc_theme_v1', 'dark'), ay('accent'), ay('bg')); K.setAttribute('data-source', KAYNAK); KOK.classList.toggle('gom', gomulu());
  KOK.replaceChildren(ray, yan, perde, ana, pn); benCiz();
  for (const b of S.bekleyen) { b.yolda = 0; if (b.hal !== 'hata') { b.hal = 'gidiyor'; b.kod = 'ag'; } }
  let ilk = null; try { ilk = JSON.parse(ay('ilk') || 'null'); } catch {}
  const istenen = ay('room'); S.oda = istenen && istenen !== 'genel' ? istenen : ilk?.oda || 'genel';
  if (ilk?.ok) al(ilk, { alt: 1 }); const o0 = odaAl(S.oda); if (S.odalar.length && !o0) S.oda = 'genel'; if (o0?.tur || (ilk && S.oda !== ilk.oda)) odaGec(S.oda, { zorla: 1 }); else { ciz({ alt: 1 }); taslakAl(); kutuHal(); baslikYaz(); S.v = ''; bakHemen(); }
  evSahibi({ type: 'topicroom_widget_ready' }); if (gomulu() && !ay('theme')) evSahibi({ type: 'topicroom_request_theme' });
})();
