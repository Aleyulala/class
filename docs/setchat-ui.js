/* Sohbette Ayarlar kartı (Ayarlar penceresinin yerine). Adım adım: bölüm → ayar → değer; her değişiklik ✓ satırına geçer.
   Yazarak da olur: numara, seçeneğin adı ya da kısa cümle ("tema koyu", "yazı boyutu büyük", "sıcaklık 0,5").
   Eski paneldeki her ayar burada: Görünüm, Yapay zekâ motoru, Sohbet, Veri ve yedek, Hakkında ve cihaz. */
import { SECTIONS, CLASS_VER, ONOFF, strictSetting, numIn, normSet, quickItem, quickSetting } from './setchat.js';
import { classStorage, hasFiles } from './storage.js';
import { phone } from './ekran.js';
import { localModels } from './localonly.js';
import { ownLabel } from './providers.js';

let X = null;
const VIA = 'Ayarlar';
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const isLocalHost = () => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);
const mb = (b) => (b >= 1e9 ? (b / 1e9).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' GB' : b >= 1e6 ? (b / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(0, Math.round(b / 1e3)) + ' KB');
const num = (n, d = 2) => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: d });
const gesture = () => !navigator.userActivation || navigator.userActivation.isActive;
async function getJSON(url, opt) { const r = await fetch(url, opt); const t = await r.text(); let j = {}; try { j = JSON.parse(t || '{}'); } catch { throw new Error('sunucu geçersiz yanıt verdi'); } if (!r.ok || j.ok === false) throw new Error(j.error || `HTTP ${r.status}`); return j; }
const BACK = ['geri', 'geri don', 'onceki', 'ust menu', 'ana menu', 'menu'];

