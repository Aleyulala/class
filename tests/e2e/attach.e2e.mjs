/* Sohbete dosya ekleme: + → Dosya ekle, "dosya ekle" komutu ve eklenen dosyanın metninin modele gitmesi.
   Kullanıcı bildirimi (v2.1.29): "chate add files eklenmiyor". Özellik vardı ama "+" balonunun içinde saklıydı, boş sohbet yazısı da
   kullanıcıyı Kaynaklar'a yolluyordu. Beklenen: + menüsünün ilk satırı Dosya ekle (kutuda ayrıca ataş durmaz); "dosya ekle" yazınca dosya seçme penceresi;
   PDF, Word ve metin dosyasının içeriği modele giden istekte; görsel ve okunamayan dosyada açık bilgi.
   Ağa çıkılmaz: model bellekte üretilen küçücük test modelidir (tinygguf.mjs), cevabı anlamsızdır.
   Çalıştırma:  node --test tests/e2e/attach.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/attach.e2e.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { pw, serve, appContext } from './helpers.mjs';
import { tinyGguf } from './tinygguf.mjs';
import { makeDocx } from '../../docs/agents/filemake.js';

const phone = process.env.E2E_DEVICE === 'phone';

/* tek sayfalık geçerli PDF: her satır ayrı yazı nesnesi (pdf.js gerçekten okur) */
function pdf(lines) {
  const objs = [];
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[2] = '<< /Type /Pages /Kids [4 0 R] /Count 1 >>';
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  const s = lines.map((l, i) => `BT /F1 14 Tf 72 ${720 - i * 24} Td (${l}) Tj ET`).join('\n');
  objs[4] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>';
  objs[5] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
  let out = '%PDF-1.4\n'; const off = [];
  for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const x = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${off.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
/* 40×30 gerçek PNG */
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(w = 40, h = 30) {
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h, 120);
  for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

async function open(t) {
  const srv = await serve(); t.after(() => srv.close());
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript(() => localStorage.setItem('defter-theme', 'dark'));
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  const base = `http://127.0.0.1:${srv.address().port}/index.html?nocoi`;
  await page.goto(base); await page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.compact);
  await page.evaluate(() => window.defterApp.createNb('Dosya denemesi')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  const toChat = async () => { await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); };
  await toChat();
  const box = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, hit: !!top && (top === e || e.contains(top)), vw: innerWidth, vh: innerHeight }; }, sel);
  /* dosya seçme penceresini açan eylem + seçilen dosyalar */
  const pick = async (act, files) => { const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 8000 }), act()]); if (files) await fc.setFiles(files); return fc; };
  const atts = () => page.evaluate(() => (document.querySelector('#attList').hidden ? [] : [...document.querySelectorAll('#attList > *')].map((x) => x.innerText.replace(/\s+/g, ' ').trim())));
  const msgs = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].map((m) => m.innerText.replace(/\s+/g, ' ').trim()));
  const txt = (name, body) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(body, 'utf8') });
  return { page, errs, base, toChat, box, pick, atts, msgs, txt };
}

