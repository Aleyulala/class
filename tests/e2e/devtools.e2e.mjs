/* Cihaz yöneticisi, mini görev ajanları, ekip işi, fotoğraf gizliliği ve kişiselleştirme — hepsi sohbetten yazıyla, adım adım.
   Uçtan uca, gerçek tarayıcı; ağ TEST TAKLİDİ (sahte yerel model sunucusu; gerçek anahtar yok).
   Çalıştırma:  node --test tests/e2e/devtools.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/devtools.e2e.mjs
   - mini ajan: oluşturma sihirbazı (görev → izinli kaynaklar → sonuç yeri → ad), çalıştırma; modele giden istekte İZİNSİZ kaynak YOK
   - e-posta taslağı nota yazılır (gönderilmez); ajanlarım → menü → sil
   - ekip işi: plan → onay → kaynak → sonuç; alt görevler sırayla (yerel model aynı anda tek iş yapar; taklit sunucuda eşzamanlı istek sayılır) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';
const QKEY = 'gsk_TESTabcdefghijklmnopqrstuvwxyz0123';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const json = (status, obj) => ({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(obj) });
const reply = (text) => json(200, { choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 40, completion_tokens: 6, total_tokens: 46 } });
const sys = (b) => String((b.messages || []).find((m) => m.role === 'system')?.content || (b.messages || [])[0]?.content || '');
const allText = (b) => (b.messages || []).map((m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content))).join('\n');
const SECRET = 'GIZLI-MAAS-4815';
/* EXIF APP1: Make "Acme", yön 6, GPS 41.01 K / 29 D (Node testindeki eşleniğiyle aynı yapı) */
function exifApp1() {
  const T = []; const w16 = (v) => T.push((v >> 8) & 255, v & 255); const w32 = (v) => { w16((v >>> 16) & 0xffff); w16(v & 0xffff); };
  T.push(0x4d, 0x4d); w16(42); w32(8);
  const ifd0End = 8 + 2 + 3 * 12 + 4; const makeOfs = ifd0End; const gpsOfs = makeOfs + 6;
  w16(3); w16(0x010f); w16(2); w32(5); w32(makeOfs); w16(0x0112); w16(3); w32(1); w16(6); w16(0); w16(0x8825); w16(4); w32(1); w32(gpsOfs); w32(0);
  T.push(...Buffer.from('Acme\0'), 0);
  const latOfs = gpsOfs + 2 + 4 * 12 + 4, lonOfs = latOfs + 24;
  w16(4); w16(1); w16(2); w32(2); T.push(0x4e, 0, 0, 0); w16(2); w16(5); w32(3); w32(latOfs); w16(3); w16(2); w32(2); T.push(0x45, 0, 0, 0); w16(4); w16(5); w32(3); w32(lonOfs); w32(0);
  for (const [a, b] of [[41, 1], [0, 1], [3600, 100], [29, 1], [0, 1], [0, 1]]) { w32(a); w32(b); }
  const exif = [...Buffer.from('Exif\0\0'), ...T];
  return [0xff, 0xe1, ((exif.length + 2) >> 8) & 255, (exif.length + 2) & 255, ...exif];
}

