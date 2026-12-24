/* Komutlar ve Konular sohbetin içinde: uçtan uca, gerçek tarayıcı; ağa çıkılmaz.
   Çalıştırma:  node --test tests/e2e/slides.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/slides.e2e.mjs
   - Sabit komut şeridi yok; boş sohbette komutlar karşılamanın içinde kaydırmalı şeritte
   - "komutlar" ya da "konular" yazınca sohbete şerit mesajı düşer; üst şerit yok: + Yeni Konu ve önceki sohbetler Tartışma Konuları sekmesinde
   - Komuta dokununca yazılmış gibi gönderilir (onay kartı); konuya dokununca o sohbet açılır
   - Taslak ezilmez; iş sürerken gönderilmez */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext, pickMenu } from './helpers.mjs';

test('Komutlar ve Konular sohbetin içinde kaydırmalı şerit', { skip: !pw && 'playwright yok', timeout: 150000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.route('**/api/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|\/api\//i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(`${base}/index.html?nocoi`);
  await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('Şerit defteri'));
  await page.waitForSelector('#srcDlg[open]');
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const NCMD = 23; /* komut şeridindeki komut sayısı (app.js CMDS) */
  const send = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const slides = () => page.locator('#msgs .msg .slideMsg');
  const hist = () => page.evaluate(async () => (await window.defterApp.db.get('chats:' + window.defterApp.current().id)) || []);

  await t.test('boş sohbet: komutlar karşılamanın içinde; sabit şerit yok; üst şeritte Komutlar yok', async () => {
    const r = await page.evaluate(() => {
      const s = document.querySelector('#msgs .welcome .mSlide'); const b = [...(s?.querySelectorAll('button') || [])];
      const tops = new Set(b.map((x) => Math.round(x.getBoundingClientRect().top)));
      const p = document.getElementById('panelChat');
      return { fixed: !!document.getElementById('cmdRail'), n: b.length, first: b[0]?.textContent, icons: b.every((x) => x.querySelector('svg')), rows: tops.size, scrolls: s && s.scrollWidth > s.clientWidth,
        over: p.scrollWidth - p.clientWidth, top: !!document.getElementById('chRail'), rail: !!document.getElementById('chPkr') };
    });
    assert.equal(r.fixed, false, 'sabit komut şeridi yok');
    assert.equal(r.n, NCMD); assert.equal(r.first, 'zihin haritası çıkar'); assert.ok(r.icons);
    assert.equal(r.rows, 1, 'tek sıra'); assert.ok(r.scrolls, 'yatay kayar'); assert.ok(r.over <= 0, 'panel taşmaz');
    assert.equal(r.top, false, 'üstte şerit yok (Yeni / Konular Tartışma Konuları sekmesinde)');
    assert.equal(r.rail, false, 'sohbetin solunda dikey düğme yok (⋮ menüsünde)');
  });

  await t.test('taslak ezilmez; iş sürerken komut gönderilmez', async () => {
    await page.fill('#q', 'kendi taslağım');
    await page.click('#msgs .welcome .mSlide button:has-text("quiz hazırla")');
    await page.waitForFunction(() => /Kutuda yazdığın bir şey var/.test(document.body.textContent));
    assert.equal(await page.inputValue('#q'), 'kendi taslağım'); assert.equal(await page.locator('#msgs .msg').count(), 0);
    await page.fill('#q', '');
    await page.evaluate(() => { window.__tk = window.defterApp.beginTask('deneme'); });
    await page.click('#msgs .welcome .mSlide button:has-text("quiz hazırla")');
    await page.waitForFunction(() => /Yanıt sürüyor/.test(document.body.textContent));
    assert.equal(await page.locator('#msgs .msg').count(), 0);
    await page.evaluate(() => window.defterApp.endTask(window.__tk));
  });

  await t.test('“komutlar” yazmak: sohbete yardım kartı düşer (modele gitmez, onay yok)', async () => {
    await send('komutlar');
    await page.waitForFunction(() => document.querySelectorAll('#msgs .msg .hpCard').length === 1);
    await send('komutları göster');
    await page.waitForFunction(() => document.querySelectorAll('#msgs .msg .hpCard').length === 2);
    assert.equal(await page.locator('.ccAsk').count(), 0, 'onay kartı yok');
    const r = await page.evaluate(() => ({ user: [...document.querySelectorAll('#msgs .msg.me')].map((m) => m.querySelector('.mTx')?.textContent), n: [...document.querySelectorAll('#msgs .hpCard')].map((x) => x.querySelectorAll('.hpTab').length), ex: document.querySelector('#msgs .hpCard').querySelectorAll('.hpBtn').length }));
    assert.deepEqual(r.user, ['komutlar', 'komutları göster'], 'istekler sohbette görünür');
    assert.deepEqual(r.n, [8, 8], '8 konu'); assert.ok(r.ex >= 3, 'örnekler var');
    assert.equal(await page.inputValue('#q'), '');
  });

  await t.test('Tartışma Konuları sekmesi: önceki sohbetler ve + Yeni Konu; “konular” yazmak şerit düşürür', async () => {
    await page.evaluate(() => window.defterApp.newChat());
    await page.evaluate(() => window.defterApp.say('Fotosentez hakkında notlar'));
    await page.evaluate(() => window.defterApp.newChat());
    await page.waitForFunction(async () => ((await window.defterApp.db.get('chats:' + window.defterApp.current().id)) || []).length === 2);
    await pickMenu(page, 'Tartışma Konuları');
    await page.waitForSelector('#chPane .pnSec');
    const pane = await page.evaluate(() => ({
      secs: [...document.querySelectorAll('#chPane .pnSec b')].map((x) => x.textContent),
      hist: [...document.querySelectorAll('#chPane .pcCard.hist .pcTx')].map((x) => x.textContent),
      type: [...document.querySelectorAll('#chPane .pcCard.hist .pcType')].map((x) => x.textContent),
      edit: !!document.querySelector('#chPane .pnSec .pnEdit'), plus: document.querySelector('#chPane .pnTb .pnNew')?.textContent.trim(),
      note: document.querySelector('#chPane .pnNote')?.textContent || '' }));
    assert.deepEqual(pane.secs, ['Bu sohbette', 'Önceki sohbetler']);
    assert.deepEqual(pane.hist, ['Fotosentez hakkında notlar', 'komutlar'], 'en yeni önceki sohbet üstte');
    assert.deepEqual(pane.type, ['Önceki sohbet', 'Önceki sohbet']);
    assert.ok(pane.edit, 'Düzenle bölüm başlığında'); assert.equal(pane.plus, 'Yeni Konu');
    assert.match(pane.note, /henüz konu yok/);
    assert.equal(await page.locator('#histDlg[open]').count(), 0, 'pencere açılmaz; liste sekmede');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/topics-tab-${phone ? 'phone' : 'pc'}.png` }).catch(() => {});
    await page.fill('#chPane .pnQ', 'fotosentez');
    assert.equal(await page.locator('#chPane .pnSec').count(), 0, 'aramada bölüm başlıkları gizlenir');
    assert.deepEqual(await page.$$eval('#chPane .pcCard .pcTx', (a) => a.map((x) => x.textContent)), ['Fotosentez hakkında notlar']);
    await page.fill('#chPane .pnQ', '');
    await page.click('#chPane .pcCard.hist:has-text("Fotosentez hakkında notlar")');
    await page.waitForFunction(() => !document.getElementById('msgs').hidden && /Fotosentez hakkında notlar/.test(document.querySelector('#msgs').textContent));
    assert.equal(await page.evaluate(() => document.getElementById('panelChat').dataset.pane), 'chat');
    assert.ok(!(await hist()).some((x) => x.title === 'Fotosentez hakkında notlar'), 'açılan sohbet listeden çıkar');
    await send('konular');
    await page.waitForSelector('#msgs .slideMsg');
    const labels = await page.$$eval('#msgs .slideMsg button', (b) => b.map((x) => x.textContent));
    assert.equal(labels[0], 'Yeni sohbet'); assert.equal(labels.at(-1), 'Düzenle'); assert.ok(labels.includes('komutlar'));
    await page.click('#msgs .slideMsg button:has-text("Düzenle")');
    await page.waitForSelector('#histDlg[open]');
    await page.evaluate(() => document.getElementById('histDlg').close());
    const before = (await hist()).length;
    await pickMenu(page, 'Tartışma Konuları');
    await page.click('#chPane .pnNew');
    await page.waitForFunction(() => !document.getElementById('msgs').hidden && !document.querySelector('#msgs .msg'));
    assert.equal((await hist()).length, before + 1, '+ Yeni Konu: açık sohbet Önceki sohbetler’e taşınır');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'q', 'yazı kutusuna odaklanır');
  });

  await t.test('eski sürümden kalan komut şeridi mesajı yardım kartı olarak görünür', async () => {
    await page.evaluate(async () => { const id = window.defterApp.current().id; window.defterApp.goHome(); await window.defterApp.db.set('chat:' + id, [{ id: 'eski-komut', role: 'user', text: 'komutlar', at: Date.now() }, { id: 'eski-serit', role: 'assistant', kind: 'cmds', via: 'Komutlar', text: 'Komutlar: zihin haritası çıkar, quiz hazırla', at: Date.now() }]); await window.defterApp.openNb(id); });
    await page.waitForFunction(() => document.querySelectorAll('#msgs .msg').length === 2); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
    assert.equal(await page.locator('#msgs [data-mid="eski-serit"] .hpCard').count(), 1);
    await page.evaluate(() => window.defterApp.newChat()); await page.waitForSelector('#msgs .welcome .mSlide');
  });

  await t.test('boş sohbetteki şeritten komuta dokununca yazılmış gibi gönderilir; kaynak yoksa konu sorulur, kutu boş kalır', async () => {
    const s = page.locator('#msgs .welcome .mSlide');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/slides-${phone ? 'phone' : 'pc'}.png` }).catch(() => {});
    await s.locator('button:has-text("zihin haritası çıkar")').click();
    await page.waitForSelector('.ccAsk .ccTitle');
    assert.match(await page.textContent('.ccAsk .ccTitle'), /Hangi konuda zihin haritası hazırlayayım\?/);
    assert.match(await page.locator('#msgs > .msg.me').last().innerText(), /zihin haritası çıkar/);
    assert.equal(await page.inputValue('#q'), '');
    const over = await page.evaluate(() => { const p = document.getElementById('panelChat'); return [p.scrollWidth - p.clientWidth, document.documentElement.scrollWidth - innerWidth]; });
    assert.ok(over[0] <= 0 && over[1] <= 0, `taşma yok (${over})`);
  });

  await t.test('Class başlığı: saniye adın yanında, “Yanıt” sağda; sayaç araç işinde de ilerler', async () => {
    await page.evaluate(() => window.defterApp.newChat());
    await page.evaluate(() => { window.__done = null; window.__p = window.defterApp.chatTask({ cmd: 'saniye dene', via: 'Yanıt', label: 'Çalışıyor', run: () => new Promise((res) => { window.__done = res; }) }); });
    await page.waitForFunction(() => /^[2-9] sn$/.test(document.querySelector('#msgs .msg:last-child .mLiveSec')?.textContent || ''), null, { timeout: 8000 });
    const live = await page.evaluate(() => {
      const hd = document.querySelector('#msgs .msg:last-child .mHd');
      return { inName: !!hd.querySelector('.mNm .mLive'), badgeOut: hd.querySelector(':scope > .mBadge')?.textContent, badgeInName: !!hd.querySelector('.mNm .mBadge'),
        order: [...hd.children].map((c) => c.className.split(' ')[0]) };
    });
    assert.ok(live.inName, 'saniye “Class” yazısının yanında');
    assert.equal(live.badgeOut, 'Yanıt', '“Yanıt” sağda'); assert.equal(live.badgeInName, false);
    assert.deepEqual(live.order, ['mAv', 'mWho', 'mBadge', 'mMore']);
    await page.evaluate(async () => { window.__done({ text: 'Bitti.' }); await window.__p; });
    const done = await page.evaluate(() => [...document.querySelectorAll('#msgs .msg .mHd')].slice(-2).map((h) => ({ live: !!h.querySelector('.mLive'), nm: h.querySelector('.mNm .mBadge')?.textContent || null, right: h.querySelector(':scope > .mBadge')?.textContent || null })));
    assert.deepEqual(done, [{ live: false, nm: 'Komut', right: null }, { live: false, nm: null, right: 'Yanıt' }], 'Sen mesajı değişmez; bitince sayaç kalkar');
  });

  assert.deepEqual(errors, [], 'sayfa / konsol hatası olmamalı');
});
