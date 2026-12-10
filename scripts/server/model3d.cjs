'use strict';
/* 3D model (sand3d): sohbetin yazdığı kısa sand3d programını bilgisayardaki Python + Blender (bpy) ile çalıştırıp GLB döndürür.
   sand3d — Sandflow-ai, Apache-2.0 — https://github.com/Sandflow-ai/sand3d (pip install sand3d; Python 3.11 ya da 3.13).

   GET  /api/3d/status   { ok, available, python, version, bpy, reason, canInstall, installing, installLog }
   POST /api/3d/build    { code, name } → { ok, glb (base64), name, parts, triangles, size:[x,y,z], unit, seconds }
                          ya da { ok:false, kind:'missing'|'rejected'|'runtime'|'timeout'|'busy'|'bad', error, detail }
   POST /api/3d/install  Python 3.11/3.13 varsa app/sand3d-runtime içine ayrı bir ortam kurup sand3d'yi indirir (~400 MB).

   Program güvenilmezdir (dil modeli yazar). Denetim ve kısıtlı çalıştırma sand3d_runner.py içinde; burada süre sınırı
   (aşılırsa alt süreç öldürülür), tek seferde tek iş, çıktı boyutu sınırı ve geçici klasör temizliği var. */
const { spawn } = require('child_process');
const fs = require('fs');
const fsp = require('fs/promises');
const os = require('os');
const path = require('path');

const RUNNER = path.join(__dirname, 'sand3d_runner.py');
const MARK = '@@S3D@@';
const MAX_GLB = 40 * 1024 * 1024;
const MAX_CODE = 40000;

function parseResult(stdout) {
  const i = String(stdout || '').lastIndexOf(MARK);
  if (i < 0) return null;
  const line = stdout.slice(i + MARK.length).split(/\r?\n/)[0];
  try { return JSON.parse(line); } catch { return null; }
}

