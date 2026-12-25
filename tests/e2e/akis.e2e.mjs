/* Ana sayfadaki "Yazılar", "Konu dışı", "Forum" ve "Sitelerimiz": liste gelince dolar, internet yokken saklanan liste ve sabit bağlantılar durur */
import test from 'node:test'; import assert from 'node:assert/strict';
import { pw } from './helpers.mjs'; import { open, phone, reply } from './appcmd-lib.mjs';
const opt = { skip: !pw && 'playwright yok', timeout: 90000 };
const KAP = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/';
const J = (b, s = 200) => ({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });

test('Yazılar, Forum ve Sitelerimiz', opt, async (t) => {
  const { page } = await open(t, { model: () => reply('Kısa cevap.') }); let kes = false; const giden = [];
  const Y = Array.from({ length: 9 }, (_, i) => ({ blogId: i % 2 ? 'ali' : 'negron', baslik: i === 1 ? '<img src=x onerror="window.KOTU=1"> yazı' : `Yazı ${i} hakkında uzunca bir başlık`, link: i === 8 ? 'javascript:alert(1)' : `https://negronshow.blogspot.com/2026/10/${i}.html`, tarih: Date.UTC(2026, 9, 28 - i), ozet: 'Kısa özet. '.repeat(20), etiketler: ['bilim'], resim: i === 2 ? 'https://kotu.example/izle.gif' : i === 3 ? KAP + 'yok/w640-h360-c/x.jpg' : KAP + i + '/w640-h360-c/k.jpg' })).concat(Array.from({ length: 3 }, (_, i) => ({ blogId: 'ali', baslik: 'Öneri ' + i, link: `https://aleyulala.blogspot.com/2026/10/o${i}.html`, tarih: Date.UTC(2026, 8, 3 - i), ozet: 'Özet', etiketler: ['öneri'], resim: KAP + 'o/w640-h360-c/k.jpg' })));
  await page.route(/script\.google\.com\/.*format=json/, (r) => { giden.push(r.request()); return kes ? r.abort() : r.fulfill(J({ blogYazilari: Y })); });
  const resim = []; await page.route((u) => /googleusercontent|kotu\.example/.test(u.hostname), (r) => { resim.push(r.request()); return kes || /\/yok\//.test(r.request().url()) ? r.abort() : r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'cross-origin-resource-policy': 'cross-origin' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#c33"/></svg>' }); });
  await page.route(/api\.github\.com\/repos\/Aleyulala\/saved\/discussions/, (r) => (kes === 'yazi' ? r.fulfill(J([{ title: 'Yeni konu', html_url: 'https://github.com/Aleyulala/saved/discussions/9', comments: 0, created_at: '2026-11-06T20:11:59Z' }])) : kes ? r.abort() : r.fulfill(J({ message: 'API rate limit exceeded' }, 403))));
  await page.evaluate(() => { localStorage.removeItem('class-akis'); localStorage.removeItem('class-ntf-x'); }); await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#akYazi .akO>a').length === 8, null, { timeout: 15000 });

  await t.test('yazılar gelir: 8 kare, kötü adres atılır, HTML çalışmaz, "1 / 8" yazar; okuma isteği bilgi taşımaz', async () => {
    const r = await page.evaluate(() => { const o = document.querySelector('#akYazi .akO'); return { ad: [...o.children].map((e) => e.querySelector('b').textContent), h: [...o.children].every((e) => e.protocol === 'https:' && e.target === '_blank' && /noopener/.test(e.rel)), img: [...document.querySelectorAll('.akB img')].every((i) => new URL(i.src).host === 'blogger.googleusercontent.com' && i.parentNode.className === 'akR'), kotu: window.KOTU, say: document.querySelector('#akYazi .akN').textContent, nokta: document.querySelectorAll('.akB [class*="dot"]').length, tasma: document.documentElement.scrollWidth - innerWidth }; });
    assert.match(r.ad[1], /^<img src=x/); assert.deepEqual([r.h, r.img, r.kotu, r.say, r.nokta, r.tasma], [true, true, undefined, '1 / 8', 0, 0]);
    const g = giden[0]; assert.equal(g.method(), 'GET'); assert.equal(g.postData(), null); assert.equal((await g.allHeaders()).referer, undefined);
  });
  await t.test('yazı kartı: kapak 16:9 ve bütün, üstünde hiçbir şey yok; gelmeyen ya da başka yerden gösterilen resmin yerinde çizim durur; "Konu dışı" ayrı raf', async () => {
    for (const s of ['#akYazi', '#akDisi']) for (let i = 0, n = await page.locator(s + ' .akP').count(); i < n; i++) await page.locator(s + ' .akP').nth(i).scrollIntoViewIfNeeded(); await page.waitForFunction(() => document.querySelectorAll('#akYazi .akP.yok').length === 2 && [...document.querySelectorAll('.akB img')].every((i) => i.complete && i.naturalWidth));
    const r = await page.evaluate(async () => { const q = (s) => [...document.querySelectorAll(s)], o = {}; for (const id of ['akYazi', 'akDisi']) { const L = q('#' + id + ' .akP'); o[id] = []; for (const a of L) { a.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); await new Promise((z) => requestAnimationFrame(() => requestAnimationFrame(z))); const k = a.querySelector('.akR'), i = k.firstChild, c = k.getBoundingClientRect(), b = a.getBoundingClientRect(), t = a.querySelector('b').getBoundingClientRect(); o[id].push([Math.abs(c.width / c.height - 16 / 9) < .02, c.left - b.left < 1.5 && b.right - c.right < 1.5 && c.top - b.top < 1.5, i ? getComputedStyle(i).objectFit : getComputedStyle(k, '::after').maskImage.slice(0, 9), t.top >= c.bottom, [[4, 4], [c.width - 4, 4], [c.width / 2, c.height / 2], [4, c.height - 4], [c.width - 4, c.height - 4]].every(([x, y]) => { const e = document.elementFromPoint(c.left + x, c.top + y); return e === k || e === i; }), a.scrollWidth <= a.clientWidth + 1, getComputedStyle(a).borderTopLeftRadius].join()); } } return { ...o, disi: q('#akDisi b').map((e) => e.textContent).join(), et: q('#akDisi .akE').map((e) => e.textContent).join(), say: document.querySelector('#akDisi .akN').textContent }; });
    const TAM = 'true,true,contain,true,true,true,4px', CZ = 'true,true,url("data,true,true,true,4px'; assert.deepEqual(r.akYazi, [TAM, TAM, CZ, CZ, TAM, TAM, TAM, TAM]); assert.deepEqual(r.akDisi, [TAM, TAM, TAM]); assert.deepEqual([r.disi, r.et, r.say.slice(-3)], ['Öneri 0,Öneri 1,Öneri 2', 'öneri,öneri,öneri', '/ 3']);
    const K = resim.filter((q) => /\/[kx]\.jpg$/.test(q.url())); assert.ok(K.length >= 8 && K.every((q) => q.url().startsWith(KAP) && /\/w640-rw\//.test(q.url())), 'kırpılmamış boyut'); assert.equal(resim.filter((q) => /kotu/.test(q.url())).length, 0, 'yalnız Blogger'); assert.equal((await K[0].allHeaders()).referer, undefined); await page.evaluate(() => document.querySelector('#akYazi .akO').scrollTo({ left: 0, behavior: 'instant' }));
  });
  await t.test('eski sürümün sakladığı resimsiz liste bekletmeden gösterilir ve hemen yenilenir', async () => {
    const n = giden.length; await page.evaluate(() => localStorage.setItem('class-akis', JSON.stringify({ t: Date.now(), y: [{ ad: 'Eski kayıt', alt: 'NSONE', href: 'https://negronshow.blogspot.com/e' }], f: [] }))); await page.reload(); await page.waitForFunction(() => document.querySelector('#akYazi .akP.yok b')?.textContent === 'Eski kayıt'); await page.waitForFunction(() => document.querySelectorAll('#akYazi .akP').length === 8 && document.querySelectorAll('#akDisi .akP').length === 3, null, { timeout: 15000 }); assert.equal(giden.length, n + 1); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('class-akis')).b), 2);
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
  await t.test('eski biçimdeki liste, yazılar gelmeden yeni diye damgalanmaz (yalnız forum cevap verirse)', async () => {
    kes = 'yazi'; await page.evaluate(() => localStorage.setItem('class-akis', JSON.stringify({ t: Date.now(), y: [{ ad: 'Eski kayıt', alt: 'NSONE', href: 'https://negronshow.blogspot.com/e' }], f: [] }))); await page.reload();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('class-akis')).f.length > 0, null, { timeout: 15000 }); const v = await page.evaluate(() => JSON.parse(localStorage.getItem('class-akis'))); assert.notEqual(v.b, 2); assert.ok(Date.now() - v.t > 40 * 6e4, 'bir saat beklemez'); assert.equal(v.y[0].ad, 'Eski kayıt'); kes = false;
  });
  await t.test('Class sohbetle açılırsa akış ana sayfaya gelince okunur', async () => {
    kes = false; await page.evaluate(() => localStorage.removeItem('class-akis')); await page.reload(); await page.waitForFunction(() => window.defterApp?.general); await page.evaluate(() => window.defterApp.general()); await page.waitForFunction(() => document.querySelector('#home').hidden);
    const n = giden.length; await page.waitForTimeout(2600); assert.equal(giden.length, n, 'sohbetteyken okunmaz'); await page.evaluate(() => window.defterApp.goHome()); await page.waitForFunction(() => document.querySelectorAll('#akYazi .akO>a').length === 8 && !document.querySelector('#home').hidden, null, { timeout: 8000 });
  });
});
