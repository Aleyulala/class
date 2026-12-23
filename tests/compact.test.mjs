/* Sohbeti sıkıştır (docs/compact.js): komut tanıma, bütçe, döküm, özet temizliği, modelsiz özet, bağlam penceresi. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { compactIntent, budgets, summarizable, isChatter, transcriptChunks, summaryPrompt, cleanSummary, digest, summaryNote, lastSumIndex, contextWindow, promptLimit, fitMessages, autoDue, compactStat, foldTr, promptProfile, isSmallTalk, isAck, readingLabel, speedNote } from '../docs/compact.js';

const U = (text, x = {}) => ({ id: 'u' + Math.abs(hash(text)), role: 'user', text, ...x });
const A = (text, x = {}) => ({ id: 'a' + Math.abs(hash(text)), role: 'assistant', text, ...x });
function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }

test('komut tanıma: sıkıştır, durum, geri al, otomatik (Türkçe karakterli ve karaktersiz)', () => {
  for (const t of ['sohbeti sıkıştır', 'Sohbeti sıkıştır.', 'sohbeti sikistir', 'SOHBETİ SIKIŞTIR', 'konuşmayı sıkıştır', 'bağlamı sıkıştır', 'baglami sikistir', 'geçmişi sıkıştır',
    'mesajları sıkıştır', 'eski mesajları sıkıştır', 'sohbeti kısalt', 'sohbeti özetleyip sıkıştır', 'sohbeti özetle ve sıkıştır', 'sohbeti sıkıştırır mısın', 'lütfen sohbeti sıkıştır',
    'bu sohbeti sıkıştır', 'sohbet geçmişini sıkıştır', 'Class, sohbeti sıkıştır', '/sıkıştır', '/compact', 'sohbetimizi toparla'])
    assert.deepEqual(compactIntent(t), { kind: 'run' }, t);
  for (const t of ['sıkıştırma durumu', 'sohbet özeti', 'sohbet özetini göster', 'bağlam durumu', 'model neyi hatırlıyor', 'sohbet ne kadar uzun'])
    assert.deepEqual(compactIntent(t), { kind: 'status' }, t);
  for (const t of ['sıkıştırmayı geri al', 'sikistirmayi geri al', 'sıkıştırmayı kaldır', 'sohbet özetini sil', 'özeti sil'])
    assert.deepEqual(compactIntent(t), { kind: 'undo' }, t);
  for (const t of ['eski mesajları göster', 'eski mesajlari goster', 'önceki mesajları aç', 'katlanan mesajları göster']) assert.deepEqual(compactIntent(t), { kind: 'show' }, t);
  for (const t of ['eski mesajları gizle', 'eski mesajları katla']) assert.deepEqual(compactIntent(t), { kind: 'hide' }, t);
  assert.deepEqual(compactIntent('otomatik sıkıştırmayı aç'), { kind: 'auto', on: true });
  assert.deepEqual(compactIntent('otomatik sıkıştırmayı kapat'), { kind: 'auto', on: false });
  assert.deepEqual(compactIntent('otomatik sıkıştırma'), { kind: 'auto', on: true });
  assert.deepEqual(compactIntent('sohbeti otomatik sıkıştır'), { kind: 'auto', on: true });
  assert.deepEqual(compactIntent('otomatik sıkıştırma kapalı'), { kind: 'auto', on: false });
  assert.deepEqual(compactIntent('sohbeti otomatik sıkıştırma'), { kind: 'auto', on: false });
});

test('komut tanıma: başka işlere ve sıradan sorulara karışmaz', () => {
  for (const t of ['', 'sıkıştır', 'pdf sıkıştır', 'bu dosyayı sıkıştır', 'videoyu sıkıştır', 'görseli sıkıştır', 'bu sohbeti özetle', 'sohbeti özetle', 'özet çıkar',
    'sohbeti sil', 'sohbeti temizle', 'yeni sohbet', 'zip nasıl sıkıştırılır', 'sohbeti sıkıştırmak ne demek', 'sohbeti sıkıştır ve sonra fotosentezi anlat', 'gazı sıkıştır',
    'bağlam uzunluğu nedir', 'özet', 'sohbeti sıkıştır\nikinci satır', 'veriyi sıkıştırma algoritmaları nelerdir', 'kaynakları sıkıştır', 'notları kısalt', 'metni kısalt',
    'x'.repeat(80)])
    assert.equal(compactIntent(t), null, JSON.stringify(t));
});

test('foldTr: küçük harf, Türkçe karaktersiz, noktalama ve fazla boşluk yok', () => {
  assert.equal(foldTr('  Sohbeti   SIKIŞTIR!! '), 'sohbeti sikistir');
  assert.equal(foldTr('İÇ ÇAĞRI ÖĞÜT'), 'ic cagri ogut');
});

test('bütçe: küçük modelde küçük girdi ve kısa özet; çevrimiçi sağlayıcıda geniş', () => {
  const s = budgets(2048), m = budgets(4096), l = budgets(8192), api = budgets(4096, true);
  assert.ok(s.input < m.input && m.input < l.input && l.input < api.input);
  assert.ok(s.maxSummary < m.maxSummary && m.maxSummary <= l.maxSummary);
  /* girdi + istem + çıktı küçük bağlama sığmalı: karakter/3 ≈ token */
  assert.ok(s.input / 3 + 250 + s.maxOut < 2048, 'nctx 2048 taşmaz');
  assert.ok(m.input / 3 + 250 + m.maxOut < 4096, 'nctx 4096 taşmaz');
  assert.deepEqual(budgets(undefined), budgets(4096));
});

