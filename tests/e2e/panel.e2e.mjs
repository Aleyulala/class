/* Plus paneli (docs/panel/panel-1.js): başka bir sitede tek satırla açılır; Blogger temasının kendi yorum penceresinin yerine geçer.
   Site ayrı bir adresten (başka port) sunulur; mesaj yeri Kod.gs'in bellekte çalışan hâlidir (tests/panel/yer.mjs), Google gibi yönlendirir. Hiçbir gerçek adrese istek gitmez.
   Çalıştırma:  node --test tests/e2e/panel.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/panel.e2e.mjs */
import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import fs from 'node:fs';
import { pw, serve } from './helpers.mjs'; import { apps, sunucu } from '../panel/yer.mjs';
const phone = process.env.E2E_DEVICE === 'phone', T = { skip: !pw && 'Playwright yok', timeout: 120000 };
const BAGLAM = phone ? { viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 768 } };

/* Blogger gibi bir site: koyu renkler :root'ta değil #root'ta, #Sohbet düğmesi, gizli kutuyla açılan eski pencere, tıklamayı document'ta yakalayıp başka sayfaya götüren betik.
   Temanın iki huyu daha: odak bir yazı kutusunda değilse harfler iş yapar ("h" ana sayfa, silme tuşu geri; gölge ağacın içindeki kutuyu görmez) ve yorum penceresi açıkken kaydırmayı ctxShOn sınıfıyla kilitler, yalnız tıklamada ya da kutu değişince yeniden bakar */
const TEMA = `<script>(function(D){var K=D.documentElement;function kilit(){var c=D.getElementById('forComments');K.classList.toggle('ctxShOn',!!(c&&c.checked))}['click','change','focusin'].forEach(function(t){D.addEventListener(t,kilit,true)});
D.addEventListener('keydown',function(e){var a=D.activeElement;if(a&&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable))return;if(e.key==='h')location.href='/ana.html';else if(e.key==='Backspace'){e.preventDefault();location.href='/geri.html'}else if(' mnsd'.indexOf(e.key)>=0||e.key==='Enter')e.preventDefault()},true)})(document)</script>`;
const akis = JSON.stringify({ feed: { entry: [
  { id: { $t: 'tag:blogger.com,1999:blog-1.post-501' }, published: { $t: '2026-12-06T10:00:00.000+03:00' }, content: { $t: 'eski yorum<br />ikinci satır <img src=x onerror="window.KOTU=1"> &lt;b&gt;düz&lt;/b&gt;' }, author: [{ name: { $t: 'Ayşe' }, gd$image: { src: 'javascript:window.KOTU=1' } }], link: [] },
  { id: { $t: 'tag:blogger.com,1999:blog-1.post-502' }, published: { $t: '2026-12-06T11:00:00.000+03:00' }, content: { $t: 'eskiye yanıt' }, author: [{ name: { $t: 'Can' } }], link: [{ rel: 'related', href: 'http://x.blogspot.com/feeds/77/comments/default/501?v=2' }] }] } });
const sayfa = (satir, { yazi, ek = '' }) => `<!doctype html><html class="drK" lang="tr"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Site</title>
${yazi ? '<link href="/feeds/77/comments/default" rel="alternate" title="Atom" type="application/atom+xml">' : ''}
<style>:root{--bodyB:#fff;--contentB:#fff;--bodyC:#1f1f1f;--linkC:#0b57d0}.drK #root{--bodyB:#1e1e1e;--contentB:#252526;--bodyC:#fffdfc;--linkC:#ff8a65}body{margin:0;background:#fff;font-family:Georgia}#root{min-height:190vh;background:var(--bodyB);color:var(--bodyC);padding:20px}#eski{display:none;position:fixed;inset:0;z-index:10000000;background:red}#forComments:checked~#eski{display:block}html.ctxShOn,html.ctxShOn body{overflow:hidden!important}${ek}</style></head>
<body><div id="root"><a class="ntf-sohbet-link" href="#comments">#Sohbet</a> <a id="oteki" href="/2026/12/oteki.html#comment" class="cmnt">öteki yazı</a><p>Yazı</p>
${yazi ? `<label for="forComments" class="cmBtn">Yorumlar</label><input id="forComments" type="checkbox" hidden><div id="eski">eski pencere</div><div id="iCmn" data-thread="https://www.blogger.com/comment/frame/1?po=77&amp;hl=tr&amp;parentID=9"></div>` : ''}</div>
<script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('.ntf-sohbet-link');if(a){e.preventDefault();location.href='/p/muhabbet.html'}},true)</script>${TEMA}${satir}</body></html>`;
const duzSayfa = (satir, govde) => `<!doctype html><html lang="tr"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Düz site</title><style>body{margin:0;font-family:Arial;background:#fff}</style></head><body>${govde}${satir}</body></html>`;
async function ortam({ depo = 'google', nit = '', ek = '', gecikme = 0, govde = null, sifre = '', yavas = 0 } = {}) {
  const srv = await serve(), PAN = `http://127.0.0.1:${srv.address().port}/panel/`, A = apps({ sifre }), G = await sunucu(A, { gecikme });
  const satir = `<script src="${PAN}panel-1.js"${depo === 'google' ? ` data-depo="${G.adres}"` : ''}${nit} async="async"></` + 'script>';
  const site = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (u.pathname === '/feeds/77/comments/default') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(akis); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'set-cookie': 'oturum=gizli' }); const t = govde != null ? duzSayfa(satir, govde) : sayfa(satir, { yazi: u.pathname !== '/', ek }); if (!yavas) return r.end(t); r.write(t.slice(0, -14)); setTimeout(() => r.end(t.slice(-14)), yavas); }); await new Promise((x) => site.listen(0, '127.0.0.1', x));
  const browser = await pw.chromium.launch(), E = { A, G, PAN, satir, browser, SITE: `http://127.0.0.1:${site.address().port}`, hatalar: [], disari: [] };
  E.ac = async (yol = '/', { ctx, once, bekle = true, inerken } = {}) => {
    ctx ||= await browser.newContext(BAGLAM); await ctx.route((u) => !['127.0.0.1'].includes(u.hostname), (r) => { E.disari.push(r.request().url()); r.fulfill({ status: 200, contentType: 'text/html', body: '<p>dış sayfa</p>' }); });
    if (depo !== 'google') await ctx.route('**/panel/depo.json', (r) => r.fulfill({ json: { depo: '' }, headers: { 'access-control-allow-origin': '*' } })); await once?.(ctx);
    const p = await ctx.newPage(); p.on('pageerror', (e) => E.hatalar.push(String(e.message))); await p.goto(E.SITE + yol, inerken ? { waitUntil: 'commit' } : {}); if (bekle) await p.waitForFunction(() => window.plusPanel); return p;
  };
  E.bitir = async () => { await browser.close(); await G.kapat(); for (const s of [site, srv]) { s.closeAllConnections?.(); s.close(); } }; return E;
}
const k = (p) => p.locator('plus-panel'), kutu = (p) => k(p).locator('.pu-box textarea'), acik = (p) => p.evaluate(() => !!plusPanel.kok.querySelector('dialog')?.open);
const metinler = (p) => k(p).locator('.pp-tx').allInnerTexts();
/* tuş tuş yazılır: sitenin kısayolları harfleri yutarsa burada görülür */
async function tusla(p, metin) { await kutu(p).click(); const s = metin.split('\n'); for (let i = 0; i < s.length; i++) { if (i) await kutu(p).press('Shift+Enter'); await kutu(p).pressSequentially(s[i]); } }
const gonder = (p) => k(p).getByRole('button', { name: 'Gönder', exact: true }).click(), adi = (p) => k(p).getByLabel('Adın', { exact: true });
async function yaz(p, metin, ad) { await tusla(p, metin); await gonder(p); if (ad) { await adi(p).pressSequentially(ad); await k(p).getByRole('button', { name: 'Tamam' }).click(); } }
async function adDegis(p, ad) { if (!(await adi(p).isVisible())) await k(p).getByRole('button', { name: /^Adın|^Adını/ }).click(); await adi(p).fill(''); await adi(p).pressSequentially(ad); await k(p).getByRole('button', { name: 'Tamam' }).click(); }
const cek = (p) => p.evaluate(() => { const g = plusPanel.kok.querySelector('.pu-top'), ol = (t, y) => g.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 100, clientY: y })); g.setPointerCapture = () => {}; ol('pointerdown', 130); ol('pointermove', 180); ol('pointermove', 300); ol('pointerup', 300); });
const bitti = (p) => p.waitForFunction(() => !plusPanel.kok.querySelector('.gidiyor')); /* yolda mesaj kalmadı */
const satirlar = (p) => p.evaluate(() => [...plusPanel.kok.querySelectorAll('.pu-msg')].map((m) => [m.querySelector('.pu-who b').textContent, m.querySelector('.pu-tag')?.textContent || '', m.querySelector('time').textContent, m.querySelector('.pp-tx').textContent]));

