/* "Yalnız yerel model" testlerinin ortak kısmı (test değildir): Class'ı ilk kez açan kullanıcının bağlamı; model dosyasının (Hugging Face)
   ve bilgisayardaki model sunucusunun taklidi; sohbete yazıp okuma; gizli bir yazının izini arama. Ağa çıkılmaz, anahtarlar uydurmadır. */
import { pw, guard } from './helpers.mjs';
import { tinyGguf } from './tinygguf.mjs';

export const phone = process.env.E2E_DEVICE === 'phone', SHOTS = process.env.E2E_SHOTS || '';
export const KEY = 'AIzaSyD4kPq7Lw2Rt9Xb3Vn6Mc8Zj1Hf5Gd0QMn'; /* uydurma */
export const OLLAMA = 'http://localhost:11434', LMSTUDIO = 'http://localhost:1234';
/** Kayıtlı ayar: sohbet bilgisayardaki Ollama ile çalışıyor */
export const onOllama = (key = '') => ({ engine: 'openai', api: { base: OLLAMA + '/v1', key, model: 'gemma3:1b', provider: 'ollama' } });
export const json = (o, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(o) });

/** Yeni tarayıcı bağlamı; varsayılan: Class'ı ilk kez açan kullanıcı. done: kurulumu bitmiş; cfg: kayıtlı ayarı; install: "uygulama olarak kur" sorusu açık.
    api: { '/api/yol': (route) => … } Class sunucusunun cevapları; verilmeyen yol 404 döner (sunucu yok). Kayıtlar yalnız yoksa yazılır, sayfa yenilenince eskiye dönmez. */
export async function fresh(browser, { done = false, cfg = null, api = {}, install = false } = {}) {
  const ctx = guard(await browser.newContext({ ...(phone ? pw.devices['Pixel 7'] : { viewport: { width: 1366, height: 860 } }), permissions: ['clipboard-read', 'clipboard-write'] }));
  await ctx.addInitScript(([d, c, i]) => {
    const put = (k, v) => { if (localStorage.getItem(k) == null) localStorage.setItem(k, v); };
    if (!i) put('defter-install-no', String(Date.now())); if (d) { put('class-setup-done', '"25"'); put('defter_cookie_ok_v1', '1'); } if (c) put('class-cfg', JSON.stringify(c));
  }, [done, cfg, install]);
  await ctx.route('**/api/**', (r) => { const h = api[new URL(r.request().url()).pathname]; return h ? h(r) : r.fulfill({ status: 404, contentType: 'text/html', body: '<!DOCTYPE html><p>404</p>' }); });
  return ctx;
}
/** Hugging Face taklidi: her model dosyası bellekte üretilen küçücük test modelidir. hits: giden istek sayısı; fail: indirme hatası; slow: parça başına bekleme (ms) */
export async function mockHf(ctx, { fail = false, slow = 0 } = {}) {
  const TINY = tinyGguf(), st = { hits: 0, fail, slow }, size = TINY.length;
  await ctx.route(/(huggingface\.co|hf\.co)\//, async (r) => {
    const q = r.request(), p = new URL(q.url()).pathname, H = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'accept-ranges': 'bytes', etag: '"tiny1"' }; st.hits++;
    if (st.fail) return r.fulfill({ status: 503, headers: H, body: '' });
    if (p.includes('/raw/')) return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'text/plain' }, body: `version https://git-lfs.github.com/spec/v1\nsize ${size}\n` });
    if (!p.endsWith('.gguf')) return r.fulfill({ status: 404, headers: H, body: '' });
    const bin = { ...H, 'content-type': 'application/octet-stream' };
    if (q.method() === 'HEAD') return r.fulfill({ status: 200, headers: { ...bin, 'content-length': String(size) }, body: '' });
    if (st.slow) await new Promise((x) => setTimeout(x, st.slow));
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers().range || ''), a = m ? +m[1] : 0, b = m?.[2] ? +m[2] : size - 1, part = TINY.subarray(a, b + 1);
    return r.fulfill({ status: m ? 206 : 200, headers: { ...bin, 'content-length': String(part.length), ...(m ? { 'content-range': `bytes ${a}-${b}/${size}` } : {}) }, body: part }).catch(() => {}); /* durdurulan indirme */
  });
  return st;
}
/** Bilgisayardaki OpenAI uyumlu model sunucusu (Ollama, LM Studio…) taklidi. key verilirse anahtarsız istek 401 alır; down: sunucu kapalı; needModel: model adı olmayan istek 400 alır (Ollama gibi); remote: Ollama'nın /api/tags'ta internette çalıştığını söylediği adlar.
    seen: gelen istekler [{ path, auth, body }]; asked(): sohbet isteği sayısı */
