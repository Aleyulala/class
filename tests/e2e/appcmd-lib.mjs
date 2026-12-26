/* appcmd testlerinin ortak kısmı: uygulamayı taklit modelle açar, komut yazar, sonucu okur (test değildir). */
import { pw, serve, appContext } from './helpers.mjs';

export const phone = process.env.E2E_DEVICE === 'phone';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
const json = (o) => ({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
export const reply = (text) => json({ choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] });
export const tool = (command) => json({ choices: [{ index: 0, message: { role: 'assistant', content: null, tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'app_control', arguments: JSON.stringify({ command }) } }] }, finish_reason: 'tool_calls' }] });

export const until = async (fn, ms = 10000) => { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error('beklenen olmadı: ' + fn); await new Promise((r) => setTimeout(r, 50)); } };
export const HUCRE = 'Hücre canlının en küçük yapı birimidir. Mitokondri hücrenin enerji santralidir; mitokondri ATP üretir. Ribozom protein sentezler.';
export const FOTO = 'Fotosentez kloroplastta gerçekleşir. Bitkiler ışık enerjisiyle su ve karbondioksitten besin üretir.';

/** Uygulamayı taklit modelle açar. model(b, last, bodies): isteğe verilecek cevap (reply/tool); verilmezse sabit cevap. key: yerel sunucunun anahtarı (çoğunda yoktur). */
export async function open(t, { model = null, key = '' } = {}) {
  const srv = await serve(); t.after(() => srv.close());
  const browser = await pw.chromium.launch(); t.after(() => browser.close());
  const ctx = await appContext(browser, { phone });
  await ctx.addInitScript((k) => {
    localStorage.setItem('defter-theme', 'dark');
    localStorage.setItem('class-cfg', JSON.stringify({ engine: 'openai', api: { base: 'http://localhost:11434/v1', key: k, model: 'gemma3:1b', provider: 'ollama' } }));
    /* bildirimler (sohbet kutusundaki satır ya da açılır bildirim) sırayla kaydedilir */
    window.__notes = [];
    /* aynı bildirim ikinci kez gösterilirse o da yazılır: kutudaki yazı önce boşaltılır, açılır bildirim yeni bir öğedir */
    const fresh = (rs) => (rs || []).some((r) => r.type === 'childList' && ((r.target.className === 'cnT' && r.removedNodes.length && !r.addedNodes.length) || [...r.addedNodes].some((n) => n.matches?.('.snack'))));
    const grab = (rs) => { let yeni = fresh(rs); for (const e of document.querySelectorAll('.cmpNote:not([hidden]), .snack .snackT')) { const x = (e.title || e.textContent || '').trim(); if (x && (yeni || window.__notes[window.__notes.length - 1] !== x)) { window.__notes.push(x); yeni = false; } } };
    new MutationObserver(grab).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'hidden'] });
  }, key);
  await ctx.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }));
  const bodies = [];
  await ctx.route('http://localhost:11434/**', (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (/\/api\/tags$/.test(r.request().url())) return r.fulfill({ status: 404, headers: CORS });
    const b = JSON.parse(r.request().postData() || '{}'); bodies.push(b);
    const last = (b.messages || []).at(-1);
    return r.fulfill(model?.(b, last, bodies) || reply('Fotosentez, bitkilerin ışıkla besin üretmesidir.'));
  });
  const page = await ctx.newPage(); const errs = [], dialogs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?nocoi`);
  await page.waitForFunction(() => window.defterApp?.createNb && window.defterApp?.appOp && window.defterJarvis?.runPlan);
  const closeDlgs = () => page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  const mk = (title) => page.evaluate((x) => window.defterApp.createNb({ title: x, quiet: true }), title);
  const cur = () => page.evaluate(() => { const n = window.defterApp.current(); return n ? { id: n.id, title: n.title, pinned: !!n.pinned } : null; });
  const nbs = () => page.evaluate(() => window.defterApp.notebooks().map((n) => n.title).sort());
  const srcs = () => page.evaluate(async () => { const id = window.defterApp.current()?.id; return (await window.defterApp.db.all('sources')).filter((s) => s.nbId === id).sort((a, b) => a.addedAt - b.addedAt).map((s) => ({ title: s.title, on: s.enabled !== false, kind: s.kind })); });
  const notes = () => page.evaluate(async () => { const id = window.defterApp.current()?.id; return (await window.defterApp.db.all('notes')).filter((s) => s.nbId === id && !s.todo).sort((a, b) => a.addedAt - b.addedAt).map((s) => s.title); });
  const count = () => page.evaluate(() => document.querySelectorAll('#msgs > .msg').length);
  const lastMsg = () => page.evaluate(() => { const m = [...document.querySelectorAll('#msgs > .msg')].at(-1); return m ? { text: (m.querySelector('.mBd')?.innerText || '').replace(/\s+/g, ' ').trim(), via: m.querySelector('.mBadge')?.textContent || '', picks: [...m.querySelectorAll('.chRail.mSlide .cmdB')].map((b) => b.textContent.trim()) } : null; });
  const note = () => page.evaluate(() => window.__notes[window.__notes.length - 1] || '');
  const noteCount = () => page.evaluate(() => window.__notes.length);
  const lastId = () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.dataset.mid || '');
  /* komutu yaz, Enter; sohbete yeni mesaj düşene ya da yeni bildirim çıkana dek bekle */
  /* note: beklenen bildirim (düzenli ifade). Eski bir bildirim yeniden görünebildiği için sayıya değil metne bakılır; dönen değer o bildirimdir. */
  const say = async (text, { wait = 'any', note: want = null } = {}) => {
    /* uzun sohbette eski mesajlar katlanır ve ekrandaki sayı artmaz: sayıya değil son mesajın kimliğine bakılır */
    const last = await lastId(), k = await noteCount();
    await page.fill('#q', text); await page.press('#q', 'Enter');
    if (want) {
      const h = await page.waitForFunction(([k0, src]) => { const rx = new RegExp(src); return window.__notes.slice(k0).find((x) => rx.test(x)) || false; }, [k, want.source], { timeout: 15000 }).catch(async () => { throw new Error(`“${text}” için beklenen bildirim gelmedi (${want}). Gelenler: ${JSON.stringify(await page.evaluate((k0) => window.__notes.slice(k0), k))}`); });
      await page.waitForTimeout(120); return h.jsonValue();
    }
    await page.waitForFunction(([id0, k0, w]) => { const yeni = ([...document.querySelectorAll('#msgs > .msg')].at(-1)?.dataset.mid || '') !== id0; return w === 'msg' ? yeni : yeni || window.__notes.length > k0; }, [last, k, wait], { timeout: 15000 });
    await page.waitForTimeout(120); return '';
  };
  const pick = async (label) => { await page.evaluate((l) => { const b = [...[...document.querySelectorAll('#msgs > .msg')].at(-1).querySelectorAll('.chRail.mSlide .cmdB')].find((x) => x.textContent.trim() === l); if (!b) throw new Error('satır yok: ' + l); b.click(); }, label); await page.waitForTimeout(250); };
  /* yalnız yaz ve gönder (beklemeyi test yapar) */
  const send = async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); await page.waitForTimeout(80); };
  const text = () => page.evaluate(() => document.querySelector('#msgs').innerText);
  /* son adım kartı: { title, note, opts, done } */
  const card = () => page.evaluate(() => { const c = [...document.querySelectorAll('.ccStep')].at(-1); return c ? { title: c.querySelector('.ccTitle')?.textContent || '', note: c.querySelector('.ccNeed')?.textContent || '', opts: [...c.querySelectorAll('.ccOpt b')].map((b) => b.firstChild.textContent.trim()) } : null; });
  const cards = () => page.evaluate(() => document.querySelectorAll('#msgs .ccStep').length);
  const go = async (id) => { await page.evaluate((x) => window.defterApp.openNb(x), id); await page.waitForFunction((x) => window.defterApp.current()?.id === x, id); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); };
  /* kaynakları ekler ve sohbete düşen "Kaynak eklendi" haberini bekler (haber biraz sonra gelir; testin ortasına düşmesin) */
  const addSrc = async (...list) => {
    await page.evaluate(async (L) => { for (const [a, b] of L) await window.defterApp.addSource(a, b, 'Metin'); }, list); await closeDlgs(); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat'));
    await page.waitForFunction((x) => [...document.querySelectorAll('#msgs > .msg')].some((m) => /eklendi/.test(m.innerText) && m.innerText.includes(x)), list.at(-1)[0], { timeout: 8000 }); await page.waitForTimeout(80);
  };
  /* modele giden son istek ve onun cevabının ekrana düşmesi */
  const asked = async (n) => { await until(() => bodies.length >= n); await page.waitForFunction(() => !document.querySelector('#msgs > .msg.live'), null, { timeout: 15000 }); await page.waitForTimeout(150); return String(bodies.at(-1).messages.at(-1).content); };
  return { addSrc, send, text, card, cards, go, asked, page, errs, dialogs, bodies, closeDlgs, mk, cur, nbs, srcs, notes, count, lastMsg, note, say, pick };
}
