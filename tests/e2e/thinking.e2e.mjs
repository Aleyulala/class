/* "Düşünüyor…" takılması — uçtan uca, gerçek tarayıcı, sahte OpenAI uyumlu sağlayıcı (yerel küçük sunucu, gerçek akış).
   Senaryolar: normal cevap; yalnız düşünce + sınır doldu (dürüst açıklama, sahte "Tamam." yok); <think> etiketi gizlenir;
   hiç yanıt yok (sayaç ilerler, gecikme notu, sınırda durdurulur ve nedeni yazılır); yarıda kalan yanıt; asistan kapalıyken düz sohbet.
   Bekleme sınırları test için kısaltılır (window.CLASS_IDLE). Çalıştırma: node --test tests/e2e/thinking.e2e.mjs  (telefon: E2E_DEVICE=phone) */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const ch = (delta, fin = null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: fin }] })}\n\n`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* sahte sağlayıcı: her istekte o anki senaryoyu akıtır (parça parça, gerçek zamanlı) */
function provider() {
  const st = { sc: 'normal', hits: 0, open: new Set() };
  const srv = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS).end(); return; }
    if (req.url.endsWith('/models')) { res.writeHead(200, { ...CORS, 'content-type': 'application/json' }).end('{"data":[{"id":"reasoner"}]}'); return; }
    let body = ''; for await (const c of req) body += c;
    st.hits++; st.open.add(res); res.on('close', () => st.open.delete(res));
    let closed = false; res.on('close', () => { closed = true; });
    const send = (s) => { if (!closed) res.write(s); };
    if (st.sc === 'hang') return; /* başlık bile gönderilmez */
    res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream' });
    if (st.sc === 'normal') { send(ch({ role: 'assistant', content: 'Merhaba! ' })); await wait(80); send(ch({ content: 'Nasıl yardımcı olabilirim?' }, 'stop')); }
    else if (st.sc === 'reasonLen') { /* yalnız düşünce, sonra sınır doldu */
      send(ch({ role: 'assistant', reasoning: 'Kullanıcı merhaba dedi. ' }));
      for (let i = 0; i < 16 && !closed; i++) { await wait(150); send(ch({ reasoning: 'Düşünmeye devam ediyorum, ayrıntıları tartıyorum. ' })); }
      send(ch({}, 'length'));
    } else if (st.sc === 'think') {
      send(ch({ role: 'assistant', content: '<think>\nKullanıcı selam verdi.' })); await wait(300);
      send(ch({ content: ' Kısa cevap.\n</th' })); await wait(100); send(ch({ content: 'ink>\n\nSelam, buradayım!' }, 'stop'));
    } else if (st.sc === 'stray') { /* açılışı istemde kalan model: yalnız "</think>" yazar (llama.cpp + DeepSeek R1 damıtması) */
      send(ch({ role: 'assistant', content: 'Okay, the user greets me.' })); await wait(200);
      send(ch({ content: ' Reply briefly.\n</th' })); await wait(100); send(ch({ content: 'ink>\n\nSelam, buradayım!' }, 'stop'));
    } else if (st.sc === 'stall') { send(ch({ role: 'assistant', content: 'Yarım kalan cevap' })); return; }
    if (!closed) res.end('data: [DONE]\n\n');
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, st, base: `http://127.0.0.1:${srv.address().port}/v1` })));
}