/* ---------- ayarların listesi (değerler her seferinde yeniden okunur) ---------- */
function items(id) {
  const C = X.CFG, A = window.defterApp;
  const applyPrefs = () => window.defterSettings?.applyPrefs?.();
  if (id === 'look') return [
    { id: 'theme', label: 'Tema', say: ['tema', 'renk modu', 'karanlik mod', 'gece modu', 'aydinlik mod'], cur: () => X.getTheme(),
      choices: [['dark', 'Koyu', ['koyu', 'karanlik', 'gece', 'siyah']], ['light', 'Açık', ['acik', 'aydinlik', 'beyaz', 'gunduz']], ['system', 'Cihaz', ['cihaz', 'sistem', 'otomatik', 'cihaza gore']]], set: (v) => X.setTheme(v) },
    { id: 'zoom', label: 'Yazı ve arayüz boyutu', say: ['yazi boyutu', 'yazi', 'arayuz boyutu', 'buyukluk', 'zoom', 'yazilar'], cur: () => lsGet('class-zoom', 1),
      choices: [[0.9, 'Küçük', ['kucuk']], [1, 'Normal', ['normal', 'varsayilan', 'orta']], [1.1, 'Büyük', ['buyuk']], [1.2, 'Çok büyük', ['cok buyuk', 'en buyuk', 'kocaman']]], set: (v) => window.defterSettings?.zoom?.(v) },
    ...(window.defterDock?.wide?.() ? [{ id: 'dock', label: 'Pencere düzeni', say: ['pencere duzeni', 'pencereler', 'calisma alani'], cur: () => (window.defterDock.enabled() ? window.defterDock.ws() : 'off'), hint: 'Krita gibi: sekmeleri sürükle, böl, yüzdür.',
      choices: [['off', 'Klasik', ['klasik', 'kapali', 'kapat']], ...Object.entries(window.defterDock.WS || {}).map(([k, w]) => [k, w.t, []])],
      set: (v) => { if (v === 'off') window.defterDock.setOn(false); else { window.defterDock.setWs(v); window.defterDock.setOn(true); } } }] : []),
    ...(window.defterSlide && phone() ? [{ id: 'slide', label: 'Telefonda paneller', say: ['telefonda paneller', 'paneller', 'kayan paneller'], cur: () => (window.defterSlide.enabled() ? 'on' : 'off'), hint: 'Kayan: Kaynaklar ve notlar alttan açılır, aşağı kaydırınca kapanır.',
      choices: [['on', 'Kayan', ['kayan']], ['off', 'Sekmeler', ['sekmeler', 'sekme']]], set: (v) => window.defterSlide.set(v === 'on') }] : []),
    { id: 'motion', label: 'Animasyonlar', say: ['animasyon', 'animasyonlar', 'animasyonlari', 'hareket', 'gecisler'], cur: () => (lsGet('class-motion', 'auto') === 'off' ? 'off' : 'on'), hint: 'Kapalıyken kaydırma belirmesi ve geçişler durur.',
      choices: ONOFF, set: (v) => { lsSet('class-motion', v === 'on' ? 'auto' : 'off'); applyPrefs(); } },
    { id: 'rtl', label: 'Ayna (sağdan sola)', say: ['ayna', 'sagdan sola', 'rtl', 'ayna modu'], cur: () => (document.documentElement.dir === 'rtl' ? 'on' : 'off'),
      choices: ONOFF, set: (v) => { document.documentElement.dir = v === 'on' ? 'rtl' : 'ltr'; try { localStorage.setItem('class-dir', v === 'on' ? 'rtl' : 'ltr'); } catch {} } },
    { id: 'ntf', label: 'CLASS & SAVED şeridi', say: ['serit', 'bildirim seridi', 'class saved', 'class saved seridi', 'ust serit'], cur: () => (lsGet('class-ntf-x', 0) > Date.now() - 864e5 ? 'off' : 'on'), hint: 'Ana sayfanın üstündeki bağlantı şeridi (yenileyince uygulanır).',
      choices: ONOFF, set: (v) => lsSet('class-ntf-x', v === 'on' ? 0 : Date.now() + 3650 * 864e5) },
  ];
  if (id === 'engine') return [
    { id: 'model', handoff: true, label: 'Model seç', say: ['model', 'model sec', 'modeller', 'modeli degistir'], sub: () => (X.engine().kind === 'none' ? 'şu an model yok' : `şu an: ${X.engine().label || X.engine().kind}`), act: () => { X.openModels(); return 'Model seçimi açıldı; modeli orada seç.'; } },
    { id: 'provider', handoff: true, label: 'Bilgisayarındaki sunucu', say: ['sunucu', 'bilgisayarimdaki sunucu', 'ollama', 'lm studio', 'api', 'saglayici'], sub: () => 'Ollama, LM Studio ya da kendi ağındaki bir adres', act: () => { setTimeout(() => X.runCmd('sunucu seç'), 0); return 'Sunucu kartı aşağıda açıldı.'; } },
    { id: 'server', label: 'Class sunucusu', say: ['yerel sunucu', 'baslatici'], sub: () => (isLocalHost() ? 'Class başlatıcısının dil modeli (GPU ile hızlı)' : 'yalnız başlatıcıyla (localhost) açılınca'), flow: serverFlow },
    { id: 'demo', label: 'Demo kipi (model yok)', say: ['demo', 'demo kipi', 'modelsiz'], sub: () => 'cevaplar örnektir; model çalışmaz', act: () => { X.setEngine('demo', 'Demo kipi (model yok)'); return 'Demo kipi açıldı: cevaplar örnektir, model çalışmaz. Gerçek cevap için “Model seç”.'; } },
  ];
  if (id === 'chat') return [
    { id: 'temp', label: 'Yaratıcılık (sıcaklık)', say: ['yaraticilik', 'yaraticilig', 'sicaklik', 'temperature', 'sicakligi', 'sicakligini'], cur: () => C.temperature, num: [0, 1.5], step: (d) => Math.min(1.5, Math.max(0, Math.round(((C.temperature ?? 0.7) + d * 0.3) * 10) / 10)), fmt: (v) => num(v), hint: 'Düşük: kaynağa sadık · Yüksek: daha serbest. 0 ile 1,5 arası bir sayı da yazabilirsin.',
      choices: [[0.2, 'Kaynağa sadık (0,2)', ['sadik', 'dusuk']], [0.7, 'Dengeli (0,7)', ['dengeli', 'orta']], [1, 'Yaratıcı (1)', ['yaratici']], [1.3, 'Çok serbest (1,3)', ['serbest', 'cok serbest', 'yuksek']]],
      set: (v) => { C.temperature = v; X.saveCfg(); } },
    { id: 'max', label: 'En uzun cevap', say: ['en uzun cevap', 'cevap uzunlugu', 'yanit uzunlugu', 'cevap uzunlugunu', 'yanit uzunlugunu', 'token', 'max token'], cur: () => C.maxTokens, num: [128, 4096], fmt: (v) => `${v} token`, hint: '128 ile 4096 arası bir sayı da yazabilirsin.',
      choices: [[512, 'Kısa (512 token)', ['kisa']], [1024, 'Orta (1024 token)', ['orta']], [2048, 'Uzun (2048 token)', ['uzun']], [4096, 'Çok uzun (4096 token)', ['cok uzun']]],
      set: (v) => { C.maxTokens = Math.round(v); X.saveCfg(); } },
    { id: 'ctx', label: 'Bağlam (sunucu)', say: ['baglam', 'context', 'baglam boyutu'], cur: () => { const e = X.engine(); return X.ctxAuto() ? 'auto' : ['server', 'openai'].includes(e.kind) ? e.nctx : C.ctx; }, hint: 'Otomatik: tarayıcıda çalışan modelde cihazına göre seçilir. Büyük bağlama daha çok kaynak sığar; model desteklemeli.',
      choices: [['auto', 'Otomatik', ['otomatik', 'oto', 'varsayilan']], [4096, '4K', ['4k', '4096']], [8192, '8K', ['8k', '8192']], [16384, '16K', ['16k', '16384']], [32768, '32K', ['32k', '32768']]],
      set: (v) => X.setCtxSize(v) },
    { id: 'sys', label: 'Ek talimat', say: ['ek talimat', 'talimat', 'sistem talimati', 'sistem'], sub: () => (C.sys ? `şu an: “${C.sys.length > 40 ? C.sys.slice(0, 38) + '…' : C.sys}”` : 'şu an yok'), flow: sysFlow },
    { id: 'enter', label: 'Enter ile gönder', say: ['enter', 'enter ile gonder', 'enter tusu'], cur: () => (C.enterSend ? 'on' : 'off'), hint: 'Kapalıyken Ctrl+Enter gönderir, Enter yeni satır açar.',
      choices: ONOFF, set: (v) => { C.enterSend = v === 'on'; X.saveCfg(); } },
  ];
  if (id === 'data') {
    const L = [
      { id: 'usage', info: true, label: 'Depolama durumu', say: ['depolama durumu', 'ne kadar yer', 'depolama alani', 'kullanilan alan'], sub: () => 'bu cihazda ne kadar yer kullanılıyor', act: storageInfo },
      { id: 'down', label: 'Yedeği indir', say: ['yedegi indir', 'yedek indir', 'yedek al'], sub: () => 'defterler, kaynaklar, notlar, sohbetler · .json', act: downloadBackup },
      { id: 'up', label: 'Yedeği yükle', say: ['yedegi yukle', 'yedek yukle', 'geri yukle', 'yedekten don'], sub: () => 'indirdiğin .json dosyası; eldekiler silinmez', act: uploadBackup },
      { id: 'folderOut', label: 'Klasöre yedekle', say: ['klasore yedekle'], sub: () => 'seçili depolama yerine yedek yaz', act: async () => { const r = await classStorage.write(classStorage.BACKUP_NAME, JSON.stringify(await X.exportAll())); return `Yedek yazıldı: ${r.name} (${r.mode === 'folder' ? 'klasör' : r.mode === 'opfs' ? 'tarayıcı dosya alanı' : 'tarayıcı'}).`; } },
      { id: 'folderIn', label: 'Klasörden yedeği yükle', say: ['klasorden yukle', 'klasorden yedegi yukle'], sub: () => 'depolama yerindeki son yedek; eldekiler silinmez', act: async () => X.importAll(await classStorage.read(classStorage.BACKUP_NAME)) },
    ];
    if (typeof globalThis.showDirectoryPicker === 'function') L.push(
      { id: 'folder', label: 'Klasör seç', say: ['klasor sec', 'klasor bagla'], sub: () => 'veriler bilgisayarındaki bir klasöre de yazılsın', act: async () => { if (!gesture()) return 'Klasör penceresi yalnız dokununca açılır: “Klasör seç”e dokun.'; const s = await classStorage.pickFolder(); await classStorage.write(classStorage.BACKUP_NAME, JSON.stringify(await X.exportAll())); return `${s.name} kalıcı alan oldu; yedek klasöre yazıldı.`; } },
      { id: 'unlink', label: 'Klasörü kaldır', say: ['klasoru kaldir'], sub: () => 'bağlantıyı kopar; veriler tarayıcıda kalır', act: async () => { await classStorage.clear(); return 'Klasör bağlantısı kaldırıldı; veriler tarayıcıda kaldı.'; } });
    if (navigator.storage?.getDirectory) L.push({ id: 'opfs', label: 'Tarayıcı dosya alanını kullan', say: ['opfs', 'tarayici dosya alani'], sub: () => 'tarayıcının bu siteye ayırdığı özel alan', act: async () => { await classStorage.useOpfs(); await classStorage.write(classStorage.BACKUP_NAME, JSON.stringify(await X.exportAll())); return 'Tarayıcı dosya alanı seçildi; yedek yazıldı.'; } });
    L.push({ id: 'persist', label: 'Kalıcı depolama iste', say: ['kalici depolama', 'kalici depolama iste'], sub: () => 'tarayıcı yer açarken verilerini silmesin', act: async () => ((await classStorage.requestPersistent()) ? 'Tarayıcı verileri kalıcı tutacak.' : 'Tarayıcı izin vermedi (uygulama olarak kurmak yardımcı olur). Verilerin yine kaydedilir.') },
      { id: 'wipe', label: 'Tüm verileri sil', say: ['tum verileri sil', 'hepsini sil', 'verileri sil'], sub: () => 'geri alınamaz · önce onay sorulur', flow: wipeFlow });
    return L;
  }
  if (id === 'about') {
    const installed = !!window.defterShell?.standalone?.();
    return [
      { id: 'ver', info: true, label: 'Sürüm', say: ['surum', 'versiyon', 'hakkinda'], sub: () => `Class ${CLASS_VER}`, act: () => `Class ${CLASS_VER} · kaynaklarınla çalışan not defteri. Veriler yalnız bu cihazda. Açık kaynak: github.com/Aleyulala/Class · ${installed ? 'uygulama olarak kurulu' : 'tarayıcıda açık'}.` },
      ...(installed ? [] : [{ id: 'install', label: 'Uygulama olarak kur', say: ['uygulama olarak kur', 'uygulamayi kur', 'ana ekrana ekle'], sub: () => 'ana ekrana ekle, kendi penceresinde açılsın', act: () => { window.defterShell?.install?.(); return 'Kurulum penceresi istendi. Tarayıcı göstermezse menüsünden “Ana ekrana ekle”yi seç.'; } }]),
      { id: 'setup', handoff: true, label: 'Kurulumu yeniden başlat', say: ['kurulum', 'kurulumu yeniden baslat', 'ilk kurulum'], sub: () => 'sana uygun modeli yeniden öner', act: () => { setTimeout(() => X.setup(), 0); return 'Kurulum kartı aşağıda açıldı.'; } },
      { id: 'keys', info: true, label: 'Klavye ve oyun kolu', say: ['klavye', 'oyun kolu', 'kisayollar', 'tuslar'], sub: () => 'kısayollar ve düğme eşleşmeleri', act: () => { window.defterHelp?.(); return 'Klavye ve oyun kolu listesi açıldı.'; } },
      ...(window.defterDock?.wide?.() ? [{ id: 'dockT', label: 'Pencere düzeni aç / kapat', say: ['pencere duzeni ac', 'pencere duzeni kapat'], sub: () => 'paneller sürüklenebilen pencerelere dönüşür', act: () => { window.defterDock.toggle(); return 'Pencere düzeni değiştirildi.'; } }] : []),
      { id: 'diag', info: true, label: 'Tanılama', say: ['tanilama', 'cihaz bilgisi', 'ekran bilgisi', 'teshis'], sub: () => 'ekran, tarayıcı ve motor bilgisi', act: diagInfo },
    ];
  }
  return [];
}
const allItems = () => SECTIONS.flatMap((s) => items(s.id).map((it) => Object.assign(it, { sec: s })));
const same = (a, b) => (typeof a === 'number' ? Math.abs(a - Number(b)) < 1e-6 : a === b);
function curLabel(it) {
  if (it.sub) return it.sub();
  const v = it.cur?.(); const c = (it.choices || []).find((x) => same(x[0], v));
  return c ? `şu an: ${c[1]}` : v != null && it.fmt ? `şu an: ${it.fmt(v)}` : '';
}

