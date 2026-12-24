/* Dosyadan ve web adresinden kaynak (v2.1.32): uzun Excel/CSV listesinin son satırı da modele gider (başlık satırıyla), boş hücre yerini korur,
   tarih tarih olarak okunur; hata sayfası kaynak olmaz, PDF adresi PDF gibi okunur, cevap vermeyen adres pencereyi kilitlemez, Durdur gerçekten durdurur;
   eski Türkçe metin dosyaları bozulmaz, okunamayan dosya nedeni Türkçe söylenerek geri çevrilir.
   Ağa çıkılmaz: model ve siteler taklit edilir.
   Çalıştırma:  node --test tests/e2e/extract.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/extract.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';
import { zipOf, xlsxOf, pdfOf, win1254 } from './fixtures/dosyalar.mjs';

const KEY = 'AIzaTEST_not_a_real_key_000000000000';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const say = (text) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } }) });
const sse = (text) => ({ status: 200, headers: { ...CORS, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ choices: [{ index: 0, delta: { role: 'assistant', content: text } }] })}\n\ndata: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 7 } })}\n\ndata: [DONE]\n\n` });
const phone = process.env.E2E_DEVICE === 'phone';
const cfg = { engine: 'openai', api: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: KEY, model: 'gemini-3.5-flash-lite', provider: 'gemini' }, apiKeys: { gemini: KEY } };
const html = (body, title = 'Örnek sayfa') => ({ status: 200, headers: { ...CORS, 'content-type': 'text/html; charset=utf-8' }, body: `<!doctype html><title>${title}</title><body>${body}` });

async function openApp(t, { site, clock = false } = {}) {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((c) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify(c)); }, cfg);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const asked = [];
  await ctx.route('https://generativelanguage.googleapis.com/**', (r) => {
    const q = r.request();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (q.method() === 'GET') return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: '{"data":[{"id":"gemini-3.5-flash-lite"}]}' });
    const b = JSON.parse(q.postData() || '{}'); asked.push(b.messages.map((m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content))).join('\n'));
    return r.fulfill(b.stream ? sse('Tamam.') : say('Tamam.')).catch(() => {});
  });
  await ctx.route(/^https:\/\/[\w.]*\.example\//, (r) => site(r, new URL(r.request().url())));
  const page = await ctx.newPage(); const errs = []; if (clock) await page.clock.install();
  page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(`${base}/index.html?nocoi`);
  await page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.compact && window.defterHub && window.defterSrcAdd);
  await page.evaluate(() => window.defterApp.createNb('Dosya denemesi')); await page.waitForSelector('#srcDlg[open]');
  const nbId = await page.evaluate(() => window.defterApp.current().id);
  const openDlg = () => page.evaluate(() => { const d = document.getElementById('srcDlg'); if (!d.open) d.showModal(); });
  const closeDlg = () => page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  /* bütün defterlerin kayıtlı kaynakları (yanlış deftere düşen de görünsün) */
  const sources = () => page.evaluate(async () => (await window.defterApp.searchData()).sources.map((s) => ({ nbId: s.nbId, title: s.title, kind: s.kind, text: s.text })));
  const rows = () => page.evaluate(() => [...document.querySelectorAll('#srcJobs > *')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  /* dosya ekle penceresinden: her dosyanın satırı sonuçlanınca döner */
  const add = async (files) => {
    await openDlg(); await page.setInputFiles('#fileInput', files);
    await page.waitForFunction((names) => { const t = [...document.querySelectorAll('#srcJobs > *')].map((x) => x.textContent); return names.every((n) => t.some((x) => x.includes(n) && /Eklen/.test(x))); }, files.map((f) => f.name), { timeout: 60000 });
    return rows();
  };
  const idle = () => page.waitForFunction(() => document.querySelector('#stop')?.hidden !== false && document.querySelector('#genBar')?.hidden !== false, null, { timeout: 60000 });
  const chat = async (text) => { await closeDlg(); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); await page.fill('#q', text); await page.press('#q', 'Enter'); };
  /* soru sorar; modele giden isteğin bütün metnini döndürür */
  const ask = async (text) => { const n = asked.length; await chat(text); for (let i = 0; i < 300 && asked.length === n; i++) await page.waitForTimeout(100); await idle(); return asked[n] || ''; };
  const okCard = async () => { await page.waitForSelector('.ccAsk .ccTitle'); await page.click('.ccAsk button:has-text("Tamam")'); };
  const msgs = () => page.evaluate(() => document.querySelector('#msgs').innerText);
  return { page, errs, nbId, openDlg, closeDlg, sources, rows, add, chat, ask, idle, okCard, msgs };
}
const file = (name, buffer, mimeType = 'application/octet-stream') => ({ name, mimeType, buffer: Buffer.from(buffer) });

