/* Sohbette medya vitrini: eke, medya kartına, dosya satırına ya da 3D/medya mesajına dokununca dosya tam ekran vitrinde açılır
   (Saved'deki UniversalMediaModal düğmeleri). Görsel, video, ses, PDF, metin, arşiv… hepsi aynı ekranda.
   Çalıştırma:  node --test tests/e2e/viewer.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/viewer.e2e.mjs
   - resim eki: vitrinde açılır, araç çubuğu (yakınlaştır, döndür, Ayrıntılar, İndir, Görseli Kopyala…), sayaç, kopyala ve indir gerçekten çalışır
   - Ayrıntılar: dosya bilgileri (160 × 120) aynı ekranda; yeniden basınca resim geri gelir
   - PDF: vitrinde sayfa sayfa; araç çubuğunda yakınlaştır / döndür yok; Önceki / Sonraki sohbetteki bütün dosyaları gezer (başa sarar)
   - metin: tamamı panelde (kesme yok), panel kendi içinde kayar, arkadaki sohbet kaymaz; Metni Kopyala
   - arşiv: içindeki dosya aynı ekranda açılır, Geri listeye döner
   - ses: medya kartından vitrinde çalar; ⋮ → Önizle ve ayrıntılar bilgilerle açar
   - video: vitrinde oynar, döndürülür; kayan pencerede oynamaya devam eder, yeni mesaj gelince durmaz; oynarken Esc kayan pencereye küçültür
   - açık pencere (dialog) yok, yatay taşma yok, sayfa hatası yok. Ağ TEST TAKLİDİ (yerel model: Ollama). */
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import http from 'node:http';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const json = (status, obj) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(obj) });
const reply = (text) => json(200, { choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 20, completion_tokens: 4, total_tokens: 24 } });

