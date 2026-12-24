/* Sohbetin görünürlüğü: uzun cevap yenilemeden sonra görünür, alçak ekranda (yan telefon) son mesaj görünür, gönderilen soru ekrana gelir,
   cevap gelmeden kapanan sayfada "Yeniden dene", bağlantı / alıntı / kod kutusu, uzun yardım kartı ve ana sayfadaki + balonu.
   Uçtan uca, gerçek tarayıcı; model TEST TAKLİDİ (dışarı çıkılmaz).
   Çalıştırma:  node --test tests/e2e/view.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/view.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const opt = { skip: !pw && 'playwright yok', timeout: 200000 };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const LONG = Array.from({ length: 110 }, (_, i) => `Paragraf ${i + 1}: bitkiler ışık enerjisini klorofille yakalar, suyu parçalar ve karbondioksitten glikoz üretir; bu sırada oksijen açığa çıkar.`).join('\n\n');
const RICH = 'Kaynak: https://ornek.example.com/a_b_c?x=1&y=2. Ayrıca [kısa bağlantı](https://ornek.example.org/yol) var.\n\n> Not: bu bir alıntıdır.\n\n```js\nconst ad = "Ali"; // tırnak\nfunction selam() { return 42; }\n```';

async function open(browser, base, { w, h, theme = 'light', zoom = 1 } = {}) {
  const ctx = await browser.newContext({ ...(phone ? pw.devices['Pixel 7'] : {}), deviceScaleFactor: 1, viewport: { width: w || (phone ? 360 : 1280), height: h || (phone ? 640 : 800) }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(([th, z]) => {
    localStorage.setItem('defter_cookie_ok_v1', '1'); localStorage.setItem('defter-install-no', String(Date.now())); localStorage.setItem('class-setup-done', '"25"'); localStorage.setItem('defter-theme', th); if (z !== 1) localStorage.setItem('class-zoom', String(z));
    if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'http://localhost:11434/v1', key: '', model: 'gemma3:1b', provider: 'ollama' } }));
  }, [theme, zoom]);
  await ctx.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.abort());
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const st = { text: 'Kısa cevap.', delay: 0, n: 0 };
  await ctx.route('http://localhost:11434/**', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (/\/models$/.test(new URL(r.request().url()).pathname)) return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: '{"data":[]}' });
    st.n++; const text = st.text; if (st.delay) await new Promise((x) => setTimeout(x, st.delay));
    return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] }) }).catch(() => {});
  });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const url = `${base}/index.html?nocoi`, ready = () => page.waitForFunction(() => window.defterApp?.createNb && window.defterJarvis?.runPlan);
  await page.goto(url); await ready();
  const newNb = async (chat) => {
    const id = await page.evaluate(async () => { await window.defterApp.createNb({ title: 'Görünüm', quiet: true }); return window.defterApp.current().id; });
    if (chat) { await page.evaluate(async ([k, c]) => { window.defterApp.goHome(); await new Promise((r) => setTimeout(r, 250)); await window.defterApp.db.set('chat:' + k, c); await window.defterApp.openNb(k); }, [id, chat]); }
    if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); await page.waitForTimeout(450); return id;
  };
  const say = async (t) => { await page.fill('#q', t); await page.press('#q', 'Enter'); };
  const idle = () => page.waitForFunction(() => !window.defterApp.busy?.() && !document.querySelector('#msgs .mLiveSec'), null, { timeout: 15000 });
  /* son mesajın görünen kısmı: kutunun üstünde, ekranın içinde ve saydam değil */
  const last = () => page.evaluate(() => {
    const m = [...document.querySelectorAll('#msgs > .msg')].at(-1), r = m.getBoundingClientRect(), c = document.querySelector('#composer').getBoundingClientRect(), s = getComputedStyle(m);
    return { text: m.innerText.slice(0, 200), shown: Math.round(Math.min(r.bottom, c.top) - Math.max(r.top, 0)), h: Math.round(r.height), op: Number(s.opacity) };
  });
  return { ctx, page, st, errs, url, ready, newNb, say, idle, last };
}
const talk = (n) => Array.from({ length: n }, (_, i) => [{ id: `q${i}`, role: 'user', at: 1000 + i * 2, text: `Soru ${i + 1}: hücre nedir?` }, { id: `a${i}`, role: 'assistant', at: 1001 + i * 2, text: `Cevap ${i + 1}: hücre canlının en küçük yapı birimidir. Zar, sitoplazma ve çekirdekten oluşur.` }]).flat();