test('panel: siteye tek satırla takılır; yazılan mesaj kaydolur, başka ziyaretçi görür, HTML çalışmaz', T, async () => {
  const E = await ortam(); try {
    const p = await E.ac(); await p.click('.ntf-sohbet-link'); await k(p).getByText('Henüz mesaj yok').waitFor(); assert.equal(await acik(p), true); assert.equal(new URL(p.url()).pathname, '/', 'temanın başka sayfaya götüren dinleyicisi çalışmaz');
    await yaz(p, 'Merhaba <img src=x onerror="window.KOTU=1"> <script>window.KOTU=1</script>\nhttps://ornek.com/a?b=1, javascript:alert(1)', 'Elif<b>'); await k(p).getByText('şimdi').waitFor();
    assert.equal(await p.evaluate(() => window.KOTU), undefined); assert.equal(await k(p).locator('.pu-msg img, .pu-msg script, .pu-msg b b').count(), 0); assert.match((await metinler(p))[0], /<img src=x onerror="window\.KOTU=1"> <script>/); assert.equal(await k(p).locator('.pu-who b').innerText(), 'Elif<b>');
    const a = k(p).locator('.pp-tx a'); assert.equal(await a.count(), 1); assert.deepEqual(await a.evaluate((e) => [e.href, e.target, /noopener/.test(e.rel) && /ugc/.test(e.rel)]), ['https://ornek.com/a?b=1', '_blank', true]);
    /* Google ön isteğe cevap vermez, kurabiye ve sayfa adresi gitmez */
    assert.ok(E.G.istekler.every((i) => i.m !== 'OPTIONS' && !i.kurabiye && !i.geldigi), JSON.stringify(E.G.istekler)); const y = E.G.istekler.find((i) => i.m === 'POST'); assert.match(y.tur, /^text\/plain/); assert.equal(E.A.al({ is: 'liste', oda: 'genel' }).mesajlar.length, 1);
    /* başka ziyaretçi: görür, silemez; yanıtlar */
    const q = await E.ac('/'); await q.click('.ntf-sohbet-link'); await k(q).getByText('Merhaba').waitFor(); assert.equal(await k(q).getByRole('button', { name: 'Sil' }).count(), 0); await k(q).getByRole('button', { name: /^Yanıtla/ }).click(); await yaz(q, 'Hoş geldin', 'Mert'); await k(q).locator('.pu-reps .pu-msg:not(.gidiyor)').waitFor();
    await p.evaluate(() => { plusPanel.kapat(); plusPanel.ac(); }); await k(p).locator('.pu-reps').getByText('Hoş geldin').waitFor(); assert.equal(await k(p).locator('.pu-name small').innerText(), '2 mesaj');
    /* kendi mesajını siler; ötekinde de kalkar */
    await k(p).getByRole('button', { name: 'Sil' }).click(); await k(p).getByText('Merhaba').waitFor({ state: 'detached' }); await p.waitForTimeout(300); assert.equal(E.A.al({ is: 'liste', oda: 'genel' }).mesajlar.length, 1); await q.evaluate(() => { plusPanel.kapat(); plusPanel.ac(); }); await k(q).getByText('Merhaba').waitFor({ state: 'detached' });
    assert.deepEqual(E.hatalar, []); assert.deepEqual(E.disari, []);
  } finally { await E.bitir(); }
});

test('panel: gönderilemeyen mesaj kaybolmaz, "gönderildi" denmez, iki kez yazılmaz', T, async () => {
  const E = await ortam(); try {
    const ctx = await E.browser.newContext(BAGLAM); let p = await E.ac('/', { ctx }); await p.click('.ntf-sohbet-link'); await k(p).getByText('Henüz mesaj yok').waitFor();
    E.G.bozuk = (m) => (m === 'POST' ? 'kop' : ''); await yaz(p, 'kaybolmasın', 'Deniz'); await k(p).getByText('Mesaj yeri cevap vermedi.').waitFor(); assert.equal(await k(p).getByText('gönderilmedi').count(), 1); assert.equal(await k(p).getByText('şimdi').count(), 0); assert.equal(E.A.tablolar.size, 0);
    await p.close(); p = await E.ac('/', { ctx }); await p.click('.ntf-sohbet-link'); await k(p).getByText('kaybolmasın').waitFor(); assert.equal(await k(p).getByText('gönderilmedi').count(), 1, 'sayfa yenilense de durur');
    /* kaydoldu ama cevabı yolda kayboldu: "yeniden dene" ikinci kez yazmaz */
    E.G.bozuk = (m) => (m === 'POST' ? 'yazkop' : ''); await k(p).getByRole('button', { name: 'Yeniden dene' }).click(); await k(p).getByText('Mesaj yeri cevap vermedi.').waitFor(); E.G.bozuk = () => ''; await k(p).getByRole('button', { name: 'Yeniden dene' }).click(); await k(p).getByText('şimdi').waitFor(); assert.deepEqual(await metinler(p), ['kaybolmasın']); assert.equal(E.A.sayfa().r.length, 2);
    /* aynısı, ama kullanıcı hiçbir şey yapmadan: liste gelince kendi mesajını tanır */
    E.G.bozuk = (m) => (m === 'POST' ? 'yazkop' : ''); await yaz(p, 'ikinci'); await k(p).getByText('gönderilmedi').waitFor(); E.G.bozuk = () => ''; await p.evaluate(() => { plusPanel.kapat(); plusPanel.ac(); }); await k(p).getByText('gönderilmedi').waitFor({ state: 'detached' }); assert.deepEqual(await metinler(p), ['kaybolmasın', 'ikinci']); assert.equal(await k(p).getByRole('button', { name: 'Sil' }).count(), 2);
    /* internet gidip gelince kendiliğinden gider */
    E.G.bozuk = (m) => (m === 'POST' ? 'kop' : ''); await yaz(p, 'üçüncü'); await k(p).getByText('gönderilmedi').waitFor(); E.G.bozuk = () => ''; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await k(p).getByText('gönderilmedi').waitFor({ state: 'detached' }); assert.equal(E.A.sayfa().r.length, 4);
    /* liste alınamıyorsa söylenir, eldekiler durur */
    E.G.bozuk = () => 'html'; await p.evaluate(() => { plusPanel.kapat(); plusPanel.ac(); }); await k(p).getByText(/Mesajlar alınamadı/).waitFor(); assert.equal((await metinler(p)).length, 3); E.G.bozuk = () => ''; await k(p).getByRole('button', { name: 'Yeniden dene' }).click(); await k(p).getByText(/Mesajlar alınamadı/).waitFor({ state: 'detached' });
    /* çok hızlı yazınca sebep söylenir, yazı durur */
    E.A.saatKur(Date.now() + 18e4); /* saat sabit: sınır dakika başına, deneme dakika değişimine denk gelmesin */ for (let i = 0; i < 9; i++) { await yaz(p, 'hızlı ' + i); await bitti(p); } await k(p).getByText('Çok hızlı yazıyorsun, bir dakika bekle.').waitFor(); await k(p).getByRole('button', { name: 'Vazgeç' }).first().click(); assert.match(await kutu(p).inputValue(), /^hızlı \d$/); assert.deepEqual(E.hatalar, []);
  } finally { await E.bitir(); }
});

