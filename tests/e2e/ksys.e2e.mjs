/* Bilgi sistemi komutu: uçtan uca, gerçek tarayıcı; model cevabı TEST TAKLİDİ (ağa çıkılmaz).
   Çalıştırma:  node --test tests/e2e/ksys.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/ksys.e2e.mjs
   - "Google TV için bilgi sistemi çıkar" → onay kartı → modele numaralı kaynaklar ve 4 başlıklı görev gider (hedef dahil)
   - cevaptaki [1] [2] tıklanabilir kaynak, olmayan [5] işaretli; altta Class denetim satırı (⚠ doğrulanmamış)
   - çıktı Notlar'a kaydedilir; yapıştırılan uzun İngilizce istem de aynı araca gider */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
const say = (text) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] }) });
const ANSWER = `## 1. Yönetici sentezi
- Bitkiler ışıkla glikoz üretir [1].
- Solunum glikozdan ATP üretir [2].
## 2. Uygulanabilir mimari
| Bileşen | Girdi | Çıktı | Bağımlılık |
|---|---|---|---|
| Işık evresi | ışık, su | ATP | klorofil [1] |
## 3. Çelişkiler ve boşluklar
- Verim oranı hiçbir kaynakta yok [5].
## 4. Hemen uygulanacak çıktı
Önce ışık evresini, sonra solunumu çalış.`;
const PASTED = 'Act as a product architect and AI systems designer modernizing a NotebookLM (Gemini Notebook) workflow for [TARGET_USE_CASE / PLATFORM, e.g., Google TV/streaming sticks].\n\nTransform the raw sources in this notebook into a modern, structured knowledge system with zero fluff:\n1. Executive Synthesis: core thesis.\n2. Actionable Architecture: components.\n3. Contradictions & Gaps: conflicts.\n4. High-Leverage Output: a brief.\n\nConstraints:\n- Cite every major claim to the uploaded sources; do not invent facts.\n- Prefer concise bullet points, tables, and clear hierarchies over long narrative paragraphs.\n- Avoid hype, filler, and generic advice.';

