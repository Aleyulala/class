/* Cihaz yöneticisi, mini görev ajanları, fotoğraf bilgisi (EXIF) ve kişiselleştirme: saf modüller */
import test from 'node:test';
import assert from 'node:assert/strict';
import { devIntent, memProfile, autoProfileId, planCleanup, memTotals, fmtMb, agoText, groupCacheUrls, MEM_PROFILES } from '../docs/devmgr.js';
import { miniIntent, findAgentCall, cleanName, suggestName, pickSources, allowedSources, permText, agentMessages, parseMail, parsePlan, splitFallback, runLimited, reservedName, mergeMessages } from '../docs/miniagents.js';
import { exifInfo, exifGps, exifOrientation, stripMeta, mediaIntent, hasPersonal, orientationApp1 } from '../docs/exif.js';
import { personalIntent, shortcutAdd, shortcutDel, shortcutFind, badgeView, VIBES, vibeId, migrateSteps, safeSettings } from '../docs/personal.js';

/* ---------- cihaz yöneticisi ---------- */
test('devIntent: durum, temizlik, profil, otomatik, modeller', () => {
  for (const t of ['cihaz yöneticisi', 'Cihazım', 'npu', 'GPU', 'ram', 'bellek durumu', 'RAM kullanımı', 'gpu yöneticisi', 'NPU Manager', 'npu var mı', 'ekran kartım var mı', 'npu/gpu/ram'])
    assert.equal(devIntent(t)?.kind, 'status', t);
  assert.equal(devIntent('npu durumu').focus, 'npu');
  assert.equal(devIntent('ekran kartı durumu').focus, 'gpu');
  for (const t of ['belleği temizle', 'RAM temizle', "ram'i boşalt", 'boşta kalan modelleri boşalt', 'modelleri bellekten boşalt', 'kullanılmayan modelleri kapat'])
    assert.equal(devIntent(t)?.kind, 'clean', t);
  assert.deepEqual(devIntent('bellek profili'), { kind: 'profile', set: '' });
  assert.deepEqual(devIntent('bellek profili 6 gb yap'), { kind: 'profile', set: '6' });
  assert.deepEqual(devIntent('4 GB profiline geç'), { kind: 'profile', set: '4' });
  assert.deepEqual(devIntent("bellek profilini 8 gb'ye ayarla"), { kind: 'profile', set: '8' });
  assert.deepEqual(devIntent('bellek profili otomatik'), { kind: 'profile', set: 'auto' });
  assert.deepEqual(devIntent('otomatik temizlemeyi kapat'), { kind: 'auto', on: false });
  assert.deepEqual(devIntent('otomatik bellek temizleme aç'), { kind: 'auto', on: true });
  assert.equal(devIntent('indirilen modeller')?.kind, 'models');
  assert.equal(devIntent('modeller ne kadar yer kaplıyor')?.kind, 'models');
  /* genel sorular modele gider */
  for (const t of ['RAM nedir?', 'GPU nasıl çalışır', 'bellek kartı önerir misin', 'cihaz', 'npu ile gpu farkı ne', 'hafızam', 'sistem durumu', 'donanımım']) assert.equal(devIntent(t), null, t);
});

test('bellek profili: cihaz belleğine göre otomatik, elle seçim', () => {
  assert.equal(autoProfileId(4, false), '4');
  assert.equal(autoProfileId(2, true), '4');
  assert.equal(autoProfileId(8, true), '6');
  assert.equal(autoProfileId(8, false), '8');
  assert.equal(autoProfileId(16, false), '8');
  assert.equal(autoProfileId(16, true), '6');
  assert.equal(autoProfileId(undefined, true), '4');
  assert.equal(autoProfileId(undefined, false), '8');
  const p = memProfile('6', 8, false); assert.equal(p.id, '6'); assert.equal(p.auto, false); assert.equal(p.budgetMb, 2048);
  const a = memProfile('auto', 4, true); assert.equal(a.id, '4'); assert.equal(a.auto, true);
  assert.ok(MEM_PROFILES[4].budgetMb < MEM_PROFILES[6].budgetMb && MEM_PROFILES[6].budgetMb < MEM_PROFILES[8].budgetMb);
});

