'use strict';
/* Tarayıcı ajanı: sohbetten gerçek bir tarayıcıyı adım adım sürer.
   Motor: agent-browser — Vercel Labs, Apache-2.0 — https://github.com/vercel-labs/agent-browser
   (npm paketi; bilgisayardaki Chrome'u ya da kendi indirdiği "Chrome for Testing"i Chrome DevTools Protokolü ile yönetir).

   GET  /api/browser/status    { ok, available, version, bin, canInstall, installing, installLog, reason }
   POST /api/browser/run       { session, action, guard, state, shot, ...parametreler }
                               → { ok, action, data, page:{ title, url, snapshot, refs, truncated }, shot:{ mime, b64, annotations } }
                               ya da { ok:false, kind, error, raw }
   POST /api/browser/install   agent-browser'ı app/agent-browser-runtime içine kurar (npm); Chrome bulunamazsa Chrome for Testing indirir.

   Güvenlik:
   - Komutlar yalnız aşağıdaki izinli işlemlerden kurulur; ham komut satırı ya da kabuk yoktur (spawn, dizi argüman).
     Sayfada JavaScript çalıştırma (eval), çerez / depolama / ağ yakalama, dosya yükleme ve indirme yoktur.
   - Yalnız http(s) adresleri açılır. guard:'user' değilse (dil modeli istediyse) yerel / özel ağ adresleri engellenir.
   - Yazılacak metin "--" işaretinden sonra verilir (bayrak sanılmaz); işaretin olmadığı yerlerde "-" ile başlayan değer reddedilir.
   - Her sohbetin kendi oturumu (ayrı, temiz tarayıcı profili) vardır; kişinin kendi Chrome girişlerine erişilmez.
   - Sunucu kapanırken açtığı oturumlar kapatılır; en çok 4 oturum açık kalır (en eski kapanır). */
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const fsp = require('fs/promises');
const os = require('os');
const path = require('path');

const PIN = '0.45.0';
const MAX_TEXT = 4000;
const MAX_SNAP = 60000;
const MAX_READ = 200000;
const MAX_SESSIONS = 4;
const ROLES = ['button', 'link', 'textbox', 'searchbox', 'checkbox', 'radio', 'combobox', 'option', 'tab', 'menuitem', 'switch', 'heading', 'img'];
const FIND_BY = ['text', 'label', 'role', 'placeholder'];
const FIND_ACT = ['click', 'dblclick', 'fill', 'type', 'check', 'uncheck', 'hover', 'focus'];
const KEY_RX = /^(?:(?:Control|Shift|Alt|Meta)\+){0,3}(?:[A-Za-z0-9]|Enter|Tab|Escape|Backspace|Delete|Space|Arrow(?:Up|Down|Left|Right)|Page(?:Up|Down)|Home|End|F[1-9]|F1[0-2])$/;
/* sayfayı değiştirebilen işlemler: sonrasında güncel öğe listesi alınır */
const CHANGES = new Set(['open', 'click', 'dblclick', 'fill', 'type', 'press', 'select', 'check', 'uncheck', 'scroll', 'back', 'forward', 'reload', 'find', 'tabNew', 'tabSwitch', 'tabClose', 'wait', 'hover', 'focus', 'snapshot']);

const fail = (kind, error, extra = {}) => Object.assign(new Error(error), { kind, ...extra });

/* oturum adı: kısa olmalı (agent-browser soket yolu sınırı), yalnız harf/rakam/tire */
function sessionName(id) {
  const s = String(id || 'main');
  return 'cls-' + crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
}
function refArg(v) {
  const m = String(v ?? '').trim().match(/^@?(e\d{1,6})$/i);
  if (!m) throw fail('bad', 'Öğe numarası anlaşılamadı (ör. e3).');
  return '@' + m[1].toLowerCase();
}
function textArg(v, what = 'Metin') {
  const s = String(v ?? '');
  if (s.length > MAX_TEXT) throw fail('bad', `${what} çok uzun (${s.length} karakter; en çok ${MAX_TEXT}).`);
  if (s.includes('\0')) throw fail('bad', `${what} geçersiz karakter içeriyor.`);
  return s;
}
/* "--" işaretinin konamadığı yerler: değer bayrak sanılmasın */
function plainArg(v, what) {
  const s = textArg(v, what).trim();
  if (!s) throw fail('bad', `${what} boş.`);
  if (s.startsWith('-')) throw fail('bad', `${what} “-” ile başlayamaz; öğeyi numarasıyla (ör. e3) dene.`);
  return s;
}
function intArg(v, lo, hi, def) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
}

