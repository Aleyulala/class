/* Sohbetteki Ayarlar (dişli düğmesi yok, adım adım kart) ve Flash (SWF) oynatıcı — uçtan uca, gerçek tarayıcı.
   Çalıştırma:  node --test tests/e2e/flash-settings.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/flash-settings.e2e.mjs
   Flash oynatıcı Ruffle'ı jsDelivr'dan indirir. Testte ağ yoktur: istek önce bilerek düşürülür (dürüst hata kartı + "Tekrar dene"),
   sonra RUFFLE_DIR klasöründeki yerel kopyaya (npm pack @ruffle-rs/ruffle@0.8.0) yönlendirilir. Klasör yoksa oynatma adımları atlanır. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pw, serve, appContext } from './helpers.mjs';
import { makeSwf } from './fixtures/swf.mjs';
import { RUFFLE_BASE } from '../../docs/flash.js';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const RDIR = process.env.RUFFLE_DIR || '/tmp/claude-0/-home-user/cc95c8d0-32fe-5324-a0b2-b0b85e55bb62/scratchpad/rufflepkg/package';
const haveRuffle = existsSync(`${RDIR}/ruffle.js`);

test('Ayarlar sohbette ve Flash oynatıcı', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  let ruffleMode = 'fail'; const ruffleHits = [];
  await ctx.route(`${RUFFLE_BASE}**`, (r) => {
    const f = new URL(r.request().url()).pathname.split('/').pop(); ruffleHits.push(f);
    if (ruffleMode === 'fail' || !existsSync(`${RDIR}/${f}`)) return r.abort('failed');
    r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' }, body: readFileSync(`${RDIR}/${f}`) });
  });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/^http:\/\/(localhost|127\.0\.0\.1):(11434|1234)\//, (r) => r.abort('failed'));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS|Access-Control|net::ERR|\/api\/|ruffle/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterSettings);

  const say = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const title = (sel) => page.evaluate((s) => [...document.querySelectorAll(`${s} .ccTitle`)].at(-1)?.textContent || '', sel);
  const waitTitle = (sel, re) => page.waitForFunction(([s, src]) => new RegExp(src).test([...document.querySelectorAll(`${s} .ccTitle`)].at(-1)?.textContent || ''), [sel, re.source], { timeout: 15000 });
  const opts = (sel) => page.$$eval(`${sel} .ccOpt b`, (a) => a.map((b) => b.firstChild.textContent.trim()));
  const doneLines = (sel) => page.$$eval(`${sel} .ccDone li`, (a) => a.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  const who = (sel) => page.evaluate((s) => [...document.querySelectorAll(`${s} .ccWho`)].at(-1)?.textContent || '', sel);
  const lastMsg = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
  const shot = async (name, sel) => { if (!SHOTS) return; await page.waitForTimeout(300); const c = page.locator(sel).last(); await c.scrollIntoViewIfNeeded().catch(() => {}); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'tel' : 'pc'}.png` }); };

  await t.test('Ayarlar düğmesi yok; "ayarlar" defter açık değilken de sohbette açılır', async () => {
    assert.equal(await page.locator('#gearBtn').count(), 0, 'dişli (Ayarlar) düğmesi kalktı');
    assert.equal(await page.locator('#setDlg').count(), 0, 'Ayarlar penceresi yok');
    assert.equal(await page.locator('#themeBtn').count(), 1, 'tema düğmesi üst çubukta kaldı');
    assert.equal(await page.evaluate(() => !!window.defterApp.current()), false, 'ana sayfadayız');
    await page.evaluate(() => window.defterSettings.open()); /* arama / çekmece / klavye (m) / Jarvis aynı yolu kullanır */
    await waitTitle('.ccSet', /^Ayarlar · hangisini değiştirelim\?$/);
    assert.ok(await page.evaluate(() => !!window.defterApp.current()), 'son defter (yoksa yeni defter) açıldı');
    assert.deepEqual(await opts('.ccSet'), ['Görünüm', 'Yapay zekâ motoru', 'Sohbet', 'Veri ve yedek', 'Hakkında ve cihaz', 'Ayarları özetle']);
    await shot('ayar-1-menu', '.ccSet');
    await page.locator('.ccSet .ccBtns button', { hasText: 'Bitti' }).click();
    await page.waitForFunction(() => !document.querySelector('.ccSet'));
    assert.match(await lastMsg(), /Ayarlar · değişiklik yapılmadı/);
  });

  await t.test('adım adım: Görünüm → Tema → Açık (dokunarak), ✓ satırı, sonra yazıyla', async () => {
    await say('ayarlar');
    await waitTitle('.ccSet', /hangisini değiştirelim/);
    await page.locator('.ccSet .ccOpt', { hasText: 'Görünüm' }).click();
    await waitTitle('.ccSet', /^Görünüm$/);
    const look = await opts('.ccSet');
    assert.deepEqual(look.slice(0, 2), ['Tema', 'Yazı ve arayüz boyutu']); assert.equal(look.at(-1), 'Geri');
    assert.ok(look.includes('Animasyonlar') && look.includes('Ayna (sağdan sola)'), look.join(','));
    assert.match(await page.locator('.ccSet .ccOpt', { hasText: 'Tema' }).first().innerText(), /şu an: Koyu/);
    await say('tema');
    await waitTitle('.ccSet', /^Tema$/);
    assert.match(await page.locator('.ccSet .ccOpt.on b').innerText(), /^Koyu/, 'şu anki değer işaretli');
    await page.locator('.ccSet .ccOpt', { hasText: 'Açık' }).click();
    await waitTitle('.ccSet', /^Görünüm$/);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'light');
    assert.equal(await page.evaluate(() => localStorage.getItem('defter-theme')), 'light');
    assert.deepEqual(await doneLines('.ccSet'), ['Tema: Açık']);
    assert.match(await who('.ccSet'), /Tema → Açık/);
    await shot('ayar-2-gorunum', '.ccSet');
    /* yazıyla: kısa cümle doğrudan uygular */
    await say('yazı boyutu büyük');
    await page.waitForFunction(() => localStorage.getItem('class-zoom') === '1.1');
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--uiZoom').trim()), '1.1');
    await say('animasyonları kapat');
    await page.waitForFunction(() => document.documentElement.classList.contains('noMotion'));
    await say('koyu tema');
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark');
    assert.deepEqual(await doneLines('.ccSet'), ['Tema: Açık', 'Yazı ve arayüz boyutu: Büyük', 'Animasyonlar: Kapalı', 'Tema: Koyu']);
    await say('animasyonlar açık');
    await page.waitForFunction(() => !document.documentElement.classList.contains('noMotion'));
  });

  await t.test('Sohbet bölümü: sayı yazarak sıcaklık, en uzun cevap; geri', async () => {
    await say('sohbet');
    await waitTitle('.ccSet', /^Sohbet$/);
    await say('yaratıcılık');
    await waitTitle('.ccSet', /^Yaratıcılık \(sıcaklık\)$/);
    await say('0,4');
    await waitTitle('.ccSet', /^Sohbet$/);
    assert.equal(await page.evaluate(() => window.defterApp.CFG.temperature), 0.4);
    await say('cevap uzunluğu 1500');
    await page.waitForFunction(() => window.defterApp.CFG.maxTokens === 1500);
    assert.match(await page.locator('.ccSet .ccOpt', { hasText: 'En uzun cevap' }).innerText(), /şu an: 1500 token/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));
    assert.equal(saved.temperature, 0.4); assert.equal(saved.maxTokens, 1500);
    await say('geri');
    await waitTitle('.ccSet', /hangisini değiştirelim/);
  });

  await t.test('Veri ve yedek: yedek indirilir; "tüm verileri sil" önce onay sorar, vazgeçince silinmez', async () => {
    await say('veri ve yedek');
    await waitTitle('.ccSet', /^Veri ve yedek$/);
    const dl = page.waitForEvent('download');
    await page.locator('.ccSet .ccOpt', { hasText: 'Yedeği indir' }).click();
    const d = await dl;
    assert.match(d.suggestedFilename(), /^class-yedek-\d{4}-\d\d-\d\d\.json$/);
    const o = JSON.parse(readFileSync(await d.path(), 'utf8'));
    assert.equal(o.app, 'Class'); assert.ok(Array.isArray(o.notebooks) && o.notebooks.length >= 1);
    await page.waitForFunction(() => /Yedek indirildi/.test([...document.querySelectorAll('.ccSet .ccWho')].at(-1)?.textContent || ''));
    await say('depolama durumu');
    await page.waitForFunction(() => /Bu cihazda: .* Yer: /.test([...document.querySelectorAll('.ccSet .ccWho')].at(-1)?.textContent || ''));
    const nbs = await page.evaluate(() => window.defterApp.notebooks().length);
    await say('tüm verileri sil');
    await waitTitle('.ccSet', /^Tüm veriler silinsin mi\?$/);
    assert.deepEqual(await opts('.ccSet'), ['Önce yedeği indir', 'Evet, hepsini sil', 'Vazgeç']);
    assert.equal(await page.locator('.ccSet .ccBtns button').count(), 0, 'bu adımda "Bitti" yok; karar açıkça verilir');
    await shot('ayar-3-sil-onay', '.ccSet');
    await say('vazgeç');
    await waitTitle('.ccSet', /^Veri ve yedek$/);
    assert.match(await who('.ccSet'), /Silinmedi/);
    assert.equal(await page.evaluate(() => window.defterApp.notebooks().length), nbs, 'hiçbir şey silinmedi');
  });

  await t.test('Hakkında: sürüm; "bitti" kartı kalıcı mesaja çevirir', async () => {
    await say('hakkında');
    await waitTitle('.ccSet', /^Hakkında ve cihaz$/);
    const ver = JSON.parse(readFileSync(new URL('../../version.json', import.meta.url), 'utf8')).version;
    assert.match(await page.locator('.ccSet .ccOpt', { hasText: 'Sürüm' }).innerText(), new RegExp(`Class ${ver.replace(/\./g, '\\.')}`));
    await say('sürüm');
    await page.waitForFunction(() => /kaynaklarınla çalışan not defteri/.test([...document.querySelectorAll('.ccSet .ccWho')].at(-1)?.textContent || ''));
    await say('bitti');
    await page.waitForFunction(() => !document.querySelector('.ccSet'));
    const m = await lastMsg();
    assert.match(m, /Ayarlar kaydedildi · 7 değişiklik/);
    assert.match(m, /Tema: Koyu/); assert.match(m, /Yaratıcılık \(sıcaklık\): 0,4/); assert.match(m, /Veri ve yedek: Yedeği indir/);
    await page.reload(); await page.waitForFunction(() => window.defterApp?.CFG);
    assert.equal(await page.evaluate(() => window.defterApp.CFG.temperature), 0.4, 'yenileyince ayar kalır');
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--uiZoom').trim()), '1.1');
  });

  await t.test('bölüm doğrudan: "görünüm ayarları"; kart açıkken sohbet cümlesi ayar sanılmaz', async () => {
    await page.evaluate(() => window.defterApp.openNb(window.defterApp.notebooks()[0].id)); await page.waitForTimeout(300);
    if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
    await say('görünüm ayarları');
    await waitTitle('.ccSet', /^Görünüm$/);
    const before = await doneLines('.ccSet');
    await say('bu yazı hakkında ne düşünüyorsun');
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => localStorage.getItem('class-zoom')), '1.1', 'yazı boyutu değişmedi');
    assert.deepEqual(await doneLines('.ccSet'), before);
    await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.defterModels?.close?.(); });
  });

  await t.test('başka kart açan ayar (Model seç): Ayarlar kartı biter, cevaplar model listesine gider', async () => {
    await say('yapay zeka ayarları');
    await waitTitle('.ccSet', /^Yapay zekâ motoru$/);
    assert.deepEqual(await opts('.ccSet'), ['Model seç', 'Bilgisayarındaki sunucu', 'Class sunucusu', 'Demo kipi (model yok)', 'Geri']);
    await say('model seç');
    await page.waitForFunction(() => !document.querySelector('.ccSet') && window.defterModels?.isOpen?.());
    const m = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].map((x) => x.innerText).filter((x) => /Model seçimi açıldı/.test(x)).at(-1) || '');
    assert.match(m, /Yapay zekâ motoru: Model seç/); assert.match(m, /“ayarlar” yazınca bu kart yeniden açılır/);
    await page.evaluate(() => window.defterModels.close());
  });

  await t.test('Flash: "flash oynat" kaynak sorar (dosya / adres)', async () => {
    await say('flash oynat');
    await waitTitle('.ccFlash', /^Hangi Flash dosyasını oynatayım\?$/);
    assert.deepEqual(await opts('.ccFlash'), ['Dosya seç (.swf)', 'Adres yaz']);
    await shot('flash-1-kaynak', '.ccFlash');
    await say('vazgeç');
    await page.waitForFunction(() => !document.querySelector('.ccFlash'));
  });

  await t.test('Flash: SWF olmayan dosya dürüstçe reddedilir', async () => {
    await page.setInputFiles('#chatFile', { name: 'sahte.swf', mimeType: 'application/x-shockwave-flash', buffer: Buffer.from('%PDF-1.4 bu bir swf değil') });
    await page.press('#q', 'Enter');
    await page.waitForFunction(() => /bir Flash \(SWF\) dosyası değil/.test(document.querySelector('.ccFlash .ccNeed')?.textContent || ''));
    assert.equal(ruffleHits.length, 0, 'oynatıcı boşuna indirilmedi');
    await say('vazgeç');
    await page.waitForFunction(() => !document.querySelector('.ccFlash'));
  });

  await t.test('Flash: oynatıcı indirilemezse dürüst kart; "tekrar dene" ile oynar', async (st) => {
    await page.setInputFiles('#chatFile', { name: 'turuncu.swf', mimeType: 'application/x-shockwave-flash', buffer: makeSwf({ w: 400, h: 300, fps: 24, frames: 2, bg: [255, 102, 0] }) });
    assert.match(await page.locator('#attList').innerText().catch(() => ''), /Flash \(SWF\)/);
    await page.press('#q', 'Enter');
    await waitTitle('.ccFlash', /^Flash oynatıcı indirilemedi$/);
    assert.match(await page.locator('.ccFlash .ccTip').last().innerText(), /indirilemedi \(internet yok ya da adres engellenmiş\)/);
    assert.deepEqual(await opts('.ccFlash'), ['Tekrar dene', 'Kapat']);
    assert.match(await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg.user, #msgs > .msg')].map((m) => m.innerText).join('\n')), /turuncu\.swf/, 'dosya kullanıcı mesajında ek olarak durur');
    await shot('flash-2-hata', '.ccFlash');
    if (!haveRuffle) { st.skip(`Ruffle yerel kopyası yok (${RDIR}); oynatma adımları denenmedi`); return; }
    ruffleMode = 'local';
    await say('tekrar dene');
    await page.waitForFunction(() => document.querySelector('.ccFlash .flPlayer')?.ruffle?.().metadata, null, { timeout: 60000 });
    await waitTitle('.ccFlash', /^Oynatılıyor: turuncu\.swf$/);
    assert.ok(ruffleHits.includes('ruffle.js') && ruffleHits.some((f) => f.endsWith('.wasm')), ruffleHits.join(','));
    const md = await page.evaluate(() => document.querySelector('.ccFlash .flPlayer').ruffle().metadata);
    assert.equal(md.width, 400); assert.equal(md.height, 300); assert.equal(md.frameRate, 24); assert.equal(md.isActionScript3, false);
    assert.match(await page.locator('.ccFlash .flInfo').innerText(), /^SWF 10 · 400×300 · 24 kare\/sn · 2 kare · ActionScript 1\/2 · /);
    assert.deepEqual(await opts('.ccFlash'), ['Duraklat', 'Sesi kapat', 'Tam ekran', 'Baştan başlat', 'Kapat']);
    /* sahne gerçekten çizildi mi: ortadaki piksel SWF'nin arka plan rengi (#ff6600) */
    await page.waitForTimeout(1200);
    const box = await page.locator('.ccFlash .flStage').boundingBox();
    assert.ok(Math.abs(box.width / box.height - 4 / 3) < 0.02, `oran 4:3 (${box.width}×${box.height})`);
    const png = await page.screenshot({ clip: { x: box.x + box.width / 2 - 4, y: box.y + box.height / 2 - 4, width: 8, height: 8 } });
    const px = await page.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return [...g.getImageData(4, 4, 1, 1).data]; }, png.toString('base64'));
    assert.ok(Math.abs(px[0] - 255) <= 3 && Math.abs(px[1] - 102) <= 3 && px[2] <= 3, 'orta piksel ' + px);
    await shot('flash-3-oynuyor', '.ccFlash');
    /* sohbet yeniden çizilince oynatıcı ölmez */
    await page.evaluate(() => window.defterApp.say('ara mesaj', 'Class'));
    await page.waitForTimeout(2200);
    assert.deepEqual(await page.evaluate(() => { const pl = document.querySelector('.ccFlash .flPlayer'); return [pl?.isConnected, pl?.ruffle().isPlaying, !!pl?.ruffle().metadata]; }), [true, true, true]);
    await say('duraklat');
    await page.waitForFunction(() => document.querySelector('.ccFlash .flPlayer')?.ruffle().isPlaying === false);
    assert.equal((await opts('.ccFlash'))[0], 'Devam et');
    await say('devam et');
    await page.waitForFunction(() => document.querySelector('.ccFlash .flPlayer')?.ruffle().isPlaying === true);
    await say('sesi kapat');
    await page.waitForFunction(() => document.querySelector('.ccFlash .flPlayer')?.ruffle().volume === 0);
    assert.equal((await opts('.ccFlash'))[1], 'Sesi aç');
    assert.equal(await page.locator('.ccFlash .ccDone li').count(), 0, 'oynatıcı düğmeleri ✓ satırı eklemez');
    await say('kapat');
    await page.waitForFunction(() => !document.querySelector('.flPlayer') && !document.querySelector('.ccFlash'));
    /* kart yerinde (ara mesajın üstünde) kalıcı mesaja döner */
    const m = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].map((x) => x.innerText).find((x) => /Flash oynatıcı kapandı/.test(x)) || '');
    assert.match(m, /Flash oynatıcı kapandı · turuncu\.swf/); assert.match(m, /SWF 10 · 400×300/); assert.match(m, /sohbetteki \.swf ekine dokun/);
  });

  await t.test('sayfa hatası yok', () => { assert.deepEqual(errs, []); });
});