test('planCleanup: meşgul model kalır, boşta yardımcı boşalır, bütçe aşılırsa en eskisi', () => {
  const now = 10 * 60000 * 6; const P = MEM_PROFILES[4]; /* 1,2 GB, 3 dk */
  const items = [
    { id: 'chat', name: 'Sohbet', loaded: true, pinned: true, mb: 900, lastUsed: now - 30000 },
    { id: 'mt', name: 'Çeviri', loaded: true, mb: 600, lastUsed: now - 4 * 60000 },
    { id: 'img', name: 'Görsel', loaded: true, busy: true, mb: 1500, lastUsed: now - 20 * 60000 },
    { id: 'off', name: 'Kapalı', loaded: false, mb: 999, lastUsed: 0 },
  ];
  const plan = planCleanup(items, P, now);
  assert.deepEqual(plan.map((x) => [x.id, x.why]), [['mt', 'boşta']]); /* görsel meşgul, sohbet az önce kullanıldı */
  /* bütçe: sohbet modeli 10 dk boşta + toplam 2400 > 1200 → sohbet de sınırdan boşalır */
  const old = items.map((x) => (x.id === 'chat' ? { ...x, lastUsed: now - 10 * 60000 } : x));
  assert.deepEqual(planCleanup(old, P, now).map((x) => [x.id, x.why]), [['mt', 'boşta'], ['chat', 'sınır']]);
  /* sabit model süreyi doldurmadıysa sınır yüzünden boşalmaz */
  const fresh = items.map((x) => (x.id === 'chat' ? { ...x, lastUsed: now - 2 * 60000 } : x));
  assert.deepEqual(planCleanup(fresh, P, now).map((x) => x.id), ['mt']);
  /* elle: yardımcılar; all: sohbet dahil; meşgul asla */
  assert.deepEqual(planCleanup(items, P, now, { force: true }).map((x) => x.id), ['mt']);
  assert.deepEqual(planCleanup(items, P, now, { force: true, all: true }).map((x) => x.id), ['chat', 'mt']);
  const t = memTotals(items, P); assert.equal(t.usedMb, 3000); assert.equal(t.over, true); assert.equal(t.pct, Math.round((3000 / P.budgetMb) * 100));
});

test('biçimler ve önbellek gruplama', () => {
  assert.equal(fmtMb(512), '512 MB');
  assert.equal(fmtMb(1536), '1,5 GB');
  assert.equal(agoText(10000), 'az önce');
  assert.equal(agoText(5 * 60000), '5 dk önce');
  assert.equal(agoText(3 * 3600000), '3 sa önce');
  const g = groupCacheUrls([
    'https://huggingface.co/Xenova/nllb-200-distilled-600M/resolve/main/config.json',
    'https://huggingface.co/Xenova/nllb-200-distilled-600M/resolve/main/onnx/encoder_model_quantized.onnx',
    'https://huggingface.co/onnx-community/Janus-Pro-1B-ONNX/resolve/main/config.json',
  ], { 'https://huggingface.co/Xenova/nllb-200-distilled-600M/resolve/main/onnx/encoder_model_quantized.onnx': 400 * 1048576, 'https://huggingface.co/onnx-community/Janus-Pro-1B-ONNX/resolve/main/config.json': 1000 });
  assert.equal(g.length, 2); assert.equal(g[0].key, 'Xenova/nllb-200-distilled-600M'); assert.equal(g[0].files, 2); assert.equal(g[0].hf, true);
});