/* ---------- kart ---------- */
export const settingsCard = (ctx, section = '', said = '') => openCard(ctx, section, said).card;
function openCard(ctx, section = '', said = '') {
  X = ctx;
  if (said) X.userSaid(said);
  const card = X.stepCard({ title: 'Ayarlar', via: VIA, cls: 'ccSet' });
  const S = { card, changes: [] };
  const sec = SECTIONS.find((s) => s.id === section);
  if (sec) showSection(S, sec); else showMain(S);
  return S;
}
/** Kart açmadan, tek cümleyle ("yedek al", "sürüm kaç?", "animasyonları kapat"). Ayar değilse null; öyleyse { text } ya da { card }.
    hit(): cümle ayar çıktı (kutu temizlenir) · room(): kart gereken işte açık bir defter olsun · done(metin, geri): görünüm / sohbet ayarı uygulandı */
export async function settingsQuick(ctx, said, { hit = () => {}, room = async () => true, done: told = () => {} } = {}) {
  X = ctx;
  const qi = quickItem(said), sec = qi && SECTIONS.find((s) => s.id === qi.sec);
  const it = sec && items(sec.id).find((x) => x.id === qi.id);
  if (qi && !it) { hit(); const text = qi.id === 'install' ? 'Class zaten uygulama olarak kurulu.' : 'Bu iş bu cihazda yok.'; X.userSaid(said); X.say(text); return { text }; }
  if (it) {
    hit();
    /* onay isteyen iş (tüm verileri sil) ve dosya penceresi (dokunmadan açılamıyorsa) kartta sürer */
    if (it.flow || (it.id === 'up' && !gesture())) { if (!(await room())) return { text: '' }; const S = openCard(ctx, sec.id, said); S.quick = !!it.flow; await openItem(S, sec, it); return { card: S.card }; }
    X.userSaid(said);
    let text; try { text = await it.act(); } catch (e) { text = `Olmadı: ${e?.message || e}`; }
    if (it.id !== 'diag') X.say(text); /* tanılama sonucu kendisi yazar */
    return { text };
  }
  const f = quickSetting(said, allItems()); if (!f || !f.item.set) return null;
  hit();
  const i = f.item, prev = i.cur?.(), name = (v) => (i.choices || []).find((c) => same(c[0], v))?.[1] || (i.fmt ? i.fmt(v) : String(v));
  if (same(f.choice[0], prev)) { const text = `${i.label}: zaten ${name(prev)}.`; told(text); return { text }; }
  await i.set(f.choice[0]);
  const text = `${i.label}: ${name(f.choice[0])}.`;
  told(text, prev == null ? null : () => i.set(prev)); return { text };
}
const done = (S) => ({ label: 'Bitti', run: () => finish(S) });
function finish(S, then = '') {
  S.card.chose('');
  S.card.end([S.changes.length ? `**Ayarlar kaydedildi** · ${S.changes.length} değişiklik (bu cihazda)` : '**Ayarlar** · değişiklik yapılmadı.', then].filter(Boolean).join('\n\n'));
}
/** Kartın her sorusunda: kısa ayar cümlesiyle doğrudan ayar ("tema koyu", "sıcaklık 0,5") ya da bölüm / ayar adı.
    Sohbet cümlesi ("bu yazı hakkında ne düşünüyorsun") ayar sayılmaz, normal sohbete gider. */
