/* Sohbette Flash (SWF) oynatıcı — Ruffle ile (açık kaynak, MIT / Apache-2.0).
   Akış adım adım bir sohbet kartıdır: dosya seç ya da adres yaz → oyun / animasyon kartın içinde oynar →
   Duraklat / Devam, Sesi kapat / aç, Tam ekran, Baştan başlat, Kapat (dokunarak, numarasıyla ya da yazarak).
   Güvenlik: Flash içeriği sayfadaki koda erişemez (allowScriptAccess kapalı), başka adres açamaz (openUrlMode: deny,
   allowNetworking: internal — kendi dosyalarını yükleyebilir, tarayıcıyı başka yere götüremez).
   Ruffle ilk kullanımda sabit sürümlü adresten indirilir (yaklaşık RUFFLE_MB MB), sonra önbellekten açılır. */
import { RUFFLE_BASE, RUFFLE_VER, RUFFLE_MB, isSwf, swfInfo, infoLine, compatNote, swfUrlOf, swfNameOf } from './flash.js';

let X = null;
const VIA = 'Flash';
const MAX = 200 * 1024 * 1024;
const CONFIG = {
  polyfills: false, autoplay: 'on', unmuteOverlay: 'visible', letterbox: 'on', splashScreen: true,
  allowScriptAccess: false, allowNetworking: 'internal', openUrlMode: 'deny', showSwfDownload: false,
  warnOnUnsupportedContent: true, logLevel: 'error', contextMenu: 'on',
};

/* Ruffle oynatıcısı DOM'dan çıkınca kendini yok eder. Sohbet her yeniden çizildiğinde mesajlar aynı anda çıkarılıp geri
   konduğu için oyun kapanırdı. Tanım yapılmadan önce bu davranış yumuşatılır: 1,5 sn sonra hâlâ sayfada değilse kapanır. */
let patched = false;
function keepAlive() {
  if (patched || !window.customElements) return; patched = true;
  const reg = window.customElements; const def = reg.define.bind(reg);
  reg.define = function (name, cls, opts) {
    const p = cls?.prototype;
    if (/^ruffle-player/.test(String(name)) && typeof p?.disconnectedCallback === 'function' && !p.__classKeep) {
      const orig = p.disconnectedCallback;
      p.disconnectedCallback = function () { setTimeout(() => { if (!this.isConnected) orig.call(this); }, 1500); };
      p.__classKeep = true;
    }
    return def(name, cls, opts);
  };
}
let loading = null;
/** Ruffle'ı bir kez yükler. Hata: Türkçe, ne yapılacağıyla. */
export function loadRuffle(base = RUFFLE_BASE, timeout = 120000) {
  if (window.RufflePlayer?.newest?.()) return Promise.resolve(window.RufflePlayer);
  if (loading) return loading;
  keepAlive();
  window.RufflePlayer = window.RufflePlayer || {};
  window.RufflePlayer.config = { ...CONFIG, ...(window.RufflePlayer.config || {}), publicPath: base };
  loading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = base + 'ruffle.js'; s.crossOrigin = 'anonymous'; s.async = true;
    const fail = (e) => { clearTimeout(to); s.remove(); loading = null; rej(e); };
    const to = setTimeout(() => fail(new Error('indirme çok uzun sürdü')), timeout);
    s.onload = () => { clearTimeout(to); if (window.RufflePlayer?.newest?.()) res(window.RufflePlayer); else fail(new Error('oynatıcı başlatılamadı')); };
    s.onerror = () => fail(new Error('indirilemedi (internet yok ya da adres engellenmiş)'));
    document.head.append(s);
  });
  return loading;
}

const el = (...a) => X.el(...a);
const say = (t) => { if (t) X.userSaid(t); };

/** Sohbet komutundan Flash kartı: intent = { kind: 'open' | 'url' | 'play' | 'help', url }, extra = { file, name, fromAtt } */
export function flashCard(ctx, intent, said = '', extra = null) {
  X = ctx;
  if (intent.kind !== 'play') say(said);
  const card = X.stepCard({ title: 'Flash oynatıcı', via: VIA, cls: 'ccFlash' });
  const F = { card, player: null, name: '', info: null, vol: 1, fromAtt: !!extra?.fromAtt, url: '' };
  if (intent.kind === 'help') { card.end(helpText()); return card; }
  if (intent.kind === 'url') { playUrl(F, intent.url); return card; }
  if (intent.kind === 'play' && extra?.file) { playBlob(F, extra.file, extra.name || extra.file.name || 'flash.swf'); return card; }
  askSource(F);
  return card;
}

