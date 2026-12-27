/* Jarvis (arayüz): docs/jarvis.js'in çözdüğü komutları yapar; ekranı ya da kamerayı canlı izler.
   - Ekran/kamera yalnız komutla ya da düğmeyle, tarayıcının izin penceresiyle açılır. Kare kaydedilmez; yalnız soru
     sorulduğunda o anki kare modele gider (ve cevapta küçük resim olarak görünür). Kapatınca akış hemen durur.
   - Kare değişmediyse yeniden kodlanmaz (değişim algılama 48×27 gri kare üzerinden), böylece soru anında gider.
   - Telefon tarayıcılarının çoğunda ekran paylaşımı yoktur; kamera çalışır. Bu açıkça söylenir. */
import { timeText, dateText, fmtNum, fmtDuration, frameDiff, toGray, memAdd, memMatch, memoryPrompt, describe, GATES } from './jarvis.js';
import { APP_ACTS } from './appcmd.js';
import { helpText, HELP_SAY } from './help.js';
import { undoOnce } from './chatsafe.js';

const A = () => window.defterApp;
const $ = (s) => document.querySelector(s);
const toast = (t) => A()?.toast?.(t);

/* ---------- canlı ekran / kamera ---------- */
let stream = null, kind = '', video = null, box = null, tick = 0, lastGray = null, cache = null, facing = 'environment';
const small = document.createElement('canvas'); small.width = 48; small.height = 27;