test('panel: Blogger temasında yorum penceresinin yerine geçer; eski yorumlar okunur', T, async () => {
  const E = await ortam(); try {
    const p = await E.ac('/2026/12/yazi.html'); await p.click('.cmBtn'); await k(p).getByText('eski yorum').waitFor(); assert.equal(await p.locator('#eski').isVisible(), false); assert.equal(await p.evaluate(() => document.getElementById('forComments').checked), true, 'tema açık sanır');
    assert.deepEqual(await metinler(p), ['eski yorum\nikinci satır <b>düz</b>', 'eskiye yanıt']); assert.equal(await p.evaluate(() => window.KOTU), undefined); assert.equal(await k(p).locator('.pu-reps .pu-msg').count(), 1); assert.equal(await k(p).locator('.pu-msg img').count(), 0); assert.equal(await k(p).getByRole('button', { name: /^Yanıtla|^Sil$/ }).count(), 0, 'eski yorumlar yalnız okunur');
    assert.equal(await k(p).getByRole('tab', { selected: true }).innerText(), 'Bu yazı'); await yaz(p, 'bu yazıya', 'Ece'); await k(p).getByText('şimdi').waitFor(); assert.equal(E.A.al({ is: 'liste', oda: new URL(E.SITE).host + '/2026/12/yazi.html' }).mesajlar.length, 1);
    await k(p).getByRole('tab', { name: 'Genel' }).click(); await k(p).getByText('Henüz mesaj yok').waitFor(); await yaz(p, 'genele'); await k(p).getByText('şimdi').waitFor(); assert.deepEqual(await metinler(p), ['genele']); await k(p).getByRole('tab', { name: 'Bu yazı' }).click(); await k(p).getByText('bu yazıya').waitFor(); assert.equal((await metinler(p)).length, 3);
    /* temanın betiği kapatıp açabilir; Esc kapatır; #Sohbet bağlantısı Genel'i açar; başka yazının bağlantısına karışılmaz */
    await p.evaluate(() => { document.getElementById('forComments').checked = false; }); await p.waitForFunction(() => !plusPanel.kok.querySelector('dialog').open); await p.evaluate(() => { document.getElementById('forComments').checked = true; }); await p.waitForFunction(() => plusPanel.kok.querySelector('dialog').open); await p.keyboard.press('Escape'); await p.waitForFunction(() => !plusPanel.kok.querySelector('dialog').open && !document.getElementById('forComments').checked);
    await p.click('.ntf-sohbet-link'); await k(p).getByText('genele').waitFor(); assert.equal(await k(p).getByRole('tab', { selected: true }).innerText(), 'Genel'); await p.keyboard.press('Escape'); await p.click('#oteki'); await p.waitForURL('**/2026/12/oteki.html#comment'); await p.waitForFunction(() => window.plusPanel && plusPanel.kok.querySelector('dialog').open);
    /* sohbet sayfasının kendisi: tek oda (Genel), eski yorumlar içinde */
    const q = await E.ac('/p/muhabbet.html'); await q.click('.ntf-sohbet-link'); await k(q).getByText('eski yorum').waitFor(); assert.equal(await k(q).getByRole('tab').count(), 0); assert.ok((await metinler(q)).includes('genele')); assert.deepEqual(E.hatalar, []);
  } finally { await E.bitir(); }
});

test('panel: sitenin tuş kısayolları panele yazarken çalışmaz; panel nasıl kapanırsa kapansın sayfa yine kayar', T, async () => {
  const E = await ortam(); try {
    const p = await E.ac('/2026/12/yazi.html'), kay = (ad) => p.waitForFunction(() => !/hidden|ctxShOn/.test(getComputedStyle(document.documentElement).overflowY + ' ' + document.documentElement.className), null, { timeout: 2000 }).catch(() => assert.fail(ad + ': sayfa kilitli kaldı')); /* pencerenin "kapandı" haberi birkaç ms sonra gelir */
    for (const [kapa, ad] of [[() => p.keyboard.press('Escape'), 'Esc'], [() => cek(p), 'aşağı çekince'], [() => k(p).getByRole('button', { name: 'Kapat' }).click(), 'X'], [async () => { await k(p).getByRole('button', { name: 'Kapat' }).focus(); await p.keyboard.press('Space'); }, 'Kapat + boşluk'], [() => p.evaluate(() => plusPanel.kok.querySelector('dialog').requestClose?.() ?? plusPanel.kapat()), 'telefonun geri hareketi']]) {
      await p.click('.cmBtn'); await kutu(p).waitFor(); await kutu(p).click(); assert.match(await p.evaluate(() => document.documentElement.className), /ctxShOn/, 'taklit tema kilitliyor'); await kapa(); await p.waitForFunction(() => !plusPanel.kok.querySelector('dialog').open, null, { timeout: 5000 }).catch(() => assert.fail(ad + ': kapanmadı')); await kay(ad);
    }
    await p.click('.cmBtn'); await tusla(p, 'hadi mms nnd'); await p.keyboard.press('Backspace'); await p.waitForTimeout(150); assert.equal(await kutu(p).inputValue(), 'hadi mms nn'); assert.equal(new URL(p.url()).pathname, '/2026/12/yazi.html');
    /* Enter: bilgisayarda gönderir, telefonda satır açar */ await p.keyboard.press('Enter'); if (phone) { await p.keyboard.type('h2'); assert.equal(await kutu(p).inputValue(), 'hadi mms nn\nh2'); await gonder(p); } await adi(p).waitFor(); await p.keyboard.type('hasan'); await p.keyboard.press('Enter'); await k(p).getByText('şimdi').waitFor(); assert.deepEqual((await satirlar(p)).at(-1).slice(0, 2), ['hasan', 'Sen']); assert.equal(await k(p).evaluate((h) => h.shadowRoot.activeElement?.getAttribute('aria-label')), 'Mesaj', 'odak kutuda kalır');
    /* panel kapalıyken site eskisi gibi */ await p.keyboard.press('Escape'); await p.keyboard.press('h'); await p.waitForURL('**/ana.html'); assert.deepEqual(E.hatalar, []);
    /* sayfa daha inerken basılırsa da açılır, sonra kilit kalmaz */
    const Y = await ortam({ yavas: 2500 }); try { const q = await Y.ac('/2026/12/yazi.html', { inerken: true }); await q.evaluate(() => document.querySelector('.cmBtn').click()); await q.waitForFunction(() => plusPanel.kok.querySelector('dialog').open); assert.equal(await q.evaluate(() => document.readyState), 'loading'); await q.waitForLoadState('load'); await q.waitForTimeout(300); assert.ok(await q.evaluate(() => plusPanel.kok.querySelector('.pu-panel').getBoundingClientRect().height > 100 && plusPanel.kok.querySelector('dialog').matches(':modal'))); await q.evaluate(() => { plusPanel.kapat(); plusPanel.ac(); plusPanel.kapat(); }); await q.waitForTimeout(100); assert.deepEqual(await q.evaluate(() => [document.documentElement.style.overflow, plusPanel.kok.querySelector('dialog').open]), ['', false]); assert.deepEqual(Y.hatalar, []); } finally { await Y.bitir(); }
  } finally { await E.bitir(); }
});

