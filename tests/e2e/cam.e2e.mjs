/* Buzlu cam (pano.css + cam.js): sayfa ve mesajlar üst çubuğun, yazı kutusunun ve alt menünün arkasından gerçekten kayar; en alttaki satır hiçbirinin altında kalmaz,
   aynı anda en çok üç cam yüzey vardır, saydamlığı azalt açıkken hepsi düz dolguya döner. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw } from './helpers.mjs';
import { open, phone, reply } from './appcmd-lib.mjs';

const UZUN = Array.from({ length: 30 }, (_, i) => `Parça ${i + 1}: fotosentezin bir bölümü anlatılıyor.`).join('\n\n');

test('Cam: çubukların arkasından sayfa geçer, sonuncu satır görünür', { skip: !pw && 'playwright yok', timeout: 120000 }, async (t) => {
  const A = await open(t, { model: () => reply(UZUN) }), { page } = A; await A.mk('Biyoloji'); await page.evaluate(() => window.defterApp.goHome()); await page.waitForTimeout(500);
  const cam = () => page.evaluate(() => { let n = 0; for (const e of document.querySelectorAll('body *')) { if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; const r = e.getBoundingClientRect(); if (!r.width || r.bottom <= 0 || r.top >= innerHeight) continue; for (const p of [null, '::before', ...(e.matches('dialog[open]') ? ['::backdrop'] : [])]) { const c = getComputedStyle(e, p); if (c.backdropFilter !== 'none' && (p !== '::before' || c.content !== 'none')) n++; } } return n; });

  await t.test('ana sayfa: kaydırılan bölüm çubukların altına uzanır, dipteki son kutu menünün üstünde durur', async () => {
    const r = await page.evaluate(async () => { const h = document.querySelector('#home'), k = (s) => document.querySelector(s).getBoundingClientRect(), H = h.getBoundingClientRect(); h.scrollTop = h.scrollHeight; await new Promise((x) => setTimeout(x, 200)); const son = Math.max(...[...document.querySelectorAll('#ftr .ftrAlt>*')].map((e) => e.getBoundingClientRect().bottom)); return { ust: H.top, alt: H.bottom, vh: innerHeight, cubuk: k('.top').bottom, menu: document.querySelector('.mobM').offsetHeight ? k('.mobM').top : innerHeight, son }; });
    assert.equal(r.ust, 0); assert.ok(phone ? r.cubuk <= 0 : r.cubuk >= 56, 'telefonda ad çubuğu sayfayla yukarı kayar: ' + r.cubuk); assert.ok(r.alt >= r.vh - 1, `sayfa ekranın dibine kadar: ${r.alt}/${r.vh}`); assert.ok(r.son <= r.menu + 1, `son kutu menünün altında kalmaz: ${r.son}/${r.menu}`);
    const n = await cam(); assert.ok(n >= 1 && n <= 3, 'cam yüzey ' + n);
  });

  await t.test('sohbet: mesajlar kutunun arkasına uzanır, son mesaj kutunun üstünde biter; kutu büyüyünce de', async () => {
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((n) => n.title === 'Biyoloji').id)); await page.waitForTimeout(400); await A.say('Fotosentez nedir?', { wait: 'msg' });
    await page.waitForFunction(() => /Parça 30/.test(document.querySelector('#msgs').innerText)); await page.waitForTimeout(500);
    const bak = () => page.evaluate(() => { const m = document.querySelector('#msgs'), M = m.getBoundingClientRect(), k = document.querySelector('#composer').getBoundingClientRect(), s = [...m.querySelectorAll('.msg')].at(-1).getBoundingClientRect(), t = document.querySelector('.top').getBoundingClientRect(); return { ust: M.top - t.top, alt: M.bottom, kutu: k.top, kutuAlt: k.bottom, son: s.bottom }; });
    await page.evaluate(() => { const m = document.querySelector('#msgs'); m.scrollTop = m.scrollHeight; }); await page.waitForTimeout(150); const a = await bak();
    assert.ok(Math.abs(a.ust) <= 1, 'mesajlar üst çubuğun arkasından başlar'); assert.ok(a.alt >= a.kutuAlt - 1, `mesajlar kutunun arkasına uzanır: ${a.alt}/${a.kutuAlt}`); assert.ok(a.son <= a.kutu + 1, `son mesaj görünür: ${a.son}/${a.kutu}`);
    await page.fill('#q', 'bir\niki\nüç\ndört\nbeş'); await page.waitForTimeout(300); const b = await bak(); assert.ok(b.kutu < a.kutu - 20, 'kutu büyüdü'); assert.ok(b.son <= b.kutu + 1, `kutu büyüyünce son mesaj yine görünür: ${b.son}/${b.kutu}`); await page.fill('#q', '');
  });

  await t.test('pencere açıkken en çok üç cam; saydamlığı azaltta hiç yok', async () => {
    await page.evaluate(() => window.defterSearch.open()); await page.waitForTimeout(400); const n = await cam(); assert.ok(n >= 2 && n <= 3, 'cam yüzey ' + n);
    const c = await page.context().newCDPSession(page); await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }); await page.waitForTimeout(200); assert.equal(await cam(), 0);
    const zemin = await page.evaluate(() => getComputedStyle(document.querySelector('.top'), '::before').backgroundColor); assert.match(zemin, /^rgb\(/, 'düz dolgu: ' + zemin); await c.send('Emulation.setEmulatedMedia', { features: [] });
  });
  await t.test('pencere üstüne pencere: alttakinin camı kapanır, yine en çok üç cam', async () => {
    await page.evaluate(() => { document.querySelector('#srchDlg')?.close(); window.defterApp.openNb(window.defterApp.notebooks().find((n) => n.title === 'Biyoloji').id); }); await page.waitForTimeout(400);
    await page.evaluate(() => window.defterSlide.openHub('sources', true)); await page.waitForSelector('#hubSheet.on'); await page.waitForTimeout(400);
    for (const [ad, ac] of [['Kaynak ekle', () => document.querySelector('#srcDlg').showModal()], ['Görünüm', () => window.defterTheme.appearance()], ['Çeviri', () => window.defterTranslate.open()], ['Model', () => window.defterApp.openModel()]]) {
      await page.evaluate(ac); await page.waitForTimeout(450); const n = await cam(); assert.ok(n >= 1 && n <= 3, `Kaynaklar üstünde ${ad}: cam yüzey ${n}`);
      await page.evaluate(() => window.defterNav.closeLayer()); await page.waitForTimeout(350);
    }
    await page.evaluate(() => { for (let i = 0; i < 4 && window.defterNav.closeLayer(); i++); }); await page.waitForTimeout(300);
  });
  await t.test('kısa ekranda (klavye açık, küçük telefon) defterin çubukları yerinde: beş düğme basılır, ad mesajların üstüne binmez', { skip: !phone && 'yalnız telefon' }, async () => {
    const eski = page.viewportSize(); await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks().find((n) => n.title === 'Biyoloji').id));
    for (const [width, height] of [[360, 560], [412, 480], [320, 568], [360, 599], [360, 601]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(350);
      const r = await page.evaluate(() => { const k = (s) => document.querySelector(s).getBoundingClientRect(), m = [...document.querySelectorAll('.mobM .mobB')]; return { bas: m.filter((e) => { const q = e.getBoundingClientRect(); return q.bottom <= innerHeight && q.height >= 44 && e.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); }).length, ust: k('#top').height, ad: k('#nbTitle').bottom <= k('#top').bottom, kutu: k('#composer').bottom <= k('.mobM').top, tasma: document.documentElement.scrollWidth - innerWidth }; });
      assert.deepEqual(r, { bas: 5, ust: 100, ad: true, kutu: true, tasma: 0 }, width + 'x' + height); }
    await page.setViewportSize(eski); await page.waitForTimeout(350);
  });
  await t.test('yan çevrilince soldaki şeritte "Yukarı" çalışır', { skip: !phone && 'yalnız telefon' }, async () => {
    const eski = page.viewportSize(); await page.evaluate(() => window.defterApp.goHome()); await page.setViewportSize({ width: 796, height: 360 }); await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector('#home').scrollTo({ top: 1500, behavior: 'instant' })); await page.waitForTimeout(400); assert.ok(await page.evaluate(() => document.querySelector('#home').scrollTop) > 600, 'sayfa kaydı');
    const y = await page.evaluate(() => { const e = document.querySelector('.tTb'), r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { x, y, ust: e.contains(document.elementFromPoint(x, y)), sol: r.right <= 78 }; }); assert.deepEqual([y.ust, y.sol], [true, true], 'şeridin üstünde durur');
    await page.touchscreen.tap(y.x, y.y); await page.waitForFunction(() => document.querySelector('#home').scrollTop < 5, null, { timeout: 4000 }); await page.setViewportSize(eski); await page.waitForTimeout(350);
  });
  if (phone) await t.test('alt menü camdır: arkasında kaydırılan sayfa vardır', async () => { const r = await page.evaluate(() => { document.querySelector('#srchDlg')?.close(); window.defterApp.goHome(); const m = document.querySelector('.mobM').getBoundingClientRect(); return { h: document.querySelector('#home').getBoundingClientRect().bottom, m: m.top, z: getComputedStyle(document.querySelector('.mobM')).backgroundColor }; }); assert.ok(r.h > r.m + 60); assert.equal(r.z, 'rgba(0, 0, 0, 0)'); });
});