test('Cihaz araçları ve mini ajanlar sohbetten', { skip: !pw && 'playwright yok', timeout: 300000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  /* sohbet: bilgisayardaki Ollama (anahtarlı) — taklit */
  await ctx.addInitScript((k) => { if (!localStorage.getItem('class-cfg')) localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'http://localhost:11434/v1', key: k, model: 'gemma3:4b', provider: 'ollama' } })); }, QKEY);
  /* titreşim: çağrılar kaydedilir (gerçek motor test edilemez) */
  await ctx.addInitScript(() => { window.__vib = []; navigator.vibrate = (p) => { window.__vib.push(Array.isArray(p) ? p : [p]); return true; }; });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/^http:\/\/(localhost|127\.0\.0\.1):1234\//, (r) => r.abort('failed'));
  const seen = []; let inflight = 0, peak = 0;
  await ctx.route('http://localhost:11434/**', async (r) => {
    const req = r.request();
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (/\/api\/tags$/.test(r.request().url())) return r.fulfill({ status: 404, headers: CORS });
    if (new URL(req.url()).pathname.endsWith('/models')) return r.fulfill(json(200, { data: [{ id: 'gemma3:4b' }] }));
    const b = JSON.parse(req.postData() || '{}'); seen.push(b);
    const s = sys(b);
    if (/alt göreve böl/.test(s)) return r.fulfill(reply('[{"title":"Özet","task":"Fizik notlarını 3 cümlede özetle"},{"title":"Sorular","task":"Fizik notlarından 3 soru yaz"},{"title":"Sözlük","task":"Fizik notlarındaki terimlerden sözlük yap"}]'));
    if (/sonuçlarını tek, düzenli bir cevapta birleştir/.test(s)) return r.fulfill(reply('Birleşik çalışma kâğıdı: özet, sorular ve sözlük bir arada.'));
    if (/Ekip üyesi/.test(s)) { inflight++; peak = Math.max(peak, inflight); await new Promise((x) => setTimeout(x, 700)); inflight--; return r.fulfill(reply('Alt görev tamam.')); }
    if (/e-posta taslağı/.test(s)) return r.fulfill(reply('Konu: Toplantı ertelendi\n\nMerhaba,\nYarınki toplantı haftaya ertelendi.\nSevgiler'));
    if (/mini görev ajanısın/.test(s)) return r.fulfill(reply('Özet: Işık hem dalga hem parçacıktır [Fizik notları].'));
    return r.fulfill(reply('Sohbet cevabı.'));
  });

  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|CORS|Access-Control|net::ERR|\/api\//.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Mini ajanlar', quiet: true })); await page.waitForTimeout(400);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  await page.evaluate((sec) => Promise.all([
    window.defterApp.addSource('Maaş tablosu', `Personel maaşları: ${sec}. Bu kaynak gizlidir.`, 'Metin', '', { silent: true }),
    window.defterApp.addSource('Fizik notları', 'Işık hem dalga hem parçacık gibi davranır.\n\nBuna dalga-parçacık ikiliği denir.', 'Metin', '', { silent: true }),
  ]), SECRET);
  const say = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const waitTitle = (sel, re) => page.waitForFunction(([s, src]) => new RegExp(src).test([...document.querySelectorAll(`${s} .ccTitle`)].at(-1)?.textContent || ''), [sel, re.source], { timeout: 15000 });
  const doneLines = (sel) => page.$$eval(`${sel} .ccDone li`, (a) => a.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  const lastMsg = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || '');
  const waitLast = (re, ms = 20000) => page.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), re.source, { timeout: ms });
  const shot = async (name, sel) => { if (!SHOTS) return; await page.waitForTimeout(300); const c = page.locator(sel).last(); await c.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'tel' : 'pc'}.png` }); };

  await t.test('mini ajan: oluştur (görev → kaynak seç → sonuç → ad)', async () => {
    await say('mini ajan oluştur: fizik notlarımı özetlesin');
    await waitTitle('.ccMini', /hangi kaynakları görebilsin\?/);
    await shot('mini-1-kaynak', '.ccMini');
    await say('seçerek');
    await waitTitle('.ccMini', /Dokunarak seç/);
    await page.locator('.ccMini .ccOpt', { hasText: 'Fizik notları' }).last().click();
    await page.waitForFunction(() => [...document.querySelectorAll('.ccMini .ccOpt b')].some((b) => /^✓ Fizik notları/.test(b.textContent)));
    assert.equal(await page.locator('.ccMini .ccDone li').count(), 0, 'dokunarak seçmek ✓ satırı eklemez');
    await shot('mini-2-sec', '.ccMini');
    await say('bitti');
    await waitTitle('.ccMini', /Sonuç nereye gitsin\?/);
    await say('sohbete');
    await waitTitle('.ccMini', /ajanın adı ne olsun\?/);
    await say('not');
    await page.waitForFunction(() => /komut sözcüğü/.test(document.querySelector('.ccMini .ccNeed')?.textContent || ''));
    await say('tamam');
    await waitLast(/Özetçi hazır/);
    const t2 = await lastMsg();
    assert.match(t2, /Görebildiği kaynaklar: “Fizik notları”/);
    assert.match(t2, /@Özetçi/);
    assert.doesNotMatch(t2, /Maaş/);
    await shot('mini-3-hazir', '#msgs > .msg');
  });

  await t.test('mini ajan: çağır → onay → yalnız izinli kaynak modele gider', async () => {
    const before = seen.length;
    await say('@Özetçi');
    await waitTitle('.ccAsk', /Özetçi ajanını çağırayım mı\?/);
    await say('tamam');
    await waitLast(/Işık hem dalga/);
    await page.waitForFunction(() => ![...document.querySelectorAll('#msgs > .msg')].at(-1)?.querySelector('.mLiveSec'), null, { timeout: 15000 }).catch(() => {});
    const req = seen.slice(before).find((b) => /mini görev ajanısın/.test(sys(b)));
    assert.ok(req, 'mini ajan isteği gitti');
    assert.match(allText(req), /dalga-parçacık ikiliği/, 'izinli kaynak istekte');
    assert.doesNotMatch(allText(req), new RegExp(SECRET), 'izinsiz kaynak istekte YOK');
    assert.doesNotMatch(allText(req), /Maaş tablosu/);
    const t3 = await lastMsg();
    assert.match(t3, /görmediği: 1 kaynak/);
    await shot('mini-4-cevap', '#msgs > .msg');
  });

  await t.test('mini ajan: e-posta taslağı nota yazılır (gönderilmez)', async () => {
    await say('mini ajan oluştur: e-posta taslağı yazsın');
    await waitTitle('.ccMini', /hangi kaynakları görebilsin\?/);
    await say('hiçbiri');
    await waitTitle('.ccMini', /Sonuç nereye gitsin\?/);
    await say('e-posta');
    await waitTitle('.ccMini', /ajanın adı ne olsun\?/);
    await say('Postacı');
    await waitLast(/Postacı hazır/);
    const before = seen.length;
    await say('Postacı: yarınki toplantının ertelendiğini yaz');
    await waitTitle('.ccAsk', /Postacı ajanını çağırayım mı\?/);
    await say('tamam');
    await waitLast(/Class e-posta göndermez/);
    const req = seen.slice(before).find((b) => /mini görev ajanısın/.test(sys(b)));
    assert.doesNotMatch(allText(req), /dalga|GIZLI/, 'kaynaksız ajana kaynak gitmez');
    const notes = await page.evaluate(async () => (await window.defterApp.searchData()).notes.map((n) => [n.title, n.text]));
    const mail = notes.find(([title]) => /^E-posta taslağı: Toplantı ertelendi/.test(title));
    assert.ok(mail, 'taslak nota yazıldı: ' + JSON.stringify(notes.map((n) => n[0])));
    assert.match(mail[1], /^Konu: Toplantı ertelendi\n\nMerhaba/);
  });

  await t.test('ajanlarım → menü → sil', async () => {
    await say('ajanlarım');
    await waitTitle('.ccMini', /2 mini ajan var/);
    await shot('mini-5-liste', '.ccMini');
    await say('2');
    await waitTitle('.ccMini', /Postacı: ne yapalım\?/);
    await say('sil');
    await waitTitle('.ccMini', /Postacı silinsin mi\?/);
    await say('evet');
    await waitTitle('.ccMini', /1 mini ajan var/);
    assert.match(await page.locator('.ccMini .ccNeed').last().textContent(), /Postacı silindi/);
    const kv = await page.evaluate(async () => { const nb = window.defterApp.current(); return (await window.defterApp.db.get('mini:' + nb.id)) || []; });
    assert.deepEqual(kv.map((a) => a.name), ['Özetçi']);
    await say('kapat');
    await waitLast(/1 mini ajan/);
  });

  await t.test('ekip işi: plan → onay → kaynak → sonuç; alt görevler sırayla', async () => {
    peak = 0;
    await say('ekip işi: fizik notlarından özet, 3 soru ve sözlük hazırla');
    await waitTitle('.ccMini', /3 alt göreve böldüm/);
    assert.equal(await page.locator('.ccMini .miniPlan li').count(), 3);
    await shot('ekip-1-plan', '.ccMini');
    await say('evet');
    await waitTitle('.ccMini', /Ekip hangi kaynakları görebilsin\?/);
    await say('fizik notları');
    await waitTitle('.ccMini', /Sonuç nereye gitsin\?/);
    await say('1');
    await waitLast(/Birleşik çalışma kâğıdı/, 30000);
    await page.waitForFunction(() => /3 alt görev · sırayla[^·]* · süre/.test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), null, { timeout: 15000 });
    assert.doesNotMatch(await lastMsg(), /aynı anda en çok|bulut|çevrimiçi/i);
    assert.equal(peak, 1, `yerel modele aynı anda tek alt görev gitti (en çok ${peak})`);
    const member = seen.filter((b) => /Ekip üyesi/.test(sys(b)));
    assert.equal(member.length, 3);
    for (const b of member) assert.doesNotMatch(allText(b), new RegExp(SECRET), 'ekip de izinsiz kaynağı görmez');
    await shot('ekip-2-sonuc', '#msgs > .msg');
  });

  const cfg = () => page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}'));
  const attachJpeg = (name) => page.evaluate(async ([app1, nm]) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#3c3'; g.fillRect(0, 0, 32, 24);
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const u = new Uint8Array(await b.arrayBuffer());
    const out = new Uint8Array(u.length + app1.length); out.set(u.subarray(0, 2)); out.set(app1, 2); out.set(u.subarray(2), 2 + app1.length);
    const dt = new DataTransfer(); dt.items.add(new File([out], nm, { type: 'image/jpeg' }));
    const inp = document.querySelector('#chatFile'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    return out.length;
  }, [exifApp1(), name]);
  const attText = () => page.evaluate(() => document.querySelector('#attList')?.innerText || '');

  await t.test('fotoğraf gizliliği: eklerken konum silinir; göster / temiz kopya', async () => {
    await attachJpeg('tatil.jpg');
    await page.waitForFunction(() => /konum ve cihaz bilgisi silindi/.test(document.querySelector('#attList')?.innerText || ''), null, { timeout: 10000 });
    await shot('gizlilik-1-ek', '#attList');
    await say('konum bilgisini göster');
    await waitLast(/Fotoğraf bilgisi/);
    const t1 = await lastMsg();
    assert.match(t1, /Konum: 41\.01000, 29\.00000/); assert.match(t1, /Cihaz: Acme/); assert.match(t1, /gizliliği açık/);
    assert.match(await attText(), /tatil\.jpg/, 'göstermek eki tüketmez');
    await say('konum bilgisini sil');
    await waitLast(/Temiz fotoğraf/);
    const prev = await page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-2)?.innerText || '');
    assert.match(prev, /Konum ve cihaz bilgisi silindi/); assert.match(prev, /yönü korundu/);
    const bytes = await page.evaluate(async () => { const img = [...document.querySelectorAll('#msgs > .msg')].at(-1).querySelector('img'); const b = new Uint8Array(await (await fetch(img.src)).arrayBuffer()); return { n: b.length, s: String.fromCharCode(...b.subarray(0, 400)) }; });
    assert.ok(bytes.n > 100);
    assert.doesNotMatch(bytes.s, /Acme/, 'temiz kopyada cihaz adı yok');
    assert.match(bytes.s, /Exif/, 'yalnız yön bilgisi kalır');
    /* ek, temiz kopya mesajından hemen sonra kalkar (aynı karede olmayabilir): bekle */
    await page.waitForFunction(() => !(document.querySelector('#attList')?.innerText || ''), null, { timeout: 3000 }).catch(() => {});
    assert.equal(await attText(), '', 'temiz kopya çıkınca ek kalkar');
    await shot('gizlilik-2-temiz', '#msgs > .msg');
    /* kapalıyken dokunulmaz */
    await say('konum gizliliğini kapat');
    await waitLast(/gizliliği kapalı/);
    assert.equal((await cfg()).privacy?.geo, false);
    await attachJpeg('ham.jpg');
    await page.waitForTimeout(600);
    assert.doesNotMatch(await attText(), /silindi/);
    await say('konum bilgisini sil');
    await waitLast(/Temiz fotoğraf/);
    await say('konum gizliliğini aç');
    await waitLast(/gizliliği açık/);
  });

  await t.test('gizlilik açıkken modele giden fotoğrafta konum yok', async () => {
    await page.evaluate(() => localStorage.setItem('class-model-verified', JSON.stringify({ 'openai:gemma3:4b': { image: true } })));
    await attachJpeg('oda.jpg');
    await page.waitForFunction(() => /silindi/.test(document.querySelector('#attList')?.innerText || ''), null, { timeout: 10000 });
    const before = seen.length;
    await say('Bunu kısaca anlat');
    await waitTitle('.ccAsk', /Görme ajanını çağırayım mı\?/);
    assert.match(await page.locator('.ccAsk').last().innerText(), /1 ek: oda\.jpg/);
    await say('tamam');
    const hasImg = (b) => (b.messages || []).some((m) => Array.isArray(m.content) && m.content.some((c) => c.type === 'image_url'));
    for (let i = 0; i < 100 && !seen.slice(before).some(hasImg); i++) await page.waitForTimeout(150);
    const req = seen.slice(before).find(hasImg);
    assert.ok(req, 'görsel modele gitti');
    const url = req.messages.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).find((c) => c.type === 'image_url').image_url.url;
    const raw = Buffer.from(url.split(',')[1], 'base64');
    assert.ok(!raw.includes(Buffer.from('Acme')), 'modele giden görselde cihaz adı yok');
    assert.equal(raw[0], 0xff); assert.equal(raw[1], 0xd8);
  });

  await t.test('kısayol: ekle → kısa adla çalıştır → listele → sil', async () => {
    await say('kısayol ekle');
    await waitTitle('.ccPers', /Kısayolun adı ne olsun\?/);
    await say('sabah');
    await waitTitle('.ccPers', /“sabah” yazınca hangi komut çalışsın\?/);
    await shot('kisayol-1', '.ccPers');
    await say('2');
    await waitLast(/Kısayol hazır/);
    await say('sabah');
    await waitTitle('.ccMini', /1 mini ajan var/);
    await say('kapat');
    await waitLast(/1 mini ajan/);
    await say('kısayollarım');
    await waitTitle('.ccPers', /1 kısayol/);
    await say('1');
    await waitTitle('.ccPers', /“sabah” kısayolu/);
    await say('sil');
    await waitLast(/“sabah” silindi/);
    assert.deepEqual(await page.evaluate(() => window.defterApp.db.get('shortcuts')), []);
  });

  await t.test('rozet: stil, deneme, arka planda biten cevap sayılır', async () => {
    await say('rozeti emoji yap');
    await waitLast(/Rozet stili: Emoji/);
    assert.equal((await cfg()).badge, 'emoji');
    await say('rozeti dene');
    await waitLast(/Rozet denendi/);
    assert.match(await page.title(), /^💬 3 · /);
    assert.match(await lastMsg(), /Emoji stili simgeye gönderilmez/);
    await say('rozeti sayı yap');
    await waitLast(/Rozet stili: Sayı/);
    await page.waitForFunction(() => !/^💬/.test(document.title), null, { timeout: 8000 });
    await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }));
    await say('merhaba');
    await waitLast(/Sohbet cevabı/);
    await page.waitForFunction(() => /^\(1\) /.test(document.title), null, { timeout: 5000 });
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => !/^\(\d+\) /.test(document.title), null, { timeout: 5000 });
  });

  await t.test('titreşim: dene, hissettin mi, seç', async () => {
    await say('titreşim profili');
    await waitTitle('.ccPers', /Hangi titreşimi deneyelim\?/);
    await shot('titresim-1', '.ccPers');
    await say('2');
    await waitTitle('.ccPers', /“Çift” gönderildi \(170 ms\)/);
    assert.deepEqual(await page.evaluate(() => window.__vib.at(-1)), [40, 90, 40]);
    await say('evet');
    await waitLast(/Titreşim: Çift/);
    assert.equal((await cfg()).vibe, 'double');
  });

  await t.test('yeni cihaza geçiş: adım adım; yedek anahtarsız; geri yüklenince ayarlar gelir', async () => {
    await say('yeni cihaza geç');
    await waitTitle('.ccPers', /1\/5 · Yedeği indir/);
    await shot('gecis-1', '.ccPers');
    const dl = page.waitForEvent('download');
    await say('indir');
    const backup = JSON.parse(readFileSync(await (await dl).path(), 'utf8'));
    assert.ok(!JSON.stringify(backup).includes(QKEY), 'yedekte sunucu anahtarı yok');
    assert.equal(backup.settings.badge, 'number'); assert.equal(backup.settings.vibe, 'double');
    assert.equal(backup.settings.api.provider, 'ollama'); assert.equal(backup.settings.api.key, undefined);
    assert.ok(backup.kv.some((r) => String(r.key).startsWith('mini:')), 'mini ajanlar yedekte');
    await waitTitle('.ccPers', /2\/5 · Sunucu anahtarı/);
    assert.match(await page.locator('.ccPers').last().innerText(), /Ollama/);
    for (let i = 0; i < 4; i++) await say('tamam');
    await waitLast(/Geçiş listesi tamam/);
    assert.match(await lastMsg(), /✓ Yedeği indir/);
    const nbId = await page.evaluate(() => window.defterApp.current().id);
    backup.settings.badge = 'dot';
    await page.evaluate((o) => window.defterApp.importAll(o), backup);
    const c = await cfg();
    assert.equal(c.badge, 'dot'); assert.equal(c.api.key, QKEY, 'bu cihazdaki sunucu anahtarı korunur');
    await page.evaluate((id) => window.defterApp.openNb(id), nbId); await page.waitForTimeout(400);
    if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  });

  await t.test('cihaz yöneticisi: canlı panel; yerel sunucu açıkken bilgisayarın gerçek yükü', async () => {
    await ctx.route('**/api/health', (r) => r.fulfill(json(200, { ok: true, build: 'test' })));
    await ctx.route('**/api/device-stats', (r) => r.fulfill(json(200, { ok: true, at: Date.now(), ram: { totalMb: 16000, freeMb: 6000, usedMb: 10000 }, cpu: { cores: 8, pct: 23, load1: 1.2 }, gpu: [{ name: 'Test GPU', utilPct: 41, memUsedMb: 2100, memTotalMb: 8192 }], gpuNote: '', npuNote: '' })));
    await page.evaluate(() => window.defterHub?.server?.(true));
    await say('cihaz yöneticisi');
    await page.waitForSelector('.ccDev .dmPanel', { timeout: 15000 });
    await page.waitForFunction(() => /Test GPU: yük 41%/.test(document.querySelector('.ccDev .dmPanel')?.innerText || ''), null, { timeout: 15000 });
    const p = await page.locator('.ccDev .dmPanel').last().innerText();
    assert.match(p, /işlemci 23%/); assert.match(p, /NPU/); assert.match(p, /Bellek profili/);
    await shot('cihaz-1-panel', '.ccDev');
    await say('kapat');
  });

  await t.test('sayfa hatası yok', async () => {
    assert.deepEqual(errs, []);
  });
});
