/* GodMode (smol-ai/godmode fikri): aynı soru bağlı bütün modellere gider, yanıtlar sohbette yan yana durur.
   Model seçim ekranında yer almaz ve kalıcı bir "motor" değildir: yalnız yazıyla çalışır (chatcmd.js godmodeIntent):
     "godmode: soru" · "tüm modellere sor: soru" · "godmode aç" / "godmode kapat" · "godmode modelleri: gemini, groq, yerel".
   Sahte (mock) yanıt üretmez. Katılanlar yalnız gerçekten bağlı olanlardır:
     1) açık model (tarayıcıdaki GGUF, yerel sunucu ya da seçili API sağlayıcısı),
     2) bu tarayıcıda anahtarı kayıtlı çevrimiçi sağlayıcılar (istek doğrudan sağlayıcıya gider; anahtar başka yere gönderilmez),
     3) yerel sunucuda (serve.cjs) GodMode ağ geçidi çalışıyorsa, onun .env'deki anahtarlarla çalışan sağlayıcıları
        (anahtarlar sunucuda kalır; tarayıcıya yalnız "anahtar var/yok" bilgisi gelir). */
import { PROVIDER_PRESETS, isLocalBase } from './providers.js';

const el = (t, p = {}, ...k) => {
  const e = document.createElement(t);
  for (const [n, v] of Object.entries(p || {})) {
    if (v == null || v === false) continue;
    if (n.includes('-') || n === 'hidden') { if (typeof v === 'boolean') e.toggleAttribute(n, v); else e.setAttribute(n, v); } else e[n] = v;
  }
  e.append(...k.flat(Infinity).filter((x) => x != null && x !== false));
  return e;
};

const STORE_SEL = 'class-godmode-sel-v2';
/* eski sürümün (Modeller ekranındaki GodMode kartı) kayıtları: içlerinde sahte "mock" panelleri vardı */
for (const k of ['class-godmode-panes-v1', 'class-godmode-workflow-v1', 'class-godmode-harness-v1']) { try { localStorage.removeItem(k); } catch {} }
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const SYSTEM = 'Türkçe, kısa ve doğru yanıt ver. Emin olmadığın yerde bunu açıkça söyle; uydurma kaynak, sayı ya da alıntı verme.';
const GW_LOCAL = ['ollama', 'colibri']; /* ağ geçidinin yerel sunucuları: anahtar gerekmez ama çalışıp çalışmadığı bilinmez → yalnız adıyla seçilince katılır */
const NAMES = { engine: 'Açık model', gemini: 'Gemini', openai: 'OpenAI', groq: 'Groq', openrouter: 'OpenRouter', ollama: 'Ollama', lmstudio: 'LM Studio', colibri: 'Colibri' };

const state = {
  sel: Array.isArray(lsGet(STORE_SEL, [])) ? lsGet(STORE_SEL, []) : [],
  gateway: { online: false, probed: false, providers: [], deepgram: false, at: 0 },
};