function paintBox() {
  if (!stream) { box?.remove(); box = null; return; }
  if (!box) {
    box = document.createElement('div'); box.id = 'jvBox'; box.setAttribute('role', 'status');
    box.innerHTML = '<video muted playsinline autoplay></video><div class="jvInfo"><b><i class="jvDot"></i><span class="jvT"></span></b><small class="jvS"></small></div><div class="jvBtns"><button type="button" class="btn sm jvMic">Konuş</button><button type="button" class="btn sm jvFlip" hidden>Çevir</button><button type="button" class="btn sm ghost jvOff">Kapat</button></div>';
    box.querySelector('.jvOff').onclick = () => { unwatch(); toast(kind === 'cam' ? 'Kamera kapatıldı.' : 'Ekran paylaşımı kapatıldı.'); };
    box.querySelector('.jvMic').onclick = () => window.defterVoice?.toggle?.();
    box.querySelector('.jvFlip').onclick = async () => { facing = facing === 'environment' ? 'user' : 'environment'; const k = kind; unwatch(true); await watch(k); };
    document.body.append(box);
  }
  box.dataset.kind = kind;
  const v = box.querySelector('video'); if (v.srcObject !== stream) { v.srcObject = stream; v.play?.().catch(() => {}); }
  place();
  box.querySelector('.jvT').textContent = kind === 'cam' ? 'Kamerayı görüyorum' : 'Ekranını görüyorum';
  box.querySelector('.jvS').textContent = A()?.visionOk?.() ? 'Soru sor ya da söyle: o anki kareye bakarım.' : 'Bu model görüntü göremiyor: Modeller’den “Görür” modelini seç.';
  box.querySelector('.jvFlip').hidden = kind !== 'cam';
}
/* kutu sohbet kutusunun hemen üstünde durur (yazı alanını örtmez); klavye açılınca da yer değiştirir */
function place() {
  if (!box) return;
  const comp = document.getElementById('composer'); const r = comp?.getBoundingClientRect(); /* ana sayfada yazı kutusu yoktur: kutu altta durur */
  const vh = window.visualViewport?.height || innerHeight;
  const vc = comp?.previousElementSibling, h = vc?.classList.contains('vcBar') && !vc.hidden ? vc.offsetHeight + 8 : 0; /* konuşma çubuğunun düğmeleri (onay dahil) kutunun altında kalmaz */
  const top = r && r.height && r.top > 0 && r.top < vh ? r.top - h : vh - 12;
  box.style.bottom = `${Math.max(12, Math.round(vh - top + 8))}px`;
}
addEventListener('resize', place); window.visualViewport?.addEventListener('resize', place);
async function watch(k) {
  const md = navigator.mediaDevices;
  if (k === 'screen' && !md?.getDisplayMedia) return { text: 'Bu tarayıcı ekran paylaşımını desteklemiyor (telefon tarayıcılarının çoğu desteklemez). PC’de Chrome, Edge ya da Firefox’ta dene; telefonda “kamerayı aç” diyebilirsin.' };
  if (k === 'cam' && !md?.getUserMedia) return { text: 'Bu tarayıcı kameraya erişemiyor.' };
  if (!A()?.current?.() && !(await A()?.room?.())) return { text: 'Sohbet açılamadı; yeniden dene.' }; /* cevaplar sohbete düşer */
  if (stream) unwatch(true);
  let s;
  try { s = k === 'screen' ? await md.getDisplayMedia({ video: { frameRate: 5 }, audio: false }) : await md.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 } }, audio: false }); }
  catch (e) { return { text: e?.name === 'NotAllowedError' ? (k === 'screen' ? 'Ekran paylaşımına izin verilmedi.' : 'Kamera izni verilmedi.') : k === 'cam' && /^(?:NotFound|Overconstrained)Error$/.test(e?.name) ? 'Bu cihazda kamera bulunamadı.' : e?.name === 'NotReadableError' ? 'Açılamadı: başka bir program kullanıyor olabilir.' : `Açılamadı: ${e?.message || e}` }; }
  stream = s; kind = k; lastGray = null; cache = null;
  video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = s;
  try { await video.play(); } catch { /* önizleme kutusu yine oynatır */ }
  s.getVideoTracks()[0]?.addEventListener('ended', () => { if (stream === s) { unwatch(true); toast('Paylaşım kapandı.'); } });
  clearInterval(tick); tick = setInterval(sample, 1200);
  paintBox();
  const sees = A()?.visionOk?.();
  return { text: `${k === 'cam' ? 'Kamerayı' : 'Ekranını'} görüyorum. ${sees ? 'Ne sorarsan o anki kareye bakarak cevaplarım; konuşmak için “Konuş”a dokun ya da “sesli sohbeti aç” de.' : 'Ama şu anki model görüntü göremiyor: Modeller’den **Gemma 3 4B IT · Görür** modelini seç (tarayıcıda çalışır) ya da bilgisayarındaki sunucudan görüntü görebilen bir model kullan.'} Bitirmek için “${k === 'cam' ? 'kamerayı kapat' : 'ekran paylaşımını kapat'}” de.` };
}
function unwatch(quiet) {
  clearInterval(tick); tick = 0;
  stream?.getTracks().forEach((t) => t.stop()); stream = null; video = null; lastGray = null; cache = null;
  paintBox();
  return quiet ? null : { text: kind === 'cam' ? 'Kamera kapandı.' : 'Ekran paylaşımı kapandı; artık ekranını görmüyorum.' };
}
/** Ekran değişti mi? (değişmediyse son kodlanan kare yeniden kullanılır) */
function sample() {
  if (!video || video.readyState < 2) return;
  try {
    const c = small.getContext('2d', { willReadFrequently: true }); c.drawImage(video, 0, 0, 48, 27);
    const g = toGray(c.getImageData(0, 0, 48, 27).data);
    if (frameDiff(lastGray, g) > 0.012) cache = null;
    lastGray = g;
  } catch { cache = null; }
}
/** O anki kare (JPEG, en çok 1280 px genişlik). */
async function frame() {
  if (!video) return null;
  if (cache) return cache;
  if (video.readyState < 2) await new Promise((r) => { video.onloadeddata = r; setTimeout(r, 1500); });
  const w0 = video.videoWidth || 1280, h0 = video.videoHeight || 720; const k = Math.min(1, 1280 / w0);
  const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  cache = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  return cache;
}