test('uzun liste: aranan satır başlığıyla birlikte modele gider; boş hücre ve tarih yerinde', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const app = await openApp(t);
  const head = ['No', 'Ad Soyad', 'Sınıf', 'Not'], list = Array.from({ length: 2000 }, (_, i) => [i + 1, i === 1999 ? 'Zübeyde Karahanlı' : `Öğrenci ${i + 1}`, `${9 + (i % 4)}-A`, 40 + (i % 60)]);
  await t.test('Excel: 2.001 satırlık listenin son satırı', async () => {
    const [row] = await app.add([file('ogrenciler.xlsx', xlsxOf([{ name: 'Öğrenciler', rows: [head, ...list] }]))]); assert.match(row, /Eklendi/);
    const sent = await app.ask('Zübeyde Karahanlı kaç almış?');
    assert.match(sent, /2000 \| Zübeyde Karahanlı \| 12-A \| 59/, 'aranan satır modele giden istekte'); assert.match(sent, /No \| Ad Soyad \| Sınıf \| Not/, 'başlık satırı da');
  });
  await t.test('Excel: boş telefon hücresi sütunu kaydırmaz, tarih tarih gibi, sayfa adı doğru', async () => {
    await app.add([file('borclar.xlsx', xlsxOf([{ name: 'Borçlar', rows: [['Ad', 'Telefon', 'Borç', 'Son ödeme'], ['Mehmet', null, 850, { n: 46114, s: 1 }], ['Ayşe', '0532 111 22 33', 1200, { n: 46130, s: 2 }]] }]))]);
    const sent = await app.ask('Mehmet borcunu ne zamana kadar ödeyecek?');
    assert.match(sent, /Ad \| Telefon \| Borç \| Son ödeme\nMehmet \| \| 850 \| 02\.04\.2026\nAyşe \| 0532 111 22 33 \| 1200 \| 18\.04\.2026/); assert.match(sent, /## Borçlar/);
  });
  await t.test('CSV: ayırıcı korunur, son satır başlığıyla gider', async () => {
    const rows = [head, ...list.map((r, i) => (i === 1999 ? [2000, 'Hüsnü Pamukova', '12-B', 88] : r))];
    await app.add([file('notlar.csv', '\ufeff' + rows.map((r) => r.join(';')).join('\r\n'), 'text/csv')]);
    const sent = await app.ask('Hüsnü Pamukova hangi sınıfta?');
    assert.match(sent, /2000;Hüsnü Pamukova;12-B;88/); assert.match(sent, /No;Ad Soyad;Sınıf;Not/);
  });
  assert.deepEqual(app.errs, []);
});