test('panel: ad, şifre ve "Yazar"; ad değişince şifre unutulur', T, async () => {
  const E = await ortam({ sifre: 'mavi-kedi-42' }); try {
    const no = (i) => String(i).padStart(32, '0'), p = await E.ac('/'), son = () => E.G.istekler.filter((i) => i.m === 'POST').length; E.A.gonder({ is: 'yaz', oda: 'genel', ad: 'Can', metin: 'ziyaretçi', no: no(1), kim: no(2) });
    await p.click('.ntf-sohbet-link'); await k(p).getByText('ziyaretçi').waitFor();
    /* vazgeçilen ad sorusu: yazı kendiliğinden gitmez */ await tusla(p, 'yarım'); await gonder(p); await adi(p).waitFor(); await p.keyboard.press('Escape'); assert.equal(await acik(p), true, 'Esc yalnız ad satırını kapatır'); await adDegis(p, 'Elif'); await p.waitForTimeout(200); assert.equal(son(), 0); assert.equal(await kutu(p).inputValue(), 'yarım');
    /* adını yazıp Tamam yerine Gönder'e basan */ await k(p).getByRole('button', { name: /^Adın/ }).click(); await adi(p).fill('Ali#mavi-kedi-42'); await gonder(p); await k(p).locator('.pu-tag', { hasText: 'Yazar' }).waitFor(); assert.deepEqual((await satirlar(p)).map((x) => x.slice(0, 2)), [['Can', ''], ['Ali', 'Yazar']]); assert.equal(await k(p).getByRole('button', { name: 'Sil' }).count(), 2, 'sahip herkesinkini silebilir'); assert.ok(!(await p.evaluate(() => plusPanel.kok.textContent + location.href)).includes('mavi-kedi'));
    /* aynı bilgisayarda başka biri */ await adDegis(p, 'Mehmet'); assert.equal(await k(p).getByRole('button', { name: 'Sil' }).count(), 1); await yaz(p, 'ben Mehmet'); await k(p).getByText('ben Mehmet').waitFor(); await bitti(p); assert.deepEqual((await satirlar(p)).at(-1).slice(0, 2), ['Mehmet', 'Sen']); assert.equal(await p.evaluate(() => JSON.stringify(localStorage).includes('mavi-kedi')), false);
    /* sahibin adı şifresiz kullanılamaz; tanınmayan şifre saklanmaz ve söylenir */ await adDegis(p, 'ALİ'); await yaz(p, 'sahte'); await k(p).getByText('Bu ad site sahibine ayrılmış. Başka bir ad yaz.').waitFor(); await k(p).getByRole('button', { name: 'Vazgeç' }).click(); await kutu(p).fill(''); await adDegis(p, 'Mehmet#eski-sifre'); await yaz(p, 'şifre yanlış'); await k(p).getByText(/şifre tanınmadı/).waitFor(); assert.equal(await p.evaluate(() => JSON.stringify(localStorage).includes('eski-sifre')), false); assert.equal((await satirlar(p)).at(-1)[1], 'Sen'); assert.deepEqual(E.hatalar, []);
  } finally { await E.bitir(); }
});

test('panel: mesajlar yazıldığı sırayla, bir kez gider; iki sekme ve oda değişimi hiçbirini kaybetmez', T, async () => {
  const E = await ortam(); try {
    const ctx = await E.browser.newContext(BAGLAM); await ctx.addInitScript(() => { if (!localStorage.getItem('plus-panel:ad')) localStorage.setItem('plus-panel:ad', '"Elif"'); }); const Y = '/2026/12/yazi.html', oda = new URL(E.SITE).host + Y, kayit = () => E.A.al({ is: 'liste', oda }).mesajlar.map((m) => m.metin), yenile = (p) => p.evaluate(() => { plusPanel.kapat(); return plusPanel.ac(); });
    const p = await E.ac(Y, { ctx }); await p.click('.cmBtn'); await k(p).getByText('eski yorum').waitFor();
    /* ilk mesaj yolda oyalanır */ let ilk = true; E.G.bozuk = (m) => (m === 'POST' && ilk ? ((ilk = false), 'gec') : ''); await yaz(p, 'bir'); await yaz(p, 'iki'); assert.deepEqual((await metinler(p)).slice(-2), ['bir', 'iki']);
    /* cevap gelmeden odadan çıkıp dönülür: "gönderilmedi" denmez */ await k(p).getByRole('tab', { name: 'Genel' }).click(); await k(p).getByText('Henüz mesaj yok').waitFor(); await k(p).getByRole('tab', { name: 'Bu yazı' }).click(); await k(p).getByText('bir', { exact: true }).waitFor(); assert.equal(await k(p).getByText('gönderilmedi').count(), 0); await bitti(p); assert.deepEqual(kayit(), ['bir', 'iki']); assert.deepEqual((await metinler(p)).slice(-2), ['bir', 'iki']);
    /* internet yokken yazılan üç mesaj, gelince aynı sırayla */ E.G.bozuk = (m) => (m === 'POST' ? 'kop' : ''); for (const x of ['üç', 'dört', 'beş']) await yaz(p, x); await k(p).getByText('gönderilmedi').nth(2).waitFor(); E.G.bozuk = () => ''; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await bitti(p); assert.equal(await k(p).getByText('gönderilmedi').count(), 0); assert.deepEqual(kayit(), ['bir', 'iki', 'üç', 'dört', 'beş']);
    /* ikinci sekme, birincinin bekleyen mesajını ve silme hakkını ezmez */
    const q = await E.ac(Y, { ctx }); await q.click('.cmBtn'); await k(q).getByText('beş').waitFor(); E.G.bozuk = (m) => (m === 'POST' ? 'kop' : ''); await yaz(p, 'A bekliyor'); await k(p).getByText('gönderilmedi').waitFor(); E.G.bozuk = () => ''; await yaz(q, 'B yazdı'); await k(q).getByText('B yazdı').waitFor(); await bitti(q); await p.reload(); await p.waitForFunction(() => window.plusPanel); await p.click('.cmBtn'); await k(p).getByText('A bekliyor').waitFor(); await k(p).getByText('B yazdı').waitFor(); assert.equal(await k(p).getByRole('button', { name: 'Sil' }).count(), 6, 'ikisinin de yazdıkları silinebilir');
    /* cevabı kaybolan mesajdan vazgeçip aynısını yeniden gönderen: tek kayıt, silinebilir */ await k(p).getByRole('button', { name: 'Vazgeç' }).click(); assert.equal(await kutu(p).inputValue(), 'A bekliyor'); E.G.bozuk = (m) => (m === 'POST' ? 'yazkop' : ''); await gonder(p); await k(p).getByText('gönderilmedi').waitFor(); await k(p).getByRole('button', { name: 'Vazgeç' }).click(); E.G.bozuk = () => ''; await gonder(p); await bitti(p); await yenile(p); assert.equal(kayit().filter((x) => x === 'A bekliyor').length, 1); assert.equal((await metinler(p)).filter((x) => x === 'A bekliyor').length, 1); assert.equal(await k(p).getByRole('button', { name: 'Sil' }).count(), 7); assert.equal(await p.evaluate(() => Object.keys(localStorage).filter((x) => /bekleyen/.test(x)).length), 0);
    /* silme düşerse mesaj kendi odasında geri gelir, başkasında görünmez */ E.G.bozuk = (m) => (m === 'POST' ? 'geckop' : ''); await k(p).getByRole('button', { name: 'Sil' }).first().click(); await k(p).getByRole('tab', { name: 'Genel' }).click(); await p.waitForTimeout(1700); assert.equal((await metinler(p)).length, 0); assert.deepEqual(E.hatalar, []);
  } finally { await E.bitir(); }
});

