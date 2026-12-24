/* "Kendiliğinden yap" kararları: hangi cümle iş başlatır, hangisi sorudur; konulu istek nereye gider; bekleyen soru; ayar geçişi. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { isAsking, asksKnowledge, askFirstIntent, autoRule, autoStart, jobTopic, studyRoute, createParking, migrateCfg, AUTO_CFG } from '../docs/autopilot.js';

test('soru mu, istek mi: kibar rica istektir, yetenek sorusu ve bilgi sorusu iş başlatmaz', () => {
  const ask = ['ana fikir ne demek?', 'ana fikir nedir', 'alıştırma yapmak neden önemli?', 'müzik yapabiliyor musun?', 'muzik yapabiliyormusun', 'resim çizebiliyor musun',
    'quiz hazırlamayı biliyor musun', 'podcast yapılır mı', 'resim nasıl çizilir', 'zihin haritası nasil cikarilir', 'quiz nedir', 'kaç soru hazırlarsın', 'özet çıkarır mı',
    'hangi formatlara çevirebiliyorsun', 'video yapmak mümkün mü', 'bunu çevirdin mi', 'fotosentez nedir?', 'müzik var mı', 'bu resim güzel mi?', 'çizdin mi', 'yapacak mısın'];
  const want = ['quiz hazırla', 'quiz hazırlar mısın', 'quiz hazirlar misin?', 'bana bir kedi resmi çizermisin', 'kedi resmi çizer misin?', 'özet çıkarabilir misin?', 'zihin haritası çıkarır mısınız',
    'bunu seslendirir misin lütfen', 'bir özet çıkarmaz mısın', 'seslendir: Nasılsın, iyi misin?', 'çevir: where are you?', 'görsel üret: bu kim?', 'podcast yap', 'example.com sayfasını kaynak ekle', 'notlarımdan quiz hazırla'];
  for (const s of ask) assert.equal(isAsking(s), true, `soru sayılmalı: ${s}`);
  for (const s of want) assert.equal(isAsking(s), false, `istek sayılmalı: ${s}`);
  assert.equal(isAsking(''), false);
  assert.equal(isAsking('https://example.com/a?b=1 sayfasını kaynak ekle'), false, 'adresteki iki nokta ve soru işareti cümleyi soru yapmaz');
});

test('izin listesi: riskli ve bilinmeyen işler listede yok', () => {
  for (const r of ['tool:quiz', 'tool:map', 'agent:study.summary', 'agent:image.generate', 'nat:image', 'convert', 'torrent:make', 'wayback:page', 'translate', 'mini:run', 'hub:models', 'url']) assert.ok(autoRule(r), r);
  for (const r of ['browser', 'browser:task', 'godmode', 'm3u', 'model3d', 'model3d:install', 'wayback:site', 'hub:download', 'hub:cleanup', 'hub:updateApply', 'hub:use', 'agent:nlm.backup', 'agent:nlm.search', 'agent:baska.eklenti', 'task', '', 'constructor', 'toString:x', '__proto__'])
    assert.equal(autoRule(r), null, `listede olmamalı: ${r}`);
});

const yes = (text = 'hazır') => ({ ok: 'yes', text });
const prep = (how) => ({ ok: 'prep', how, text: how });
const off = { ok: '', text: '' };
const none = { ok: 'none', text: '' };
const job = (o) => autoStart({ text: 'quiz hazırla', rule: 'tool:quiz', sure: true, choice: true, textKind: true, st: { local: yes(), ai: off, cur: 'local' }, chatSide: 'local', ...o });

test('sormadan başlar: açık istek, listede, hazır taraf', () => {
  assert.deepEqual(job({}), { go: true, side: 'local' });
  assert.deepEqual(job({ st: { local: off, ai: yes(), cur: 'ai' }, chatSide: 'ai' }), { go: true, side: 'ai' });
  assert.deepEqual(job({ st: { local: prep('gguf'), ai: off, cur: '' }, chatSide: '' }), { go: true, side: 'local' }, 'önbellekteki model açılarak');
  assert.deepEqual(job({ st: { local: off, ai: off, cur: '', demo: true }, chatSide: '' }), { go: true, side: 'demo' });
  assert.deepEqual(autoStart({ text: 'bunu pdf yap', rule: 'convert', sure: true }), { go: true, side: '' });
  assert.deepEqual(autoStart({ text: 'elma İngilizcede ne demek', rule: 'translate:text', sure: true }), { go: true, side: '' }, 'çeviride soru biçimi işin kendisidir');
});
test('sorulur: ayar, liste dışı, kesin olmayan, soru cümlesi, hazır model yok', () => {
  assert.equal(job({ askFirst: true }).why, 'setting');
  assert.equal(job({ rule: 'browser:task' }).why, 'list');
  assert.equal(job({ sure: false }).why, 'unsure');
  assert.equal(job({ text: 'quiz hazırlayabiliyor musun?' }).why, 'question');
  assert.equal(job({ st: { local: off, ai: off, cur: '' }, chatSide: '' }).why, 'need');
  assert.equal(job({ st: null }).why, 'need');
});
test('veri cihazdan ilk kez çıkacaksa sorulur; kullanıcının kendi seçimi hatırlanır', () => {
  const img = { text: 'kedi resmi çiz', rule: 'agent:image.generate', sure: true, choice: true, textKind: false };
  const st = { local: off, ai: yes(), cur: '' };
  assert.equal(autoStart({ ...img, st, chatSide: 'local' }).why, 'cloud');
  assert.equal(autoStart({ ...img, st, chatSide: '' }).why, 'cloud', 'sohbet motoru yokken de sorulur');
  assert.deepEqual(autoStart({ ...img, st, chatSide: 'local', pref: 'ai' }), { go: true, side: 'ai' });
  assert.deepEqual(autoStart({ ...img, st, chatSide: 'ai' }), { go: true, side: 'ai' }, 'sohbet zaten çevrimiçi');
  assert.deepEqual(autoStart({ ...img, st: { local: yes(), ai: yes(), cur: '' }, chatSide: 'local' }), { go: true, side: 'local' }, 'iki taraf hazırsa yerel');
  /* yazı işinde açık model yerelse eski "ai" seçimi sohbeti buluta geçirmez */
  assert.deepEqual(job({ st: { local: yes(), ai: prep('switch'), cur: 'local' }, pref: 'ai' }), { go: true, side: 'local' });
  assert.equal(job({ st: { local: off, ai: prep('switch'), cur: '' }, chatSide: '' }).why, 'cloud');
});
test('sesli okuma: hazır taraf yoksa tarayıcının sesiyle; müzik hazır değilse sorulur', () => {
  assert.deepEqual(autoStart({ text: 'bunu seslendir', rule: 'agent:audio.speak', sure: true, choice: true, st: { local: off, ai: off, cur: '' } }), { go: true, side: '' });
  assert.equal(autoStart({ text: 'yağmur müziği oluştur', rule: 'agent:music.generate', sure: true, choice: true, st: { local: off, ai: none, cur: '' } }).why, 'need');
});

