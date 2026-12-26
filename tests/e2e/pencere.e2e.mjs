/* Alttan açılan pencereler (sheet.js): yukarı çekince tam ekran olur, aşağı çekince önce eski boyuna döner, bir daha çekince kapanır.
   Menü, Görünüm, Kaynaklar sayfası, Model, Ara, Çeviri ve Kaynak ekle aynı davranır; tutamaç dokunuşla / Enter'la da büyütür;
   Esc ve Geri doğrudan kapatır; içerik kendi içinde kayar; dik, yatay ve küçük yatay telefonda taşma olmaz.
   Çalıştırma:  node --test tests/e2e/pencere.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/pencere.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw } from './helpers.mjs';
import { open, phone } from './appcmd-lib.mjs';

const opt = { skip: !pw && 'playwright yok', timeout: 240000 };
const P = { /* ad: [açan iş, seçici] */
  'mesaj menüsü': [() => document.querySelector('#msgs .msg:last-of-type .mMore').click(), '.menu.cSheet'],
  'Görünüm': [() => window.defterTheme.appearance(), '.aprPop'],
  'Tema rengi': [() => window.defterTheme.open(), '.tcPop'],
  'Çeviri': [() => window.defterTranslate.open(), '.popTrans'],
  'Kaynaklar': [() => window.defterSlide.openHub('sources', true), '#hubSheet.on'],
  'Uygulama kur': [() => window.defterShell.install(), '.sheetWrap .sheet'],
  'Model': [() => window.defterApp.openModel(), '#modelDlg[open]'],
  'Ara': [() => window.defterSearch.open(), 'dialog.spot[open]'],
  ...(phone ? { 'Kaynak ekle': [() => document.querySelector('#srcDlg').showModal(), '#srcDlg[open]'] } : {}),
};
async function kur(t) {
  const A = await open(t), { page } = A; await A.mk('Biyoloji'); await page.waitForTimeout(300); await A.say('Fotosentez nedir?', { wait: 'msg' }); await page.waitForTimeout(500);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.activeElement?.blur(); });
  const c = await page.context().newCDPSession(page), W = (ms = 330) => page.waitForTimeout(ms);
  const dokun = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] });
  const cek = async (x, y, dy, { dx = 0, n = 8, ms = 18, son = 'touchEnd' } = {}) => { await dokun('touchStart', x, y); for (let i = 1; i <= n; i++) { await dokun('touchMove', x + dx * i / n, y + dy * i / n); await page.waitForTimeout(ms); } await dokun(son); await W(); };
  const bak = (s) => page.evaluate((s) => { const m = document.querySelector(s); if (!m) return null; const r = m.getBoundingClientRect(), g = m.querySelector(':scope > :is(.cGrip,.fsGrip,.hsGrip)'); return { tam: m.classList.contains('tam'), ust: Math.round(r.top), alt: Math.round(innerHeight - r.bottom) || 0, en: Math.round(r.width), vw: innerWidth, vh: innerHeight, ad: g.getAttribute('aria-label'), acik: g.getAttribute('aria-expanded'), tasan: document.documentElement.scrollWidth - innerWidth, ic: m.scrollWidth - m.clientWidth, stil: m.style.transform + m.style.transition, grip: g.getBoundingClientRect().toJSON() }; }, s);
  const kapa = async () => { await page.evaluate(() => { for (let i = 0; i < 6 && window.defterNav.closeLayer(); i++); }); await W(250); };
  const ac = async (ad) => { await kapa(); await page.evaluate(P[ad][0]); await W(500); const b = await bak(P[ad][1]); assert.ok(b, ad + ' açıldı'); assert.equal(b.tam, false, ad + ': normal boyda açılır'); return b; };
  return { ...A, W, cek, dokun, bak, ac, kapa };
}
const TAM = (b, ad) => { assert.deepEqual([b.tam, b.ust, b.alt, b.en], [true, 0, 0, b.vw], `${ad}: ekranın tamamı`); assert.deepEqual([b.ad, b.acik], ['Küçült', 'true'], ad); assert.ok(b.tasan <= 0 && b.ic <= 1, `${ad}: yana taşma yok (${b.tasan}, ${b.ic})`); assert.equal(b.stil, '', ad + ': çekme stili kalmaz'); };