async function probeGateway({ force = false } = {}) {
  const g = state.gateway;
  /* bağlıysa 1 dk, değilse 5 sn hatırlanır (sunucu sonradan açılırsa hemen görülsün) */
  if (!force && g.probed && Date.now() - g.at < (g.online ? 60_000 : 5_000)) return g.online;
  try {
    const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 1600);
    const res = await fetch('/api/godmode/providers', { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(tm);
    const data = res.ok && /json/i.test(res.headers.get('content-type') || '') ? await res.json() : null;
    if (data?.ok && Array.isArray(data.providers)) {
      Object.assign(g, { online: true, probed: true, at: Date.now(), deepgram: !!data.deepgram?.configured,
        providers: data.providers.filter((p) => p && p.id && p.id !== 'mock').map((p) => ({ id: String(p.id), label: String(p.label || p.id), model: String(p.defaultModel || ''), configured: !!p.configured, local: p.tier === 'local-server' })) });
      return true;
    }
  } catch {}
  Object.assign(g, { online: false, probed: true, at: Date.now(), providers: [], deepgram: false });
  return false;
}

/** Bu tarayıcıda kullanılabilecek bütün gerçek hedefler (seçimden bağımsız) */
function available() {
  const app = window.defterApp || {}; const eng = app.engine || {}; const CFG = app.CFG || {}; const api = CFG.api || {};
  const out = [];
  const engOk = (eng.kind === 'wllama' && eng.wllama) || eng.kind === 'server' || (eng.kind === 'openai' && api.base);
  const curProv = eng.kind === 'openai' ? api.provider || '' : '';
  if (engOk) {
    const local = eng.kind !== 'openai' || isLocalBase(api.base);
    out.push({ id: 'engine', kind: 'engine', provider: curProv, side: local ? 'local' : 'ai',
      label: eng.kind === 'wllama' ? 'Tarayıcıdaki GGUF' : eng.kind === 'server' ? 'Yerel sunucu' : (PROVIDER_PRESETS.find((p) => p.id === curProv)?.name || 'API'),
      model: String(eng.kind === 'openai' ? api.model || '' : eng.label || '').replace(/^(API|Yerel sunucu) · /, '') });
  }
  for (const p of PROVIDER_PRESETS) {
    const key = CFG.apiKeys?.[p.id] || '';
    if (!p.base || !key || isLocalBase(p.base) || p.id === curProv) continue;
    out.push({ id: p.id, kind: 'api', provider: p.id, side: 'ai', label: p.name, model: p.model, base: p.base, key });
  }
  for (const g of state.gateway.online ? state.gateway.providers : []) {
    if (!g.configured || out.some((x) => x.provider === g.id)) continue;
    out.push({ id: g.id, kind: 'gateway', provider: g.id, side: g.local ? 'local' : 'ai', label: `${g.label.replace(/\s*\(.*\)$/, '')} · sunucu`, model: g.model, optIn: g.local });
  }
  return out;
}
/** Bu soruya katılacak hedefler: seçim boşsa bağlı olanların hepsi (yerel ağ geçidi sunucuları hariç) */
function targets() {
  const all = available(); const sel = state.sel;
  if (!sel.length) return all.filter((x) => !x.optIn);
  return all.filter((x) => sel.includes(x.id) || (x.provider && sel.includes(x.provider)));
}
function setSelection(ids) { state.sel = [...new Set((ids || []).map(String))]; lsSet(STORE_SEL, state.sel); return targets(); }
const nameOf = (id) => NAMES[id] || id;

async function queryOne(tg, question, { history = [], context = '', signal } = {}) {
  const t0 = performance.now(); const ms = () => Math.round(performance.now() - t0);
  const sys = [SYSTEM, context ? `Defterdeki kaynaklardan parçalar (yalnız bunlara dayanarak alıntı yap):\n${context}` : ''].filter(Boolean).join('\n\n');
  const messages = [{ role: 'system', content: sys }, ...history, { role: 'user', content: question }];
  try {
    if (tg.kind === 'gateway') {
      const res = await fetch('/api/godmode/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
        body: JSON.stringify({ provider: tg.provider, model: tg.model, workflow: 'chat', systemPrompt: sys, messages: [...history, { role: 'user', content: question }] }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) return { status: data?.code === 'QUOTA_EXCEEDED' || res.status === 429 ? 'quota' : 'error', code: data?.code || `HTTP_${res.status}`, message: data?.message || `Sunucu yanıt vermedi (HTTP ${res.status}).`, latencyMs: ms() };
      return { status: 'success', text: String(data.text || '').trim() || '(Boş yanıt)', model: data.model || tg.model, latencyMs: ms() };
    }
    const complete = window.defterApp?.completeWith;
    if (typeof complete !== 'function') throw new Error('Sohbet altyapısı hazır değil.');
    const text = await complete(tg, messages, { signal });
    return { status: 'success', text: String(text || '').trim() || '(Boş yanıt)', model: tg.model, latencyMs: ms() };
  } catch (e) {
    if (e?.name === 'AbortError' || signal?.aborted) return { status: 'error', code: 'ABORTED', message: 'Durduruldu.', latencyMs: ms() };
    const st = Number(e?.status) || 0;
    return { status: st === 429 ? 'quota' : 'error', code: st ? `HTTP_${st}` : 'ERR', message: String(e?.message || e), latencyMs: ms() };
  }
}

/** Soruyu hedeflere paralel sorar; her yanıt geldikçe onUpdate(panes) çağrılır. Tarayıcıdaki GGUF aynı anda tek iş yapabildiği için sona bırakılır. */
async function runChatTurn(question, { history = [], context = '', signal, onUpdate, list } = {}) {
  const tgs = list || targets();
  const panes = tgs.map((t, i) => ({ id: 'p' + (i + 1), target: t.id, provider: t.provider || t.id, providerLabel: t.label, model: t.model, side: t.side, status: 'loading', text: '', latencyMs: 0 }));
  const push = () => onUpdate?.(panes.map((x) => ({ ...x })));
  push();
  const run = async (i) => { const r = await queryOne(tgs[i], question, { history, context, signal }); Object.assign(panes[i], r, { model: r.model || panes[i].model }); push(); };
  const idx = tgs.map((_, i) => i); const browser = idx.filter((i) => tgs[i].kind === 'engine' && window.defterApp?.engine?.kind === 'wllama');
  await Promise.allSettled(idx.filter((i) => !browser.includes(i)).map(run));
  for (const i of browser) await run(i);
  return panes;
}

/* hata kutusunda ne yapılacağı (sahte yanıta geçmek yerine gerçek çözüm) */
function fixHint(r) {
  const code = String(r.code || ''); const p = r.provider || '';
  if (code === 'ABORTED') return '';
  if (/HTTP_40[13]/.test(code) || /anahtar|api key|unauthor|permission/i.test(r.message || '')) return `Anahtarı yenilemek için sohbete “${nameOf(p).toLocaleLowerCase('tr')} anahtarımı kaydet” yaz.`;
  if (r.status === 'quota') return 'Kota doldu: bir süre sonra yeniden dene ya da bu modeli çıkar (“godmode modelleri: …”).';
  if (/GATEWAY|HTTP_50[234]|Failed to fetch|NetworkError/i.test(code + ' ' + (r.message || ''))) return 'Sunucuya ulaşılamadı: yerel sunucunun (npm run serve) açık olduğuna bak ya da bu modeli çıkar (“godmode modelleri: …”).';
  return 'Bu modeli bu sorudan çıkarmak için “godmode modelleri: …” yaz (örnek: “godmode modelleri: gemini, yerel”).';
}

async function speakText(text) {
  const snippet = String(text || '').replace(/[*_`#>]/g, '').slice(0, 600).trim();
  if (!snippet) return;
  if (state.gateway.online && state.gateway.deepgram) {
    try {
      const res = await fetch('/api/deepgram/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: snippet }) });
      if (res.ok && /audio\//.test(res.headers.get('Content-Type') || '')) {
        const url = URL.createObjectURL(await res.blob()); const a = new Audio(url);
        a.onended = () => URL.revokeObjectURL(url); a.play().catch(() => {}); return;
      }
    } catch {}
  }
  if ('speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(snippet); u.lang = 'tr-TR'; speechSynthesis.speak(u); return; }
  window.defterApp?.toast?.('Seslendirme bu tarayıcıda desteklenmiyor.');
}

/** Sohbetteki karşılaştırma kartı: her model kendi kartında, telefonda sekmelerle */
function renderChatMessage(m, { md, saveNote, toast } = {}) {
  const gm = m.gm || {}; const panes = gm.panes || [];
  const ok = panes.filter((r) => r.status === 'success');
  const fastest = ok.length >= 2 ? ok.slice().sort((a, b) => (a.latencyMs || 1e9) - (b.latencyMs || 1e9))[0] : null;
  let focus = panes.some((p) => p.id === gm.mobFocus) ? gm.mobFocus : panes[0]?.id;
  const grid = el('div', { className: 'gmMsgGrid', 'data-count': String(Math.min(4, Math.max(1, panes.length))) });
  const tabs = el('div', { className: 'gmMobPills', role: 'tablist', 'aria-label': 'Model yanıtları' });
  const cards = [];
  const sync = (id) => {
    focus = id; gm.mobFocus = id;
    for (const b of tabs.children) { const on = b.dataset.pid === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }
    for (const c of cards) c.classList.toggle('is-focus', c.dataset.pid === id);
  };
  for (const r of panes) {
    tabs.append(el('button', { type: 'button', role: 'tab', className: 'gmMobPill' + (r.id === focus ? ' on' : ''), 'data-pid': r.id, 'aria-selected': String(r.id === focus), textContent: r.providerLabel || r.provider, onclick: () => sync(r.id) }));
    const body = el('div', { className: 'gmPaneCardBody' });
    if (r.status === 'loading') body.append(el('span', { className: 'gmSpin', role: 'status', textContent: 'Yanıt bekleniyor…' }));
    else if (r.status === 'success') { const w = el('div', { className: 'gmPaneMd' }); if (typeof md === 'function') w.innerHTML = md(r.text); else w.textContent = r.text; body.append(w); }
    else {
      const hint = fixHint(r);
      body.append(el('div', { className: 'gmPaneAlert ' + (r.status === 'quota' ? 'quota' : 'err'), role: 'alert' },
        el('b', { textContent: r.status === 'quota' ? 'Kota / sınır' : r.code === 'ABORTED' ? 'Durduruldu' : `Yanıt alınamadı (${r.code || 'hata'})` }),
        el('p', { textContent: r.message || 'Yanıt alınamadı.' }), hint ? el('small', { textContent: hint }) : null));
    }
    const acts = r.status === 'success' ? el('div', { className: 'gmPaneActs' },
      el('button', { type: 'button', className: 'gmMiniBtn', textContent: 'Kopyala', onclick: async () => { try { await navigator.clipboard.writeText(r.text); toast?.('Yanıt kopyalandı.'); } catch { toast?.('Kopyalanamadı.'); } } }),
      typeof saveNote === 'function' ? el('button', { type: 'button', className: 'gmMiniBtn', textContent: 'Not al', onclick: () => saveNote(`GodMode · ${r.providerLabel} (${r.model || ''})`, r.text, '⚡') }) : null,
      el('button', { type: 'button', className: 'gmMiniBtn', textContent: 'Seslendir', onclick: () => speakText(r.text) })) : null;
    const card = el('article', { className: 'gmPaneCard' + (r.id === focus ? ' is-focus' : ''), 'data-pid': r.id },
      el('div', { className: 'gmPaneCardHead' },
        el('div', { className: 'gmPaneTitle' }, el('b', { textContent: r.providerLabel || r.provider }), r.model ? el('code', { textContent: r.model }) : null),
        el('div', { className: 'gmPaneBadges' },
          r.side ? el('span', { className: 'gmSideBadge ' + r.side, textContent: r.side === 'local' ? 'Ajan' : 'Yapay zekâ' }) : null,
          fastest && fastest.id === r.id ? el('span', { className: 'gmFastBadge', textContent: 'En hızlı' }) : null,
          r.latencyMs && r.status !== 'loading' ? el('span', { className: 'gmLatBadge', textContent: `${(r.latencyMs / 1000).toFixed(1)} sn` }) : null)),
      body, acts);
    cards.push(card); grid.append(card);
  }
  const head = el('div', { className: 'gmMsgTop' },
    el('span', { className: 'gmMsgStat', textContent: m.live ? `${panes.length} model aynı soruyu yanıtlıyor…` : `${ok.length}/${panes.length} model yanıtladı${fastest ? ` · en hızlı: ${fastest.providerLabel} (${(fastest.latencyMs / 1000).toFixed(1)} sn)` : ''}` }),
    !m.live && ok.length >= 2 && typeof saveNote === 'function' ? el('button', { type: 'button', className: 'gmMiniBtn primary', textContent: 'Karşılaştırmayı not al',
      onclick: () => saveNote('GodMode karşılaştırması', `# GodMode karşılaştırması\n**Soru:** ${gm.prompt || ''}\n\n` + ok.map((x) => `## ${x.providerLabel} (${x.model || ''}, ${(x.latencyMs / 1000).toFixed(1)} sn)\n\n${x.text}`).join('\n\n---\n\n'), '⚡') }) : null);
  return el('div', { className: 'gmMsgCard' }, head, panes.length > 1 ? tabs : null, grid);
}

/** "godmode" yazınca gösterilen durum metni (markdown) */
function statusText({ on = false } = {}) {
  const all = available(); const now = targets(); const g = state.gateway;
  const line = (x) => `- **${x.label}**${x.model ? ` · \`${x.model}\`` : ''} — ${x.side === 'local' ? 'ajan (yerel)' : 'yapay zekâ (çevrimiçi)'}${now.includes(x) ? '' : ' · _bu soruda yok_'}`;
  return [
    `**GodMode** aynı soruyu bağlı bütün modellere sorar, yanıtları yan yana gösterir. Şu an: **${on ? 'açık' : 'kapalı'}**${state.sel.length ? ` · seçim: ${state.sel.map(nameOf).join(', ')}` : ' · seçim: bağlı olanların hepsi'}.`,
    all.length ? `**Bağlı modeller (${now.length} tanesi katılır):**\n${all.map(line).join('\n')}` : '**Bağlı model yok.** Bir model yükle (model düğmesi) ya da sohbete “gemini anahtarımı kaydet” yaz.',
    now.length === 1 ? '_Karşılaştırma için en az iki model gerekir; ikinci bir sağlayıcının anahtarını kaydet ya da bir yerel model yükle._' : '',
    `Yerel sunucudaki GodMode ağ geçidi: ${g.online ? `bağlı (${g.providers.filter((p) => p.configured && !p.local).length} anahtarlı sağlayıcı)` : 'bağlı değil'}.`,
    '**Nasıl kullanılır:** “godmode: soru” ya da “tüm modellere sor: soru” · “godmode aç” (sonraki mesajların hepsi) · “godmode kapat” · “godmode modelleri: gemini, groq, yerel” · “godmode modelleri: hepsi”.',
  ].filter(Boolean).join('\n\n');
}

window.defterGodmode = { state, probeGateway, available, targets, setSelection, nameOf, runChatTurn, renderChatMessage, statusText, speakText };
probeGateway().catch(() => {});
