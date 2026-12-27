/* Plus paneli 1 — her siteye tek satırla takılan sohbet ve yorum paneli.

   Takma:   <script src="https://aleyulala.github.io/class/docs/panel/panel-1.js" async="async"></script>

   İsteğe bağlı ayarlar (aynı satıra yazılır):
     data-depo="https://script.google.com/macros/s/…/exec"   mesajların saklandığı yer (Kod.gs). Yazılmazsa depo.json'daki adres; "deneme" = yalnız bu tarayıcı
     data-ad="#Sohbet"      panelin adı
     data-oda="genel"       tek oda. Yazılmazsa: yazı sayfasında o yazının odası + Genel, öteki sayfalarda Genel
     data-yer="#secici"     panel pencere olarak açılmaz, bu öğenin içinde durur
     data-dugme="hayir"     köşedeki yuvarlak düğme çıkmaz (sayfada yorum düğmesi varsa zaten çıkmaz); "evet" = o durumda da çıkar; sayı = alttan uzaklık (px).
                            Altında menü ya da yazı kutusu varsa düğme kendiliğinden yükselir; mesaj yeri bağlı değilse hiç çıkmaz
     data-renk="#60cdff"    ana renk. Yazılmazsa siteden alınır
   Siteden açmak için: data-plus-ac taşıyan her öğe ya da plusPanel.ac().
   Yazının altında "Yorumlar" düğmesi: oraya <div data-plus-yorum="data-plus-yorum"></div> konur, düğmeyi panel koyar (panel yüklenemezse öğenin kendi içeriği durur).
   Köşeler: bütün kutular sitedeki etiket kutuları gibi (--pu-ks, 12px); yalnız kişi resimleri yuvarlaktır.

   Saat simgesi: sitenin bütün yazılarındaki son yorumlar. Plus UI temasının kendi eski yorum penceresi hiçbir yerden açılmaz; tema onu açmak isterse bu panel açılır.

   Nasıl çalışır: her şey kendi gölge ağacında (Shadow DOM) durur; sitenin teması paneli, panel de siteyi bozamaz. Renkleri siteden alır.
   Kurallar: mesajlar ve adlar yalnız düz metin olarak basılır, HTML çalışmaz; bağlantı yalnız http/https; kaydolmayan mesaja "gönderildi" denmez,
   yazı kaybolmaz ("Yeniden dene"). Blogger'ın eski yorumları yalnız okunur olarak aynı listede görünür. Mesaj yeri bağlı değilse sitenin
   kendi düğmelerine karışılmaz; Blogger temasında panel yine açılır, yazma işi Google'ın kendi kutusuyla olur. Blogger, Google Apps Script (iç içe çerçeve) ve düz sayfa (GitHub Pages) denenmiştir: tests/e2e/panel.e2e.mjs.
   Siteler bağlandıktan sonra burada yalnız hata düzeltilir; davranış değişikliği panel-2.js'e yazılır. */