test('Bilgi sistemi: 4 bölüm, kaynak atıflı, denetimli', { skip: !pw && 'playwright yok', timeout: 150000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const phone = process.env.E2E_DEVICE === 'phone';
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript(() => { localStorage.setItem('defter-theme', 'light'); localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'http://localhost:11434/v1', key: '', model: 'gemma3:1b', provider: 'ollama' } })); });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const bodies = [];
  await ctx.route('http://localhost:11434/**', (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (/\/api\/tags$/.test(r.request().url())) return r.fulfill({ status: 404, headers: CORS });
    bodies.push(JSON.parse(r.request().postData() || '{}'));
    return r.fulfill(say(ANSWER));
  });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb);
  await page.evaluate(() => window.defterApp.createNb('Bilgi sistemi denemesi')); await page.waitForSelector('#srcDlg[open]', { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  await page.setInputFiles('#fileInput', [
    { name: 'fotosentez.txt', mimeType: 'text/plain', buffer: Buffer.from('Fotosentez: bitkiler ışık enerjisiyle su ve karbondioksitten glikoz üretir. Klorofil ışığı yakalar.') },
    { name: 'solunum.txt', mimeType: 'text/plain', buffer: Buffer.from('Hücresel solunum glikozu parçalayarak ATP üretir.') },
  ]);
  await page.waitForFunction(() => document.querySelectorAll('#srcList > li').length === 2);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
  const confirm = async () => {
    await page.waitForSelector('.ccAsk .ccTitle');
    const title = await page.textContent('.ccAsk .ccTitle');
    const btn = page.locator('.ccAsk button:has-text("Tamam"), .ccAsk button:has-text("Yapay zekâ")').first();
    await btn.click();
    return title;
  };
  const lastAnswer = () => page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg:not(.me)')].at(-1); return { text: m?.querySelector('.mBd')?.innerText || '', chips: [...(m?.querySelectorAll('.cite-chip') || [])].map((c) => c.textContent) }; });

  await t.test('hedefli komut: onay → numaralı kaynaklar ve 4 başlıklı görev modele gider', async () => {
    await page.fill('#q', 'Google TV için bilgi sistemi çıkar'); await page.press('#q', 'Enter');
    assert.match(await confirm(), /Bilgi sistemi/i);
    await page.waitForFunction(() => /Denetim \(Class\)/.test(document.querySelector('#msgs').innerText), null, { timeout: 15000 });
    const b = bodies.at(-1); const sys = b.messages[0].content; const user = b.messages.at(-1).content;
    assert.match(sys, /\[1\] fotosentez\.txt\n/); assert.match(sys, /\[2\] solunum\.txt\n/);
    for (const h of ['Yönetici sentezi', 'Uygulanabilir mimari', 'Çelişkiler ve boşluklar', 'Hemen uygulanacak çıktı']) assert.match(user, new RegExp(h));
    assert.match(user, /Hedef kullanım \/ platform: Google TV\./);
    assert.equal(b.max_tokens ?? b.max_completion_tokens, 2000, 'uzun çıktıya yer (diğer araçlar 900)');
  });

  await t.test('cevap: [1] [2] tıklanır, olmayan [5] işaretli, denetim satırı uyarır', async () => {
    const a = await lastAnswer();
    assert.deepEqual([...new Set(a.chips)], ['1', '2'], 'yalnız var olan kaynaklar düğme olur');
    assert.match(a.text, /\[5 — böyle bir kaynak yok\]/);
    assert.match(a.text, /Denetim \(Class\): 4\/4 bölüm · 3 atıf\./, 'yalnız geçerli atıflar sayılır');
    assert.match(a.text, /⚠ Kaynağa bağlanmamış bölüm: Çelişkiler ve boşluklar/, 'yalnız geçersiz atıfı olan bölüm atıfsız sayılır');
    assert.equal(await page.locator('#msgs > .msg:not(.me) .mdTbl th').count(), 4, 'tablo başlıklı çizilir');
    const wide = await page.evaluate(() => { const x = document.querySelector('#msgs > .msg:not(.me) .mdTbl'); return [x.scrollWidth, x.clientWidth, ...[...x.querySelectorAll('th')].map((h) => h.offsetWidth)]; });
    assert.ok(wide[0] - wide[1] <= 1, `tablo yana kaymaz (${wide})`);
    assert.match(a.text, /⚠ Geçersiz atıf: 5 numaralı kaynak — defterde 2 kaynak var; bu iddiaları doğrulanmamış say\./);
    await page.click('#msgs > .msg:not(.me) .cite-chip >> nth=0');
    await page.waitForSelector('.chatBub.citeBub');
    assert.equal(await page.evaluate(() => window.defterApp.thread.current()), null, 'kaynak düğmesi konu görünümünü açmaz');
    assert.equal(await page.textContent('.chatBub .cbNum'), '1');
    assert.equal(await page.textContent('.chatBub .cbTitle'), 'fotosentez.txt');
    assert.match(await page.textContent('.chatBub .cbTx'), /Klorofil ışığı yakalar/);
    /* defterdeki kaynak bulunur: "Kaynağın tamamı" büyük pencerede açar, balon kapanır */
    await page.click('.chatBub .cbActs button:has-text("Kaynağın tamamı")');
    await page.waitForSelector('#citeDlg[open]');
    assert.equal(await page.locator('.chatBub').count(), 0);
    assert.match(await page.textContent('#citeTitle'), /fotosentez\.txt/);
    assert.match(await page.textContent('#citeBody'), /Klorofil ışığı yakalar/);
    await page.evaluate(() => document.getElementById('citeDlg').close());
    if (process.env.SHOT_DIR) {
      await page.screenshot({ path: `${process.env.SHOT_DIR}/ksys-${phone ? 'phone' : 'pc'}.png` });
      await page.locator('#msgs > .msg:not(.me)').last().screenshot({ path: `${process.env.SHOT_DIR}/ksys-${phone ? 'phone' : 'pc'}-cevap.png` });
    }
  });

  await t.test('çıktı Notlar’a kaydedilir (denetim satırıyla)', async () => {
    await page.waitForFunction(() => [...document.querySelectorAll('#outList > li')].some((li) => /Bilgi sistemi · Google TV/.test(li.textContent)));
  });

  await t.test('yapıştırılan uzun İngilizce istem de bilgi sistemine gider (yer tutucu hedef sayılmaz)', async () => {
    const n = bodies.length;
    await page.fill('#q', PASTED); await page.press('#q', 'Enter');
    assert.match(await confirm(), /Bilgi sistemi/i);
    await page.waitForFunction((k) => document.querySelectorAll('#msgs > .msg').length && /Denetim \(Class\)/.test([...document.querySelectorAll('#msgs > .msg:not(.me)')].at(-1)?.innerText || ''), n, { timeout: 15000 });
    assert.equal(bodies.length, n + 1);
    assert.match(bodies.at(-1).messages.at(-1).content, /Hedef kullanım: kaynakların kendi konusu\./);
  });

  assert.deepEqual(errs, [], 'sayfa hatası yok');
});