test('Telefonda yukarı çekince tam ekran; aşağı çekince önce küçülür, sonra kapanır', { ...opt, skip: opt.skip || (!phone && 'yalnız telefon') }, async (t) => {
  const A = await kur(t), { page, cek, bak, ac, kapa } = A;
  for (const [w, h] of [[360, 780], [796, 360], [568, 320]]) for (const ad of Object.keys(P)) await t.test(`${w}×${h} · ${ad}`, async () => {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250); const s = P[ad][1], once = await ac(ad); assert.deepEqual([once.ad, once.acik], ['Tam ekran yap', 'false']); assert.ok(once.ust > 0);
    const y = Math.round((Math.max(once.ust, 0) + h) / 2) + 20;
    await cek(w / 2, y, -20); assert.equal((await bak(s)).tam, false, '20 px yetmez');
    await cek(w / 2, y, -70); TAM(await bak(s), ad);
    const g = (await bak(s)).grip; await cek(g.x + g.width / 2, g.y + g.height - 6, 170); const k = await bak(s); assert.ok(k, 'ilk çekişte kapanmaz'); assert.equal(k.tam, false); assert.ok(Math.abs(k.ust - once.ust) <= 1, `eski boyuna döndü (${k.ust} / ${once.ust})`); assert.deepEqual([k.ad, k.stil], ['Tam ekran yap', '']);
    await cek(k.grip.x + k.grip.width / 2, k.grip.y + 10, Math.min(170, h - k.grip.y - 14)); assert.equal(await bak(s), null, 'ikinci çekişte kapanır'); await kapa();
  });
  await page.setViewportSize({ width: 360, height: 780 }); await page.waitForTimeout(250);

  await t.test('içerik kendi içinde kayar; kaymışken aşağı çekmek pencereyi oynatmaz, en üstteyken küçültür', async () => {
    const s = P.Model[1], yer = () => page.evaluate(() => document.querySelector('#modelDlg > .dlg').scrollTop); await ac('Model'); await cek(180, 560, -200); TAM(await bak(s), 'Model');
    assert.ok((await yer()) > 40, 'büyürken kaydırma engellenmedi'); await cek(180, 600, -300); const y = await yer(); assert.ok(y > 200, 'tam ekranda kayar'); await cek(180, 300, 120); assert.equal((await bak(s)).tam, true, 'kaymışken yalnız içerik kayar'); assert.ok((await yer()) < y);
    await page.evaluate(() => { document.querySelector('#modelDlg > .dlg').scrollTop = 0; }); await cek(180, 300, 180); assert.equal((await bak(s)).tam, false, 'en üstteyken içerikten çekmek küçültür'); await cek(180, 300, 220); assert.equal(await bak(s), null, 'bir daha çekmek kapatır');
  });
  await t.test('yana kaydırma, kısa çekme ve yarıda kesilen dokunuş boyu değiştirmez; çekerken seçenek çalışmaz', async () => {
    const s = P['Görünüm'][1], b = await ac('Görünüm'); await cek(80, b.ust + 100, -20, { dx: 180 }); assert.equal((await bak(s)).tam, false, 'yana'); await cek(180, b.ust + 100, 40, { ms: 45 }); let k = await bak(s); assert.deepEqual([k?.ust, k?.stil], [b.ust, ''], 'az çekince yerine döner'); await cek(180, b.ust + 100, 200, { son: 'touchCancel' }); k = await bak(s); assert.equal(k?.ust, b.ust, 'kesilen hareket kapatmaz');
    const tema = await page.evaluate(() => window.defterApp.getTheme()); await cek(180, b.ust + 100, -60); assert.equal((await bak(s)).tam, true); assert.equal(await page.evaluate(() => window.defterApp.getTheme()), tema, 'altındaki seçenek seçilmedi');
    await page.locator('.aprPop .aprO', { hasText: 'Sistem' }).tap(); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => window.defterApp.getTheme()), 'system', 'tam ekranda dokunmak seçer'); assert.equal(await bak(s), null);
  });
  await t.test('çekerken parmağın altındaki satır yeniden çizilirse pencere yarıda kalmaz', async () => {
    const once = await ac('Model'), s = P.Model[1], [x, y] = await page.evaluate((s) => { const d = document.querySelector(s), e = document.createElement('p'); e.id = 'yz'; e.textContent = 'satır'; e.style.cssText = 'height:60px;order:-1'; d.append(e); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 30]; }, s);
    await A.dokun('touchStart', x, y); for (const d of [10, 25, 40, 55]) { await A.dokun('touchMove', x, y + d); await A.W(20); } assert.ok((await bak(s)).ust > once.ust + 20, 'parmağı izledi'); await page.evaluate(() => document.querySelector('#yz').remove()); await A.dokun('touchEnd'); await A.W(450);
    const b = await bak(s); assert.deepEqual([b?.stil, b?.tam], ['', false]); assert.equal(b.alt, 0);
  });
  await t.test('hareket sürerken yeniden dokunmak ya da çekmek pencereyi yarıda bırakmaz', async () => {
    const s = P['Görünüm'][1], b = await ac('Görünüm'), bas = (n) => page.evaluate(async (n) => { const g = document.querySelector('.aprPop .cGrip'); for (let i = 0; i < n; i++) { g.click(); await new Promise((r) => setTimeout(r, 60)); } }, n);
    await bas(3); await A.W(); TAM(await bak(s), 'üç dokunuş'); await bas(1); await cek(180, b.ust + 100, 20, { n: 3, ms: 10, son: 'touchCancel' }); const k = await bak(s); assert.deepEqual([k.tam, k.ust, k.stil], [false, b.ust, ''], 'küçülürken çekilip bırakıldı'); await kapa();
  });
  await t.test('Geri tam ekrandaki pencereyi doğrudan kapatır; yeniden açılınca normal boydadır', async () => {
    for (const ad of ['Kaynaklar', 'Model', 'mesaj menüsü']) { const b = await ac(ad); await page.locator(P[ad][1]).locator(':scope > :is(.cGrip,.fsGrip,.hsGrip)').tap(); await A.W(); TAM(await bak(P[ad][1]), ad); await page.goBack(); await A.W(450); assert.equal(await bak(P[ad][1]), null, ad + ': tek Geri kapatır'); assert.ok(await A.cur(), 'defterde kalındı'); assert.equal((await ac(ad)).ust, b.ust); await kapa(); }
  });
  assert.deepEqual(A.errs, []);
});