function direct(S, t) {
  const f = strictSetting(t, allItems());
  if (f) {
    const it = f.item;
    if (f.choice && it.set) {
      const c = it.num && !(it.choices || []).includes(f.choice) ? [f.choice[0], it.fmt ? it.fmt(f.choice[0]) : f.choice[1], []] : f.choice;
      return applyChoice(S, it.sec, it, c);
    }
    S.card.chose(''); return openItem(S, it.sec, it);
  }
  const k = normSet(t); const s = SECTIONS.find((x) => x.say.includes(k) || normSet(x.label) === k);
  if (s) { S.card.chose(''); showSection(S, s); return true; }
  return false;
}
function showMain(S, note = '') {
  S.card.ask({
    title: 'Ayarlar · hangisini değiştirelim?', short: 'Bölüm',
    opts: [...SECTIONS.map((s) => ({ label: s.label, sub: s.sub, say: s.say, run: () => { S.card.chose(''); showSection(S, s); } })),
      { label: 'Ayarları özetle', sub: 'motor, sunucu, yanıt uzunluğu, depolama', say: ['ozet', 'ozetle', 'ayarlari ozetle', 'hepsini goster'], run: async () => { S.card.chose(''); const t = await X.summary(); showMain(S); S.card.note(''); X.say(t); } }],
    free: (t) => direct(S, t), cancel: done(S),
    tip: 'Numarasını ya da adını yaz; kısa cümle de olur: “tema koyu”, “yazı boyutu büyük”, “sıcaklık 0,5”. Bitirince “bitti”.',
  });
  if (note) S.card.note(note);
}
function showSection(S, sec, info = '') {
  if (S.quick) { S.quick = false; S.card.end(info || 'Değişiklik yapılmadı.'); return; } /* tek cümleyle açılan iş ("tüm verileri sil"): vazgeçince tüm bölüm açılmaz, kart biter */
  const L = items(sec.id);
  S.card.ask({
    title: sec.label, short: sec.label, who: info || undefined,
    opts: [...L.map((it) => ({ label: it.label, sub: curLabel(it), say: it.say, run: () => { S.card.chose(''); return openItem(S, sec, it); } })),
      { label: 'Geri', sub: 'tüm ayarlar', say: BACK, run: () => { S.card.chose(''); showMain(S); } }],
    free: (t) => direct(S, t), cancel: done(S),
  });
}
async function openItem(S, sec, it) {
  if (it.act) {
    S.card.busy(`${it.label}…`);
    let r, ok = true; try { r = await it.act(); } catch (e) { ok = false; r = `Olmadı: ${e?.message || e}`; }
    S.card.busy(''); S.card.chose(ok && !it.info ? it.label : ''); /* yapılan iş ✓ satırına geçer (bilgi gösterenler geçmez) */
    /* başka bir kart açan işler (model listesi, sunucu, kurulum): Ayarlar kartı biter, yazılan cevaplar yeni karta gider */
    if (ok && it.handoff) { S.card.ask({ title: sec.label, short: sec.label, opts: [] }); finish(S, `${r} “ayarlar” yazınca bu kart yeniden açılır.`); return true; }
    showSection(S, sec, r); return true;
  }
  if (it.flow) return it.flow(S, sec, it);
  const v = it.cur?.();
  S.card.ask({
    title: it.label, short: it.label, who: it.hint,
    opts: [...it.choices.map((c) => ({ label: c[1], say: c[2], on: same(c[0], v), run: () => applyChoice(S, sec, it, c, true) })),
      { label: 'Geri', say: BACK, run: () => { S.card.chose(''); showSection(S, sec); } }],
    free: (t) => {
      if (it.num) { const n = numIn(t, it.num[0], it.num[1]); if (n != null) return applyChoice(S, sec, it, [n, it.fmt ? it.fmt(n) : String(n), []]); }
      return direct(S, t);
    },
    cancel: done(S),
  });
  return true;
}
/** Değeri uygular; ✓ satırı: "Tema: Koyu" */
async function applyChoice(S, sec, it, c, picked = false) {
  await it.set(c[0]);
  S.changes.push(`${it.label}: ${c[1]}`);
  if (!picked) { S.card.chose(''); S.card.ask({ title: it.label, short: it.label, opts: [] }); } /* yazıyla doğrudan: önce o ayarın sorusu, ✓ satırı ona yazılır */
  S.card.chose(c[1]);
  showSection(S, sec, `${it.label} → ${c[1]}`);
  return true;
}