function helpText() {
  return [`**Flash oynatıcı** · eski Flash (.swf) oyunlarını ve animasyonlarını sohbette oynatır.`,
    `- Nasıl: + ile bir .swf dosyası ekleyip gönder ya da \`flash oynat\` yaz. Adresi biliyorsan \`flash oynat https://…/oyun.swf\`.`,
    `- Oynarken: \`duraklat\`, \`devam\`, \`sesi kapat\`, \`sesi aç\`, \`tam ekran\`, \`baştan başlat\`, \`kapat\` yazabilir ya da düğmelere dokunabilirsin.`,
    `- Oynatıcı: Ruffle ${RUFFLE_VER} (açık kaynak). İlk kullanımda yaklaşık ${RUFFLE_MB} MB bir kez indirilir.`,
    `- Uyumluluk: eski (ActionScript 1/2) içerik genellikle sorunsuz çalışır; ActionScript 3 oyunlarının çoğu çalışır, bazılarında eksik özellik olabilir.`,
    `- Güvenlik: Flash içeriği bu sayfadaki verilerine erişemez ve seni başka bir adrese götüremez.`].join('\n');
}

function askSource(F, note = '') {
  const { card } = F;
  card.ask({
    title: 'Hangi Flash dosyasını oynatayım?', short: 'Dosya',
    opts: [
      { label: 'Dosya seç (.swf)', sub: 'bilgisayarından ya da telefonundan', rec: true, say: ['dosya', 'dosya sec', 'sec', 'bilgisayar', 'telefon', 'galeri'], run: () => pickFile(F) },
      { label: 'Adres yaz', sub: '.swf ile biten bir internet adresi', say: ['adres', 'link', 'baglanti', 'url', 'internet', 'adres yaz'], run: () => askUrl(F) },
    ],
    free: (t) => { const u = swfUrlOf(t); return u ? playUrl(F, u) : false; },
    tip: 'İpucu: + ile .swf ekleyip gönderirsen de hemen oynar.',
  });
  if (note) card.note(note);
}
function pickFile(F) {
  const { card } = F;
  /* dosya penceresi yalnız dokunma / tıklamayla açılır (tarayıcı kuralı); yazarak seçilince bu söylenir */
  if (navigator.userActivation && !navigator.userActivation.isActive) { card.chose(''); askSource(F, 'Dosya penceresi yalnız dokununca açılır: “Dosya seç”e dokun ya da + ile .swf ekleyip gönder.'); return; }
  const inp = el('input', { type: 'file', accept: '.swf,application/x-shockwave-flash', hidden: true });
  inp.onchange = () => { const f = inp.files?.[0]; inp.remove(); if (!f) return; card.chose(f.name); X.userFile?.('', f, card.m); playBlob(F, f, f.name); };
  document.body.append(inp); inp.click();
  card.note('Dosya penceresi açıldı; bir .swf seç.');
}
function askUrl(F, note = '') {
  const { card } = F;
  card.ask({
    title: 'SWF dosyasının adresini yaz', short: 'Adres', opts: [],
    free: (t) => {
      const u = swfUrlOf(t);
      if (u) return playUrl(F, u);
      if (/:\/\/|www\.|\.swf\b/i.test(t)) { card.note('Bu tam bir adres değil: https:// ile başlayan adresi yaz.'); return true; }
      return false; /* adres değil: yazı sohbete gider, soru bekler */
    },
    tip: 'Örnek: https://site.com/oyunlar/oyun.swf',
  });
  if (note) card.note(note);
}

async function playUrl(F, url) {
  const { card } = F; F.url = url;
  card.chose(url.length > 60 ? url.slice(0, 57) + '…' : url);
  card.busy('Dosya indiriliyor…');
  let blob;
  try {
    const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!r.ok) throw Object.assign(new Error(`site ${r.status} döndü`), { http: r.status });
    const n = +r.headers.get('content-length') || 0; if (n > MAX) throw new Error('dosya 200 MB’tan büyük');
    blob = await r.blob();
  } catch (e) {
    card.chose('');
    const why = e?.http ? `Site dosyayı vermedi (${e.http === 404 ? 'bulunamadı, 404' : 'hata ' + e.http}).` : e?.message?.includes('200 MB') ? 'Dosya 200 MB’tan büyük.' : 'Dosya alınamadı: adres yanlış olabilir ya da site başka sitelerin dosyayı okumasına izin vermiyor (CORS).';
    askSource(F, `${why} Dosyayı bilgisayarına indirip + ile sohbete ekleyebilirsin.`);
    return true;
  }
  await playBlob(F, blob, swfNameOf(url), { base: url.replace(/[^/]*$/, '') });
  return true;
}