test('+ → Dosya ekle ve "dosya ekle" komutu', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const A = await open(t); const { page, box, pick, atts, msgs, txt } = A;

  const plusAtt = async () => { await page.click('#plusBtn'); await page.click('#attBtn'); };

  await t.test('kutuda yalnız + ve Gönder: boşken de yazınca da; ataş ve mikrofon + menüsünde; kutu tek satır ve taşmıyor', async () => {
    const gorunen = () => page.evaluate(() => [...document.querySelectorAll('#composer button')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map((b) => b.id));
    const p = await box('#plusBtn'), s = await box('#send'), k = await box('#composer'); assert.deepEqual(await gorunen(), ['plusBtn', 'send'], 'boşken');
    for (const [ad, r] of [['+', p], ['Gönder', s]]) { assert.ok(r?.hit, `${ad} görünür, üstü örtülü değil`); assert.ok(r.w >= 40 && r.h >= 40, `${ad} dokunulacak kadar büyük (${r.w}×${r.h})`); assert.ok(r.x >= 0 && r.right <= r.vw && r.y >= 0 && r.y + r.h <= r.vh, `${ad} ekranın içinde`); }
    assert.ok(p.right <= s.x + 1 && Math.abs(s.y - p.y) < 2, '+ solda, Gönder sağda, aynı satırda'); assert.ok(k.h <= 62, `boş kutu tek satır (${k.h} px)`);
    const renk = () => page.evaluate(() => getComputedStyle(document.querySelector('#send')).backgroundColor), soluk = await renk();
    await page.fill('#q', 'merhaba'); await page.waitForTimeout(250); assert.deepEqual(await gorunen(), ['plusBtn', 'send'], 'yazı varken'); assert.notEqual(await renk(), soluk, 'yazınca Gönder dolar'); const s2 = await box('#send'); assert.ok(Math.abs(s2.x - s.x) < 1 && Math.abs(s2.w - s.w) < 1, 'yazınca düğmeler yerinden oynamaz'); await page.fill('#q', '');
    assert.equal(await page.evaluate(() => { const f = document.querySelector('#composer'), q = document.querySelector('#q'); return f.scrollWidth <= f.clientWidth + 1 && q.clientWidth > 150; }), true, 'kutu yana taşmıyor, yazıya yer kalıyor');
    assert.equal(await page.locator('#clipBtn').count(), 0); assert.equal(await page.locator('#plusPop > #micBtn').count(), 1);
  });

  await t.test('boş sohbet yazısı dosyanın sohbetten eklendiğini söyler', async () => {
    const w = await page.textContent('#msgs .welcome');
    assert.match(w, /\+ → Dosya ekle/); assert.doesNotMatch(w, /Kaynaklar’dan PDF|Soldan PDF/);
  });

  await t.test('+ → Dosya ekle dosya seçme penceresini açar; seçilen dosya kart olarak görünür', async () => {
    const fc = await pick(plusAtt, [txt('toplanti-notu.txt', 'Gizli sözcük KAPLUMBAĞA-42.\nToplantı perşembe 14:30.\n')]);
    assert.equal(fc.isMultiple(), true, 'birden çok dosya seçilebilir');
    await page.waitForFunction(() => !document.querySelector('#attList').hidden);
    const a = await atts(); assert.equal(a.length, 1);
    assert.match(a[0], /toplanti-notu\.txt/); assert.match(a[0], /kaynak olarak eklenecek · model okur/);
    assert.equal(await page.evaluate(() => document.querySelector('#plusPop').hidden), true, '+ balonu seçince kapandı');
    const s = await box('#send'); assert.ok(s.hit && s.w >= 40, 'yalnız dosya varken de Gönder görünür');
  });

  await t.test('"dosya ekle" yazınca seçme penceresi açılır, sohbete düğmeli kart düşer; modele gitmez', async () => {
    const n = (await msgs()).length;
    await page.fill('#q', 'dosya ekle');
    await pick(() => page.press('#q', 'Enter'), [txt('ikinci.txt', 'İkinci dosya.')]);
    await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2, n);
    const m = await msgs();
    assert.match(m.at(-2), /dosya ekle/); assert.match(m.at(-1), /Dosya seçme penceresini açtım/); assert.match(m.at(-1), /\+ → Dosya ekle/);
    assert.doesNotMatch(m.join('\n'), /Model seçimi|Model yüklenmedi|Düşünüyor/, 'komut modele soru diye gitmedi');
    assert.equal(await page.inputValue('#q'), '', 'kutu temizlendi');
    await page.waitForFunction(() => document.querySelectorAll('#attList > *').length === 2);
    assert.match((await atts())[1], /ikinci\.txt/);
  });

  await t.test('karttaki "Dosya seç" düğmesi de pencereyi açar; sayfa yenilenince de çalışır', async () => {
    assert.equal(await page.locator('#msgs .pickBtn').count(), 1);
    await pick(() => page.locator('#msgs .pickBtn').click(), [txt('ucuncu.txt', 'Üçüncü dosya.')]);
    await page.waitForFunction(() => document.querySelectorAll('#attList > *').length === 3);
    await page.waitForTimeout(300);
    await page.reload(); await page.waitForFunction(() => window.defterApp?.compact && document.querySelector('#msgs .pickBtn'), null, { timeout: 20000 }); await A.toChat();
    await pick(() => page.locator('#msgs .pickBtn').click(), [txt('dorduncu.txt', 'Dördüncü dosya.')]);
    await page.waitForFunction(() => document.querySelectorAll('#attList > *').length === 1);
    assert.match((await atts())[0], /dorduncu\.txt/);
  });

  await t.test('yakın söyleyişler ve "nasıl eklenir" sorusu da aynı karta gider; başka cümleler karışmaz', async () => {
    for (const q of ['pdf yükle', 'sohbete resim eklemek istiyorum', 'dosya nasıl eklenir?']) {
      const n = (await msgs()).length; await page.fill('#q', q);
      await pick(() => page.press('#q', 'Enter'));
      await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2, n);
      assert.match((await msgs()).at(-1), /Dosya seçme penceresini açtım/, q);
    }
    /* komut balonu (cmd) ve "Komutlar" cevabı uygulama gevezeliğidir: modelin göreceği geçmişe girmez */
    await page.waitForTimeout(300);
    const st = await page.evaluate(async () => ((await window.defterApp.db.get('chat:' + window.defterApp.current().id)) || []).slice(-2).map((m) => ({ role: m.role, cmd: !!m.cmd, via: m.via || '', pick: !!m.pick })));
    assert.deepEqual(st, [{ role: 'user', cmd: true, via: '', pick: false }, { role: 'assistant', cmd: false, via: 'Komutlar', pick: true }]);
  });

  await t.test('bekleyen bir kartın cevabıysa ("flash oynat" → "dosya seç") o karta gider; dosya komutu araya girmez', async () => {
    while (await page.locator('#attList .attRm').count()) await page.locator('#attList .attRm').first().click(); /* bekleyen ekler kutudan çıkarılır */
    await page.waitForFunction(() => document.querySelector('#attList').hidden);
    await page.fill('#q', 'flash oynat'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => /Hangi Flash dosyasını oynatayım/.test(document.querySelector('.ccFlash')?.innerText || ''), null, { timeout: 15000 });
    const n = await page.locator('#msgs .pickBtn').count();
    await page.fill('#q', 'dosya seç');
    const fc = await pick(() => page.press('#q', 'Enter'));
    assert.equal(fc.isMultiple(), false, 'açılan pencere Flash kartının tek dosyalık (.swf) seçicisi');
    assert.equal(await page.evaluate((el) => el.accept, await fc.element()), '.swf,application/x-shockwave-flash');
    assert.equal(await page.locator('#msgs .pickBtn').count(), n, '"dosya ekle" kartı düşmedi');
    await page.fill('#q', 'vazgeç'); await page.press('#q', 'Enter');
    await page.waitForFunction(() => !document.querySelector('.ccFlash'), null, { timeout: 15000 });
  });

  await t.test('sesli yol (submitText): "dosya ekle" modele gitmez; düğmeli kart düşer ve ne yapılacağı söylenir', async () => {
    const n = (await msgs()).length;
    const said = await page.evaluate(() => window.defterApp.submitText('dosya ekle', { voice: true }));
    assert.match(said, /Dosya seç düğmesine dokun|Dosya seçme penceresini açtım/);
    await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length >= k + 2, n);
    assert.match((await msgs()).at(-1), /Dosya seç/);
    assert.equal(await page.locator('#msgs > .msg').last().locator('.pickBtn').count(), 1, 'kartta “Dosya seç” düğmesi var');
  });

  await t.test('sürükleyip bırakılan dosya da eklenir', async () => {
    const before = (await atts()).length;
    await page.evaluate(() => {
      const dt = new DataTransfer(); dt.items.add(new File(['Sürüklenen dosya.'], 'surukle.txt', { type: 'text/plain' }));
      const pc = document.querySelector('#panelChat');
      for (const type of ['dragenter', 'dragover', 'drop']) pc.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    });
    await page.waitForFunction((k) => document.querySelectorAll('#attList > *').length === k + 1, before);
    assert.match((await atts()).at(-1), /surukle\.txt/);
  });

  assert.deepEqual(A.errs, [], 'sayfa hatası yok');
});