test('Sohbetin görünürlüğü', opt, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());

  await t.test('çok uzun cevap defter yeniden açılınca da görünür', async () => {
    const A = await open(browser, base);
    await A.newNb([{ id: 'u1', role: 'user', at: 1, text: 'fotosentezi uzun uzun anlat' }, { id: 'c1', role: 'assistant', at: 2, text: LONG }]);
    await A.page.reload(); await A.ready(); if (phone) await A.page.evaluate(() => window.defterApp.setTab?.('chat')); await A.page.waitForSelector('#msgs > .msg'); await A.page.waitForTimeout(900);
    const l = await A.last(); assert.ok(l.h > (phone ? 12 * 640 : 3000), `cevap uzun (${l.h})`); assert.equal(l.op, 1, 'cevap saydam kalmaz'); assert.ok(l.shown > 100);
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('alçak ekranda defter son mesajda açılır, yeni cevap görünür; ekran dönünce sonda kalır', async () => {
    const A = await open(browser, base, phone ? { w: 740, h: 360 } : { w: 1280, h: 590 });
    await A.newNb(talk(12)); let l = await A.last(); assert.match(l.text, /Cevap 12/); assert.ok(l.shown > 20, `açılışta son mesaj görünür (${l.shown})`);
    await A.say('hücre nedir, kısaca anlat'); await A.page.waitForFunction(() => /Kısa cevap/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '')); await A.idle(); await A.page.waitForTimeout(250);
    l = await A.last(); assert.match(l.text, /Kısa cevap/); assert.ok(l.shown > 20, `yeni cevap görünür (${l.shown})`);
    await A.page.setViewportSize(phone ? { width: 360, height: 740 } : { width: 1280, height: 800 }); await A.page.waitForTimeout(400); l = await A.last(); assert.ok(l.shown > 20, `ekran değişince sonda kalır (${l.shown})`);
    await A.page.setViewportSize(phone ? { width: 740, height: 360 } : { width: 1280, height: 590 }); await A.page.waitForTimeout(400); l = await A.last(); assert.ok(l.shown > 20, `geri dönünce de (${l.shown})`);
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('yukarıda okurken gönderilen soru ve cevabı ekrana gelir; cevap akarken yukarı çıkan yerinde kalır', async () => {
    const A = await open(browser, base); await A.newNb(talk(20));
    await A.page.evaluate(() => { const b = window.defterApp.chatBox(); b.scrollTop = 0; }); await A.page.waitForTimeout(150);
    A.st.delay = 1200; await A.say('peki mitoz nedir?'); await A.page.waitForTimeout(300);
    const seen = await A.page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg.me')].at(-1).getBoundingClientRect(), c = document.querySelector('#composer').getBoundingClientRect(); return m.bottom > 0 && m.top < c.top; }); assert.ok(seen, 'soru görünüyor');
    await A.page.evaluate(() => { window.defterApp.chatBox().scrollTop = 0; }); await A.page.waitForFunction(() => /Kısa cevap/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '')); await A.idle();
    assert.ok(await A.page.evaluate(() => window.defterApp.chatBox().scrollTop) < 200, 'yukarıda okuyan aşağı çekilmez');
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('cevap gelmeden sayfa kapanırsa soru cevapsız kalmaz: "Yeniden dene" çalışır', async () => {
    const A = await open(browser, base); await A.newNb(); A.st.delay = 30000;
    await A.say('mitoz bölünme nedir?'); await A.page.waitForSelector('#msgs .mLiveSec'); await A.page.waitForTimeout(500);
    await A.page.reload(); await A.ready(); if (phone) await A.page.evaluate(() => window.defterApp.setTab?.('chat'));
    await A.page.waitForSelector('#msgs .errRetry'); assert.match((await A.last()).text, /Cevap gelmeden sayfa kapandı/);
    A.st.delay = 0; const n = A.st.n; await A.page.click('#msgs .errRetry'); await A.page.waitForFunction(() => /Kısa cevap/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '')); await A.idle();
    assert.equal(A.st.n, n + 1); assert.equal(await A.page.locator('#msgs > .msg.me').count(), 1, 'soru iki kez yazılmaz'); assert.doesNotMatch(await A.page.innerText('#msgs'), /sayfa kapandı/);
    await A.page.reload(); await A.ready(); await A.page.waitForSelector('#msgs > .msg'); assert.doesNotMatch(await A.page.innerText('#msgs'), /sayfa kapandı/, 'bitince kayıtta kalmaz');
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('cevapta bağlantı, alıntı ve kod kutusu; açık temada kod okunur', async () => {
    const A = await open(browser, base); await A.newNb([{ id: 'u1', role: 'user', at: 1, text: 'örnek ver' }, { id: 'c1', role: 'assistant', at: 2, text: RICH }]);
    const a = await A.page.$$eval('#msgs .mBd a.mdA', (x) => x.map((n) => [n.textContent, n.getAttribute('href'), n.target, n.rel]));
    assert.deepEqual(a, [['https://ornek.example.com/a_b_c?x=1&y=2', 'https://ornek.example.com/a_b_c?x=1&y=2', '_blank', 'noopener noreferrer'], ['kısa bağlantı', 'https://ornek.example.org/yol', '_blank', 'noopener noreferrer']]);
    assert.equal(await A.page.innerText('#msgs .mBd blockquote'), 'Not: bu bir alıntıdır.');
    const low = await A.page.evaluate(() => {
      const lum = (c) => { const m = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
      const bgOf = (n) => { for (let e = n; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(.*, 0\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
      return [...document.querySelectorAll('#msgs .codeBlock [class^=tk], #msgs .codeHead b')].map((n) => { const x = lum(getComputedStyle(n).color), y = lum(bgOf(n)); return [n.className || 'dil adı', Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 10) / 10]; }).filter((r) => r[1] < 4.5);
    });
    assert.deepEqual(low, [], 'karşıtlığı düşük kod yazısı yok');
    await A.page.click('#msgs .codeCopy'); await A.page.waitForFunction(() => document.querySelector('#msgs .codeCopy').textContent === 'Kopyalandı'); assert.match(await A.page.evaluate(() => navigator.clipboard.readText()), /^const ad = "Ali";/);
    assert.equal(await A.page.evaluate(() => window.defterApp.thread.current()), null, 'kopyalamak konuyu açmaz');
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });

  await t.test('quiz ve zihin haritası kartı iki temada da okunur', async () => {
    for (const theme of ['light', 'dark']) {
      const A = await open(browser, base, { theme }); const id = await A.newNb();
      await A.page.evaluate(async (nbId) => {
        const D = window.defterApp.db; window.defterApp.goHome(); await new Promise((r) => setTimeout(r, 250));
        await D.put('outputs', { id: 'o1', nbId, type: 'quiz', title: 'Hücre', at: 1, data: { title: 'Hücre', questions: [{ q: 'Enerji üreten organel hangisidir?', options: ['Ribozom', 'Mitokondri', 'Golgi', 'Koful'], answer: 1, explanation: 'ATP üretir.' }] } });
        await D.put('outputs', { id: 'o2', nbId, type: 'map', title: 'Hücre', at: 2, data: { title: 'Hücre', branches: [{ title: 'Organeller', children: ['Mitokondri enerji üretir', 'Ribozom protein üretir'] }, { title: 'Zar', children: ['Seçici geçirgen'] }] } });
        await D.set('chat:' + nbId, [{ id: 'k1', role: 'user', cmd: true, at: 1, text: 'quiz hazırla' }, { id: 'k2', role: 'assistant', kind: 'slides', outId: 'o1', at: 2, text: 'Hücre (Quiz)' }, { id: 'k3', role: 'assistant', kind: 'slides', outId: 'o2', at: 3, text: 'Hücre (Zihin haritası)' }]);
        await window.defterApp.openNb(nbId);
      }, id);
      if (phone) await A.page.evaluate(() => window.defterApp.setTab?.('chat')); await A.page.waitForSelector('#msgs .sldCard'); await A.page.waitForTimeout(500);
      const r = await A.page.evaluate(() => {
        const rgb = (c) => (c.startsWith('color(srgb') ? c.match(/[\d.]+/g).slice(0, 3).map((v) => v * 255) : c.match(/[\d.]+/g).slice(0, 3).map(Number));
        const lum = (c) => { const m = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
        const bgOf = (n) => { for (let e = n; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/^rgba\(.*, 0\)$|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
        const con = (n) => { const x = lum(getComputedStyle(n).color), y = lum(bgOf(n)); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 10) / 10; };
        const li = [...document.querySelectorAll('#msgs .sldCard ul li')].slice(0, 2).map((n) => n.getBoundingClientRect());
        return { con: [...document.querySelectorAll('#msgs .sldCard b, #msgs .sldCard li, #msgs .sldCard button')].map(con).sort((a, b) => a - b)[0], list: li.length === 2 && li[1].top >= li[0].bottom - 1 && li[0].width > 100 };
      });
      assert.ok(r.con >= 4.5, `${theme}: en düşük karşıtlık ${r.con}`); assert.ok(r.list, `${theme}: maddeler alt alta`); assert.deepEqual(A.errs, []); await A.ctx.close();
    }
  });

  await t.test('yardım kartı başından, ana sayfadaki + balonu tümüyle görünür', async () => {
    const A = await open(browser, base, phone ? { w: 360, h: 640 } : { w: 1100, h: 640 }); await A.newNb(talk(3)); await A.say('yardım'); await A.page.waitForSelector('#msgs .hpCard'); await A.page.waitForTimeout(500);
    const top = await A.page.evaluate(() => { const t = document.querySelector('#msgs .hpTabs').getBoundingClientRect(), c = document.querySelector('#composer').getBoundingClientRect(), b = window.defterApp.chatBox().getBoundingClientRect(); return { over: Math.round(t.top - b.top), under: Math.round(c.top - t.bottom) }; });
    assert.ok(top.over >= 0 && top.under >= 0, `konu düğmeleri görünür (${JSON.stringify(top)})`);
    const B = await open(browser, base, { zoom: 1.2 });
    for (const [X, w, h] of phone ? [[A, 360, 640], [A, 780, 360], [B, 360, 640], [B, 412, 732]] : [[A, 1100, 640], [A, 1280, 480], [B, 1100, 640]]) { const A = X;
      await A.page.setViewportSize({ width: w, height: h }); await A.page.evaluate(() => window.defterApp.goHome()); await A.page.waitForTimeout(350); await A.page.click('#plusBtn'); await A.page.waitForTimeout(250);
      const r = await A.page.evaluate(() => {
        const p = document.querySelector('#plusPop').getBoundingClientRect(), n = document.querySelector('.mobC')?.getBoundingClientRect(), bot = n?.height ? n.top : innerHeight, pop = document.querySelector('#plusPop');
        return { over: Math.round(p.bottom - bot), h: Math.round(p.height), scrolls: pop.scrollHeight <= pop.clientHeight + 1 || getComputedStyle(pop).overflowY === 'auto' };
      });
      assert.ok(r.over <= 0 && r.h >= 110 && r.scrolls, `${w}×${h}${X === B ? ' büyük yazı' : ''}: ${JSON.stringify(r)}`); await A.page.keyboard.press('Escape');
    }
    await B.ctx.close();
    assert.deepEqual(A.errs, []); await A.ctx.close();
  });
});
