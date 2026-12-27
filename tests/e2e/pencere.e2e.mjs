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
  const bak = (s) => page.evaluate(async (s) => { const m = document.querySelector(s); if (!m) return null; /* yavaş makinede hareket geç biter: bitince ölçülür, takılan hareket 1,5 sn sonra yine düşürür */ await Promise.race([Promise.allSettled(m.getAnimations().map((a) => a.finished)), new Promise((z) => setTimeout(z, 1500))]); await new Promise((z) => requestAnimationFrame(() => requestAnimationFrame(z))); /* bitiş olayı bir kare sonra gelir */ if (!m.isConnected || !document.querySelector(s)) return null; const r = m.getBoundingClientRect(), g = m.querySelector(':scope > :is(.cGrip,.fsGrip,.hsGrip)'); return { tam: m.classList.contains('tam'), ust: Math.round(r.top), alt: Math.round(innerHeight - r.bottom) || 0, en: Math.round(r.width), vw: innerWidth, vh: innerHeight, ad: g.getAttribute('aria-label'), acik: g.getAttribute('aria-expanded'), tasan: document.documentElement.scrollWidth - innerWidth, ic: m.scrollWidth - m.clientWidth, stil: m.style.transform + m.style.transition, grip: g.getBoundingClientRect().toJSON() }; }, s);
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

  await t.test('Hızlı işler de aynı: yukarı çekince tam ekran, aşağı çekince eski boyu, sonra kapanır; yeniden normal boyda açılır', async () => {
    await kapa(); await page.evaluate(() => window.defterApp.goHome()); await page.waitForTimeout(400); const s = '.qeL', acik = () => page.evaluate(() => document.querySelector('#offQEdit').checked), ac2 = async () => { await page.evaluate(() => document.querySelector('.pnHiz').click()); await A.W(500); assert.equal(await acik(), true); return bak(s); };
    const once = await ac2(); assert.deepEqual([once.tam, once.alt, once.ad], [false, 0, 'Tam ekran yap']); assert.ok(once.ust > 0); await cek(180, 600, -70); TAM(await bak(s), 'Hızlı işler');
    const g = (await bak(s)).grip; await cek(180, g.y + 12, 170); const k = await bak(s); assert.deepEqual([k.tam, k.stil], [false, '']); assert.ok(Math.abs(k.ust - once.ust) <= 1); assert.equal(await acik(), true); await cek(180, k.grip.y + 10, 170); await A.W(300); assert.equal(await acik(), false, 'ikinci çekişte kapanır');
    assert.equal((await ac2()).ust, once.ust); await page.locator('.qeL > .cGrip').tap(); await A.W(); TAM(await bak(s), 'tutamaç'); await page.goBack(); await A.W(450); assert.equal(await acik(), false, 'Geri kapatır'); assert.equal((await ac2()).tam, false); await kapa(); await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks()[0].id)); await page.waitForTimeout(500);
  });
  await t.test('içerik kendi içinde kayar; kaymışken aşağı çekmek pencereyi oynatmaz, en üstteyken küçültür', async () => {
    const s = P.Model[1], yer = () => page.evaluate(() => document.querySelector('#modelDlg > .dlg').scrollTop); await ac('Model'); await cek(180, 560, -200); TAM(await bak(s), 'Model');
    assert.ok((await yer()) > 40, 'büyürken kaydırma engellenmedi'); await cek(180, 600, -300); const y = await yer(); assert.ok(y > 200, 'tam ekranda kayar'); await cek(180, 300, 120); assert.equal((await bak(s)).tam, true, 'kaymışken yalnız içerik kayar'); assert.ok((await yer()) < y);
    await page.evaluate(() => { document.querySelector('#modelDlg > .dlg').scrollTop = 0; }); await cek(180, 300, 180); assert.equal((await bak(s)).tam, false, 'en üstteyken içerikten çekmek küçültür'); await cek(180, 300, 220); assert.equal(await bak(s), null, 'bir daha çekmek kapatır');
  });
  await t.test('kısa ekranda uzun menü kayınca satırlar tutamacın altında görünmez; başa dönünce şerit yine saydamdır', async () => {
    const vp = page.viewportSize(); await page.setViewportSize({ width: 360, height: 560 }); await page.waitForTimeout(250); await ac('mesaj menüsü');
    const say = (y) => page.evaluate(async (y) => { const m = document.querySelector('.menu.cSheet'); m.scrollTop = y; await new Promise((r) => setTimeout(r, 120)); const c = getComputedStyle(m.querySelector(':scope > .cGrip')).backgroundColor; return [m.scrollTop > 20, /^rgba\(.*, 0\)$|transparent/.test(c)]; }, y);
    assert.deepEqual(await say(60), [true, false], 'kayınca dolu'); assert.deepEqual(await say(0), [false, true], 'başta saydam'); await kapa(); await page.setViewportSize(vp); await page.waitForTimeout(250);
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

/* bağımsız gözden geçirmede bulunanlar: yan ekranda boş görünen kaynak listesi, ekran dışında kalan Kapat, sızan vurgu rengi, kapanmayan menü */
test('Pencere içindekiler her ekran boyunda hemen görünür ve basılır', opt, async (t) => {
  const A = await open(t), { page } = A; await A.mk('Biyoloji'); await page.evaluate(async () => { for (let i = 1; i <= 4; i++) await window.defterApp.addSource('Ders notu ' + i, 'Fotosentez, bitkilerin ışıkla besin üretmesidir. '.repeat(60), 'Metin', '', { silent: true }); });
  const kapa = async () => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); for (let i = 0; i < 6 && window.defterNav.closeLayer(); i++); }); await page.waitForTimeout(350); }, eski = page.viewportSize();
  for (const [width, height] of phone ? [[360, 780], [796, 360], [568, 320]] : [[1366, 700], [1024, 600]]) await t.test(`${width}×${height}: kaynaklar görünür, "Kapat" ekranda, İletişim boş değil`, async () => {
    await kapa(); await page.setViewportSize({ width, height }); await page.waitForTimeout(300); if (phone) { await page.evaluate(() => window.defterSlide.openHub('sources', true)); await page.waitForTimeout(700); }
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#srcList li')].map((e) => getComputedStyle(e).opacity)), ['1', '1', '1', '1'], 'kaynak satırları');
    await page.evaluate(() => document.querySelector('#srcList .sOpen').click()); await page.waitForTimeout(500);
    const k = await page.evaluate(() => { const d = document.querySelector('#citeDlg'), b = d.querySelector('button[value=close]'), r = b.getBoundingClientRect(), m = document.querySelector('#citeBody'); return { acik: d.open, ust: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b, alt: r.bottom <= innerHeight, metin: m.clientHeight >= 90, kayar: m.scrollHeight > m.clientHeight }; }); assert.deepEqual(k, { acik: true, ust: true, alt: true, metin: true, kayar: true });
    /* uzun başlık + künye: düğmeler yine ekranda, metin kaydırınca okunur */
    const u = await page.evaluate(() => { const d = document.querySelector('#citeDlg'), r = document.querySelector('#citeRef'); document.querySelector('#citeTitle').textContent = 'Bitkilerde fotosentezin ışık ve sıcaklıkla ilişkisi üzerine uzun başlıklı bir inceleme yazısı'; r.hidden = false; r.textContent = 'Yılmaz, A., & Demir, B. (2015). Bitkilerde fotosentezin ışık ve sıcaklıkla ilişkisi. Biyoloji Dergisi, 12(3), 45–67. https://doi.org/10.1038/ornek'; const b = d.querySelector('button[value=close]'), gor = () => { const q = b.getBoundingClientRect(); return document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) === b && q.bottom <= innerHeight; }, bas = gor(), f = d.querySelector('.dlg'); f.scrollTop = f.scrollHeight; const m = document.querySelector('#citeBody').getBoundingClientRect(); return { bas, son: gor(), metin: m.bottom <= b.getBoundingClientRect().top + 1, dip: Math.abs(d.getBoundingClientRect().bottom - b.parentElement.getBoundingClientRect().bottom) <= 13, odak: document.activeElement.id }; }); assert.deepEqual(u, { bas: true, son: true, metin: true, dip: true, odak: 'citeBody' }, 'künyeli kaynak');
    await kapa(); await page.evaluate(() => window.defterContact.open()); await page.waitForTimeout(400); assert.deepEqual(await page.evaluate(() => ['#ctForm', '#ctMsgs .ctM'].map((s) => getComputedStyle(document.querySelector(s)).opacity)), ['1', '1']); await kapa();
  });
  await page.setViewportSize(eski); await page.waitForTimeout(300);
  await t.test('İletişim: "Yenile" kutuları boşaltır, e-posta Adınız alanına geçmez', async () => {
    await page.evaluate(() => window.defterContact.open()); await page.waitForTimeout(300); await page.evaluate(() => document.querySelectorAll('.ctStep')[1].click()); await page.fill('#ctInput', 'ornek@ornek.test'); await page.click('#ctReset');
    assert.equal(await page.inputValue('#ctInput'), ''); await page.evaluate(() => document.querySelectorAll('.ctStep')[1].click()); assert.equal(await page.inputValue('#ctInput'), ''); await kapa();
  });
  await t.test('pencerenin arkasındaki perde vurgu rengini parlatmaz', async () => {
    for (const tema of ['dark', 'light']) { const n = await page.evaluate((t) => { document.documentElement.dataset.theme = t; return +(/saturate\(([\d.]+)\)/.exec(getComputedStyle(document.documentElement).getPropertyValue('--gx-fa'))?.[1] ?? 1); }, tema); assert.ok(n <= 1, tema + ' ' + n); }
  });
  await t.test('telefon: tam ekran "Hızlı işler" yan çevrilince ekrana sığar', { skip: !phone && 'yalnız telefon' }, async () => {
    await page.evaluate(() => window.defterApp.goHome()); await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('.pnHiz').click()); await page.waitForTimeout(500); await page.locator('.qeL > .cGrip').tap(); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => document.querySelector('.qeL').classList.contains('tam')), true);
    await page.setViewportSize({ width: 796, height: 360 }); await page.waitForTimeout(500); assert.deepEqual(await page.evaluate(() => { const r = document.querySelector('.qeL').getBoundingClientRect(); return [document.querySelector('.qeL').classList.contains('tam'), r.left >= 0 && r.right <= innerWidth]; }), [false, true]); await kapa(); await page.setViewportSize(eski); await page.waitForTimeout(300);
  });
  await t.test('bilgisayar: kapalı menüde blogdaki beş simge ve harf; "Yukarı" sayfayı kaydırır; açık menü kendi düğmesiyle kapanır, odak kaybolmaz, üstünde düğme durmaz', { skip: phone && 'yalnız bilgisayar' }, async () => {
    await page.setViewportSize({ width: 1366, height: 700 }); await page.evaluate(() => window.defterApp.goHome()); await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('#home').scrollTo({ top: 700, behavior: 'instant' })); await page.waitForTimeout(400);
    const k = await page.evaluate(() => [...document.querySelectorAll('.vt-rl button')].map((b) => { const r = b.getBoundingClientRect(); return [b.title, r.width >= 40 && r.height >= 40 && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))]; })); assert.deepEqual(k, ['Ana sayfa', 'Ara', 'Menü', 'Gece modu', 'Yukarı', 'Yazarlar'].map((x) => [x, true]));
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.qeF .qeT,.tTb')].some((e) => e.checkVisibility({ visibilityProperty: true }))), false, 'kapalı menünün altında gizli düğme kalmaz');
    await page.click('.vt-rl [title="Yukarı"]'); await page.waitForFunction(() => document.querySelector('#home').scrollTop < 5, null, { timeout: 4000 });
    await page.click('.rlTog'); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => { const o = []; for (const l of document.querySelectorAll('.rail a,.rail button')) { const r = l.getBoundingClientRect(); if (r.width > 4 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.qeF,.tTb')) o.push(l.textContent); } return o.join(); }), '', 'menünün üstünde düğme durmaz');
    await page.click('.rlKis'); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('#chipChat').click()); await page.waitForFunction(() => document.body.classList.contains('gen')); await page.waitForTimeout(400);
    await page.locator('.rlTog').focus(); for (const [acik, ad] of [[true, 'Menüyü daralt'], [false, 'Menüyü genişlet']]) { await page.keyboard.press('Enter'); await page.waitForTimeout(400); assert.deepEqual(await page.evaluate(() => [document.querySelector('.rail').classList.contains('open'), document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim()]), [acik, ad]); }
    await page.setViewportSize(eski);
  });
});