/* ---------- akışlar ---------- */
function sysFlow(S, sec, it) {
  const C = X.CFG;
  S.card.ask({
    title: 'Ek talimat', short: 'Ek talimat', who: C.sys ? `Şu an: “${C.sys}”` : 'Şu an ek talimat yok.',
    opts: [...(C.sys ? [{ label: 'Talimatı sil', say: ['sil', 'talimati sil', 'kaldir'], run: () => { C.sys = ''; X.saveCfg(); S.changes.push('Ek talimat: silindi'); S.card.chose('silindi'); showSection(S, sec, 'Ek talimat silindi.'); } }] : []),
      { label: 'Geri', say: BACK, run: () => { S.card.chose(''); showSection(S, sec); } }],
    free: (t) => { const v = String(t).trim().slice(0, 1200); if (!v) return false; C.sys = v; X.saveCfg(); S.changes.push('Ek talimat: yeni'); S.card.chose(`“${v.length > 50 ? v.slice(0, 48) + '…' : v}”`); showSection(S, sec, 'Ek talimat kaydedildi; her cevapta uygulanır.'); return true; },
    cancel: done(S), tip: 'Yeni talimatı yazıp gönder. Ör. “Kısa cevap ver, madde madde yaz.” (en çok 1200 karakter)',
  });
  return true;
}
async function serverFlow(S, sec) {
  const { card } = S;
  if (!isLocalHost()) { showSection(S, sec, 'Bu sayfa internetten açıldı. Class sunucusu için Class’ı başlatıcıyla (windows.bat / linux.sh / mac.sh) aç; adres localhost olur.'); return true; }
  card.busy('Sunucu yoklanıyor…');
  let st, models;
  try { const [s, m] = await Promise.all([getJSON('/api/llm/status'), getJSON('/api/llm/models')]); st = s; models = localModels(m.models).map((x) => (typeof x === 'string' ? x : x.filename || x.name)).filter(Boolean); }
  catch (e) { card.busy(''); showSection(S, sec, `Sunucuya ulaşılamadı: ${e?.message || e}. Başlatıcı açık mı?`); return true; }
  card.busy('');
  if (!models.length) { showSection(S, sec, 'Sunucuda dil modeli yok. app/llm-models klasörüne bir .gguf model koy.'); return true; }
  const cur = String(st.settings?.model || '');
  card.ask({
    title: 'Sunucuda hangi model çalışsın?', short: 'Class sunucusu',
    opts: [...models.slice(0, 12).map((x) => ({ label: x, on: !!cur && cur.endsWith(x), run: () => startServer(S, sec, x, st) })), { label: 'Geri', say: BACK, run: () => { card.chose(''); showSection(S, sec); } }],
    cancel: done(S), tip: 'Büyük modellerin yüklenmesi 1-2 dakika sürebilir.',
  });
  return true;
}
async function startServer(S, sec, model, st) {
  const { card } = S; const C = X.CFG;
  card.busy('Model yükleniyor (büyük modellerde 1-2 dakika)…');
  try {
    if (!(st.ready && String(st.settings?.model || '').endsWith(model))) {
      await getJSON('/api/llm/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, contextSize: C.ctx }) });
      for (let i = 0; i < 150; i++) { const t = await getJSON('/api/llm/status'); if (t.ready) break; if (t.error) throw new Error(t.error); await new Promise((r) => setTimeout(r, 1200)); }
    }
    C.engine = 'server'; X.saveCfg(); X.setEngine('server', ownLabel(model), C.ctx);
    S.changes.push(`Class sunucusu: ${model}`); card.busy(''); showSection(S, sec, 'Hazır. Sohbet artık Class sunucusuyla çalışır.');
  } catch (e) { card.busy(''); showSection(S, sec, `Başlatılamadı: ${e?.message || e}`); }
}
function wipeFlow(S, sec) {
  S.card.ask({
    title: 'Tüm veriler silinsin mi?', short: 'Tüm verileri sil',
    who: 'Bu cihazdaki tüm not defterleri, kaynaklar, notlar ve sohbetler silinir. Geri alınamaz. Önce yedek indirmen iyi olur.',
    opts: [{ label: 'Önce yedeği indir', rec: true, say: ['yedek', 'once yedek', 'yedegi indir'], run: async () => { const r = await downloadBackup(); S.card.chose(''); wipeFlow(S, sec); S.card.note(r); } },
      { label: 'Evet, hepsini sil', danger: true, say: ['hepsini sil', 'evet hepsini sil'], run: wipeAll },
      { label: 'Vazgeç', say: ['vazgec', 'hayir', 'geri', 'silme'], run: () => { S.card.chose(''); showSection(S, sec, 'Silinmedi.'); } }],
    cancel: false, tip: 'Silmek için “hepsini sil” yaz ya da dokun.',
    guard: 'Silmek için “hepsini sil” yaz ya da düğmeye dokun.', /* numara ve yalın "evet" yetmez; araya mesaj girdiyse yalnız düğmenin tam adı geçer */
    free: (t) => { if (!/^(?:evet|tamam|olur|he|ok|sil)$/i.test(String(t).trim())) return false; S.card.note('Silmek için “hepsini sil” yaz ya da düğmeye dokun.'); return true; },
  });
  return true;
}
async function wipeAll() {
  try {
    await window.defterApp?.db?.close?.();
    await new Promise((res, rej) => { const r = indexedDB.deleteDatabase('defter'); r.onsuccess = () => res(); r.onerror = () => rej(r.error || new Error('silme başarısız')); r.onblocked = () => rej(new Error('başka bir sekme veritabanını açık tutuyor')); });
  } catch (e) { throw new Error(`${e?.message || e} (başka sekme açıksa kapat)`); }
  try { Object.keys(localStorage).filter((k) => /^(class|defter)/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch {}
  location.reload();
}
async function storageInfo() {
  let e = null; try { e = await navigator.storage?.estimate?.(); } catch {}
  const s = await classStorage.status().catch(() => ({ mode: 'none' }));
  let p = s.persistent; if (p == null) { try { p = await navigator.storage?.persisted?.(); } catch {} }
  const where = s.mode === 'folder' ? `klasör: ${s.name}` : s.mode === 'opfs' ? 'tarayıcı dosya alanı (OPFS)' : 'tarayıcıda (IndexedDB)';
  const use = e ? `${mb(e.usage || 0)} kullanılıyor${e.quota ? ` · ${mb(e.quota)} alan var (%${num(((e.usage || 0) / e.quota) * 100, 1)})` : ''}` : 'kullanım bilinmiyor';
  return `Bu cihazda: ${use}. Yer: ${where}. ${p ? 'Kalıcı depolama açık.' : 'Kalıcı değil (tarayıcı yer açarken silebilir).'}`;
}
async function downloadBackup() {
  const o = await X.exportAll(); const text = JSON.stringify(o); const name = `class-yedek-${new Date().toISOString().slice(0, 10)}.json`;
  const u = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  return `Yedek indirildi: ${name} (${mb(text.length)}).${X.CFG.api?.key ? ' Sunucu anahtarı yedeğe girmez.' : ''}${hasFiles([o.outputs, o.kv]) ? ' Fotoğraf, ses ve üretilen görseller de yedekte yok; onlar yalnız bu cihazda.' : ''}`;
}
function uploadBackup() {
  if (!gesture()) return 'Dosya penceresi yalnız dokununca açılır: “Yedeği yükle”ye dokun.';
  return new Promise((res) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true;
    inp.onchange = async () => { const f = inp.files?.[0]; inp.remove(); if (!f) return res('Dosya seçilmedi.'); try { res(await X.importAll(await f.text())); } catch (e) { res('Yüklenemedi: ' + (e?.message || e)); } };
    inp.addEventListener('cancel', () => { inp.remove(); res('Dosya seçilmedi.'); });
    document.body.append(inp); inp.click();
  });
}
function diagInfo() {
  const scr = `${innerWidth}×${innerHeight} · DPR ${devicePixelRatio} · ${innerWidth > innerHeight ? 'yatay' : 'dikey'} · ${matchMedia('(pointer:coarse)').matches ? 'dokunmatik' : 'fare'}`;
  const d = String(window.defterApp?.diagnose?.() || '').trim();
  try { navigator.clipboard?.writeText?.(`Ekran: ${scr}\n${d}`).catch(() => {}); } catch {}
  X.say(`**Tanılama** · Class ${CLASS_VER}\n\n- Ekran: ${scr}\n\n\`\`\`\n${d.slice(0, 3000)}\n\`\`\``);
  return 'Tanılama sohbete yazıldı (panoya da kopyalandı).';
}
