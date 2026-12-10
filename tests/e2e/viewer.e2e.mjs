/* Sohbet içi görüntüleyici: eke, dosya satırına ya da 3D/medya mesajına dokununca önizleme alttan açılan pencerede değil, mesajın içinde açılır.
   Çalıştırma:  node --test tests/e2e/viewer.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/viewer.e2e.mjs
   - resim eki: mesajın içinde açılır (açık pencere yok), yakınlaştırma araçları görünür, "Tam ekran" eski pencereyi açar, × kapatır
   - sohbet yeniden çizilince (yeni mesaj) görüntüleyici aynı mesajda kalır; aynı eke yeniden dokununca kapanır
   - PDF: sayfa sayfa (kayan iç çerçeve yok), sonraki/önceki sayfa
   - uzun metin: ilk kısmı görünür, "Devamını göster" hepsini açar; iç kaydırma yok
   - yatay taşma yok, sayfa hatası yok. Ağ TEST TAKLİDİ (Gemini). */
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const GKEY = 'AIzaTEST_not_a_real_key_000000000000';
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
/* 1 sn 440 Hz WAV */
function wav(sec = 1, rate = 8000) {
  const n = sec * rate; const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * i / rate) * 8000), 44 + i * 2);
  return b;
}
const longText = Array.from({ length: 160 }, (_, i) => `${i + 1}. satır: Fotosentezde bitkiler ışık enerjisini kimyasal enerjiye çevirir.`).join('\n');

