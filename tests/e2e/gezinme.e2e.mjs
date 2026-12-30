/* Tab ve ok tuşlarıyla seçme (docs/panel/gez-1.js), üst çubuktaki arama kutusunun yeri, tanıtım kutusu ve küçük pencerelerin yukarı kaydırınca tam ekran olması.
   Aynı ölçüler iki blogda ve Saved'de de geçerlidir: kutu ekranın ortasında, 44px yüksek, 300–480px geniş, köşe 12px.
   Çalıştırma:  node --test tests/e2e/gezinme.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/gezinme.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone', T = { skip: !pw && 'Playwright yok', timeout: 120000 };
async function ac() {
  const srv = await serve(), browser = await pw.chromium.launch(), ctx = await appContext(browser, { phone });
  await ctx.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort());
  const p = await ctx.newPage(), hata = []; p.on('pageerror', (e) => hata.push(String(e.message)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForSelector('#sldW', { state: 'visible' }); await p.waitForFunction(() => window.plusGez); await p.evaluate(() => document.activeElement?.blur?.());
  return { p, ctx, hata, bitir: async () => { await browser.close(); srv.closeAllConnections?.(); srv.close(); } };
}
/* seçili öğe: ekranda mı, üstü açık mı, çerçevesi var mı */
const kim = (p) => p.evaluate(() => {
  const a = document.activeElement; if (!a || a === document.body) return null; const r = a.getBoundingClientRect(), k = a.closest('article,.svLk'), u = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, innerHeight / 2));
  const cizgi = [a, ...a.querySelectorAll('*'), ...(k ? [k, ...k.querySelectorAll('*')] : [])].some((e) => { const s = getComputedStyle(e); return (s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) > 0 && s.outlineColor !== 'rgba(0, 0, 0, 0)') || (e === a && parseFloat(s.borderTopWidth) > 0 && /rgb\((227|31), /.test(s.borderTopColor)); });
  return { ad: (a.id || a.tagName) + '|' + (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), ust: r.top + scrollY, gorunur: !!u && (a.contains(u) || u.contains(a) || !!k?.contains(u)), cizgi };
});
/* parmakla yukarı kaydırma */
const kaydir = async (p, x, y0, y1) => { const c = await p.context().newCDPSession(p), t = (type, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await t('touchStart', y0); for (let i = 1; i <= 8; i++) { await t('touchMove', y0 + (y1 - y0) * i / 8); await p.waitForTimeout(16); } await t('touchEnd'); await c.detach(); };

test('Tab ilk düğmeyi seçer; oklar yan yana ve alt alta gezer, seçilen her zaman ekranda ve açık renk çerçevelidir', T, async () => {
  const { p, hata, bitir } = await ac(); try {
    assert.equal(await p.locator('#focusDot').count(), 0, 'eski nokta göstergesi yok');
    /* okur Tab'a basmadan ↓ sayfayı kaydırır, bir şey seçmez */
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(350); assert.equal(await kim(p), null, 'Tab’dan önce oklar sayfayı kaydırır');
    await p.evaluate(() => { document.querySelector('#home')?.scrollTo(0, 0); scrollTo(0, 0); });
    await p.keyboard.press('Tab'); const ilk = await kim(p); assert.ok(ilk, 'Tab bir şey seçer'); assert.ok(ilk.gorunur && ilk.cizgi, JSON.stringify(ilk));
    const gorulen = new Set([ilk.ad]); let asagi = 0, onceki = ilk;
    for (let i = 0; i < 9; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(420); const s = await kim(p); assert.ok(s, 'seçim kaybolmaz'); assert.ok(s.gorunur, 'seçilen ekranda: ' + JSON.stringify(s)); assert.ok(s.cizgi, 'çerçeveli: ' + JSON.stringify(s)); if (s.ad !== onceki.ad) asagi++; gorulen.add(s.ad); onceki = s; }
    assert.ok(asagi >= 6, '↓ ilerler: ' + [...gorulen].join(' · '));
    if (phone) { /* çubuk sayfayla yukarı kaymışken Tab çubuktaki düğmeye gelirse çubuk geri iner */ const k = await kim(p); await p.evaluate(() => { document.activeElement.blur(); (document.querySelector('#home').scrollHeight > document.querySelector('#home').clientHeight + 9 ? document.querySelector('#home') : window).scrollBy(0, 500); }); await p.waitForTimeout(400); assert.ok(await p.evaluate(() => document.querySelector('#top').getBoundingClientRect().bottom) <= 1, 'çubuk kaymış'); await p.evaluate(() => document.querySelector('#homeLink').focus({ focusVisible: true })); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => Math.round(document.querySelector('#top').getBoundingClientRect().top)), 0, 'çubuk görünür'); assert.ok(k); for (let i = 0; i < 4; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(420); } }
    /* → aynı satırda kalır, ← geri döner */
    const a = await kim(p); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(420); const b = await kim(p); if (b.ad !== a.ad) { assert.ok(b.x !== a.x || b.y === a.y); assert.ok(Math.abs(b.y - a.y) < 160, '→ aynı satırda: ' + JSON.stringify([a, b])); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(420); assert.equal((await kim(p)).ad, a.ad, '← geri döner'); }
    /* kaydırıcıdan ← soldaki menüye, → yine geldiği yere */ if (!phone) { await p.evaluate(() => { const o = [...document.querySelectorAll('.okL')].find((e) => e.getClientRects().length); o.scrollIntoView({ block: 'center' }); o.focus({ focusVisible: true }); }); await p.waitForTimeout(400); const o = (await kim(p)).ad; await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(420); assert.ok((await kim(p)).x < 80, 'sol menüye geçer: ' + JSON.stringify(await kim(p))); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(420); assert.equal((await kim(p)).ad, o, 'geldiği yere döner'); }
    for (let i = 0; i < 4; i++) { await p.keyboard.press('ArrowUp'); await p.waitForTimeout(420); } const y = await kim(p); assert.ok(y.gorunur && y.cizgi && y.ad !== a.ad, '↑ yukarı çıkar'); assert.deepEqual(hata, []);
  } finally { await bitir(); }
});