test('özetlenecek mesajlar: uygulama komutları ve onay cevapları, hata, kart, canlı ve eski özet dışarıda', () => {
  const xs = [U('Fotosentez nedir?'), A('Işıkla besin üretimidir.'), U('koyu temaya geç', { cmd: true }), A('Tema koyu.', { via: 'Jarvis' }), A('Hata oldu', { err: true }),
    A('kart', { card: true }), A('yazıyor…', { live: true }), A('eski özet', { sum: true, sumText: 'x' }), U('  '), A(''),
    U('özet çıkar', { cmd: true }), A('Kaynakların özeti: bitkiler ışıkla besin üretir.', { title: 'Özet' }), U('komutlar', { cmd: true }), A('Komutlar', { via: 'Komutlar', kind: 'cmds' })];
  assert.deepEqual(summarizable(xs).map((m) => m.text), ['Fotosentez nedir?', 'Işıkla besin üretimidir.', 'özet çıkar', 'Kaynakların özeti: bitkiler ışıkla besin üretir.']);
});

test('arayüz gevezeliği: komut balonu yalnız cevabı da gevezelikse sayılır; içerik üreten komut (stüdyo) içeriktir', () => {
  const jr = A('Tema koyu.', { via: 'Jarvis' }), out = A('Görsel hazır.', { via: 'Görsel' });
  assert.equal(isChatter(jr), true); assert.equal(isChatter(out), false);
  assert.equal(isChatter(U('koyu tema', { cmd: true }), jr), true);
  assert.equal(isChatter(U('kedi çiz', { cmd: true }), out), false);
  assert.equal(isChatter(U('kedi çiz', { cmd: true }), undefined), true, 'cevabı olmayan komut');
  assert.equal(isChatter(U('normal soru'), jr), false);
  assert.equal(isChatter(A('Plan', { via: 'Jarvis', kind: 'jplan' })), true);
  assert.equal(isChatter(A('Ayar kaydedildi.', { via: 'Ayarlar' })), true);
  assert.equal(isChatter(A('Model cevabı')), false); assert.equal(isChatter(null), false);
});

test('döküm: rol adları, ek adları, kırpma; bütçeye sığmazsa tur sayısı sınırlı', () => {
  const one = transcriptChunks([U('Merhaba', { atts: [{ name: 'rapor.pdf' }] }), A('Selam!\n\n```js\nlet a = 1;\n```\nKod budur.')]);
  assert.equal(one.length, 1);
  assert.equal(one[0], 'Kullanıcı: [Ekler: rapor.pdf] Merhaba\nClass: Selam! [kod] Kod budur.');
  const long = Array.from({ length: 60 }, (_, i) => (i % 2 ? A(`Cevap ${i} ` + 'bilgi '.repeat(120)) : U(`Soru ${i} ` + 'konu '.repeat(60))));
  const small = transcriptChunks(long, { input: 2600, clip: 260, maxRounds: 4 });
  assert.ok(small.length >= 2 && small.length <= 4, 'en çok 4 tur: ' + small.length);
  for (const c of small) assert.ok(c.length <= 2600 + 300, 'parça bütçeyi aşmıyor: ' + c.length);
  assert.match(small[0], /^Kullanıcı: Soru 0 /); assert.match(small.at(-1), /Cevap 59/);
  assert.deepEqual(transcriptChunks([]), []); assert.deepEqual(transcriptChunks([U('dur', { cmd: true })]), []);
});