test('Sohbet içi görüntüleyici', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((g) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: g, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: g } })); }, GKEY);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/^http:\/\/(localhost|127\.0\.0\.1):(11434|1234)\//, (r) => r.abort('failed'));
  let n = 0;
  await ctx.route('https://generativelanguage.googleapis.com/**', (r) => {
    const req = r.request();
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (new URL(req.url()).pathname.endsWith('/models')) return r.fulfill(json(200, { data: [{ id: 'gemini-3.5-flash-lite' }] }));
    n++; return r.fulfill(reply(`Gemini cevabı ${n}.`));
  });

  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS|Access-Control|net::ERR|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Görüntüleyici', quiet: true })); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/gor-${name}-${phone ? 'telefon' : 'pc'}.png` });
  const top = () => page.evaluate(() => { const v = document.querySelector('.pvInline'); const m = document.querySelector('#msgs'); m.scrollTop += v.closest('.msg').getBoundingClientRect().top - m.getBoundingClientRect().top - 8; });
  const openDialogs = () => page.$$eval('dialog[open]', (a) => a.map((d) => d.id || d.className));
  const noHScroll = async (what) => {
    const o = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, msgs: (() => { const m = document.querySelector('#msgs'); return m ? m.scrollWidth - m.clientWidth : 0; })() }));
    assert.ok(o.doc <= 1 && o.msgs <= 1, `${what}: yatay taşma yok (${JSON.stringify(o)})`);
  };
  /* sohbet içinde kendi kaydırma çubuğu olan (iç kayan çerçeve) öğe var mı */
  const innerScrollers = () => page.evaluate(() => [...document.querySelectorAll('.pvInline *')].filter((x) => { const cs = getComputedStyle(x); return /(auto|scroll)/.test(cs.overflowY) && x.scrollHeight > x.clientHeight + 2; }).map((x) => x.className || x.tagName));

  await t.test('resim eki: mesajın içinde açılır, tam ekran ve kapat çalışır', async () => {
    await page.setInputFiles('#chatFile', [{ name: 'gecis.png', mimeType: 'image/png', buffer: png() }]);
    await page.fill('#q', 'bu resme bak'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Gemini cevabı 1/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 });
    await page.click('#msgs .msg.me .attCard');
    await page.waitForSelector('#msgs .msg.me.hasPv > .mBd > .pvInline .pvImgBox img', { timeout: 10000 });
    assert.deepEqual(await openDialogs(), [], 'alttan açılan pencere açılmadı');
    const info = await page.evaluate(() => { const v = document.querySelector('.pvInline'); const img = v.querySelector('.pvImgBox img'); return { name: v.querySelector('.pvT b')?.textContent, tools: v.querySelectorAll('.pvTools .pvTb').length, w: img.naturalWidth, box: v.querySelector('.pvImgBox').getBoundingClientRect().height, acts: [...v.querySelectorAll('.pvHeadActs button')].map((b) => b.getAttribute('aria-label')), side: !!v.querySelector('details.pvInfo .pvSide') }; });
    assert.equal(info.name, 'gecis.png'); assert.equal(info.w, 160, 'resim çözüldü');
    assert.ok(info.tools >= 4, 'yakınlaştır / uzaklaştır / sığdır / döndür araçları');
    assert.ok(info.box > 150, `resim alanı yeterince büyük (${Math.round(info.box)} px)`);
    assert.deepEqual(info.acts, ['Tam ekranda aç', 'Görüntüleyiciyi kapat']);
    assert.ok(info.side, 'dosya bilgileri katlanır bölümde');
    await top(); await shot('1-resim');
    await page.click('.pvInline details.pvInfo > summary');
    assert.match(await page.locator('.pvInline .pvSide').innerText(), /160\s*×\s*120/);
    await noHScroll('resim');
    /* tam ekran: eski alttan açılan pencere */
    await page.click('.pvInline .pvHeadActs button[aria-label="Tam ekranda aç"]');
    await page.waitForSelector('#previewDlg[open] .pvImgBox img');
    assert.equal(await page.locator('#previewDlg .pvT b').textContent(), 'gecis.png');
    await page.click('#previewDlg .fsBar button[aria-label^="Kapat"]');
    await page.waitForFunction(() => !document.querySelector('#previewDlg')?.open);
    assert.equal(await page.locator('.pvInline').count(), 1, 'tam ekran kapanınca sohbet içi görüntüleyici yerinde');
    await page.click('.pvInline .pvHeadActs button[aria-label="Görüntüleyiciyi kapat"]');
    await page.waitForFunction(() => !document.querySelector('.pvInline') && !document.querySelector('.msg.hasPv'));
  });

  await t.test('yeni mesaj gelince görüntüleyici aynı mesajda kalır; aynı eke yeniden dokununca kapanır', async () => {
    await page.click('#msgs .msg.me .attCard');
    await page.waitForSelector('#msgs .msg.me.hasPv .pvInline .pvImgBox img');
    const mid = await page.evaluate(() => document.querySelector('.msg.hasPv').dataset.mid);
    await page.fill('#q', 'ikinci soru'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Gemini cevabı 2/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 });
    const now = await page.evaluate(() => ({ n: document.querySelectorAll('.pvInline').length, mid: document.querySelector('.pvInline')?.closest('.msg')?.dataset.mid }));
    assert.deepEqual(now, { n: 1, mid }, 'sohbet yeniden çizildi, görüntüleyici aynı mesajda');
    /* mesaja (görüntüleyiciye) dokunmak konu sayfasını açmaz */
    await page.locator('.pvInline .pvImgBox').click({ position: { x: 20, y: 20 } });
    assert.equal(await page.evaluate(() => window.defterApp.thread.current()), null, 'görüntüleyiciye dokununca konu açılmadı');
    await page.click('#msgs .msg.me.hasPv .attCard');
    await page.waitForFunction(() => !document.querySelector('.pvInline'));
  });

  await t.test('PDF: sohbet içinde sayfa sayfa, kayan iç çerçeve yok', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Belgeler', [{ name: 'rapor.pdf', blob: new Blob([u], { type: 'application/pdf' }) }, { name: 'notlar.txt', blob: new Blob([document.body.dataset.lt || ''], { type: 'text/plain' }) }], 'Deneme'); }, pdf().toString('base64'));
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'rapor.pdf' }).click();
    await page.waitForSelector('.pvInline .pvPdf .pvPage canvas', { timeout: 20000 });
    const st = () => page.evaluate(() => { const v = document.querySelector('.pvInline'); return { vis: [...v.querySelectorAll('.pvPage')].filter((p) => !p.hidden).map((p) => p.dataset.p), cur: v.querySelector('.pvTools .pvPct')?.textContent, canvas: !!v.querySelector('.pvPage:not([hidden]) canvas') }; });
    assert.deepEqual(await st(), { vis: ['1'], cur: '1 / 3', canvas: true });
    assert.deepEqual(await openDialogs(), []);
    await page.click('.pvInline .pvTools button[aria-label="Sonraki sayfa"]');
    await page.waitForFunction(() => document.querySelector('.pvInline .pvPage[data-p="2"]:not([hidden]) canvas'));
    assert.deepEqual(await st(), { vis: ['2'], cur: '2 / 3', canvas: true });
    await page.click('.pvInline .pvTools button[aria-label="Önceki sayfa"]');
    assert.equal((await st()).cur, '1 / 3');
    assert.deepEqual(await innerScrollers(), [], 'PDF: iç kaydırma çerçevesi yok');
    await noHScroll('PDF');
    await top(); await shot('2-pdf');
  });

  await t.test('uzun metin: ilk kısmı görünür, "Devamını göster" hepsini açar', async () => {
    await page.evaluate((txt) => { document.body.dataset.lt = txt; }, longText);
    await page.evaluate(async () => { await window.defterApp.chatFiles('Metin', [{ name: 'uzun.txt', blob: new Blob([document.body.dataset.lt], { type: 'text/plain' }) }, { name: 'ikinci.txt', blob: new Blob(['kısa'], { type: 'text/plain' }) }], 'Deneme'); });
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'uzun.txt' }).last().click();
    await page.waitForSelector('.pvInline .pvStage.pvClamp');
    assert.equal(await page.locator('.pvInline').count(), 1, 'bir seferde tek görüntüleyici (önceki PDF kapandı)');
    const cut = await page.evaluate(() => { const s = document.querySelector('.pvInline .pvStage'); const b = document.querySelector('.pvInline .pvMore'); return { h: s.getBoundingClientRect().height, cut: s.classList.contains('pvCut'), more: b && !b.hidden ? b.textContent : null, text: /160\. satır/.test(s.textContent) }; });
    assert.ok(cut.cut && cut.h <= 360, `kesik gösterim (${Math.round(cut.h)} px)`);
    assert.equal(cut.more, 'Devamını göster'); assert.ok(cut.text, 'metnin tamamı yüklü');
    assert.deepEqual(await innerScrollers(), [], 'metin: iç kaydırma çerçevesi yok');
    await top(); await shot('3-metin-kesik');
    await page.click('.pvInline .pvMore');
    const open = await page.evaluate(() => { const s = document.querySelector('.pvInline .pvStage'); return { h: s.getBoundingClientRect().height, sh: s.scrollHeight, btn: document.querySelector('.pvInline .pvMore').textContent }; });
    assert.ok(open.h > 1000 && open.h >= open.sh - 2, `hepsi açıldı (${Math.round(open.h)} / ${open.sh} px)`);
    assert.equal(open.btn, 'Daha az göster');
    assert.deepEqual(await innerScrollers(), []);
    await noHScroll('metin');
  });

  await t.test('arşiv: içindeki dosya aynı yerde açılır, "Geri" listeye döner', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Arşiv', [{ name: 'paket.zip', blob: new Blob([u], { type: 'application/zip' }) }, { name: 'oku.md', blob: new Blob(['# Başlık'], { type: 'text/markdown' }) }], 'Deneme'); }, zip([{ name: 'belge/merhaba.txt', data: 'Merhaba arşivin içinden!' }, { name: 'resim.png', data: png(40, 30) }]).toString('base64'));
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'paket.zip' }).click();
    await page.waitForSelector('.pvInline .pvList .pvLink');
    assert.deepEqual(await page.$$eval('.pvInline .pvList .pvLink:not([disabled])', (a) => a.map((b) => b.textContent)), ['belge/merhaba.txt', 'resim.png']);
    assert.equal(await page.locator('.pvInline .pvHeadActs button[aria-label^="Geri"]').count(), 0);
    await page.locator('.pvInline .pvList .pvLink', { hasText: 'merhaba.txt' }).click();
    await page.waitForFunction(() => /Merhaba arşivin içinden!/.test(document.querySelector('.pvInline .pvStage')?.textContent || ''));
    assert.equal(await page.locator('.pvInline .pvT b').textContent(), 'merhaba.txt');
    assert.deepEqual(await openDialogs(), [], 'arşivdeki dosya da sohbetin içinde');
    await page.click('.pvInline .pvHeadActs button[aria-label^="Geri"]');
    await page.waitForSelector('.pvInline .pvList .pvLink');
    assert.equal(await page.locator('.pvInline .pvT b').textContent(), 'paket.zip');
    await noHScroll('arşiv');
  });

  await t.test('ses mesajı: ⋮ → "Önizle ve ayrıntılar" sohbetin içinde açılır', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Ses', [{ name: 'ton.wav', blob: new Blob([u], { type: 'audio/wav' }) }], 'Deneme'); }, wav().toString('base64'));
    const last = page.locator('#msgs > .msg').last();
    await last.locator('.mMore').click();
    await page.getByRole('menuitem', { name: /^Önizle ve ayrıntılar/ }).click();
    await page.waitForSelector('#msgs > .msg:last-child .pvInline audio', { timeout: 10000 });
    assert.deepEqual(await openDialogs(), []);
    assert.equal(await page.locator('.pvInline .pvT b').textContent(), 'ton.wav');
    await page.waitForFunction(() => (document.querySelector('.pvInline audio')?.duration || 0) > 0.9);
    await top(); await shot('4-ses');
    await noHScroll('ses');
  });

  await t.test('video: mesajın içinde oynar, yeni mesaj gelince durmaz', async () => {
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
    await page.waitForSelector('.pvInline video', { timeout: 10000 });
    await page.waitForFunction(() => document.querySelector('.pvInline video')?.videoWidth === 160, null, { timeout: 10000 });
    assert.deepEqual(await openDialogs(), [], 'video da sohbetin içinde');
    await page.evaluate(() => { const v = document.querySelector('.pvInline video'); v.muted = true; v.loop = true; return v.play(); });
    await page.waitForFunction(() => document.querySelector('.pvInline video').currentTime > 0.2);
    const mid = await page.evaluate(() => document.querySelector('.pvInline').closest('.msg').dataset.mid);
    await page.fill('#q', 'üçüncü soru'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Gemini cevabı 3/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 });
    const st = await page.evaluate(() => { const v = document.querySelector('.pvInline video'); return { paused: v.paused, mid: v.closest('.msg').dataset.mid }; });
    assert.deepEqual(st, { paused: false, mid }, 'sohbet yeniden çizildi, video aynı mesajda oynamaya devam ediyor');
    await top(); await shot('5-video');
    await noHScroll('video');
  });

    await t.test('hata yok', async () => {
    assert.deepEqual(errs, []);
  });
});