/* agent-browser hata metni → kısa Türkçe açıklama + tür */
function trError(raw) {
  const s = String(raw || '').trim();
  const rules = [
    [/Unknown ref|Element not found|no longer loaded|Stale ref|Ref not found|document changed/i, 'stale', 'Bu numaralı öğe artık sayfada yok (sayfa değişti). Güncel listeye bakıp yeniden dene.'],
    [/covered by/i, 'covered', 'Öğenin üstünde başka bir şey var (ör. çerez ya da üyelik penceresi). Önce onu kapat, sonra yeniden dene.'],
    [/hidden|not visible|disabled|outside (?:of )?the viewport/i, 'hidden', 'Öğe şu an görünmüyor ya da kapalı. Sayfayı kaydırıp ya da bekleyip yeniden dene.'],
    [/timed? ?out|Timeout/i, 'timeout', 'Sayfa zamanında yanıt vermedi (süre doldu).'],
    [/ERR_NAME_NOT_RESOLVED|getaddrinfo|ENOTFOUND/i, 'net', 'Adres bulunamadı; alan adı yanlış olabilir ya da internet yok.'],
    [/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_REFUSED|ERR_CONNECTION_(?:RESET|CLOSED|TIMED_OUT)|ERR_ADDRESS_UNREACHABLE|ERR_PROXY/i, 'net', 'Sayfaya bağlanılamadı (site kapalı ya da internet yok).'],
    [/ERR_CERT|SSL|certificate/i, 'net', 'Sitenin güvenlik sertifikası geçersiz; sayfa açılmadı.'],
    [/net::ERR_/i, 'net', 'Sayfa açılamadı (ağ hatası).'],
    [/(?:chrome|chromium|browser)[^.\n]*(?:not found|could not be found|no such file|executable)|install chrome|agent-browser install/i, 'nochrome', 'Bilgisayarda kullanılabilir bir Chrome bulunamadı. “tarayıcı ajanını kur” yazarsan Class indirir.'],
    [/Target crashed|page_wedged|Target closed|detached/i, 'crashed', 'Sekme kapandı ya da yanıt vermiyor. Sayfayı yeniden aç.'],
    [/dialog/i, 'dialog', 'Sayfa bir onay penceresi açtı; önce onu kapat.'],
  ];
  for (const [rx, kind, tr] of rules) if (rx.test(s)) return { kind, error: tr };
  return { kind: 'failed', error: 'Tarayıcı komutu yapılamadı' + (s ? `: ${s.split('\n')[0].slice(0, 240)}` : '.') };
}