/* ---------- konuşma ve bip ---------- */
function speak(text) {
  try {
    if (typeof speechSynthesis === 'undefined') return;
    const u = new SpeechSynthesisUtterance(String(text).replace(/[*_`#]/g, '')); u.lang = 'tr-TR';
    const v = speechSynthesis.getVoices().find((x) => /^tr/i.test(x.lang)); if (v) u.voice = v;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* ses yoksa yazı yeter */ }
}
function beep() {
  try { const C = window.AudioContext || window.webkitAudioContext; const a = new C(); const o = a.createOscillator(); const g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.35); setTimeout(() => a.close(), 600); } catch { /* yok say */ }
}

/* ---------- hafıza: kullanıcının "hatırla" dediği bilgiler (kv deposunda "jarvis:memory"; yedeğe dahil, yalnız bu cihazda) ---------- */
let mem = null; /* yalnız modele giden metin için (memoryText); işler her seferinde kayıttan okur: yedek ya da öbür sekme değiştirmiş olabilir */
async function memLoad() { const db = A()?.db; if (!db) return mem || []; mem = (await db.get('jarvis:memory')) || []; return mem; }
async function memSave(list) { await A()?.db?.set('jarvis:memory', list); mem = list; }
(function warm(k = 0) { if (A()?.db) memLoad().catch(() => {}); else if (k < 150) setTimeout(() => warm(k + 1), 100); })();

/* ---------- işlem geçmişi ve geri alma (bu oturumda) ---------- */
const history = []; /* { at, said, by, steps: [{ act, label, ok, undo }], tried, skip } · undo.done: geri alındı · skip: geri alınamıyor, sıradan çıktı */
const canUndo = (h) => !h.skip && h.steps.some((x) => x.ok && x.undo && !x.undo.done);
const wasUndone = (h) => { const u = h.steps.filter((x) => x.ok && x.undo); return u.length > 0 && u.every((x) => x.undo.done); };
function keep(e) { history.push({ at: Date.now(), ...e, said: String(e.said || '').slice(0, 140) }); if (history.length > 30) history.shift(); }
/* Sohbetin kendisiyle ilgili işler: geri alınınca yalnız bildirim çıkar. Yazılsaydı "geri al" sözü, geri gelen sohbetin içine düşerdi. */
const CHATTY = new Set(['chatOpen', 'chatNew', 'chatRename', 'chatDel']);
/** Jarvis dışında yapılan geri alınabilir iş (tek cümleyle ayar, mesaj silme, nota kaydetme): "geri al" yazınca daha eski bir iş değil bu geri gelir.
    Dönen işlev bildirimdeki "Geri al" düğmesinindir; ikisi aynı işi iki kez geri almaz (undoOnce). */
function record({ said = '', label = '', undo = null, by = '', act = 'app' }) { const u = undoOnce(undo); keep({ said, by, steps: [{ act, label, ok: true, undo: u }] }); return u; }
const hhmm = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
let epoch = 0; /* "dur" her seferinde artırır; süren plan kalan adımları atlar */

/* ---------- zamanlayıcılar (sayfa açık kaldıkça) ---------- */
const timers = new Map(); let tid = 0;
function startTimer(seconds, label) {
  const id = ++tid; const what = label ? ` (${label})` : '';
  try { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch { /* yok say */ }
  timers.set(id, setTimeout(() => {
    timers.delete(id);
    const msg = `Süre doldu: ${fmtDuration(seconds)}${what}.`;
    beep(); speak(label ? `Süre doldu. ${label}` : 'Süre doldu.');
    if (A()?.say) A().say(msg); else toast(msg);
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('Class · Jarvis', { body: msg }); } catch { /* yok say */ }
  }, seconds * 1000));
  return { id, text: `Tamam: ${fmtDuration(seconds)} sonra haber vereceğim${what}. Sayfa açık kalmalı; kapatırsan zamanlayıcı da durur.` };
}
const dlgOpen = (id) => !!document.getElementById(id)?.open;

/* ---------- komutları yap ---------- */
async function run(c, { voice = false, by = '' } = {}) {
  const app = A();
  switch (c.act) {
    case 'stop': {
      epoch++; app?.abortTasks?.('Jarvis: dur'); try { speechSynthesis?.cancel(); } catch { /* yok say */ }
      for (const t of timers.values()) clearTimeout(t); const n = timers.size; timers.clear();
      return { text: `Durdum.${n ? ` ${n} zamanlayıcı da iptal edildi.` : ''}`, quiet: !voice };
    }
    case 'help': return { text: helpText(), say: HELP_SAY, extra: { kind: 'help', via: 'Komutlar' } }; /* sohbette yardım kartı olarak görünür */
    case 'theme': {
      const prev = app?.getTheme?.(); app?.setTheme?.(c.theme);
      const ok = document.documentElement.getAttribute('data-theme') === c.theme;
      return { text: ok ? (c.theme === 'dark' ? 'Koyu temaya geçtim.' : 'Açık temaya geçtim.') : 'Tema değişmedi.', quiet: !voice && ok, ok, undo: prev && prev !== c.theme ? () => app.setTheme(prev) : null };
    }
    case 'screenOn': case 'camOn': { const r = await watch(c.act === 'camOn' ? 'cam' : 'screen'); const ok = !!stream; return { ...r, ok, undo: ok ? () => unwatch(true) : null }; }
    case 'screenOff': case 'camOff': return stream ? unwatch(false) : { text: 'Zaten bir şey izlemiyordum.', quiet: !voice };
    case 'voiceOn': if (!voice) window.defterVoice?.start?.(); return { text: voice ? 'Sesli sohbet zaten açık.' : 'Sesli sohbet açılıyor.', quiet: !voice, undo: voice ? null : () => window.defterVoice?.stop?.() };
    case 'voiceOff': window.defterVoice?.stop?.(); return { text: 'Sesli sohbet kapandı.', quiet: true };
    case 'readLast': { const t = app?.lastAnswer?.(); if (!t) return { text: 'Okunacak bir cevap yok.', ok: false }; if (voice) return { text: String(t).slice(0, 1200) }; speak(String(t).slice(0, 1200)); return { text: 'Son cevabı okuyorum.', quiet: true }; }
    case 'copyLast': { const t = app?.lastAnswer?.(); if (!t) return { text: 'Kopyalanacak bir cevap yok.', ok: false }; try { await navigator.clipboard.writeText(String(t)); return { text: 'Son cevap panoya kopyalandı.', quiet: !voice }; } catch { return { text: 'Pano izni yok; cevabı uzun basıp kopyalayabilirsin.', ok: false }; } }
    case 'time': return { text: timeText() };
    case 'date': return { text: dateText() };
    case 'calc': return { text: `${fmtNum(c.value)}` };
    case 'timer': { const { id, text } = startTimer(c.seconds, c.label); return { text, ok: timers.has(id), undo: () => { clearTimeout(timers.get(id)); timers.delete(id); } }; }
    case 'timerOff': { const n = timers.size; for (const t of timers.values()) clearTimeout(t); timers.clear(); return { text: n ? `${n} zamanlayıcı iptal edildi.` : 'Kurulu zamanlayıcı yoktu.' }; }
    case 'home': { const here = !app?.current?.(); app?.goHome?.(); const ok = !app?.current?.(); return { text: here ? 'Zaten ana sayfadasın.' : ok ? 'Ana sayfa.' : 'Ana sayfaya dönülemedi: bir iş sürüyor.', quiet: ok, ok }; }
    case 'newNb': { const was = app?.current?.()?.id || ''; await app?.createNb?.(); const ok = !!app?.current?.() && app.current().id !== was; return { text: ok ? 'Yeni defter açıldı.' : 'Yeni defter açılamadı.', quiet: ok, ok }; }
    case 'newChat': { await app?.newChat?.(); const ok = !!app?.current?.(); return { text: ok ? 'Yeni sohbet açıldı.' : 'Yeni sohbet için önce bir defter aç.', quiet: ok, ok }; }
    case 'settings': { const card = await app?.settingsChat?.(); const ok = !!card; return { text: ok ? 'Ayarlar sohbette açıldı.' : 'Ayarlar açılamadı.', quiet: ok, ok, undo: ok ? () => card.drop?.() : null }; }
    case 'models': { window.defterModels?.open?.('chat'); const ok = !!window.defterModels?.isOpen?.(); return { text: ok ? 'Modeller açıldı.' : 'Modeller açılamadı.', quiet: ok, ok, undo: ok ? () => window.defterModels?.close?.() : null }; }
    case 'sources': app?.setTab?.('sources'); return { text: 'Kaynaklar.', quiet: true };
    case 'chat': app?.setTab?.('chat'); return { text: 'Sohbet.', quiet: true };
    case 'top': case 'bottom': { const m = app?.current?.() ? app.chatBox?.() || $('#msgs') : $('#home'); const sc = m?.closest('.scroll, .chatScroll') || m; (sc || document.scrollingElement)?.scrollTo?.({ top: c.act === 'top' ? 0 : 1e9, behavior: 'smooth' }); return { text: '', quiet: true }; }
    case 'fullscreen': try { await document.documentElement.requestFullscreen(); } catch { return { text: 'Tarayıcı tam ekrana izin vermedi.', ok: false }; } return { text: '', quiet: true, undo: () => document.fullscreenElement && document.exitFullscreen() };
    case 'exitFullscreen': try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* yok say */ } return { text: '', quiet: true };
    case 'note': case 'todoAdd': case 'todoList': case 'todoDone': case 'todoDel': case 'todoClear': case 'todoPlan': return (await app?.todoOp?.(c)) || { text: 'Not defteri hazır değil.' };
    case 'openUrl': window.open(c.url, '_blank', 'noopener'); return { text: `Açıldı: ${c.url}`, quiet: true };
    case 'memAdd': {
      const r = memAdd(await memLoad(), c.text); if (!r.added) return { text: 'Bunu zaten hatırlıyorum.' };
      await memSave(r.list); const id = r.added.id; const ok = (await memLoad()).some((x) => x.id === id);
      return { text: `Aklımda: “${r.added.text}”. Sohbette gerektiğinde kullanırım; silmek için “unut: …” yaz.`, ok, undo: async () => memSave((await memLoad()).filter((x) => x.id !== id)) };
    }
    case 'memList': { const l = await memLoad(); return { text: l.length ? `**Hatırladıklarım** (${l.length} bilgi; yalnız bu cihazda):\n${l.map((x, i) => `${i + 1}. ${x.text}`).join('\n')}\n\nSilmek için “unut: …”, hepsini silmek için “hafızanı temizle” yaz.` : 'Hafızam boş. “hatırla: …” diye yazarsan aklımda tutarım.' }; }
    case 'memDel': {
      const l = await memLoad(), hits = memMatch(l, c.ref, c.alt), it = hits[0];
      if (hits.length > 1) return { text: `Buna uyan ${hits.length} bilgi var; hangisini unutayım? Numarasını yaz (ör. “unut: ${l.indexOf(it) + 1}”):\n${hits.map((x) => `- ${l.indexOf(x) + 1} · ${x.text}`).join('\n')}`, ok: false };
      if (!it) return { text: `“${c.ref === -1 ? 'son bilgi' : c.ref}” hafızamda yok. Hatırladıklarımı görmek için “neleri hatırlıyorsun” yaz.`, ok: false };
      const at = l.indexOf(it); await memSave(l.filter((x) => x.id !== it.id));
      return { text: `Unuttum: “${it.text}”.`, undo: async () => { const n = (await memLoad()).slice(); n.splice(Math.min(at, n.length), 0, it); await memSave(n); } };
    }
    case 'memClear': {
      const l = await memLoad(); if (!l.length) return { text: 'Hafızam zaten boş.' };
      /* tarayıcının onay penceresi yok: iş "geri al" ile geri gelir (kaynak ve not silmeyle aynı kural) */
      await memSave([]); return { text: `Hafıza temizlendi (${l.length} bilgi). Geri getirmek için “geri al” yaz.`, ok: !(await memLoad()).length, undo: async () => { const now = await memLoad(); await memSave([...l, ...now.filter((x) => !l.some((y) => y.id === x.id))]); } };
    }
    case 'undo': {
      const cant = []; /* bir önceki "geri al"da da olmayanlar: sıradan çıkar, ondan önceki işe geçilir */
      for (;;) {
        const e = [...history].reverse().find(canUndo);
        if (!e) return { text: cant.length ? `Geri alınamadı: ${cant.join(', ')}. Ondan önce geri alınacak bir iş yok.` : 'Geri alınacak bir işim yok. Gezinme, saat, hesap gibi işler zaten geri alınmaz.', ok: false };
        /* model yalnız kendi yaptığı son işi geri alır; araya kullanıcının işi girdiyse ona dokunmaz */
        if (by === 'model' && e.by !== 'model') return { text: 'Son iş kullanıcının kendi işi; onu yalnız kullanıcı “geri al” yazarak geri alabilir.', ok: false };
        const done = [], no = []; let later = false, quiet = false;
        for (const x of [...e.steps].reverse()) {
          if (!x.ok || x.undo?.done) continue;
          if (!x.undo) { no.push(x.label); continue; }
          try { await x.undo(); done.push(x.label); quiet ||= CHATTY.has(x.act); } catch (er) { later ||= !!er?.later; no.push(`${x.label} (${er?.message || er})`); }
        }
        if (done.length) { if (!later) e.skip = true; return { text: `Geri aldım (“${e.said}”): ${done.join(', ')}.${no.length ? ` Geri alınamayanlar: ${no.join(', ')}.` : ''}${cant.length ? ` Şunu geri alamadım, atladım: ${cant.join(', ')}.` : ''}`, ok: true, quiet }; }
        /* hiçbiri olmadı: iş harcanmaz. later: engel geçici (başka defter açık, yanıt sürüyor) */
        if (later) return { text: `Geri alamadım: ${no.join(', ')}. Sonra yeniden “geri al” yaz.`, ok: false };
        if (!e.tried) { e.tried = true; return { text: `Geri alamadım: ${no.join(', ')}. Bir daha “geri al” yazarsan bundan önceki işe geçerim.`, ok: false }; }
        e.skip = true; cant.push(...no);
      }
    }
    case 'log': {
      const xs = history.slice(-10).reverse();
      if (!xs.length) return { text: 'Bu oturumda henüz bir iş yapmadım.' };
      return { text: `**Son yaptıklarım** (bu oturumda, yeniden eskiye):\n${xs.map((h) => `- ${hhmm(h.at)} · “${h.said}”: ${h.steps.map((x) => `${x.ok ? '✓' : '✗'} ${x.label}`).join(', ')}${wasUndone(h) ? ' (geri alındı)' : ''}`).join('\n')}` };
    }
    /* defter, kaynak, not, sohbet, görünüm: işi uygulama yapar (app.js appOp; ayrıştırıcı appcmd.js) */
    default: return APP_ACTS.has(c.act) ? ((await app?.appOp?.(c, { voice })) || { text: 'Bu iş şu an yapılamıyor.', ok: false }) : null;
  }
}

/* ---------- plan: adımları sırayla yap, her adımı kontrol et, geçmişe yaz ----------
   onStep(rows): her durum değişiminde çağrılır (sohbetteki canlı plan kartı için).
   Satır durumu: wait (bekliyor) · run (yapılıyor) · ok (yapıldı, kontrol edildi) · err (yapılamadı) · skip ("dur" dendi ya da gidilecek yer açılamadı: why 'yer').
   Defter / sohbet değiştiren adım (GATES) olmazsa kalanlar yapılmaz: "Biyoloji 2 defterini aç ve son notu sil" yazılıp o defter yoksa, açık olan defterin notu silinmez. */
async function runPlan(steps, { voice = false, said = '', by = '', onStep } = {}) {
  let my = epoch;
  const rows = steps.map((c) => ({ act: c.act, label: describe(c), st: 'wait', note: '', heard: c.heard || '' }));
  const recs = [];
  for (let i = 0; i < steps.length; i++) {
    if (epoch !== my) { for (let k = i; k < rows.length; k++) rows[k].st = 'skip'; onStep?.(rows); break; }
    rows[i].st = 'run'; onStep?.(rows);
    let out;
    try { out = await run(steps[i], { voice, by }); } catch (e) { out = { text: String(e?.message || e), ok: false }; }
    if (!out) out = { text: 'Bu komutu yapamadım.', ok: false };
    if (steps[i].act === 'stop') my = epoch; /* "dur" planın kendi adımıysa kalanlar sürer */
    const ok = out.ok !== false;
    Object.assign(rows[i], { st: ok ? 'ok' : 'err', note: out.text || '', say: out.say || '', quiet: !!out.quiet, extra: out.extra || null });
    recs.push({ act: steps[i].act, label: rows[i].label, ok, undo: undoOnce(out.undo) });
    if (!ok && GATES.has(steps[i].act)) { for (const r of rows.slice(i + 1)) Object.assign(r, { st: 'skip', why: 'yer' }); onStep?.(rows); break; }
    onStep?.(rows);
  }
  if (!steps.every((c) => c.act === 'log' || c.act === 'undo')) keep({ said, by, steps: recs });
  return rows;
}

/* ---------- görünüm ---------- */
const css = document.createElement('style');
css.textContent = `#jvBox{position:fixed;right:12px;bottom:150px;z-index:60;display:flex;gap:10px;align-items:center;max-width:min(420px,calc(100vw - 24px));padding:8px;border-radius:var(--gx-k,4px);background:var(--btn,#2a2a2a);color:inherit;box-shadow:0 6px 24px rgba(0,0,0,.28)}
#jvBox video{width:112px;height:63px;object-fit:cover;border-radius:var(--gx-k,4px);background:#000;flex:none}
#jvBox .jvInfo{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;font-size:13px}
#jvBox .jvInfo b{display:flex;align-items:center;gap:6px;font-weight:600}
#jvBox .jvS{opacity:.75;line-height:1.3}
#jvBox .jvDot{width:8px;height:8px;border-radius:50%;background:#d93025;flex:none;animation:vcPulse 1.4s ease-in-out infinite}
#jvBox .jvBtns{display:flex;flex-direction:column;gap:6px}
.todoList{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:2px}
.todoList label{display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border-radius:var(--gx-k,4px);cursor:pointer}
.todoList label:hover{background:var(--btn,rgba(127,127,127,.12))}
.todoList input{margin-top:3px;width:18px;height:18px;flex:none;accent-color:currentColor}
.todoList .todoN{opacity:.55;min-width:1.6em}
.todoList li.done span:last-child{text-decoration:line-through;opacity:.6}
@media (max-width:520px){#jvBox{left:12px;right:12px}#jvBox video{width:88px;height:50px}#jvBox .jvBtns{flex-direction:row;flex-wrap:wrap}}`;
document.head.append(css);

window.defterJarvis = { run, runPlan, record, place, watch, unwatch: () => unwatch(true), watching: () => !!stream, kind: () => kind, frame, timers: () => timers.size,
  memory: () => memLoad(), memoryText: () => memoryPrompt(mem || []), history: () => history.map((h) => ({ ...h, undone: wasUndone(h), steps: h.steps.map(({ undo, ...x }) => ({ ...x, undoable: !h.skip && !!undo && !undo.done })) })) };
