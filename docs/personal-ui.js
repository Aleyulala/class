/* Kişiselleştirme, fotoğraf gizliliği ve yeni cihaza geçiş — sohbet kartları (adım adım). app.js yazılanı personal.js (personalIntent)
   ve exif.js (mediaIntent) ile ayırır, bu modülü yükler. Her sonuç dürüst: tarayıcının yapamadığı şey "yapılamaz" diye yazılır.
     "kısayol ekle" · "kısayollarım" · "sabah kısayolunu sil" · "kilit ekranı widget"
     "rozet stili" · "rozeti emoji yap" · "rozeti dene" · "titreşim profili" · "titreşimi dene"
     "yeni cihaza geç" · "konum gizliliği aç/kapat" · (fotoğraf ekliyken) "konum bilgisini göster / sil" */
import { shortcutAdd, shortcutDel, shortcutFind, BADGE_STYLES, VIBES, vibeMs, migrateSteps } from './personal.js';
import { exifInfo, stripMeta, hasPersonal } from './exif.js';

let X = null; /* app.js bağlamı: stepCard, userSaid, classSay, el, toast, CFG, saveCfg, shortcuts{list,save}, runCmd, badge{apply,test,support}, vibe(pattern), migrateState, downloadBackup, chatFiles, pendingImages */
const VIA = 'Kişiselleştirme';
const fmtKb = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString('tr', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const say = (text, via = VIA) => X.classSay(text, via);

export function personalCard(ctx, intent, said) {
  X = ctx;
  if (said) X.userSaid(said);
  const k = intent.kind;
  if (k === 'sc-add') return shortcutCard(intent);
  if (k === 'sc-list') return shortcutList();
  if (k === 'sc-del') return shortcutDelete(intent.name);
  if (k === 'home') return homeText();
  if (k === 'badge') return badgeCard(intent);
  if (k === 'vibe') return vibeCard(intent);
  if (k === 'migrate') return migrateCard();
  return null;
}
export function mediaCard(ctx, intent, said) {
  X = ctx;
  if (said) X.userSaid(said);
  if (intent.kind === 'privacy') return privacyCard(intent.on);
  if (intent.kind === 'meta') return metaCard(intent.mode);
  return null;
}

/* ---------- kısayollar ---------- */
async function shortcutCard({ name = '', cmd = '' }) {
  const list = await X.shortcuts.list();
  const save = async (n, c) => {
    const next = shortcutAdd(list, n, c);
    await X.shortcuts.save(next);
    return `**Kısayol hazır:** “${n}” yazınca → \`${c}\` çalışır.\n\nHepsini görmek için: \`kısayollarım\` · silmek için: \`${n} kısayolunu sil\``;
  };
  if (name && cmd) {
    try { say(await save(name, cmd)); } catch (e) { say('Kısayol eklenemedi: ' + e.message); }
    return;
  }
  const card = X.stepCard({ title: 'Kısayol ekle', via: VIA, cls: 'ccPers' });
  const SUG = [
    { label: 'cihaz yöneticisi', sub: 'bellek, ekran kartı, açık modeller' },
    { label: 'ajanlarım', sub: 'mini görev ajanların' },
    { label: 'belleği temizle', sub: 'boşta kalan modelleri boşalt' },
  ];
  const askCmd = (n) => card.ask({ title: `“${n}” yazınca hangi komut çalışsın?`, short: 'Komut', opts: SUG.map((x) => ({ label: x.label, sub: x.sub, run: () => done(n, x.label) })),
    free: (t) => { if (t.trim().length < 2) return false; card.chose(t.trim()); done(n, t.trim()); return true; },
    tip: 'Sohbete yazdığın herhangi bir komutu ya da soruyu yazabilirsin; ör. “kaynaklarımı 5 maddede özetle”.' });
  const done = async (n, c) => { try { card.end(await save(n, c)); } catch (e) { card.note(e.message); } };
  if (name) { askCmd(name); return; }
  card.ask({ title: 'Kısayolun adı ne olsun? Kısa bir kelime yaz.', short: 'Ad', opts: [],
    free: (t) => {
      const n = t.trim();
      if (n.length < 2 || n.length > 30 || !/\p{L}/u.test(n)) { card.note('Ad 2–30 karakter olsun ve en az bir harf içersin.'); return true; }
      try { shortcutAdd([], n, 'deneme komutu'); } catch (e) { card.note(e.message); return true; }
      card.chose(n); askCmd(n); return true;
    },
    tip: 'Ör. “sabah”, “rapor”, “temizle”. Sonra yalnız bu kelimeyi yazman yeter.' });
}
async function shortcutList() {
  const list = await X.shortcuts.list();
  if (!list.length) { say('Henüz kısayol yok.\n\nEklemek için: `kısayol ekle` ya da tek seferde `kısayol ekle: sabah = cihaz yöneticisi`'); return; }
  const card = X.stepCard({ title: 'Kısayolların', via: VIA, cls: 'ccPers' });
  const main = (xs) => card.ask({ title: `${xs.length} kısayol. Hangisini kullanalım?`, short: 'Kısayol',
    opts: xs.map((x) => ({ label: x.name, sub: `→ ${x.cmd}`, run: () => menu(x) })),
    tip: 'Kısayolu çalıştırmak için adını yazman yeter. Yenisini eklemek için: “kısayol ekle”.',
    cancel: { label: 'Kapat', run: () => card.end(`${xs.length} kısayol.\n\n${xs.map((x) => `- **${x.name}** → \`${x.cmd}\``).join('\n')}`) } });
  const menu = (x) => card.ask({ title: `“${x.name}” kısayolu`, short: x.name, quote: x.cmd, opts: [
    { label: 'Şimdi çalıştır', say: ['calistir', 'yap'], run: () => { card.end(`“${x.name}” çalıştırıldı → ${x.cmd}`); X.runCmd(x.cmd); } },
    { label: 'Sil', say: ['sil'], run: async () => { const next = shortcutDel(await X.shortcuts.list(), x.name); await X.shortcuts.save(next); if (next.length) { main(next); card.note(`“${x.name}” silindi.`); } else card.end(`“${x.name}” silindi. Başka kısayol kalmadı.`); } },
    { label: 'Geri', say: ['geri'], run: async () => { card.chose(''); main(await X.shortcuts.list()); } },
  ] });
  main(list);
}
async function shortcutDelete(name) {
  const list = await X.shortcuts.list();
  const hit = name ? shortcutFind(list, name) : null;
  if (!hit) { if (list.length) { shortcutList(); return; } say(name ? `“${name}” adında bir kısayol yok.` : 'Silinecek kısayol yok.'); return; }
  await X.shortcuts.save(shortcutDel(list, hit.name));
  say(`“${hit.name}” kısayolu silindi.\n\nGeri eklemek istersen: \`kısayol ekle: ${hit.name} = ${hit.cmd}\``);
}
function homeText() {
  say([
    '**Ana ekran ve kilit ekranı**',
    '- **Kilit ekranı widget’ı yapılamaz:** Class bir web uygulaması; Android ve iPhone, web uygulamalarının kilit ekranına ya da ana ekrana widget koymasına izin vermez.',
    '- **Ana ekrana ekleyebilirsin:** Android Chrome → menü → “Ana ekrana ekle” · iPhone Safari → Paylaş → “Ana Ekrana Ekle” · bilgisayarda Chrome/Edge adres çubuğundaki “Yükle” simgesi. Class o zaman ayrı bir uygulama gibi açılır.',
    '- **Sohbet kısayolları:** kısa bir kelimeye uzun bir komut bağla: `kısayol ekle: sabah = cihaz yöneticisi`. Sonra yalnız “sabah” yazman yeter.',
    '- **Rozet ve titreşim:** uygulama arka plandayken biten cevaplar simgede (destekleyen tarayıcıda) ve sekme başlığında sayılır: `rozet stili` · uzun bir iş bitince telefon titreyebilir: `titreşim profili`.',
  ].join('\n'));
}

/* ---------- rozet ---------- */
function supportText() {
  const s = X.badge.support();
  return s.app ? 'Bu tarayıcı uygulama simgesi rozetini destekliyor; rozet Class ana ekrana ya da masaüstüne yüklüyse simgede görünür, ayrıca sekme başlığında.'
    : 'Bu tarayıcı uygulama simgesi rozetini desteklemiyor (ör. Firefox, bazı telefonlar); rozet yalnız sekme başlığında görünür.';
}
async function badgeTest() {
  const r = await X.badge.test(3);
  return [`**Rozet denendi:** sekme başlığı 5 saniye “${r.title.trim() || '(stil kapalı)'}” ile başladı.`,
    r.app === 'ok' ? 'Simge rozeti isteği tarayıcıya iletildi ve kabul edildi. Simgede gerçekten göründüğünü buradan göremem; uygulama simgesine bak.'
      : r.app === 'none' ? 'Simge rozeti: bu tarayıcıda yok.' : r.app === 'emoji' ? 'Emoji stili simgeye gönderilmez (simge rozeti emoji gösteremez); yalnız sekme başlığında görünür.' : r.app === 'off' ? 'Stil “Kapalı” olduğu için simgeye bir şey gönderilmedi.' : `Simge rozeti reddedildi: ${r.app}.`].join('\n\n');
}
function badgeCard({ set = '', test = false }) {
  if (test) { badgeTest().then((t) => say(t)); return; }
  if (set) {
    X.CFG.badge = set; X.saveCfg(); X.badge.apply();
    say(`**Rozet stili: ${BADGE_STYLES[set].label}** — ${BADGE_STYLES[set].sub}.\n\nUygulama arka plandayken biten cevaplar sayılır; Class’a dönünce sıfırlanır. ${supportText()}`);
    return;
  }
  const card = X.stepCard({ title: 'Rozet stili', via: VIA, cls: 'ccPers' });
  const cur = X.CFG.badge || 'number';
  const pick = () => card.ask({ title: 'Arka planda biten cevaplar nasıl gösterilsin?', short: 'Rozet', who: supportText(),
    opts: Object.values(BADGE_STYLES).map((b) => ({ label: b.label, sub: b.sub, on: b.id === cur, say: [b.id === 'number' ? 'sayi' : b.id === 'dot' ? 'nokta' : b.id === 'off' ? 'kapali' : 'emoji'],
      run: () => { X.CFG.badge = b.id; X.saveCfg(); X.badge.apply(); afterPick(b); } })),
    tip: 'Simge rozeti yalnız sayı ya da nokta gösterebilir; emoji yalnız sekme başlığında görünür.' });
  const afterPick = (b) => card.ask({ title: `${b.label} seçildi. Denemek ister misin?`, short: 'Deneme', opts: [
    { label: 'Dene', rec: b.id !== 'off', sub: 'sekme başlığında ve (destek varsa) simgede 5 saniye “3” gösterir', say: ['evet', 'dene'], run: async () => card.end(await badgeTest()) },
    { label: 'Gerek yok', say: ['hayir', 'gerek yok'], run: () => card.end(`Rozet stili: ${b.label}.`) },
  ], cancel: false });
  pick();
}

/* ---------- titreşim ---------- */
const vibeOk = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
const NOVIBE = 'Bu tarayıcı titreşimi desteklemiyor (iPhone Safari ve bilgisayarlar). Android’de Chrome ile çalışır.';
function vibeCard({ set = '', test = false }) {
  if (set && !test) {
    X.CFG.vibe = set; X.saveCfg();
    const p = VIBES[set];
    const sent = set !== 'off' && vibeOk() ? X.vibe(p.pattern) : false;
    say(`**Titreşim: ${p.label}.** ${set === 'off' ? 'Uzun işler bitince titreşim olmaz.' : `10 saniyeden uzun bir iş bitince telefon böyle titrer (${vibeMs(p.pattern)} ms).`}\n\n${!vibeOk() ? NOVIBE : set === 'off' ? '' : sent ? 'Şimdi bir kez denendi: tarayıcı isteği kabul etti. Hissetmediysen telefon sessiz ya da “rahatsız etme” kipinde olabilir.' : 'Tarayıcı denemeyi reddetti (sayfaya önce dokunmak gerekebilir).'}`);
    return;
  }
  if (!vibeOk()) { say(`**Titreşim denenemedi.** ${NOVIBE}`); return; }
  const card = X.stepCard({ title: 'Titreşim profili', via: VIA, cls: 'ccPers' });
  const cur = X.CFG.vibe || 'off';
  const pick = () => card.ask({ title: 'Hangi titreşimi deneyelim? Seçince telefon bir kez titrer.', short: 'Deneme',
    opts: Object.values(VIBES).filter((v) => v.id !== 'off').map((v) => ({ label: v.label, sub: `${vibeMs(v.pattern)} ms · ${v.pattern.join('-')}`, on: v.id === cur,
      run: () => { const ok = X.vibe(v.pattern); felt(v, ok); } })).concat([{ label: 'Kapalı', sub: 'uzun işler bitince titreme', on: cur === 'off', say: ['kapali', 'kapat'], run: () => { X.CFG.vibe = 'off'; X.saveCfg(); card.end('Titreşim kapalı.'); } }]),
    tip: 'Uzun bir iş (10 saniyeden uzun) bitince seçtiğin titreşim çalar.' });
  const felt = (v, ok) => card.ask({ title: ok ? `“${v.label}” gönderildi (${vibeMs(v.pattern)} ms). Hissettin mi, bunu kullanayım mı?` : `Tarayıcı “${v.label}” titreşimini reddetti.`, short: v.label,
    opts: [
      { label: 'Evet, bunu kullan', rec: ok, say: ['evet', 'kullan', 'tamam'], run: () => { X.CFG.vibe = v.id; X.saveCfg(); card.end(`**Titreşim: ${v.label}.** 10 saniyeden uzun bir iş bitince böyle titrer.`); } },
      { label: 'Başka birini dene', say: ['baska', 'diger'], run: () => { card.chose(''); pick(); } },
      { label: 'Hissetmedim', say: ['hissetmedim', 'olmadi'], run: () => card.end('**Titreşim hissedilmedi.** Tarayıcı isteği kabul etti ama motorun çalıştığını buradan doğrulayamam. Telefon sessiz ya da “rahatsız etme” kipinde olabilir; bazı telefonlarda dokunma titreşimi ayarlardan kapalıdır.') },
    ], cancel: false });
  pick();
}

/* ---------- yeni cihaza geçiş ---------- */
async function migrateCard() {
  const card = X.stepCard({ title: 'Yeni cihaza geçiş', via: VIA, cls: 'ccPers' });
  card.busy('Bu cihazdaki veriler sayılıyor…');
  let st; try { st = await X.migrateState(); } catch (e) { card.note('Veriler sayılamadı: ' + (e?.message || e)); return; }
  const steps = migrateSteps(st);
  const done = [];
  const next = (i) => {
    if (i >= steps.length) { card.end(`**Geçiş listesi tamam.**\n\n${steps.map((s, k) => `${k + 1}. ${done[k] ? '✓' : '○'} **${s.title}** — ${s.text}`).join('\n')}`); return; }
    const s = steps[i];
    if (s.id === 'backup') {
      card.ask({ title: `1/${steps.length} · ${s.title}`, short: s.title, body: X.el('p', { className: 'ccBody', textContent: s.text }), opts: [
        { label: 'Yedeği indir', rec: !s.empty, sub: 'class-yedek-<tarih>.json (API anahtarları içinde değil)', say: ['indir', 'evet'], run: async () => { const r = await X.downloadBackup(); done[i] = true; card.chose(`indirildi (${fmtKb(r.bytes)})`); next(i + 1); } },
        { label: 'Atla', sub: s.empty ? 'taşınacak defter yok' : 'yedeği sonra Ayarlar → Veri ve yedek’ten de indirebilirsin', say: ['atla', 'sonra'], run: () => next(i + 1) },
      ] });
      return;
    }
    card.ask({ title: `${i + 1}/${steps.length} · ${s.title}`, short: s.title, body: X.el('p', { className: 'ccBody', textContent: s.text }),
      opts: [{ label: i === steps.length - 1 ? 'Bitti' : 'Anladım, sonraki', rec: true, say: ['tamam', 'anladim', 'sonraki', 'devam', 'bitti'], run: () => { done[i] = true; next(i + 1); } }] });
  };
  next(0);
}

/* ---------- fotoğraf gizliliği ---------- */
function privacyCard(on) {
  const cur = X.CFG.privacy?.geo !== false;
  const apply = (v) => { X.CFG.privacy = { ...(X.CFG.privacy || {}), geo: v }; X.saveCfg(); };
  const text = (v) => v ? '**Fotoğraf gizliliği açık.** Sohbete eklediğin JPEG, PNG ve WEBP fotoğraflarından konum (GPS), cihaz ve tarih bilgisi modele ya da başka bir yere gitmeden önce silinir; fotoğrafın kendisi yeniden kodlanmaz (kalite değişmez), yönü korunur. Silme tarayıcında yapılır.'
    : '**Fotoğraf gizliliği kapalı.** Eklediğin fotoğraflar olduğu gibi kullanılır; içlerindeki konum ve cihaz bilgisi de gider. Açmak için: `konum gizliliğini aç`';
  if (on === true || on === false) { apply(on); say(text(on)); return; }
  const card = X.stepCard({ title: 'Fotoğraf gizliliği', via: VIA, cls: 'ccPers' });
  card.ask({ title: `Fotoğraflardaki konum ve cihaz bilgisi silinsin mi? (şu an ${cur ? 'açık' : 'kapalı'})`, short: 'Gizlilik', opts: [
    { label: 'Açık — sil', on: cur, rec: true, sub: 'konum, cihaz, tarih silinir; görüntü aynı kalır', say: ['ac', 'acik', 'sil', 'evet'], run: () => { apply(true); card.end(text(true)); } },
    { label: 'Kapalı — olduğu gibi', on: !cur, sub: 'fotoğraf olduğu gibi kullanılır', say: ['kapat', 'kapali', 'hayir'], run: () => { apply(false); card.end(text(false)); } },
  ] });
}
async function metaCard(mode) {
  const imgs = X.pendingImages();
  if (!imgs.length) { say('Önce bir fotoğraf ekle (ataç), sonra “konum bilgisini göster” ya da “konum bilgisini sil” yaz.'); return; }
  const rows = [], outs = [];
  for (const p of imgs) {
    const src = p.orig || p.file;
    let u8; try { u8 = new Uint8Array(await src.arrayBuffer()); } catch { rows.push(`**${p.name}:** okunamadı.`); continue; }
    if (mode === 'show') {
      const info = exifInfo(u8);
      if (!info?.length) { rows.push(`**${p.name}:** içinde EXIF bilgisi yok${p.orig ? '' : ' (gizlilik açıksa eklerken silinmiş olabilir)'}.`); continue; }
      rows.push(`**${p.name}** (${hasPersonal(info) ? 'kişisel bilgi var' : 'kişisel bilgi yok'})\n${info.map(([k, v, pers]) => `- ${pers ? '⚠ ' : ''}${k}: ${v}`).join('\n')}`);
    } else {
      let r = null; try { r = stripMeta(u8); } catch (e) { rows.push(`**${p.name}:** silinemedi (${e?.message || e}).`); continue; }
      if (!r) { rows.push(`**${p.name}:** bu biçimde (yalnız JPEG, PNG, WEBP) silinemiyor.`); continue; }
      const name = p.name.replace(/(\.[^.]+)?$/, (x) => `-temiz${x || '.jpg'}`);
      outs.push({ name, blob: new File([r.blob], name, { type: r.blob.type || src.type }), size: r.blob.size });
      rows.push(`**${p.name}:** ${r.how} (${fmtKb(src.size)} → ${fmtKb(r.blob.size)}).`);
    }
  }
  const privOn = X.CFG.privacy?.geo !== false;
  if (mode === 'show') say(`**Fotoğraf bilgisi**\n\n${rows.join('\n\n')}\n\n${privOn ? '_Fotoğraf gizliliği açık: bu bilgiler modele gitmeden silinir._' : '_Fotoğraf gizliliği kapalı: bu bilgiler fotoğrafla birlikte gider. Açmak için: `konum gizliliğini aç`_'}`);
  else {
    say(`**Konum ve cihaz bilgisi silindi**\n\n${rows.join('\n\n')}\n\nTemiz kopya aşağıda; indirip paylaşabilirsin. Görüntü yeniden kodlanmadı.`);
    if (outs.length) await X.chatFiles('Temiz fotoğraf', outs, VIA);
    X.consumeImages();
  }
}
