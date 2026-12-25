/* Flash (SWF) oynatıcı ve sohbetteki Ayarlar: saf modüller (flash.js, setchat.js) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { swfKind, isSwf, isSwfName, swfInfo, infoLine, compatNote, flashIntent, swfUrlOf, swfNameOf, RUFFLE_VER, RUFFLE_BASE } from '../docs/flash.js';
import { settingsIntent, findSetting, strictSetting, numIn, SECTIONS, CLASS_VER, ONOFF, quickItem, quickSetting, maybeSetting } from '../docs/setchat.js';
import { makeSwf } from './e2e/fixtures/swf.mjs';

/* ---------- SWF başlığı ---------- */
test('swfKind / isSwf / isSwfName', () => {
  assert.equal(swfKind(makeSwf()), 'F');
  assert.equal(swfKind(makeSwf({ compress: 'zlib' })), 'C');
  assert.equal(swfKind(new Uint8Array([0x5a, 0x57, 0x53, 13, 0, 0, 0, 0])), 'Z');
  assert.equal(swfKind(new Uint8Array([0x25, 0x50, 0x44, 0x46])), '', 'PDF SWF değil');
  assert.equal(swfKind(new Uint8Array([0x46, 0x57])), '', 'çok kısa');
  assert.ok(isSwf(makeSwf())); assert.ok(!isSwf(new Uint8Array(10)));
  assert.ok(isSwfName('oyun.SWF')); assert.ok(isSwfName('a/b/c.swf')); assert.ok(!isSwfName('oyun.swf.zip')); assert.ok(!isSwfName(''));
});

test('swfInfo: sıkıştırmasız (FWS) başlık doğru okunur', async () => {
  const b = makeSwf({ w: 400, h: 300, fps: 24, frames: 2, bg: [255, 102, 0], version: 10 });
  const i = await swfInfo(b);
  assert.equal(i.version, 10); assert.equal(i.compression, 'yok');
  assert.equal(i.width, 400); assert.equal(i.height, 300); assert.equal(i.fps, 24); assert.equal(i.frames, 2);
  assert.equal(i.as3, false); assert.equal(i.bg, '#ff6600'); assert.equal(i.size, b.length); assert.equal(i.packed, b.length);
});

test('swfInfo: zlib (CWS) gövde açılır; AS3, başlık, kesirli kare hızı', async () => {
  const b = makeSwf({ w: 550, h: 400, fps: 29.97, frames: 3, bg: [255, 51, 0], as3: true, compress: 'zlib', title: 'Deneme Oyunu' });
  const i = await swfInfo(b);
  assert.equal(i.compression, 'zlib'); assert.equal(i.width, 550); assert.equal(i.height, 400);
  assert.ok(Math.abs(i.fps - 29.97) < 0.01, String(i.fps)); assert.equal(i.frames, 3);
  assert.equal(i.as3, true); assert.equal(i.title, 'Deneme Oyunu'); assert.equal(i.bg, '#ff3300');
  assert.ok(i.size > i.packed, 'açılmış boyut sıkıştırılmıştan büyük');
  assert.equal(await swfInfo(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])), null);
});

test('infoLine ve compatNote: Türkçe, dürüst', async () => {
  const i = await swfInfo(makeSwf({ w: 400, h: 300, fps: 24, frames: 2 }));
  const l = infoLine(i);
  assert.match(l, /^SWF 10 · 400×300 · 24 kare\/sn · 2 kare · ActionScript 1\/2 · \d+ KB$/);
  assert.match(infoLine(await swfInfo(makeSwf({ as3: true, compress: 'zlib' }))), /ActionScript 3 · zlib sıkıştırılmış/);
  assert.equal(infoLine(null), '');
  assert.match(compatNote({ as3: false }), /genellikle sorunsuz/);
  assert.match(compatNote({ as3: true }), /çoğu .*çalışır; bazı/);
  assert.match(compatNote(null), /bazı oyunlarda eksik/);
});