test('özet istemi: önceki özet varsa birleştirmeyi ister; madde ve boyut sınırı yazar', () => {
  const p = summaryPrompt('Kullanıcı: A\nClass: B', '', { points: 5, maxSummary: 600 });
  assert.equal(p.length, 2); assert.equal(p[0].role, 'system'); assert.equal(p[1].role, 'user');
  assert.match(p[1].content, /^KONUŞMA:\nKullanıcı: A\nClass: B/); assert.match(p[1].content, /En çok 5 kısa madde/); assert.match(p[1].content, /600 karakteri geçme/);
  assert.doesNotMatch(p[1].content, /ÖNCEKİ ÖZET/);
  const q = summaryPrompt('Kullanıcı: C', '- eski madde');
  assert.match(q[1].content, /^ÖNCEKİ ÖZET:\n- eski madde\n\nKONUŞMA:/); assert.match(q[1].content, /tek bir özette birleştir/);
  assert.match(p[0].content, /uydurma/);
});

test('özet temizliği: düşünce, başlık ve kapanış atılır; madde biçimi; boyut sınırı; boşsa ""', () => {
  const raw = '<think>düşünüyorum</think>\nÖzet:\n1. Kullanıcı fotosentezi sordu.\n* **Karar:** PDF eklenecek.\n- Sıradaki iş: quiz hazırlamak.\nUmarım yardımcı olur!';
  assert.equal(cleanSummary(raw), '- Kullanıcı fotosentezi sordu.\n- Karar: PDF eklenecek.\n- Sıradaki iş: quiz hazırlamak.');
  assert.equal(cleanSummary(''), ''); assert.equal(cleanSummary('<think>yarım kaldı'), ''); assert.equal(cleanSummary('Özet:'), '');
  const big = Array.from({ length: 40 }, (_, i) => `- Madde ${i} ` + 'x'.repeat(60)).join('\n');
  const cut = cleanSummary(big, 400);
  assert.ok(cut.length <= 400, String(cut.length)); assert.match(cut, /^- Madde 0 /); assert.ok(cut.split('\n').every((l) => l.startsWith('- ')));
  assert.ok(cleanSummary('- ' + 'y'.repeat(900), 300).length <= 300, 'tek uzun madde de kırpılır');
});

test('modelsiz özet: ilk cümleler; sığmazsa en yeni mesajlar ve kullanıcının yazdıkları kalır; önceki özet başta', () => {
  const xs = [U('Fotosentez nedir? Kısaca anlat.'), A('Fotosentez, bitkilerin ışıkla besin üretmesidir. Kloroplastta olur. Su ve CO2 kullanılır.'), U('Peki solunum?'), A('Solunum, besinden enerji elde etmektir.')];
  const d = digest(xs, 1000);
  assert.equal(d, '- Kullanıcı: Fotosentez nedir?\n- Class: Fotosentez, bitkilerin ışıkla besin üretmesidir.\n- Kullanıcı: Peki solunum?\n- Class: Solunum, besinden enerji elde etmektir.');
  const many = Array.from({ length: 50 }, (_, i) => (i % 2 ? A(`Cevap numarası ${i} burada duruyor.`) : U(`Soru numarası ${i} burada duruyor.`)));
  const tight = digest(many, 500);
  assert.ok(tight.length <= 500, String(tight.length)); assert.match(tight, /Cevap numarası 49/); assert.match(tight, /Soru numarası 48/);
  assert.ok((tight.match(/Kullanıcı:/g) || []).length >= (tight.match(/Class:/g) || []).length, 'kullanıcı mesajları öncelikli');
  const withPrev = digest(xs.slice(2), 600, '- Önce fotosentez konuşuldu.');
  assert.match(withPrev, /^- Önce fotosentez konuşuldu\.\n- Kullanıcı: Peki solunum\?/);
  assert.equal(digest([], 500), '');
});