const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/* sıkıştırmasız (stored) ZIP: [{ name, data }] */
function zip(files) {
  const loc = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = Buffer.from(f.name), d = Buffer.from(f.data), c = crc(d);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt32LE(c, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt32LE(c, 16); ch.writeUInt32LE(d.length, 20); ch.writeUInt32LE(d.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    loc.push(h, nm, d); cen.push(ch, nm); off += 30 + nm.length + d.length;
  }
  const cd = Buffer.concat(cen); const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, cd, e]);
}
/* 160×120 renk geçişli PNG (gerçek dosya; tarayıcı çözer) */
function png(w = 160, h = 120) {
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (x * 255 / w) | 0; raw[o + 1] = (y * 255 / h) | 0; raw[o + 2] = 160; } }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/* 3 sayfalık geçerli PDF (her sayfada "Sayfa N" yazısı) */
function pdf(n = 3) {
  const objs = []; const kids = [];
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  for (let i = 0; i < n; i++) {
    const pg = 4 + i * 2, cs = pg + 1; kids.push(`${pg} 0 R`);
    const s = `BT /F1 36 Tf 72 700 Td (Sayfa ${i + 1}) Tj ET`;
    objs[pg] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${cs} 0 R >>`;
    objs[cs] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
  }
  objs[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${n} >>`;
  let out = '%PDF-1.4\n'; const off = [];
  for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const x = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${off.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
/* başka bir site: açılınca üst sayfaya haber verir */
const yayin = () => new Promise((r) => { const s = http.createServer((q, c) => c.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><script>parent.postMessage(1,"*")</script>')); s.listen(0, '127.0.0.1', () => r(s)); });
/* 1 sn 440 Hz WAV */
function wav(sec = 1, rate = 8000) {
  const n = sec * rate; const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * i / rate) * 8000), 44 + i * 2);
  return b;
}
const longText = Array.from({ length: 160 }, (_, i) => `${i + 1}. satır: Fotosentezde bitkiler ışık enerjisini kimyasal enerjiye çevirir.`).join('\n');

test('Sohbette medya vitrini', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript(() => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'http://localhost:11434/v1', key: '', model: 'gemma3:1b', provider: 'ollama' } })); });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/^http:\/\/(localhost|127\.0\.0\.1):1234\//, (r) => r.abort('failed'));
  let n = 0, cevap = '';
  await ctx.route('http://localhost:11434/**', (r) => {
    const req = r.request();
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (/\/api\/tags$/.test(r.request().url())) return r.fulfill({ status: 404, headers: CORS });
    if (new URL(req.url()).pathname.endsWith('/models')) return r.fulfill(json(200, { data: [{ id: 'gemma3:1b' }] }));
    n++; return r.fulfill(reply(cevap || `Model cevabı ${n}.`));
  });

  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS|Access-Control|net::ERR|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Vitrin', quiet: true })); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/vitrin-sohbet-${name}-${phone ? 'telefon' : 'pc'}.png` });
  const st = () => page.evaluate(() => window.classVitrin.state());
  const IZ = '.iz:not([hidden])', SIMDI = `${IZ} .iz-simdi`, DOC = `${SIMDI} .vtrDoc`, RES = `${SIMDI} img[alt]:not([alt=""])`;
  /* sayaç ve ad: '2 / 3 · rapor.pdf' (tek dosyada yalnız ad) */
  const count = () => page.evaluate(() => [document.querySelector('.iz-sy').textContent, document.querySelector('.iz-ad').textContent].filter(Boolean).join(' · '));
  /* Ayrıntılar yaprağındaki düğmeler; bas verilirse o düğmeye basılır */
  const bilgi = async (bas) => {
    await page.focus(`${IZ} .iz-ic`); await page.keyboard.press('i'); await page.waitForTimeout(350);
    const ad = await page.$$eval(`${IZ} .iz-ayr button`, (b) => b.filter((x) => x.getClientRects().length).map((x) => x.textContent || x.title));
    if (bas) await page.locator(`${IZ} .iz-ayr button`, { hasText: bas }).click(); else { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
    return ad;
  };
  const bildirim = (rx) => page.waitForFunction((r) => new RegExp(r).test(document.querySelector('.iz-bil')?.textContent || ''), rx, { timeout: 5000 });
  const openDialogs = () => page.$$eval('dialog[open]', (a) => a.map((d) => d.id || d.className));
  const noHScroll = async (what) => {
    const o = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, msgs: (() => { const m = document.querySelector('#msgs'); return m ? m.scrollWidth - m.clientWidth : 0; })() }));
    assert.ok(o.doc <= 1 && o.msgs <= 1, `${what}: yatay taşma yok (${JSON.stringify(o)})`);
  };
  /* dosya paneli: üst çubuğun altında, ekranın içinde; telefonda altındaki önceki / sonraki düğmelerini kapatmaz */
  const docFits = async (what) => {
    const g = await page.evaluate(([d]) => {
      const r = (e) => { if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }, q = (s) => document.querySelector(s);
      return { doc: r(q(d)), ust: r(q('.iz-ust')), gez: r(q('.iz-gez')), W: innerWidth, H: innerHeight };
    }, [DOC]);
    assert.ok(g.doc, `${what}: panel görünür`);
    assert.ok(g.doc.l >= 0 && g.doc.r <= g.W && g.doc.t >= g.ust.b - 0.5 && g.doc.b <= (g.gez ? g.gez.t : g.H) + 0.5, `${what}: panel üst çubuğun altında, düğmelerin üstünde (${JSON.stringify(g)})`);
    return g;
  };
  const close = async () => { await page.click(`${IZ} .iz-ust button[title^="Kapat"]`); await page.waitForFunction(() => document.querySelector('.iz').hidden && !window.classVitrin.state().open); };

  await t.test('resim eki: tam ekranda açılır; görseli kopyala, indir, dosya bilgileri', async () => {
    await page.setInputFiles('#chatFile', [{ name: 'gecis.png', mimeType: 'image/png', buffer: png() }]);
    await page.fill('#q', 'bu resme bak'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Model cevabı 1/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 });
    await page.click('#msgs .msg.me .attCard');
    await page.waitForSelector(RES, { timeout: 10000 }); await page.waitForTimeout(400);
    assert.deepEqual(await openDialogs(), [], 'alttan açılan pencere yok');
    assert.equal(await page.locator('.pvInline').count(), 0, 'mesajın içinde ayrı görüntüleyici açılmadı');
    assert.equal(await page.$eval(RES, (i) => i.naturalWidth), 160, 'cihazda saklanan ek sonradan geldi ve çözüldü');
    assert.equal(await count(), 'gecis.png', 'tek dosyada sayaç yok');
    assert.equal(await page.locator(`${IZ} .iz-srd .iz-sd`).count(), 0, 'tek dosyada şerit yok');
    await shot('1-resim');
    assert.deepEqual((await bilgi()).filter((x) => /kopyala|bilgi/i.test(x)), ['Görseli kopyala', 'Dosya bilgileri'], 'cihazdaki dosyada bağlantı değil, görselin kendisi kopyalanır');
    await bilgi('Görseli kopyala'); await bildirim('Görsel kopyalandı');
    const clip = await page.evaluate(async () => { const it = (await navigator.clipboard.read())[0]; const b = await it.getType('image/png'); const bm = await createImageBitmap(b); return { types: it.types, w: bm.width, h: bm.height }; });
    assert.deepEqual(clip, { types: ['image/png'], w: 160, h: 120 }, 'panoda gerçek görsel');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.evaluate(() => [...document.querySelectorAll('.iz-ust button,.iz-ey button')].find((b) => b.getClientRects().length && (b.title === 'İndir' || b.textContent === 'İndir')).click())]);
    assert.equal(dl.suggestedFilename(), 'gecis.png');
    /* dosya bilgileri aynı ekranda; oradan dosyaya geri dönülür */
    if (await page.locator(`${IZ} .iz-ayr`).isVisible()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
    await bilgi('Dosya bilgileri');
    await page.waitForSelector(`${DOC} details.pvInfo[open] .pvSide`);
    await page.waitForFunction((d) => /160\s*×\s*120/.test(document.querySelector(d + ' .pvSide')?.innerText || ''), DOC);
    assert.equal(await page.locator(`${DOC} .pvT b`).textContent(), 'gecis.png');
    await docFits('dosya bilgileri');
    await shot('2-ayrintilar');
    await bilgi('Dosyayı göster'); await page.waitForSelector(RES, { timeout: 10000 });
    assert.equal((await st()).info, false);
    await noHScroll('resim');
    await close();
    assert.equal(await page.evaluate(() => document.activeElement?.closest('.attCard') ? 'ek' : document.activeElement?.tagName), 'ek', 'odak eke döndü');
  });

  await t.test('PDF ve metin: tam ekranda açılır; Önceki / Sonraki sohbetteki bütün dosyaları gezer', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Belgeler', [{ name: 'rapor.pdf', blob: new Blob([u], { type: 'application/pdf' }) }, { name: 'notlar.txt', blob: new Blob(['Kısa not: fotosentez.'], { type: 'text/plain' }) }], 'Deneme'); }, pdf().toString('base64'));
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'rapor.pdf' }).click();
    await page.waitForSelector('.iz-simdi .vtrDoc .pvPdf .pvPage canvas', { timeout: 20000 });
    assert.equal(await count(), '2 / 3 · rapor.pdf');
    assert.ok(!(await bilgi()).some((x) => /kopyala/i.test(x)), 'PDF: kopyalanacak bağlantı yok');
    const pg = () => page.evaluate(() => { const v = document.querySelector('.iz-simdi .vtrDoc'); return { vis: [...v.querySelectorAll('.pvPage')].filter((p) => !p.hidden).map((p) => p.dataset.p), cur: v.querySelector('.pvTools .pvPct')?.textContent }; });
    assert.deepEqual(await pg(), { vis: ['1'], cur: '1 / 3' });
    await page.click('.iz-simdi .vtrDoc .pvTools button[aria-label="Sonraki sayfa"]');
    await page.waitForFunction(() => document.querySelector('.iz-simdi .vtrDoc .pvPage[data-p="2"]:not([hidden]) canvas'));
    assert.deepEqual(await pg(), { vis: ['2'], cur: '2 / 3' });
    assert.deepEqual(await openDialogs(), []);
    await docFits('PDF');
    await shot('3-pdf');
    /* sonraki: metin dosyası */
    await page.focus(`${IZ} .iz-ic`); await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => /Kısa not: fotosentez/.test(document.querySelector('.iz-simdi .vtrDoc .pvStage')?.textContent || ''));
    assert.equal(await count(), '3 / 3 · notlar.txt');
    await bilgi('Metni kopyala'); await bildirim('Metin kopyalandı');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Kısa not: fotosentez.');
    /* ilk dosya ekteki resim: sola iki kez; sonra yine PDF */
    if (await page.locator(`${IZ} .iz-ayr`).isVisible()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
    await page.focus(`${IZ} .iz-ic`); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(500); await page.focus(`${IZ} .iz-ic`); await page.keyboard.press('ArrowLeft');
    await page.waitForSelector(RES, { timeout: 10000 }); assert.equal(await count(), '1 / 3 · gecis.png');
    await page.keyboard.press('ArrowRight'); await page.waitForSelector(`${DOC} .pvPdf .pvPage canvas`, { timeout: 20000 });
    assert.equal(await count(), '2 / 3 · rapor.pdf');
    await noHScroll('PDF');
    await close();
  });

  await t.test('uzun metin: tamamı panelde, panel kendi içinde kayar, sohbet kaymaz', async () => {
    await page.evaluate((txt) => { document.body.dataset.lt = txt; }, longText);
    await page.evaluate(async () => { await window.defterApp.chatFiles('Metin', [{ name: 'uzun.txt', blob: new Blob([document.body.dataset.lt], { type: 'text/plain' }) }, { name: 'ikinci.txt', blob: new Blob(['kısa'], { type: 'text/plain' }) }], 'Deneme'); });
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'uzun.txt' }).last().click(); await page.waitForTimeout(400); const msgsTop = await page.evaluate(() => document.querySelector('#msgs').scrollTop);
    await page.waitForFunction(() => /160\. satır/.test(document.querySelector('.iz-simdi .vtrDoc .pvStage')?.textContent || ''));
    const g = await page.evaluate(() => { const d = document.querySelector('.iz-simdi .vtrDoc'); return { more: !!d.querySelector('.pvMore:not([hidden])'), cut: !!d.querySelector('.pvCut'), sh: d.scrollHeight, ch: d.clientHeight }; });
    assert.deepEqual([g.more, g.cut], [false, false], 'vitrinde "Devamını göster" kesmesi yok');
    assert.ok(g.sh > g.ch + 200, `panel kendi içinde kayar (${g.sh} / ${g.ch})`);
    await page.mouse.move(...(await page.evaluate(() => { const r = document.querySelector('.iz-simdi .vtrDoc').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })));
    await page.mouse.wheel(0, 1500); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => document.querySelector('.iz-simdi .vtrDoc').scrollTop) > 300, 'tekerlekle panel kaydı');
    assert.equal(await page.evaluate(() => document.querySelector('#msgs').scrollTop), msgsTop, 'arkadaki sohbet kaymadı');
    await docFits('metin');
    await shot('4-metin');
    await close();
  });

  await t.test('arşiv: içindeki dosya aynı ekranda açılır, Geri listeye döner', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Arşiv', [{ name: 'paket.zip', blob: new Blob([u], { type: 'application/zip' }) }, { name: 'oku.md', blob: new Blob(['# Başlık'], { type: 'text/markdown' }) }], 'Deneme'); }, zip([{ name: 'belge/merhaba.txt', data: 'Merhaba arşivin içinden!' }, { name: 'resim.png', data: png(40, 30) }]).toString('base64'));
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'paket.zip' }).click();
    await page.waitForSelector('.iz-simdi .vtrDoc .pvList .pvLink');
    assert.match(await count(), /^\d+ \/ \d+ · paket\.zip$/);
    assert.deepEqual(await page.$$eval('.iz-simdi .vtrDoc .pvList .pvLink:not([disabled])', (a) => a.map((b) => b.textContent)), ['belge/merhaba.txt', 'resim.png']);
    await page.locator('.iz-simdi .vtrDoc .pvList .pvLink', { hasText: 'merhaba.txt' }).click();
    await page.waitForFunction(() => /Merhaba arşivin içinden!/.test(document.querySelector('.iz-simdi .vtrDoc .pvStage')?.textContent || ''));
    assert.equal(await page.locator('.iz-simdi .vtrDoc .pvT b').textContent(), 'merhaba.txt');
    await page.click('.iz-simdi .vtrDoc .pvHeadActs button[aria-label^="Geri"]');
    await page.waitForSelector('.iz-simdi .vtrDoc .pvList .pvLink');
    assert.equal(await page.locator('.iz-simdi .vtrDoc .pvT b').textContent(), 'paket.zip');
    assert.ok((await st()).open, 'Geri vitrini kapatmadı');
    await close();
  });

  await t.test('ses: medya kartından çalar, kartta "Oynatılıyor" yazar; ⋮ → Önizle ve ayrıntılar bilgilerle açar', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Ses', [{ name: 'ton.wav', blob: new Blob([u], { type: 'audio/wav' }) }], 'Deneme'); }, wav(20).toString('base64'));
    const last = page.locator('#msgs > .msg').last();
    await last.locator('.cpCard').click();
    await page.waitForFunction(() => (document.querySelector('.iz-simdi audio')?.currentTime || 0) > 0.1, null, { timeout: 10000 });
    assert.equal(await count().then((c) => c.replace(/^\d+ \/ \d+/, 'N / M')), 'N / M · Ses · ton.wav');
    assert.equal(await last.locator('.cpCard.vtrNow').count(), 1, 'çalan kart işaretli');
    assert.deepEqual(await openDialogs(), []);
    await shot('5-ses');
    await close(); assert.equal(await page.locator('.cpCard.vtrNow').count(), 0);
    await last.locator('.mMore').click();
    await page.getByRole('menuitem', { name: /^Önizle ve ayrıntılar/ }).click();
    await page.waitForSelector(`${DOC} .pvMain audio`, { timeout: 10000 });
    await page.waitForSelector(`${DOC} details.pvInfo[open]`);
    assert.equal(await page.locator(`${DOC} .pvT b`).textContent(), 'ton.wav');
    await page.waitForFunction((d) => /Örnekleme\s*8\.000 Hz/.test(document.querySelector(d + ' .pvSide')?.innerText || ''), DOC);
    await close();
  });

  await t.test('video: oynar; küçük pencerede oynarken sohbete yazılır, büyütünce kaldığı yerden sürer; Esc kapatır', async () => {
    /* tarayıcıda 1,2 sn renk değiştiren gerçek WebM video kaydedilir */
    await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 160; c.height = 120; const g = c.getContext('2d');
      const rec = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm' }); const parts = [];
      rec.ondataavailable = (e) => parts.push(e.data); const done = new Promise((r) => { rec.onstop = r; });
      let i = 0; g.fillStyle = '#c33'; g.fillRect(0, 0, 160, 120); rec.start();
      const tm = setInterval(() => { g.fillStyle = `hsl(${(i++ * 25) % 360},80%,50%)`; g.fillRect(0, 0, 160, 120); }, 60);
      await new Promise((r) => setTimeout(r, 1200)); clearInterval(tm); rec.stop(); await done;
      await window.defterApp.chatFiles('Video', [{ name: 'renk.webm', blob: new Blob(parts, { type: 'video/webm' }) }, { name: 'not.txt', blob: new Blob(['not'], { type: 'text/plain' }) }], 'Deneme');
    });
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'renk.webm' }).click();
    await page.waitForFunction(() => document.querySelector('.iz-simdi video')?.videoWidth === 160, null, { timeout: 10000 });
    assert.match(await count(), / · renk\.webm$/);
    await page.evaluate(() => { const v = document.querySelector('.iz-simdi video'); v.muted = true; v.loop = true; return v.play(); });
    await page.waitForFunction(() => document.querySelector('.iz-simdi video').currentTime > 0.2);
    await shot('6-video');
    await page.evaluate(() => [...document.querySelectorAll('.iz button[title="Küçük pencere"]')].find((b) => b.getClientRects().length).click());
    await page.waitForFunction(() => window.classVitrin.state().mode === 'fl');
    await page.waitForFunction(() => { const p = document.querySelector('.iz .iz-ic').getBoundingClientRect(), c = document.querySelector('#composer').getBoundingClientRect(); return p.bottom <= c.top && p.bottom > c.top - 60; }, null, { timeout: 3000 }); /* küçük pencere yazı kutusunun hemen üstünde: yazmayı kapatmaz */
    const t0 = await page.$eval('.iz-simdi video', (v) => v.currentTime);
    await page.fill('#q', 'ikinci soru'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Model cevabı 2/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 });
    await page.waitForTimeout(400);
    const fl = await page.$eval('.iz-simdi video', (v) => ({ paused: v.paused, t: v.currentTime }));
    assert.equal(fl.paused, false, 'küçük pencerede video oynuyor');
    assert.ok(fl.t !== t0, 'video ilerledi (aynı öğe, yeniden başlamadı)');
    await shot('7-kayan-video');
    await page.click(`${IZ} .iz-kb button[title="Büyüt"]`);
    await page.waitForFunction(() => window.classVitrin.state().mode === 'fs');
    assert.equal(await page.$eval('.iz-simdi video', (v) => v.paused), false, 'büyütünce oynamaya devam');
    await page.waitForTimeout(400); await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.classVitrin.state().open && document.querySelector('.iz').hidden);
    assert.equal(await page.locator('video').count(), 0, 'kapatınca video kalmadı');
    await noHScroll('video');
  });

  await t.test('sohbetteki bağlantılar: YouTube ve resim bağlantısının altında kart çıkar, dokunmadan hiçbir siteye istek gitmez; yazıyla da açılır', async () => {
    const dis = []; const say = (r) => { const h = new URL(r.url()).hostname; if (/youtube|resim\.example/.test(h)) dis.push(h); }; ctx.on('request', say);
    await ctx.route('https://www.youtube.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>oynatıcı</title><body style="background:#123">oynuyor' }));
    await ctx.route('https://resim.example/**', (r) => r.fulfill({ contentType: 'image/png', body: png(320, 180) }));
    await page.evaluate(() => { const a = window.defterApp; a.chatFiles('Boş', [{ name: 'son.md', blob: new Blob(['son']) }], 'Deneme'); });
    /* yalnız bağlantı yazılınca model çağrılmaz: mesaj kartıyla sohbete düşer, video hemen açılır */
    const n0 = n; await page.fill('#q', 'https://youtu.be/abcdefghijk'); await page.press('#q', 'Enter');
    await page.waitForSelector(`${SIMDI} iframe`, { timeout: 8000 });
    assert.match(await page.getAttribute(`${SIMDI} iframe`, 'src'), /^https:\/\/www\.youtube\.com\/embed\/abcdefghijk\?/); assert.match(await count(), /YouTube videosu$/); assert.equal(n, n0, 'modele gitmedi');
    await shot('8-youtube'); await close(); dis.length = 0;
    const kart = page.locator('#msgs .msg.me').last().locator('.lnkAtts .attCard'); assert.equal(await kart.count(), 1); assert.match(await kart.innerText(), /YouTube videosu\s+Burada oynat · youtu\.be/);
    /* cevaptaki bağlantı: kart ve yazının kendisi görüntüleyicide açar; öteki bağlantı yeni sekmede kalır */
    cevap = 'Şuna bak: [Kış manzarası](https://resim.example/kis.png) ve [kaynak sayfası](https://resim.example/sayfa).';
    await page.fill('#q', 'bana bir kış resmi bul da göster bakalım'); await page.press('#q', 'Enter'); const son = page.locator('#msgs .msg:not(.me)').last(); await son.locator('.lnkAtts .attCard').waitFor({ timeout: 15000 }); cevap = '';
    await page.waitForTimeout(400); assert.deepEqual(dis, [], 'dokunmadan istek yok'); assert.equal(await son.locator('.lnkAtts .attCard').count(), 1); await shot('9-baglanti-karti');
    await son.locator('.mdA', { hasText: 'Kış manzarası' }).click(); await page.waitForFunction(() => document.querySelector('.iz-simdi img[alt]:not([alt=""])')?.naturalWidth === 320); assert.match(await count(), /Kış manzarası$/); await close();
    assert.equal(ctx.pages().length, 1, 'yeni sekme açılmadı');
    /* yazıyla: son video ve son resim; ⋮ menüsünden hepsi */
    await page.fill('#q', 'son videoyu aç'); await page.press('#q', 'Enter'); await page.waitForSelector(`${SIMDI} iframe`, { timeout: 8000 }); await close();
    await page.fill('#q', 'son resmi göster'); await page.press('#q', 'Enter'); await page.waitForSelector(RES, { timeout: 8000 }); assert.match(await count(), /Kış manzarası$/); await close(); assert.equal(await page.inputValue('#q'), '');
    await page.click('#moreBtn'); await page.getByRole('menuitem', { name: /^Resim, video ve dosyalar/ }).click(); await page.waitForSelector(IZ); assert.equal((await st()).open, true); await close();
    /* cihazdaki dosya açılınca sohbette yazılı bağlantılardan hiçbiri istenmez (şerit ve yandaki sayfalar dahil); resim bağlantısı açılınca yalnız o istenir */
    cevap = 'İki resim: https://resim.example/bir.png ve https://resim.example/iki.png, bir video: https://resim.example/uc.mp4, bir de https://youtu.be/lmnopqrstuv'; await page.fill('#q', 'bana kaynakları bir daha yaz bakalım'); await page.press('#q', 'Enter'); await page.locator('#msgs .msg:not(.me)').last().locator('.lnkAtts .attCard').nth(3).waitFor({ timeout: 15000 }); cevap = '';
    await page.evaluate(() => window.defterApp.chatFiles('Yerel', [{ name: 'yerel.txt', blob: new Blob(['yerel']) }], 'Deneme')); await page.waitForTimeout(400); const istek = []; const gor = (r) => { const u = new URL(r.url()); if (!/^(?:127\.0\.0\.1|localhost)$/.test(u.hostname) && /^https?:$/.test(u.protocol)) istek.push(u.href); }; ctx.on('request', gor);
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'yerel.txt' }).click(); await page.waitForSelector(`${DOC} .pvT b`); await page.waitForTimeout(700);
    assert.ok(await page.evaluate(() => window.classVitrin.state().count) > 5); assert.deepEqual(istek, [], 'cihazdaki dosya açılırken dışarı istek yok'); await close(); assert.deepEqual(istek, []);
    await page.locator('#msgs .lnkAtts .attCard', { hasText: 'iki.png' }).click(); await page.waitForFunction(() => document.querySelector('.iz-simdi img[alt]:not([alt=""])')?.naturalWidth === 320); await page.waitForTimeout(500);
    assert.deepEqual([...new Set(istek)], ['https://resim.example/iki.png'], 'yalnız dokunulan resim'); await close(); ctx.off('request', gor);
    ctx.off('request', say); await noHScroll('bağlantı kartı');
  });

  await t.test('tarayıcının açamadığı video: biçimini ve bilgilerini gösteren dosya paneline döner', async () => {
    await page.evaluate(async () => { await window.defterApp.chatFiles('Bozuk', [{ name: 'bozuk.mp4', blob: new Blob(['bu video değil'], { type: 'video/mp4' }) }, { name: 'son.txt', blob: new Blob(['son'], { type: 'text/plain' }) }], 'Deneme'); });
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'bozuk.mp4' }).click();
    await page.waitForSelector(`${DOC} .pvT b`, { timeout: 10000 });
    assert.equal(await page.locator(`${DOC} .pvT b`).textContent(), 'bozuk.mp4'); assert.equal((await st()).playing, false);
    await close();
  });

  await t.test('yazarken eklenen dosya da vitrinde açılır', async () => {
    await page.setInputFiles('#chatFile', [{ name: 'taslak.md', mimeType: 'text/markdown', buffer: Buffer.from('# Taslak\n\nmetin') }]);
    await page.click('#attList .attCard');
    await page.waitForFunction(() => /Taslak/.test(document.querySelector('.iz-simdi .vtrDoc .pvStage')?.textContent || ''));
    assert.equal(await count(), 'taslak.md');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.classVitrin.state().open);
  });

  await t.test('hata yok', async () => {
    assert.deepEqual(errs, []);
  });
});