/* ---------- mini görev ajanları ---------- */
const AG = [{ id: 'a1', name: 'Özetçi', task: 'Kaynakları 5 maddede özetle', src: ['s1'], out: 'chat' }, { id: 'a2', name: 'Haftalık Postacı', task: 'e-posta yaz', src: 'all', out: 'mail' }];
test('miniIntent: oluştur, listele, sil, izin, çağır, ekip işi', () => {
  assert.deepEqual(miniIntent('mini ajan oluştur'), { kind: 'create', task: '' });
  assert.deepEqual(miniIntent('Mini ajan oluştur: Haftalık özet çıkar.'), { kind: 'create', task: 'Haftalık özet çıkar' });
  assert.deepEqual(miniIntent('yeni görev ajanı yap'), { kind: 'create', task: '' });
  assert.deepEqual(miniIntent('toplantı notları için mini ajan oluştur'), { kind: 'create', task: 'toplantı notları' });
  assert.deepEqual(miniIntent('ajanlarım'), { kind: 'list' });
  assert.deepEqual(miniIntent('mini ajanları listele'), { kind: 'list' });
  const d = miniIntent('Özetçi ajanını sil', AG); assert.equal(d.kind, 'delete'); assert.equal(d.agent.id, 'a1');
  assert.deepEqual(miniIntent('mini ajan sil', AG), { kind: 'delete', agent: null, name: '' });
  assert.equal(miniIntent('özetçi izinleri', AG).agent.id, 'a1');
  assert.equal(miniIntent('ozetci izinlerini değiştir', AG).kind, 'perm');
  const r = miniIntent('@özetçi bu haftanın notlarını özetle', AG); assert.equal(r.kind, 'run'); assert.equal(r.agent.id, 'a1'); assert.equal(r.task, 'bu haftanın notlarını özetle');
  assert.equal(miniIntent('Haftalık Postacı: müdüre izin maili', AG).agent.id, 'a2');
  assert.equal(miniIntent('@Haftalık Postacı', AG).task, '');
  const tm = miniIntent('ekip işi: kaynakları özetle, 5 sınav sorusu hazırla ve e-posta taslağı yaz');
  assert.equal(tm.kind, 'team'); assert.equal(tm.task, 'kaynakları özetle, 5 sınav sorusu hazırla ve e-posta taslağı yaz');
  for (const t of ['Özetçiler nedir', 'ajan nedir', 'bir ajan gibi davran', 'izinler nelerdir', '@özetçimsi selam', 'özetçi bunu yap']) assert.equal(miniIntent(t, AG), null, t);
});
test('ad: temizleme, öneri, ayrılmış sözcükler', () => {
  assert.equal(cleanName('@özetçi'), 'Özetçi');
  assert.equal(cleanName('a'), '');
  assert.equal(cleanName('bir iki üç dört'), '');
  assert.equal(cleanName('“Mail Yazarı”'), 'Mail Yazarı');
  assert.equal(suggestName('Kaynakları özetle'), 'Özetçi');
  assert.equal(suggestName('Kaynakları özetle', ['Özetçi']), 'Özetçi 2');
  assert.equal(suggestName('müdüre e-posta yaz'), 'Postacı');
  assert.equal(suggestName('bir şey yap'), 'Yardımcı');
  assert.ok(reservedName('Çevir')); assert.ok(reservedName('not')); assert.ok(!reservedName('Özetçi'));
});
test('kaynak izni: seçim cevabı ve süzgeç (izinsiz kaynak modele gitmez)', () => {
  const S = [{ id: 's1', title: 'Biyoloji notları' }, { id: 's2', title: 'Kimya özeti' }, { id: 's3', title: 'Gizli günlük' }];
  assert.deepEqual(pickSources('1,2', S), { ids: ['s1', 's2'] });
  assert.deepEqual(pickSources('1 ve 3', S), { ids: ['s1', 's3'] });
  assert.deepEqual(pickSources('1-2', S), { ids: ['s1', 's2'] });
  assert.deepEqual(pickSources('hepsi', S), { all: true });
  assert.deepEqual(pickSources('hiçbiri', S), { none: true });
  assert.deepEqual(pickSources('kimya', S), { ids: ['s2'] });
  assert.equal(pickSources('9', S), null);
  assert.deepEqual(allowedSources({ src: ['s1', 'gone'] }, S).map((x) => x.id), ['s1']);
  assert.deepEqual(allowedSources({ src: 'all' }, S).map((x) => x.id), ['s1', 's2', 's3']);
  assert.deepEqual(allowedSources({ src: 'none' }, S), []);
  assert.match(permText({ src: ['s1'] }, S), /Biyoloji/);
  assert.match(permText({ src: ['gone'] }, S), /silinmiş/);
  const msgs = agentMessages(AG[0], 'özetle', [{ title: 'Biyoloji notları', text: 'hücre zarı' }]);
  assert.equal(msgs.length, 2); assert.match(msgs[0].content, /Özetçi/); assert.match(msgs[0].content, /hücre zarı/);
  assert.doesNotMatch(msgs[0].content, /Gizli günlük/);
  assert.match(agentMessages(AG[1], 'x', [], { mail: true })[0].content, /Konu:/);
});
test('e-posta taslağı ve alt görev planı ayrıştırma', () => {
  assert.deepEqual(parseMail('Konu: Toplantı\n\nMerhaba,\nyarın 10:00.'), { subject: 'Toplantı', body: 'Merhaba,\nyarın 10:00.' });
  assert.deepEqual(parseMail('**Konu:** Rapor\nMetin'), { subject: 'Rapor', body: 'Metin' });
  assert.deepEqual(parseMail('Konusuz metin'), { subject: '', body: 'Konusuz metin' });
  const j = parsePlan('İşte plan:\n```json\n[{"title":"Özet","task":"Kaynakları özetle"},{"title":"Sorular","task":"5 soru hazırla"}]\n```');
  assert.deepEqual(j.map((x) => x.title), ['Özet', 'Sorular']);
  assert.deepEqual(parsePlan('1. Özet: kaynakları özetle\n2. Sorular: 5 soru hazırla\n- e-posta taslağı yaz').map((x) => x.task), ['kaynakları özetle', '5 soru hazırla', 'e-posta taslağı yaz']);
  assert.deepEqual(parsePlan('["a", "kaynakları özetle", "kaynakları özetle"]').map((x) => x.task), ['kaynakları özetle']);
  assert.deepEqual(splitFallback('kaynakları özetle, 5 sınav sorusu hazırla ve e-posta taslağı yaz').map((x) => x.task), ['kaynakları özetle', '5 sınav sorusu hazırla', 'e-posta taslağı yaz']);
  assert.deepEqual(splitFallback('tek iş').map((x) => x.task), ['tek iş']);
  assert.match(mergeMessages('iş', [{ title: 'A', text: 'x' }])[1].content, /### 1\. A/);
});
test('runLimited: aynı anda en çok N iş, sıra korunur', async () => {
  let live = 0, peak = 0;
  const out = await runLimited([1, 2, 3, 4, 5], 2, async (x) => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 5)); live--; return x * 10; });
  assert.deepEqual(out, [10, 20, 30, 40, 50]); assert.equal(peak, 2);
  let p1 = 0, l1 = 0; await runLimited([1, 2, 3], 1, async () => { l1++; p1 = Math.max(p1, l1); await new Promise((r) => setTimeout(r, 2)); l1--; }); assert.equal(p1, 1);
});
/* ---------- fotoğraf bilgisi (EXIF) ---------- */
/** Küçük JPEG: SOI, APP0 (JFIF), APP1 (EXIF: yön, cihaz, GPS), DQT taklidi, SOS + veri, EOI */
function jpegWithExif({ orient = 6, gps = true } = {}) {
  const T = []; const w16 = (v) => T.push((v >> 8) & 255, v & 255); const w32 = (v) => { w16((v >>> 16) & 0xffff); w16(v & 0xffff); };
  /* TIFF (MM): IFD0 @8 → 3 giriş: Make(0x010f, ASCII "Acme\0" @ofs), Orientation, GPS IFD pointer */
  T.push(0x4d, 0x4d); w16(42); w32(8);
  const n0 = gps ? 3 : 2; const ifd0End = 8 + 2 + n0 * 12 + 4; const makeOfs = ifd0End; const gpsOfs = makeOfs + 6;
  w16(n0);
  w16(0x010f); w16(2); w32(5); w32(makeOfs);
  w16(0x0112); w16(3); w32(1); w16(orient); w16(0);
  if (gps) { w16(0x8825); w16(4); w32(1); w32(gpsOfs); }
  w32(0);
  T.push(...Buffer.from('Acme\0'), 0);
  if (gps) {
    /* GPS IFD: LatRef 'N', Lat (3 rasyonel), LonRef 'E', Lon (3 rasyonel) */
    const latOfs = gpsOfs + 2 + 4 * 12 + 4, lonOfs = latOfs + 24;
    w16(4);
    w16(1); w16(2); w32(2); T.push(0x4e, 0, 0, 0);
    w16(2); w16(5); w32(3); w32(latOfs);
    w16(3); w16(2); w32(2); T.push(0x45, 0, 0, 0);
    w16(4); w16(5); w32(3); w32(lonOfs);
    w32(0);
    for (const [a, b] of [[41, 1], [0, 1], [3600, 100], [29, 1], [0, 1], [0, 1]]) { w32(a); w32(b); }
  }
  const exif = [...Buffer.from('Exif\0\0'), ...T];
  const app0 = [0xff, 0xe0, 0, 16, ...Buffer.from('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const app1 = [0xff, 0xe1, ((exif.length + 2) >> 8) & 255, (exif.length + 2) & 255, ...exif];
  const dqt = [0xff, 0xdb, 0, 4, 0, 0];
  const sos = [0xff, 0xda, 0, 4, 1, 2, 0x11, 0x22, 0x33, 0xff, 0xd9];
  return new Uint8Array([0xff, 0xd8, ...app0, ...app1, dqt, sos].flat());
}
test('EXIF: konum, cihaz, yön okunur; silince konum gider, yön kalır, görüntü baytları aynı', async () => {
  const u8 = jpegWithExif();
  const rows = exifInfo(u8);
  assert.ok(rows.some((r) => r[0] === 'Konum' && r[1] === '41.01000, 29.00000'), JSON.stringify(rows));
  assert.ok(rows.some((r) => r[0] === 'Cihaz' && r[1] === 'Acme'));
  assert.ok(hasPersonal(rows));
  assert.deepEqual(exifGps(u8), { lat: 41.01, lon: 29 });
  assert.equal(exifOrientation(u8), 6);
  const r = stripMeta(u8); assert.equal(r.kind, 'jpeg'); assert.match(r.how, /yönü korundu/);
  const out = new Uint8Array(await r.blob.arrayBuffer());
  assert.equal(exifGps(out), null);
  assert.equal(exifOrientation(out), 6);
  assert.ok(!(exifInfo(out) || []).some((x) => x[0] === 'Cihaz'));
  assert.deepEqual([...out.subarray(2, 6)], [0xff, 0xe0, 0, 16], 'JFIF başta kalır');
  assert.deepEqual([...out.subarray(-11)], [0xff, 0xda, 0, 4, 1, 2, 0x11, 0x22, 0x33, 0xff, 0xd9], 'görüntü verisi değişmez');
  /* yön 1 ise yeni EXIF bloğu eklenmez */
  const plain = new Uint8Array(await stripMeta(jpegWithExif({ orient: 1, gps: false })).blob.arrayBuffer());
  assert.equal(exifInfo(plain), null);
  assert.equal(orientationApp1(3).length, 36);
});
test('PNG: metin ve eXIf blokları silinir', async () => {
  const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); Buffer.from(data).copy(b, 8); return b; };
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', Buffer.alloc(13)), chunk('tEXt', Buffer.from('Author\0Ali')), chunk('IDAT', Buffer.from([1, 2, 3])), chunk('IEND', Buffer.alloc(0))]);
  const r = stripMeta(new Uint8Array(png)); assert.equal(r.kind, 'png');
  const out = Buffer.from(await r.blob.arrayBuffer());
  assert.ok(!out.includes('tEXt')); assert.ok(out.includes('IDAT'));
  assert.equal(stripMeta(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])), null);
});
test('mediaIntent: ekli fotoğrafla göster/sil, eksiz gizlilik anahtarı', () => {
  assert.deepEqual(mediaIntent('konum bilgisini sil', { hasImage: true }), { kind: 'meta', mode: 'strip' });
  assert.deepEqual(mediaIntent('Fotoğraftaki konumu sil', { hasImage: true }), { kind: 'meta', mode: 'strip' });
  assert.deepEqual(mediaIntent('exif sil', { hasImage: true }), { kind: 'meta', mode: 'strip' });
  assert.deepEqual(mediaIntent('meta veriyi temizle', { hasImage: true }), { kind: 'meta', mode: 'strip' });
  assert.deepEqual(mediaIntent('konum bilgisini göster', { hasImage: true }), { kind: 'meta', mode: 'show' });
  assert.deepEqual(mediaIntent('bu fotoğraf nerede çekilmiş', { hasImage: true }), { kind: 'meta', mode: 'show' });
  assert.equal(mediaIntent('konum bilgisini sil'), null);
  assert.deepEqual(mediaIntent('konum gizliliği'), { kind: 'privacy', on: null });
  assert.deepEqual(mediaIntent('konum gizliliğini kapat'), { kind: 'privacy', on: false });
  assert.deepEqual(mediaIntent('EXIF gizliliğini aç'), { kind: 'privacy', on: true });
  assert.equal(mediaIntent('konumum neresi', { hasImage: true }), null);
});