test('flashIntent: oynatıcı istekleri', () => {
  for (const t of ['flash oynat', 'Flash oyunu aç', 'swf aç', 'flaş oyun oynat', 'flash oynatıcı', 'SWF dosyası oynat', 'flash player aç', 'flash'])
    assert.deepEqual(flashIntent(t), { kind: 'open' }, t);
  assert.deepEqual(flashIntent('flash oynat https://x.com/a/oyun.swf'), { kind: 'url', url: 'https://x.com/a/oyun.swf' });
  assert.deepEqual(flashIntent('https://x.com/oyun.swf?v=2'), { kind: 'url', url: 'https://x.com/oyun.swf?v=2' });
  assert.deepEqual(flashIntent('flash nedir'), { kind: 'help' });
  assert.deepEqual(flashIntent('flash oyunları nasıl oynanır'), { kind: 'help' });
  assert.deepEqual(flashIntent('', { hasSwf: true }), { kind: 'play' });
  assert.deepEqual(flashIntent('bunu oynat', { hasSwf: true }), { kind: 'play' });
});

test('flashIntent: ilgisiz cümleler Flash sanılmaz', () => {
  for (const t of ['gemini flash modelini kullan', 'gemini 2.5 flash', 'flaşı aç', 'fenerimi aç', 'flash kart yap', 'bilgi kartları yap', 'flash bellek bozuldu', 'usb flash disk', 'kameranın flaşını kapat', 'merhaba', 'https://x.com/sayfa.html', ''])
    assert.equal(flashIntent(t), null, t);
  assert.equal(flashIntent('bu dosya ne?', { hasSwf: true }), null, 'ek var ama soru başka');
});

test('swfUrlOf / swfNameOf / Ruffle sürümü', () => {
  assert.equal(swfUrlOf('şunu aç: https://a.org/x/y.swf).'), 'https://a.org/x/y.swf');
  assert.equal(swfUrlOf('adres yok'), '');
  assert.equal(swfNameOf('https://a.org/oyunlar/s%C3%BCper.swf?x=1'), 'süper.swf');
  assert.equal(swfNameOf('bozuk'), 'flash.swf');
  assert.match(RUFFLE_VER, /^\d+\.\d+\.\d+$/);
  assert.equal(RUFFLE_BASE, `https://cdn.jsdelivr.net/npm/@ruffle-rs/ruffle@${RUFFLE_VER}/`, 'sürüm sabit (önbellek ve güvenlik için)');
});

/* ---------- sohbetteki Ayarlar ---------- */
test('CLASS_VER, version.json ile aynı', () => {
  const v = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
  assert.equal(CLASS_VER, v.version);
});

test('settingsIntent: ayarlar kartını açan cümleler', () => {
  for (const t of ['ayarlar', 'Ayarlar', 'ayarları aç', 'ayarlar menüsü', 'ayar menüsü', 'tercihler', 'ayarlara git', 'ayarları göster', 'Ayarlar.'])
    assert.deepEqual(settingsIntent(t), { section: '' }, t);
  const want = { 'görünüm ayarları': 'look', 'görünüm': 'look', 'tema ayarları': 'look', 'motor ayarları': 'engine', 'yapay zeka ayarları': 'engine', 'sohbet ayarları': 'chat',
    'veri ve yedek': 'data', 'yedek ayarları': 'data', 'depolama ayarları': 'data', 'hakkında': 'about', 'tanılama': 'about', 'cihaz bilgisi': 'about' };
  for (const [t, id] of Object.entries(want)) assert.deepEqual(settingsIntent(t), { section: id }, t);
});

test('settingsIntent: başka istekler ayar sanılmaz', () => {
  for (const t of ['ayarlarımı göster', 'ayarlar neden açılmıyor', 'sohbet', 'veri', 'yedek', 'cihaz', 'tema', 'motor', 'bu ayarlar çok karışık değil mi bence de öyle', 'ayarları sıfırla ve hepsini sil', '', 'sağlayıcı seç'])
    assert.equal(settingsIntent(t), null, t);
});

test('SECTIONS: 5 bölüm, benzersiz kimlik ve söyleyiş', () => {
  assert.deepEqual(SECTIONS.map((s) => s.id), ['look', 'engine', 'chat', 'data', 'about']);
  const all = SECTIONS.flatMap((s) => s.say); assert.equal(new Set(all).size, all.length, 'aynı söyleyiş iki bölümde olmasın');
  for (const s of SECTIONS) { assert.ok(s.label && s.sub, s.id); }
});