/* stdout'taki son JSON satırı */
function parseOut(stdout) {
  const lines = String(stdout || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!/^[[{]/.test(lines[i])) continue;
    try { return JSON.parse(lines[i]); } catch { /* sonraki */ }
  }
  return null;
}
function cutSnapshot(s) {
  const t = String(s || '');
  if (t.length <= MAX_SNAP) return { snapshot: t, truncated: false };
  const cut = t.lastIndexOf('\n', MAX_SNAP);
  return { snapshot: t.slice(0, cut > 0 ? cut : MAX_SNAP), truncated: true };
}
function pickRefs(refs) {
  const out = {};
  for (const [k, v] of Object.entries(refs || {})) {
    if (!/^e\d+$/.test(k)) continue;
    out[k] = { role: String(v?.role || '').slice(0, 40), name: String(v?.name || '').slice(0, 200) };
  }
  return out;
}

function createBrowser({
  root = path.join(__dirname, '..', '..'), env = process.env, platform = process.platform, spawnImpl = spawn,
  execPath = process.execPath, exists = fs.existsSync, tmpdir = os.tmpdir(), timeoutMs = 45000, checkPublic = null,
} = {}) {
  const runtimeDir = path.join(root, 'app', 'agent-browser-runtime');
  const localJs = path.join(runtimeDir, 'node_modules', 'agent-browser', 'bin', 'agent-browser.js');
  const npmCli = platform === 'win32'
    ? path.join(path.dirname(execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
    : path.join(path.dirname(execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js');

  function run(cmd, args, { timeout = timeoutMs, cwd = tmpdir } = {}) {
    return new Promise((resolve) => {
      let child;
      try { child = spawnImpl(cmd, args, { cwd, env: { ...env, NO_COLOR: '1' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); }
      catch (e) { resolve({ code: -1, stdout: '', stderr: String(e.message || e), spawnError: true }); return; }
      let out = '', err = '', done = false;
      const finish = (r) => { if (done) return; done = true; clearTimeout(timer); resolve(r); };
      const timer = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} finish({ code: -1, stdout: out, stderr: err, timedOut: true }); }, timeout);
      child.stdout?.on('data', (d) => { if (out.length < 12e6) out += d; });
      child.stderr?.on('data', (d) => { if (err.length < 1e6) err += d; });
      child.on('error', (e) => finish({ code: -1, stdout: out, stderr: String(e.message || e), spawnError: /ENOENT|EACCES|EINVAL/.test(String(e.code || e.message)) }));
      child.on('close', (code) => finish({ code, stdout: out, stderr: err }));
    });
  }

  function candidates() {
    const list = [];
    const own = env.CLASS_AGENT_BROWSER;
    if (own) list.push(/\.[cm]?js$/i.test(own) ? { cmd: execPath, pre: [own], label: own } : { cmd: own, pre: [], label: own });
    if (exists(localJs)) list.push({ cmd: execPath, pre: [localJs], label: 'Class (app/agent-browser-runtime)' });
    if (platform === 'win32') {
      const g = env.APPDATA ? path.join(env.APPDATA, 'npm', 'node_modules', 'agent-browser', 'bin', 'agent-browser.js') : '';
      if (g && exists(g)) list.push({ cmd: execPath, pre: [g], label: 'npm -g' });
    } else list.push({ cmd: 'agent-browser', pre: [], label: 'PATH' });
    return list;
  }

  let cache = null, cacheAt = 0, bin = null;
  const install = { running: false, log: [], error: null };
  const addLog = (s) => { for (const l of String(s || '').split(/\r?\n/)) if (l.trim()) install.log.push(l.trim().slice(0, 200)); install.log.splice(0, Math.max(0, install.log.length - 30)); };

  async function status({ refresh = false } = {}) {
    if (install.running) return { ok: true, available: false, installing: true, installLog: install.log.slice(-8), reason: 'agent-browser kuruluyor…' };
    if (!refresh && cache && Date.now() - cacheAt < (cache.available ? 10 * 60e3 : 30e3)) return cache;
    for (const c of candidates()) {
      const r = await run(c.cmd, [...c.pre, '--version'], { timeout: 20000 });
      const v = String(r.stdout).match(/agent-browser\s+v?(\d+\.\d+\.\d+)/i);
      if (r.code === 0 && v) { bin = c; cache = { ok: true, available: true, version: v[1], bin: c.label }; cacheAt = Date.now(); return cache; }
    }
    bin = null;
    const canInstall = exists(npmCli);
    cache = {
      ok: true, available: false, canInstall,
      reason: canInstall
        ? 'Tarayıcı ajanı (agent-browser) kurulu değil. “tarayıcı ajanını kur” yazarsan Class kendi klasörüne kurar (yaklaşık 15 MB; bilgisayarda Chrome yoksa ayrıca ~170 MB Chrome for Testing iner).'
        : 'Tarayıcı ajanı (agent-browser) kurulu değil. Bilgisayarda bir komut penceresinde “npm install -g agent-browser” çalıştır, sonra yeniden dene.',
      ...(install.error ? { lastInstallError: install.error } : {}),
    };
    cacheAt = Date.now();
    return cache;
  }

  /* ---- oturumlar: her oturumun komutları sırayla; en çok MAX_SESSIONS açık ---- */
  const queues = new Map();
  const live = new Map(); /* ad → son kullanım */
  function serial(sess, fn) {
    const prev = queues.get(sess) || Promise.resolve();
    const job = prev.then(fn, fn);
    queues.set(sess, job.catch(() => {}));
    return job;
  }
  async function ab(sess, args, { timeout } = {}) {
    if (!bin) { const st = await status(); if (!st.available) throw fail('missing', st.installing ? 'agent-browser şu an kuruluyor; bitince yeniden dene.' : st.reason, { canInstall: !!st.canInstall }); }
    const r = await run(bin.cmd, [...bin.pre, '--session', sess, '--json', ...args], { timeout: timeout || timeoutMs });
    if (r.spawnError) { cache = null; bin = null; throw fail('missing', 'agent-browser çalıştırılamadı: ' + r.stderr.slice(0, 200)); }
    if (r.timedOut) throw fail('timeout', `Tarayıcı ${Math.round((timeout || timeoutMs) / 1000)} saniyede yanıt vermedi.`);
    const j = parseOut(r.stdout);
    if (!j) throw fail('failed', 'agent-browser anlaşılır bir yanıt vermedi.', { raw: (r.stderr || r.stdout).slice(-400) });
    if (Array.isArray(j)) return j;
    if (j.success === false || j.error) { const t = trError(j.error || r.stderr); throw fail(t.kind, t.error, { raw: String(j.error || '').slice(0, 600) }); }
    return j.data || {};
  }
  async function touch(sess) {
    live.set(sess, Date.now());
    if (live.size <= MAX_SESSIONS) return;
    const old = [...live.entries()].filter(([s]) => s !== sess).sort((a, b) => a[1] - b[1])[0];
    if (old) { live.delete(old[0]); serial(old[0], () => ab(old[0], ['close'], { timeout: 10000 }).catch(() => {})); }
  }

  async function checkUrl(raw, guard) {
    let u;
    const s = String(raw || '').trim();
    try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s); } catch { throw fail('bad', 'Adres anlaşılamadı.'); }
    if (u.href === 'about:blank') return u.href;
    if (!/^https?:$/.test(u.protocol)) throw fail('blocked', 'Yalnız http:// ve https:// adresleri açılabilir.');
    if (guard !== 'user' && checkPublic) {
      try { await checkPublic(u.href); } catch (e) { throw fail('blocked', 'Yerel ya da özel ağ adresini yalnız sen açabilirsin (ajan açamaz): ' + (e?.message || 'engellendi')); }
    }
    return u.href;
  }

  /* izinli işlemler → komut satırı argümanları (bayraklar burada sabit) */
  async function argsFor(b) {
    const a = String(b.action || '');
    switch (a) {
      case 'open': return ['open', await checkUrl(b.url, b.guard)];
      case 'snapshot': return ['snapshot', '-i', '-c'];
      case 'click': case 'dblclick': case 'hover': case 'focus': case 'check': case 'uncheck': return [a, refArg(b.ref)];
      case 'fill': case 'type': return [a, refArg(b.ref), '--', textArg(b.text)];
      case 'select': return ['select', refArg(b.ref), '--', plainArg(b.value, 'Seçenek')];
      case 'press': { const k = String(b.key || '').trim(); if (!KEY_RX.test(k)) throw fail('bad', 'Tuş anlaşılamadı (ör. Enter, Tab, Escape, ArrowDown, Control+a).'); return ['press', k]; }
      case 'scroll': { const d = String(b.dir || 'down'); if (!['up', 'down', 'left', 'right'].includes(d)) throw fail('bad', 'Kaydırma yönü: yukarı, aşağı, sola, sağa.'); return ['scroll', d, String(intArg(b.px, 50, 5000, 600))]; }
      case 'back': case 'forward': case 'reload': return [a];
      case 'read': return ['read'];
      case 'url': return ['get', 'url'];
      case 'title': return ['get', 'title'];
      case 'text': return ['get', 'text', refArg(b.ref)];
      case 'wait': {
        const ms = String(intArg(b.timeout, 500, 25000, 10000));
        return b.ref ? ['wait', refArg(b.ref), '--timeout', ms] : ['wait', '--text', plainArg(b.text, 'Beklenecek yazı'), '--timeout', ms];
      }
      case 'tabs': return ['tab'];
      case 'tabNew': return ['tab', 'new', await checkUrl(b.url, b.guard)];
      case 'tabSwitch': case 'tabClose': {
        const id = String(b.tab || '').trim().toLowerCase();
        if (!/^t\d{1,4}$/.test(id)) throw fail('bad', 'Sekme numarası anlaşılamadı (ör. t2).');
        return a === 'tabSwitch' ? ['tab', id] : ['tab', 'close', id];
      }
      case 'find': {
        const by = String(b.by || 'text'), act = String(b.act || 'click');
        if (!FIND_BY.includes(by)) throw fail('bad', 'Arama türü: yazı, etiket, rol ya da yer tutucu.');
        if (!FIND_ACT.includes(act)) throw fail('bad', 'Bu işlem yapılamaz.');
        const val = by === 'role' ? String(b.value || '').toLowerCase() : plainArg(b.value, 'Aranan yazı');
        if (by === 'role' && !ROLES.includes(val)) throw fail('bad', 'Öğe türü anlaşılamadı.');
        const out = ['find', by, val, act];
        if (act === 'fill' || act === 'type') out.push(plainArg(b.text, 'Yazılacak metin'));
        if (b.name) out.push('--name', plainArg(b.name, 'Öğe adı'));
        return out;
      }
      case 'close': return ['close'];
      default: throw fail('bad', 'Bu tarayıcı işlemi yok: ' + a.slice(0, 40));
    }
  }

  async function pageState(sess) {
    const rows = await ab(sess, ['batch', 'snapshot -i -c', 'get title', 'get url'], { timeout: 30000 });
    const val = (i) => (Array.isArray(rows) && rows[i] && !rows[i].error ? rows[i].result || {} : {});
    const snap = val(0);
    return { title: String(val(1).title || '').slice(0, 300), url: String(val(2).url || snap.origin || '').slice(0, 2000), ...cutSnapshot(snap.snapshot), refs: pickRefs(snap.refs) };
  }

  async function shoot(sess, { annotate = false, full = false } = {}) {
    const file = path.join(tmpdir, `class-ab-${process.pid}-${crypto.randomBytes(6).toString('hex')}.jpg`);
    try {
      const d = await ab(sess, ['screenshot', ...(annotate ? ['--annotate'] : []), ...(full ? ['--full'] : []), '--screenshot-format', 'jpeg', '--screenshot-quality', '80', file], { timeout: 40000 });
      const buf = await fsp.readFile(file);
      if (buf.length > 15 * 1024 * 1024) throw fail('failed', 'Ekran görüntüsü çok büyük.');
      const ann = Array.isArray(d.annotations) ? d.annotations.slice(0, 300).map((x) => ({ n: x.number, ref: x.ref, role: x.role, name: String(x.name || '').slice(0, 120) })) : undefined;
      return { mime: 'image/jpeg', b64: buf.toString('base64'), bytes: buf.length, annotate: !!annotate, full: !!full, ...(ann ? { annotations: ann } : {}) };
    } finally { fsp.rm(file, { force: true }).catch(() => {}); }
  }

  /* işlem verisinden gereken küçük parça (lifecycle vb. atılır) */
  function slim(action, d) {
    if (action === 'read') { const c = String(d.content || ''); return { content: c.slice(0, MAX_READ), truncated: c.length > MAX_READ || !!d.truncated, url: d.url || d.finalUrl || '' }; }
    if (action === 'tabs' || Array.isArray(d.tabs)) return { tabs: (d.tabs || []).slice(0, 50).map((t) => ({ id: t.tabId, title: String(t.title || '').slice(0, 200), url: String(t.url || '').slice(0, 500), active: !!t.active })) };
    const keep = {};
    for (const k of ['title', 'url', 'text', 'filled', 'clicked', 'checked', 'selected', 'pressed', 'scrolled', 'closed', 'tabId', 'total']) if (d[k] !== undefined) keep[k] = typeof d[k] === 'string' ? d[k].slice(0, 20000) : d[k];
    if (d.warning) keep.warning = String(d.warning).slice(0, 300);
    return keep;
  }

  function runAction(body) {
    const b = body && typeof body === 'object' ? body : {};
    const sess = sessionName(b.session);
    const action = String(b.action || '');
    return serial(sess, async () => {
      try {
        const args = await argsFor(b);
        if (action !== 'close') await touch(sess);
        const wait = action === 'wait' ? intArg(b.timeout, 500, 25000, 10000) + 10000 : undefined;
        const d = action === 'snapshot' ? {} : await ab(sess, args, { timeout: wait });
        const out = { ok: true, action, data: slim(action, d) };
        if (action === 'close') { live.delete(sess); return out; }
        if (CHANGES.has(action) && b.state !== false) out.page = await pageState(sess);
        if (b.shot) { try { out.shot = await shoot(sess, typeof b.shot === 'object' ? b.shot : {}); } catch (e) { out.shotError = e.message; } }
        return out;
      } catch (e) {
        return { ok: false, action, kind: e.kind || 'failed', error: String(e.message || e), ...(e.raw ? { raw: e.raw } : {}), ...(e.canInstall ? { canInstall: true } : {}) };
      }
    });
  }

  function screenshot(body) {
    const b = body && typeof body === 'object' ? body : {};
    const sess = sessionName(b.session);
    return serial(sess, async () => {
      try { await touch(sess); return { ok: true, action: 'screenshot', shot: await shoot(sess, { annotate: !!b.annotate, full: !!b.full }) }; }
      catch (e) { return { ok: false, action: 'screenshot', kind: e.kind || 'failed', error: String(e.message || e) }; }
    });
  }

  async function startInstall() {
    if (install.running) return { ok: true, started: false, installing: true };
    const st = await status({ refresh: true });
    if (st.available) return { ok: true, started: false, available: true, version: st.version };
    if (!exists(npmCli)) return { ok: false, error: st.reason };
    Object.assign(install, { running: true, log: [], error: null });
    cache = null;
    (async () => {
      try {
        await fsp.mkdir(runtimeDir, { recursive: true });
        addLog(`agent-browser ${PIN} kuruluyor: ${runtimeDir}`);
        let r = await run(execPath, [npmCli, 'install', '--prefix', runtimeDir, '--no-audit', '--no-fund', '--loglevel=error', `agent-browser@${PIN}`], { timeout: 10 * 60e3, cwd: runtimeDir });
        addLog(r.stderr);
        if (r.code !== 0) throw new Error(r.timedOut ? 'İndirme 10 dakikada bitmedi.' : 'npm kurulumu başarısız: ' + (r.stderr || r.stdout).slice(-400));
        install.running = false; cache = null;
        const s2 = await status({ refresh: true });
        if (!s2.available) throw new Error('agent-browser kuruldu ama çalıştırılamadı.');
        install.running = true;
        addLog('Chrome denetleniyor…');
        const probe = 'cls-probe';
        r = await run(bin.cmd, [...bin.pre, '--session', probe, '--json', 'open', 'about:blank'], { timeout: 90000 });
        const pj = parseOut(r.stdout);
        if (!pj?.success) {
          addLog('Bilgisayarda kullanılabilir Chrome yok; Chrome for Testing indiriliyor (~170 MB)…');
          r = await run(bin.cmd, [...bin.pre, 'install'], { timeout: 30 * 60e3 });
          addLog(r.stdout.split(/\r?\n/).slice(-3).join('\n'));
          if (r.code !== 0) throw new Error('Chrome indirilemedi: ' + (r.stderr || r.stdout).slice(-300));
        } else addLog('Bilgisayardaki Chrome kullanılacak.');
        await run(bin.cmd, [...bin.pre, '--session', probe, 'close'], { timeout: 15000 });
        addLog('Kuruldu.');
      } catch (e) { install.error = String(e.message || e); addLog(install.error); }
      finally { install.running = false; cache = null; }
    })();
    return { ok: true, started: true };
  }

  /* sunucu kapanırken açık oturumları kapat (en çok ~4 sn) */
  async function closeAll() {
    if (!bin || !live.size) return;
    const names = [...live.keys()]; live.clear();
    await Promise.allSettled(names.map((s) => run(bin.cmd, [...bin.pre, '--session', s, 'close'], { timeout: 4000 })));
  }

  /** true döndürürse istek karşılandı */
  async function handle(req, res, { readJsonBody, json }) {
    const url = req.url.split('?')[0];
    if (url === '/api/browser/status' && req.method === 'GET') { json(res, 200, await status({ refresh: /[?&]refresh=1/.test(req.url) })); return true; }
    if (url === '/api/browser/run' && req.method === 'POST') { const b = await readJsonBody(req, res); if (!b) return true; json(res, 200, b.action === 'screenshot' ? await screenshot(b) : await runAction(b)); return true; }
    if (url === '/api/browser/install' && req.method === 'POST') { const b = await readJsonBody(req, res); if (!b) return true; json(res, 200, await startInstall()); return true; }
    return false;
  }

  return { status, run: runAction, screenshot, startInstall, closeAll, handle, cached: () => cache, sessions: () => [...live.keys()], _install: install };
}

module.exports = { createBrowser, sessionName, trError, parseOut, KEY_RX, PIN };
