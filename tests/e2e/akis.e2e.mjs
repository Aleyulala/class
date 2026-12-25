/* Ana sayfadaki "Yazılar", "Forum" ve "Sitelerimiz": liste gelince dolar, internet yokken saklanan liste ve sabit bağlantılar durur */
import test from 'node:test'; import assert from 'node:assert/strict';
import { pw } from './helpers.mjs'; import { open, phone, reply } from './appcmd-lib.mjs';
const opt = { skip: !pw && 'playwright yok', timeout: 90000 };
const J = (b, s = 200) => ({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });

test('Yazılar, Forum ve Sitelerimiz', opt, async (t) => {
  const { page } = await open(t, { model: () => reply('Kısa cevap.') }); let kes = false; const giden = [];
  const Y = Array.from({ length: 9 }, (_, i) => ({ blogId: i % 2 ? 'ali' : 'negron', baslik: i === 1 ? '<img src=x onerror="window.KOTU=1"> yazı' : `Yazı ${i} hakkında uzunca bir başlık`, link: i === 8 ? 'javascript:alert(1)' : `https://negronshow.blogspot.com/2026/10/${i}.html`, tarih: Date.UTC(2026, 9, 28 - i), ozet: 'Kısa özet. '.repeat(20) }));
  await page.route(/script\.google\.com\/.*format=json/, (r) => { giden.push(r.request()); return kes ? r.abort() : r.fulfill(J({ blogYazilari: Y })); });
  await page.route(/api\.github\.com\/repos\/Aleyulala\/saved\/discussions/, (r) => (kes ? r.abort() : r.fulfill(J({ message: 'API rate limit exceeded' }, 403))));
  await page.evaluate(() => { localStorage.removeItem('class-akis'); localStorage.removeItem('class-ntf-x'); }); await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#akYazi .akO>a').length === 8, null, { timeout: 15000 });

  await t.test('yazılar gelir: 8 kare, kötü adres atılır, HTML çalışmaz, "1 / 8" yazar; okuma isteği bilgi taşımaz', async () => {
    const r = await page.evaluate(() => { const o = document.querySelector('#akYazi .akO'); return { ad: [...o.children].map((e) => e.querySelector('b').textContent), h: [...o.children].every((e) => e.protocol === 'https:' && e.target === '_blank' && /noopener/.test(e.rel)), img: document.querySelectorAll('#akYazi img').length, kotu: window.KOTU, say: document.querySelector('#akYazi .akN').textContent, nokta: document.querySelectorAll('.akB [class*="dot"]').length, tasma: document.documentElement.scrollWidth - innerWidth }; });
    assert.match(r.ad[1], /^<img src=x/); assert.deepEqual([r.h, r.img, r.kotu, r.say, r.nokta, r.tasma], [true, 0, undefined, '1 / 8', 0, 0]);
    const g = giden[0]; assert.equal(g.method(), 'GET'); assert.equal(g.postData(), null); assert.equal((await g.allHeaders()).referer, undefined);
  });
  await t.test('kaydırınca sayı ilerler, sonda "8 / 8"; sıradaki kare kenardan görünür', async () => {
    const o = page.locator('#akYazi .akO'); await o.scrollIntoViewIfNeeded(); const gor = await o.evaluate((e) => { const a = e.getBoundingClientRect(); return [...e.children].filter((k) => { const r = k.getBoundingClientRect(); return r.left < a.right - 8 && r.right > a.left; }).length; }); assert.ok(gor >= 2);
    await o.evaluate((e) => e.scrollTo({ left: 99999, behavior: 'instant' })); await page.waitForTimeout(300); assert.equal(await page.locator('#akYazi .akN').textContent(), '8 / 8');
    if (!phone) { await page.locator('#akYazi .akD').nth(1).click(); await page.waitForTimeout(900); assert.equal(await page.locator('#akYazi .akN').textContent(), '1 / 8', 'sondan sonra başa döner'); }
  });
  await t.test('forum: sınır aşılsa da konu ve sabit sayfalar durur', async () => {
    const f = await page.evaluate(() => [...document.querySelectorAll('#akForum .akO>a')].map((e) => [e.querySelector('b').textContent, e.href])); assert.ok(f.length >= 6); assert.match(f[0][0], /SAVED Tartışmalarına Hoş Geldin/); assert.deepEqual(f.find((x) => x[0] === 'Yeni konu aç')?.[1], 'https://github.com/Aleyulala/saved/discussions/new/choose');
  });
  await t.test('Sitelerimiz: altı kare, iki büyük dört küçük; Class burada', async () => {
    const s = await page.evaluate(() => [...document.querySelectorAll('#akSite .akK')].map((e) => { const r = e.getBoundingClientRect(); return { ad: e.querySelector('b').textContent, en: r.width, boy: r.height, a: e.tagName === 'A' }; }));
    assert.deepEqual(s.map((x) => x.ad), ['NSONE', 'ALİ YILDIZ', 'Saved', 'Feed', 'Chat', 'Class']); assert.equal(s.filter((x) => x.a).length, 5); assert.ok(s[0].en * s[0].boy > 3 * s[2].en * s[2].boy, 'büyük kare küçüğün en az üç katı'); assert.ok(s.every((x) => x.en >= 44 && x.boy >= 44));
  });
  await t.test('internet yokken saklanan yazılar yine görünür; liste hiç yoksa bölüm gizlenir, hata yazısı çıkmaz', async () => {
    kes = true; await page.reload(); await page.waitForSelector('#akSite'); await page.waitForTimeout(400); assert.equal(await page.locator('#akYazi .akO>a').count(), 8);
    await page.evaluate(() => localStorage.removeItem('class-akis')); await page.reload(); await page.waitForSelector('#akSite'); await page.waitForTimeout(2600);
    assert.equal(await page.locator('#akYazi').isVisible(), false); assert.equal(await page.locator('#akForum').isVisible(), true); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  });
  await t.test('Class sohbetle açılırsa akış ana sayfaya gelince okunur', async () => {
    kes = false; await page.evaluate(() => localStorage.removeItem('class-akis')); await page.reload(); await page.waitForFunction(() => window.defterApp?.general); await page.evaluate(() => window.defterApp.general()); await page.waitForFunction(() => document.querySelector('#home').hidden);
    const n = giden.length; await page.waitForTimeout(2600); assert.equal(giden.length, n, 'sohbetteyken okunmaz'); await page.evaluate(() => window.defterApp.goHome()); await page.waitForFunction(() => document.querySelectorAll('#akYazi .akO>a').length === 8 && !document.querySelector('#home').hidden, null, { timeout: 8000 });
  });
});