test('panel: düşmanca ya da bozuk içerik paneli durdurmaz; gidilecek site her zaman görünür; cevap vermeyen Blogger bekletmez', T, async () => {
  const E = await ortam(); try {
    const koy = (oda, x) => { E.A.gonder({ is: 'yaz', oda, ad: 'a', metin: 'başlat', no: '0'.repeat(32), kim: '1'.repeat(32) }); E.A.sayfa().r.push([new Date(), oda, '', '', '', JSON.stringify({ oda, ad: 'B', no: 'x', ust: '', ...x })]); }, oda = new URL(E.SITE).host + '/2026/12/yazi.html';
    koy(oda, { id: 'z1', z: 1e300, metin: 'bozuk tarih' }); koy(oda, { id: 'z2', z: Date.now() + 36e5, metin: 'ileri saat' }); koy(oda, { id: 'z3', z: Date.now() - 6e4, metin: 'https://accounts.google.com\u2215giris\u2215aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@evil.example/x https://accounts.google.com.giris-dogrulama-sayfasi-guvenli-baglanti.evil.example/giris https://tr.wikipedia.org/wiki/T%C3%BCrkiye' });
    const p = await E.ac('/2026/12/yazi.html', { once: (c) => c.route('**/feeds/**', () => {}) }); await p.click('.cmBtn'); await k(p).getByText('bozuk tarih').waitFor({ timeout: 5000 }); assert.equal((await satirlar(p)).find((x) => x[3] === 'ileri saat')[2], 'şimdi'); await yaz(p, 'beklemeden', 'Elif'); await k(p).getByText('beklemeden').waitFor(); await bitti(p);
    const b = await k(p).locator('.pp-tx a').evaluateAll((l) => l.map((a) => [a.textContent, a.hostname])); assert.equal(b.length, 3); for (const [yazi, ev] of b) assert.ok(yazi.startsWith('https://' + ev + '/'), yazi + ' → ' + ev); assert.deepEqual(E.hatalar, []);
    /* mesaj yerinin adresi gelmiyorsa eski yorumlar yine okunur */ const F = await ortam({ depo: '' }); try { const q = await F.ac('/2026/12/yazi.html', { bekle: true, once: (c) => c.route('**/panel/depo.json', () => {}) }); await q.click('.cmBtn'); await k(q).getByText('eskiye yanıt').waitFor({ timeout: 5000 }); } finally { await F.bitir(); }
  } finally { await E.bitir(); }
});

test('panel: eski tarayıcı — sığar, zemini var; pencere açamıyorsa sitenin kendi yorum penceresi çalışır', T, async () => {
  const eski = (c) => c.route(/\/panel\/(panel-1\.js|plusui-1\.css)$/, async (r) => { const y = await r.fetch(); r.fulfill({ response: y, body: (await y.text()).replaceAll('dvh', 'zvh').replaceAll('color-mix(', 'xmix(') }); });
  const E = await ortam(); try {
    const p = await E.ac('/', { once: eski }); await p.click('.ntf-sohbet-link'); await k(p).getByText('Henüz mesaj yok').waitFor(); await p.waitForTimeout(320);
    const o = await p.evaluate(() => { const q = (s) => plusPanel.kok.querySelector(s), b = (s) => q(s).getBoundingClientRect(), z = (s) => getComputedStyle(q(s)).backgroundColor; return { ust: b('.pu-panel').top, alt: innerHeight - b('.pu-box').bottom, zemin: [z('.pu-box'), z('.pu-send'), z('.pu-ib')] }; }); assert.ok(o.ust >= 0 && o.alt >= 4 && o.alt <= 24, JSON.stringify(o)); assert.ok(o.zemin.slice(0, 2).every((x) => !/, 0\)$|transparent/.test(x)), JSON.stringify(o)); assert.deepEqual(E.hatalar, []);
    const q = await E.ac('/2026/12/yazi.html', { bekle: false, once: (c) => c.addInitScript(() => { delete HTMLDialogElement.prototype.showModal; }) }); await q.waitForLoadState('networkidle'); assert.equal(await q.evaluate(() => typeof window.plusPanel), 'undefined'); await q.click('.cmBtn'); await q.locator('#eski').waitFor(); assert.deepEqual(E.hatalar, []);
  } finally { await E.bitir(); }
});