test('işin konusu', () => {
  const rows = [['fotosentez hakkında quiz hazırla', 'fotosentez'], ['fotosentez quizi hazırla', 'fotosentez'], ['bana hücre bölünmesi ile ilgili 10 soruluk test hazırla', 'hücre bölünmesi'],
    ['Python döngüleri için çalışma rehberi hazırla', 'Python döngüleri'], ['Osmanlı tarihi zihin haritası çıkar', 'Osmanlı tarihi'], ['kısa bir şekilde mitoz bölünmeyi özetle', 'şekilde mitoz bölünmeyi'],
    ['İklim değişikliği konusunda podcast yap', 'İklim değişikliği'], ['kara delikler üzerine bilgi kartları hazırlar mısın', 'kara delikler'],
    ['quiz hazırla', ''], ['kısa bir özet çıkar', ''], ['5 soruluk zor bir quiz hazırla', ''], ['kaynaklardan quiz hazırla', ''], ['notlarımdan zihin haritası çıkar', ''], ['bu belgeyi özetle', ''],
    ['sesli özet hazırla', ''], ['zihin haritası', ''], ['Türkçe podcast hazırla', ''], ['bana ana fikirleri ver', ''], ['bunu özetle', ''], ['bu konuyla ilgili bilgi kartı yap', ''], ['özet çıkarabilir misin?', '']];
  for (const [s, want] of rows) assert.equal(jobTopic(s).topic, want, s);
  assert.equal(jobTopic('bunu özetle').points, true);
  assert.equal(jobTopic('quiz hazırla').points, false);
  assert.equal(jobTopic('kaynakları özetle').src, true);
});
test('üretim isteği nereye: konu yazıldıysa modele, kaynak varsa işe, ikisi de yoksa konu sorulur', () => {
  assert.equal(studyRoute('quiz hazırla', { hasSrc: true }), 'job');
  assert.equal(studyRoute('fotosentez hakkında quiz hazırla', { hasSrc: true }), 'job', 'kaynak varsa quiz kaynaktan');
  assert.equal(studyRoute('fotosentez hakkında quiz hazırla', { hasSrc: false }), 'chat');
  assert.equal(studyRoute('quiz hazırla', { hasSrc: false }), 'topic');
  assert.equal(studyRoute('kaynaklardan quiz hazırla', { hasSrc: false, hasAnswer: true }), 'topic', 'kaynak yokken kaynaktan istenemez');
  assert.equal(studyRoute('bunu özetle', { hasSrc: false, hasAnswer: true, summary: true }), 'chat');
  assert.equal(studyRoute('bunu özetle', { hasSrc: false, summary: true }), 'topic');
  assert.equal(studyRoute('fotosentezi özetle', { hasSrc: true, summary: true }), 'chat');
  assert.equal(studyRoute('kaynakları özetle', { hasSrc: true, hasAnswer: true, summary: true }), 'job');
  assert.equal(studyRoute('özet çıkar', { hasSrc: true, hasAnswer: true, summary: true }), 'job');
});

