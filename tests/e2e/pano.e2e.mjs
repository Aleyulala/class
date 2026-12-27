/* Pano görünümü (pano.css): bloglarla aynı stil. Ana sayfa irili ufaklı karelerden oluşan tek ızgara, her şey tema renginin tonunda, kaydırıcı parmağı izler ve çizgi/nokta dizisi yoktur,
   pencerelerin başlığı üstte, menünün bölümleri hep açık; hiçbir şey yana taşmaz ve düğmeler parmakla basılacak boydadır. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw } from './helpers.mjs';
import { open, phone, reply } from './appcmd-lib.mjs';

const opt = { skip: !pw && 'playwright yok', timeout: 120000 };
const tasma = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('Pano: ana sayfa, kaydırıcı, menü ve pencereler', opt, async (t) => {
  const A = await open(t, { model: () => reply('Kısa cevap.') }), { page } = A;
  for (const ad of ['Biyoloji', 'Osmanlı Tarihi', 'Fizik: Dalgalar ve Ses', 'İngilizce kelimeler', 'Matematik — Türev', 'Linux notlarım', 'Yemek tarifleri']) await A.mk(ad);
  await page.evaluate(() => window.defterApp.goHome()); await page.waitForFunction(() => !window.defterApp.current() && document.querySelectorAll('#nbGrid > .pxCard').length >= 6); await page.waitForTimeout(500);

  await t.test('ana sayfa: sayılar doğru, her defterin çizimi ayrı, tek renk (tema rengi değişince hepsi değişir), yana taşma yok, köşeler 12px', async () => {
    const r = await page.evaluate(() => {
      const k = [...document.querySelectorAll('#nbGrid>.pxCard')], ko = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => getComputedStyle(e).borderRadius);
      return { say: document.querySelector('#evSay').innerText.replace(/\s+/g, ' ').trim(), defter: window.defterApp.notebooks().length, kart: k.length, ko: [...new Set(ko('.vt-dk,.vt-q,.vt-kn button,#evSay,.okS,#ftr .ftrAlt>*'))], oran: k.every((e) => { const c = e.querySelector('.vt-dk').getBoundingClientRect(); return Math.abs(c.width / c.height - 16 / 9) < .02; }), cizim: new Set(k.map((e) => getComputedStyle(e.querySelector('.vt-dk'), '::after').maskImage)).size, kucuk: document.querySelectorAll('#homeTags .lbPill').length };
    });
    assert.ok(r.say.includes(String(r.defter)), `${r.say} içinde ${r.defter}`); assert.ok(r.kart >= 7, 'kart sayısı ' + r.kart); assert.deepEqual(r.ko, ['12px']); assert.ok(r.oran, 'kapak kutusu 16:9'); assert.ok(r.cizim >= 7, 'ayrı çizim ' + r.cizim); assert.equal(r.kucuk, 4); assert.equal(await tasma(page), 0);
    /* tek renk: yüzeyler nötrdür, seçili kanal ve "Yeni not defteri" tema renginin sakin tonundadır; vurgu renginde dolu kare yoktur */
    const ton = (hex) => page.evaluate((hex) => {
      localStorage.setItem('class-theme-color', JSON.stringify(hex)); window.defterTheme.apply();
      const o = document.createElement('i'); document.body.append(o); const oku = (v) => { o.style.setProperty('background', v, 'important'); return getComputedStyle(o).backgroundColor; };
      const dolu = oku('var(--ac)'), tonal = oku('var(--gx-tk)'), notr = ['var(--gx-yk)', 'var(--pn-1)', 'var(--pn-2)', 'var(--tv-ko)'].map(oku); o.remove();
      const E = [...document.querySelectorAll('#home .vt-dk,#home .vt-q,.vt-kn button,#evSay,#ftr .ftrAlt>*')].filter((e) => e.getClientRects().length), B = E.map((e) => getComputedStyle(e).backgroundColor);
      return { dolu, tonal, disari: E.filter((e, i) => ![tonal, ...notr].includes(B[i])).map((e) => e.className + ' ' + e.textContent.slice(0, 20)), doluSay: B.filter((b) => b === dolu).length, tonSay: B.filter((b) => b === tonal).length };
    }, hex);
    await page.evaluate(() => document.documentElement.classList.add('noMotion')); const renk = new Set(), tonlar = new Set(); let sonuc = [];
    for (const hex of ['#ea4335', '#1e8e3e', '']) { const x = await ton(hex); sonuc.push([hex, x.disari, x.doluSay, x.tonSay >= 2]); renk.add(x.dolu); tonlar.add(x.tonal); }
    await page.evaluate(() => document.documentElement.classList.remove('noMotion')); assert.deepEqual(sonuc, ['#ea4335', '#1e8e3e', ''].map((h) => [h, [], 0, true])); assert.equal(renk.size, 3); assert.equal(tonlar.size, 3, 'sakin ton tema rengiyle değişir');
  });

  await t.test('kaydırıcı parmağı izler; blogdaki gibi geniş şerit; yalnız "1 / 10" yazar', async () => {
    await page.locator('#sldW').scrollIntoViewIfNeeded(); await page.mouse.move(1, 1); await page.waitForTimeout(300);
    const oku = () => page.evaluate(() => { const o = document.querySelector('.okO'), s = [...o.children]; return { say: document.querySelector('.okN').textContent.trim(), kay: Math.round(o.scrollLeft), en: Math.round(s[1].getBoundingClientRect().left - s[0].getBoundingClientRect().left), cizgi: document.querySelectorAll('#sldW .car-dots, #sldW [class*="dot"], .ntfDots, #homeTags .car-nav').length }; });
    await page.focus('#sldW .sldZoom'); const a = await oku(); assert.match(a.say, /^\d+ \/ 10$/); assert.equal(a.cizgi, 0);
    /* yarım kaydırma: içerik parmakla birlikte, birebir gelir */
    await page.evaluate(() => { const o = document.querySelector('.okO'); o.style.setProperty('scroll-snap-type', 'none', 'important'); o.scrollTo({ left: 60, behavior: 'instant' }); }); const b = await oku(); assert.equal(b.kay, 60);
    await page.evaluate((en) => { const o = document.querySelector('.okO'); o.style.removeProperty('scroll-snap-type'); o.scrollTo({ left: en * 3, behavior: 'instant' }); }, a.en); await page.waitForTimeout(400); const c = await oku(); assert.equal(c.say, '4 / 10');
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(700); assert.equal((await oku()).say, '5 / 10');
    /* eski Plus UI slaydı: eni boyunun 2,5 katı şerit, resim kutuyu doldurur; adı altta üstünde beyaz yazılır, her yeri bağlantıdır; sayaç ve düğmeler resmin altındadır */
    const ust = await page.evaluate(() => { const r = (e) => e.getBoundingClientRect(), S = [...document.querySelectorAll('.okS')].find((s) => r(s).left >= 0 && r(s).right <= innerWidth), s = r(S), i = r(S.querySelector('.okI')), b = r(S.querySelector('.okL b')), at = (x, y) => document.elementFromPoint(s.left + x, s.top + y)?.closest('.okL') === S.querySelector('.okL');
      return { dolu: Math.abs(i.width - s.width) < 3 && Math.abs(i.height - s.height) < 3, oran: Math.abs(s.width / s.height - 2.5) < .02, sig: getComputedStyle(S.querySelector('.okI')).objectFit, ad: b.top > s.top + s.height * .55 && b.bottom < s.bottom && getComputedStyle(S.querySelector('.okL b')).color === 'rgb(255, 255, 255)', tik: [[s.width / 2, s.height / 2], [24, 24], [34, s.height - 34], [120, s.height - 30]].every(([x, y]) => at(x, y)), alt: [...document.querySelectorAll('#sldW .car-nav > *')].filter((e) => e.offsetWidth).every((e) => r(e).top >= s.bottom - 1 && r(e).height >= 44), dis: [...document.querySelectorAll('.okL')].every((a) => a.target === '_blank' && /noopener/.test(a.rel) && a.href.startsWith('https://negronshow.blogspot.com/search/label/')) }; });
    assert.deepEqual(ust, { dolu: true, oran: true, sig: 'cover', ad: true, tik: true, alt: true, dis: true });
    /* Ayna (sağdan sola): ad ve alt yazı sağ kenardan başlar, dışarı taşmaz */
    const ayna = await page.evaluate(() => { document.documentElement.dir = 'rtl'; const L = [...document.querySelectorAll('.okL')].map((a) => { const r = a.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(a.querySelector('b')); return Math.round(r.right - g.getBoundingClientRect().right); }); document.documentElement.dir = 'ltr'; return [Math.min(...L), Math.max(...L)]; }); assert.ok(ayna[0] >= 10 && ayna[1] <= 40, 'ayna ' + ayna);
    /* dar pencerede, küçük ve yan çevrilmiş telefonda da hiçbir ad kesilmez, hiçbir düğme yazıya binmez */
    const eski = page.viewportSize(); for (const [width, height] of phone ? [[320, 640], [568, 320], [640, 360], [601, 900]] : [[905, 700], [1024, 768], [1200, 800]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(350);
      const k = await page.evaluate(() => { const N = [...document.querySelectorAll('#sldW .car-nav > *')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect()), o = []; for (const e of document.querySelectorAll('.okL b,.okL span')) { const q = e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 1) o.push('kesik ' + e.textContent); if (N.some((n) => q.left < n.right && q.right > n.left && q.top < n.bottom && q.bottom > n.top)) o.push('altta ' + e.textContent); } return o; });
      assert.deepEqual(k, [], width + 'x' + height); } await page.setViewportSize(eski); await page.waitForTimeout(350);
  });

  await t.test('bilgisayar: sona gelince "10 / 10", ileri gidince başa döner; büyütme düğmesi görünen resmi açar; açık yan menünün üstünde düğme durmaz', { skip: phone && 'yalnız bilgisayar' }, async () => {
    const say = () => page.evaluate(() => document.querySelector('.okN').textContent.trim()), ileri = page.locator('#sldW .car-btn').nth(1);
    await page.evaluate(() => document.querySelector('.okO').scrollTo({ left: 99999, behavior: 'instant' })); await page.waitForTimeout(400); assert.equal(await say(), '10 / 10');
    await ileri.click(); await page.waitForTimeout(400); assert.equal(await say(), '1 / 10');
    await page.evaluate(() => { const o = document.querySelector('.okO'); o.scrollTo({ left: 2 * (o.children[1].offsetLeft - o.children[0].offsetLeft), behavior: 'instant' }); }); await page.waitForTimeout(400); await page.click('#sldW .sldZoom'); await page.waitForTimeout(500); assert.deepEqual(await page.evaluate(() => [document.querySelector('.iz-sy').textContent, document.querySelector('.iz-ad').textContent]), ['3 / 10', 'Oyun']); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    await page.click('.rlTog'); await page.waitForTimeout(400);
    const ort = await page.evaluate(() => { const o = []; for (const l of document.querySelectorAll('.rail a,.rail button')) { const r = l.getBoundingClientRect(); if (r.width < 4 || getComputedStyle(l).visibility === 'hidden') continue; for (const k of [.2, .5, .8]) if (document.elementFromPoint(r.left + r.width * k, r.top + r.height / 2)?.closest('.qeF,.tTb')) o.push(l.textContent.trim() || l.title); } return { acik: document.querySelector('.rail').classList.contains('open'), o }; });
    assert.equal(ort.acik, true); assert.deepEqual(ort.o, []); await page.click('.rlKis'); await page.waitForTimeout(300);
  });

  await t.test('dört haneli sayılar kutusuna sığar; "Animasyonlar: Kapalı" bütün geçişleri durdurur; bildirim şeridi kapanınca gider', async () => {
    const r = await page.evaluate(() => {
      const e = document.querySelector('#evSay'), B = [...e.querySelectorAll('b')], uz = e.dataset.uz, es = B.map((b) => b.textContent); e.dataset.uz = 4; B[0].textContent = '1024'; B[1].textContent = '1250';
      const sig = B.map((b) => { const g = document.createRange(); g.selectNodeContents(b); return g.getBoundingClientRect().width <= b.parentElement.clientWidth + .5; }); e.dataset.uz = uz; B.forEach((b, i) => { b.textContent = es[i]; });
      const k = document.documentElement.classList; k.add('noMotion'); const dur = ['.pxCard', '#newPill', '.vt-kn button', '.qeL'].map((s) => { const c = getComputedStyle(document.querySelector(s)); return c.animationName + c.transitionDuration; }); k.remove('noMotion');
      document.querySelector('.ntfX')?.click(); return { sig, dur, ntf: Boolean(document.querySelector('#ntf')), bekle: document.querySelector('.homeShell').classList.contains('bekle') };
    });
    assert.deepEqual(r.sig, [true, true]); assert.deepEqual(r.dur, ['none0s', 'none0s', 'none0s', 'none0s']); assert.equal(r.ntf, false); assert.equal(r.bekle, false);
  });

  await t.test('menü: bölümler açık, bütün bağlantılar tek dokunuşta; altta sayfalar ve hesaplar', { skip: !phone && 'bilgisayarda kenar şeridi var' }, async () => {
    await page.evaluate(() => window.defterShell.menu()); await page.waitForTimeout(450);
    const r = await page.evaluate(() => { const g = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((x) => x.width >= 40 && x.height >= 44).length; return { bag: g('.drawer .dwSub .dwItem'), alt: g('.drawer .drLk'), ad: document.querySelector('.drHead b').textContent }; });
    assert.equal(r.bag, 11); assert.equal(r.alt, 9); assert.equal(await page.locator('.drawer .dwItem', { hasText: 'Görevler' }).count(), 0, 'Görevler menüde yok, sohbetten açılır'); assert.equal(r.ad, 'Menü');
    /* altta kendi kendine dönen iki satır: birer öge görünür ve odak alır; düğmeyle, yana çekerek ve kendiliğinden döner */
    const gor = () => page.evaluate(() => [...document.querySelectorAll('.drawer .drDn')].map((d) => [...d.querySelectorAll('.drLk')].filter((e) => getComputedStyle(e).visibility === 'visible' && e.tabIndex === 0).map((e) => e.textContent).join('+')).join('|'));
    assert.equal(await gor(), 'E-posta|Instagram'); await page.locator('.drawer .drSn').nth(1).click(); await page.waitForTimeout(400); assert.match(await gor(), /\|Telegram$/);
    const cek = (n, d) => page.evaluate(([n, d]) => { const e = document.querySelectorAll('.drawer .drDn')[n], a = e.querySelector('.on'), o = (t, x) => a.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 3, clientX: x, clientY: 5 })); o('pointerdown', 150); o('pointerup', 150 + d); return a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }, [n, d]);
    const ilk = (await gor()).split('|')[0]; assert.equal(await cek(0, 90), false, 'çekince bağlantı açılmaz'); await page.waitForTimeout(400); const geri = (await gor()).split('|')[0]; assert.notEqual(geri, ilk); await cek(0, -90); await page.waitForTimeout(400); assert.equal((await gor()).split('|')[0], ilk);
    await page.evaluate(() => document.activeElement?.blur()); await page.mouse.move(350, 5); await page.waitForFunction((x) => document.querySelector('.drawer .drDn .on').textContent !== x, ilk, { timeout: 12000 });
    /* parmak basılıyken dönmez: dokunulan hesap açılır, araya giren değil */
    const kim = () => page.evaluate(() => document.querySelectorAll('.drawer .drDn')[1].querySelector('.on').textContent), bas = (t) => page.evaluate((t) => document.querySelectorAll('.drawer .drDn')[1].querySelector('.on').dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 4, clientX: 120, clientY: 5 })), t);
    await bas('pointerdown'); const tut = await kim(); await page.waitForTimeout(5200); assert.equal(await kim(), tut); await bas('pointercancel');
    await page.click('.drX'); await page.waitForTimeout(350); assert.equal(await page.locator('.drawer').count(), 0);
  });

  await t.test('pencereler: başlık üstte ve bir kez, kapatma karesi sağda; menü açılır, taşma yok', async () => {
    for (const [ac, sec, ad] of [[() => window.defterSearch.open(), '#srchDlg', 'Ara'], [() => window.defterApp.openModel(), '#modelDlg', 'Model seç'], [() => window.defterModels.open(), '#modelsDlg', 'Model seçimi'], [() => window.defterContact.open(), '#contactDlg', 'İletişim'], [() => document.querySelector('#cookieDlg').showModal(), '#cookieDlg', 'Çerez Politikası']]) {
      await page.evaluate(ac); await page.waitForTimeout(450);
      const r = await page.evaluate((s) => { const d = document.querySelector(s), D = d.getBoundingClientRect(), b = d.querySelector('.fsBar b'), B = b.getBoundingClientRect(), x = d.querySelector('.fsBar>button:last-child').getBoundingClientRect(); return { ad: b.textContent, ust: B.top - D.top, boy: parseFloat(getComputedStyle(b).fontSize), x: [x.width, x.height], sag: D.right - x.right, ayni: [...d.querySelectorAll('h2,h3')].filter((e) => e.textContent.trim() === b.textContent && e.getBoundingClientRect().height).length }; }, sec);
      assert.equal(r.ad, ad); assert.ok(r.ust < 60, `${ad}: başlık üstte (${r.ust})`); assert.ok(r.boy >= 22, ad + ' iri'); assert.deepEqual(r.x, [44, 44]); assert.ok(r.sag < 24); assert.equal(r.ayni, 0, ad + ' bir kez yazar'); assert.equal(await tasma(page), 0);
      await page.click(sec + ' .fsBar>button:last-child'); await page.waitForTimeout(200); assert.equal(await page.locator(sec + '[open]').count(), 0);
    }
  });

  await t.test('"Hızlı işler" Enter ile de açılır; en altta Feed ve "Görünümü düzenle" var; İletişim’de arama kutusu yok', async () => {
    const h = page.locator('.pnHiz'); await h.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(350); const kac = await page.evaluate(() => [...document.querySelectorAll('.qeL > button')].filter((b) => b.getBoundingClientRect().height >= 44 && getComputedStyle(b).visibility === 'visible').length); assert.ok(kac >= 8, 'iş sayısı ' + kac); assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest('.qeL'))), true, 'odak listeye geçer');
    await page.keyboard.press('Escape'); await page.waitForTimeout(250); assert.equal(await page.evaluate(() => document.querySelector('#offQEdit').checked), false); assert.equal(await page.evaluate(() => document.activeElement.classList.contains('pnHiz')), true, 'odak geri döner');
    assert.equal(await page.locator('#ftr a[href*="feeds/posts"]').count(), 0); const F = page.locator('#ftr .ftrAlt a'); assert.equal((await F.textContent()).trim(), 'Feed'); assert.match(await F.getAttribute('href'), /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\?source=ali$/);
    await page.click('#ftr .ftrGr'); await page.waitForTimeout(350); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.aprPop .aprO span')].map((e) => e.textContent)), ['Aydınlık', 'Karanlık', 'Sistem', 'Tema']); await page.keyboard.press('Escape'); await page.waitForTimeout(250); assert.equal(await page.locator('.aprPop').count(), 0);
    assert.equal(await page.locator('#contactDlg input[type=search]').count(), 0);
  });
  await t.test('+ menüsü ve ⋮: dışarı dokununca yalnız menü kapanır, alttaki defter açılmaz', { skip: !phone && 'karartma yalnız telefonda' }, async () => {
    await page.evaluate(() => window.defterApp.goHome()); await page.waitForTimeout(400);
    for (const ac of [() => document.querySelector('.pxCard .pxMore').click(), () => { window.defterKanal.sec('defter'); document.querySelector('#sortBtn').click(); }, () => window.defterTheme.appearance()]) {
      await page.evaluate(() => { const h = document.querySelector('#home'); h.scrollTo({ top: h.scrollTop + document.querySelector('#nbGrid').getBoundingClientRect().top - 90, behavior: 'instant' }); }); await page.evaluate(ac); await page.waitForTimeout(400);
      const xy = await page.evaluate(() => { const m = document.querySelector('.menu,.aprPop').getBoundingClientRect(); for (const c of document.querySelectorAll('#nbGrid>.pxCard')) { const r = c.getBoundingClientRect(); if (r.top >= 0 && r.left >= 0 && r.top + 30 < m.top - 10) return [r.left + 40, r.top + 30]; } return null; });
      assert.ok(xy, 'karartmanın altında bir kart var'); await page.touchscreen.tap(xy[0], xy[1]); await page.waitForTimeout(400);
      assert.equal(await page.locator('.menu,.aprPop').count(), 0, 'menü kapandı'); assert.equal(await page.evaluate(() => Boolean(window.defterApp.current())), false, 'defter açılmadı');
    }
  });

  await t.test('klavye açıkken + ve Gönder ilk dokunuşta çalışır', { skip: !phone && 'yalnız telefon' }, async () => {
    const klavye = (h) => page.evaluate((h) => { const v = window.visualViewport; Object.defineProperty(v, 'height', { get: () => h, configurable: true }); v.dispatchEvent(new Event('resize')); }, h), boy = await page.evaluate(() => innerHeight);
    const dokun = async (s) => { const r = await page.locator(s).boundingBox(); await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); };
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((n) => n.title === 'Biyoloji').id)); await page.waitForSelector('#q', { state: 'visible' }); await page.waitForTimeout(400);
    await page.evaluate(() => { window.__basilan = []; document.addEventListener('click', (e) => window.__basilan.push(e.target.closest('button')?.id), true); });
    for (const s of ['#plusBtn', '#send']) {
      await dokun('#q'); if (s === '#send') await page.fill('#q', 'merhaba'); await klavye(Math.round(boy * .55)); await page.waitForTimeout(450);
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('kbOpen')), true, 'klavye açık sayılır'); await page.evaluate(() => { window.__basilan.length = 0; }); await dokun(s); await page.waitForTimeout(250);
      assert.ok((await page.evaluate(() => window.__basilan)).includes(s.slice(1)), s + ' ilk dokunuşta basıldı'); await klavye(boy); await page.keyboard.press('Escape'); await page.evaluate(() => document.activeElement?.blur?.()); await page.waitForTimeout(300);
    }
  });

  await t.test('küçük pencerelerin de başlığı iri, kapatma karesi sağda; × yazılanı silmez', async () => {
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((n) => n.title === 'Biyoloji').id)); await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('#addText').click()); await page.waitForSelector('#textDlg[open]'); await page.fill('#textBody', 'yarım kalan yazı');
    const r = await page.evaluate(() => { const d = document.querySelector('#textDlg'), h = d.querySelector('h3'), x = d.querySelector('.fsBar button').getBoundingClientRect(); return { boy: parseFloat(getComputedStyle(h).fontSize), x: [x.width, x.height], sag: d.getBoundingClientRect().right - x.right }; });
    assert.ok(r.boy >= 22); assert.deepEqual(r.x, [44, 44]); assert.ok(r.sag < 30); await page.click('#textDlg .fsBar button'); assert.equal(await page.locator('#textDlg[open]').count(), 0);
    await page.evaluate(() => document.querySelector('#addText').click()); await page.waitForSelector('#textDlg[open]'); assert.equal(await page.inputValue('#textBody'), 'yarım kalan yazı'); await page.click('#textDlg button[value="cancel"]');
  });
  assert.deepEqual(A.errs, []);
});

