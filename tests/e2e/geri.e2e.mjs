/* Geri tuşu, Esc ve küçük dokunuşlar (W3C Open UI belgelerindeki kurallarla karşılaştırırken çıkan hatalar):
   - Telefonda Geri yalnız en üstteki katmanı kapatır; uygulama yeni açılmışken (geçmiş boş) de uygulamadan çıkarmaz
   - Tek Esc tek katman kapatır
   - Stüdyoda "Oran" yazısına dokunmak seçimi değiştirmez
   - Klavyede Enter bir işi iki kez yapmaz (kaynak balonu açılıp kapanmaz, klasör açılır)
   - Yazı seçerken fareyi pencerenin dışında bırakmak pencereyi kapatmaz
   - "Geri al" bildirimi kayan oynatıcının altında kalmaz
   - Oklar, kol ve Tab açık katmanın arkasına geçmez; aramada ↓ yazı kutusundan çıkarmaz; kaydırıcı okla ayarlanır
   Çalıştırma:  node --test tests/e2e/geri.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/geri.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw } from './helpers.mjs';
import { open, phone } from './appcmd-lib.mjs';

const opt = { skip: !pw && 'playwright yok', timeout: 180000 };
const wait = (page, ms = 300) => page.waitForTimeout(ms);
const var_ = (page, sel) => page.evaluate((s) => !!document.querySelector(s), sel);
const LISTE = 'body.genOpen #genSide.over', SAYFA = '#hubSheet.on';

test('Geri: uygulama yeni açılmışken yalnız açık katmanı kapatır (Chrome kapat isteği)', { ...opt, skip: opt.skip || (!phone && 'yalnız telefon') }, async (t) => {
  const A = await open(t), { page } = A; if (!(await page.evaluate(() => 'CloseWatcher' in window))) return t.skip('bu tarayıcıda CloseWatcher yok');
  /* Android'de Geri sayfaya tuş olarak gelmez, tarayıcı "kapat isteği" yollar. Aynı isteği burada Esc üretir; sayfanın kendi Esc yolları kapatılır ki yalnız o ölçülsün. */
  await page.evaluate(() => { window.__geri = false; addEventListener('keydown', (e) => { if (window.__geri && e.isTrusted && e.key === 'Escape') e.stopImmediatePropagation(); }, true); });
  const geri = async () => { await page.evaluate(() => { window.__geri = true; }); await page.keyboard.press('Escape'); await page.evaluate(() => { window.__geri = false; }); await wait(page); };
  const adres = page.url(); assert.equal(await page.evaluate(() => window.defterApp.current()), null);
  const EV = [['çekmece', () => page.evaluate(() => window.defterShell.menu()), '.drawer'], ['Görünüm', () => page.evaluate(() => document.querySelector('#themeBtn').click()), '.aprPop'], ['kurulum sorusu', () => page.evaluate(() => window.defterShell.install(true)), '.sheetWrap']];
  for (const [ad, ac, sel] of EV) await t.test('ana sayfa: ' + ad, async () => {
    await page.touchscreen.tap(180, 6); await ac(); await wait(page); assert.equal(await var_(page, sel), true, ad + ' açıldı'); await geri(); assert.equal(await var_(page, sel), false, ad + ' kapandı'); assert.equal(page.url(), adres);
    assert.equal(await page.evaluate(() => window.defterApp.current()), null, 'ana sayfada kalındı');
  });
  await t.test('Genel sohbet: liste, + balonu, Dosyalar; ikisi üst üsteyken önce üstteki', async () => {
    await page.evaluate(() => window.defterApp.general()); await page.waitForSelector('#genTop'); await A.say('merhaba', { wait: 'msg' }); await wait(page, 500);
    await page.click('#genList'); await wait(page); assert.equal(await var_(page, LISTE), true); await geri(); assert.equal(await var_(page, LISTE), false);
    await page.click('#plusBtn'); await wait(page); assert.equal(await var_(page, '#plusPop:not([hidden])'), true); await geri(); assert.equal(await var_(page, '#plusPop:not([hidden])'), false);
    await page.evaluate(() => window.defterSlide.openHub('sources', true)); await wait(page, 450); assert.equal(await var_(page, SAYFA), true); await geri(); assert.equal(await var_(page, SAYFA), false);
    await page.click('#genList'); await wait(page); await page.locator('#genSide .gsMo').first().click(); await wait(page); assert.equal(await var_(page, '.menu'), true, 'satır menüsü açıldı');
    await geri(); assert.deepEqual([await var_(page, '.menu'), await var_(page, LISTE)], [false, true], 'yalnız menü kapandı'); await geri(); assert.equal(await var_(page, LISTE), false); assert.ok(await A.cur(), 'sohbette kalındı');
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});