(() => {
  'use strict';
  const me = document.currentScript;
  if (!me || window.plusPanel || !CSS.supports('selector(:is(a))') || (!me.dataset.yer && !window.HTMLDialogElement?.prototype.showModal)) return; /* çok eski tarayıcıda hiçbir düğmeye karışılmaz, site olduğu gibi çalışır */
  const D = document, W = window, K = D.documentElement, opt = me.dataset, BASE = new URL('.', me.src).href;
  const EN_UZUN = 2000, AD_UZUN = 40, GENEL = 'genel';
  const fine = () => W.matchMedia('(hover:hover) and (pointer:fine)').matches;
  const gecici = new Map(), mem = { /* saklama kapalıysa ya da doluysa sayfa açık kaldıkça bellekte durur */
    get(k, d) { if (gecici.has(k)) return gecici.get(k) ?? d; try { return JSON.parse(localStorage.getItem('plus-panel:' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { if (v == null) localStorage.removeItem('plus-panel:' + k); else localStorage.setItem('plus-panel:' + k, JSON.stringify(v)); gecici.delete(k); } catch { gecici.set(k, v ?? null); } },
  };
  const uid = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const kim = () => { let k = mem.get('kim', ''); if (!/^[0-9a-f]{32}$/.test(k)) mem.set('kim', (k = uid())); return k; }; /* yalnız kendi mesajını silebilmek için; sunucuda karması durur */

  /* ---------- öğe yapımı: metin her zaman textContent ---------- */
  function h(tag, p = {}, ...kids) {
    const e = D.createElement(tag);
    for (const [k, v] of Object.entries(p)) { if (v == null || v === false) continue; if (typeof v === 'function') e.addEventListener(k, v); else if (k in e && !k.includes('-')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
    e.append(...kids.flat().filter((x) => x != null && x !== false && x !== '')); return e;
  }
  const YOL = { ileri: 'M9 5.500l6.500 6.500L9 18.500', dis: 'M14 5h5v5M19 5l-8 8M17 14v3.500a2 2 0 0 1-2 2H6.500a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2H10', chat: 'M20.5 11.6a8.4 8.4 0 0 1-12.2 7.500L3.5 20.500l1.4-4.600a8.4 8.4 0 1 1 15.6-4.300z', x: 'M6 6l12 12M18 6 6 18', back: 'M19 12H5M12 19l-7-7 7-7', send: 'M12 19V5M6 11l6-6 6 6', rep: 'M9.5 6 4 11.5 9.5 17M4.5 11.500H14a6 6 0 0 1 6 6V19', copy: 'M11.5 8.500h6a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3zM15.5 5.500a2 2 0 0 0-2-2h-7a3 3 0 0 0-3 3v7a2 2 0 0 0 2 2', ok: 'M5 12.5 10 17.5 19.5 7', del: 'M4 7h16M9.5 7V5a1.5 1.5 0 0 1 1.5-1.500h2A1.5 1.5 0 0 1 14.5 5v2M6 7l.9 11.200A2 2 0 0 0 8.9 20h6.200a2 2 0 0 0 2-1.800L18 7M10 11v5M14 11v5', re: 'M20 11.500a8 8 0 1 0-2.3 6.200M20 5v6.500h-6.5', saat: 'M12 7.200V12l3.200 2M12 20.500a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z', kisi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.500a7.5 7.5 0 0 1 15 0' };
  function ikon(ad) { const N = 'http://www.w3.org/2000/svg', s = D.createElementNS(N, 'svg'), p = D.createElementNS(N, 'path'); for (const [k, v] of [['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.7'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) s.setAttribute(k, v); p.setAttribute('d', YOL[ad]); s.append(p); return s; }
  const dugme = (ad, yazi, click, c = '') => h('button', { type: 'button', className: ('pu-ib ' + c).trim(), 'aria-label': yazi, title: yazi, click }, ikon(ad));

  /* ---------- metin ---------- */
  const temizAd = (s) => String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, AD_UZUN).replace(/\p{Cs}/gu, ''); /* sınırda yarım kalan emoji atılır */
  const temizMetin = (s) => String(s ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, EN_UZUN).replace(/\p{Cs}/gu, '');
  function zengin(t) { /* düz metin + tıklanabilir http/https adresleri */
    const out = []; let i = 0;
    for (const m of t.matchAll(/\bhttps?:\/\/[^\s<>"'`]+/gi)) {
      let u = m[0].replace(/[.,;:!?\]}»”’…]+$/, ''); if (u.endsWith(')') && !u.includes('(')) u = u.replace(/\)+[.,;:!?]*$/, '');
      let url; try { url = new URL(u); } catch { continue; } if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
      out.push(t.slice(i, m.index), h('a', { href: url.href, target: '_blank', rel: 'nofollow ugc noopener noreferrer', textContent: !u.toLowerCase().startsWith(url.origin) ? url.origin + '/…' : u.length > 60 ? u.slice(0, Math.max(57, url.origin.length + 1)) + '…' : u })); i = m.index + u.length; /* gidilecek site her zaman tam görünür: https://banka.com@kotu.site → https://kotu.site/… */
    }
    out.push(t.slice(i)); return out;
  }
  const rtf = new Intl.RelativeTimeFormat('tr', { numeric: 'auto' });
  function once(z, now = Date.now()) {
    const s = (z - now) / 1000, a = Math.abs(s); if (a < 50 || (s > 0 && a < 86400)) return 'şimdi'; /* ziyaretçinin saati geri kalmış olabilir */ if (a < 3570) return rtf.format(Math.round(s / 60), 'minute'); if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour'); if (a < 604800) return rtf.format(Math.round(s / 86400), 'day');
    const d = new Date(z); return d.toLocaleDateString('tr', { day: 'numeric', month: 'long', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
  }

  /* ---------- odalar ---------- */
  const kisaYol = (p) => p.replace(/\/index\.html?$/i, '').replace(/\/+$/, '') || '/', yol = kisaYol(location.pathname), SOHBET = '/p/muhabbet.html'; /* Plus UI temasının #Sohbet sayfası */
  const blogYazi = /^\/\d{4}\/\d{2}\/[^/]+\.html$/.test(yol), blogSayfa = /^\/p\/[^/]+\.html$/.test(yol);
  /* Google'ın kutusu yorumu kaydedince sayfayı …?showComment=…#c123 adresiyle yeniler: panel o yorumda açılır, adres temizlenir */
  const gelenNo = /^#c(\d{6,})$/.exec(location.hash)?.[1] || '', gelen = !!gelenNo || /[?&](showComment|sc)=\d/i.test(location.search);
  const betik = /(^|\.)googleusercontent\.com$/.test(location.hostname); /* Google Script sayfası: görünen adres sitenin adresi değildir, oda adı olamaz */
  const yazi = !betik && (blogYazi || blogSayfa || D.querySelector('meta[property="og:type"][content="article"]'));
  const merkez = /^\/p\/(muhabbet|sohbet)\.html$/.test(yol); /* sohbet sayfasının kendisi: tek oda, eski yorumları da onun içinde */
  const ODALAR = opt.oda ? [{ id: opt.oda.slice(0, 160), ad: 'Sohbet' }] : merkez ? [{ id: GENEL, ad: 'Genel', eski: true }] : [...(yazi ? [{ id: (location.host + yol).slice(0, 160), ad: blogSayfa ? 'Bu sayfa' : 'Bu yazı', sayfa: true, eski: true }] : []), { id: GENEL, ad: 'Genel' }];
  let oda = ODALAR[0];

  /* ---------- mesaj yerleri ---------- */
  const duz = (m) => ({ id: String(m?.id ?? ''), z: Math.abs(m?.z) < 864e13 ? Number(m.z) : 0, ad: temizAd(m?.ad) || 'Ziyaretçi', metin: temizMetin(m?.metin), ust: String(m?.ust ?? ''), no: String(m?.no ?? ''), sahip: m?.sahip === true });
  /* hiç cevap gelmeyen istek paneli "Yükleniyor…" diye bekletmesin: her isteğin süresi var */
  const sureli = async (is) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 25000); try { return await is(c.signal); } finally { clearTimeout(t); } };
  const iste = (url, body) => sureli(async (signal) => {
    /* gövde düz metin gider: başlık eklenmez, tarayıcı ön istek (OPTIONS) göndermez; Google onu cevaplamıyor */
    const r = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) });
    let j; try { j = JSON.parse(await r.text()); } catch (e) { throw e?.name === 'AbortError' ? e : Object.assign(new Error('cevap'), { kod: 'cevap' }); }
    if (!r.ok || !j || j.hata) throw Object.assign(new Error(j?.hata || 'cevap'), { kod: String(j?.hata || 'cevap') }); return j;
  });
  const google = (url) => { const son = new Map(); return {
    yazilir: true, bekle: 15000,
    async oku(o) { /* liste değişmediyse mesajlar yeniden indirilmez */
      const u = new URL(url), s = son.get(o); u.searchParams.set('is', 'liste'); u.searchParams.set('oda', o); if (s) u.searchParams.set('iz', s.iz);
      const j = await iste(u.href); if (s && j.ayni === true) return [...s.m]; const m = (Array.isArray(j.mesajlar) ? j.mesajlar : []).map(duz).filter((x) => x.id && x.metin); if (j.iz) son.set(o, { iz: String(j.iz), m }); return [...m];
    },
    async yaz(m) { const x = duz((await iste(url, { is: 'yaz', oda: m.oda, ad: m.ad, sifre: mem.get('sifre', ''), metin: m.metin, ust: m.ust, no: m.no, kim: kim() })).mesaj); if (!x.id) throw Object.assign(new Error('cevap'), { kod: 'cevap' }); return x; },
    async sil(id, o) { await iste(url, { is: 'sil', oda: o, id, kim: kim(), sifre: mem.get('sifre', '') }); },
    async son() { const u = new URL(url); u.searchParams.set('is', 'son'); u.searchParams.set('site', location.host); return ((await iste(u.href)).son || []).map((m) => ({ ...duz(m), oda: String(m.oda || '') })).filter((m) => m.id && m.metin); },
    /* yazı kartları için yorum sayıları: { '/2026/12/yazi.html': 3 }; sayfadan sayfaya geçerken 3 dakika saklanan kullanılır */
    async sayi() {
      const s = mem.get('sayi', null); if (s?.u === url && Math.abs(Date.now() - s.t) < 18e4) return s.o; const u = new URL(url); u.searchParams.set('is', 'sayi'); u.searchParams.set('site', location.host);
      const o = {}; for (const [k, v] of Object.entries((await iste(u.href)).sayi || {})) if (k[0] === '/' && Number.isInteger(v) && v > 0) o[k] = v; mem.set('sayi', { u: url, t: Date.now(), o }); return o;
    },
  }; };
  const deneme = () => { const al = (o) => mem.get('deneme:' + o, []); return {
    yazilir: true, bekle: 0, not: 'Deneme: mesajlar yalnız bu tarayıcıda durur',
    async oku(o) { return al(o).map(duz); },
    async yaz(m) { const x = { id: uid(), z: Date.now(), ad: m.ad, metin: m.metin, ust: m.ust, no: m.no }; mem.set('deneme:' + m.oda, [...al(m.oda), x].slice(-200)); return duz(x); },
    async sil(id, o) { mem.set('deneme:' + o, al(o).filter((x) => x.id !== id)); },
    async son() { const l = []; try { for (const k of Object.keys(localStorage)) if (k.startsWith('plus-panel:deneme:')) { const o = k.slice(18); l.push(...al(o).map((m) => ({ ...duz(m), oda: o }))); } } catch { /* saklama kapalı */ } return l; },
  }; };
  const yok = { yazilir: false, bekle: 0, async oku() { return []; }, async son() { return []; } };
  const adres = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(x.hostname) ? x.href : ''; } catch { return ''; } };
  let depo = null, depoHazir = null;
  const depoAl = () => (depoHazir ||= (async () => {
    if (opt.depo === 'deneme') return (depo = deneme());
    let u = adres(opt.depo); if (!u) u = adres((await sureli(async (signal) => { const r = await fetch(BASE + 'depo.json', { signal, cache: 'no-cache', credentials: 'omit' }); if (!r.ok) throw new Error('depo'); return r.json(); })).depo);
    return (depo = u ? google(u) : yok);
  })().catch((e) => { depoHazir = null; throw e; }));

  /* ---------- Blogger: eski yorumlar (yalnız okunur) ve depo yokken Google'ın kendi yazma kutusu ---------- */
  const akis = (d) => { for (const l of d.querySelectorAll('link[rel="alternate"][type="application/atom+xml"][href*="/comments/default"]')) try { const u = new URL(l.href); if (/^\/feeds\/\d+\/comments\/default$/.test(u.pathname)) return u.pathname; } catch { /* sıradaki */ } return ''; };
  const cerceve = (d) => { const e = d.querySelector('[data-thread*="blogger.com/comment"]'), u = e?.getAttribute('data-thread') || d.getElementById('comment-editor-src')?.href || ''; try { const x = new URL(u, location.href); return x.protocol === 'https:' && /(^|\.)blogger\.com$/.test(x.hostname) ? x.href.replace(/&parentID=\d+/g, '').replace(/([?&]skin=)contempo\b/, '$1soho') : ''; } catch { return ''; } };
  const yazarNo = (u) => /blogger\.com\/profile\/(\d+)/.exec(String(u ?? ''))?.[1] || '', yazari = (d) => yazarNo(d.querySelector('a[rel~="author"][href*="/profile/"]')?.getAttribute('href'));
  /* Yorumların yeri. Bu sayfanınki sayfadan okunur. Başka sayfanınki (ana sayfadaki kartın simgesi, her yerdeki #Sohbet) için o sayfa bir kez indirilir, içinden yalnız adresler alınır; bir gün saklanır */
  const yer = (o) => (o.uzak ? o.yer || { akis: o.akis || '' } : { akis: akis(D), cer: cerceve(D), yazar: yazari(D) });
  const yerAl = (o) => {
    if (!o.uzak || o.yer) return Promise.resolve(yer(o)); const s = mem.get('yer:' + o.uzak, null); if (s && Math.abs(Date.now() - s.t) < 864e5) return Promise.resolve((o.yer = s));
    return (o.yerYolda ||= sureli(async (signal) => {
      const r = await fetch(o.uzak, { signal, credentials: 'omit' }); if (!r.ok) throw new Error('sayfa'); const d = new DOMParser().parseFromString(await r.text(), 'text/html');
      o.yer = { akis: akis(d) || o.akis || '', cer: cerceve(d), yazar: yazari(d), bas: temizAd(d.querySelector('meta[property="og:title"]')?.content || d.title), t: Date.now() }; if (o.yer.akis || o.yer.cer) mem.set('yer:' + o.uzak, o.yer); return o.yer;
    }).finally(() => { o.yerYolda = null; }));
  };
  /* Bu odayı açmanın bir anlamı var mı? Mesaj yeri bağlı değilse yalnız Blogger'ın eski yorumları ve kendi kutusu olan oda */
  const acilir = (o) => !!depo?.yazilir || !!(o?.eski && (o.uzak || yer(o).cer || yer(o).akis));
  function htmlMetin(s) { /* HTML yalnız okunur, sayfaya konmaz */
    const dugum = s?.nodeType === 1, d = new DOMParser().parseFromString(dugum ? '' : String(s ?? ''), 'text/html'); if (dugum) d.body.append(d.importNode(s, true)); const w = d.createTreeWalker(d.body, 4); for (const b of d.querySelectorAll('script,style,template')) b.remove(); while (w.nextNode()) w.currentNode.data = w.currentNode.data.replace(/[ \t\r\n]+/g, ' ');
    for (const b of d.querySelectorAll('a[href^="http"]')) { const u = b.getAttribute('href'); if (!b.textContent.includes('://')) b.append(' ' + u + ' '); } for (const b of d.querySelectorAll('br')) b.replaceWith('\n'); for (const b of d.querySelectorAll('p,div,li,blockquote')) b.append('\n');
    return temizMetin(d.body.textContent.replace(/ *\n */g, '\n').replace(/ {2,}/g, ' '));
  }
  async function eskiler(o) {
    if (o.uzak && !o.akis) await yerAl(o); const p = yer(o).akis; if (!p) return [];
    return akisOku(p, 200);
  }
  async function akisOku(p, n) {
    const j = await sureli(async (signal) => { const r = await fetch(`${p}?alt=json&max-results=${n}`, { signal, credentials: 'omit' }); if (!r.ok) throw new Error('akis'); return r.json(); }), kok = [], id = (s) => /\.post-(\d+)$/.exec(String(s ?? ''))?.[1] || '';
    for (const e of j.feed?.entry || []) { const a = e.author?.[0], ust = (e.link || []).find((l) => l.rel === 'related')?.href, y = e['thr$in-reply-to']; kok.push({ id: 'b' + id(e.id?.$t), z: Date.parse(e.published?.$t) || 0, ad: temizAd(a?.name?.$t) || 'Adsız', metin: htmlMetin(e.content?.$t ?? e.summary?.$t), ust: ust ? 'b' + (/\/(\d+)(?:\?|$)/.exec(ust)?.[1] || '') : '', sahip: false, no1: yazarNo(a?.uri?.$t), eski: true, resim: resim(a?.gd$image?.src), yazi: [String(y?.href ?? ''), id(y?.ref)] }); }
    return kok.filter((m) => m.metin);
  }
  const sayfadaki = () => [...D.querySelectorAll('#comment-blogger li.c[data-id][data-unix-time]')].filter((e) => /^\d+$/.test(e.dataset.id) && e.dataset.isDeleted !== 'true').map((e) => {
    const g = e.querySelector('.cmCo'), u = e.parentElement?.closest('li.c[data-id]')?.dataset.id || ''; return { id: 'b' + e.dataset.id, z: +e.dataset.unixTime || 0, ad: temizAd(e.dataset.authorName) || 'Adsız', metin: g?.closest('li.c') === e ? htmlMetin(g) : '', ust: u && 'b' + u, sahip: false, no1: yazarNo(e.dataset.authorUrl), eski: true, resim: resim(e.dataset.authorImage), yazi: [yol, ''] };
  }).filter((m) => m.metin && m.z);
  const resim = (u) => { try { const x = new URL(u, 'https://a.b'); return x.protocol === 'https:' && /(^|\.)(googleusercontent|bp\.blogspot|blogger)\.com$/.test(x.hostname) ? x.href : ''; } catch { return ''; } };

  /* ---------- alttan açılan pencere: yukarı çekince tam ekran olur; tam ekranken aşağı çekince önce eski boyuna döner, bir daha çekince kapanır ----------
     Tema eki (tema-1.js) sitenin kendi pencerelerinde de bunu kullanır: plusCek(pencere, { tut: tutamaç, bas: başlığın seçicisi, kapat, uygun }).
     kapat verilmezse aşağı çekip kapatmayı pencerenin kendi betiği yapar; biz yalnız tam ekranken araya gireriz. Kaydırma hiçbir zaman engellenmez. */
  const azH = W.matchMedia('(prefers-reduced-motion:reduce)');
  function cek(el, { tut, bas, kapat, uygun = () => true, buyur = () => true, once, sonra } = {}) {
    if (el.plusCek) return el.plusCek; const tam = () => el.classList.contains('tam'), DUR = { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }; let son = 0, kayan = null;
    const ad = () => { if (!tut || tut.getAttribute('aria-expanded') === String(tam())) return; tut.setAttribute('aria-label', tam() ? 'Küçült' : 'Tam ekran yap'); tut.setAttribute('aria-expanded', String(tam())); };
    const oynat = (a, b) => { el.style.translate = ''; if (azH.matches || !el.animate) return Promise.resolve(); kayan?.cancel(); kayan = el.animate([{ translate: `0 ${a}px` }, { translate: `0 ${b}px` }], DUR); return kayan.finished.catch(() => {}); };
    const birak = () => { if (tam()) el.classList.remove('tam'); if (el.style.translate) el.style.translate = ''; ad(); }; /* değişiklik yoksa hiçbir şeye dokunmaz: temanın gözlemcileri aynı sınıfın yeniden yazılmasını da değişiklik sayıyor, sayfa sonsuz döngüye giriyordu */
    const buyut = () => { if (tam() || !uygun() || !buyur()) return; const o = once?.(), y = el.getBoundingClientRect().top; el.classList.add('tam'); ad(); sonra?.(o); oynat(Math.max(0, y - el.getBoundingClientRect().top), 0); };
    const kucult = async (d = 0) => { if (!tam()) return; const y = el.getBoundingClientRect().top - d, o = once?.(); el.classList.remove('tam'); const f = Math.max(0, el.getBoundingClientRect().top - d - y); el.classList.add('tam'); await oynat(d, f); birak(); sonra?.(o); };
    const cevir = () => (tam() ? kucult() : buyut()), DUGME = 'button,a,label,input,select,textarea,[role=button]';
    /* başlık ve tutamaç: parmak ve fare */
    el.addEventListener('pointerdown', (e) => {
      const g = tut?.contains(e.target); if (e.button > 0 || !uygun() || !(g || (e.target.closest(bas) && !e.target.closest(DUGME)))) return; const t = tam();
      if (t || kapat) e.stopImmediatePropagation(); /* pencerenin kendi betiği tam ekranken kapatmasın */ const no = e.pointerId, y0 = e.clientY, t0 = e.timeStamp; let d = 0, bitti = false;
      const git = (v) => { if (v.pointerId !== no || bitti) return; d = v.clientY - y0; if (Math.abs(d) > 6) son = Date.now(); if (!t && d < -28 && buyur()) { bitti = true; buyut(); return; } if ((t || kapat) && !azH.matches) el.style.translate = d > 0 ? `0 ${d}px` : ''; };
      const bit = (v) => { if (v.pointerId !== no) return; for (const [a, f] of [['pointermove', git], ['pointerup', bit], ['pointercancel', bit]]) W.removeEventListener(a, f, true); if (bitti) return; const hiz = d / Math.max(1, v.timeStamp - t0), y = v.type === 'pointerup' && (d > 90 || (d > 30 && hiz > .5)); if (t) { if (y) kucult(d); else oynat(Math.max(0, d), 0); } else if (kapat) { if (y) kapat(); if (d > 0) oynat(d, 0); } }; /* kapanırken de kayma sıfırlanır: hemen yeniden açılan pencere aşağıda kalmasın */
      for (const [a, f] of [['pointermove', git], ['pointerup', bit], ['pointercancel', bit]]) W.addEventListener(a, f, true); if (e.pointerType !== 'mouse') try { (g ? tut : e.target).setPointerCapture(no); } catch { /* işaretçi gitti */ }
    }, true);
    /* pencerenin içi: yalnız parmak. Yana kaydırma, yazı kutusu ve Google'ın çerçevesi sayılmaz */
    let b = null; const ustte = (n) => { for (; n && n !== el.parentNode; n = n.parentElement) if (n.scrollTop > 0) return false; return true; };
    el.addEventListener('touchstart', (e) => { const o = e.touches[0], h = e.target; b = e.touches.length === 1 && uygun() && !tut?.contains(h) && !(h.closest(bas) && !h.closest(DUGME)) && !h.closest('textarea,input,select,iframe,[contenteditable]') ? [o.clientX, o.clientY, ustte(h)] : null; }, { passive: true });
    el.addEventListener('touchmove', (e) => { if (!b) return; if (e.touches.length > 1) { b = null; return; } const x = e.touches[0].clientX - b[0], y = e.touches[0].clientY - b[1]; if (Math.abs(x) > 28 && Math.abs(x) > Math.abs(y)) { b = null; return; } if (Math.abs(y) < 28 || Math.abs(y) < 1.3 * Math.abs(x)) return; const u = b[2]; b = null; if (y < 0) buyut(); else if (u && tam()) kucult(); }, { passive: true });
    if (tut) { tut.removeAttribute('aria-hidden'); if (tut.tagName !== 'BUTTON') { tut.setAttribute('role', 'button'); tut.tabIndex = 0; tut.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); cevir(); }); } tut.addEventListener('click', (e) => { e.stopPropagation(); if (Date.now() - son > 350) cevir(); }); ad(); }
    /* hangi yoldan kapanırsa kapansın, ekrandan çıkınca eski boyuna döner: yeniden açılınca küçük açılır */
    new IntersectionObserver((k) => { const x = k.at(-1); if (!x.isIntersecting || x.intersectionRatio < .005) birak(); }, { threshold: [0, .005] }).observe(el); /* tam ekranken aşağı kayan pencere ekranın kenarına değer: "kesişiyor" sayılır ama görünmez */
    return (el.plusCek = { buyut, kucult, birak, tam });
  }
  W.plusCek ||= cek;

  /* ---------- renkler: siteden alınır, okunmuyorsa bizimki geçer ---------- */
  const KARISIM = CSS.supports('color', 'color-mix(in srgb,red,blue)'); /* eski televizyon ve telefon tarayıcılarında yok: ara renkler burada hesaplanır */
  let tuval; const rgb = (c) => { try { tuval ||= h('canvas', { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }); tuval.clearRect(0, 0, 1, 1); tuval.fillStyle = '#000'; tuval.fillStyle = c; tuval.fillRect(0, 0, 1, 1); return [...tuval.getImageData(0, 0, 1, 1).data]; } catch { return [0, 0, 0, 0]; } };
  const isik = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const zit = (a, b) => { const [x, y] = [isik(rgb(a)), isik(rgb(b))].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const dolu = (c) => (rgb(c)[3] > 200 ? c : '');
  /* Sayfanın gerçek zemini: ekranı kaplayan en üstteki dolu renk. Tema renkleri :root'ta değil içerideki bir kapta verilmiş olabilir (Blogger'ın koyu teması böyle) */
  let zeminE = null;
  function zemin() {
    if (kap.open && zeminE?.isConnected) return zeminE; /* pencere açıkken arkadaki sayfa tıklanamaz sayılır, noktadan öğe bulunamaz */
    const w = W.innerWidth, y = W.innerHeight, kapla = (e) => { const r = e.getBoundingClientRect(); return Math.min(r.right, w) - Math.max(r.left, 0) > w * .85 && Math.min(r.bottom, y) - Math.max(r.top, 0) > y * .85; };
    return (zeminE = D.elementsFromPoint(w / 2, y / 2).find((e) => e !== host && dolu(getComputedStyle(e).backgroundColor) && kapla(e)) || D.body || K);
  }
  function renk(el) {
    const z = getComputedStyle(zemin()), b = getComputedStyle(D.body || K), a = getComputedStyle(K), gor = dolu(z.backgroundColor) || dolu(b.backgroundColor) || dolu(a.backgroundColor);
    const al = (...ad) => { for (const n of ad) { const v = (z.getPropertyValue(n) || b.getPropertyValue(n)).trim(); if (v && CSS.supports('color', v) && rgb(v)[3] > 200) return v; } return ''; };
    const bg = gor || al('--bodyB', '--bg') || (W.matchMedia('(prefers-color-scheme:dark)').matches && /dark/.test(a.colorScheme) ? '#1e1e1e' : '#ffffff');
    const koyu = isik(rgb(bg)) < .2, V = koyu ? { bg: '#1e1e1e', sf: '#252526', tx: '#fffdfc', mu: '#a3a6aa', ac: '#60cdff' } : { sf: '#ffffff', tx: '#1f1f1f', mu: '#5f6368', ac: '#0b57d0' };
    let sf = al('--contentB', '--p'); if (!sf || isik(rgb(sf)) < .2 !== koyu) sf = V.sf; const sec = (v, en, y) => (v && zit(v, sf) >= en ? v : y);
    const oku = (v) => { const c = rgb(v), s = rgb(V.tx); for (const p of [0, .2, .4, .6]) { const m = '#' + [0, 1, 2].map((i) => Math.round(c[i] + (s[i] - c[i]) * p).toString(16).padStart(2, '0')).join(''); if (zit(m, sf) >= 4.5) return m; } return V.ac; }; /* sitenin rengi, okunacak kadar yazı rengine yaklaştırılır */
    const tx = sec(al('--bodyC', '--tx'), 7, V.tx), mu = sec(al('--bodyCa', '--mu'), 3.6, V.mu), sr = (opt.renk && CSS.supports('color', opt.renk) && opt.renk) || al('--linkC', '--ac'), ac = sr ? oku(sr) : V.ac;
    for (const [k, v] of Object.entries({ bg, sf, tx, mu, ac, on: isik(rgb(ac)) > .3 ? '#101418' : '#ffffff' })) el.style.setProperty('--pu-' + k, v);
    if (!KARISIM) { const X = [tx, sf, ac].map(rgb), kar = (a, p) => `rgb(${[0, 1, 2].map((i) => Math.round(a[i] * p + X[1][i] * (1 - p))).join()})`; for (const [k, v] of Object.entries({ s1: kar(X[0], .04), s2: kar(X[0], .09), s3: kar(X[0], .15), tint: kar(X[2], .14), ln: `rgba(${X[0].slice(0, 3).join()},.11)` })) el.style.setProperty('--pu-' + k, v); }
    el.style.colorScheme = koyu ? 'dark' : 'light'; el.classList.toggle('koyu', koyu); el.style.fontFamily = b.fontFamily;
  }

  /* ---------- panel ---------- */
  const ic = !!opt.yer; /* sayfanın içinde duran panel */
  const host = D.createElement('plus-panel'), root = host.attachShadow({ mode: 'open' });
  const kucuk = h('small'), baslik = h('b', { id: 'pp-ad', textContent: opt.ad || '#Sohbet' }), yaziyaD = h('a', { className: 'pu-ib', hidden: true, title: 'Yazıyı aç', 'aria-label': 'Yazıyı aç' }, ikon('dis')), geri = dugme('back', 'Mesajlara dön', () => cerceveKapat()), kapatD = dugme('x', 'Kapat', () => kapat()), sonD = dugme('saat', 'Son yorumlar', () => sonAc());
  geri.hidden = true; if (ic) kapatD.hidden = true;
  const sekme = h('div', { className: 'pp-tabs', role: 'tablist', 'aria-label': 'Odalar', hidden: ODALAR.length < 2 }, ODALAR.map((o) => h('button', { type: 'button', role: 'tab', className: 'pu-chip', textContent: o.ad, click: () => odaya(o) })));
  const ust = h('header', { className: 'pu-top' }, geri, h('div', { className: 'pu-name' }, baslik, kucuk), sekme, h('div', { className: 'pu-grp' }, sonD, yaziyaD, kapatD));
  const liste = h('div', { className: 'pu-list', role: 'log', 'aria-label': 'Mesajlar', tabIndex: 0 });
  const cer = h('div', { className: 'pp-cer', hidden: true });
  const bilgi = h('div', { className: 'pu-note pp-not', hidden: true }), adKutu = h('input', { type: 'text', className: 'pu-in', maxLength: 80, autocomplete: 'nickname', placeholder: 'Adın ne?', 'aria-label': 'Adın' });
  const adSatir = h('div', { className: 'pu-tags pp-ad', hidden: true }, adKutu, h('button', { type: 'button', className: 'pu-chip', textContent: 'Tamam', click: () => adKaydet() }));
  const adD = h('button', { type: 'button', className: 'pu-ib pu-add', click: () => adSor(adSatir.hidden) });
  const yaziK = h('textarea', { rows: 1, maxLength: EN_UZUN, placeholder: 'Bir şey yaz', 'aria-label': 'Mesaj' });
  const gonderD = h('button', { type: 'submit', className: 'pu-ib pu-send', 'aria-label': 'Gönder', title: 'Gönder', disabled: true }, ikon('send'));
  const kutu = h('form', { className: 'pu-box', submit: (e) => { e.preventDefault(); gonder(); } }, bilgi, adSatir, adD, yaziK, gonderD);
  const cerD = h('button', { type: 'button', className: 'pp-hap', hidden: true, click: () => cerceveAc() }, h('span', { textContent: 'Yorum yaz' }), h('i', { className: 'pu-ib pu-send' }, ikon('send')));
  const durum = h('p', { className: 'pp-durum', role: 'status', hidden: true });
  /* son yorumlar: bütün yazılardan, aranabilir. Panelin üstüne açılır, altındaki sohbet olduğu yerde durur */
  const soTur = ['Hepsi', 'Konular'].map((s, i) => h('button', { type: 'button', className: 'pu-chip', 'aria-pressed': String(!i), textContent: s, click: () => { soTur.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); sonCiz(); } }));
  const soSay = h('small'), soGeri = dugme('back', 'Geri', () => sonKapat()), soUst = h('header', { className: 'pu-top' }, soGeri, h('div', { className: 'pu-name' }, h('b', { textContent: 'Son yorumlar' }), soSay), h('div', { className: 'pu-grp' }, dugme('x', 'Kapat', () => kapat()))), soSatir = h('div', { 'aria-live': 'polite' });
  const soV = h('section', { className: 'pp-so', 'aria-label': 'Son yorumlar' }, soUst, h('div', { className: 'pp-ara' }, soTur), h('div', { className: 'pu-list', tabIndex: 0, 'aria-label': 'Son yorumlar' }, soSatir)); if (ic) soUst.lastChild.hidden = true;
  const ayak = h('div', { className: 'pu-foot' }, durum, kutu, cerD), tut = h('button', { type: 'button', className: 'pu-grip' }), panel = h('section', { className: 'pu-panel' + (ic ? '' : ' sheet'), tabIndex: -1, 'aria-labelledby': 'pp-ad' }, ic ? null : tut, ust, liste, cer, ayak);
  const kap = ic ? h('div', { className: 'pu pp pp-ic' }, panel) : h('dialog', { className: 'pu pp', 'aria-labelledby': 'pp-ad' }, panel); kap.lang = 'tr';
  const fab = h('button', { type: 'button', className: 'pu pu-ib pp-fab', 'aria-label': opt.ad || 'Sohbet', title: opt.ad || 'Sohbet', hidden: true, click: () => ac() }, ikon('chat'));
  const stil = h('link', { rel: 'stylesheet', href: BASE + 'plusui-1.css' }), stilHazir = new Promise((r) => { stil.onload = stil.onerror = r; setTimeout(r, 5000); });
  const ekStil = h('style', { textContent: `:host{all:initial!important;display:contents!important}[hidden]{display:none!important}
.pp{--ph:100vh;font-size:16px;line-height:1.5;color:var(--pu-tx);-webkit-text-size-adjust:100%;text-align:start}
dialog.pp{position:fixed;inset:0;width:auto;height:auto;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;overflow:hidden}dialog.pp::backdrop{background:rgb(0 0 0/.55)}
@supports (height:1dvh){.pp{--ph:100dvh}}.pp .pu-box textarea{max-height:min(calc(var(--ph)*.38),220px)}.dar .pp-tabs,.dar2 .pu-top,.dar2 .pu-grip{display:none!important}.dar .pu-list{padding-block:0}dialog.dar .sheet{height:calc(var(--pv,var(--ph)) - 4px)}
dialog.pp .sheet{bottom:var(--pk,0px);height:min(calc(var(--ph)*.86),860px,calc(var(--pv,var(--ph)) - 10px));animation:pp-gel .24s cubic-bezier(.2,.8,.2,1)}@keyframes pp-gel{from{transform:translateY(36px);opacity:0}}
.pu-panel:focus{outline:0}.pp-ic{display:block}.pp-ic .pu-panel{height:min(calc(var(--ph)*.74),640px);border:1px solid var(--pu-ln);border-radius:var(--pu-ks);overflow:hidden}.sheet>.pu-grip{align-self:stretch;flex:none;display:grid;place-items:end center;width:auto;height:14px;margin:0;padding:0 0 1px;border:0;border-radius:0;background:none;touch-action:none;cursor:grab;position:relative;z-index:3}.sheet>.pu-grip::before{content:"";position:absolute;inset:0 calc(50% - 60px) -8px;z-index:1}.sheet>.pu-grip:focus-visible{outline:0}.sheet>.pu-grip:focus-visible::after{background:var(--pu-ac)}.sheet>.pu-grip::after{content:"";width:36px;height:4px;border-radius:4px;background:var(--pu-s3)}.sheet .pu-top{padding-top:4px;touch-action:none}
.pp .pu-name{cursor:default;user-select:none}.pp-tabs{flex:none;display:flex;gap:6px}.pp-tabs .pu-chip{min-height:40px;border-color:transparent;color:var(--pu-mu)}.pp-tabs [aria-selected=true]{background:var(--pu-s2)!important;color:var(--pu-tx);font-weight:500}
@media (max-width:559px){.pp .pu-top{flex-wrap:wrap;row-gap:4px}.pp-tabs{order:9;flex-basis:100%}}
.pp-tx{white-space:pre-wrap}.pp-tx a{color:var(--pu-ac);text-underline-offset:2px}.pp-kim{color:var(--pu-ac);font-weight:500}.pu-msg.gidiyor{opacity:.62}.pu-msg.kaldi .pp-tx{color:var(--pu-mu)}.pp-hata{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:6px;color:var(--pu-mu);font-size:13.5px}.pp-hata .pu-chip{min-height:36px;padding:0 13px}
.pp-bos{display:grid;place-items:center;align-content:center;min-height:100%;padding:24px;color:var(--pu-mu);text-align:center;font-size:15px}.pp-bos b{display:block;margin-bottom:4px;color:var(--pu-tx);font-size:20px;letter-spacing:-.01em}
.pp-not{display:flex;align-items:center;gap:8px;padding:2px 4px 6px 12px;color:var(--pu-mu);font-size:13.5px}.pp-not span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pp-not .pu-ib{width:34px;height:34px;background:none}.pp-not .pu-ib svg{width:17px;height:17px}
.pp-ad{display:flex;gap:8px;padding:4px 4px 8px}.pp-ad .pu-in{max-width:none;height:42px;padding:0 14px}.pp .pu-add b{font-size:16px;font-weight:500;color:var(--pu-ac)}
.pp-durum{max-width:var(--pu-w);margin:0 auto 8px;color:var(--pu-mu);font-size:13px;text-align:center}.pp-hap{display:flex;align-items:center;gap:10px;width:100%;max-width:calc(var(--pu-w) + 24px);margin-inline:auto;padding:5px 5px 5px 16px;border:1px solid transparent;border-radius:var(--pu-ks);background:var(--pu-s2);color:var(--pu-mu);font:inherit;text-align:start;cursor:pointer}.pp-hap:active,.pp-hap:focus-visible{border-color:var(--pu-ac)}@media (hover:hover){.pp-hap:hover{border-color:var(--pu-ac)}}.pp-hap span{flex:1}.pp-hap i{background:var(--pu-ac);color:var(--pu-on)}
.pp-cer{flex:1;min-height:0;padding:0 10px}.pp-cer iframe{display:block;width:100%;height:100%;border:0;border-radius:var(--pu-ks);background:#fff;color-scheme:light}
.pp-fab{position:fixed;z-index:2147483000;inset:auto calc(18px + env(safe-area-inset-right,0px)) calc(var(--pp-alt,18px) + env(safe-area-inset-bottom,0px)) auto;width:56px;height:56px;background:var(--pu-ac);color:var(--pu-on);box-shadow:var(--pu-sh);transition:bottom .2s,transform .16s}.pp-fab svg{width:26px;height:26px}
@media (max-height:500px) and (min-width:560px){.pp .pu-box.tall{grid-template:"n n n n n" auto "x x x x x" auto "p c t m s" auto/auto auto minmax(0,1fr) auto auto}.pp .pu-box textarea,.pp .pu-box.tall textarea{max-height:88px;padding:8px}.pp .pu-msg.cm{position:relative}.pp .pu-msg.cm .pu-who{padding-right:120px}.pp .pu-msg.cm>.pu-acts{position:absolute;top:-8px;right:0;margin:0}}
@media (pointer:coarse) and (max-height:500px) and (min-width:560px){dialog.pp .sheet{height:min(calc(var(--ph) - 8px),calc(var(--pv,var(--ph)) - 4px));border-radius:var(--pu-ks) var(--pu-ks) 0 0}dialog.pp .sheet{inset-inline-start:var(--pp-sol,0px)}.pp-tabs .pu-chip{min-height:36px}}
.pp .pu-list{overflow-anchor:none}.pu-acts .pu-ib.emin{display:inline-flex;align-items:center;gap:6px;width:auto;padding:0 14px 0 11px;background:#c5221f;color:#fff;font:inherit;font-size:13.5px;font-weight:500;white-space:nowrap}
.pp .pu-foot{position:relative}.pp .pp-yeni{position:absolute;z-index:1;inset-inline:0;width:max-content;margin-inline:auto;min-height:38px;background:var(--pu-s2);color:var(--pu-tx);font-weight:500;white-space:nowrap;box-shadow:0 2px 12px rgb(0 0 0/.28)}.pp .pp-yeni:hover{background:var(--pu-s3)}.pu-foot>.pp-yeni{bottom:calc(100% + 6px)}.pu-top>.pp-yeni{top:calc(100% + 8px)}
.pp-ali{flex:1;min-width:0;display:grid;margin:2px 0;padding:1px 0 1px 10px;border:0;border-inline-start:3px solid var(--pu-ac);border-radius:0;background:none;color:inherit;font:inherit;line-height:1.4;text-align:start;cursor:pointer}.pp-ali b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--pu-ac)}
.pp-bak>.pu-tx{border-radius:3px;animation:pp-bak 1.6s}@keyframes pp-bak{0%,40%{background:var(--pu-tint);box-shadow:0 0 0 6px var(--pu-tint)}}.pu-msg.gidiyor{animation:pp-an .22s cubic-bezier(.2,.8,.2,1)}@keyframes pp-an{from{opacity:0;transform:translateY(16px)}}
dialog.pp,dialog.pp::backdrop{transition:opacity .2s,display .2s allow-discrete,overlay .2s allow-discrete}dialog.pp .sheet{transition:transform .2s cubic-bezier(.3,.7,.3,1)}dialog.pp:not([open]){pointer-events:none}dialog.pp:not([open]) .sheet{transform:translateY(105%)}dialog.pp:not([open])::backdrop{opacity:0;pointer-events:none}
@media (max-height:500px){.pp-ali{display:flex;gap:8px}.pp-ali b{flex:none;max-width:45%}}@media (max-height:500px) and (min-width:560px){.pu-acts.sor .pu-ib:not(.emin){display:none}}
@media (pointer:coarse){.pp .pu-acts{margin:2px 0 0 -11px}.pp .pu-acts .pu-ib{min-width:40px;height:40px}.pp .pp-not .pu-ib{width:40px;height:40px}.pp :is(.pp-yeni,.pp-hata .pu-chip,.pp-tabs .pu-chip){min-height:40px}}
@media (pointer:coarse) and (max-height:500px) and (min-width:560px){.pp .pu-msg.cm>.pu-acts{top:-10px;right:-2px;margin:0}.pp .pu-msg.cm .pu-who{padding-right:128px}.pp .pp-not .pu-ib{height:34px}}
.pp-so{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;background:var(--pu-at,var(--pu-bg));animation:pp-so .18s ease-out}.sheet .pp-so{top:14px}.pp-ic .pu-panel{position:relative}@keyframes pp-so{from{opacity:0;transform:translateX(18px)}}
.pp-so>.pu-top::after{content:none}.pp-ara{flex:none;display:flex;flex-wrap:wrap;gap:8px;width:100%;max-width:calc(var(--pu-w) + 24px);margin-inline:auto;padding:4px 12px 8px}.pp-ara .pu-chip{min-height:40px;color:var(--pu-mu)}.pp-ara [aria-pressed=true]{border-color:var(--pu-ac);color:var(--pu-tx);font-weight:500}.pp-so .pp-nere{display:block;grid-column:2;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--pu-mu);font-size:13px}
@media (pointer:coarse){.pp .pu-acts{margin:2px 0 0 -11px}.pp .pu-acts .pu-ib{min-width:40px;height:40px}.pp .pp-not .pu-ib{width:40px;height:40px}.pp :is(.pp-yeni,.pp-hata .pu-chip,.pp-tabs .pu-chip){min-height:40px}}
@media (pointer:coarse) and (max-height:500px) and (min-width:560px){.pp .pu-msg.cm>.pu-acts{top:-10px;right:-2px;margin:0}.pp .pu-msg.cm .pu-who{padding-right:128px}.pp .pp-not .pu-ib{height:34px}}
dialog.pp .sheet.tam{height:var(--pv,var(--ph));max-height:none;padding-top:env(safe-area-inset-top,0px);border-radius:0}
@media (prefers-reduced-motion:reduce){.pp-so,dialog.pp .sheet,.pu-msg.gidiyor{animation:none}.pp-fab,dialog.pp,dialog.pp::backdrop,dialog.pp .sheet{transition:none}}
.pp-tx.kisa{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:8;overflow:hidden}.pp-dev{justify-self:start;margin:4px 0 0;padding:4px 0;border:0;background:none;color:var(--pu-ac);font:inherit;font-size:14px;font-weight:500;cursor:pointer}
.pp-sim{display:grid;place-items:center;width:64px;height:64px;margin-bottom:14px;border-radius:var(--pu-ks);background:var(--pu-tint);color:var(--pu-ac)}.pp-sim svg{width:28px;height:28px}@media (max-height:500px){.pp-sim{display:none}}
.pp-isk>div{display:grid;grid-template-columns:36px minmax(0,1fr);column-gap:12px;animation:pp-isk 1.3s ease-in-out infinite alternate}.pp-isk>div+div{margin-top:24px}.pp-isk .pu-av{grid-row:1/3;background:var(--pu-s2)}.pp-isk i{display:block;height:12px;margin:5px 0 7px;border-radius:var(--pu-ks);background:var(--pu-s2)}.pp-isk i:nth-child(2){width:32%}.pp-isk i:last-child{width:78%}.pp-isk>:nth-child(2n) i:last-child{width:54%}@keyframes pp-isk{to{opacity:.45}}
.pu-av.t1{background:var(--pu-ac);color:var(--pu-on)}.pu-av.t2{background:var(--pu-s2);color:inherit}.pu-av{position:relative}.pu-av img{position:absolute;inset:0;opacity:0;transition:opacity .2s}.pu-av img.var{opacity:1}.pp .pu-reps{padding-inline-start:12px;border-inline-start:2px solid var(--pu-ln)}
.pk{display:block}.pk-ac{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;margin:0;padding:0 14px;border:1px solid transparent;border-radius:var(--pu-ks);background:var(--pu-s2);color:inherit;font:inherit;font-size:15px;text-align:start;cursor:pointer}.pk-ac svg{flex:none;width:20px;height:20px;color:var(--pu-mu)}.pk-ac small{flex:1;color:var(--pu-mu);font-size:14px}@media (hover:hover){.pk-ac:hover{border-color:var(--pu-ac)}}
.pp-so .pk-m{width:calc(100% + 16px);margin:0 -8px;padding:8px;border:0;border-radius:var(--pu-ks);background:none;color:inherit;font:inherit;font-size:15px;line-height:1.5;text-align:start;cursor:pointer}.pp-so .pk-m+.pk-m{margin-top:4px}.pp-so .pk-m .pu-tx{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.pk-bos{margin:0;color:var(--pu-mu);font-size:15px}@media (hover:hover){.pp-so .pk-m:hover{background:var(--pu-s1)}}
.pp :is(.pk-m,.pk-ac,.pp-dev,a.pu-ib):focus-visible{outline:2px solid var(--pu-ac);outline-offset:2px}@media (prefers-reduced-motion:reduce){.pp-isk>div{animation:none}}` }); root.append(stil, ekStil, kap, fab);

  /* ---------- veri ---------- */
  let sunucu = [], eskiL = [], eskiAlindi = false, eskiYolda = null, bekleyen = [], yanit = null, yukleniyor = null, hata = '', eskiHata = false, saat = 0, acik = false;
  /* benim: kendi mesajlarımın kimlikleri; nolar: gönderirken verdiğim numaralar (cevabı yolda kaybolan mesaj bununla tanınır); yolda: cevabı beklenenler; agda: internet yüzünden gidemeyenler.
     Saklama alanı öteki sekmelerle ortak: her değişiklik önce okur, sonra yazar */
  const benim = new Set(), nolar = new Set(), yolda = new Map(), agda = new Map(), taze = new Map(), silinen = new Set(), dugum = new Map();
  const kumele = (k, s, x) => { if (x) { s.add(x); mem.set(k, [...new Set([...mem.get(k, []), x])].slice(-400)); } else for (const y of mem.get(k, [])) s.add(y); }, benimYap = (id) => kumele('benim', benim, id);
  const kuyruk = (m, ekle) => { const k = 'bekleyen:' + m.oda, l = mem.get(k, []).filter((y) => y.no !== m.no); if (ekle) l.push({ no: m.no, ad: m.ad, metin: m.metin, ust: m.ust, z: m.z, oda: m.oda }); mem.set(k, l.length ? l : null); };
  const HATA = { yavas: 'Çok hızlı yazıyorsun, bir dakika bekle.', yogun: 'Şu an çok mesaj geliyor, bir dakika sonra dene.', mesgul: 'Mesaj yeri meşgul, yeniden dene.', korunan: 'Bu ad site sahibine ayrılmış. Başka bir ad yaz.', ad: 'Adını yaz.', bos: 'Mesaj boş.', izin: 'Bu mesajı yalnız yazan silebilir.' };
  const neden = (e) => HATA[e?.kod] || (navigator.onLine === false ? 'İnternet yok.' : 'Mesaj yeri cevap vermedi.');

  async function tazele(sessiz) {
    const o = oda; if (yukleniyor === o) return; yukleniyor = o; clearTimeout(saat); if (o.eski && !eskiAlindi && !(sessiz && eskiHata)) eskiOku(o); if (!sessiz) { hata = ''; ciz(); }
    try {
      const l = await depoAl().then((d) => d.oku(o.id)); if (o === oda) {
        /* az önce yazılan mesaj, ondan önce yola çıkmış eski bir listeyle ekrandan kaybolmasın; silinen de geri gelmesin */
        const var_ = new Set(l.map((m) => m.id)), t = Date.now(); for (const [id, x] of taze) if (var_.has(id) || t - x.t > 90000) taze.delete(id);
        sunucu = [...l, ...[...taze.values()].filter((x) => x.oda === o.id).map((x) => x.m)].filter((m) => !silinen.has(m.id)); hata = '';
        /* cevabı yolda kaybolmuş ya da öteki sekmede yazılmış mesajım: "gönderilmedi" diye ikinci kez görünmez, silebilirim. Numara listede herkese açık: yalnız ilki benimdir */
        kumele('benim', benim); kumele('nolar', nolar); const ilk = new Set(); for (const m of sunucu) if (nolar.has(m.no) && !ilk.has(m.no)) { ilk.add(m.no); if (!benim.has(m.id)) benimYap(m.id); const b1 = bekleyen.find((y) => y.no === m.no && y.durum === 'kaldi'); if (b1) { bekleyen = bekleyen.filter((y) => y !== b1); kuyruk(b1); } }
        if (bilinen) for (const m of sunucu) if (!bilinen.has(m.id) && !benim.has(m.id)) yeniler.add(m.id); bilinen = new Set(sunucu.map((m) => m.id));
      }
    } catch (e) { if (o === oda) hata = neden(e); } finally { if (yukleniyor === o) yukleniyor = null; if (o === oda) { ciz(); kur(); } }
  }
  /* Blogger'ın eski yorumları ayrı gelir: gecikirse yeni mesajları bekletmez */
  async function eskiOku(o) { if (eskiYolda === o) return; eskiYolda = o; if (gelen && o === ODALAR[0] && !eskiL.length && (eskiL = sayfadaki()).length) ciz(); if (o.uzak && !o.yer) depoAl().catch(() => {}).then(() => { if (o !== oda || (depo?.yazilir && o.akis)) return; return yerAl(o).then(() => { if (o === oda) ciz(); }); }).catch(() => {}); /* Google'ın kutusu gerekmeyecekse yazının sayfası boşuna indirilmez */ let l = null; try { l = await eskiler(o); } catch { /* aşağıda söylenir */ } if (eskiYolda !== o) return; eskiYolda = null; if (o !== oda) return; eskiHata = !l; if (l) { const var_ = new Set(l.map((m) => m.id)); eskiL = gelen && o === ODALAR[0] ? [...l, ...sayfadaki().filter((m) => !var_.has(m.id))] : l; eskiAlindi = true; } ciz(); }
  const kur = () => { clearTimeout(saat); if (acik && !D.hidden && depo?.bekle) saat = setTimeout(() => tazele(true), hata ? 60000 : depo.bekle); };
  function odaya(o) { if (o === oda) return; mem.set('taslak:' + oda.id, yaziK.value.trim() ? yaziK.value : null); oda = o; yeniler.clear(); bilinen = null; sunucu = []; eskiL = []; eskiAlindi = eskiHata = false; eskiYolda = null; hata = ''; hedef = ''; yanitla(null); odaYukle(); tazele(); }
  function odaYukle() { bekleyen = mem.get('bekleyen:' + oda.id, []).filter((m) => m && m.no && m.metin).map((m) => yolda.get(m.no) || agda.get(m.no) || { ...m, durum: 'kaldi', neden: 'Gönderilemedi.' }); yaziK.value = mem.get('taslak:' + oda.id, '') || ''; boy(); ciz(); }

  /* ---------- çizim ---------- */
  const silebilir = (m) => !m.eski && depo?.yazilir && (benim.has(m.id) || mem.get('sahip', false) === true);
  const harf = (ad) => (temizAd(ad)[Symbol.iterator]().next().value || '?').toLocaleUpperCase('tr');
  function profil(m) {
    const av = h('span', { className: 'pu-av', 'aria-hidden': 'true', textContent: harf(m.ad) }); let n = 7; for (const c of m.ad) n = (n * 31 + c.codePointAt(0)) % 3600; av.classList.add('t' + n % 3); /* aynı ad hep aynı tonda (ana rengin üç tonu): kim yazmış, bakınca ayrılır */
    if (m.resim) { const i = h('img', { alt: '', decoding: 'async', referrerPolicy: 'no-referrer', load: () => i.classList.add('var'), error: () => i.remove(), src: m.resim }); av.append(i); } /* resim gelene kadar (ya da hiç gelmezse) baş harf görünür */
    return av;
  }
  /* kısa satır: yazının altındaki kartta ve "Son yorumlar"da; dokununca o yoruma götürür */
  const ozet = (m, ustAd, click, nere) => h('button', { type: 'button', className: 'pu-msg cm pk-m', 'aria-label': `${m.ad}: ${m.metin.slice(0, 80)}. ${nere ? nere + '. ' : ''}Yorumlarda aç`, click }, profil(m),
    h('span', { className: 'pu-who' }, h('b', { textContent: m.ad }), m.sahip ? h('span', { className: 'pu-tag', textContent: 'Yazar' }) : benim.has(m.id) ? h('span', { className: 'pu-tag', textContent: 'Sen' }) : null, h('time', { 'data-z': String(m.z), textContent: once(m.z) })),
    h('span', { className: 'pu-tx' }, ustAd ? h('span', { className: 'pp-kim', textContent: '@' + ustAd + ' ' }) : null, m.metin.replace(/\s+/g, ' ')), nere ? h('span', { className: 'pp-nere', textContent: nere }) : null);
  const uzun = (s) => s.length > 700 || s.split('\n').length > 12, acilan = new Set(); /* çok uzun yorum listeyi kaplamasın */
  function satir(m, alt) {
    const av = profil(m), kisa = !m.durum && uzun(m.metin) && !acilan.has(m.id), kisi = benim.has(m.id) || m.durum, yazar = m.ustAd ? [h('span', { className: 'pp-kim', textContent: '@' + m.ustAd }), ' '] : [];
    const is = m.durum ? [] : [depo?.yazilir ? dugme('rep', 'Yanıtla: ' + m.ad, () => yanitla(m)) : m.eski && yer(oda).cer ? dugme('rep', 'Yanıtla: ' + m.ad, () => cerceveAc(m)) : null, dugme('copy', 'Kopyala', (e) => kopyala(m, e.currentTarget)), silebilir(m) ? dugme('del', 'Sil', (e) => silSor(m, e.currentTarget)) : null];
    return h('article', { className: 'pu-msg cm' + (m.durum ? ' ' + m.durum : ''), 'data-id': m.id || m.no }, av,
      h('div', { className: 'pu-who' }, h('b', { textContent: m.ad }), m.sahip ? h('span', { className: 'pu-tag', textContent: 'Yazar' }) : kisi ? h('span', { className: 'pu-tag', textContent: 'Sen' }) : null, h('time', { dateTime: new Date(m.z).toISOString(), 'data-z': m.durum ? null : String(m.z), title: new Date(m.z).toLocaleString('tr'), textContent: m.durum === 'gidiyor' ? 'gönderiliyor…' : m.durum ? 'gönderilmedi' : once(m.z) })),
      h('div', { className: 'pu-tx pp-tx' + (kisa ? ' kisa' : '') }, yazar, zengin(m.metin)), kisa ? h('button', { type: 'button', className: 'pp-dev', textContent: 'Devamını oku', click: () => { acilan.add(m.id); ciz(); } }) : null,
      m.durum === 'kaldi' ? h('div', { className: 'pp-hata' }, h('span', { textContent: m.neden || 'Gönderilemedi.' }), h('button', { type: 'button', className: 'pu-chip', textContent: 'Yeniden dene', click: () => yolla(m) }), h('button', { type: 'button', className: 'pu-chip', textContent: 'Vazgeç', click: () => vazgec(m) })) : h('div', { className: 'pu-acts' }, is),
      alt?.length ? h('div', { className: 'pu-reps' }, alt.map((x) => satir(x))) : null);
  }
  function ciz() {
    const yz = yer(oda).yazar, gelen = new Set(sunucu.map((m) => m.no)), hepsi = [...[...eskiL.map((m) => (yz && m.no1 === yz ? { ...m, sahip: true } : m)), ...sunucu].sort((a, b) => a.z - b.z), ...bekleyen.filter((m) => !gelen.has(m.no))], id = new Map(hepsi.map((m) => [m.id || m.no, m])), kok = [], alt = new Map();
    for (const m of hepsi) { /* yanıtın yanıtı da ilk mesajın altında durur, kime yazıldığı adıyla görünür */
      let p = id.get(m.ust), son = p, k = 0; while (p && id.get(p.ust) && k++ < 50) p = id.get(p.ust); if (p && p !== m && k < 50) { const a = p.id || p.no; (alt.get(a) || alt.set(a, []).get(a)).push({ ...m, ustAd: son !== p ? son.ad : '' }); } else kok.push(m);
    }
    const bas = oda.uzak && oda.sayfa ? oda.bas || yer(oda).bas || '' : ''; kucuk.textContent = [hepsi.length ? `${hepsi.length} ${oda.sayfa ? 'yorum' : 'mesaj'}` : '', bas].filter(Boolean).join(' · '); yaziyaD.hidden = !(oda.uzak && oda.sayfa); if (!yaziyaD.hidden) yaziyaD.href = oda.uzak + '#comment';
    baslik.textContent = !cer.hidden ? (cerY ? 'Yanıt: ' + cerY.ad : 'Yorum yaz') : opt.ad || (oda.sayfa ? 'Yorumlar' : '#Sohbet'); const gor = ODALAR.map((o) => o === oda || !depo || acilir(o)); [...sekme.children].forEach((b, i) => { b.hidden = !gor[i]; b.setAttribute('aria-selected', String(ODALAR[i] === oda)); }); sekme.hidden = gor.filter(Boolean).length < 2 || !ODALAR.includes(oda) || !cer.hidden;
    const yazar = depo?.yazilir, cv = !yazar && (depo || hata) && oda.eski && (yer(oda).cer || (oda.uzak && (oda.yerYolda || (!oda.yer && !eskiHata)))); kutu.hidden = !yazar; cerD.hidden = !cv || !cer.hidden; yaziK.placeholder = oda.sayfa ? 'Yorum yaz' : 'Bir şey yaz';
    const not = uyari || depo?.not || (depo && !yazar && !cv ? 'Burada şimdilik yazılamıyor: mesaj yeri bağlanmadı.' : ''); durum.textContent = not; durum.hidden = !not || !cer.hidden;
    const dip = enAlt(), yeri = dip ? null : okunan(), odak = root.activeElement, od = odak?.closest?.('.pu-msg')?.dataset.id, et = odak?.getAttribute?.('aria-label') || odak?.textContent;
    const cocuk = [], kalan = new Set(), koy = (k, s, yap) => { let d = dugum.get(k); if (!d || d.s !== s) dugum.set(k, (d = { s, el: yap() })); kalan.add(k); cocuk.push(d.el); };
    const h1 = hata ? hata + ' Mesajlar alınamadı.' : eskiHata ? 'Eski yorumlar alınamadı.' : ''; if (h1) koy('hata', h1, () => hataSatir(h1));
    for (const m of kok) { const k = m.id || m.no, a = alt.get(k) || []; koy(k, JSON.stringify([m, a, yazar, [m, ...a].map((x) => [silebilir(x), acilan.has(x.id)]), !!yer(oda).cer]), () => satir(m, a)); }
    if (!hepsi.length && !h1) {
      const bekle = yukleniyor === oda || !depo || !!eskiYolda;
      koy('bos', JSON.stringify([bekle, oda.sayfa, yazar, !!cv]), () => (bekle ? iskelet(4) : h('div', { className: 'pp-bos' }, h('i', { className: 'pp-sim' }, ikon('chat')), h('p', {}, h('b', { textContent: oda.sayfa ? 'Henüz yorum yok' : 'Henüz mesaj yok' }), yazar || cv ? 'İlk yazan sen ol.' : ''))));
    }
    for (const k of dugum.keys()) if (!kalan.has(k)) dugum.delete(k);
    const kal = new Set(cocuk); for (const c of [...liste.children]) if (!kal.has(c)) c.remove(); cocuk.forEach((c, i) => { if (liste.children[i] !== c) liste.insertBefore(c, liste.children[i] || null); });
    if (od && et && !odak.isConnected) [...liste.querySelectorAll('.pu-msg')].find((x) => x.dataset.id === od)?.querySelectorAll('button').forEach((x) => { if ((x.getAttribute('aria-label') || x.textContent) === et) x.focus({ preventScroll: true }); });
    if (odak && !odak.isConnected && !root.activeElement) liste.focus({ preventScroll: true }); /* silinen satırdaki düğmeyle birlikte klavye odağı sayfaya düşmesin */
    if (dip) liste.scrollTop = liste.scrollHeight; else if (yeri) { const e = bul(yeri[0]); if (e) liste.scrollTop += basi(e).top - yeri[1]; }
    const d = [kutu.hidden, sekme.hidden, durum.hidden || durum.textContent].join(); if (d !== duzen) { duzen = d; boy(); } yeniBak(); gitHedef(); sonD.hidden = !!opt.oda || betik || !(depo?.yazilir || blogda()); if (oda === ODALAR[0]) kart?.(hepsi, id, h1); if (oda.sayfa && eskiAlindi && !yukleniyor && !h1) sayiYaz(oda.yol || yol, eskiL.length + sunucu.length);
  }
  const iskelet = (n) => h('div', { className: 'pp-isk', role: 'status', 'aria-label': 'Yükleniyor…' }, Array.from({ length: n }, () => h('div', {}, h('span', { className: 'pu-av' }), h('i'), h('i'))));
  let duzen = '', sonda = true, boyu = 0; const enAlt = () => liste.scrollHeight - liste.scrollTop - liste.clientHeight < 60;
  /* klavye açılınca, kutu büyüyünce, telefon dönünce liste kısalır: en alttaysak en altta kalırız, yukarıda okuyanın yeri değişmez */
  liste.addEventListener('scroll', () => { if (liste.clientHeight === boyu) sonda = enAlt(); yeniBak(); }, { passive: true });
  new ResizeObserver(() => { boyu = liste.clientHeight; if (sonda) liste.scrollTop = liste.scrollHeight; yeniBak(); }).observe(liste);
  /* okunan: başlığı görünen ilk mesaj. Üstüne eski yorumlar ya da bir yanıt gelse de aynı yükseklikte kalır (Safari bunu kendisi yapmıyor, en üstte Chrome da) */
  const bul = (id) => [...liste.querySelectorAll('.pu-msg')].find((x) => x.dataset.id === id), basi = (e) => e.querySelector('.pu-who').getBoundingClientRect();
  const okunan = () => { const t = liste.getBoundingClientRect().top; for (const e of liste.querySelectorAll('.pu-msg')) { const y = basi(e); if (y.bottom > t + 4) return [e.dataset.id, y.top]; } return null; };
  const gotur = (e) => { liste.scrollTop += basi(e).top - liste.getBoundingClientRect().top - liste.clientHeight / 3; e.classList.remove('pp-bak'); void e.offsetWidth; e.classList.add('pp-bak'); };
  let hedef = ''; const gitHedef = () => { const e = hedef && bul(hedef); if (e) { hedef = ''; requestAnimationFrame(() => gotur(e)); } }; /* başka yazının yorumuna gidilirken önce o yazının listesi gelir */
  /* Yukarıda okurken gelen mesaj sessiz kalmaz: "↓ 2 yeni yorum". Ekrana giren mesaj yeni olmaktan çıkar */
  const yeniler = new Set(); let bilinen = null; /* null: oda yeni açıldı, gelenler "yeni" sayılmaz */
  const yeniD = h('button', { type: 'button', className: 'pu-chip pp-yeni', hidden: true, mousedown: (e) => e.preventDefault(), click: () => { const e = yeniBak(); if (root.activeElement === yeniD) liste.focus({ preventScroll: true }); if (e) gotur(e); } });
  function yeniBak() {
    if (!yeniler.size || !acik || liste.clientHeight < 90) { yeniD.hidden = true; return null; } const l = liste.getBoundingClientRect();
    const k = [...liste.querySelectorAll('.pu-msg')].filter((e) => yeniler.has(e.dataset.id)).filter((e) => { const y = basi(e), gor = y.top > l.top - 4 && y.bottom < l.bottom; if (gor) yeniler.delete(e.dataset.id); return !gor; });
    yeniD.hidden = !k.length; if (!k.length) return null; const yukari = basi(k[0]).top < l.top, yer = yukari ? ust : durum.parentElement, s = `${yukari ? '↑' : '↓'} ${k.length} yeni ${oda.sayfa ? 'yorum' : 'mesaj'}`;
    if (yeniD.parentElement !== yer) yer.append(yeniD); if (yeniD.textContent !== s) yeniD.textContent = s; return k[0];
  }
  const saatler = () => { for (const e of [...panel.querySelectorAll('time[data-z]'), ...(kartY?.querySelectorAll('time[data-z]') || [])]) { const s = once(+e.dataset.z); if (e.textContent !== s) e.textContent = s; } };
  const hataSatir = (s) => h('div', { className: 'pp-hata' }, h('span', { textContent: s }), h('button', { type: 'button', className: 'pu-chip', textContent: 'Yeniden dene', click: () => tazele() }));
  const dibe = () => requestAnimationFrame(() => { sonda = true; liste.scrollTop = liste.scrollHeight; });
  /* yazdığım mesaj görünsün: yanıtsa listenin ortasındadır */
  const goster = (no) => requestAnimationFrame(() => {
    const k = sunucu.find((x) => x.no === no)?.id || no, e = bul(k); if (!e) return; const r = e.getBoundingClientRect(), l = liste.getBoundingClientRect();
    if (r.top < l.top + 8) liste.scrollTop += r.top - l.top - 12; else if (r.bottom > l.bottom - 8) liste.scrollTop += Math.min(r.bottom - l.bottom + 24, r.top - l.top - 12); sonda = enAlt();
  });

  /* ---------- yazma ---------- */
  const ad = () => temizAd(mem.get('ad', ''));
  function adGoster() { const a = ad(); adD.replaceChildren(a ? h('b', { textContent: harf(a) }) : ikon('kisi')); adD.setAttribute('aria-label', a ? `Adın: ${a}. Değiştir` : 'Adını yaz'); adD.title = a || 'Adını yaz'; }
  function adSor(v, odak = true) { adSatir.hidden = !v; if (v) { adKutu.value = ad(); if (odak) adKutu.focus(); } else { adSonra = false; yaziK.focus(); } boy(); }
  function adKaydet() { /* "Ali#şifre": şifre yalnız mesaj yerine gider, ekranda görünmez; başka ad yazılınca unutulur */
    const [a, ...s] = adKutu.value.split('#'), t = temizAd(a), g = adSonra; if (!t) { adKutu.focus(); return; }
    if (s.length || t !== ad()) { mem.set('sifre', s.join('#').trim() || null); mem.set('sahip', null); } mem.set('ad', t); adGoster(); adSor(false); for (const m of [...bekleyen]) if (m.adli && m.durum === 'kaldi') yolla(m); if (g) gonder(); else ciz();
  }
  let adSonra = false, geriAlinan = null, uyari = '', uyariS = 0;
  const uyar = (s) => { uyari = s; clearTimeout(uyariS); uyariS = setTimeout(() => { uyari = ''; ciz(); }, 6000); ciz(); };
  function yanitla(m) { yanit = m; bilgi.hidden = !m; bilgi.replaceChildren(...(m ? [h('button', { type: 'button', className: 'pp-ali', 'aria-label': `Yanıt: ${m.ad}. Mesaja git`, mousedown: (e) => e.preventDefault(), click: () => { const e = bul(m.id); if (e) gotur(e); } }, h('b', { textContent: 'Yanıt: ' + m.ad }), h('span', { textContent: [...m.metin.replace(/\s+/g, ' ')].slice(0, 140).join('') })), dugme('x', 'Yanıttan vazgeç', () => yanitla(null))] : [])); if (m) yaziK.focus(); boy(); }
  function gonder() {
    const metin = temizMetin(yaziK.value); if (!metin || !depo?.yazilir) return;
    if (!adSatir.hidden && adKutu.value.trim()) { adSonra = true; adKaydet(); return; } /* adını yazıp doğrudan Gönder'e basan */ if (!ad()) { adSor(true); adSonra = true; return; }
    const u = yanit?.id || '', g = geriAlinan, ayni = g && g.oda === oda.id && g.metin === metin && g.ust === u; geriAlinan = null; /* vazgeçilip olduğu gibi yeniden gönderilen mesaj aynı numarayla gider: aslında kaydolmuşsa ikinci kez yazılmaz */
    const m = { no: ayni ? g.no : uid(), oda: oda.id, ad: ad(), metin, ust: u, z: Date.now(), durum: 'gidiyor' };
    kumele('nolar', nolar, m.no); bekleyen.push(m); yaziK.value = ''; mem.set('taslak:' + oda.id, null); yanitla(null); if (fine()) yaziK.focus({ preventScroll: true }); yolla(m); goster(m.no);
  }
  let sira = Promise.resolve(); /* mesajlar yazıldıkları sırayla, tek tek gider */
  function yolla(m) { if (!ad()) { m.adli = true; adSor(true); return; } agda.delete(m.no); m.durum = 'gidiyor'; m.neden = ''; m.adli = false; m.z = Date.now(); m.ad = ad(); kuyruk(m, true); yolda.set(m.no, m); ciz(); sira = sira.then(() => gonderim(m)).catch(() => {}); }
  async function gonderim(m) {
    const s = mem.get('sifre', ''), simdi = () => mem.get('sifre', '') === s; /* cevap beklerken şifre değişmişse eski cevap yenisini silmez */
    try {
      const x = await depo.yaz(m); benimYap(x.id); taze.set(x.id, { m: x, oda: m.oda, t: Date.now() }); if (m.oda === oda.id && !sunucu.some((y) => y.id === x.id)) sunucu.push(x); bekleyen = bekleyen.filter((y) => y.no !== m.no); kuyruk(m);
      if (!simdi()) { /* sıradaki mesaj gösterir */ } else if (x.sahip) mem.set('sahip', true); else if (depo.bekle && s) { mem.set('sifre', null); mem.set('sahip', null); uyar('Mesajın gitti. Adında # işaretinden sonrası şifre sayıldı, tanınmadı. Site sahibiysen: şifreyi koda yeni yazdıysan yeni sürüm dağıt.'); }
    } catch (e) { m.durum = 'kaldi'; m.neden = neden(e); if (!HATA[e?.kod]) agda.set(m.no, m); m.adli = e?.kod === 'korunan'; if (m.adli && simdi() && ad() === m.ad) { mem.set('ad', null); mem.set('sifre', null); mem.set('sahip', null); adGoster(); if (acik && m.oda === oda.id) adSor(true, !yaziK.value.trim()); /* yazmaya devam edenin imleci kaçmasın */ } }
    yolda.delete(m.no); ciz();
  }
  /* internet yüzünden kalan mesaj, hangi odada yazıldıysa orada, bağlantı gelince kendiliğinden gider (aynı mesaj iki kez kaydolmaz) */
  const kalaniYolla = () => { for (const m of [...agda.values()]) if (Date.now() - m.z < 6e5) { if (mem.get('bekleyen:' + m.oda, []).some((y) => y.no === m.no)) yolla(m); else { agda.delete(m.no); bekleyen = bekleyen.filter((y) => y.no !== m.no); ciz(); } } }; /* saklanan sırada yoksa öteki sekmede vazgeçilmiş ya da gönderilmiştir */
  function vazgec(m) {
    agda.delete(m.no); bekleyen = bekleyen.filter((y) => y.no !== m.no); kuyruk(m); ciz();
    if (!yaziK.value.trim()) { yaziK.value = m.metin; mem.set('taslak:' + oda.id, m.metin); geriAlinan = m; yanitla([...eskiL, ...sunucu].find((x) => m.ust && x.id === m.ust) || null); boy(); } yaziK.focus();
  }
  /* Yazan kişi sildiğini geri alamaz: ilk dokunuş aynı yerde sorar, ikincisi siler; dokunulmazsa 4 saniyede eski hâline döner */
  function silSor(m, d) {
    if (d.classList.contains('emin')) { if (Date.now() - d.t > 350) sil(m); return; } /* yanlışlıkla çift dokunuş silmez */
    const sor = (v) => { d.classList.toggle('emin', v); d.parentElement?.classList.toggle('sor', v); d.setAttribute('aria-label', v ? 'Silinsin mi? Silmek için yeniden bas' : 'Sil'); d.querySelector('span')?.remove(); if (v) d.append(h('span', { textContent: 'Silinsin mi?' })); };
    d.t = Date.now(); sor(true); setTimeout(sor, 4000, false);
  }
  async function sil(m) {
    const o = oda, i = sunucu.findIndex((x) => x.id === m.id), eski = sunucu[i]; if (i < 0) return; sunucu.splice(i, 1); silinen.add(m.id); ciz();
    try { await depo.sil(m.id, o.id); taze.delete(m.id); } catch (e) { silinen.delete(m.id); if (o === oda && !sunucu.some((x) => x.id === eski.id)) sunucu.push(eski); if (e?.kod === 'izin') mem.set('sahip', null); uyar('Silinemedi. ' + neden(e)); }
  }
  async function kopyala(m, d) {
    let oldu = true; try { await navigator.clipboard.writeText(m.metin); } catch { const t = h('textarea', { value: m.metin, readOnly: true, tabIndex: -1 }); t.style.cssText = 'position:fixed;top:0;opacity:0'; panel.append(t); t.select(); try { oldu = D.execCommand('copy'); } catch { oldu = false; } t.remove(); d.focus({ preventScroll: true }); }
    if (!oldu) return uyar('Kopyalanamadı. Yazıyı seçip kopyala.'); d.replaceChildren(ikon('ok')); setTimeout(() => d.replaceChildren(ikon('copy')), 1400);
  }
  /* Kutu yazıyla büyür. Satıra sığıp sığmadığına hep dar hâlinde bakılır, yoksa sınırda her harfte açılıp kapanıyor. Gönder hiçbir ekranda dışarıda kalmaz:
     klavye açıkken ya da yakınlaştırılmış ekranda önce yazı alanı kısalır (içinde kayar), yetmezse panel "dar" düzene geçer */
  function boy() {
    gonderD.disabled = !yaziK.value.trim(); if (kutu.hidden) return; const dip = enAlt(), yer = liste.scrollTop, y = yaziK.style, tasan = () => panel.scrollHeight - panel.clientHeight; kap.classList.remove('dar', 'dar2'); kutu.classList.remove('tall'); y.maxHeight = ''; y.height = 'auto';
    kutu.classList.toggle('tall', yaziK.scrollHeight > 50 || yaziK.value.includes('\n')); y.height = yaziK.scrollHeight + 'px';
    const az = tasan() + Math.max(0, panel.clientHeight * .18 - liste.clientHeight); if (az > 0 && !liste.hidden) { const s = getComputedStyle(yaziK), ped = parseFloat(s.paddingTop) + parseFloat(s.paddingBottom); y.maxHeight = ped + 24 * Math.max(1, Math.floor((yaziK.offsetHeight - az - ped) / 24)) + 'px'; /* satır ortasından kesilmez */ for (const c of ['dar', 'dar2']) if (tasan() > 1) kap.classList.add(c); panel.scrollTop = 0; }
    liste.scrollTop = dip ? liste.scrollHeight : yer; /* ölçerken kutu bir an kısalıyor */
  }
  yaziK.addEventListener('input', () => { boy(); mem.set('taslak:' + oda.id, yaziK.value.trim() ? yaziK.value : null); });
  gonderD.addEventListener('mousedown', (e) => e.preventDefault()); /* odak yazı kutusunda kalır: telefonda klavye her mesajda kapanıp açılmaz */
  function tus(e, t) {
    if (t === yaziK) { if (e.key === 'Enter' && !e.isComposing && (e.ctrlKey || e.metaKey || (!e.shiftKey && fine()))) { e.preventDefault(); gonder(); } }
    else if (t === adKutu) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); adKaydet(); } else if (e.key === 'Escape') { e.preventDefault(); adSor(false); } }
  }
  /* Tuşlar siteye ulaşmaz. Sitenin document'taki kısayolları gölge ağacın içindeki kutuyu tanımaz: Plus UI'da panele yazılan "h" ana sayfaya götürüyor, silme tuşu geri gidiyordu */
  const basili = new Set(); /* panele basılan tuşun bırakılışı da panelindir. Sitede basılıp panel açıkken bırakılanı ise site duyar, yoksa tuşu hâlâ basılı sanıyor */
  for (const ad1 of ['keydown', 'keypress', 'keyup']) W.addEventListener(ad1, (e) => {
    const bizim = ad1 === 'keyup' && e.code ? basili.delete(e.code) : e.target === host || (kap.open && acik); if (ad1 === 'keydown') basili[bizim ? 'add' : 'delete'](e.code); if (!bizim) return;
    e.stopImmediatePropagation(); if (ad1 === 'keydown') tus(e, e.composedPath()[0]);
  }, true);

  /* ---------- Google'ın kendi kutusu (mesaj yeri bağlı değilken) ---------- */
  let cerY = null; /* yanıt yazılan eski yorum */
  async function cerceveAc(m = null) {
    const o = oda; let u = ''; try { u = (await yerAl(o)).cer || ''; } catch { /* aşağıda söylenir */ } if (o !== oda) return; if (!/^https:\/\/(www\.)?blogger\.com\/comment/.test(u)) return uyar('Yorum kutusu açılamadı. Yazının kendi sayfasından dene.');
    if (m) u = u.replace(/(#.*)?$/, (s) => '&parentID=' + (m.ust || m.id).replace(/^b/, '') + s); /* Blogger yanıtları tek kattır: yanıtın yanıtı ilk yorumun altına gider */
    cerY = m; cer.replaceChildren(h('iframe', { src: u, title: 'Blogger yorum kutusu' })); cer.hidden = false; liste.hidden = true; geri.hidden = false; ciz();
  }
  function cerceveKapat() { cer.replaceChildren(); cer.hidden = true; liste.hidden = false; geri.hidden = true; eskiAlindi = false; tazele(); }

  /* ---------- son yorumlar ---------- */
  const blogda = () => !!plusTema() || !!D.querySelector('link[rel="alternate"][type="application/atom+xml"][href*="/feeds/"]');
  let soL = null, soYolda = false, soHata = false;
  /* yorumun odası: bu sayfanınki, Genel ya da başka bir yazınınki. Yazının adı bilinmiyorsa adresinden çıkarılır */
  function sonOda(m) {
    let y = ''; if (m.yazi) { try { y = kisaYol(new URL(m.yazi[0]).pathname); } catch { return null; } if (y === SOHBET && genel) return genel; } else if (m.oda === GENEL) return genel || null; else if (m.oda.startsWith(location.host + '/')) y = m.oda.slice(location.host.length); if (!y) return null;
    return ODALAR.find((o) => o.id === (location.host + y).slice(0, 160)) || uzakOda(y, m.yazi?.[1]);
  }
  const odaAdi = (o) => { if (o.id === GENEL) return '#Sohbet'; if (!o.uzak) return o.ad; const b = o.bas || o.yer?.bas || mem.get('yer:' + o.uzak, null)?.bas; if (b) return b; let s = o.yol.split('/').pop().replace(/\.html?$/i, ''); try { s = decodeURIComponent(s); } catch { /* olduğu gibi */ } s = s.replace(/[-_]+/g, ' ').trim(); return s ? s[0].toLocaleUpperCase('tr') + s.slice(1) : 'Ana sayfa'; };
  function sonAc() { panel.append(soV); for (const e of [ust, liste, cer, ayak]) e.inert = true; soGeri.focus({ preventScroll: true }); sonOku(); }
  function sonKapat(odak = true) { if (!soV.isConnected) return; soV.remove(); for (const e of [ust, liste, cer, ayak]) e.inert = false; if (odak) sonD.focus({ preventScroll: true }); }
  async function sonOku() {
    if (soYolda) return; soYolda = true; soHata = false; sonCiz(); const [a, b] = await Promise.allSettled([depoAl().then((d) => d.son()), blogda() ? akisOku('/feeds/comments/default', 100) : []]);
    soYolda = false; soHata = a.status === 'rejected' || b.status === 'rejected'; if (!soHata || !soL) soL = [...(a.value || []), ...(b.value || [])].map((m) => ({ ...m, o: sonOda(m) })).filter((m) => m.o); sonCiz();
  }
  function sonCiz() {
    const l = (soL || []).filter((m) => !silinen.has(m.id)), id = new Map(l.map((m) => [m.id, m])), kok = new Map(), konu = soTur[1].getAttribute('aria-pressed') === 'true';
    for (const m of l) { let p = m, k = 0; while (id.get(p.ust) && k++ < 50) p = id.get(p.ust); const x = kok.get(p) || kok.set(p, { n: 0, z: 0 }).get(p); if (p !== m) x.n++; x.z = Math.max(x.z, m.z); }
    const g = (konu ? [...kok].sort((a, b) => b[1].z - a[1].z).map((x) => x[0]) : l.sort((a, b) => b.z - a.z));
    soSay.textContent = g.length ? `${g.length} ${konu ? 'konu' : 'yorum'}` : ''; const satir = g.map((m) => ozet(m, id.get(m.ust)?.ad, () => { sonKapat(false); (fine() ? liste : panel).focus({ preventScroll: true }); odaya(m.o); hedef = m.id; gitHedef(); }, odaAdi(m.o) + (kok.get(m)?.n ? ` · ${kok.get(m).n} yanıt` : '')));
    soSatir.replaceChildren(...(soHata ? [h('div', { className: 'pp-hata' }, h('span', { textContent: 'Yorumların hepsi alınamadı.' }), h('button', { type: 'button', className: 'pu-chip', textContent: 'Yeniden dene', click: () => sonOku() }))] : []), ...(satir.length ? satir : soYolda && !soL ? [iskelet(5)] : soHata ? [] : [h('p', { className: 'pk-bos', textContent: 'Henüz yorum yok.' })]));
  }
  /* Temanın eski penceresi açılmaz: onu açan kutu bu panele bağlanır (tema kutuyu işaretlerse panel açılır, kaldırırsa kapanır) */
  const devral = (k) => Object.defineProperty(k, 'checked', { configurable: true, get: () => acik, set: (v) => { v ? ac() : kapat(); } });

  /* ---------- açma / kapama ---------- */
  let tasma = null; /* null: sayfanın kaydırması bizde kilitli değil */
  let fabdan = false; /* köşe düğmesiyle açıldıysa kapanınca odak ona döner */
  const yazmaya = () => { if (!acik) return; if (!kutu.hidden) yaziK.focus({ preventScroll: true }); else if (!cerD.hidden) cerceveAc(); };
  async function ac(o, is = '') { /* is: 'yaz' = yazmaya hazır açılır, yoksa gidilecek yorumun kimliği */
    if (o) odaya(o); else if (!acik && !ODALAR.includes(oda)) odaya(ODALAR[0]); if (acik) return; acik = true; fabdan = root.activeElement === fab; if (!host.isConnected) (D.body || K).append(host); /* sayfa daha inerken basıldı */ renk(kap); await stilHazir; if (!acik || kap.open) return;
    if (!ic) { panel.plusCek?.birak(); try { kap.showModal(); } catch { acik = false; return; } if (tasma == null) { tasma = K.style.overflow; K.style.overflow = 'hidden'; } sigdir(); ((fine() || is === 'yaz') && !kutu.hidden ? yaziK : panel).focus({ preventScroll: true }); }
    fab.hidden = true; boy(); dibe(); if (is === 'yaz') yazmaya(); else if (is) requestAnimationFrame(() => { const e = bul(is); if (e) gotur(e); }); saatler(); await tazele(!!(sunucu.length || eskiL.length)); if (!ic && fine() && !kutu.hidden && root.activeElement === panel) yaziK.focus({ preventScroll: true }); if (is === 'yaz' && cer.hidden && !root.activeElement?.closest?.('.pu-box')) yazmaya();
  }
  function kapat() { if (ic || !acik) return; if (kap.open) kap.close(); kapandi(); }
  function kapandi() { if (!acik || kap.open) return; acik = false; sonKapat(false); clearTimeout(saat); if (tasma != null) { K.style.overflow = tasma; tasma = null; }
    if (alindi) D.getElementById('forComments')?.dispatchEvent(new Event('change', { bubbles: true })); /* tema kendi penceresini kapanmış saysın: yoksa sayfanın kaydırması kilitli kalıyor, #comment bağlantısıyla gelende pencere yeniden açılıyor */
    if (!fabYok) renk(fab); if (!cer.hidden) { cer.replaceChildren(); cer.hidden = true; liste.hidden = false; geri.hidden = true; eskiAlindi = false; /* az önce Google'ın kutusuna yazılan yorum açılınca görünsün */ } fab.hidden = fabYok; yerBul(); if (fabdan && !fab.hidden && (!root.activeElement || kap.contains(root.activeElement))) fab.focus({ preventScroll: true }); }
  const vv = W.visualViewport, sigdir = () => { if (!vv || !acik || vv.scale > 1.05) return; const k = Math.max(0, W.innerHeight - vv.height - vv.offsetTop); kap.style.setProperty('--pk', (k > 60 ? k : 0) + 'px'); kap.style.setProperty('--pv', vv.height + 'px'); boy(); };
  if (!ic) {
    let basilan = null; kap.addEventListener('pointerdown', (e) => { basilan = e.target; }, true); /* yazı seçerken fare dışarıda bırakılırsa tıklama pencereye gelir: içeride basılmışsa kapanmaz */
    kap.addEventListener('cancel', (e) => { if (e.target === kap && soV.isConnected) { e.preventDefault(); sonKapat(); } }); /* Esc ve telefonun Geri tuşu önce son yorumlardan döner */ kap.addEventListener('close', kapandi); kap.addEventListener('click', (e) => { if (e.target === kap && basilan === kap && e.detail < 2) kapat(); /* çift tıklamayla açanın ikinci tıklaması kapatmasın */ }); vv?.addEventListener('resize', sigdir); vv?.addEventListener('scroll', sigdir);
    cek(panel, { tut, bas: '.pu-top', kapat, once: () => liste.scrollHeight - liste.scrollTop - liste.clientHeight < 40, sonra: (altta) => { if (altta) liste.scrollTop = liste.scrollHeight; } });
  }
  D.addEventListener('visibilitychange', () => { if (acik && !D.hidden) tazele(true); else clearTimeout(saat); });
  W.addEventListener('online', () => { kalaniYolla(); if (acik) tazele(true); });
  setInterval(() => { if ((acik || kartY) && !D.hidden) saatler(); }, 30000);

  /* ---------- köşe düğmesi: altındaki sabit çubuğun ya da yazı kutusunun üstüne çıkar ---------- */
  const TABAN = /^\d{1,3}$/.test(opt.dugme || '') ? +opt.dugme : 18; let yerS = 0, yerS2 = 0;
  function engel(x, y) {
    for (const e of D.elementsFromPoint(x, y)) {
      if (e === host || e === D.body || e === K) continue; let sabit = null, kayar = false;
      for (let p = e; p && p !== D.body; p = p.parentElement) { const s = getComputedStyle(p), r = p.getBoundingClientRect(); if (p !== e && /auto|scroll/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 2) kayar = true; if ((s.position === 'fixed' || (s.position === 'sticky' && s.bottom !== 'auto')) && r.height < W.innerHeight * .5) { sabit = r; break; } }
      if (sabit) return sabit; const form = e.closest('form'), is = form && form.offsetHeight < W.innerHeight * .5 ? form : e.closest('button,a[href],input,textarea,select,[contenteditable],[role=button]'); if (is && !kayar && K.scrollHeight <= W.innerHeight + 2) return is.getBoundingClientRect(); /* kaymayan sayfa: altta duran yazı kutusu */
    }
    return null;
  }
  function yerBul() {
    if (fab.hidden) return; if (!opt.dugme && D.querySelector(HEP)) { fabYok = fab.hidden = true; K.style.removeProperty('--plus-dugme'); return; } /* sitenin kendi düğmesi sonradan gelmiş */ let alt = TABAN; const x = fab.getBoundingClientRect().left;
    for (let i = 0; i < 6; i++) { const y = W.innerHeight - alt - 56, r = [[8, 8], [48, 8], [28, 28], [8, 48], [48, 48]].map(([a, b]) => engel(x + a, y + b)).filter(Boolean); if (!r.length) break; alt = Math.max(alt, ...r.map((q) => W.innerHeight - q.top)) + 12; }
    alt = alt > W.innerHeight * .6 ? TABAN : Math.round(alt); fab.style.setProperty('--pp-alt', alt + 'px'); K.style.setProperty('--plus-dugme', alt + 56 + 'px'); /* site kendi düğmesini (yukarı çık) bunun üstüne koyabilsin */
  }
  const yerSonra = (ms = 250) => { clearTimeout(yerS); clearTimeout(yerS2); yerS = setTimeout(yerBul, ms); yerS2 = setTimeout(yerBul, ms + 1500); }; /* ikinci kez: geç açılan ekranın alt menüsü için */

  /* ---------- siteye yerleşme ---------- */
  /* ---------- yazının altındaki kart: son yorumlar ve "Yorum yaz" ---------- */
  /* Yazının altında yorumlar kendiliğinden görünmez: orada yalnız "Yorumlar" düğmesi ve sayısı durur, basınca panel açılır */
  let kart = null, kartY = null; /* kart: listeyi alıp sayıyı yazar */
  async function kartKur(y) {
    const o = ODALAR[0], ad = merkez ? 'Sohbet' : 'Yorumlar'; kart = () => {}; await stilHazir;
    const e = D.createElement('plus-yorum'), r = e.attachShadow({ mode: 'open' }), say = h('small'), d = h('button', { type: 'button', className: 'pk-ac', click: () => ac(o) }, ikon('chat'), h('b', { textContent: ad }), say, ikon('ileri'));
    kartY = h('section', { className: 'pu pp pk', lang: 'tr' }, d); r.append(stil.cloneNode(), ekStil.cloneNode(true), kartY); y.replaceChildren(e); renk(kartY);
    kart = (hepsi) => { const n = hepsi.filter((m) => !m.durum).length, s = String(n || ''); if (say.textContent !== s) { say.textContent = s; if (n) d.setAttribute('aria-label', `${ad}, ${n} ${merkez ? 'mesaj' : 'yorum'}`); else d.removeAttribute('aria-label'); } };
    ciz();
    /* sayı ancak düğme ekrana yaklaşınca istenir: sayfanın açılışını yavaşlatmaz */
    const g = new IntersectionObserver((x) => { if (!x.some((i) => i.isIntersecting)) return; g.disconnect(); if (!acik && oda === o) tazele(); }, { rootMargin: '600px 0px' }); g.observe(kartY);
  }
  /* Yazı kartlarındaki yorum sayısı: Blogger'ınki + mesaj yerindeki. İlk sayı saklanır, iki kez eklenmez; sonradan yüklenen kartlar da sayılır */
  const asil = new WeakMap(), sayiYolu = (e) => { const u = e.getAttribute('href') || '#'; if (u[0] === '#') return yol; try { return kisaYol(new URL(u, location.href).pathname); } catch { return ''; } };
  const sayiYaz = (y, n) => { for (const e of plusTema() ? D.querySelectorAll('.cmnt[data-text]') : []) if (sayiYolu(e) === y) { asil.set(e, 1); if (e.getAttribute('data-text') !== String(n)) e.setAttribute('data-text', n); } };
  let sayildi = false;
  async function sayilar() {
    if (sayildi || !depo?.sayi || !plusTema() || !D.querySelector('.cmnt[data-text]')) return; sayildi = true; let n; try { n = await depo.sayi(); } catch { return; }
    const ekle = () => { for (const e of D.querySelectorAll('.cmnt[data-text]')) if (!asil.has(e)) { asil.set(e, 1); const a = n[sayiYolu(e)]; if (a) e.setAttribute('data-text', (+e.getAttribute('data-text') || 0) + a); } };
    ekle(); for (const b of D.querySelectorAll('.blogP')) new MutationObserver(ekle).observe(b, { childList: true });
  }

  let temaEki = false, fabYok = true, sustu = false, alindi = false, capa = null; const HEP = '[data-plus-ac]', TEMA = 'label[for="forComments"],.ntf-sohbet-link,#siSlideSohbet,.cm-sidebar-trigger-btn,[data-open-comments],.cmnt,a[href*="#comment"],a[href*="#Sohbet"],a[href*="#sohbet"]';
  const plusTema = () => D.getElementById('forComments') || D.querySelector('.ntf-sohbet-link'); /* Plus UI teması: kendi #Sohbet düğmeleri var */
  const buSayfa = (e) => { const u = e.getAttribute('data-href') || e.getAttribute('href') || '#'; if (u[0] === '#') return true; try { const x = new URL(u, location.href), s = (p) => p.replace(/\/+$/, ''); return x.origin === location.origin && s(x.pathname) === s(location.pathname); } catch { return false; } };
  /* Başka sayfadaki yorumlar da burada açılır: ana sayfadaki yazı kartının yorum simgesi o yazınınkini, #Sohbet her yerde sohbet sayfasınınkini getirir */
  const BLOG = /^\/(\d{4}\/\d{2}|p)\/[^/]+\.html$/, genel = ODALAR.find((o) => o.id === GENEL), odalar = new Map(), m1 = /[?&]m=1\b/.test(location.search) ? '?m=1' : '', genelKur = () => { if (genel && !genel.eski && !opt.oda && plusTema()) { genel.eski = true; genel.uzak = SOHBET + m1; } };
  const uzakOda = (y, no = '', bas = '') => { let o = odalar.get(y); if (!o) odalar.set(y, (o = { id: (location.host + y).slice(0, 160), ad: 'Yorumlar', sayfa: true, eski: BLOG.test(y) && blogda(), uzak: y + m1, yol: y, akis: '', bas: '' })); if (/^\d+$/.test(no)) o.akis ||= `/feeds/${no}/comments/default`; o.bas ||= bas; return o; };
  function yaziOdasi(t) {
    let u; try { u = new URL(t.getAttribute('data-href') || t.getAttribute('href') || '', location.href); } catch { return null; } const y = kisaYol(u.pathname);
    if (opt.oda || u.origin !== location.origin || !/^#(comment|sohbet)/i.test(u.hash) || !BLOG.test(y)) return null; if (y === SOHBET) return genel;
    const k = t.closest('[data-id]'), no = k?.dataset.id || '', b = k?.querySelector('.aTtl [data-text],.aTtl[data-text]')?.getAttribute('data-text') || k?.querySelector('img[alt]')?.alt;
    return uzakOda(y, no, temizMetin(b).replace(/\s+/g, ' ').slice(0, 120));
  }
  /* window üzerinde: temanın kendi dinleyicisi (document) aynı tıklamada başka sayfaya götürüyor, ondan önce davranılır */
  W.addEventListener('click', (e) => {
    if (!fab.hidden) yerSonra(); if (ic || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; const t = e.target?.closest?.(HEP) || (plusTema() ? e.target?.closest?.(TEMA) : null); if (!t) return; genelKur();
    const bizim = t.matches(HEP), o = t.matches('.ntf-sohbet-link,#siSlideSohbet,.cm-sidebar-trigger-btn') || t.dataset.plusAc === GENEL ? genel : bizim ? undefined : buSayfa(t) ? ODALAR[0] : yaziOdasi(t);
    if (!bizim && (!o || !acilir(o))) return; /* panelde gösterecek bir şey yoksa sitenin kendi düğmesi işini yapar */
    const m = D.getElementById('offNav'); if (m?.checked && !bizim) { m.checked = false; m.dispatchEvent(new Event('change', { bubbles: true })); } /* temanın yan menüsü açık kalmasın */ if (!bizim) W.plusTema?.kapat?.(); /* tema eki yüklüyse arama, yer imleri gibi pencereler de */
    e.preventDefault(); e.stopImmediatePropagation(); ac(o);
  }, true);
  for (const o of ['resize', 'hashchange', 'popstate']) W.addEventListener(o, () => yerSonra()); W.addEventListener('scroll', () => { if (!fab.hidden) yerSonra(); }, { passive: true }); W.addEventListener('load', () => yerSonra(600));
  function hazirla() { /* iki kez çalışır: sayfaya yerleşince ve mesaj yerinin adresi öğrenilince */
    genelKur(); const kY = D.querySelector('[data-plus-yorum]'); if (kY && !kart && acilir(ODALAR[0])) kartKur(kY); if (depo) (W.requestIdleCallback || setTimeout)(sayilar);
    const kutucuk = D.getElementById('forComments');
    if (kutucuk && !alindi && acilir(ODALAR[0])) { /* temanın kendi yorum penceresi yerine bu panel açılır */ alindi = true; const vardi = kutucuk.checked; kutucuk.checked = false; devral(kutucuk); if (vardi && !capa) ac(); }
    fabYok = sustu || !depo?.yazilir || opt.dugme === 'hayir' || (opt.dugme !== 'evet' && !/^\d{1,3}$/.test(opt.dugme || '') && (!!D.getElementById('forComments') || !!D.querySelector(HEP))); /* Plus UI'ın ana sayfasında #Sohbet yalnız dönen şeritte, birkaç saniye görünüyor: orada düğme çıkar */ fab.hidden = fabYok || acik; if (!fab.hidden) { renk(fab); yerBul(); }
    if (alindi) birak1();
    if (capa && !acik && acilir(capa)) {
      const o = capa; capa = null; ac(o); if (!gelen || o !== ODALAR[0]) return; hedef = gelenNo && 'b' + gelenNo; gitHedef();
      const u = new URL(location.href); for (const k of [...u.searchParams.keys()]) if (/^(showComment|sc)$/i.test(k)) u.searchParams.delete(k); u.hash = ''; try { history.replaceState(history.state, '', u.href); } catch { /* adres olduğu gibi kalır */ } /* sayfa yenilenince panel kendiliğinden yeniden açılmasın */
    }
  }
  const birak1 = () => K.removeAttribute('data-plus-bekle'); /* tema, panel gelene kadar kendi eski yorum penceresini bu işaretle gizli tutar */
  function yerles() {
    if (ic) { const y = D.querySelector(opt.yer); if (!y) return console.warn('plus-panel: yer bulunamadı', opt.yer); y.replaceChildren(host); ac(); } else {
      if (!temaEki && !opt.yer && plusTema() && !D.documentElement.hasAttribute('amp')) { temaEki = true; D.head.append(h('link', { rel: 'stylesheet', href: BASE + 'tema-1.css' }), h('script', { src: BASE + 'tema-1.js', async: true })); } /* arama, menü ve kaydırıcılar */
      if (!host.isConnected) D.body.append(host); /* açıkken yeniden eklenirse pencere en üst katmandan düşer */ if (plusTema() && (gelen || /^#(comments?|sohbet|c\d+)$/i.test(location.hash))) capa = /^#sohbet$/i.test(location.hash) ? ODALAR.find((o) => o.id === GENEL) : ODALAR[0];
      hazirla(); depoAl().then(hazirla, () => { /* adres dosyası alınamadı: site olduğu gibi çalışır, panel açılınca yeniden denenir */ }).finally(birak1);
    }
    /* bazı temalar sayfayı bir çerçevede açar (yüzen oynatıcı kapanmasın diye). O sayfanın kendi paneli varsa üsttekinin düğmesi çekilir, yoksa "Gönder"in üstünde kalıyor */
    try { const u = W.parent; if (u !== W && u.plusPanel?.sus && W.innerWidth > u.innerWidth * .9 && W.innerHeight > u.innerHeight * .9) u.plusPanel.sus(); } catch { /* başka sitenin çerçevesi */ }
    renk(fab); let son = 0, sonra = 0; const boyaS = () => { if (!fab.hidden) renk(fab); if (acik) renk(kap); if (kartY) renk(kartY); };
    const boya = () => { const t = performance.now(); if (t - son > 300) { son = t; requestAnimationFrame(boyaS); } clearTimeout(sonra); sonra = setTimeout(boyaS, 450); }; /* ikinci kez: temanın renk geçişi bitince */
    const g = new MutationObserver(boya); for (const el of [K, D.body]) g.observe(el, { attributes: true }); W.matchMedia('(prefers-color-scheme:dark)').addEventListener('change', boya);
  }
  adGoster(); odaYukle(); 
  /* Plus UI temasında sayfanın bitmesi beklenmez: yorum kutusunun yeri indiği an yorum düğmeleri panelindir, yoksa yavaş telefonda eski pencere bir süre görünüyor */
  let basladi = false; const basla = () => { if (!basladi) { basladi = true; clearInterval(erken); yerles(); } }, erkenMi = () => { if (D.body && (D.readyState !== 'loading' || (!ic && D.getElementById('forComments') && cerceve(D)))) basla(); }, erken = setInterval(erkenMi, 120); D.addEventListener('DOMContentLoaded', basla, { once: true }); erkenMi();
  W.plusPanel = Object.freeze({ surum: 1, ac: () => ac(), kapat, kok: root, sus() { sustu = fabYok = fab.hidden = true; } });
})();