function createModel3d({ root = path.join(__dirname, '..', '..'), env = process.env, platform = process.platform, spawnImpl = spawn, timeoutMs = 120000, checkTimeoutMs = 90000, exists = fs.existsSync } = {}) {
  const venvDir = path.join(root, 'app', 'sand3d-runtime');
  const venvPy = platform === 'win32' ? path.join(venvDir, 'Scripts', 'python.exe') : path.join(venvDir, 'bin', 'python');
  const systemPys = platform === 'win32' ? [['py', '-3.13'], ['py', '-3.11'], ['python']] : [['python3.13'], ['python3.11'], ['python3']];

  /* bir komutu çalıştır; süre dolarsa öldür */
  function run(cmd, args, { input = '', timeout = timeoutMs, cwd = os.tmpdir() } = {}) {
    return new Promise((resolve) => {
      let child;
      try { child = spawnImpl(cmd, args, { cwd, env: { ...env, PYTHONIOENCODING: 'utf-8' }, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); }
      catch (e) { resolve({ code: -1, stdout: '', stderr: String(e.message || e), spawnError: true }); return; }
      let out = '', err = '', done = false, timedOut = false;
      const finish = (r) => { if (done) return; done = true; clearTimeout(timer); resolve(r); };
      const timer = setTimeout(() => { timedOut = true; try { child.kill('SIGKILL'); } catch {} finish({ code: -1, stdout: out, stderr: err, timedOut: true }); }, timeout);
      child.stdout?.on('data', (d) => { if (out.length < 4e6) out += d; });
      child.stderr?.on('data', (d) => { if (err.length < 1e6) err += d; });
      child.on('error', (e) => finish({ code: -1, stdout: out, stderr: String(e.message || e), spawnError: true }));
      child.on('close', (code) => finish({ code, stdout: out, stderr: err, timedOut }));
      try { child.stdin?.end(input); } catch {}
    });
  }

  let cache = null, cacheAt = 0, pyCmd = null;
  const install = { running: false, log: [], error: null, done: false };
  const addLog = (s) => { for (const l of String(s).split(/\r?\n/)) if (l.trim()) install.log.push(l.trim().slice(0, 200)); install.log.splice(0, Math.max(0, install.log.length - 30)); };

  function candidates() {
    const list = [];
    if (env.CLASS_SAND3D_PYTHON) list.push([env.CLASS_SAND3D_PYTHON]);
    if (exists(venvPy)) list.push([venvPy]);
    return list.concat(systemPys);
  }

  /* sand3d hangi Python'da kurulu? Yoksa kurulum için uygun (3.11 / 3.13) bir Python var mı? */
  async function status({ refresh = false } = {}) {
    if (install.running) return { ok: true, available: false, installing: true, installLog: install.log.slice(-8), reason: 'sand3d kuruluyor…' };
    if (!refresh && cache && Date.now() - cacheAt < (cache.available ? 10 * 60e3 : 30e3)) return cache;
    let base = null;
    for (const c of candidates()) {
      const r = await run(c[0], [...c.slice(1), RUNNER, '--check'], { timeout: checkTimeoutMs });
      if (r.spawnError) continue;
      const p = parseResult(r.stdout);
      if (p?.ok) { pyCmd = c; cache = { ok: true, available: true, python: c.join(' '), pythonVersion: p.python, version: p.version, bpy: p.bpy }; cacheAt = Date.now(); return cache; }
      if (!base && p?.python && /^3\.(11|13)\./.test(p.python) && c[0] !== venvPy) base = { cmd: c, version: p.python };
    }
    pyCmd = null;
    cache = {
      ok: true, available: false, canInstall: !!base, installPython: base ? `${base.cmd.join(' ')} (${base.version})` : null,
      reason: base ? `sand3d kurulu değil. Bilgisayarında Python ${base.version} var; “3D motorunu kur” dersen indirip kurarım (yaklaşık 400 MB).`
        : 'sand3d için Python 3.11 ya da 3.13 gerekiyor (3.12 olmaz: Blender’ın bpy paketi yalnız bu ikisi için var). python.org’dan Python 3.13 kur, sonra “3D motorunu kur” yaz.',
      ...(install.error ? { lastInstallError: install.error } : {}),
    };
    cacheAt = Date.now();
    return cache;
  }

  async function startInstall() {
    if (install.running) return { ok: true, started: false, installing: true };
    const st = await status({ refresh: true });
    if (st.available) return { ok: true, started: false, available: true };
    if (!st.canInstall) return { ok: false, error: st.reason };
    let base = null;
    for (const c of systemPys.concat(env.CLASS_SAND3D_PYTHON ? [[env.CLASS_SAND3D_PYTHON]] : [])) {
      const r = await run(c[0], [...c.slice(1), '-c', 'import sys;print("%d.%d" % sys.version_info[:2])'], { timeout: 20000 });
      if (!r.spawnError && /^3\.(11|13)\s*$/.test(r.stdout)) { base = c; break; }
    }
    if (!base) return { ok: false, error: 'Uygun Python (3.11 / 3.13) bulunamadı.' };
    Object.assign(install, { running: true, log: [], error: null, done: false });
    cache = null;
    (async () => {
      try {
        addLog(`Ayrı ortam kuruluyor: ${venvDir}`);
        let r = await run(base[0], [...base.slice(1), '-m', 'venv', venvDir], { timeout: 5 * 60e3 });
        addLog(r.stderr); if (r.code !== 0) throw new Error('Python ortamı (venv) kurulamadı: ' + (r.stderr || r.stdout).slice(-300));
        addLog('sand3d ve Blender çekirdeği (bpy) indiriliyor; birkaç dakika sürebilir…');
        r = await run(venvPy, ['-m', 'pip', 'install', '--disable-pip-version-check', '--progress-bar', 'off', 'sand3d'], { timeout: 40 * 60e3 });
        addLog(r.stdout.split(/\r?\n/).filter((l) => /^(Collecting|Successfully|ERROR)/.test(l)).join('\n'));
        if (r.code !== 0) throw new Error(r.timedOut ? 'İndirme 40 dakikada bitmedi.' : 'pip kurulumu başarısız: ' + (r.stderr || r.stdout).slice(-400));
        install.done = true; addLog('Kuruldu.');
      } catch (e) { install.error = String(e.message || e); addLog(install.error); }
      finally { install.running = false; cache = null; }
    })();
    return { ok: true, started: true };
  }

  let queue = Promise.resolve(), waiting = 0;
  function build(body) {
    const code = String(body?.code || '');
    const name = String(body?.name || 'model').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'model';
    if (!code.trim()) return Promise.resolve({ ok: false, kind: 'bad', error: 'Program boş.' });
    if (code.length > MAX_CODE) return Promise.resolve({ ok: false, kind: 'bad', error: `Program çok uzun (${code.length} karakter).` });
    if (waiting >= 3) return Promise.resolve({ ok: false, kind: 'busy', error: 'Sırada çok iş var; biraz sonra yeniden dene.' });
    waiting++;
    const job = queue.then(() => buildNow(code, name)).finally(() => { waiting--; });
    queue = job.catch(() => {});
    return job;
  }

  async function buildNow(code, name) {
    const st = await status();
    if (!st.available || !pyCmd) return { ok: false, kind: 'missing', error: st.installing ? 'sand3d şu an kuruluyor; bitince yeniden dene.' : st.reason, canInstall: !!st.canInstall };
    const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'class-3d-'));
    try {
      const r = await run(pyCmd[0], [...pyCmd.slice(1), RUNNER, dir], { input: JSON.stringify({ code, name }), cwd: dir });
      if (r.timedOut) return { ok: false, kind: 'timeout', error: `Model ${Math.round(timeoutMs / 1000)} saniyede bitmedi (program çok ağır ya da sonsuz döngü).`, detail: 'timeout: the program ran too long; make it simpler (fewer parts, lower facets)' };
      const p = parseResult(r.stdout);
      if (!p) return { ok: false, kind: 'runtime', error: 'sand3d çalıştırıcısı sonuç vermedi.', detail: (r.stderr || '').slice(-1500) };
      if (!p.ok) {
        cache = p.kind === 'missing' ? null : cache;
        const tr = p.kind === 'rejected' ? 'Program güvenlik denetiminden geçmedi' : p.kind === 'missing' ? 'sand3d yüklenemedi' : 'Program çalışırken hata verdi';
        return { ok: false, kind: p.kind || 'runtime', error: `${tr}: ${p.error}`, detail: p.error, log: p.log || '' };
      }
      const stat = await fsp.stat(p.file);
      if (path.dirname(path.resolve(p.file)) !== path.resolve(dir)) return { ok: false, kind: 'runtime', error: 'Çıktı beklenmeyen bir yerde.' };
      if (stat.size > MAX_GLB) return { ok: false, kind: 'runtime', error: `Model çok büyük (${Math.round(stat.size / 1048576)} MB).`, detail: 'the exported model is too large; use fewer parts or lower facets' };
      const glb = (await fsp.readFile(p.file)).toString('base64');
      return { ok: true, glb, name, bytes: stat.size, parts: p.parts, triangles: p.triangles, size: p.size, unit: p.unit, seconds: p.seconds, version: p.version, log: p.log || '' };
    } finally {
      fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }

  /** true döndürürse istek karşılandı */
  async function handle(req, res, { readJsonBody, json }) {
    const url = req.url.split('?')[0];
    if (url === '/api/3d/status' && req.method === 'GET') { json(res, 200, await status({ refresh: /[?&]refresh=1/.test(req.url) })); return true; }
    if (url === '/api/3d/build' && req.method === 'POST') { const b = await readJsonBody(req, res); if (!b) return true; json(res, 200, await build(b)); return true; }
    if (url === '/api/3d/install' && req.method === 'POST') { const b = await readJsonBody(req, res); if (!b) return true; json(res, 200, await startInstall()); return true; }
    return false;
  }

  return { status, build, startInstall, handle, cached: () => cache, _install: install };
}

module.exports = { createModel3d, parseResult };