test('Eklenen dosyanın metni modele gider: metin, PDF, Word; görsel ve okunamayan dosyada açık bilgi', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const A = await open(t); const { page, pick, atts, msgs, txt } = A;
  /* modeli diskten yükle: ekran kartı kapalı (telefondaki varsayılan) */
  await page.evaluate(() => { document.querySelector('#modelDlg').showModal(); for (const d of document.querySelectorAll('#modelDlg details')) d.open = true; });
  await page.setInputFiles('#ggufFile', { name: 'tiny.gguf', mimeType: 'application/octet-stream', buffer: tinyGguf() });
  await page.selectOption('#nctx', '4096');
  await page.evaluate(() => { const g = document.querySelector('#useGpu'); if (g?.checked) g.click(); document.querySelector('#loadBtn').click(); });
  await page.waitForFunction(() => window.defterApp.engine.kind === 'wllama', null, { timeout: 120000 });
  await A.toChat();
  await page.evaluate(() => {
    window.__cap = [];
    const w = window.defterApp.engine.wllama; const orig = w.createChatCompletion.bind(w);
    w.createChatCompletion = async (o) => { window.__cap.push(o.messages.map((m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content))).join('\n')); return orig(o); };
  });
  const idle = () => page.waitForFunction(() => document.querySelector('#stop')?.hidden !== false && document.querySelector('#genBar')?.hidden !== false, null, { timeout: 120000 });
  /* Sorunun kendi satırı ve ardındaki cevap beklenir. Satır saymak yetmiyordu: iki dosyada iki "Kaynak eklendi" satırı sorudan önce düşer; yüklü makinede
     okuma işi bitmiş, cevap işi daha başlamamışken "boşta" sanılıyor, sıradaki soru cevap sürerken gönderilip reddediliyordu. */
  const ask = async (q) => {
    const n = (await msgs()).length; await page.fill('#q', q); await page.press('#q', 'Enter');
    await page.waitForFunction(([k, s]) => { const a = [...document.querySelectorAll('#msgs > .msg')].slice(k), i = a.findIndex((m) => m.classList.contains('me') && m.innerText.includes(s)); return i >= 0 && a.length > i + 1; }, [n, q], { timeout: 120000 });
    await idle(); await page.waitForTimeout(700); /* "Kaynak eklendi" satırı yarım saniye sonra düşer */
    return page.evaluate(() => window.__cap.splice(0));
  };
  const sources = () => page.evaluate(async () => (await window.defterApp.db.all('sources')).filter((s) => s.nbId === window.defterApp.current().id).map((s) => s.title || s.name || ''));
  const attach = (files) => pick(async () => { await page.click('#plusBtn'); await page.click('#attBtn'); }, files);

  await t.test('metin dosyası: içerik istekte, dosya kaynaklara da eklenir, kutudaki kart gider', async () => {
    await attach([txt('toplanti-notu.txt', 'Gizli sözcük KAPLUMBAĞA-42 bu dosyada yazıyor.\nToplantı perşembe günü saat 14:30’da, üçüncü katta.\n')]);
    await page.waitForFunction(() => !document.querySelector('#attList').hidden);
    const cap = await ask('bu dosyada gizli sözcük ne?');
    assert.ok(cap.length >= 1, 'modele istek gitti');
    assert.match(cap[0], /KAPLUMBAĞA-42/, 'dosyanın metni istekte');
    assert.match(cap[0], /toplanti-notu\.txt/, 'dosyanın adı istekte');
    assert.match(cap[0], /bu dosyada gizli sözcük ne\?/, 'soru istekte');
    assert.deepEqual(await atts(), [], 'gönderince kutudaki kart gitti');
    assert.ok((await sources()).some((s) => /toplanti-notu/.test(s)), 'dosya kaynaklara eklendi');
    assert.match((await msgs()).join('\n'), /Kaynak eklendi/);
  });

  await t.test('kutuda dosya beklerken "bu dosyayı ekle" yazınca mesaj ekiyle gider; seçme penceresi yeniden açılmaz', async () => {
    await attach([txt('ek-notu.txt', 'Bu dosyada ZÜRAFA-7 sözcüğü geçiyor.\n')]);
    await page.waitForFunction(() => !document.querySelector('#attList').hidden);
    let opened = 0; const on = () => { opened++; }; page.on('filechooser', on);
    const cards = await page.locator('#msgs .pickBtn').count();
    const cap = await ask('bu dosyayı ekle');
    page.off('filechooser', on);
    assert.equal(opened, 0, 'dosya seçme penceresi açılmadı');
    assert.equal(await page.locator('#msgs .pickBtn').count(), cards, '"dosya ekle" kartı düşmedi');
    assert.ok(cap.length >= 1, 'modele istek gitti');
    assert.match(cap[0], /ZÜRAFA-7/, 'dosyanın metni istekte');
    assert.deepEqual(await atts(), [], 'kutudaki kart gitti');
    assert.ok((await sources()).some((x) => /ek-notu/.test(x)), 'dosya kaynaklara eklendi');
  });

  await t.test('PDF: yazısı okunur ve istekte gider', async () => {
    await attach([{ name: 'rapor.pdf', mimeType: 'application/pdf', buffer: pdf(['Rapor basligi: yillik degerlendirme', 'Gizli sozcuk PAPATYA-19 ikinci satirda', 'Butce 12500 lira olarak onaylandi']) }]);
    await page.waitForFunction(() => !document.querySelector('#attList').hidden);
    assert.match((await atts())[0], /rapor\.pdf.*kaynak olarak eklenecek · model okur/);
    const cap = await ask('pdf’teki gizli sözcük ne?');
    assert.match(cap[0], /PAPATYA-19/, 'PDF’in yazısı istekte');
    assert.ok((await sources()).some((s) => /rapor/.test(s)), 'PDF kaynaklara eklendi');
  });

  await t.test('Word (.docx): yazısı okunur ve istekte gider', async () => {
    const doc = Buffer.from(makeDocx('# Teslim planı\n\nParola sözcüğü ZÜMRÜT-77 bu belgede yazıyor.\n\n- Teslim tarihi 3 Mart Salı\n- Sorumlu Defne Yıldız', { title: 'Teslim planı' }));
    await attach([{ name: 'teslim-plani.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: doc }]);
    await page.waitForFunction(() => !document.querySelector('#attList').hidden);
    assert.match((await atts())[0], /teslim-plani\.docx.*kaynak olarak eklenecek · model okur/);
    const cap = await ask('belgede parola ne?');
    assert.match(cap[0], /ZÜMRÜT-77/, 'Word belgesinin yazısı istekte');
    assert.ok((await sources()).some((s) => /teslim-plani/.test(s)), 'belge kaynaklara eklendi');
  });

  await t.test('birden çok dosya birlikte eklenir; ikisinin de metni gider', async () => {
    await attach([txt('a-notu.txt', 'Birinci dosyanın anahtarı LEYLEK-05.'), txt('b-notu.txt', 'İkinci dosyanın anahtarı KIRLANGIÇ-88.')]);
    await page.waitForFunction(() => document.querySelectorAll('#attList > *').length === 2);
    const cap = await ask('iki dosyadaki anahtarlar ne?');
    assert.match(cap[0], /LEYLEK-05/); assert.match(cap[0], /KIRLANGIÇ-88/);
  });

  await t.test('görsel: bu model göremiyorsa kartta açıkça yazar; okunamayan dosyada "yalnızca ad gider"', async () => {
    await attach([{ name: 'foto.png', mimeType: 'image/png', buffer: png() }, { name: 'arsiv.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([0, 1, 2, 3, 250, 251, 252, 0, 9, 8]) }]);
    await page.waitForFunction(() => document.querySelectorAll('#attList > *').length === 2);
    const a = await atts();
    assert.match(a[0], /foto\.png.*görsel · model görmez/, 'görselin modele gitmeyeceği yazıyor');
    assert.match(a[1], /arsiv\.bin.*okunamaz, yalnızca ad gider/);
    const cap = await ask('bu iki dosya ne?');
    assert.match(cap[0], /foto\.png/); assert.match(cap[0], /arsiv\.bin/);
    assert.doesNotMatch(cap[0], /\u0000/, 'ikili içerik isteğe karışmadı');
  });

  assert.deepEqual(A.errs, [], 'sayfa hatası yok');
});
