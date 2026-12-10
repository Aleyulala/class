/* OmniRoute sohbette adım adım: niyet, adres, komutlar, bağlantı denemesi */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { omniIntent, normBase, isLoopback, mixedBlocked, guessOs, installSteps, startCmd, opencodeSteps, classifyProbe, modelIds, OMNI_BASE, OMNI_MODELS, OS_LIST } from '../docs/omniroute.js';
import { stepMatch } from '../docs/steps.js';

test('niyet: kurulum istekleri sihirbazı açar, "nedir" soruları sohbete gider', () => {
  for (const t of ['omniroute kur', 'OmniRoute’u ayarla', 'Omnierouteda yazıyla chatde soru sora sora adım adım sorarak ayarlayalım', 'omniroute', 'omni route bağla', 'omniroute kurulumu']) assert.ok(omniIntent(t), t);
  for (const t of ['omniroute nedir', 'omniroute ne işe yarar', 'bugün hava nasıl', 'routerımı kur']) assert.ok(!omniIntent(t), t);
});

test('adres: IP, ad, kapı ve /v1 tamamlanır; anlamsız yazı adres sayılmaz', () => {
  assert.equal(normBase('192.168.1.5'), 'http://192.168.1.5:20128/v1');
  assert.equal(normBase('pc.local:20128'), 'http://pc.local:20128/v1');
  assert.equal(normBase('http://10.0.0.2:20128/v1/'), 'http://10.0.0.2:20128/v1');
  assert.equal(normBase('localhost'), OMNI_BASE);
  assert.equal(normBase('http://ev-pc:9000'), 'http://ev-pc:9000/v1');
  assert.equal(normBase('https://omni.ornek.com/omniroute'), 'https://omni.ornek.com/omniroute/v1', 'ters vekil: kapı eklenmez');
  for (const t of ['evet', 'tamam', '', 'iki kelime', 'ftp://x.com']) assert.equal(normBase(t), '', t);
});

test('bu bilgisayar / karışık içerik: https sayfa yalnız localhost’a http ile ulaşır', () => {
  assert.ok(isLoopback(OMNI_BASE)); assert.ok(isLoopback('http://127.0.0.1:20128/v1')); assert.ok(!isLoopback('http://192.168.1.5:20128/v1'));
  assert.ok(mixedBlocked('https:', 'http://192.168.1.5:20128/v1'));
  assert.ok(!mixedBlocked('https:', OMNI_BASE));
  assert.ok(!mixedBlocked('http:', 'http://192.168.1.5:20128/v1'));
});

test('kurulum komutları betikten: Fedora dnf + ~/.npm-global (sudo’suz npm) + npm install -g omniroute', () => {
  const f = installSteps('fedora').map((s) => s.code).join('\n');
  assert.match(f, /sudo dnf install -y git curl nodejs npm/);
  assert.match(f, /npm config set prefix ~\/\.npm-global/);
  assert.match(f, /\.bashrc/);
  assert.match(f, /npm install -g omniroute/);
  assert.doesNotMatch(f, /sudo npm/, 'npm sudo’suz');
  assert.match(installSteps('debian').map((s) => s.code).join('\n'), /setup_24\.x/);
  assert.match(installSteps('mac').map((s) => s.code).join('\n'), /brew install node/);
  assert.match(installSteps('windows').map((s) => s.code).join('\n'), /winget install OpenJS\.NodeJS\.LTS/);
  for (const o of OS_LIST) assert.ok(installSteps(o.id).some((s) => /node --version/.test(s.code)), o.id + ': sürüm denetimi');
  assert.deepEqual(installSteps('bilinmeyen'), []);
});

test('başlatma: Class’ın kökenine CORS izni; Linux’ta arka planda, kayıt ~/omniroute.log', () => {
  const l = startCmd('fedora', 'https://aleyulala.github.io/');
  assert.match(l, /^CORS_ALLOWED_ORIGINS="https:\/\/aleyulala\.github\.io" REQUIRE_API_KEY=false nohup omniroute > ~\/omniroute\.log 2>&1 &/);
  assert.doesNotMatch(l, /CORS_ALLOW_ALL/, 'her siteye açılmaz');
  assert.match(startCmd('windows', 'http://localhost:8080'), /\$env:CORS_ALLOWED_ORIGINS="http:\/\/localhost:8080"/);
});

test('OpenCode: betikteki eklenti ayarı', () => {
  const c = opencodeSteps('fedora').map((s) => s.code).join('\n');
  assert.match(c, /npm install -g opencode-ai/);
  assert.match(c, /"@omniroute\/opencode-plugin"/);
  assert.match(c, /~\/\.config\/opencode\/opencode\.json/);
  assert.match(opencodeSteps('windows').map((s) => s.code).join('\n'), /Set-Content .*opencode\.json/);
});

test('bağlantı denemesi: sonuçtan ne yapılacağı', () => {
  assert.equal(classifyProbe({ status: 200 }), 'ok');
  assert.equal(classifyProbe({ status: 401 }), 'key');
  assert.equal(classifyProbe({ status: 403 }), 'key');
  assert.equal(classifyProbe({ status: 503 }), 'noprovider');
  assert.equal(classifyProbe({ status: 404 }), 'path');
  assert.equal(classifyProbe({ status: 500 }), 'http');
  assert.equal(classifyProbe({ threw: true, reachable: true }), 'cors', 'sunucu açık ama tarayıcıya izin yok');
  assert.equal(classifyProbe({ threw: true, reachable: false }), 'closed');
  assert.equal(classifyProbe({ timedOut: true }), 'closed');
  assert.equal(classifyProbe({ mixed: true }), 'mixed');
  assert.deepEqual(modelIds({ data: [{ id: 'auto' }, { id: 'gemini/gemini-3.5-flash' }, { id: 'auto' }] }), ['auto', 'gemini/gemini-3.5-flash']);
  assert.deepEqual(modelIds(null), []);
});

test('seçenekler yazıyla: sistem adı ve model numarası', () => {
  assert.equal(stepMatch('ubuntu', OS_LIST), 1);
  assert.equal(stepMatch('Windows 11', OS_LIST), 3);
  assert.equal(stepMatch('2', OMNI_MODELS.map((m) => ({ label: m.id }))), 1);
  assert.equal(stepMatch('auto/cheap', OMNI_MODELS.map((m) => ({ label: m.id }))), 2);
  assert.equal(guessOs('Mozilla/5.0 (X11; Fedora; Linux x86_64)'), 'fedora');
  assert.equal(guessOs('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'windows');
  assert.equal(guessOs('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), '');
});

test('sağlayıcı listesi: OmniRoute “Diğer”den önce; bilgisayardaki adres', async () => {
  const { PROVIDER_PRESETS } = await import('../docs/providers.js');
  const ids = PROVIDER_PRESETS.map((p) => p.id);
  assert.equal(ids.indexOf('omniroute'), ids.indexOf('other') - 1);
  const o = PROVIDER_PRESETS.find((p) => p.id === 'omniroute');
  assert.equal(o.base, OMNI_BASE); assert.equal(o.model, 'auto'); assert.equal(o.key, '', 'anahtar isteğe bağlı');
  const app = fs.readFileSync(new URL('../docs/app.js', import.meta.url), 'utf8');
  assert.match(app, /function omniWizard\(/);
  assert.match(app, /omniIntent\(t\)/, 'sohbette "omniroute kur" sihirbazı açar');
});