test('Tutamaç: tıklama, Enter ve fareyle sürükleme; Esc doğrudan kapatır', opt, async (t) => {
  const A = await kur(t), { page, bak, ac, kapa, W } = A, grip = (ad) => page.locator(P[ad][1]).locator(':scope > :is(.cGrip,.fsGrip,.hsGrip)');
  for (const ad of Object.keys(P)) await t.test(ad, async () => {
    const s = P[ad][1], once = await ac(ad); await grip(ad).click(); await W(); TAM(await bak(s), ad); await grip(ad).click(); await W(); assert.equal((await bak(s)).ust, once.ust, 'ikinci tıklama küçültür');
    await grip(ad).focus(); await page.keyboard.press('Enter'); await W(); TAM(await bak(s), ad); if (/Model|Ara/.test(ad)) { await page.mouse.click(once.vw / 2, once.vh - 3); await W(); assert.ok(await bak(s), 'tam ekranda boş yere basmak kapatmaz'); } await page.keyboard.press('Escape'); await W(450); assert.equal(await bak(s), null, 'Esc doğrudan kapatır'); assert.equal((await ac(ad)).ust, once.ust, 'yeniden normal boyda'); await kapa();
  });
  await t.test('fareyle: yukarı sürükleyince büyür, aşağı sürükleyince küçülür, sonra kapanır; başlıktan da olur; içerikten sürüklemek oynatmaz', { skip: phone && 'fare yok' }, async () => {
    const sur = async (x, y, dy) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + dy, { steps: 6 }); await page.mouse.up(); await W(); };
    for (const [ad, bas] of [['Model', '.fsBar b'], ['mesaj menüsü', '.cHead'], ['Kaynaklar', '.hsGrip']]) {
      const s = P[ad][1], once = await ac(ad), orta = async () => { const r = await page.locator(s).locator(bas).boundingBox(); return [r.x + Math.min(40, r.width / 2), r.y + r.height / 2]; };
      await sur(...(await orta()), -60); TAM(await bak(s), ad); await sur(...(await orta()), 260); assert.equal((await bak(s))?.ust, once.ust, ad + ': önce küçülür'); await sur(...(await orta()), 260); assert.equal(await bak(s), null, ad + ': sonra kapanır');
    }
    const once = await ac('Model'); await sur(once.vw / 2, once.ust + 300, -90); assert.equal((await bak(P.Model[1])).tam, false); await kapa();
  });
  await t.test('hareket azaltma açıkken geçiş yapılmaz, boy hemen değişir', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await ac('Model'); const r = await page.evaluate(() => { const d = document.querySelector('#modelDlg'), o = []; for (let i = 0; i < 2; i++) { d.querySelector('.fsGrip').click(); o.push([d.classList.contains('tam'), Math.round(d.getBoundingClientRect().top) === 0, d.getAnimations().filter((a) => a.playState === 'running' && !(a instanceof CSSAnimation)).length]); } return o; });
    assert.deepEqual(r, [[true, true, 0], [false, false, 0]]); await kapa(); await page.emulateMedia({ reducedMotion: 'no-preference' });
  });
  assert.deepEqual(A.errs, []);
});