test('üst çubuktaki arama kutusu ekranın ortasında, dikdörtgen ve her boyda aynı yerde; dik telefonda yok', T, async () => {
  const { p, hata, bitir } = await ac(); try {
    for (const [w, h, gen] of phone ? [[360, 724, 0], [796, 360, 300]] : [[1366, 768, 437], [1920, 1080, 480], [820, 1180, 300]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300);
      const r = await p.evaluate(() => { const e = document.querySelector('#headSearchPill'); if (!e?.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, k: getComputedStyle(e).borderTopLeftRadius, tas: document.documentElement.scrollWidth - innerWidth, us: [...document.querySelectorAll('header button,header a')].filter((b) => b !== e && !e.contains(b) && !b.contains(e) && b.getClientRects().length).filter((b) => { const q = b.getBoundingClientRect(); return q.width && q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1; }).length }; });
      if (!gen) { assert.equal(r, null, 'dik telefonda alt menüdeki "Ara" yeter'); continue; }
      assert.ok(Math.abs(r.w - gen) <= 1 && Math.round(r.h) === 44, `${w}: ${r.w}×${r.h}`); assert.ok(Math.abs(r.x + r.w / 2 - w / 2) <= (w < 896 ? 40 : 2), `${w}: ortada ${r.x}`); assert.equal(Math.round(r.y), 10); assert.equal(r.k, '12px'); assert.ok(r.tas <= 0); assert.equal(r.us, 0, 'hiçbir düğme kutunun altında kalmaz');
    }
    assert.deepEqual(hata, []);
  } finally { await bitir(); }
});

test('tanıtım kutusu: resim 88px yuvarlak, "Takip et" 48px yüksek ve dolu; hiçbir şey taşmaz', T, async () => {
  const { p, hata, bitir } = await ac(); try {
    const o = await p.evaluate(() => { const k = document.querySelector('#ftr .ftrAbt'); k.scrollIntoView({ block: 'center' }); const r = k.getBoundingClientRect(), a = [...k.querySelectorAll('a')].find((x) => /Takip et/.test(x.textContent)), ar = a.getBoundingClientRect(), im = k.querySelector('.ftrAv').getBoundingClientRect(), ic = [...k.querySelectorAll('*')].filter((e) => e.getClientRects().length && !e.closest('svg')).every((e) => { const q = e.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1; }); return { adres: a.href, yuk: Math.round(ar.height), en: ar.width / r.width, bos: getComputedStyle(a).backgroundColor, resim: [Math.round(im.width), Math.round(im.height)], ic, kose: getComputedStyle(k).borderTopLeftRadius }; });
    assert.match(o.adres, /^https:\/\/www\.blogger\.com\/followers\/follow\/560859626649677709/); assert.equal(o.yuk, 48); assert.notEqual(o.bos, 'rgba(0, 0, 0, 0)'); assert.ok(o.resim[0] === o.resim[1] && o.resim[0] >= 84 && o.resim[0] <= 92, String(o.resim)); assert.ok(o.ic, 'kutudan taşan yok'); assert.equal(o.kose, '12px'); assert.deepEqual(hata, []);
  } finally { await bitir(); }
});