/* Son satırda tek kalan defter satırı kaplar ama boyu öteki kareler kadar kalır (eskiden kare biçimini koruyup ekrandan büyük oluyordu) */
test('Defter kareleri: 1–6 defterde, her ekran boyunda hiçbir kare ekrandan uzun değil ve taşmaz', { skip: !pw && 'playwright yok', timeout: 90000 }, async (t) => {
  const A = await open(t), { page } = A, eski = page.viewportSize();
  for (let n = 1; n <= 6; n++) { await A.mk('Defter ' + n); await page.evaluate(() => window.defterApp.goHome());
    for (const [width, height] of phone ? [[360, 780], [320, 568], [568, 320], [796, 360], [915, 412], [768, 1024]] : [[1024, 768], [1366, 768], [1920, 1080]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(120);
      const r = await page.evaluate(() => { const K = [...document.querySelectorAll('#nbGrid>.pxCard')].map((e) => e.getBoundingClientRect()); return { say: K.length, boy: Math.round(Math.max(0, ...K.map((k) => k.height))), tasma: document.documentElement.scrollWidth - innerWidth }; });
      assert.ok(r.say >= n - 1 && r.boy <= Math.max(220, Math.min(340, height * .75)) && r.tasma <= 0, `${n} defter ${width}x${height}: ${JSON.stringify(r)}`); } }
  await page.setViewportSize(eski);
});