test('bekleyen soru: tek yuva; defter, sohbet ya da mesaj değiştiyse gönderilmez', () => {
  const p = createParking(), ctx = { nbId: 'a', gen: 3, has: (id) => id === 'm1' };
  assert.equal(p.take(ctx), null);
  p.park({ nbId: 'a', gen: 3, msgId: 'm1', text: 'fotosentez nedir', atts: [], fileCtx: '' });
  assert.equal(p.take(ctx).text, 'fotosentez nedir'); assert.equal(p.take(ctx), null, 'iki kez gönderilmez');
  for (const bad of [{ ...ctx, nbId: 'b' }, { ...ctx, gen: 4 }, { ...ctx, has: () => false }]) { p.park({ nbId: 'a', gen: 3, msgId: 'm1', text: 'x' }); assert.equal(p.take(bad), null); assert.equal(p.slot, null, 'koşul bozulunca yuva silinir'); }
  p.park({ nbId: 'a', gen: 3, msgId: 'm1', text: 'eski' }); p.park({ nbId: 'a', gen: 3, msgId: 'm1', text: 'yeni' }); assert.equal(p.slot.text, 'yeni');
  p.drop(); assert.equal(p.take(ctx), null); assert.equal(p.park({ nbId: 'a', text: 'mesajsız' }), null);
});