test('küçük pencereler de yukarı kaydırınca tam ekran olur (metin, atıf, künye, kaynakça, kısayollar)', { ...T, skip: T.skip || (!phone && 'yalnız dokunmatik') }, async () => {
  const { p, hata, bitir } = await ac(); try {
    for (const s of ['#textDlg', '#citeDlg', '#srcEditDlg', '#bibDlg', '?']) {
      if (s === '?') await p.keyboard.press('?'); else await p.evaluate((s) => document.querySelector(s).showModal(), s); await p.waitForTimeout(700);
      const olc = () => p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (!d) return null; const r = d.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), innerHeight, d.id]; }), o = await olc(); assert.ok(o, s + ' açıldı');
      if (o[0] > 1) await kaydir(p, 180, Math.min(o[0] + o[1] * 0.6, o[2] - 30), o[0] + 16); await p.waitForTimeout(650); const y = await olc(); assert.ok(y && y[0] <= 1 && y[1] >= y[2] - 2, `${s} tam ekran: ${o} → ${y}`);
      await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].at(-1).close()); await p.waitForTimeout(350);
    }
    assert.deepEqual(hata, []);
  } finally { await bitir(); }
});

test('pencerede oklar: seçilecek başka şey yoksa içindeki yazı kayar; boş kutuda gidecek yer yoksa imleç kutuda kalır', T, async () => {
  const { p, hata, bitir } = await ac(); try {
    await p.evaluate(() => { const d = document.querySelector('#vwDlg'); d.showModal(); const b = d.querySelector('.vwBody'); b.replaceChildren(...Array.from({ length: 80 }, (_, i) => { const e = document.createElement('p'); e.textContent = 'Uzun metin ' + i; return e; })); }); await p.keyboard.press('Tab'); await p.waitForTimeout(200);
    for (let i = 0; i < 8; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(260); } assert.ok(await p.evaluate(() => { const L = [document.querySelector('#vwDlg'), ...document.querySelectorAll('#vwDlg *')]; return Math.max(...L.map((e) => e.scrollTop)); }) > 300, 'uzun yazı okla kayar'); await p.evaluate(() => document.querySelector('#vwDlg').close()); await p.waitForTimeout(300);
    await p.evaluate(() => { const d = document.querySelector('#textDlg'); d.showModal(); d.querySelector('input[type=text],input:not([type])').focus(); }); const once = await p.evaluate(() => document.activeElement.id); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300); assert.ok(await p.evaluate(() => document.activeElement !== document.body && !!document.activeElement.closest('#textDlg')), 'odak kaybolmaz'); await p.evaluate((i) => document.getElementById(i).focus(), once); await p.keyboard.type('Deneme'); assert.equal(await p.inputValue('#' + once), 'Deneme'); assert.deepEqual(hata, []);
  } finally { await bitir(); }
});

test('başlığı formun içinde olan pencereler: tam ekranken bir çekme eski boya döndürür; kaydedilmemiş künye sorulmadan kapanmaz', { ...T, skip: T.skip || (!phone && 'yalnız dokunmatik') }, async () => {
  const { p, hata, bitir } = await ac(); try {
    const olc = (s) => p.evaluate((s) => { const d = document.querySelector(s), r = d.getBoundingClientRect(); return [d.open, d.classList.contains('tam'), Math.round(r.top)]; }, s);
    for (const s of ['#textDlg', '#srcEditDlg', '#bibDlg']) {
      await p.evaluate((s) => document.querySelector(s).showModal(), s); await p.waitForTimeout(600); await p.locator(`${s} > .fsGrip`).click(); await p.waitForTimeout(500); assert.deepEqual((await olc(s)).slice(0, 2), [true, true], s + ' tam ekran');
      const b = await p.locator(`${s} .fsBar`).first().boundingBox(); await kaydir(p, 90, b.y + b.height / 2, b.y + b.height / 2 + 260); await p.waitForTimeout(700); assert.deepEqual((await olc(s)).slice(0, 2), [true, false], s + ' eski boyuna döner, kapanmaz'); await p.evaluate((s) => document.querySelector(s).close(), s); await p.waitForTimeout(300);
    }
    /* Esc'i kendi soran pencere (cancel'ı durduran) aşağı çekince de sorar ve açık kalır */
    await p.evaluate(() => { const d = document.querySelector('#textDlg'); window.__sor = 0; d.addEventListener('cancel', (e) => { window.__sor++; e.preventDefault(); }, { once: true }); d.showModal(); }); await p.waitForTimeout(600); const g = await p.locator('#textDlg > .fsGrip').boundingBox(); await kaydir(p, 180, g.y + 8, g.y + 420); await p.waitForTimeout(800);
    const o = await olc('#textDlg'); assert.deepEqual([o[0], await p.evaluate(() => window.__sor)], [true, 1], 'sorulur, açık kalır'); assert.ok(Math.abs(o[2] - g.y) <= 2, 'yerine döner: ' + o[2]); const g2 = await p.locator('#textDlg > .fsGrip').boundingBox(); await kaydir(p, 180, g2.y + 8, g2.y + 420); await p.waitForTimeout(800); assert.equal((await olc('#textDlg'))[0], false, 'engel yoksa kapanır'); assert.deepEqual(hata, []);
  } finally { await bitir(); }
});
