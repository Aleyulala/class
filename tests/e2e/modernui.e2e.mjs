/* Kaynaklar / Kaynak ekle / Notlar / sohbet kutusu: Apple tasarım ilkeleriyle yenilenen görünümün bozulmadığını denetler.
   Çalıştırma:  node --test tests/e2e/modernui.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/modernui.e2e.mjs
   - Telefonda "Kaynak ekle" alttan açılan sayfa (ekranın altına yapışık, tam genişlik); bilgisayarda ortada pencere
   - "Ekle" düğmesi kutu boşken sönük, yazı yazılınca belirgin (iki renk farklı)
   - Gönder düğmesi yazı yazılınca belirginleşir
   - Notlar listesinde notun ilk satırlarından kısa önizleme (madde işaretleri temizlenmiş)
   - Sohbette _eğik_ ve *eğik* yazı eğik; dosya_adi_v2.txt gibi sözcük içindeki alt çizgi dokunulmaz
   - Seçim işaretleri yuvarlak, en az 22 px; kaynak satırları en az 52 px (dokunma hedefi)
   - “Tümünü seç” işareti satırlardaki işaretlerle aynı dikey hizada */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

test('modern görünüm: kaynak ekle sayfası, düğme durumları, not önizlemesi, eğik yazı', async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.route('**/api/**', (r) => r.abort());
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`);
  await page.waitForFunction(() => window.defterApp?.createNb && window.defterSrcAdd);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Biyoloji' }));
  await page.waitForSelector('#srcDlg[open]');
  const colors = (sel) => page.evaluate((s) => { const b = getComputedStyle(document.querySelector(s)); return `${b.backgroundColor} / ${b.color}`; }, sel);

  await t.test('Kaynak ekle: telefonda alttan sayfa, bilgisayarda ortada pencere', async () => {
    /* açılış kayması bitsin (telefonda alttan kayarak gelir) */
    await page.waitForFunction(() => !document.getElementById('srcDlg').getAnimations({ subtree: true }).length && !document.getElementById('srcDlg').getAnimations().length, null, { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(100);
    const g = await page.evaluate(() => { const d = document.getElementById('srcDlg'); const r = d.getBoundingClientRect(); return { sheet: d.classList.contains('cSheet'), bottomGap: Math.round(innerHeight - r.bottom), w: Math.round(r.width), vw: innerWidth, grip: !!d.querySelector('.cGrip') && getComputedStyle(d.querySelector('.cGrip')).display !== 'none' }; });
    if (phone) {
      assert.equal(g.sheet, true, 'telefonda alttan sayfa');
      assert.ok(Math.abs(g.bottomGap) <= 1, `ekranın altına yapışık (boşluk ${g.bottomGap})`);
      assert.ok(g.w >= g.vw - 1, 'tam genişlik'); assert.equal(g.grip, true, 'tutamaç görünür');
    } else {
      assert.equal(g.sheet, false, 'bilgisayarda alttan sayfa değil');
      assert.ok(g.bottomGap > 40 && g.w < g.vw - 200, 'ortada pencere');
    }
  });

  await t.test('"Ekle" kutu boşken sönük, yazınca belirgin', async () => {
    await page.fill('#srcOmni', ''); await page.waitForTimeout(250);
    const empty = await colors('#srcOmniGo');
    await page.fill('#srcOmni', '10.1038/nature12373'); await page.waitForTimeout(250);
    const full = await colors('#srcOmniGo');
    assert.notEqual(empty, full, `boş: ${empty} · dolu: ${full}`);
    await page.fill('#srcOmni', '');
    await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  });

  await t.test('kaynak satırları ve yuvarlak seçim işaretleri', async () => {
    await page.evaluate(async () => {
      const A = window.defterApp;
      await A.addSource('Klorofil ve ışık soğurma', 'Klorofil a ve b farklı dalga boylarını soğurur. '.repeat(20), 'Metin');
      await A.addSource('Hücre biyolojisi.pdf', 'Hücre zarı, sitoplazma ve çekirdek. '.repeat(20), 'PDF');
    });
    if (phone) await page.evaluate(() => window.defterApp.setTab('sources'));
    await page.waitForSelector('#srcList li');
    const m = await page.evaluate(() => { const li = document.querySelector('#srcList li'); const c = li.querySelector('input.chk'); const cs = getComputedStyle(c); return { h: li.getBoundingClientRect().height, cw: c.getBoundingClientRect().width, radius: cs.borderRadius }; });
    assert.ok(m.h >= 52, `satır yüksekliği ${m.h}`);
    assert.ok(m.cw >= 22, `seçim işareti ${m.cw}px`); assert.equal(m.radius, '50%');
    /* “Tümünü seç” işareti satırlardaki işaretlerle aynı dikey hizada (kullanıcı kayması gördü: telefonda 11, PC'de 5 px) */
    await page.waitForSelector('#panelSources .selall:not([hidden])');
    const al = await page.evaluate(() => { const cx = (e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }; return { all: cx(document.querySelector('#panelSources .selall input.chk')), rows: [...document.querySelectorAll('#srcList li input.chk')].map(cx) }; });
    for (const x of al.rows) assert.ok(Math.abs(al.all - x) <= 1, `Tümünü seç işareti ${al.all.toFixed(1)} px, satır işareti ${x.toFixed(1)} px`);
  });

  await t.test('notlarda kısa önizleme', async () => {
    await page.evaluate(() => window.defterApp.saveNote('Yapılacaklar', '- Klorofil konusunu tekrar et\n- Hücre zarı şemasını çiz'));
    await page.waitForFunction(() => [...document.querySelectorAll('#outList li.isNote')].some((li) => /Klorofil konusunu tekrar et · Hücre zarı şemasını çiz/.test(li.textContent)));
    const txt = await page.evaluate(() => [...document.querySelectorAll('#outList li.isNote')].map((li) => li.textContent).join('\n'));
    assert.doesNotMatch(txt, /- Klorofil/, 'madde işareti önizlemeye girmez');
  });

  await t.test('sohbet: eğik yazı ve belirginleşen Gönder', async () => {
    if (phone) await page.evaluate(() => window.defterApp.setTab('chat'));
    await page.evaluate(() => window.defterApp.say('Not: _Yerel sunucu bağlı değil._ Dosya adı dosya_adi_v2.txt kalır; *vurgu* eğik; **kalın** kalın.'));
    const ital = await page.evaluate(() => [...document.querySelectorAll('#msgs .mBd i')].map((x) => x.textContent));
    assert.deepEqual(ital, ['Yerel sunucu bağlı değil.', 'vurgu']);
    assert.match(await page.evaluate(() => [...document.querySelectorAll('#msgs .mBd')].pop().textContent), /dosya_adi_v2\.txt/);
    await page.fill('#q', ''); await page.waitForTimeout(250);
    const idle = await colors('#send');
    await page.fill('#q', 'fotosentez nedir?'); await page.waitForTimeout(250);
    const ready = await colors('#send');
    assert.notEqual(idle, ready, `boş: ${idle} · yazınca: ${ready}`);
    assert.ok(await page.evaluate(() => document.getElementById('q').placeholder.length <= 32), 'yer tutucu telefona sığacak kadar kısa');
  });

  await t.test('sayfa hatası yok', () => { assert.deepEqual(errs, []); });
});