async function playBlob(F, blob, name, { base } = {}) {
  const { card } = F; F.name = name;
  if (blob.size > MAX) { card.end(`**${name}** oynatılmadı · dosya 200 MB’tan büyük.`); return; }
  const u8 = new Uint8Array(await blob.arrayBuffer());
  if (!isSwf(u8)) { card.chose(''); askSource(F, `“${name}” bir Flash (SWF) dosyası değil (ilk baytları FWS / CWS / ZWS değil).`); return; }
  F.info = await swfInfo(u8).catch(() => null);
  card.busy(`Flash oynatıcı hazırlanıyor… İlk seferde yaklaşık ${RUFFLE_MB} MB indirilir.`);
  try { await loadRuffle(); } catch (e) {
    card.busy('');
    card.ask({
      title: 'Flash oynatıcı indirilemedi', short: 'Oynatıcı',
      opts: [{ label: 'Tekrar dene', rec: true, say: ['tekrar', 'tekrar dene', 'yeniden'], run: () => { card.chose(''); return playBlob(F, blob, name, { base }); } },
        { label: 'Kapat', say: ['kapat', 'vazgec'], run: () => card.end(`**${name}** oynatılamadı · oynatıcı indirilemedi.`) }],
      cancel: false, tip: `Sebep: ${e?.message || e}. İnternet bağlantını kontrol et; bir kez indikten sonra internetsiz de açılır.`,
    });
    return;
  }
  const pl = window.RufflePlayer.newest().createPlayer();
  pl.className = 'flPlayer'; F.player = pl;
  const w = F.info?.width || 550, h = F.info?.height || 400;
  const stage = el('div', { className: 'flStage' }, pl); stage.style.aspectRatio = `${w} / ${h}`;
  F.stage = stage; F.line = el('small', { className: 'flInfo', textContent: infoLine(F.info) || 'SWF' });
  const meta = new Promise((res) => pl.addEventListener('loadedmetadata', () => res(true), { once: true }));
  controls(F); /* oynatıcı önce sayfaya girer; Ruffle ancak sayfadaki oynatıcıya yükler */
  card.busy('Açılıyor…');
  try {
    await pl.ruffle().load({ data: u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength), swfFileName: name, ...(base ? { base } : {}) });
  } catch (e) { card.busy(''); card.note('Ruffle bu dosyayı açamadı: ' + (e?.message || e)); return; }
  const ok = await Promise.race([meta, new Promise((r) => setTimeout(() => r(false), 20000))]);
  card.busy('');
  if (!ok) { card.note('Dosya yüklenmedi (Ruffle 20 saniyede açamadı). Dosya bozuk ya da desteklenmeyen bir içerik olabilir.'); return; }
  const md = pl.ruffle().metadata || {};
  if (!F.info?.width && md.width) { F.info = { ...(F.info || {}), width: md.width, height: md.height, fps: F.info?.fps || md.frameRate, frames: F.info?.frames || md.numFrames, as3: F.info?.as3 ?? md.isActionScript3 }; stage.style.aspectRatio = `${md.width} / ${md.height}`; }
  F.line.textContent = infoLine(F.info);
  controls(F);
  X.toast?.(`Oynatılıyor: ${name}`);
}

/** Oynatma kartı: oynatıcı + bilgi satırı + seçenekler. Her işlemden sonra seçenekler güncellenir (✓ satırı eklenmez). */
function controls(F) {
  const { card, player: pl } = F; if (!pl || !card.alive()) return;
  const r = pl.ruffle(); const playing = r.isPlaying !== false; const muted = !(r.volume > 0);
  const again = () => { card.chose(''); controls(F); };
  card.addClass('flPlaying');
  card.ask({
    title: `Oynatılıyor: ${F.name}`, short: 'Flash', body: [F.stage, F.line], cancel: false,
    opts: [
      playing ? { label: 'Duraklat', say: ['duraklat', 'durdur', 'beklet', 'pause', 'dur'], run: () => { r.suspend(); again(); } }
        : { label: 'Devam et', say: ['devam', 'devam et', 'oynat', 'baslat', 'play', 'surdur'], run: () => { r.resume(); again(); } },
      muted ? { label: 'Sesi aç', say: ['sesi ac', 'ses ac', 'sesli', 'ses'], run: () => { r.volume = F.vol || 1; again(); } }
        : { label: 'Sesi kapat', say: ['sesi kapat', 'ses kapat', 'sessiz', 'sustur', 'sesi kis'], run: () => { F.vol = r.volume || 1; r.volume = 0; again(); } },
      { label: 'Tam ekran', sub: r.fullscreenEnabled ? 'çıkmak için Esc' : 'bu tarayıcıda kapalı', disabled: !r.fullscreenEnabled, say: ['tam ekran', 'buyut', 'fullscreen', 'tamekran'], run: () => { r.requestFullscreen(); again(); } },
      { label: 'Baştan başlat', say: ['bastan', 'bastan baslat', 'yeniden baslat', 'yeniden', 'tekrar', 'reset'], run: async () => { await r.reload(); again(); } },
      { label: 'Kapat', say: ['kapat', 'bitir', 'cik', 'kapa', 'flash kapat'], run: () => close(F) },
    ],
    tip: `Klavyeyle oynamak için önce oyuna dokun (tıkla). ${compatNote(F.info)} Oynatıcı: Ruffle ${RUFFLE_VER}.`,
  });
}
function close(F) {
  const { card, player: pl } = F;
  try { pl?.remove(); } catch {}
  F.player = null;
  card.chose('');
  card.end([`**Flash oynatıcı kapandı** · ${F.name}`, infoLine(F.info),
    F.url ? `Yeniden oynatmak için: \`flash oynat ${F.url}\`` : 'Yeniden oynatmak için sohbetteki .swf ekine dokun ya da `flash oynat` yaz.'].filter(Boolean).join('\n\n'));
}
