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
   - açık pencere (dialog) yok, yatay taşma yok, sayfa hatası yok. Ağ TEST TAKLİDİ (Gemini). */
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

test('Sohbette medya vitrini', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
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
  await page.evaluate(() => window.defterApp.createNb({ title: 'Vitrin', quiet: true })); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/vitrin-sohbet-${name}-${phone ? 'telefon' : 'pc'}.png` });
  const st = () => page.evaluate(() => window.classVitrin.state());
  const count = () => page.locator('#vtr .vtrCount').textContent();
  const tools = () => page.$$eval('#vtr .vtrBar button', (b) => b.filter((x) => x.getClientRects().length).map((x) => x.getAttribute('aria-label') + (x.disabled ? ' (kapalı)' : '')));
  const openDialogs = () => page.$$eval('dialog[open]', (a) => a.map((d) => d.id || d.className));
  const noHScroll = async (what) => {
    const o = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, msgs: (() => { const m = document.querySelector('#msgs'); return m ? m.scrollWidth - m.clientWidth : 0; })() }));
    assert.ok(o.doc <= 1 && o.msgs <= 1, `${what}: yatay taşma yok (${JSON.stringify(o)})`);
  };
  /* dosya paneli: araç çubuğunun altında, sayacın / alt çubuğun üstünde, ekranın içinde; telefonda önceki / sonraki paneli kapatmaz */
  const docFits = async (what) => {
    const g = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
      const bar = [...document.querySelectorAll('#vtr .vtrBar button')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect());
      return { doc: r('#vtr .vtrDoc'), barB: Math.max(...bar.map((x) => x.bottom)), count: r('#vtr .vtrCount'), foot: r('#vtr .vtrFoot'), prev: r('#vtr .vtrPrev'), next: r('#vtr .vtrNext'), W: innerWidth, H: innerHeight };
    });
    assert.ok(g.doc, `${what}: panel görünür`);
    assert.ok(g.doc.l >= 0 && g.doc.r <= g.W && g.doc.t >= g.barB - 0.5 && g.doc.b <= g.count.t + 0.5, `${what}: panel araç çubuğuyla sayacın arasında (${JSON.stringify(g)})`);
    for (const nv of [g.prev, g.next]) if (nv) assert.ok(nv.t >= g.doc.b - 0.5 || nv.r <= g.doc.l + 0.5 || nv.l >= g.doc.r - 0.5, `${what}: önceki / sonraki paneli kapatmıyor (${JSON.stringify({ nv, doc: g.doc })})`);
    return g;
  };
  const close = async () => { await page.click('#vtr .vtrClose'); await page.waitForFunction(() => !window.classVitrin.state().open); };

  await t.test('resim eki: vitrinde açılır; araçlar, sayaç, yakınlaştır, kopyala, indir, Ayrıntılar', async () => {
    await page.setInputFiles('#chatFile', [{ name: 'gecis.png', mimeType: 'image/png', buffer: png() }]);
    await page.fill('#q', 'bu resme bak'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Gemini cevabı 1/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 });
    await page.click('#msgs .msg.me .attCard');
    await page.waitForSelector('#vtr .vtrStage:not(.loading) .vtrImg', { timeout: 10000 });
    assert.deepEqual(await openDialogs(), [], 'alttan açılan pencere yok');
    assert.equal(await page.locator('.pvInline').count(), 0, 'mesajın içinde ayrı görüntüleyici açılmadı');
    assert.equal(await page.$eval('#vtr .vtrImg', (i) => i.naturalWidth), 160, 'resim çözüldü');
    assert.equal(await count(), '1 / 1 • Görsel — gecis.png');
    assert.deepEqual(await tools(), ['Uzaklaştır (kapalı)', 'Yakınlaştır', 'Sola Döndür', 'Sağa Döndür', 'Ayrıntılar', 'İndir', 'Görseli Kopyala', 'Kayan Pencere', 'Tam Ekran']);
    assert.ok(await page.locator('#vtr .vtrPrev').isHidden(), 'tek dosyada önceki / sonraki yok');
    await shot('1-resim');
    await page.click('#vtr [aria-label="Yakınlaştır"]'); assert.equal((await st()).zoom, 1.35);
    await page.keyboard.press('r'); assert.equal((await st()).rot, 90);
    await page.keyboard.press('l'); await page.keyboard.press('z'); assert.equal((await st()).zoom, 1);
    /* görseli panoya kopyalar (PNG) */
    await page.click('#vtr [aria-label="Görseli Kopyala"]');
    await page.waitForFunction(() => /Görsel kopyalandı/.test(document.querySelector('#vtr .vtrCount').textContent), null, { timeout: 5000 });
    const clip = await page.evaluate(async () => { const it = (await navigator.clipboard.read())[0]; const b = await it.getType('image/png'); const bm = await createImageBitmap(b); return { types: it.types, w: bm.width, h: bm.height }; });
    assert.deepEqual(clip, { types: ['image/png'], w: 160, h: 120 }, 'panoda gerçek görsel');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#vtr [aria-label="İndir"]')]);
    assert.equal(dl.suggestedFilename(), 'gecis.png');
    /* Ayrıntılar: dosya bilgileri aynı ekranda */
    await page.click('#vtr [aria-label="Ayrıntılar"]');
    await page.waitForSelector('#vtr .vtrDoc details.pvInfo[open] .pvSide');
    await page.waitForFunction(() => /160\s*×\s*120/.test(document.querySelector('#vtr .vtrDoc .pvSide')?.innerText || ''));
    assert.equal(await page.locator('#vtr .vtrDoc .pvT b').textContent(), 'gecis.png');
    assert.equal(await page.getAttribute('#vtr [aria-label="Ayrıntılar"]', 'aria-pressed'), 'true');
    await docFits('ayrıntılar');
    await shot('2-ayrintilar');
    await page.keyboard.press('i');
    await page.waitForSelector('#vtr .vtrStage:not(.loading) .vtrImg');
    assert.equal((await st()).panel, false);
    await noHScroll('resim');
    await close();
    assert.equal(await page.evaluate(() => document.activeElement?.closest('.attCard') ? 'ek' : document.activeElement?.tagName), 'ek', 'odak eke döndü');
  });

  await t.test('PDF ve metin: vitrinde açılır; Önceki / Sonraki sohbetteki bütün dosyaları gezer', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Belgeler', [{ name: 'rapor.pdf', blob: new Blob([u], { type: 'application/pdf' }) }, { name: 'notlar.txt', blob: new Blob(['Kısa not: fotosentez.'], { type: 'text/plain' }) }], 'Deneme'); }, pdf().toString('base64'));
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'rapor.pdf' }).click();
    await page.waitForSelector('#vtr .vtrDoc .pvPdf .pvPage canvas', { timeout: 20000 });
    assert.equal(await count(), '2 / 3 • PDF — rapor.pdf');
    assert.deepEqual(await tools(), ['Ayrıntılar', 'İndir', 'Bağlantıyı Kopyala (kapalı)', 'Kayan Pencere', 'Tam Ekran'], 'PDF: yakınlaştır / döndür yok (PDF kendi yakınlaştırır), kopyalanacak bağlantı yok');
    const pg = () => page.evaluate(() => { const v = document.querySelector('#vtr .vtrDoc'); return { vis: [...v.querySelectorAll('.pvPage')].filter((p) => !p.hidden).map((p) => p.dataset.p), cur: v.querySelector('.pvTools .pvPct')?.textContent }; });
    assert.deepEqual(await pg(), { vis: ['1'], cur: '1 / 3' });
    await page.click('#vtr .vtrDoc .pvTools button[aria-label="Sonraki sayfa"]');
    await page.waitForFunction(() => document.querySelector('#vtr .vtrDoc .pvPage[data-p="2"]:not([hidden]) canvas'));
    assert.deepEqual(await pg(), { vis: ['2'], cur: '2 / 3' });
    assert.deepEqual(await openDialogs(), []);
    await docFits('PDF');
    await shot('3-pdf');
    /* sonraki: metin dosyası */
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => /Kısa not: fotosentez/.test(document.querySelector('#vtr .vtrDoc .pvStage')?.textContent || ''));
    assert.equal(await count(), '3 / 3 • Dosya — notlar.txt');
    assert.ok((await tools()).includes('Metni Kopyala'));
    await page.click('#vtr [aria-label="Metni Kopyala"]');
    await page.waitForFunction(() => /Metin kopyalandı/.test(document.querySelector('#vtr .vtrCount').textContent));
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Kısa not: fotosentez.');
    /* sondan başa sarar: ilk dosya ekteki resim */
    await page.click('#vtr .vtrNext');
    await page.waitForSelector('#vtr .vtrStage:not(.loading) .vtrImg');
    assert.equal(await count(), '1 / 3 • Görsel — gecis.png');
    await page.click('#vtr .vtrPrev');
    await page.waitForFunction(() => window.classVitrin.state().index === 2);
    await page.click('#vtr .vtrPrev');
    await page.waitForSelector('#vtr .vtrDoc .pvPdf .pvPage canvas', { timeout: 20000 });
    assert.equal(await count(), '2 / 3 • PDF — rapor.pdf');
    await noHScroll('PDF');
    await close();
  });

  await t.test('uzun metin: tamamı panelde, panel kendi içinde kayar, sohbet kaymaz', async () => {
    await page.evaluate((txt) => { document.body.dataset.lt = txt; }, longText);
    await page.evaluate(async () => { await window.defterApp.chatFiles('Metin', [{ name: 'uzun.txt', blob: new Blob([document.body.dataset.lt], { type: 'text/plain' }) }, { name: 'ikinci.txt', blob: new Blob(['kısa'], { type: 'text/plain' }) }], 'Deneme'); });
    const msgsTop = await page.evaluate(() => document.querySelector('#msgs').scrollTop);
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'uzun.txt' }).last().click();
    await page.waitForFunction(() => /160\. satır/.test(document.querySelector('#vtr .vtrDoc .pvStage')?.textContent || ''));
    const g = await page.evaluate(() => { const d = document.querySelector('#vtr .vtrDoc'); return { more: !!d.querySelector('.pvMore:not([hidden])'), cut: !!d.querySelector('.pvCut'), sh: d.scrollHeight, ch: d.clientHeight }; });
    assert.deepEqual([g.more, g.cut], [false, false], 'vitrinde "Devamını göster" kesmesi yok');
    assert.ok(g.sh > g.ch + 200, `panel kendi içinde kayar (${g.sh} / ${g.ch})`);
    await page.mouse.move(...(await page.evaluate(() => { const r = document.querySelector('#vtr .vtrDoc').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })));
    await page.mouse.wheel(0, 1500); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => document.querySelector('#vtr .vtrDoc').scrollTop) > 300, 'tekerlekle panel kaydı');
    assert.equal(await page.evaluate(() => document.querySelector('#msgs').scrollTop), msgsTop, 'arkadaki sohbet kaymadı');
    await docFits('metin');
    await shot('4-metin');
    await close();
  });

  await t.test('arşiv: içindeki dosya aynı ekranda açılır, Geri listeye döner', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Arşiv', [{ name: 'paket.zip', blob: new Blob([u], { type: 'application/zip' }) }, { name: 'oku.md', blob: new Blob(['# Başlık'], { type: 'text/markdown' }) }], 'Deneme'); }, zip([{ name: 'belge/merhaba.txt', data: 'Merhaba arşivin içinden!' }, { name: 'resim.png', data: png(40, 30) }]).toString('base64'));
    await page.locator('#msgs .filesMsg .fileOpen', { hasText: 'paket.zip' }).click();
    await page.waitForSelector('#vtr .vtrDoc .pvList .pvLink');
    assert.match(await count(), /^\d+ \/ \d+ • Dosya — paket\.zip$/);
    assert.deepEqual(await page.$$eval('#vtr .vtrDoc .pvList .pvLink:not([disabled])', (a) => a.map((b) => b.textContent)), ['belge/merhaba.txt', 'resim.png']);
    await page.locator('#vtr .vtrDoc .pvList .pvLink', { hasText: 'merhaba.txt' }).click();
    await page.waitForFunction(() => /Merhaba arşivin içinden!/.test(document.querySelector('#vtr .vtrDoc .pvStage')?.textContent || ''));
    assert.equal(await page.locator('#vtr .vtrDoc .pvT b').textContent(), 'merhaba.txt');
    await page.click('#vtr .vtrDoc .pvHeadActs button[aria-label^="Geri"]');
    await page.waitForSelector('#vtr .vtrDoc .pvList .pvLink');
    assert.equal(await page.locator('#vtr .vtrDoc .pvT b').textContent(), 'paket.zip');
    assert.ok((await st()).open, 'Geri vitrini kapatmadı');
    await close();
  });

  await t.test('ses: medya kartından vitrinde çalar; ⋮ → Önizle ve ayrıntılar bilgilerle açar', async () => {
    await page.evaluate(async (b64) => { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await window.defterApp.chatFiles('Ses', [{ name: 'ton.wav', blob: new Blob([u], { type: 'audio/wav' }) }], 'Deneme'); }, wav().toString('base64'));
    const last = page.locator('#msgs > .msg').last();
    await last.locator('.cpCard').click();
    await page.waitForSelector('#vtr .vtrAud audio', { timeout: 10000 });
    await page.waitForFunction(() => (document.querySelector('#vtr .vtrAud audio')?.duration || 0) > 0.9);
    assert.equal(await count().then((c) => c.replace(/^\d+ \/ \d+/, 'N / M')), 'N / M • Ses — Ses · ton.wav');
    assert.deepEqual(await tools(), ['Ayrıntılar', 'İndir', 'Bağlantıyı Kopyala (kapalı)', 'Kayan Pencere', 'Tam Ekran']);
    assert.deepEqual(await openDialogs(), []);
    await shot('5-ses');
    await close();
    await last.locator('.mMore').click();
    await page.getByRole('menuitem', { name: /^Önizle ve ayrıntılar/ }).click();
    await page.waitForSelector('#vtr .vtrDoc .pvMain audio', { timeout: 10000 });
    await page.waitForSelector('#vtr .vtrDoc details.pvInfo[open]');
    assert.equal(await page.locator('#vtr .vtrDoc .pvT b').textContent(), 'ton.wav');
    await page.waitForFunction(() => /Örnekleme\s*8\.000 Hz/.test(document.querySelector('#vtr .vtrDoc .pvSide')?.innerText || ''));
    await close();
  });

  await t.test('video: vitrinde oynar, döner; kayan pencerede oynamaya devam eder, Esc küçültür', async () => {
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
    await page.waitForSelector('#vtr .vtrStage:not(.loading) .vtrVid', { timeout: 10000 });
    await page.waitForFunction(() => document.querySelector('#vtr .vtrVid')?.videoWidth === 160, null, { timeout: 10000 });
    assert.match(await count(), /• Video — renk\.webm$/);
    assert.deepEqual(await tools(), ['Sola Döndür', 'Sağa Döndür', 'Ayrıntılar', 'İndir', 'Bağlantıyı Kopyala (kapalı)', 'Kayan Pencere', 'Tam Ekran'], 'video: döndür var, yakınlaştır yok');
    await page.evaluate(() => { const v = document.querySelector('#vtr .vtrVid'); v.muted = true; v.loop = true; return v.play(); });
    await page.waitForFunction(() => document.querySelector('#vtr .vtrVid').currentTime > 0.2);
    await page.click('#vtr [aria-label="Sağa Döndür"]');
    assert.equal((await st()).rot, 90);
    const tf = await page.$eval('#vtr .vtrVid', (v) => v.style.transform);
    assert.match(tf, /rotate\(90deg\)/); assert.ok(+/scale\(([\d.]+)\)/.exec(tf)[1] < 1, `yan dönen video kutusuna sığar (${tf})`);
    await shot('6-video');
    await page.click('#vtr [aria-label="Kayan Pencere"]');
    await page.waitForSelector('#vtrFl:not([hidden]) .vtrVid');
    const t0 = await page.$eval('#vtrFl .vtrVid', (v) => v.currentTime);
    await page.fill('#q', 'ikinci soru'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Gemini cevabı 2/.test(document.querySelector('#msgs')?.innerText || ''), null, { timeout: 15000 });
    await page.waitForTimeout(400);
    const fl = await page.$eval('#vtrFl .vtrVid', (v) => ({ paused: v.paused, t: v.currentTime }));
    assert.equal(fl.paused, false, 'kayan pencerede video oynuyor');
    assert.ok(fl.t !== t0, 'video ilerledi (aynı öğe, yeniden başlamadı)');
    await shot('7-kayan-video');
    await page.click('#vtrFl [aria-label="Tam ekrana büyüt"]');
    await page.waitForSelector('#vtr:not([hidden]) .vtrStage .vtrVid');
    assert.equal(await page.$eval('#vtr .vtrVid', (v) => v.paused), false, 'büyütünce oynamaya devam');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.classVitrin.state().mode === 'fl');
    assert.equal(await page.$eval('#vtrFl .vtrVid', (v) => v.paused), false, 'Esc: oynayan video kayan pencereye küçüldü');
    await page.click('#vtrFl [aria-label="Kayan pencereyi kapat"]');
    assert.equal((await st()).open, false);
    assert.equal(await page.locator('video').count(), 0, 'kapatınca video kalmadı');
    await noHScroll('video');
  });

  await t.test('yazarken eklenen dosya da vitrinde açılır', async () => {
    await page.setInputFiles('#chatFile', [{ name: 'taslak.md', mimeType: 'text/markdown', buffer: Buffer.from('# Taslak\n\nmetin') }]);
    await page.click('#attList .attCard');
    await page.waitForFunction(() => /Taslak/.test(document.querySelector('#vtr .vtrDoc .pvStage')?.textContent || ''));
    assert.equal(await count(), '1 / 1 • Dosya — taslak.md');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.classVitrin.state().open);
  });

  await t.test('hata yok', async () => {
    assert.deepEqual(errs, []);
  });
});