test('sistem notu ve son özetin yeri', () => {
  assert.equal(summaryNote(''), ''); assert.equal(summaryNote('   '), '');
  assert.match(summaryNote('- a'), /^\n\nÖNCEKİ KONUŞMANIN ÖZETİ \(.*\):\n- a$/);
  assert.equal(lastSumIndex([]), -1); assert.equal(lastSumIndex([U('a'), A('ö', { sum: true }), U('b'), A('ö2', { sum: true }), U('c')]), 3);
});

test('bağlam penceresi: özet yokken son 6 içerik mesajı; özet varken özet + sonrası + (yer varsa) özetten önceki son konuşma', () => {
  const xs = Array.from({ length: 10 }, (_, i) => (i % 2 ? A('c' + i) : U('s' + i)));
  assert.deepEqual(contextWindow(xs).pool.map((m) => m.text), ['s4', 'c5', 's6', 'c7', 's8', 'c9']); assert.equal(contextWindow(xs).summary, '');
  const sum = A('Sohbet sıkıştırıldı', { via: 'Sıkıştırma', sum: true, sumText: '- özet maddesi' });
  const cmd = U('sohbeti sıkıştır', { cmd: true });
  const w0 = contextWindow([...xs, cmd, sum]);
  assert.equal(w0.summary, '- özet maddesi'); assert.deepEqual(w0.pool.map((m) => m.text), ['s8', 'c9'], 'komut balonu taşınmaz; son konuşma taşınır');
  const w1 = contextWindow([...xs, cmd, sum, U('yeni soru'), A('yeni cevap')]);
  assert.deepEqual(w1.pool.map((m) => m.text), ['s8', 'c9', 'yeni soru', 'yeni cevap']);
  const after = Array.from({ length: 8 }, (_, i) => (i % 2 ? A('y' + i) : U('x' + i)));
  const w2 = contextWindow([...xs, cmd, sum, ...after]);
  assert.deepEqual(w2.pool.map((m) => m.text), ['x2', 'y3', 'x4', 'y5', 'x6', 'y7'], 'sonrası pencereyi doldurunca eskiler taşınmaz');
  const w3 = contextWindow([...xs, sum, ...after.slice(0, 5)]);
  assert.deepEqual(w3.pool.map((m) => m.text), ['c9', 'x0', 'y1', 'x2', 'y3', 'x4'], 'kalan tek yere en son mesaj');
  /* iki özet: yalnız sonuncusu geçerli */
  const sum2 = A('yine', { via: 'Sıkıştırma', sum: true, sumText: '- ikinci özet' });
  assert.equal(contextWindow([...xs, sum, ...after, sum2, U('son')]).summary, '- ikinci özet');
  assert.deepEqual(contextWindow([]).pool, []); assert.deepEqual(contextWindow(undefined), { summary: '', pool: [] });
});

test('bağlam penceresi: uygulama komutları asıl konuşmayı pencereden itmez; aradaki cevaplar korunur, toplam sınırlıdır', () => {
  const talk = [U('Fotosentez nedir?'), A('Işıkla besin üretimidir.'), U('Nerede olur?'), A('Kloroplastta.')];
  const cmds = [U('koyu tema', { cmd: true }), A('Tema koyu.', { via: 'Jarvis' }), U('hesapla 12*7', { cmd: true }), A('84', { via: 'Jarvis' }), U('ayarlar', { cmd: true }), A('Ayarlar', { via: 'Ayarlar' })];
  const w = contextWindow([...talk, ...cmds, U('Peki solunum?')]);
  assert.deepEqual(w.pool.map((m) => m.text), ['Fotosentez nedir?', 'Işıkla besin üretimidir.', 'Nerede olur?', 'Kloroplastta.', 'koyu tema', 'Tema koyu.', 'hesapla 12*7', '84', 'ayarlar', 'Ayarlar', 'Peki solunum?']);
  /* eski davranışta (son 6 mesaj) model yalnız komutları görürdü */
  const many = Array.from({ length: 20 }, (_, i) => (i % 2 ? A('ok ' + i, { via: 'Jarvis' }) : U('komut ' + i, { cmd: true })));
  const w2 = contextWindow([...talk, ...many, U('son soru')]);
  assert.equal(w2.pool.length, 12, 'en çok 12 mesaj'); assert.equal(w2.pool.at(-1).text, 'son soru');
  /* gevezelik pencerenin başına denk gelirse içerik mesajından başlar */
  const w3 = contextWindow([...cmds, ...talk]);
  assert.deepEqual(w3.pool.map((m) => m.text), talk.map((m) => m.text));
});