test('okunamayan dosya eklenmez ve nedeni söylenir; eski Türkçe metin bozulmaz', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const app = await openApp(t);
  const TR = 'Şükrü ağabey, ığdır’dan çiğ köfte getirdi. İĞÜŞÖÇ'.replace('’', "'");
  await t.test('Windows-1254, UTF-16 ve kısa dosyalar doğru okunur', async () => {
    const rows = await app.add([file('eski.txt', win1254(TR), 'text/plain'), file('altyazi.srt', win1254(`1\r\n00:00:01,000 --> 00:00:03,000\r\n${TR}\r\n`)), file('not.txt', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(TR, 'utf16le')]), 'text/plain'), file('kisa.txt', 'ğ', 'text/plain')]);
    assert.ok(rows.every((r) => /Eklendi/.test(r)), rows.join('\n'));
    const s = await app.sources(), of = (n) => s.find((x) => x.title === n)?.text || '';
    assert.equal(of('eski.txt'), TR); assert.ok(of('altyazi.srt').includes(TR)); assert.equal(of('not.txt'), TR); assert.equal(of('kisa.txt'), 'ğ');
  });
  await t.test('resim, eski Word/Excel, RTF, ZIP, sorunlu PDF: eklenmez, Türkçe neden görünür', async () => {
    const before = (await app.sources()).length, noise = (n) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 73 + (i >> 3) * 31) & 255));
    const ole = (dir) => Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(504), Buffer.from(dir, 'utf16le'), Buffer.alloc(900)]);
    const cases = [
      [file('foto.jpg', Buffer.concat([Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex'), noise(4000)]), 'image/jpeg'), /resim/i],
      [file('mektup.doc', ole('WordDocument')), /eski.*\.docx/i],
      [file('tablo.xls', ole('Workbook')), /eski.*\.xlsx/i],
      [file('gizli.docx', ole('EncryptedPackage')), /parola/i],
      [file('yazi.rtf', '{\\rtf1\\ansi Merhaba d\\u252?nya}'), /RTF.*\.docx/i],
      [file('arsiv.zip', zipOf({ 'a.txt': 'merhaba' })), /sıkıştırılmış.*aç/i],
      [file('bozuk.docx', 'PK bozuk içerik'), /bozuk/i],
      [file('kilitli.pdf', pdfOf('Gizli', { locked: true }), 'application/pdf'), /parola/i],
      [file('bozuk.pdf', '%PDF-1.4 yarım kalmış dosya', 'application/pdf'), /bozuk/i],
      [file('tarama.pdf', pdfOf(), 'application/pdf'), /taranmış/i],
    ];
    const rows = await app.add(cases.map((c) => c[0]));
    for (const [f, rx] of cases) {
      const r = rows.find((x) => x.includes(f.name)); assert.match(r, /Eklenemedi: /, `${f.name}: ${r}`); assert.match(r, rx, `${f.name}: ${r}`);
      assert.doesNotMatch(r, /password|invalid|structure|error|undefined|xml/i, r);
    }
    assert.equal((await app.sources()).length, before, 'hiçbiri kaynak olmadı');
  });
  await t.test('uzantısı yanlış ama okunabilen dosya yine okunur', async () => {
    await app.add([file('belge.bin', pdfOf('Merhaba PDF')), file('liste.zip', xlsxOf([{ name: 'S', rows: [['Ad', 'Yaş'], ['Ece', 9]] }]))]);
    const s = await app.sources(); assert.match(s.find((x) => x.title === 'belge.bin').text, /Merhaba PDF/); assert.match(s.find((x) => x.title === 'liste.zip').text, /Ad\tYaş\nEce\t9/);
  });
  assert.deepEqual(app.errs, []);
});