export async function mockSrv(ctx, base, { models = ['gemma3:1b', 'qwen2.5:3b', 'nomic-embed-text'], key = '', down = false, needModel = false, remote = null, answer = 'Merhaba, ben yerel model.' } = {}) {
  const st = { models, key, down, answer, seen: [], asked: () => st.seen.filter((x) => /chat\/completions$/.test(x.path)).length };
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-private-network': 'true' }, J = (o, status = 200) => ({ ...json(o, status), headers: { ...H, 'content-type': 'application/json' } });
  await ctx.route(base + '/**', async (r) => {
    const q = r.request(), path = new URL(q.url()).pathname, auth = q.headers().authorization || ''; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    st.seen.push({ path, auth, body: q.postData() || '' });
    if (st.down) return r.abort('connectionrefused');
    if (st.key && auth !== 'Bearer ' + st.key) return r.fulfill(J({ error: { message: 'invalid api key' } }, 401));
    if (/\/models$/.test(path)) return r.fulfill(J({ object: 'list', data: st.models.map((id) => ({ id, object: 'model' })) }));
    if (remote && path === '/api/tags') return r.fulfill(J({ models: st.models.map((name) => ({ name, model: name, ...(remote.includes(name) ? { remote_model: 'glm-4.6', remote_host: 'https://ollama.com:443' } : {}) })) }));
    if (needModel && /chat\/completions$/.test(path) && !q.postDataJSON()?.model) return r.fulfill(J({ error: { message: 'model is required' } }, 400));
    if (/chat\/completions$/.test(path)) return r.fulfill({ status: 200, headers: { ...H, 'content-type': 'text/event-stream' }, body: `data: ${JSON.stringify({ choices: [{ delta: { content: st.answer } }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n` });
    return r.fulfill(J({ error: 'not found' }, 404));
  });
  return st;
}
/** Bağlamdan çıkan bütün istekler: [{ how, url, body }]. far(): bu cihaza gitmeyenler */
export function requests(ctx) {
  const all = []; ctx.on('request', (r) => all.push({ how: r.method(), url: r.url(), body: r.postData() || '' }));
  all.far = () => all.filter((r) => /^https?:/.test(r.url) && !/^(127\.0\.0\.1|localhost)$/.test(new URL(r.url).hostname)); return all;
}
/** Sayfanın sohbeti: yaz, oku, bekle. errs: sayfa hataları; log: konsolun tamamı */
export function talk(page) {
  const errs = [], log = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { log.push(m.text()); if (m.type() === 'error' && !/Failed to load resource|\/api\/|net::ERR/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  const chat = () => page.evaluate(() => document.getElementById('msgs')?.innerText || '');
  const wait = (fn, arg, what, ms) => page.waitForFunction(fn, arg, { timeout: ms }).catch(async () => { throw new Error(`${what} gelmedi. Sohbetin sonu:\n${(await chat()).slice(-1200)}`); });
  return {
    page, errs, log, chat,
    say: async (text) => { await page.fill('#q', text); await page.press('#q', 'Enter'); },
    /** yazar; komut sohbete işlenince (yeni kullanıcı satırı) son mesajda bu yazıyı bekler — bir önceki cevap aynı sözü içerse de */
    async cmd(text, re) { const n = await this.count('.msg.me'); await this.say(text); await wait((k) => document.querySelectorAll('#msgs .msg.me').length > k, n, `“${text.slice(0, 20)}” satırı`, 15000); await this.lastHas(re); },
    last: () => page.evaluate(() => [...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''),
    /** sohbette bu yazı görünene dek bekler */
    has: (re, ms = 15000) => wait(([s, f]) => new RegExp(s, f).test(document.getElementById('msgs')?.innerText || ''), [re.source, re.flags], String(re), ms),
    /** son mesajda bu yazı görünene dek bekler */
    lastHas: (re, ms = 15000) => wait(([s, f]) => new RegExp(s, f).test([...document.querySelectorAll('#msgs > .msg')].at(-1)?.innerText || ''), [re.source, re.flags], `son mesajda ${re}`, ms),
    /** kartın (ör. '.ccOnb') sorusu bu olana dek bekler */
    title: (card, re, ms = 15000) => wait(([c, s]) => new RegExp(s).test([...document.querySelectorAll(`#msgs ${c} .ccTitle`)].at(-1)?.textContent || ''), [card, re.source], `${card} kartında ${re}`, ms),
    card: (card) => page.locator(`#msgs ${card}`).last().innerText(),
    opts: (card) => page.$$eval(`#msgs ${card}`, (a) => [...(a.at(-1)?.querySelectorAll('.ccOpt b') || [])].map((b) => b.firstChild.textContent.trim())),
    done: (card) => page.$$eval(`#msgs ${card} .ccDone li`, (a) => a.map((x) => x.textContent.replace(/\s+/g, ' ').trim())),
    count: (sel) => page.locator(`#msgs ${sel}`).count(),
    cfg: () => page.evaluate(() => JSON.parse(localStorage.getItem('class-cfg') || '{}')),
    shot: async (name, sel) => { if (!SHOTS) return; await page.waitForTimeout(300); if (sel) await page.locator(sel).last().scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${name}-${phone ? 'telefon' : 'pc'}.png` }); },
  };
}
/** Uygulamayı yeni sekmede açar; Genel sohbet'e, nb verilirse o deftere girer. */
export async function openRoom(ctx, url, nb = '') {
  const page = await ctx.newPage(), T = talk(page);
  await page.goto(nb ? `${url}#nb-${nb}` : url); await page.waitForFunction(() => window.defterApp?.room && window.defterModels && window.defterHub);
  if (nb) { await page.waitForFunction((id) => window.defterApp.current()?.id === id, nb); if (phone) await page.evaluate(() => window.defterApp.setTab?.('chat')); } else await page.evaluate(() => window.defterApp.room());
  await page.waitForSelector('#q'); return T;
}
/** Gizli yazının (en az 8 harflik parçasının) kaldığı yerler: ekran, alanlar, localStorage, sessionStorage, IndexedDB'nin her deposu; varsa konsol ve istekler. Hiç iz yoksa []. */
export async function traces(T, secret, all = []) {
  const bits = Array.from({ length: secret.length - 7 }, (_, i) => secret.slice(i, i + 8)), out = await T.page.evaluate(async (ks) => {
    const r = [], hit = (s) => ks.some((k) => String(s).includes(k)); if (hit(document.documentElement.outerHTML)) r.push('ekran');
    for (const e of document.querySelectorAll('input,textarea')) if (hit(e.value)) r.push(`alan:${e.id || e.className}`);
    for (const s of ['localStorage', 'sessionStorage']) for (const [k, v] of Object.entries({ ...window[s] })) if (hit(k) || hit(v)) r.push(`${s}:${k}`);
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise((ok, no) => { const q = indexedDB.open(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
      for (const s of db.objectStoreNames) if (hit(await new Promise((ok, no) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => ok(JSON.stringify(q.result)); q.onerror = () => no(q.error); }))) r.push(`idb:${s}`);
      db.close();
    }
    return r;
  }, bits);
  const hit = (s) => bits.some((k) => s.includes(k)); if (T.log.some(hit)) out.push('konsol'); if (all.some((x) => hit(x.url + x.body))) out.push('istek'); return out;
}