test('numIn: Türkçe virgül, aralık', () => {
  assert.equal(numIn('0,5', 0, 1.5), 0.5); assert.equal(numIn('sıcaklık 1.2 olsun', 0, 1.5), 1.2);
  assert.equal(numIn('1200 token', 128, 4096), 1200); assert.equal(numIn('9', 0, 1.5), null); assert.equal(numIn('yok', 0, 9), null);
});

const ITEMS = [
  { id: 'theme', label: 'Tema', say: ['tema', 'renk modu', 'karanlik mod', 'gece modu'], choices: [['dark', 'Koyu', ['koyu', 'karanlik', 'gece']], ['light', 'Açık', ['acik', 'aydinlik']], ['system', 'Cihaz', ['cihaz', 'otomatik']]] },
  { id: 'zoom', label: 'Yazı ve arayüz boyutu', say: ['yazi boyutu', 'yazi', 'zoom'], choices: [[0.9, 'Küçük', ['kucuk']], [1, 'Normal', ['normal']], [1.1, 'Büyük', ['buyuk']], [1.2, 'Çok büyük', ['cok buyuk']]] },
  { id: 'motion', label: 'Animasyonlar', say: ['animasyon', 'animasyonlar'], choices: ONOFF },
  { id: 'temp', label: 'Yaratıcılık (sıcaklık)', say: ['yaraticilik', 'yaraticilig', 'sicaklik', 'sicakligi'], num: [0, 1.5], step: (d) => (d > 0 ? 1 : 0.4), choices: [[0.2, 'Kaynağa sadık (0,2)', ['sadik']], [0.7, 'Dengeli (0,7)', ['dengeli']]] },
  { id: 'down', label: 'Yedeği indir', say: ['yedegi indir', 'yedek al'] },
];
test('findSetting: ayar + değer, Türkçe ekler, en uzun eşleşme', () => {
  const f = (t) => { const r = findSetting(t, ITEMS); return r && [r.item.id, r.choice ? r.choice[0] : null, r.left]; };
  assert.deepEqual(f('tema koyu'), ['theme', 'dark', 0]);
  assert.deepEqual(f('temayı açık yap'), ['theme', 'light', 0]);
  assert.deepEqual(f('gece modu'), ['theme', null, 0], '"gece modu" ayarın adı (en uzun eşleşme), değer değil');
  assert.deepEqual(f('yazı boyutu çok büyük'), ['zoom', 1.2, 0], '"çok büyük" "büyük"ten önce gelir');
  assert.deepEqual(f('yazı büyük olsun'), ['zoom', 1.1, 0]);
  assert.deepEqual(f('animasyonları kapat'), ['motion', 'off', 0]);
  assert.deepEqual(f('animasyonlar açık olsun'), ['motion', 'on', 0]);
  assert.deepEqual(f('sıcaklık 0,5'), ['temp', 0.5, 0]);
  assert.deepEqual(f('sıcaklığı 0.7 yap'), ['temp', 0.7, 0]);
  assert.deepEqual(f('yaratıcılık dengeli'), ['temp', 0.7, 0]);
  assert.deepEqual(f('yedeği indir'), ['down', null, 0]);
  assert.equal(f('merhaba nasılsın'), null);
});

test('strictSetting: sohbet cümlesi ayar sanılmaz', () => {
  const s = (t) => strictSetting(t, ITEMS)?.item.id || null;
  for (const [t, id] of [['tema koyu', 'theme'], ['yazı büyük', 'zoom'], ['sıcaklık 1,2', 'temp'], ['yedek al lütfen', 'down'], ['tema', 'theme'], ['animasyonları kapat', 'motion']]) assert.equal(s(t), id, t);
  for (const t of ['bu yazı hakkında ne düşünüyorsun', 'temanın rengi bence güzel ama koyu olsa daha iyi olur', 'yazı yazmayı öğret', 'sıcaklık 9', 'tema neden değişmiyor acaba'])
    assert.equal(s(t), null, t);
});