test('adres ekleme: hata sayfası kaynak olmaz, PDF okunur, cevap vermeyen adres kilitlemez, Durdur durdurur', { skip: !pw && 'playwright yok', timeout: 240000 }, async (t) => {
  const held = []; /* cevabı bekletilen istekler */
  const app = await openApp(t, { clock: true, site: (r, u) => {
    if (u.pathname === '/yok') return r.fulfill({ status: 404, headers: { ...CORS, 'content-type': 'text/html' }, body: '<title>404 Not Found</title><h1>Not Found</h1>' });
    if (u.pathname === '/bakim') return r.fulfill({ status: 503, headers: { ...CORS, 'content-type': 'text/html' }, body: '<title>Bakım</title><h1>Service Unavailable</h1>' });
    if (u.pathname === '/ders.pdf') return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/pdf' }, body: pdfOf('Fotosentez dersi') });
    if (u.pathname === '/indir') return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/octet-stream' }, body: pdfOf('Turunu soylemeyen PDF') });
    if (u.pathname === '/foto.jpg') return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'image/jpeg' }, body: Buffer.concat([Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex'), Buffer.alloc(900)]) });
    if (u.pathname === '/eski') return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'text/html; charset=windows-1254' }, body: Buffer.concat([Buffer.from('<title>Eski site</title><h1>'), win1254('Çığlık'), Buffer.from('</h1><p>'), win1254('Işık ve gölge'), Buffer.from('</p><ul><li>bir</li><li>iki</li></ul>')]) });
    if (u.pathname.startsWith('/yavas')) { held.push(r); return undefined; }
    return r.fulfill(html('<h1>Güneş</h1><p>Güneş bir yıldızdır.</p>', 'Güneş'));
  } });
  const { page } = app;
  const omni = async (v) => { await app.openDlg(); await page.fill('#srcOmni', v); await page.click('#srcOmniGo', { timeout: 5000 }); };
  const st = (rx) => page.waitForFunction((s) => new RegExp(s, 'i').test(document.querySelector('#srcOmniSt').textContent) && !document.querySelector('#srcOmniGo').disabled, rx.source, { timeout: 15000 }).then(() => page.textContent('#srcOmniSt'));
  const held1 = async (n) => { for (let i = 0; i < 100 && held.length < n; i++) await page.waitForTimeout(50); assert.equal(held.length, n, 'istek siteye gitti'); };
  await t.test('404 ve 503: kaynak olmaz, neden söylenir', async () => {
    await omni('https://ornek.example/yok'); await st(/bulunamadı/);
    await omni('https://ornek.example/bakim'); await st(/şu an çalışmıyor/);
    assert.deepEqual(await app.sources(), []);
  });
  await t.test('PDF adresi PDF olarak okunur (türünü söylemeyen de); resim adresi eklenmez', async () => {
    await omni('https://ornek.example/ders.pdf'); await st(/eklendi/); await omni('https://ornek.example/indir'); await st(/eklendi/);
    const s = await app.sources(), of = (u) => s.find((x) => x.text.startsWith(`Kaynak: https://ornek.example/${u}\n\n`)); assert.equal(s.length, 2);
    assert.match(of('ders.pdf').text, /Fotosentez dersi/); assert.match(of('indir').text, /Turunu soylemeyen PDF/); assert.equal(of('ders.pdf').kind, 'Web'); assert.equal(of('ders.pdf').title, 'ders.pdf');
    await omni('https://ornek.example/foto.jpg'); await st(/resim/); assert.equal((await app.sources()).length, 2);
  });
  await t.test('eski harf kodlu sayfa doğru okunur, satırlar yapışmaz', async () => {
    await omni('https://ornek.example/eski'); await st(/eklendi/);
    const s = (await app.sources()).find((x) => x.title === 'Eski site'); assert.match(s.text, /Çığlık\s*\n+Işık ve gölge\s*\n+\W*bir\s*\n+\W*iki/);
  });
  await t.test('cevap vermeyen adres: kendiliğinden vazgeçer, düğme geri gelir', async () => {
    const n = (await app.sources()).length; await omni('https://ornek.example/yavas1'); await held1(1);
    await page.clock.fastForward(25000); const m = await st(/cevap vermedi/); assert.doesNotMatch(m, /abort|signal|CORS/i);
    assert.equal(await page.inputValue('#srcOmni'), 'https://ornek.example/yavas1', 'yazılan adres kutuda kalır'); assert.equal((await app.sources()).length, n);
  });
  await t.test('okunurken pencere kapatılırsa iş durur; yeniden açınca hemen kullanılabilir', async () => {
    const n = (await app.sources()).length; await omni('https://ornek.example/yavas2'); await held1(2);
    await app.closeDlg(); await app.openDlg(); assert.equal(await page.isDisabled('#srcOmniGo'), false, 'Ekle düğmesi açık');
    await omni('https://ornek.example/gunes'); await st(/eklendi/);
    await held[1].fulfill(html('<p>Geç gelen sayfa</p>', 'Geç')).catch(() => {}); await page.waitForTimeout(400);
    const s = await app.sources(); assert.equal(s.length, n + 1); assert.ok(!s.some((x) => x.title === 'Geç')); assert.match(await page.textContent('#srcOmniSt'), /Güneş.*eklendi/);
  });
  await t.test('sohbetten "… kaynak ekle": adres kayıtta kalır, türü Web', async () => {
    await app.chat('https://ornek.example/sayfa?no=7 kaynak ekle'); await app.okCard(); await page.waitForFunction(() => /Kaynak eklendi · Güneş/.test(document.querySelector('#msgs').innerText)); await app.idle();
    const s = (await app.sources()).find((x) => /no=7/.test(x.text)); assert.ok(s, 'adres kaynağın içinde'); assert.equal(s.kind, 'Web'); assert.match(s.text, /^Kaynak: https:\/\/ornek\.example\/sayfa\?no=7\n\n/);
  });
  await t.test('sohbetten eklerken Durdur: sayfa sonradan gelse de hiçbir deftere eklenmez', async () => {
    const n = (await app.sources()).length; await app.chat('https://ornek.example/yavas3 kaynak ekle'); await app.okCard(); await held1(3);
    await page.click('#stop'); await page.waitForFunction(() => /durduruldu/.test(document.querySelector('#msgs').innerText));
    await page.evaluate(() => window.defterApp.createNb('Öbür defter')); await page.waitForTimeout(200);
    await held[2].fulfill(html('<p>Geç gelen sayfa</p>', 'Geç')).catch(() => {}); await page.waitForTimeout(600);
    assert.equal((await app.sources()).length, n);
  });
  await t.test('Web panelindeki "Sayfayı ekle": hata sayfasını eklemez, gerçek nedeni yazar; doğru adresi ekler', async () => {
    const n = (await app.sources()).length; await app.closeDlg(); await page.evaluate(() => window.defterHub.open('web'));
    const b = page.locator('button:has-text("Sayfayı ekle")'), box = page.locator('.hbRow', { has: b }).locator('input'), stat = (rx) => page.waitForFunction((s) => [...document.querySelectorAll('.hbStat')].some((x) => new RegExp(s, 'i').test(x.textContent)), rx.source, { timeout: 15000 });
    await box.fill('https://ornek.example/yok'); await b.click(); await stat(/Eklenemedi: Sayfa bulunamadı/); assert.equal((await app.sources()).length, n);
    await box.fill('https://ornek.example/panel'); await b.click(); await stat(/Güneş.*eklendi/); const s = await app.sources(); assert.equal(s.length, n + 1); assert.ok(s.some((x) => x.text.startsWith('Kaynak: https://ornek.example/panel\n\n')));
  });
  await t.test('iptal: belge çözülürken ya da baştan durdurulmuşken de hemen biter', async () => {
    const r = await page.evaluate(async () => {
      const c = new AbortController(), real = window.defterApp.readFile; window.defterApp.readFile = () => new Promise(() => {}); setTimeout(() => c.abort(), 300); const out = [];
      for (const s of [c.signal, c.signal]) out.push(await window.defterHub.gen.page('https://ornek.example/ders.pdf', { signal: s }).then(() => 'bitti', (e) => e.code)); window.defterApp.readFile = real; return out;
    }); assert.deepEqual(r, ['ABORT', 'ABORT']);
  });
  assert.deepEqual(app.errs, []);
});
