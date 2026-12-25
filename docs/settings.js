/* Class: ayar yardımcıları. Ayarlar penceresi ve dişli düğmesi kalktı; ayarlar sohbette adım adım açılır
   (setchat.js + setchat-ui.js, app.js → settingsChat). Burada yalnız açılışta gerekenler kaldı:
   görünüm tercihleri (yazı boyutu, hareket), son motoru geri yükleme ve eski çağrılar için defterSettings köprüsü.
   Her şey yalnızca bu tarayıcıda saklanır. */
import { serverLabel, ownLabel } from './providers.js';

const A = () => window.defterApp;
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const isLocalHost = () => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);

/* ---------- görünüm tercihleri: yazı boyutu, hareket ---------- */
function applyPrefs() {
  const r = document.documentElement;
  r.style.setProperty('--uiZoom', String(lsGet('class-zoom', 1)));
  r.classList.toggle('uiZoom', lsGet('class-zoom', 1) !== 1);
  r.classList.toggle('uiIri', lsGet('class-zoom', 1) > 1.15);
  r.classList.toggle('noMotion', lsGet('class-motion', 'auto') === 'off');
}
applyPrefs();

/* ---------- yapay zekâ motoru: açılışta son seçimi geri yükle ---------- */
async function getJSON(url) { const r = await fetch(url); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.error || `HTTP ${r.status}`); return j; }
async function serverStatus() { if (!isLocalHost()) return null; try { return await getJSON('/api/llm/status'); } catch { return null; } }
async function restoreEngine() {
  const C = A().CFG;
  if (C.engine === 'openai' && C.api.base) A().setEngine('openai', serverLabel(C.api), C.ctx);
  else if (C.engine === 'server') {
    const s = await serverStatus();
    /* sunucuda internetteki bir model seçiliydi: bağlanılmaz; neden gittiği bir kez söylenir (app.js localNoteOnce) */
    if (s?.settings?.isCloud) try { if (!localStorage.getItem('class-cloud-srv')) { localStorage.setItem('class-cloud-srv', '1'); localStorage.setItem('class-local-note', '0'); } } catch { /* yok say */ }
    if (s?.ready && !s.settings?.isCloud) A().setEngine('server', ownLabel(String(s.settings?.model || '').split(/[\\/]/).pop()), C.ctx);
  }
  /* tarayıcı modeli: son indirilen GGUF önbellekteyse yeniden indirmeden açılır (?nomodel ile atlanır) */
  else if (C.engine === 'wllama' && A().engine.kind === 'none' && !new URLSearchParams(location.search).has('nomodel')) A().restoreLastModel?.({ quiet: true });
}

/* ---------- Kurulum (ilk açılış) ----------
   Tek kart sohbette açılır: "Sana uygun model" (app.js → startOnboarding).
   "Kurulumu yeniden başlat" aynı kartı yeniden gösterir (açık defterde, yoksa son defterde). */
function openSetup() { return A().onboard?.start({ again: true }); }

/* ---------- başlangıç ---------- */
function boot() {
  restoreEngine();
  /* open(bölüm): eski "Ayarlar penceresini aç" çağrıları artık sohbetteki Ayarlar kartını açar */
  window.defterSettings = { open: (section = '') => A().settingsChat?.(section), setup: openSetup, applyPrefs, zoom: (v) => { lsSet('class-zoom', v); applyPrefs(); dispatchEvent(new Event('resize')); } };
}
if (window.defterApp) boot(); else document.addEventListener('defter-ready', boot, { once: true });