test('panel: mesaj yeri bağlı değilken Google’ın kutusu panelin içinde açılır, olmayan yerde yazılabiliyormuş gibi yapılmaz', T, async () => {
  const E = await ortam({ depo: '' }); try {
    let p = await E.ac('/2026/12/yazi.html'); await p.click('.cmBtn'); await k(p).getByText('eski yorum').waitFor(); assert.equal(await kutu(p).isVisible(), false);
    await k(p).getByRole('button', { name: 'Yorum yaz' }).click(); assert.equal(await k(p).locator('iframe').getAttribute('src'), 'https://www.blogger.com/comment/frame/1?po=77&hl=tr'); assert.ok(await k(p).locator('iframe').isVisible()); await k(p).getByRole('button', { name: 'Mesajlara dön' }).click(); await k(p).getByText('eski yorum').waitFor(); assert.equal(await k(p).locator('iframe').count(), 0);
    assert.equal(await k(p).getByRole('tab').count(), 0, 'Genel oda yazılamıyorsa gösterilmez'); await p.keyboard.press('Escape');
    /* #Sohbet düğmesi panelde boş bir oda açmaz: temanın bugünkü davranışı sürer (sohbet sayfasına gider), o sayfada panel Google'ın kutusuyla açılır */
    await p.click('.ntf-sohbet-link'); await p.waitForURL('**/p/muhabbet.html'); await p.waitForFunction(() => window.plusPanel); await p.click('.ntf-sohbet-link'); await k(p).getByRole('button', { name: 'Yorum yaz' }).waitFor(); assert.equal(new URL(p.url()).pathname, '/p/muhabbet.html');
    p = await E.ac('/'); await p.waitForTimeout(400); await p.click('.ntf-sohbet-link'); await p.waitForURL('**/p/muhabbet.html'); assert.equal(E.G.istekler.length, 0);
    /* siteye bilerek konmuş düğme açılır ve neden yazılamadığını söyler */
    p = await E.ac('/'); await p.evaluate(() => plusPanel.ac()); await k(p).getByText('Burada şimdilik yazılamıyor: mesaj yeri bağlanmadı.').waitFor(); assert.equal(await kutu(p).isVisible(), false);
    /* adres dosyası alınamadıysa "bağlanmadı" denmez */
    p = await E.ac('/', { once: (x) => x.route('**/panel/depo.json', (r) => r.abort()) }); await p.evaluate(() => plusPanel.ac()); await k(p).getByText(/Mesajlar alınamadı/).waitFor(); assert.equal(await k(p).getByText('bağlanmadı').count(), 0);
  } finally { await E.bitir(); }
});

test('panel: sitenin stili paneli, panel de siteyi bozamaz; renk ve yazı tipi siteden gelir', T, async () => {
  const olc = (p) => p.evaluate(() => { const q = (s) => plusPanel.kok.querySelector(s), c = (s, ...x) => x.map((n) => getComputedStyle(q(s))[n]), r = (s) => { const b = q(s).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }; return { panel: r('.pu-panel'), kutu: r('.pu-box'), liste: r('.pu-list'), stil: [...c('.pu-panel', 'color', 'backgroundColor', 'letterSpacing', 'borderTopWidth'), ...c('.pu-name b', 'fontSize', 'color', 'textTransform'), ...c('.pu-ib', 'width', 'display')] }; });
  const dusman = 'body>*{display:none!important}#root{display:block!important}*{letter-spacing:4px!important;text-transform:uppercase!important}div:not(#root),section,button,header,textarea,dialog{color:lime!important;border:7px solid red!important;transform:rotate(3deg);width:50px!important}plus-panel{opacity:0!important;filter:blur(9px)!important;font-size:60px!important}';
  const sonuc = []; for (const ek of ['', dusman]) { const E = await ortam({ ek }); try {
    const p = await E.ac('/'), once = await p.evaluate(() => [...document.querySelectorAll('#root,#root *')].map((e) => JSON.stringify(e.getBoundingClientRect())).join()); await p.evaluate(() => plusPanel.ac()); await k(p).getByText('Henüz mesaj yok').waitFor(); await p.waitForTimeout(350); sonuc.push(await olc(p));
    if (!ek) { assert.deepEqual(sonuc[0].stil.slice(0, 2), ['rgb(255, 253, 252)', 'rgb(37, 37, 38)'], 'koyu renk #root’tan gelir'); assert.match(await p.evaluate(() => getComputedStyle(plusPanel.kok.querySelector('dialog')).fontFamily), /Georgia/); assert.equal(await p.evaluate(() => getComputedStyle(plusPanel.kok.querySelector('dialog')).getPropertyValue('--pu-ac')), '#ff8a65');
      await p.evaluate(() => document.documentElement.classList.remove('drK')); await p.waitForFunction(() => getComputedStyle(plusPanel.kok.querySelector('.pu-panel')).backgroundColor === 'rgb(255, 255, 255)'); }
    await p.keyboard.press('Escape'); await p.waitForFunction(() => !plusPanel.kok.querySelector('dialog').open); if (!ek) await p.evaluate(() => document.documentElement.classList.add('drK')); assert.equal(await p.evaluate(() => [...document.querySelectorAll('#root,#root *')].map((e) => JSON.stringify(e.getBoundingClientRect())).join()), once); assert.equal(await p.evaluate(() => document.querySelectorAll('plus-panel').length), 1);
  } finally { await E.bitir(); } }
  assert.deepEqual(sonuc[1], sonuc[0]);
});

test('panel: her ekrana sığar; klavye açılınca kutu klavyenin üstünde kalır', T, async () => {
  const E = await ortam(); try {
    for (let i = 0; i < 12; i++) { E.A.saatKur(Date.now() - (20 - i) * 6e4); E.A.gonder({ is: 'yaz', oda: 'genel', ad: 'Uzun isimli bir ziyaretçi burada ' + i, metin: i % 3 ? 'kısa mesaj' : 'https://cok-uzun-adres.example.com/' + 'a'.repeat(120) + ' ' + 'uzun mesaj '.repeat(20), no: String(i).padStart(32, '0'), kim: String(i).padStart(32, 'd') }); } E.A.saatKur(null);
    const boylar = phone ? [[360, 760], [320, 568], [796, 360], [932, 430]] : [[1366, 768], [1024, 600]]; const p = await E.ac('/');
    for (const [w, h] of boylar) {
      await p.setViewportSize({ width: w, height: h }); await p.click('.ntf-sohbet-link'); await k(p).getByText('kısa mesaj').first().waitFor(); await p.waitForTimeout(320);
      const o = await p.evaluate(() => { const q = (s) => plusPanel.kok.querySelector(s), b = (s) => q(s).getBoundingClientRect(), l = q('.pu-list'); return { tasma: [l.scrollWidth - l.clientWidth, document.documentElement.scrollWidth - innerWidth], alt: innerHeight - b('.pu-box').bottom, ust: b('.pu-panel').top, liste: l.clientHeight, dipte: l.scrollHeight - l.scrollTop - l.clientHeight, dar: [...plusPanel.kok.querySelectorAll('.pu-panel button')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.width < 34 || r.height < 34).length }; });
      const ad = `${w}×${h} ${JSON.stringify(o)}`; assert.ok(o.tasma.every((x) => x <= 0), ad); assert.ok(o.alt >= 4 && o.alt <= 24, ad); assert.ok(o.ust >= 0, ad); assert.ok(o.liste >= (h < 450 ? 200 : 300), ad); assert.ok(o.dipte <= 2, 'en son mesaj görünür ' + ad); assert.equal(o.dar, 0, ad); await p.keyboard.press('Escape');
    }
    if (phone) { /* tarayıcının klavye açılınca bildirdiği küçülme taklit edilir */
      const q = await (async () => { const c = await p.context().browser().newContext(BAGLAM); await c.addInitScript(() => { const v = new EventTarget(); Object.assign(v, { height: 760, width: 360, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: v }); }); return E.ac('/', { ctx: c }); })();
      await q.click('.ntf-sohbet-link'); await k(q).getByText('kısa mesaj').first().waitFor(); await q.evaluate(() => { visualViewport.height = 420; visualViewport.dispatchEvent(new Event('resize')); }); await q.waitForTimeout(100);
      const o = await q.evaluate(() => { const b = (s) => plusPanel.kok.querySelector(s).getBoundingClientRect(); return [b('.pu-panel').top, b('.pu-box').bottom]; }); assert.ok(o[0] >= 0 && o[1] <= 420, JSON.stringify(o)); await q.evaluate(() => { visualViewport.height = 760; visualViewport.dispatchEvent(new Event('resize')); }); await q.waitForTimeout(100); assert.ok(await q.evaluate(() => plusPanel.kok.querySelector('.pu-box').getBoundingClientRect().bottom) > 700);
      /* tutamaçtan aşağı çekince kapanır */
      await cek(q); await q.waitForFunction(() => !plusPanel.kok.querySelector('dialog').open);
    }
    assert.deepEqual(E.hatalar, []);
  } finally { await E.bitir(); }
});

