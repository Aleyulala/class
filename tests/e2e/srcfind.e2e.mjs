/* "Kaynak bul" uçtan uca (gerçek tarayıcı, sahte Vikipedi — internete çıkılmaz).
   Çalıştırma:  node --test tests/e2e/srcfind.e2e.mjs      Telefon:  E2E_DEVICE=phone node --test tests/e2e/srcfind.e2e.mjs
   Sorun: "fotosentez hakkında kaynak bul" yazınca alakasız kaynaklar geliyordu; çünkü
   - aramaya istek sözcükleri karışıyordu ("fotosentez hakkında kaynak" → "kaynak" geçen maddeler),
   - Türkçe sözcükle İngilizce Vikipedi'de aranıyordu,
   - sonuçlar konuya göre süzülmüyordu; model yoksa istek modele (ya da model seçme ekranına) gidiyordu.
   Beklenen: sohbet modele gitmeden arar (onay kartı), arama yalnız konuyla yapılır, konu sözcüğü geçmeyen sonuç gösterilmez,
   kalanlar "Kaynak ekle" ile eklenir; "Kaynak ekle" penceresindeki akıllı kutu da aynı süzgeci kullanır. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, serve, appContext } from './helpers.mjs';

const phone = process.env.E2E_DEVICE === 'phone';
const SHOTS = process.env.E2E_SHOTS || '';

/* Vikipedi'nin gerçekte yaptığı gibi: aranan sözcüklerden biri geçen her maddeyi döndürür (alakasızlar dahil) */
const WIKI = {
  tr: [
    ['Fotosentez', 'Fotosentez, yeşil bitkilerin ışık enerjisini kullanarak karbondioksit ve sudan besin ürettiği süreçtir.'],
    ['Kaynak (bilgi)', 'Kaynak, bir bilginin alındığı belge, kişi ya da yerdir; akademik yazıda kaynak gösterilir.'],
    ['Klorofil', 'Klorofil, bitkilere yeşil rengini veren pigmenttir; fotosentez sırasında ışığı soğurur.'],
    ['Hakkında Her Şey', 'Hakkında Her Şey, 2004 yapımı bir Türk televizyon dizisidir.'],
    ['Kaynak suyu', 'Kaynak suyu, yer altından doğal olarak çıkan sudur; içme suyu olarak kullanılır.'],
  ],
  en: [
    ['Kaynak, Ankara', 'Kaynak is a village in the Çubuk District of Ankara Province in Turkey.'],
    ['Source (journalism)', 'In journalism, a source is a person or document that provides information.'],
  ],
};
const asked = [];
function wikiRoute(route) {
  const u = new URL(route.request().url()); const lang = u.hostname.split('.')[0];
  const q = u.searchParams.get('gsrsearch') || ''; asked.push(`${lang}:${q}`);
  const words = q.toLocaleLowerCase('tr').split(/\s+/).filter(Boolean);
  /* Türkçe: sözcüklerden biri geçen maddeler; İngilizce: Türkçe sözcük orada anlamsız olduğundan gevşek eşleşmeler (hepsi) */
  const list = lang === 'en' ? WIKI.en : (WIKI[lang] || []).filter(([t, e]) => words.some((w) => `${t} ${e}`.toLocaleLowerCase('tr').includes(w.slice(0, 5))));
  const pages = Object.fromEntries(list.map(([t, e], i) => [i, { index: i + 1, title: t, fullurl: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(t)}`, extract: e }]));
  return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ query: { pages } }) });
}

test('Kaynak bul: konuyla ilgili sonuçlar, istek sözcükleri aramaya karışmaz', { skip: !pw && 'playwright yok', timeout: 180000 }, async (t) => {
  const srv = await serve(); t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  await ctx.route(/^https:\/\/(?:tr|en)\.wikipedia\.org\/w\/api\.php/, wikiRoute);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|(?:tr|en)\.wikipedia\.org)/, (r) => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${base}/index.html?nocoi`); await page.waitForFunction(() => window.defterApp?.createNb && window.defterHub?.gen);
  await page.evaluate(() => window.defterApp.createNb({ title: 'Biyoloji' }));
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  const send = async (text) => { if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); await page.fill('#q', text); await page.press('#q', 'Enter'); };
  const lastWeb = () => page.evaluate(() => { const m = [...document.querySelectorAll('#msgs .webMsg')].at(-1); return m ? { head: m.firstChild.innerText, titles: [...m.querySelectorAll('.webRes > a')].map((a) => a.textContent) } : null; });

  await t.test('sohbette “fotosentez hakkında kaynak bul”: onay kartı, modele gitmez, yalnız ilgili kaynaklar', async () => {
    asked.length = 0;
    const n0 = await page.locator('#msgs .webMsg').count();
    await send('fotosentez hakkında kaynak bul');
    await page.waitForSelector('.ccAsk .ccTitle');
    assert.match(await page.textContent('.ccAsk .ccTitle'), /Kaynak ajanını çağırayım mı/);
    await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction((n) => document.querySelectorAll('#msgs .webMsg').length > n, n0);
    const w = await lastWeb();
    assert.deepEqual(asked, ['tr:fotosentez', 'en:fotosentez'], 'aramaya yalnız konu gider');
    assert.deepEqual(w.titles, ['Fotosentez', 'Klorofil']);
    assert.match(w.head, /“fotosentez” için konuyla ilgili 2 kaynak/);
    assert.match(w.head, /Vikipedi’de arandı/);
    assert.equal(await page.locator('#modelsDlg[open]').count(), 0, 'model seçme ekranı açılmaz');
    if (SHOTS) { await page.evaluate(() => [...document.querySelectorAll('#msgs .webMsg')].at(-1).scrollIntoView({ block: 'end' })); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/kaynak-bul-${phone ? 'telefon' : 'pc'}.png` }); }
  });

  await t.test('“Kaynak ekle” bulunan sayfayı kaynak yapar', async () => {
    await page.evaluate(() => [...document.querySelectorAll('#msgs .webMsg')].at(-1).querySelector('.webRes button').click());
    await page.waitForFunction(() => window.defterApp.enabledSources().some((s) => s.title === 'Fotosentez'));
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('#msgs .webMsg')].at(-1).querySelector('.webRes button').textContent), 'Eklendi ✓');
  });

  await t.test('konusuz istek: konu sorulur ya da defterin adıyla aranır', async () => {
    asked.length = 0;
    await send('kaynak bul');
    await page.waitForSelector('.ccAsk .ccTitle'); await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction(() => /Biyoloji/.test([...document.querySelectorAll('#msgs .webMsg')].at(-1)?.innerText || '') || /Hangi konuda/.test(document.querySelector('#msgs .msg:last-child')?.innerText || ''));
    assert.deepEqual(asked.slice(0, 1), ['tr:Biyoloji'], 'defterin adı konu olur');
    await page.evaluate(() => window.defterApp.createNb({ title: 'Adsız not defteri' }));
    await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
    asked.length = 0;
    await send('bu konuyla ilgili kaynak bul');
    await page.waitForSelector('.ccAsk .ccTitle'); await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction(() => /Hangi konuda kaynak arayayım/.test(document.querySelector('#msgs')?.innerText || ''));
    assert.deepEqual(asked, [], 'konu yokken aranmaz');
  });

  await t.test('alakasız sonuçlar tek kalırsa uydurma liste yerine dürüst “bulunamadı”', async () => {
    asked.length = 0;
    await send('kaynak bul: kuantum dolanıklık');
    await page.waitForSelector('.ccAsk .ccTitle'); await page.click('.ccAsk button:has-text("Tamam")');
    await page.waitForFunction(() => /kuantum dolanıklık/.test([...document.querySelectorAll('#msgs .webMsg')].at(-1)?.innerText || ''));
    const w = await lastWeb();
    assert.deepEqual(w.titles, []);
    assert.match(w.head, /konuyla ilgili kaynak bulunamadı/);
  });

  await t.test('“Kaynak ekle” penceresinde konu yazınca da aynı süzgeç', async () => {
    await page.evaluate(() => window.defterDiscover.open('fotosentez hakkında kaynak bul'));
    await page.waitForFunction(() => /kaynak bulundu|bulunamadı/.test(document.querySelector('#dsc .dscSt')?.textContent || ''));
    const titles = await page.$$eval('#dsc .dscRes .dscT b', (b) => b.map((x) => x.textContent));
    assert.deepEqual(titles, ['Fotosentez', 'Klorofil']);
    assert.deepEqual(errs, []);
  });
});
