/* OmniRoute sohbette adım adım (saf, DOM'suz; Node'da test edilir).
   OmniRoute: birçok yapay zekâ sağlayıcısını tek, OpenAI uyumlu bir adreste toplayan, bilgisayarda çalışan ağ geçidi (npm: omniroute, MIT).
   Bilgiler paketin kendi belgelerinden (omniroute 3.8.55 README ve .env.example):
   - kurulum: npm install -g omniroute, başlatma: omniroute · Node.js >=22.22.2 <23 ya da >=24 <27
   - panel ve API aynı kapıda: http://localhost:20128 (API: /v1) · model "auto" ve çeşitleri (auto/fast, auto/cheap, auto/coding…)
   - panelde parola belirlenip en az bir sağlayıcı bağlanmadan "auto" HTTP 503 döner
   - REQUIRE_API_KEY varsayılanı false; yalnız bu bilgisayardan (127.0.0.1) erişilir · anahtar: panel › API Keys
   - tarayıcıdan erişim: CORS_ALLOWED_ORIGINS=<sitenin kökeni> (virgülle ayrılmış liste; joker yok, CORS_ALLOW_ALL=true her siteye açar)
   Linux komutları kullanıcının install_omniroute_opencode.sh betiğinden (Fedora) uyarlandı: npm'in global klasörü ~/.npm-global
   (sudo gerekmez), OmniRoute arka planda nohup ile başlar, kayıtlar ~/omniroute.log; OpenCode için @omniroute/opencode-plugin. */

export const OMNI_PORT = 20128;
export const OMNI_PANEL = `http://localhost:${OMNI_PORT}`;
export const OMNI_BASE = `${OMNI_PANEL}/v1`;
export const NODE_RANGE = '22.22.2 ya da üstü 22.x, veya 24.x–26.x';

/** Sohbet modeli seçenekleri (paketin README tablosundaki açıklamalara göre) */
export const OMNI_MODELS = [
  { id: 'auto', sub: 'Dengeli: bağlı sağlayıcılar arasından en uygununu kendisi seçer' },
  { id: 'auto/fast', sub: 'Hızlı cevabı ve sağlıklı sağlayıcıyı öne alır' },
  { id: 'auto/cheap', sub: 'Daha ucuz modelleri öne alır' },
  { id: 'auto/coding', sub: 'Kod yazmak için kaliteyi öne alır' },
];