test('panel: köşe düğmesi alttaki menüyü ve yazı kutusunu kapatmaz; mesaj yeri yoksa hiç çıkmaz', T, async () => {
  const uzun = '<main style="padding:20px">' + '<p>Satır</p>'.repeat(80) + '</main>', menu = '<nav id="alt" style="position:fixed;left:0;right:0;bottom:0;height:62px;background:#eee"><button>Ana</button></nav>';
  const uygulama = '<div style="display:flex;flex-direction:column;height:100dvh"><div style="flex:1;overflow:auto">' + '<p><button>Kart</button></p>'.repeat(60) + '</div><form style="display:flex;padding:10px;gap:8px"><textarea style="flex:1;height:70px"></textarea><button type="button" style="width:60px">Gönder</button></form></div>';
  const ikiSira = uygulama.replace(/<form[\s\S]*<\/form>/, '<form style="margin:0 14px 66px;padding:14px;border:1px solid"><textarea style="display:block;width:60%;height:24px"></textarea><div style="display:flex;justify-content:space-between;margin-top:26px"><button type="button">+</button><button type="button">Gönder</button></div></form><nav style="position:fixed;left:0;right:0;bottom:0;height:52px;background:#eee"><button>Ana</button></nav>'); /* Class'ın kutusu: yazı üstte, düğmeler altta, arası boş */
  const olc = (p) => p.evaluate(() => { const f = plusPanel.kok.querySelector('.pp-fab').getBoundingClientRect(), kes = [...document.querySelectorAll('#alt,form')].some((e) => { const r = e.getBoundingClientRect(); return r.width && r.top < f.bottom && r.bottom > f.top && r.left < f.right && r.right > f.left; }); return { alt: Math.round(innerHeight - f.bottom), kes, en: f.width }; });
  for (const [ad, govde, en, cok] of [['boş sayfa', uzun, 18, 18], ['alt menü', uzun + menu, 70, 80], ['yazı kutulu uygulama', uygulama, 60, 110], ['iki sıralı yazı kutusu', ikiSira, 150, 230]]) {
    const E = await ortam({ govde }); try {
      const p = await E.ac('/'); await k(p).getByRole('button', { name: 'Sohbet' }).waitFor(); await p.waitForTimeout(1100); let o = await olc(p); assert.ok(!o.kes && o.en === 56 && o.alt >= en && o.alt <= cok, ad + ' ' + JSON.stringify(o));
      if (ad === 'alt menü') { await p.evaluate(() => { document.getElementById('alt').style.display = 'none'; scrollTo(0, 300); }); await p.waitForTimeout(700); o = await olc(p); assert.equal(o.alt, 18, 'menü gidince iner'); }
      await k(p).getByRole('button', { name: 'Sohbet' }).click(); await k(p).getByText('Henüz mesaj yok').waitFor(); assert.equal(await k(p).locator('.pp-fab').isVisible(), false); assert.deepEqual(E.hatalar, []);
    } finally { await E.bitir(); }
  }
  { /* Blogger teması: yorum düğmesi olan sayfada köşe düğmesi yok, ana sayfada (orada #Sohbet yalnız dönen şeritte) var */ const E = await ortam(); try { const p = await E.ac('/'); await k(p).locator('.pp-fab').waitFor(); await k(p).locator('.pp-fab').click(); await k(p).getByText('Henüz mesaj yok').waitFor(); const q = await E.ac('/2026/12/yazi.html'); await q.waitForTimeout(700); assert.equal(await k(q).locator('.pp-fab').isVisible(), false); } finally { await E.bitir(); } }
  const E = await ortam({ govde: uzun, depo: '', nit: ' data-dugme="evet"' }); try { const p = await E.ac('/'); await p.waitForTimeout(600); assert.equal(await k(p).locator('.pp-fab').isVisible(), false); } finally { await E.bitir(); }
});