test('ayar geçişi bir kez: sonradan kapatan kullanıcının seçimi kalır', () => {
  const old = { autoCompact: false }; assert.deepEqual(migrateCfg(old), ['autoCompact']); assert.equal(old.autoCompact, true); assert.equal(old.autoCfg, AUTO_CFG);
  old.autoCompact = false; assert.deepEqual(migrateCfg(old), []); assert.equal(old.autoCompact, false);
  const on = { autoCompact: true }; assert.deepEqual(migrateCfg(on), []); assert.equal(on.autoCfg, AUTO_CFG);
  const fresh = { autoCompact: false }; assert.deepEqual(migrateCfg(fresh, { fresh: true }), [], 'yeni kullanıcıya haber verilmez'); assert.equal(fresh.autoCompact, true);
  assert.deepEqual(migrateCfg(null), []);
});

/* ---------- gerçek eşleştiriciyle: hangi cümle sorulmadan başlar ---------- */
import { createAudit } from '../docs/agents/audit.js';
import { createAgents } from '../docs/agents/core.js';
import { createHarnesses } from '../docs/agents/harness.js';
import { createMemoryStore } from '../docs/agents/store.js';
import { registerCoreTools, createTools } from '../docs/agents/tools.js';
import { classify, toolSure, trRestore } from '../docs/agents/route.js';
const agents = (() => {
  const store = createMemoryStore(), bridge = { engine: { kind: 'none' }, complete: async () => '', current: () => null, enabledSources: () => [], toast: () => {} };
  const a = createAgents({ store, audit: createAudit(store), harnesses: createHarnesses({ bridge, fetchImpl: null }), tools: registerCoreTools(createTools()), bridge });
  a.registerBuiltins(); return a;
})();
const READY = { local: yes(), ai: yes(), cur: 'local' };
const auto = (s, files = []) => {
  const t = trRestore(s), rule = classify(s, { files, vision: true, match: (x, o) => agents.match(x, o) });
  const sure = rule.startsWith('tool:') ? toolSure(t) : rule.startsWith('agent:') ? !!agents.match(t, { files }).sure : rule !== 'chat';
  return { rule, ...autoStart({ text: t, rule, sure, choice: true, textKind: true, st: READY, chatSide: 'local' }) };
};
test('derlem: açık istekler sorulmadan başlar', () => {
  for (const s of ['quiz hazırla', 'quiz hazirla', 'bana kısa bir quiz hazırlar mısın', 'zihin haritası çıkar', 'zihin haritası', 'sesli özet hazırla', 'podcast yapar mısın', 'ana fikirleri çıkar', 'SSS hazırla', 'çalışma rehberi oluştur',
    'bilgi kartları yap', 'bilgi sistemi çıkar', 'Google TV için bilgi sistemi çıkar', 'kedi resmi çiz', 'bir kedi resmi cizer misin', 'uzayda bir astronot görseli oluşturur musun', 'denizin videosunu oluştur', 'yağmur müziği oluştur',
    'kaynakları özetle', 'webde yapay zeka araştır', 'internette kara delik ara', 'fotosentez hakkında kaynak bul', 'fotosentez hakkında makale bul', 'bunu seslendir', 'seslendir: Nasılsın?', 'yazıya dök', 'modelleri listele'])
    assert.equal(auto(s).go, true, `${s} → ${JSON.stringify(auto(s))}`);
  assert.equal(auto('bunu pdfe çevir', [{ name: 'a.txt', type: 'text/plain' }]).go, true);
  assert.equal(auto('bunu json yap', [{ name: 'a.csv', type: 'text/csv' }]).go, true);
  assert.equal(auto('çevirisini beğenmedim', [{ name: 'a.txt', type: 'text/plain' }]).go, false, 'ekli dosya, yalnız sözcük benzerliği');
  assert.equal(auto('siyah beyaz yap', [{ name: 'a.jpg', type: 'image/jpeg', img: true }]).go, true);
});
test('derlem: sorular, sözcük benzerlikleri ve riskli işler sorulmadan başlamaz', () => {
  for (const s of ['ana fikir ne demek?', 'alıştırma yapmak neden önemli?', 'müzik yapabiliyor musun?', 'müzik yap dersem ne olur?', 'video yapabiliyor musun', 'görsel üretebiliyor musun?', 'resim nasıl çizilir', 'quiz nedir', 'podcast ne demek',
    'şarkı yapmayı seviyorum', 'müzik yapmak istiyorum ama nereden başlamalıyım', 'video çekmek için hangi telefon', 'özet nasıl çıkarılır', 'test soruları neden zor', 'biyoloji podcast', 'internette ara', 'gemma 3 1b modelini indir', 'önbelleği temizle', 'güncellemeyi kur',
    'example.com sitesini wayback’ten indir', 'merhaba', 'bunu bana anlat', 'fotosentez nedir', 'notebooklm yedeğini al', 'şarkı yapmak zor iş', 'dün bir video yaptım', 'müzik yaparken dinlenecek şeyler', 'kod incelemesi yapan bir arkadaşım var', 'özeti beğenmedim',
    'bana 3D vazo modeli yap', 'görev: testleri düzelt'])
    assert.equal(auto(s).go, false, `${s} → ${JSON.stringify(auto(s))}`);
});
test('bilgi sorusu sohbete gider, yetenek sorusu ve emir gitmez', () => {
  for (const s of ['ana fikir ne demek?', 'quiz nedir', 'podcast nasıl yapılır', 'resim nasıl çizilir', 'test soruları neden zor', 'araştırma yöntemleri nelerdir', 'video çekmek için hangi telefon']) assert.equal(asksKnowledge(s), true, s);
  for (const s of ['müzik yapabiliyor musun?', 'quiz hazırla', 'özet çıkarır mısın', 'seslendir: Nasılsın?', 'zihin haritası', 'görsel üretebilir misin']) assert.equal(asksKnowledge(s), false, s);
});
test('"işlerden önce sor" / "sormadan yap"', () => {
  for (const s of ['işlerden önce sor', 'her işten önce sor', 'önce sor', 'çalıştırmadan önce sor', 'Sormadan yapma.', 'ajan onayını aç', 'onay iste', 'başlamadan önce bana sor']) assert.equal(askFirstIntent(s), 'on', s);
  for (const s of ['sormadan yap', 'sormadan başla', 'işlerden önce sorma', 'onay isteme', 'bana sorma', 'ajan onayını kapat', 'onay kartını kapat', 'artık sormadan yap']) assert.equal(askFirstIntent(s), 'off', s);
  for (const s of ['bir soru sor', 'bana soru sor', 'sınavda neyi sormazlar', 'önce sorunu anlat', 'onay ne demek', 'quiz hazırla', '']) assert.equal(askFirstIntent(s), null, s);
});
test('görselde sohbetin tarafı önce gelir; büyük indirme sorulur', () => {
  const both = { local: yes(), ai: yes(), cur: '' }, base = { text: 'kedi resmi çiz', rule: 'nat:image', sure: true, choice: true };
  assert.equal(autoStart({ ...base, st: both, chatSide: 'ai' }).side, 'ai');
  assert.equal(autoStart({ ...base, st: both, chatSide: 'local' }).side, 'local');
  assert.equal(autoStart({ ...base, st: both, chatSide: 'ai', pref: 'local' }).side, 'local', 'kullanıcının kendi seçimi');
  const big = { local: { ok: 'yes', big: true }, ai: { ok: '' }, cur: '' };
  assert.deepEqual(autoStart({ ...base, st: big, chatSide: 'local' }), { go: false, why: 'big', side: 'local' });
  assert.equal(autoStart({ ...base, st: { ...big, ai: yes() }, chatSide: 'ai' }).side, 'ai', 'indirme gerekmeyen taraf');
  assert.equal(autoStart({ ...base, st: { ...big, ai: yes() }, chatSide: 'local' }).why, 'cloud');
});