test('Düşünen / takılan modelde sohbet dürüst ve canlı', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const P = await provider(); t.after(() => { for (const r of P.st.open) r.destroy(); P.srv.close(); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((b) => {
    window.CLASS_IDLE = { hint: 1, first: 4, stall: 3 }; /* testte kısa sınırlar */
    if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: b, key: 'test-key', model: 'reasoner', provider: 'openai' } }));
  }, P.base);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Düşünme', quiet: true }));
  await page.waitForFunction(() => window.defterApp.engine?.kind === 'openai' || document.querySelector('#q'));

  /* gönderilen mesajın kimliği: cevap, bu mesajdan sonra gelen ve canlı olmayan ilk yapay zekâ mesajıdır */
  let sent = '';
  const say = async (text) => {
    await page.waitForFunction(() => document.querySelector('#stop')?.hidden !== false);
    const before = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg.me')].length);
    await page.fill('#q', text); await page.press('#q', 'Enter');
    await page.waitForFunction((n) => document.querySelectorAll('#msgs > .msg.me').length > n, before);
    sent = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg.me')].at(-1).dataset.mid);
  };
  const aiAfter = (id) => { const all = [...document.querySelectorAll('#msgs > .msg')]; const i = all.findIndex((x) => x.dataset.mid === id); return all.slice(i + 1).filter((x) => !x.classList.contains('me')).at(-1); };
  const lastAi = () => page.evaluate(([id, f]) => { const m = new Function('return ' + f)()(id); return m?.querySelector('.mBd')?.innerText.trim() || ''; }, [sent, aiAfter.toString()]);
  const idle = () => page.waitForFunction(([id, f]) => { const m = new Function('return ' + f)()(id); return m && !m.querySelector('.mLive') && document.querySelector('#stop')?.hidden !== false; }, [sent, aiAfter.toString()], { timeout: 20000 });
  const shot = async (name) => { if (!SHOTS) return; await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'tel' : 'pc'}.png` }); };

  await t.test('normal cevap akar', async () => {
    P.st.sc = 'normal'; await say('merhaba');
    await idle();
    assert.equal(await lastAi(), 'Merhaba! Nasıl yardımcı olabilirim?');
  });

  await t.test('yalnız düşünce + sınır doldu: canlı "akıl yürütüyor" ilerlemesi, sonra dürüst açıklama (sahte "Tamam." yok)', async () => {
    P.st.sc = 'reasonLen'; await say('bir şey sor');
    await page.waitForFunction(() => /akıl yürütüyor \(\d/.test(document.querySelector('#msgs .msg .agThink')?.textContent || ''), null, { timeout: 8000 });
    const live = await page.evaluate(() => ({ th: document.querySelector('#msgs .msg .agThink')?.textContent, body: [...document.querySelectorAll('#msgs .msg .mBd')].at(-1)?.innerText }));
    assert.doesNotMatch(live.body, /Düşünmeye devam/, 'düşünce metni cevap balonuna yazılmaz');
    await shot('dusun-1-akil');
    await idle();
    const txt = await lastAi();
    assert.match(txt, /cevap yazmaya başlamadan sınırına ulaştı/);
    assert.match(txt, /cevap uzunluğu \d+/);
    assert.notEqual(txt, 'Tamam.');
    await shot('dusun-2-sinir');
  });

  await t.test('<think> etiketi ve içi gösterilmez', async () => {
    P.st.sc = 'think'; await say('selam');
    await idle();
    const txt = await lastAi();
    assert.equal(txt, 'Selam, buradayım!');
  });

  await t.test('yalnız kapanışı yazan model ("…</think>"): düşünce cevaptan atılır', async () => {
    P.st.sc = 'stray'; await say('selam');
    await idle();
    assert.equal(await lastAi(), 'Selam, buradayım!');
  });

  await t.test('hiç yanıt yok: sayaç ilerler, gecikme notu çıkar, sınırda durdurulur ve nedeni yazılır', async () => {
    P.st.sc = 'hang'; const t0 = Date.now(); await say('orada mısın');
    await page.waitForFunction(() => parseInt(document.querySelector('#msgs .msg .mLiveSec')?.textContent || '0', 10) >= 2, null, { timeout: 6000 });
    assert.match(await page.locator('#msgs .msg .mWait').last().innerText(), /henüz yanıt gelmedi/);
    await shot('dusun-3-bekliyor');
    await idle();
    const secs = (Date.now() - t0) / 1000;
    assert.ok(secs < 12, `durdurma ${secs.toFixed(1)} sn sürdü`);
    const txt = await lastAi();
    assert.match(txt, /4 saniyedir hiç yanıt vermedi; istek durduruldu/);
    assert.match(txt, /model seç/);
    await shot('dusun-4-zamanasimi');
    P.st.sc = 'normal'; await say('tekrar merhaba'); await idle();
    assert.equal(await lastAi(), 'Merhaba! Nasıl yardımcı olabilirim?', 'zaman aşımından sonra sohbet çalışmaya devam eder');
  });

  await t.test('yarıda kalan yanıt: gelen kısım kalır, altına neden yazılır', async () => {
    P.st.sc = 'stall'; await say('uzun anlat');
    await idle();
    const txt = await lastAi();
    assert.match(txt, /^Yarım kalan cevap/);
    assert.match(txt, /Yanıt yarıda kesildi/);
  });

  await t.test('kullanıcı Durdur’a basarsa "(Durduruldu.)"', async () => {
    P.st.sc = 'hang'; await say('bekle');
    await page.waitForSelector('#stop:not([hidden])');
    await page.click('#stop');
    await idle();
    assert.equal(await lastAi(), '(Durduruldu.)');
  });

  await t.test('asistan kapalıyken düz sohbette de düşünce gizli ve dürüst boş cevap', async () => {
    await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('class-cfg')); c.agent = false; localStorage.setItem('class-cfg', JSON.stringify(c)); });
    await page.reload(); await page.waitForFunction(() => window.defterApp?.createNb);
    await page.evaluate(() => window.defterApp.createNb({ title: 'Düz', quiet: true }));
    await page.waitForSelector('#q');
    P.st.sc = 'think'; await say('selam'); await idle();
    assert.equal(await lastAi(), 'Selam, buradayım!');
    P.st.sc = 'stray'; await say('selam yine'); await idle();
    assert.equal(await lastAi(), 'Selam, buradayım!');
    P.st.sc = 'reasonLen'; await say('düşün'); await idle();
    assert.match(await lastAi(), /sınırına ulaştı/);
  });

  assert.deepEqual(errs, [], 'sayfa hatası yok');
});