test('panel: içeride basıp dışarıda bırakmak kapatmaz, dışarı dokunmak kapatır; kapanınca odak köşe düğmesinde', T, async () => {
  const E = await ortam({ govde: '<main style="padding:20px"><p>Yazı</p><button id="x">Başka</button></main>' }); try {
    const p = await E.ac('/'), fab = k(p).locator('.pp-fab'), kutu = k(p).locator('.pu-box textarea'), acik = () => p.evaluate(() => plusPanel.kok.querySelector('dialog').open), odak = () => p.evaluate(() => plusPanel.kok.activeElement?.className || document.activeElement.id || document.activeElement.tagName);
    await fab.click(); await kutu.waitFor(); await kutu.fill('yarım kalan yazı'); const b = await kutu.boundingBox(), dis = [b.x + 40, 6];
    await p.mouse.move(b.x + 60, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(...dis, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(350); assert.equal(await acik(), true, 'yazı seçerken kapanmaz'); assert.equal(await kutu.inputValue(), 'yarım kalan yazı');
    if (phone) await p.touchscreen.tap(...dis); else await p.mouse.click(...dis); await fab.waitFor(); assert.equal(await acik(), false, 'dışarı dokununca kapanır'); assert.match(await odak(), /pp-fab/);
    await p.keyboard.press('Enter'); await kutu.waitFor(); assert.equal(await acik(), true, 'odak düğmede: Enter yeniden açar'); assert.equal(await kutu.inputValue(), 'yarım kalan yazı'); await p.keyboard.press('Escape'); await fab.waitFor(); assert.match(await odak(), /pp-fab/);
    await p.focus('#x'); await p.evaluate(() => plusPanel.ac()); await kutu.waitFor(); await p.keyboard.press('Escape'); await fab.waitFor(); await p.waitForTimeout(150); assert.equal(await odak(), 'x', 'başka yerden açıldıysa odak oraya döner'); assert.deepEqual(E.hatalar, []);
  } finally { await E.bitir(); }
});

test('panel: Google Script sayfasında çalışır (iç içe çerçeve; saklama alanı ve pano kapalı)', T, async () => {
  /* Gerçek düzen: script.google.com/…/exec → sandbox'lı çerçeve (…googleusercontent.com/userCodeAppPanel) → onun içinde document.write ile yazılan çerçeve. Adresler burada farklı sitelerle taklit edilir. */
  const E = await ortam({ govde: '' }); const IC = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); const html = duzSayfa(`<script>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('kapalı','SecurityError')}})</script>` + E.satir, '<base target="_top"><h1>Feed</h1>' + '<p>Satır</p>'.repeat(40)); r.end(`<!doctype html><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%;display:block}</style><iframe id="userHtmlFrame"></iframe><script>var d=document.getElementById('userHtmlFrame').contentWindow.document;d.open();d.write(${JSON.stringify(html).replace(/<\//g, '<\\/')});d.close()</script>`); }); await new Promise((x) => IC.listen(0, 'localhost', x));
  const DIS = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style><iframe sandbox="allow-downloads allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation" src="http://localhost:${IC.address().port}/userCodeAppPanel"></iframe>`); }); await new Promise((x) => DIS.listen(0, '127.0.0.1', x));
  try {
    const p = await (await E.browser.newContext(BAGLAM)).newPage(), hata = []; p.on('pageerror', (e) => hata.push(e.message)); const ac = async () => { await p.goto(`http://127.0.0.1:${DIS.address().port}/exec`); for (let i = 0; i < 100 && p.frames().length < 3; i++) await p.waitForTimeout(50); const f = p.frames()[2]; await f.waitForFunction(() => window.plusPanel); await k(f).getByRole('button', { name: 'Sohbet' }).click(); return f; };
    let f = await ac(); assert.equal(await f.evaluate(() => { try { return typeof localStorage; } catch (e) { return e.name; } }), 'SecurityError'); await k(f).getByText('Henüz mesaj yok').waitFor();
    await yaz(f, 'Google Script sayfasından', 'Elif'); await k(f).getByText('şimdi').waitFor(); await yaz(f, 'ikinci'); await k(f).locator('.pu-msg:not(.gidiyor)').nth(1).waitFor(); assert.equal(await k(f).getByLabel('Adın', { exact: true }).isVisible(), false, 'ad ikinci kez sorulmaz'); assert.deepEqual(E.A.al({ is: 'liste', oda: 'genel' }).mesajlar.map((m) => [m.ad, m.metin]), [['Elif', 'Google Script sayfasından'], ['Elif', 'ikinci']]);
    const kop = k(f).getByRole('button', { name: 'Kopyala' }).first(), once = await kop.innerHTML(); await kop.click(); await f.waitForFunction((x) => { const r = plusPanel.kok; return r.querySelector('[aria-label=Kopyala]').innerHTML !== x || /Kopyalanamadı/.test(r.querySelector('.pp-durum').textContent); }, once);
    await k(f).getByRole('button', { name: 'Sil' }).last().click(); await k(f).getByText('ikinci').waitFor({ state: 'detached' }); for (let i = 0; i < 40 && E.A.al({ is: 'liste', oda: 'genel' }).mesajlar.length > 1; i++) await p.waitForTimeout(50); assert.equal(E.A.al({ is: 'liste', oda: 'genel' }).mesajlar.length, 1, 'yazan kendi mesajını silebilir');
    const o = await f.evaluate(() => { const b = plusPanel.kok.querySelector('.pu-panel').getBoundingClientRect(); return [b.left, b.top, innerWidth - b.right, innerHeight - b.bottom].map(Math.round); }); assert.ok(o.every((x) => x >= 0), JSON.stringify(o)); await k(f).getByRole('button', { name: 'Kapat' }).click(); await k(f).getByRole('button', { name: 'Sohbet' }).waitFor();
    f = await ac(); await k(f).getByText('Google Script sayfasından').waitFor(); assert.deepEqual(hata, []); assert.ok(E.G.istekler.every((i) => i.m !== 'OPTIONS'));
  } finally { for (const s of [IC, DIS]) { s.closeAllConnections?.(); s.close(); } await E.bitir(); }
});

test('panel sayfası: deneme, kod kopyalama, adres sınama ve siteye takılacak satır', T, async () => {
  const srv = await serve(), browser = await pw.chromium.launch(), U = `http://127.0.0.1:${srv.address().port}/panel/`; try {
    const ctx = await browser.newContext({ ...BAGLAM, permissions: ['clipboard-read', 'clipboard-write'] }), p = await ctx.newPage(), hata = []; p.on('pageerror', (e) => hata.push(e.message)); const ADR = 'https://script.google.com/macros/s/AKfycb' + 'x'.repeat(40) + '/exec'; let cevap = { tamam: true, ad: 'Plus Sohbet', surum: 1 }; const istenen = []; await ctx.route('https://script.google.com/**', (r) => { istenen.push(r.request().url()); r.fulfill({ json: cevap, headers: { 'access-control-allow-origin': '*' } }); });
    await p.goto(U); await p.waitForFunction(() => window.plusPanel); await p.getByRole('button', { name: 'Paneli dene' }).click(); await k(p).getByText('Deneme: mesajlar yalnız bu tarayıcıda durur').waitFor(); await yaz(p, 'deneme mesajı', 'Ali'); await k(p).getByText('şimdi').waitFor(); await p.reload(); await p.waitForFunction(() => window.plusPanel); await k(p).getByRole('button', { name: 'Sohbet' }).click(); await k(p).getByText('deneme mesajı').waitFor(); await k(p).getByRole('button', { name: 'Sil' }).click(); await k(p).getByText('Henüz mesaj yok').waitFor(); await k(p).getByRole('button', { name: 'Kapat' }).click();
    await p.click('#kodAl'); await p.getByText('Kopyalandı').waitFor(); assert.equal((await p.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, ''), fs.readFileSync(new URL('../../docs/panel/Kod.gs', import.meta.url), 'utf8'));
    assert.equal(await p.innerText('#satir'), '<script src="https://aleyulala.github.io/class/docs/panel/panel-1.js" async="async"></script>'); await p.fill('#adres', 'https://kotu.site/exec'); await p.click('#dene'); await p.getByText(/ile bitmeli/).waitFor(); cevap = { ad: 'başka' }; await p.fill('#adres', ADR); await p.click('#dene'); await p.getByText(/Cevap gelmedi/).waitFor(); cevap = { ad: 'Plus Sohbet', tablo: false }; await p.click('#dene'); await p.getByText(/tabloyu açamıyor/).waitFor(); assert.ok(!(await p.innerText('#satir')).includes('data-depo'), 'tabloya izin verilmemişse "çalışıyor" denmez'); cevap = { ad: 'Plus Sohbet' }; await p.click('#dene'); await p.getByText(/Çalışıyor\. Aşağıdaki/).waitFor(); assert.equal(await p.innerText('#satir'), `<script src="https://aleyulala.github.io/class/docs/panel/panel-1.js" data-depo="${ADR}" async="async"></script>`);
    assert.ok(istenen.length && istenen.every((u) => u.endsWith('/exec?is=dene')), istenen.join());
    /* adres ortak dosyadaysa satıra yazılmaz: adres değişince siteler tek tek düzeltilmez */ await ctx.route('**/panel/depo.json', (r) => r.fulfill({ json: { depo: ADR } })); cevap = { ad: 'Plus Sohbet', tablo: true }; await p.reload(); await p.fill('#adres', ADR); await p.click('#dene'); await p.getByText(/zaten bağlı/).waitFor(); assert.ok(!(await p.innerText('#satir')).includes('data-depo'));
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(hata, []);
  } finally { await browser.close(); srv.closeAllConnections?.(); srv.close(); }
});
