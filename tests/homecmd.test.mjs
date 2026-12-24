/* Sohbet kutusu ana sayfadayken yazılan komut nerede yapılır (docs/homecmd.js): olduğu yerde, bir defterde (sorularak) ya da Genel sohbet'te. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planFor, WIPES } from '../docs/jarvis.js';
import { APP_ACTS } from '../docs/appcmd.js';
import { homePlace, fromSources, HOME_HERE, HOME_ASK, HOME_CHAT, HOME_NAMED, HOME_NONE } from '../docs/homecmd.js';

const at = (t) => { const p = homePlace(planFor(t)); return p.place + (p.need ? ':' + p.need : '') + (p.wipe ? ' SİLER' : ''); };

test('bilinen her komutun ana sayfada bir yeri var (yeni komut eklenince burası hatırlatır)', () => {
  /* komutları yapan işlevin (jarvis-ui.js run) tanıdığı bütün işler + uygulama işleri (appcmd.js) */
  const src = readFileSync(new URL('../docs/jarvis-ui.js', import.meta.url), 'utf8');
  const run = src.slice(src.indexOf('async function run('), src.indexOf('async function runPlan('));
  const acts = new Set([...run.matchAll(/case '([a-zA-Z]+)'/g)].map((m) => m[1])); for (const a of APP_ACTS) acts.add(a);
  assert.ok(acts.size >= 80, `yalnız ${acts.size} komut bulundu`);
  const sets = { HOME_HERE, HOME_ASK, HOME_CHAT, HOME_NAMED };
  for (const a of acts) assert.equal(Object.values(sets).filter((s) => s.has(a)).length, 1, `“${a}” ${Object.entries(sets).filter(([, s]) => s.has(a)).map(([k]) => k).join(' + ') || 'hiçbir kümede yok'}`);
  for (const [k, s] of Object.entries(sets)) for (const a of s) assert.ok(acts.has(a), `${k} içindeki “${a}” diye bir komut yok`);
});

test('deftere bağlı olmayan iş olduğu yerde yapılır', () => {
  for (const t of ['koyu temaya geç', 'saat kaç', '12 çarpı 7 kaç', '5 dakika sonra çayı hatırlat', 'defterlerimi göster', 'Biyoloji defterini aç', 'Tarih adında defter oluştur', 'defterlerde sınav ara', 'yazıları büyüt',
    'tema rengini mavi yap', 'hatırla: sınavım 12 Ocak’ta', 'neleri hatırlıyorsun', 'geri al', 'ne yaptın', 'koyu temaya geç ve 10 dakika sonra mola hatırlat', 'Biyoloji defterini sabitle', 'Fizik defterinin adını Kimya yap']) assert.equal(at(t), 'here', t);
});

test('bir defterin içindeki iş, içinde o şey olan defterde yapılır', () => {
  for (const [t, w] of [['notlarımı göster', 'ask:note'], ['notları indir', 'ask:note'], ['kaynaklarım', 'ask:src'], ['yalnız Hücre kaynağını kullan', 'ask:src'], ['kaynaklarda mitokondri ara', 'ask:src'], ['yapılacaklar', 'ask:todo'],
    ['2. madde bitti', 'ask:todo'], ['sohbeti indir', 'ask:chat'], ['yeniden üret', 'ask:chat'], ['sabitlenenler', 'ask:chat'], ['kaynak ekle', 'ask:new'], ['defterin adını Fizik yap', 'ask:any'], ['defteri sabitle', 'ask:any']]) assert.equal(at(t), w, t);
});

test('silme: hangi defterde olduğu hep sorulur; adıyla defter silme onay kartına gider', () => {
  for (const [t, w] of [['son notu sil', 'ask:note SİLER'], ['2. kaynağı kaldır', 'ask:src SİLER'], ['tamamlananları sil', 'ask:todo SİLER'], ['son mesajı sil', 'ask:chat SİLER'], ['defteri sil', 'ask:any SİLER']]) assert.equal(at(t), w, t);
  assert.equal(at('Biyoloji defterini sil'), 'chat'); /* onay kartı sohbette çıkar */
  /* silen ama defterin içinde olmayan işler (hafıza) geri alınabilir; ana sayfada yapılır */
  assert.equal(at('hafızanı temizle'), 'here');
  /* silme + anlaşılmayan ek söz: hiçbir şey yapılmadan sohbette sorulur */
  assert.equal(at('Biyoloji defterini sil ama emin değilim'), 'chat');
  for (const a of WIPES) assert.ok(HOME_HERE.has(a) || HOME_ASK.has(a) || HOME_NAMED.has(a), a);
});

test('defter açan adımdan sonrası o defterde yapılır', () => {
  assert.equal(at('Biyoloji defterini aç ve notlarımı göster'), 'here');
  assert.equal(at('Biyoloji defterini aç ve son notu sil'), 'here');
  assert.equal(at('notlarımı göster ve Biyoloji defterini aç'), 'ask:note');
  /* araya "ana sayfaya dön" girerse defter kapanır */
  assert.equal(homePlace({ steps: [{ act: 'nbOpen', name: 'Biyoloji' }, { act: 'home' }, { act: 'noteDel' }], rest: '' }).place, 'ask');
});

test('soru, üretim ve kart Genel sohbet’e gider', () => {
  for (const t of ['fotosentez nedir?', 'not al: sınav cuma günü', 'ödevi yapılacaklara ekle', 'ekranımı izle', 'modelleri aç', 'yeni sohbet', '']) assert.equal(at(t), 'chat', t);
});

test('kaynaklara dayanan soru tanınır, sıradan soru tanınmaz', () => {
  for (const t of ['kaynaklarıma göre hücre nedir', 'Kaynaklara göre özetle', 'kaynaklarımdaki tarihler neler', 'kaynaklardan mitokondriyi anlat']) assert.equal(fromSources(t), true, t);
  for (const t of ['hücre nedir', 'su kaynakları nelerdir', 'enerji kaynakları neden önemli', '', null]) assert.equal(fromSources(t), false, String(t));
});

test('uygun defter yoksa ne yazılacağı söylenir', () => {
  for (const k of ['src', 'note', 'todo', 'chat', 'any']) assert.ok(HOME_NONE[k].length > 10, k);
});