test('Geri: geçmiş varken ana sayfada açık çekmece kapanır, son deftere atlanmaz; tek Esc tek katman', opt, async (t) => {
  const A = await open(t), { page } = A; await A.mk('Biyoloji'); await wait(page); assert.equal((await A.cur()).title, 'Biyoloji');
  await page.evaluate(() => document.querySelector('#homeLink').click()); await page.waitForFunction(() => !window.defterApp.current());
  await page.evaluate(() => window.defterShell.menu()); await wait(page); assert.equal(await var_(page, '.drawer'), true); await page.goBack(); await wait(page, 450); assert.equal(await var_(page, '.drawer'), false); assert.equal(await A.cur(), null, 'ana sayfada kalındı');
  await page.goBack(); await page.waitForFunction(() => window.defterApp.current()?.title === 'Biyoloji', null, { timeout: 5000 }); /* katman yokken Geri eskisi gibi */
  await page.evaluate(() => window.defterApp.general()); await page.waitForSelector('#genTop'); await A.say('merhaba', { wait: 'msg' }); await wait(page, 500);
  if (phone) { await page.click('#genList'); await wait(page); }
  await page.locator('#genSide .gsMo').first().click(); await wait(page); assert.equal(await var_(page, '.menu'), true);
  await page.keyboard.press('Escape'); await wait(page); assert.equal(await var_(page, '.menu'), false); if (phone) { assert.equal(await var_(page, LISTE), true, 'liste açık kaldı'); await page.keyboard.press('Escape'); await wait(page); assert.equal(await var_(page, LISTE), false); }
  assert.ok(await A.cur()); assert.deepEqual(A.errs, []);
});