const fold = (t) => String(t || '').toLocaleLowerCase('tr')
  .replace(/[çğıöşüâîû]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c])
  .replace(/[’']/g, ' ').replace(/[^a-z0-9/:. ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** "omniroute kur", "omniroute'u ayarla", "omnierouteda adım adım ayarlayalım", "omniroute" → kurulum sihirbazı.
    "omniroute nedir" gibi sorular sohbete gider. */
export function omniIntent(text) {
  const t = fold(text);
  if (!/\bomni\s?e?\s?rout/.test(t)) return false;
  if (/\b(nedir|ne demek|ne ise yarar|neye yarar|nasil calisir|hakkinda|anlat)\b/.test(t) && !/\b(kur|ayarla|bagla)/.test(t)) return false;
  if (/\b(kur|kurul|ayarla|ayarlay|bagla|baglan|yukle|calistir|baslat|setup|install|configure|uyarla|adim adim)/.test(t)) return true;
  return t.split(' ').length <= 3;
}

/** Yazılan adres → OmniRoute API adresi. "192.168.1.5", "pc.local:20128", "http://x:20128/v1" → http://…:20128/v1; anlaşılmazsa ''.
    Kapı yazılmadıysa 20128 eklenir (https ile yazılan ters vekil adresine eklenmez). Tek sözcük ("evet") adres sayılmaz. */
export function normBase(input) {
  let s = String(input || '').trim().replace(/[\s,;]+$/, '').replace(/\.$/, '');
  if (!s || /\s/.test(s)) return '';
  const hadScheme = /^https?:\/\//i.test(s);
  if (!hadScheme) s = 'http://' + s;
  let u; try { u = new URL(s); } catch { return ''; }
  const host = u.hostname;
  const explicitPort = /^https?:\/\/(\[[^\]]+\]|[^/:?#]+):\d+/i.test(s);
  const ip = /^\d{1,3}(\.\d{1,3}){3}$/.test(host), v6 = /^\[.+\]$/.test(host), named = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/i.test(host);
  if (!/^https?:$/.test(u.protocol) || !(ip || v6 || named)) return '';
  if (!(hadScheme || explicitPort || ip || v6 || host === 'localhost' || host.includes('.'))) return '';
  const port = explicitPort ? u.port : hadScheme && u.protocol === 'https:' ? '' : String(OMNI_PORT);
  const path = u.pathname.replace(/\/+$/, '');
  return `${u.protocol}//${host}${port ? ':' + port : ''}${/\/v1$/.test(path) ? path : path + '/v1'}`;
}

/** Bu bilgisayar mı? (localhost, 127.x, ::1) */
export const isLoopback = (base) => { try { return /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i.test(new URL(base).hostname); } catch { return false; } };

/** https sayfadan http adrese (bu bilgisayar dışında) tarayıcı istek göndermez: karışık içerik */
export const mixedBlocked = (pageProtocol, base) => pageProtocol === 'https:' && /^http:/i.test(base) && !isLoopback(base);

export const OS_LIST = [
  { id: 'fedora', label: 'Fedora', say: ['fedora', 'red hat', 'rhel', 'centos', 'nobara'] },
  { id: 'debian', label: 'Ubuntu / Debian / Mint', say: ['ubuntu', 'debian', 'mint', 'linux mint', 'pop os', 'zorin', 'pardus'] },
  { id: 'mac', label: 'macOS', say: ['mac', 'macos', 'osx', 'apple'] },
  { id: 'windows', label: 'Windows', say: ['windows', 'win', 'windows 10', 'windows 11'] },
];
/** Tarayıcının bildirdiği sisteme göre öneri ('' = bilinmiyor) */
export function guessOs(ua = '') {
  const u = String(ua);
  if (/Windows/i.test(u)) return 'windows';
  if (/Macintosh|Mac OS X/i.test(u) && !/iPhone|iPad/i.test(u)) return 'mac';
  if (/Fedora/i.test(u)) return 'fedora';
  if (/Ubuntu|Debian|Mint/i.test(u)) return 'debian';
  return '';
}

const NPM_USER_DIR = [
  'mkdir -p ~/.npm-global && npm config set prefix ~/.npm-global',
  'grep -qF ".npm-global/bin" ~/.bashrc 2>/dev/null || echo \'export PATH="$HOME/.npm-global/bin:$PATH"\' >> ~/.bashrc',
  'export PATH="$HOME/.npm-global/bin:$PATH"',
];
/** Kurulum komutları: [{ what, code }] (her blok kendi başına kopyalanır) */
export function installSteps(os) {
  const check = { what: `Node.js sürümünü denetle (${NODE_RANGE} olmalı)`, code: 'node --version' };
  const omni = { what: 'OmniRoute’u kur', code: 'npm install -g omniroute\nomniroute --version' };
  if (os === 'fedora') return [
    { what: 'Gerekli paketler (betikteki gibi; sudo parolası sorulur)', code: 'sudo dnf install -y git curl nodejs npm' }, check,
    { what: 'npm’in global klasörü senin klasörün olsun (sudo gerekmez)', code: NPM_USER_DIR.join('\n') }, omni];
  if (os === 'debian') return [
    { what: 'Node.js 24 (NodeSource deposu; dağıtımın kendi Node’u genelde eski kalır)', code: 'sudo apt-get install -y curl git\ncurl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -\nsudo apt-get install -y nodejs' }, check,
    { what: 'npm’in global klasörü senin klasörün olsun (sudo gerekmez)', code: NPM_USER_DIR.join('\n') }, omni];
  if (os === 'mac') return [{ what: 'Node.js (Homebrew ile)', code: 'brew install node' }, check, omni];
  if (os === 'windows') return [{ what: 'Node.js LTS (PowerShell’de; sonra PowerShell’i kapatıp yeniden aç)', code: 'winget install OpenJS.NodeJS.LTS' }, check, { what: 'OmniRoute’u kur', code: 'npm install -g omniroute\nomniroute --version' }];
  return [];
}

/** Başlatma komutu: Class'ın kökenine izin vererek. Linux/macOS'ta arka planda (betikteki gibi), kayıtlar ~/omniroute.log */
export function startCmd(os, origin) {
  const o = String(origin || '').replace(/\/+$/, '');
  if (os === 'windows') return `$env:CORS_ALLOWED_ORIGINS="${o}"\n$env:REQUIRE_API_KEY="false"\nomniroute`;
  return `CORS_ALLOWED_ORIGINS="${o}" REQUIRE_API_KEY=false nohup omniroute > ~/omniroute.log 2>&1 &\nsleep 5; tail -n 30 ~/omniroute.log`;
}
export const stopCmd = (os) => (os === 'windows' ? 'OmniRoute’un açık olduğu PowerShell penceresinde Ctrl+C' : 'pkill -f omniroute');
export const logCmd = (os) => (os === 'windows' ? '' : 'tail -f ~/omniroute.log');

/** OpenCode'u OmniRoute'a bağlama (betiğin son bölümü). Var olan opencode.json'un üzerine yazar. */
export function opencodeSteps(os) {
  const json = '{\n  "$schema": "https://opencode.ai/config.json",\n  "plugin": [\n    "@omniroute/opencode-plugin"\n  ]\n}';
  if (os === 'windows') return [
    { what: 'OpenCode’u kur', code: 'npm install -g opencode-ai' },
    { what: 'OpenCode ayarı: OmniRoute eklentisi (var olan dosyanın üzerine yazar)', code: `New-Item -ItemType Directory -Force "$HOME\\.config\\opencode" | Out-Null\nSet-Content "$HOME\\.config\\opencode\\opencode.json" '${json.replace(/\s*\n\s*/g, '')}'` },
    { what: 'Başlat', code: 'opencode' }];
  return [
    { what: 'OpenCode’u kur', code: 'npm install -g opencode-ai\nopencode --version' },
    { what: 'OpenCode ayarı: OmniRoute eklentisi (var olan dosyanın üzerine yazar)', code: `mkdir -p ~/.config/opencode\ncat > ~/.config/opencode/opencode.json <<'EOF'\n${json}\nEOF` },
    { what: 'Başlat', code: 'opencode' }];
}

/** Bağlantı denemesinin sonucu → ne yapılacak.
    r: { status } (yanıt geldi) | { threw: true, reachable: bool } (fetch hata verdi; no-cors denemesi sunucuya ulaştı mı) | { timedOut } | { mixed } */
export function classifyProbe(r = {}) {
  if (r.mixed) return 'mixed';
  if (r.timedOut) return 'closed';
  if (r.threw) return r.reachable ? 'cors' : 'closed';
  const s = +r.status || 0;
  if (s >= 200 && s < 300) return 'ok';
  if (s === 401 || s === 403) return 'key';
  if (s === 503) return 'noprovider';
  if (s === 404) return 'path';
  return 'http';
}

/** /v1/models yanıtından model kimlikleri */
export const modelIds = (j) => [...new Set(((j && (j.data || j.models)) || []).map((x) => String(x?.id || x?.name || x || '')).filter(Boolean))];