/* ---------- kişiselleştirme ---------- */
test('personalIntent: kısayol, rozet, titreşim, geçiş, ana ekran', () => {
  assert.deepEqual(personalIntent('kısayol ekle: sabah = son kaynağı özetle'), { kind: 'sc-add', name: 'sabah', cmd: 'son kaynağı özetle' });
  assert.deepEqual(personalIntent('kısayol ekle'), { kind: 'sc-add', name: '', cmd: '' });
  assert.deepEqual(personalIntent('akşam kısayolu: yapılacakları göster'), { kind: 'sc-add', name: 'akşam', cmd: 'yapılacakları göster' });
  assert.deepEqual(personalIntent('kısayollarım'), { kind: 'sc-list' });
  assert.deepEqual(personalIntent('sabah kısayolunu sil'), { kind: 'sc-del', name: 'sabah' });
  assert.deepEqual(personalIntent('rozet stili'), { kind: 'badge', set: '' });
  assert.deepEqual(personalIntent('rozet stili emoji'), { kind: 'badge', set: 'emoji' });
  assert.deepEqual(personalIntent('rozeti nokta yap'), { kind: 'badge', set: 'dot' });
  assert.deepEqual(personalIntent('rozeti kapat'), { kind: 'badge', set: 'off' });
  assert.deepEqual(personalIntent('rozeti dene'), { kind: 'badge', test: true });
  assert.deepEqual(personalIntent('titreşim profili'), { kind: 'vibe', set: '' });
  assert.deepEqual(personalIntent('titreşim: kalp'), { kind: 'vibe', set: 'heart' });
  assert.deepEqual(personalIntent('titreşimi çift yap'), { kind: 'vibe', set: 'double' });
  assert.deepEqual(personalIntent('titreşimi kapat'), { kind: 'vibe', set: 'off' });
  assert.deepEqual(personalIntent('titreşimi dene'), { kind: 'vibe', test: true });
  for (const t of ['yeni cihaza geç', 'yeni telefona geçiş', 'telefon değiştireceğim', 'verilerimi taşı', 'taşınma listesi']) assert.deepEqual(personalIntent(t), { kind: 'migrate' }, t);
  assert.deepEqual(personalIntent('kilit ekranı widget'), { kind: 'home' });
  for (const t of ['titreşim nedir hocam açıklar mısın', 'rozet nasıl takılır', 'yeni cihaz aldım']) assert.equal(personalIntent(t), null, t);
});
test('kısayol listesi: ekle, değiştir, bul, sil', () => {
  let L = shortcutAdd([], 'Sabah', 'son kaynağı özetle', 1);
  L = shortcutAdd(L, 'akşam', 'yapılacakları göster', 2);
  L = shortcutAdd(L, 'SABAH', 'bugünü planla', 3);
  assert.equal(L.length, 2); assert.equal(shortcutFind(L, 'sabah').cmd, 'bugünü planla');
  assert.equal(shortcutFind(L, 'sabah bir şey'), null);
  assert.throws(() => shortcutAdd(L, 'x', 'y'), /2–30/);
  assert.throws(() => shortcutAdd(L, 'tamam', 'ajanlarım'), /cevap olarak/);
  assert.throws(() => shortcutAdd(L, '12', 'ajanlarım'), /cevap olarak/);
  assert.throws(() => shortcutAdd(L, 'döngü', 'döngü'), /kendini/);
  assert.equal(shortcutDel(L, 'Akşam').length, 1);
});
test('rozet görünümü ve titreşim desenleri', () => {
  assert.deepEqual(badgeView('number', 3), { app: 3, title: '(3) ' });
  assert.deepEqual(badgeView('dot', 3), { app: 'dot', title: '• ' });
  assert.deepEqual(badgeView('emoji', 120), { app: 'clear', title: '💬 99+ · ' });
  assert.deepEqual(badgeView('off', 3), { app: 'clear', title: '' });
  assert.deepEqual(badgeView('number', 0), { app: 'clear', title: '' });
  assert.equal(vibeId('Kalp atışı'), 'heart'); assert.equal(vibeId('sessiz'), 'off'); assert.equal(vibeId('zzz'), '');
  assert.deepEqual(VIBES.off.pattern, []); assert.ok(VIBES.heart.pattern.length > 3);
});
test('geçiş listesi gerçek durumdan; anahtar adımı yalnız kayıtlı sunucu anahtarı varken; ayarlar yedeğe anahtarsız girer', () => {
  const st = migrateSteps({ counts: { notebooks: 2, sources: 5, notes: 3, outputs: 1 }, keyProviders: ['LM Studio'], models: [{ name: 'NLLB-200' }] });
  assert.deepEqual(st.map((x) => x.id), ['backup', 'keys', 'models', 'restore', 'old']);
  assert.match(st[0].text, /2 defter, 5 kaynak/); assert.match(st[1].text, /yedeğe girmez/); assert.match(st[1].text, /“sunucu anahtarı kaydet”/); assert.match(st[1].text, /LM Studio/); assert.match(st[2].text, /NLLB-200/);
  assert.deepEqual(migrateSteps({}).map((x) => x.id), ['backup', 'models', 'restore', 'old'], 'kayıtlı anahtar yoksa anahtardan söz edilmez');
  const safe = safeSettings({ theme: 'dark', apiKeys: { gemini: 'AIzaTEST' }, keyPool: { g: ['x'] }, api: { base: 'b', key: 'k', model: 'm' }, hfToken: 'hf_x', mem: { profile: '6' } });
  assert.deepEqual(safe, { theme: 'dark', api: { base: 'b', model: 'm' }, mem: { profile: '6' } });
  const deep = safeSettings({ router: { combos: [{ name: 'c', targets: [{ provider: 'groq', apiKey: 'gsk_x' }] }], extra: ['AIzaABC', 'ok'] }, omniBase: 'http://localhost:20128', note: 'sk-live-123' });
  assert.deepEqual(deep, { router: { combos: [{ name: 'c', targets: [{ provider: 'groq' }] }], extra: ['ok'] }, omniBase: 'http://localhost:20128' });
  /* sunucunun kısa, öneki tanınmayan anahtarı da alan adından yakalanır; kalan ayar bozulmaz, verilen nesneye dokunulmaz */
  const own = { engine: 'openai', api: { base: 'http://192.168.1.5:1234/v1', key: 'ev-7', model: 'qwen3', provider: 'lmstudio' }, media: { stt: 'whisper-1' } };
  assert.deepEqual(safeSettings(own), { engine: 'openai', api: { base: 'http://192.168.1.5:1234/v1', model: 'qwen3', provider: 'lmstudio' }, media: { stt: 'whisper-1' } }); assert.equal(own.api.key, 'ev-7');
  assert.doesNotMatch(JSON.stringify(safeSettings({ a: [{ b: { parola: 'x1', authHeader: 'x2', deep: ['hf_x3', 'Bearer x4', 'xai-x5', { clientSecret: 'x6' }] } }] })), /x[1-6]/);
});