/* Canlı Class yalıtılmış çalışır (coi-sw.js: COEP credentialless). Öyle bir sayfada YouTube ancak kimliksiz çerçevede açılır. */
test('yalıtılmış sayfada (coi-sw.js) YouTube çerçevesi gerçekten yüklenir', { skip: !pw && 'playwright yok', timeout: 90000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close()); const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const yt = await yayin(); t.after(() => yt.close());
  const ctx = await appContext(browser, { phone }), page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
  await page.waitForFunction(() => window.crossOriginIsolated && window.plusIzle, null, { timeout: 30000 });
  /* başka kökten gelen, COEP başlığı olmayan gerçek sayfa: düz çerçeve engellenir, kimliksiz çerçeve açılır */
  const r = await page.evaluate(async (u) => { const bak = (k) => new Promise((ok) => { const f = document.createElement('iframe'); if (k) f.credentialless = true; addEventListener('message', (e) => { if (e.source === f.contentWindow) ok('açıldı'); }); setTimeout(() => ok('engellendi'), 2500); f.src = u; document.body.append(f); }); return [await bak(true), await bak(false)]; }, `http://localhost:${yt.address().port}/`);
  assert.deepEqual(r, ['açıldı', 'engellendi']);
  assert.equal(await page.evaluate(async () => { window.plusIzle.ac([{ tur: 'youtube', yt: 'abcdefghijk', ad: 'x' }], 0); await new Promise((r) => setTimeout(r, 600)); return document.querySelector('.iz-simdi iframe')?.credentialless; }), true);
});