/* ---------- kart açmadan, tek cümleyle (v2.1.31) ---------- */
test('quickItem: yedek, sürüm, depolama… kart açmadan; başka cümle değil', () => {
  const id = (t) => quickItem(t)?.id || null;
  for (const [t, want] of [
    ['yedek al', 'down'], ['Yedek al.', 'down'], ['yedek alır mısın?', 'down'], ['yedeği indir', 'down'], ['yedeği indirir misin', 'down'], ['verilerimi yedekle', 'down'], ['defterlerimi yedekler misin', 'down'], ['lütfen yedek al', 'down'],
    ['yedeği geri yükle', 'up'], ['yedekten dön', 'up'], ['yedeği yükler misin', 'up'],
    ['sürüm', 'ver'], ['sürüm kaç?', 'ver'], ['hangi sürümdesin?', 'ver'], ['depolama', 'usage'], ['ne kadar yer kaplıyorsun?', 'usage'],
    ['tüm verileri sil', 'wipe'], ['her şeyi sil', 'wipe'], ['uygulama olarak kur', 'install'], ['uygulamayı kurar mısın', 'install'], ['ana ekrana ekle', 'install'],
    ['kurulum sihirbazı', 'setup'], ['klavye kısayolları', 'keys'], ['cihaz bilgileri', 'diag'],
  ]) assert.equal(id(t), want, t);
  for (const t of ['yedek al?', 'yedek nedir', 'yedek almalı mıyım', 'yedek alma nasıl yapılır', 'her şeyi sil?', 'hangi sürüm?', 'ne kadar yer kaplıyor?', 'python sürüm kaç', 'bu dosyanın yedeğini al ve bana özetle', 'yedek\nal', 'depolama nedir', '', null])
    assert.equal(id(t), null, String(t));
});

test('quickSetting: ayar + değer; konuşma cümlesi ayar değildir', () => {
  const X = [...ITEMS.map((x) => (x.id === 'zoom' ? { ...x, say: ['yazi boyutu', 'yazi', 'arayuz boyutu', 'zoom'] } : x.id === 'motion' ? { ...x, say: ['animasyon', 'animasyonlar', 'animasyonlari', 'hareket'] } : x)),
    { id: 'rtl', label: 'Ayna (sağdan sola)', say: ['ayna', 'sagdan sola'], choices: ONOFF }, { id: 'enter', label: 'Enter ile gönder', say: ['enter', 'enter ile gonder'], choices: ONOFF }];
  const f = (t) => { const r = quickSetting(t, X); return r && [r.item.id, r.choice[0]]; };
  for (const [t, want] of [
    ['yazı boyutu büyük', ['zoom', 1.1]], ['yazı boyutunu çok büyük yap', ['zoom', 1.2]], ['yazıyı büyük yap', ['zoom', 1.1]], ['yazı boyutunu normal yapar mısın?', ['zoom', 1]],
    ['animasyonları kapat', ['motion', 'off']], ['animasyonlar açık olsun', ['motion', 'on']], ['animasyonları kapatır mısın', ['motion', 'off']],
    ['aynayı aç', ['rtl', 'on']], ['sıcaklık 0,5', ['temp', 0.5]], ['sıcaklığı 0.7 yap', ['temp', 0.7]], ['yaratıcılığı artır', ['temp', 1]], ['yaratıcılığı azalt', ['temp', 0.4]], ['yaratıcılığı düşür', ['temp', 0.4]], ['yaratıcılığı yükselt', ['temp', 1]], ['tema cihaz olsun', ['theme', 'system']], ['enter ile gönder kapalı olsun', ['enter', 'off']],
  ]) assert.deepEqual(f(t), want, t);
  for (const t of ['yazı büyük', 'yazı normal mi?', 'ayna açık', 'hareket kapalı', 'enter', 'animasyonlar', 'animasyonları kapatmalı mıyım', 'animasyon açık kaynaklı mı', 'sıcaklık normal', 'sıcaklığı artır', 'yaratıcılığımı nasıl artırırım', 'yazı boyutu neden büyük', 'bugün sıcaklık 9 derece', 'temayı özetle', 'yazıyı düzelt', 'merhaba'])
    assert.equal(f(t), null, t);
  assert.equal(maybeSetting('fotosentez nedir'), false); assert.equal(maybeSetting('animasyonları kapat'), true); assert.equal(maybeSetting('animasyonları kapat?'), false);
});