test('Küçük dokunuşlar: seçim yazısı, Enter, yazı seçme, bildirim', opt, async (t) => {
  const A = await open(t), { page } = A; await A.mk('Deneme'); await wait(page);

  await t.test('stüdyoda "Oran" yazısına dokunmak seçimi değiştirmez', async () => {
    await page.evaluate(() => window.defterHub.open('image')); const alan = page.locator('.hbF', { hasText: 'Oran' }).first(); await alan.waitFor(); const son = alan.locator('.stSegB').last(); await son.click(); const secili = () => alan.locator('.stSegB.on').allTextContents();
    const once = await secili(); assert.deepEqual(once, [await son.textContent()]); await alan.locator('> span').first().click(); await wait(page, 100); assert.deepEqual(await secili(), once); assert.equal(await alan.locator('.stSeg').getAttribute('aria-label'), 'Oran');
    await page.evaluate(() => { while (window.defterNav.closeLayer()); }); await wait(page, 400);
  });

  await t.test('klavye: Enter kaynak balonunu açar ve açık bırakır; çekmecede bölümler açık gelir', async () => {
    await page.evaluate(() => window.defterApp.say('Bitkiler ışıkla glikoz üretir [1].', 'Test', { cites: [{ n: 1, title: 'fotosentez.txt', text: 'Fotosentez: bitkiler ışık enerjisiyle glikoz üretir.' }] }));
    await page.waitForSelector('#msgs .cite-chip'); await page.keyboard.press('Tab'); await page.locator('#msgs .cite-chip').first().focus(); await page.keyboard.press('Enter'); await wait(page, 350); assert.equal(await page.locator('.chatBub').count(), 1, 'balon açık'); await page.keyboard.press('Escape'); await wait(page); assert.equal(await page.locator('.chatBub').count(), 0);
    await page.evaluate(() => window.defterShell.menu()); await wait(page); const k = await page.evaluate(() => [...document.querySelectorAll('.drawer .dwSub .dwItem')].map((e) => { const r = e.getBoundingClientRect(); return [e.textContent.trim(), Math.round(r.height), Math.round(r.width)]; })); assert.ok(k.length >= 9, 'bütün bağlantılar duruyor'); assert.ok(k.every(([, h, w]) => h >= 44 && w >= 44), 'hepsi görünür ve parmakla basılır: ' + JSON.stringify(k)); await page.locator('.drawer .drX').focus(); await page.keyboard.press('Enter'); await wait(page, 350); assert.equal(await var_(page, '.drawer'), false, '× kapatır'); await page.evaluate(() => window.defterShell.menu()); await wait(page); await page.keyboard.press('Escape'); await wait(page, 350); assert.equal(await var_(page, '.drawer'), false);
  });

  await t.test('yazı seçerken fareyi dışarıda bırakmak pencereyi kapatmaz, dışarı tıklamak kapatır', { skip: phone && 'fare yok' }, async () => {
    await page.evaluate(() => window.defterTasks.open()); const d = page.locator('dialog[open]').last(); await d.waitFor(); await wait(page, 400); const ic = await d.locator('.dlg :is(h2, h3, h4, b, p, label, small):visible').first().boundingBox(), dis = await d.evaluate((x) => { for (let y = 4; y < innerHeight; y += 12) for (let k = 4; k < innerWidth; k += 24) if (document.elementFromPoint(k, y) === x) return [k, y]; return null; }); assert.ok(dis, 'pencerenin dışı');
    await page.mouse.move(ic.x + 6, ic.y + ic.height / 2); await page.mouse.down(); await page.mouse.move(...dis, { steps: 5 }); await page.mouse.up(); await wait(page, 250); assert.equal(await page.locator('dialog[open]').count(), 1, 'açık kaldı'); await page.mouse.click(...dis); await wait(page, 350); assert.equal(await page.locator('dialog[open]').count(), 0, 'dışarı tıklayınca kapandı');
  });

  await t.test('"Geri al" bildirimi kayan oynatıcının üstünde ve basılabilir', async () => {
    await page.evaluate(() => document.querySelector('#homeLink').click()); await page.waitForFunction(() => !window.defterApp.current()); await wait(page, 300);
    const r = await page.evaluate(async () => {
      const P = await import('./player.js'), N = await import('./notify.js'), ses = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; P.open({ audio: ses, title: 'deneme' }, { floating: true });
      await new Promise((r) => setTimeout(r, 400)); const fl = document.querySelector('.cpFl'); let basildi = 0; N.notify('Kaynak silindi', { action: { label: 'Geri al', run: () => { basildi++; } } }); await new Promise((r) => setTimeout(r, 350)); const b = document.querySelector('.snackA').getBoundingClientRect(), f = fl?.getBoundingClientRect();
      const ust = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); ust?.click?.(); return { oynatici: !!f && f.width > 0, ust: ust?.className, basildi, sol: b.left, sag: innerWidth - b.right, alt: innerHeight - b.bottom };
    });
    assert.ok(r.oynatici, 'oynatıcı kayan pencerede'); assert.equal(r.ust, 'snackA', JSON.stringify(r)); assert.equal(r.basildi, 1); assert.ok(r.sol >= 0 && r.sag >= 0 && r.alt >= (phone ? 60 : 10), JSON.stringify(r)); await page.evaluate(async () => (await import('./player.js')).close());
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});

test('Klavye: aramada ↓, kaydırıcı, açık katmanın içinde kalma, menüden sonra odak', opt, async (t) => {
  const A = await open(t), { page } = A; await A.mk('Biyoloji'); await A.mk('Kimya'); await page.evaluate(() => document.querySelector('#homeLink').click()); await page.waitForFunction(() => !window.defterApp.current()); await wait(page);
  const odak = () => page.evaluate(() => document.activeElement?.id || ''), ic = (sel) => page.evaluate((s) => !!document.activeElement?.closest(s), sel);

  await t.test('aramada ↓ sonucu seçer, yazmaya devam edilir, Enter seçileni açar', async () => {
    await page.evaluate(() => window.defterSearch.open()); await wait(page, 200); await page.keyboard.type('kim'); await wait(page, 200); await page.keyboard.press('ArrowDown'); await wait(page, 120); assert.equal(await odak(), 'spInput');
    const a = await page.evaluate(() => { const s = document.querySelector('#spItems .sel'); return { id: s?.id, ad: s?.querySelector('b')?.textContent, bagli: document.querySelector('#spInput').getAttribute('aria-activedescendant') }; }); assert.equal(a.bagli, a.id); assert.ok(a.id);
    await page.keyboard.type('ya'); assert.equal(await page.inputValue('#spInput'), 'kimya'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.defterApp.current()?.title === 'Kimya', null, { timeout: 5000 });
  });

  await t.test('stüdyoda kaydırıcı ← → ile ayarlanır, Tab sayfanın dışına çıkmaz', async () => {
    await page.evaluate(() => window.defterHub.open('tts')); await page.waitForSelector('.hbF'); await wait(page, 500); const r = page.locator('#hubSheet input[type=range]:visible, dialog[open] input[type=range]:visible').first();
    if (await r.count()) { await r.focus(); const v0 = +(await r.inputValue()); await page.keyboard.press('ArrowRight'); await wait(page, 120); assert.ok(+(await r.inputValue()) > v0, 'değer arttı'); assert.equal(await r.evaluate((x) => x === document.activeElement), true, 'odak kaydırıcıda'); }
    for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); if (i % 8 === 7) assert.equal(await ic('#hubSheet, dialog[open]'), true, i + '. Tab'); }
    await page.evaluate(() => { while (window.defterNav.closeLayer()); }); await wait(page, 400);
  });

  await t.test('çekmecede ↓ bir satır iner; ↓ ve Tab arkadaki sayfaya geçmez', async () => {
    await page.evaluate(() => window.defterShell.menu()); await wait(page, 400); const ogeler = () => page.evaluate(() => { const f = [...document.querySelectorAll('.drawer .dwItem')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height > 4); return f.indexOf(document.activeElement); });
    await page.locator('.drawer .dwItem:visible').first().focus(); assert.equal(await ogeler(), 0); const ust = () => page.evaluate(() => Math.round(document.activeElement.getBoundingClientRect().top)), y0 = await ust(); await page.keyboard.press('ArrowDown'); await wait(page, 150); assert.ok(await ogeler() > 0 && await ust() > y0 + 30, 'bir satır indi');
    for (let i = 0; i < 14; i++) { await page.keyboard.press('ArrowDown'); await wait(page, 110); } assert.equal(await ic('.drawer'), true, '↓'); for (let i = 0; i < 30; i++) await page.keyboard.press('Tab'); assert.equal(await ic('.drawer'), true, 'Tab'); await page.keyboard.press('Escape'); await wait(page, 350); assert.equal(await var_(page, '.drawer'), false);
  });

  await t.test('menüden seçince odak menüyü açan düğmede kalır', async () => {
    await page.evaluate(() => document.querySelector('#homeLink').click()); await page.waitForFunction(() => !window.defterApp.current()); await page.evaluate(() => window.defterKanal.sec('defter')); await wait(page); await page.keyboard.press('Tab');
    await page.locator('#sortBtn').focus(); await page.keyboard.press('Enter'); await wait(page); assert.equal(await var_(page, '.menu'), true); await page.locator('.menu button[role=menuitem]').last().focus(); await page.keyboard.press('Enter'); await wait(page); assert.equal(await var_(page, '.menu'), false); assert.equal(await odak(), 'sortBtn');
    await page.locator('#themeBtn').focus(); await page.keyboard.press('Enter'); await wait(page); assert.equal(await var_(page, '.aprPop'), true); await page.locator('.aprO').nth(1).focus(); await page.keyboard.press('Enter'); await wait(page); assert.equal(await var_(page, '.aprPop'), false); assert.equal(await odak(), 'themeBtn');
  });
  assert.deepEqual(A.errs, []); assert.deepEqual(A.dialogs, []);
});