test('istem sınırı: bağlamın en çok %30’u cevaba ayrılır', () => {
  assert.equal(promptLimit(2048, 900), 2048 - 614 - 32); assert.equal(promptLimit(2048, 420), 2048 - 420 - 32);
  assert.equal(promptLimit(8192, 700), 8192 - 700 - 32); assert.equal(promptLimit(0, 700), 0); assert.equal(promptLimit(undefined), 0);
});

test('bağlama sığdırma: önce eski geçmiş atılır, sonra en uzun mesaj kırpılır; şimdiki tur korunur', async () => {
  const count = (t) => Math.ceil(String(t).length / 3);
  const sys = { role: 'system', content: 'Kurallar. '.repeat(30) }; /* 300 kr → 100 token */
  const hist = Array.from({ length: 6 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i} ` + 'x'.repeat(596) })); /* her biri ~200 token */
  const qn = { role: 'user', content: 'Son soru nedir?' };
  const all = [sys, ...hist, qn];
  const big = await fitMessages(all, { count, limit: 4000 });
  assert.equal(big.dropped, 0); assert.equal(big.clipped, 0); assert.equal(big.fits, true); assert.deepEqual(big.messages, all); assert.notEqual(big.messages[0], all[0], 'kopya döner');
  const mid = await fitMessages(all, { count, limit: 800 });
  assert.equal(mid.fits, true); assert.ok(mid.tokens <= 800); assert.equal(mid.clipped, 0);
  assert.equal(mid.dropped, 3, 'en eski üç mesaj atıldı: ' + mid.dropped);
  assert.deepEqual(mid.messages.map((m) => m.content.slice(0, 2)), ['Ku', 'm3', 'm4', 'm5', 'So']);
  assert.equal(all.length, 8, 'girdi değişmez');
  /* araç sonucu çok uzun: soru ve araç çağrısı kalır, uzun sonuç kırpılır */
  const tool = [sys, ...hist, qn, { role: 'assistant', content: 'ARAÇ {"name":"web"}' }, { role: 'user', content: 'ARAÇ SONUCU (web):\n' + 'bilgi '.repeat(1000) }];
  const t = await fitMessages(tool, { count, limit: 900 });
  assert.equal(t.fits, true, 'sığar: ' + t.tokens); assert.equal(t.dropped, 6); assert.ok(t.clipped >= 1);
  assert.deepEqual(t.messages.map((m) => m.role), ['system', 'user', 'assistant', 'user']);
  assert.equal(t.messages[1].content, 'Son soru nedir?'); assert.match(t.messages[3].content, /^ARAÇ SONUCU \(web\):/); assert.match(t.messages[3].content, / \[…\]$/);
  /* sistem notu tek başına bile sığmıyor: sistem notunun sonu (kaynak parçaları) kırpılır, soru kalır */
  const huge = [{ role: 'system', content: 'Baş kurallar.\n\nKAYNAK PARÇALARI:\n' + 'kaynak metni '.repeat(800) }, ...hist.slice(0, 2), qn];
  const h = await fitMessages(huge, { count, limit: 600 });
  assert.equal(h.fits, true, String(h.tokens)); assert.equal(h.messages.at(-1).content, 'Son soru nedir?');
  assert.match(h.messages[0].content, /^Baş kurallar\./); assert.match(h.messages[0].content, /bağlama sığmayan kısım atlandı\]$/);
  /* çok parçalı içerik (görsel) dizisi bozulmaz */
  const img = [sys, { role: 'user', content: [{ type: 'text', text: 'Bu ne?' }, { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } }] }];
  const im = await fitMessages(img, { count, limit: 50 });
  assert.ok(Array.isArray(im.messages[1].content)); assert.equal(im.messages[1].content[1].type, 'image_url');
  /* sınır yoksa dokunulmaz */
  assert.equal((await fitMessages(all, { count, limit: 0 })).dropped, 0);
  /* sayaç async olabilir */
  const as = await fitMessages(all, { count: async (x) => Math.ceil(String(x).length / 3), limit: 800 });
  assert.equal(as.dropped, 3);
});

test('otomatik sıkıştırma eşiği ve sonuç satırı', () => {
  assert.equal(autoDue(30, { on: false }), false); assert.equal(autoDue(19, { on: true }), false); assert.equal(autoDue(20, { on: true }), true); assert.equal(autoDue(8, { on: true, min: 8 }), true);
  assert.equal(compactStat([U('abc'), A('defgh'), U('x', { cmd: true })], '- özet'), '2 mesaj (8 karakter) → 6 karakterlik özet');
});

test('yalın istek profili: telefondaki küçük yerel model için kısa geçmiş, araçsız, az kaynak', () => {
  const lite = promptProfile({ kind: 'wllama', nctx: 2048 });
  assert.equal(lite.lite, true); assert.equal(lite.imageHint, false); assert.equal(lite.dropChatter, true);
  assert.ok(lite.keep < 6 && lite.clip < 1200 && lite.chunkMax <= 1500);
  assert.equal(promptProfile({ kind: 'wllama', nctx: 4096, gpu: false }).lite, true, 'geniş bağlam ama ekran kartı yok: yine işlemciyle okur');
  assert.equal(promptProfile({ kind: 'wllama', nctx: 2048, gpu: true }).lite, true, 'dar bağlam: ekran kartı olsa da yalın');
  for (const e of [{ kind: 'wllama', nctx: 4096 }, { kind: 'wllama', nctx: 4096, gpu: true }, { kind: 'wllama', nctx: 8192 }, { kind: 'openai', nctx: 2048 }, { kind: 'openai', nctx: 2048, gpu: false }, { kind: 'server', nctx: 2048 }, { kind: 'demo', nctx: 2048 }, {}])
    assert.deepEqual(promptProfile(e), { lite: false, keep: 6, clip: 1200, cap: 12, dropChatter: false, chunkMax: Infinity, imageHint: true }, JSON.stringify(e));
});

test('selamlaşma / teşekkür: kaynaklara bakmayı gerektirmeyen kısa sözler', () => {
  for (const t of ['Merhaba', 'merhaba!', 'Selam, nasılsın?', 'selam', 'sa', 'günaydın dostum', 'teşekkürler Class', 'çok teşekkür ederim', 'tamam', 'ok', 'jarvis merhaba', 'iyi geceler', 'deneme', 'MERHABA'])
    assert.equal(isSmallTalk(t), true, t);
  for (const t of ['Merhaba, fotosentez nedir?', 'selam özet çıkar', 'Kaynakları özetle', 'tamam devam et', 'merhaba dünya programı yaz', 'teşekkürler, şimdi ikinci bölümü anlat', '', 'merhaba\nbir şey soracağım', 'bu kaynakta selam sözcüğü geçiyor mu'])
    assert.equal(isSmallTalk(t), false, t);
});

test('selamlaşma: emoji, gülen yüz ve parantezle yazılanlar da; yalnız emoji de kaynak gerektirmez', () => {
  for (const t of ['Merhaba 👋', 'Selam :)', 'teşekkürler :)', 'Teşekkürler 🙏', 'tamam 👍', '(merhaba)', 'selam!!!', '👍', ':)', '🙂🙂'])
    assert.equal(isSmallTalk(t), true, t);
  for (const t of ['C++ nedir?', '2+2?', 'Fotosentez nedir? 🙂', '3. bölüm', 'merhaba 👋 özet çıkar'])
    assert.equal(isSmallTalk(t), false, t);
});

test('kısa onay: asistanın sorusuna cevap olabilecek sözler (selamlaşmadan ayrı sorulur)', () => {
  for (const t of ['olur', 'Tamam', 'peki', 'ok', 'evet', 'Evet, anlat', 'evet lütfen', 'tamam devam et', 'tabii', 'tabi ki', 'hadi anlat', 'isterim', '👍', 'tamam 👍', 'OLUR!'])
    assert.equal(isAck(t), true, t);
  for (const t of ['merhaba', 'teşekkürler', 'hayır', 'evet ama önce fotosentezi anlat', 'olur mu', 'anlat bakalım şu konuyu', '', 'evet\nanlat', ':)'])
    assert.equal(isAck(t), false, t);
});

test('okuma ilerlemesi: yüzde ve kalan süre (önbellekteki kısım sayılmaz)', () => {
  assert.equal(readingLabel({}), 'Model soruyu okuyor…');
  assert.equal(readingLabel({ total: 1500, cache: 0, processed: 0, elapsedMs: 0 }), 'Model soruyu okuyor… %0');
  assert.equal(readingLabel({ total: 1500, cache: 300, processed: 700, elapsedMs: 8000 }), 'Model soruyu okuyor… %33 · yaklaşık 16 sn kaldı');
  assert.equal(readingLabel({ total: 1500, cache: 0, processed: 1500, elapsedMs: 9000 }), 'Model soruyu okuyor… %100');
  assert.equal(readingLabel({ total: 4000, cache: 0, processed: 128, elapsedMs: 6000 }), 'Model soruyu okuyor… %3 · yaklaşık 3 dk kaldı');
  assert.equal(readingLabel({ total: 600, cache: 0, processed: 128, elapsedMs: 400 }), 'Model soruyu okuyor… %21', 'çok erken ölçümde süre tahmini verilmez');
  assert.equal(readingLabel({ total: 100, cache: 100, processed: 100, elapsedMs: 10 }), 'Model soruyu okuyor…', 'her şey önbellekteyse okunacak bir şey yok');
});

test('pencere: küçük modelde uygulama gevezeliği ve "kaynak eklendi" notu hiç gönderilmez', () => {
  const U = (text, x = {}) => ({ role: 'user', text, ...x }), A = (text, x = {}) => ({ role: 'assistant', text, ...x });
  const main = [A('**8 kaynak eklendi**', { via: 'Kaynaklar' }), U('Merhaba'), A('Merhaba! Nasıl yardımcı olabilirim?'), U('saat kaç', { cmd: true }), A('Saat 20:43.', { via: 'Jarvis' }), U('Sayfa düzeni nedir?'), A('Karelerin dizilişidir.'), U('Örnek ver'), A('Dokuz karelik ızgara.')];
  assert.deepEqual(contextWindow(main, 4, 2, 6, { dropChatter: true }).pool.map((m) => m.text), ['Sayfa düzeni nedir?', 'Karelerin dizilişidir.', 'Örnek ver', 'Dokuz karelik ızgara.']);
  assert.deepEqual(contextWindow(main.slice(0, 5), 4, 2, 6, { dropChatter: true }).pool.map((m) => m.text), ['Merhaba', 'Merhaba! Nasıl yardımcı olabilirim?']);
  /* geniş modelde pencerenin içindeki gevezelik korunur, ama "kaynak eklendi" notu içerik sayılmaz */
  assert.deepEqual(contextWindow(main.slice(0, 3), 6).pool.map((m) => m.text), ['Merhaba', 'Merhaba! Nasıl yardımcı olabilirim?']);
});

test('hız notu: yerel modelin son cevabında okunan / yazılan token ve süreleri', () => {
  assert.equal(speedNote({}), ''); assert.equal(speedNote(), '');
  assert.equal(speedNote({ promptN: 116, promptMs: 3240, outN: 48, outMs: 6100 }), 'Son cevapta model 116 token okudu (3,2 sn), 48 token yazdı (6,1 sn).');
  assert.equal(speedNote({ promptN: 1400, promptMs: 70400, cacheN: 0, outN: 0 }), 'Son cevapta model 1400 token okudu (70 sn).');
  assert.equal(speedNote({ promptN: 20, promptMs: 600, cacheN: 310, outN: 30, outMs: 4000 }), 'Son cevapta model 20 token okudu (0,6 sn), 30 token yazdı (4,0 sn). 310 token önceki sorudan hazırdı, yeniden okunmadı.');
});

test('özet temizliği: birkaç sözcüklük cevap ("Tamam.") özet sayılmaz', () => {
  for (const t of ['Tamam.', 'Anladım.', '- Tamam.', 'Özet:\nTamam', 'Peki, olur.', '', '   '])
    assert.equal(cleanSummary(t), '', JSON.stringify(t));
  assert.equal(cleanSummary('Kullanıcı fotosentezi sordu.'), '- Kullanıcı fotosentezi sordu.');
  assert.equal(cleanSummary('Özet:\n- Kullanıcı sınav için kısa notlar istiyor.\n- Tamam.'), '- Kullanıcı sınav için kısa notlar istiyor.\n- Tamam.');
});
