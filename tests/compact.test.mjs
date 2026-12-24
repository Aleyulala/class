/* Sohbeti sıkıştır (docs/compact.js): komut tanıma, bütçe, döküm, özet temizliği, modelsiz özet, bağlam penceresi. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { compactIntent, budgets, summarizable, isChatter, transcriptChunks, summaryPrompt, cleanSummary, digest, summaryNote, summaryEnd, lastSumIndex, contextWindow, promptLimit, fitMessages, autoDue, AUTO_MIN, compactStat, foldTr, promptProfile, isSmallTalk, isAck, readingLabel, speedNote, leanIntent, trimUrl } from '../docs/compact.js';

const U = (text, x = {}) => ({ id: 'u' + Math.abs(hash(text)), role: 'user', text, ...x });
const A = (text, x = {}) => ({ id: 'a' + Math.abs(hash(text)), role: 'assistant', text, ...x });
function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }

test('komut tanıma: sıkıştır, durum, geri al, otomatik (Türkçe karakterli ve karaktersiz)', () => {
  for (const t of ['sohbeti sıkıştır', 'Sohbeti sıkıştır.', 'sohbeti sikistir', 'SOHBETİ SIKIŞTIR', 'konuşmayı sıkıştır', 'bağlamı sıkıştır', 'baglami sikistir', 'geçmişi sıkıştır',
    'mesajları sıkıştır', 'eski mesajları sıkıştır', 'sohbeti kısalt', 'sohbeti özetleyip sıkıştır', 'sohbeti özetle ve sıkıştır', 'sohbeti sıkıştırır mısın', 'lütfen sohbeti sıkıştır',
    'bu sohbeti sıkıştır', 'sohbet geçmişini sıkıştır', 'Class, sohbeti sıkıştır', '/sıkıştır', '/compact', 'sohbetimizi toparla', 'sohbeti toparlar mısın', 'bağlamı daralt',
    'sohbeti sıkıştırırmısın', 'sohbeti sıkıştırabilirmisin', 'yazışmayı sıkıştır', 'konuşulanları sıkıştır'])
    assert.deepEqual(compactIntent(t), { kind: 'run' }, t);
  /* sohbetin özeti istenirse de sıkıştırma çalışır (özet sohbete düşer); eskiden kaynak özeti ajanına gidiyordu. soft: "özetle" ile geldi */
  for (const t of ['sohbeti özetle', 'bu sohbeti özetle', 'Sohbeti özetle.', 'konuşmamızı özetler misin', 'yazışmamızı özetle', 'muhabbetimizi özetle', 'sohbetin özetini çıkar', 'konuşmamızın özetini çıkarır mısın',
    'sohbeti özetleyebilir misin', 'konuştuklarımızı özetle', 'sohbeti kısaca özetle', 'sohbeti bana özetle', 'şimdiye kadar konuştuklarımızı özetle', 'bugün konuştuklarımızı özetle', 'sohbeti özetlermisin',
    'sohbetin özetini yapar mısın', 'sohbetin özetini yazar mısın', 'sohbetin özetini versene', 'sohbetin özetini verebilir misin', 'sohbetin özetini çıkarsana', 'sohbet özetini çıkar', 'konuştuklarımızın özetini çıkar'])
    assert.deepEqual(compactIntent(t), { kind: 'run', soft: true }, t);
  for (const t of ['sıkıştırma durumu', 'sohbet özeti', 'sohbet özetini göster', 'bağlam durumu', 'model neyi hatırlıyor', 'sohbet ne kadar uzun'])
    assert.deepEqual(compactIntent(t), { kind: 'status' }, t);
  /* "tamamen" sıradan geri almadır: kayıp varsa uyarı çıkar (uyarıyı görmemiş biri de "özeti tamamen sil" yazabilir) */
  for (const t of ['sıkıştırmayı geri al', 'sikistirmayi geri al', 'sıkıştırmayı kaldır', 'sohbet özetini sil', 'sohbet özetini kaldır', 'sıkıştırmayı sil', 'sıkıştırmayı tamamen sil', 'sıkıştırmayı tamamen kaldır', 'sohbet özetini tamamen sil'])
    assert.deepEqual(compactIntent(t), { kind: 'undo' }, t);
  /* kibar biçimler de geri almadır; olumsuzu ve başka nesne değildir */
  for (const t of ['sıkıştırmayı geri alır mısın', 'sıkıştırmayı geri alırmısın', 'sıkıştırmayı geri alabilir misin', 'sıkıştırmayı geri alsana', 'sıkıştırmayı kaldırır mısın', 'sıkıştırmayı kaldırabilir misiniz',
    'sıkıştırmayı iptal eder misin', 'sıkıştırmayı iptal etsene', 'sıkıştırmayı siler misin', 'sohbet özetini siler misin', 'sohbet özetini silebilir misin', 'sohbet özetini unutur musun', 'Jarvis, sıkıştırmayı geri alır mısın lütfen'])
    assert.deepEqual(compactIntent(t), { kind: 'undo' }, t);
  for (const t of ['sıkıştırmayı geri alma', 'sıkıştırmayı silme', 'sohbet özetini unutma', 'özeti siler misin', 'sıkıştırmayı geri alır', 'sıkıştırmayı geri almış mısın'])
    assert.notEqual(compactIntent(t)?.kind, 'undo', t);
  for (const t of ['sıkıştırmayı kalıcı olarak kaldırır mısın', 'sohbet özetini yine de siler misin'])
    assert.deepEqual(compactIntent(t), { kind: 'undo', force: true }, t);
  /* özetlenen mesajlar cihazda yokken sorulan onayın cevabı */
  for (const t of ['sıkıştırmayı kalıcı olarak kaldır', 'sikistirmayi kalici olarak kaldir', 'Sıkıştırmayı kalıcı olarak kaldır.', 'sohbet özetini kalıcı olarak sil', 'sıkıştırmayı yine de kaldır'])
    assert.deepEqual(compactIntent(t), { kind: 'undo', force: true }, t);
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
  for (const t of ['', 'sıkıştır', 'pdf sıkıştır', 'bu dosyayı sıkıştır', 'videoyu sıkıştır', 'görseli sıkıştır', 'özet çıkar', 'özetle', 'kaynakları özetle', 'bu pdfi özetle', 'notları özetle', 'sohbeti özetle ve fotosentezi anlat',
    /* nesnesiz ya da gündelik anlamı başka olan sözler modele gider: kalıcı ayarı açmaz, sıkıştırma başlatmaz, başka özetleri silmez */
    'kendin kısalt', 'kendin toparla', 'otomatik kısalt', 'otomatik toparla', 'Class, kendin kısalt lütfen', 'mesajları kısalt', 'konuşmayı toparla', 'konuşmayı kısalt', 'geçmişi kısalt',
    'cevabı kısalt', 'bunu kısalt', 'özeti sil', 'özeti kaldır', 'özetini sil', 'özeti unut', 'özeti kalıcı olarak sil', 'kalıcı olarak kaldır',
    /* "konuşma / yazışma / muhabbet" kaynaklardaki bir söyleşi, ders kaydı ya da yazışma dökümü de olabilir: sohbet sıkıştırma başlamaz */
    'konuşmayı özetle', 'bu konuşmayı özetle', 'konuşmanın özetini çıkar', 'bu konuşmanın özetini çıkarır mısın', 'mesajları özetle', 'bağlamı özetle',
    'yazışmayı özetle', 'bu yazışmayı özetle', 'konuşulanları özetle', 'muhabbeti özetle', 'yazışmanın özetini çıkar', 'muhabbetin özetini çıkar', 'toplantıda konuşulanları özetle', 'whatsapp sohbetini özetle',
    /* Türkçe olmayan ekler komut sayılmaz */
    'sohbetin özetini yapır mısın', 'sohbetin özetini versana', 'sohbetin özetini verabilir misin',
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
  assert.equal(AUTO_MIN, 16, 'kullanıcıya "yaklaşık her 16 mesajda" denir; eşik tek yerde');
  assert.equal(autoDue(30, { on: false }), false); assert.equal(autoDue(15, { on: true }), false); assert.equal(autoDue(16, { on: true }), true); assert.equal(autoDue(8, { on: true, min: 8 }), true);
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

test('hız notu: yerel modelin son cevabında okuma / yazma süreleri, sade sözlerle', () => {
  assert.equal(speedNote({}), ''); assert.equal(speedNote(), '');
  assert.equal(speedNote({ promptN: 116, promptMs: 3240, outN: 48, outMs: 6100 }), 'Son cevapta model soruyu 3,2 sn okudu (116 sözcük parçası), cevabı 6,1 sn yazdı (48 sözcük parçası).');
  assert.equal(speedNote({ promptN: 1400, promptMs: 70400, cacheN: 0, outN: 0 }), 'Son cevapta model soruyu 70 sn okudu (1400 sözcük parçası).');
  assert.equal(speedNote({ promptN: 20, promptMs: 600, cacheN: 310, outN: 30, outMs: 4000 }), 'Son cevapta model soruyu 0,6 sn okudu (20 sözcük parçası), cevabı 4,0 sn yazdı (30 sözcük parçası). 310 sözcük parçası önceki sorudan hazırdı, yeniden okunmadı.');
  assert.doesNotMatch(speedNote({ promptN: 5, promptMs: 100, outN: 5, outMs: 100 }), /token/);
});

test('özet temizliği: birkaç sözcüklük cevap ("Tamam.") özet sayılmaz', () => {
  for (const t of ['Tamam.', 'Anladım.', '- Tamam.', 'Özet:\nTamam', 'Peki, olur.', '', '   '])
    assert.equal(cleanSummary(t), '', JSON.stringify(t));
  assert.equal(cleanSummary('Kullanıcı fotosentezi sordu.'), '- Kullanıcı fotosentezi sordu.');
  assert.equal(cleanSummary('Özet:\n- Kullanıcı sınav için kısa notlar istiyor.\n- Tamam.'), '- Kullanıcı sınav için kısa notlar istiyor.\n- Tamam.');
});

test('özet temizliği: madde imli satır içeriktir; başlık biçimleri ("**Özet:**", "İşte …:") atılır', () => {
  /* geçerli maddeler: önceden "Özet…", "Başka bir…", "Elbette…" ile başladığı için sessizce düşüyordu */
  const keep = ['Özet 12 Mart sınavı için hazırlandı.', 'Özet istendi ve 5 madde verildi.', 'Aşağıda adı geçen PDF eklendi.', 'Başka bir kaynak daha eklenecek.', 'Elbette sınav tarihi 12 Mart olarak kaldı.'];
  const out = cleanSummary(keep.map((l) => '- ' + l).join('\n'));
  for (const l of keep) assert.ok(out.includes('- ' + l), 'kaldı mı: ' + l);
  /* madde imi olmadan, ortadaki satırlar da kalır */
  const mid = cleanSummary('Kullanıcı sınava hazırlanıyor.\nElbette sınav tarihi 12 Mart olarak kaldı.\nSıradaki iş quiz hazırlamak.');
  assert.match(mid, /- Elbette sınav tarihi 12 Mart olarak kaldı\./);
  /* başlık biçimleri */
  assert.equal(cleanSummary('**Özet:**\n- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.'), '- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.');
  assert.equal(cleanSummary('**Konuşma Özeti**\n- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.'), '- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.');
  assert.equal(cleanSummary('İşte konuşmanın özeti:\n- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.'), '- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.');
  assert.equal(cleanSummary('İşte özet\n- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.\nBaşka bir sorun olursa söyle.'), '- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.');
  assert.equal(cleanSummary('Tabii ki!\n1) Kullanıcı fotosentezi sordu.\n2) PDF eklenecek, karar verildi.\nUmarım işine yarar.'), '- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.');
  assert.equal(cleanSummary('## Özet\n*Özet:*\n- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.'), '- Kullanıcı fotosentezi sordu.\n- PDF eklenecek, karar verildi.');
});

test('modelsiz özet art arda: önceki özetin en eski maddeleri atılır, aradaki dönem tümden silinmez', () => {
  const period = (name, n) => Array.from({ length: n }, (_, i) => (i % 2 ? A(`${name} dönemi cevap ${i} burada.`) : U(`${name} dönemi soru ${i} burada.`)));
  const count = (text, name) => (text.match(new RegExp(name + ' dönemi', 'g')) || []).length;
  const d1 = digest(period('BİRİNCİ', 8), 600);
  const d2 = digest(period('İKİNCİ', 8), 600, d1);
  const d3 = digest(period('ÜÇÜNCÜ', 8), 600, d2);
  assert.ok(d3.length <= 600, String(d3.length));
  assert.ok(count(d3, 'ÜÇÜNCÜ') >= 4, 'en yeni dönem ağırlıkta: ' + count(d3, 'ÜÇÜNCÜ'));
  assert.ok(count(d3, 'İKİNCİ') >= 1, 'aradaki dönem tümden silinmedi: ' + d3);
  assert.ok(count(d3, 'İKİNCİ') >= count(d3, 'BİRİNCİ'), 'en eski dönem daha yeni dönemden fazla yer tutmaz');
  /* model özeti kısaysa bütün maddeleri taşınır */
  const model = '- Kullanıcı sınava hazırlanıyor.\n- Sınav 12 Mart.\n- Quiz hazırlanacak.';
  const d = digest(period('YENİ', 4), 1000, model);
  for (const l of model.split('\n')) assert.ok(d.includes(l), l);
});

test('sistem notunda özetin bittiği yer', () => {
  assert.equal(summaryEnd(''), 0); assert.equal(summaryEnd('Kurallar. Özet yok.'), 0);
  const sys = 'Kurallar.' + summaryNote('- Fotosentez konuşuldu.\n- Sınav 12 Mart.') + '\n\nKAYNAK PARÇALARI:\n[1] uzun metin';
  assert.equal(sys.slice(0, summaryEnd(sys)).endsWith('- Sınav 12 Mart.'), true);
  const only = 'Kurallar.' + summaryNote('- Tek madde burada.');
  assert.equal(summaryEnd(only), only.length);
});

test('bağlama sığdırma, araç turları: soru atılmaz; önce araç sonuçları kırpılır; sistem notunun başı (kurallar + özet) korunur', async () => {
  const count = (t) => Math.ceil(String(t).length / 3);
  const head = 'ARAÇLAR: web, not, kaynak. '.repeat(20) + 'Kurallar: uydurma.' + summaryNote('- Kullanıcı çizgi roman hazırlıyor.\n- Sayfa düzeni 6 kare olacak.');
  const sys = { role: 'system', content: head + '\n\nKAYNAK PARÇALARI:\n' + 'kaynak metni '.repeat(500) }; /* ~7.300 kr */
  const hist = [{ role: 'user', content: 'eski soru ' + 'x'.repeat(300) }, { role: 'assistant', content: 'eski cevap ' + 'y'.repeat(300) }];
  const qn = { role: 'user', content: 'Panel sayısı kaç olmalı, kaynaklara ve webe bak?' };
  const round = (i) => [{ role: 'assistant', content: `ARAÇ {"name":"web","arguments":{"q":"tur ${i}"}}` }, { role: 'user', content: `ARAÇ SONUCU (web) tur ${i}:\n` + 'sonuç bilgisi '.repeat(430) }]; /* ~6.000 kr */
  for (const [rounds, limit] of [[1, 3164], [2, 3164], [3, 7260], [3, 3164]]) {
    const msgs = [sys, ...hist, qn, ...Array.from({ length: rounds }, (_, i) => round(i + 1)).flat()];
    const r = await fitMessages(msgs, { count, limit, turnAt: 3 });
    const tag = `tur=${rounds} sınır=${limit}`;
    assert.equal(r.fits, true, tag + ' sığar: ' + r.tokens);
    assert.ok(r.messages.some((m) => m.content === qn.content), tag + ': soru modele gidiyor');
    assert.match(r.messages[0].content, /Sayfa düzeni 6 kare olacak\./, tag + ': özet duruyor');
    assert.match(r.messages[0].content, /^ARAÇLAR: web, not, kaynak\./, tag + ': araç listesi başta');
    assert.match(r.messages.at(-1).content, new RegExp(`^ARAÇ SONUCU \\(web\\) tur ${rounds}:`), tag + ': son araç sonucu duruyor');
    assert.ok(!r.messages.some((m) => /^eski (soru|cevap)/.test(m.content)), tag + ': eski geçmiş atıldı');
    /* roller: çağrı ve sonucu birlikte kalır ya da birlikte gider */
    const roles = r.messages.slice(r.messages.findIndex((m) => m.content === qn.content) + 1).map((m) => m.role).join(',');
    assert.match(roles, /^(assistant,user)(,assistant,user)*$/, tag + ': ' + roles);
  }
  /* iki araç sonucu varken yük paylaşılır: biri tabana inip öbürü tam kalmaz */
  const two = await fitMessages([sys, qn, ...round(1), ...round(2)], { count, limit: 3164, turnAt: 1 });
  const lens = two.messages.filter((m) => /^ARAÇ SONUCU/.test(m.content)).map((m) => m.content.length);
  assert.equal(lens.length, 2); assert.ok(Math.min(...lens) > 600, 'ikisi de okunur uzunlukta: ' + lens);
  /* turnAt verilmezse eski davranış: yalnız son mesaj kesin korunur */
  const plain = await fitMessages([sys, ...hist, qn], { count, limit: 500 });
  assert.equal(plain.fits, true); assert.equal(plain.messages.at(-1).content, qn.content);
  /* hiçbir şekilde sığmıyorsa: sistem notunun korunan başı da kırpılır, soru yine kalır */
  const tiny = await fitMessages([sys, qn, ...round(1)], { count, limit: 260, turnAt: 1 });
  assert.ok(tiny.messages.some((m) => m.content === qn.content)); assert.match(tiny.messages[0].content, /bağlama sığmayan kısım atlandı\]$/);
});

test('bağlama sığdırma: kullanıcının sorusu kaynak parçalarından önce kırpılmaz; özetin son sözcüğü kesilmez', async () => {
  const count = (t) => Math.ceil(String(t).length / 3);
  const sum = summaryNote('- Kullanıcı hücre zarını çalışıyor.\n- Sınav tarihi 12 Mart.');
  const head = 'Kurallar: uydurma, kaynağa dayan. '.repeat(8) + sum;
  const sys = { role: 'system', content: head + '\n\nKAYNAK PARÇALARI:\n' + 'kaynak metni '.repeat(700) }; /* ~9.400 kr */
  const ask = 'Yapıştırdığım metinde ' + 'hücre zarı seçici geçirgendir ve '.repeat(20) + 'çelişen yeri bul ve yalnız onu iki cümleyle açıkla.'; /* ~700 kr; asıl istek son cümlede */
  const qn = { role: 'user', content: ask };
  /* ajan turu (sorunun yeri bildirilir): önce kaynak parçaları kısalır, soru tam gider (2.1.29 ilk hâlinde soru ~235 karaktere iniyordu) */
  const r = await fitMessages([sys, qn], { count, limit: 3164, turnAt: 1 });
  assert.equal(r.fits, true); assert.equal(r.messages[1].content, ask, 'soru tam');
  assert.match(r.messages[0].content, /bağlama sığmayan kısım atlandı\]$/); assert.match(r.messages[0].content, /Sınav tarihi 12 Mart\./);
  /* araç sonucu varken: önce araç sonucu, sonra kaynak parçaları; soru yine tam */
  const tool = [sys, qn, { role: 'assistant', content: 'ARAÇ {"name":"web"}' }, { role: 'user', content: 'ARAÇ SONUCU (web):\n' + 'sonuç bilgisi '.repeat(600) }];
  const t = await fitMessages(tool, { count, limit: 3164, turnAt: 1 });
  assert.equal(t.fits, true); assert.equal(t.messages[1].content, ask); assert.match(t.messages.at(-1).content, / \[…\]$/);
  /* çok dar bağlam: kaynak parçalarının tamamı atılır, özet son sözcüğüyle kalır ("12 Mart." → "12" olmaz); soru ancak bundan sonra kırpılır */
  const limit = Math.ceil(head.length / 3) + 8 + 16 + 20 + 100;
  const n = await fitMessages([sys, qn], { count, limit, turnAt: 1 });
  assert.equal(n.fits, true, 'sığar: ' + n.tokens + ' / ' + limit);
  assert.match(n.messages[0].content, /- Sınav tarihi 12 Mart\.\n\[… bağlama sığmayan kısım atlandı\]$/, 'özetin son sözcüğü duruyor');
  assert.doesNotMatch(n.messages[0].content, /KAYNAK PARÇALARI/);
  assert.match(n.messages[1].content, /^Yapıştırdığım metinde .* \[…\]$/s, 'başka yer kalmayınca soru kırpılır');
  assert.ok(n.clipped < 12, 'aynı not yeniden yeniden kırpılmaz: ' + n.clipped);
  /* sorunun yeri bildirilmezse (yan çağrılar): son mesaj uzun bir araç sonucu da olabilir, ilk o kırpılır */
  const side = await fitMessages([sys, { role: 'user', content: 'ARAÇ SONUCU (web):\n' + 'sonuç bilgisi '.repeat(600) }], { count, limit: 3164 });
  assert.equal(side.fits, true); assert.match(side.messages[1].content, / \[…\]$/);
});

test('özet temizliği: "siz"li kapanış cümleleri de atılır; içerik satırları kalır', () => {
  for (const out of ['Başka bir sorunuz var mı?', 'Başka bir sorunuz varsa sorabilirsiniz.', 'Başka bir konuda yardımcı olabilir miyim?', 'Başka bir isteğiniz olursa buradayım.', 'Başka bir sorun olursa söyle.'])
    assert.equal(cleanSummary(`- Kullanıcı sınav için kısa notlar istiyor.\n- Sınav tarihi 12 Mart olarak belirlendi.\n${out}`), '- Kullanıcı sınav için kısa notlar istiyor.\n- Sınav tarihi 12 Mart olarak belirlendi.', out);
  for (const keep of ['Başka bir konuya geçilmedi.', 'Başka bir şeye gerek kalmadı.', 'Başka bir kaynak daha eklenecek.'])
    assert.match(cleanSummary(`- Kullanıcı sınav için kısa notlar istiyor.\n- ${keep}`), new RegExp(keep.replace(/\./g, '\\.')), keep);
});

test('okuma ilerlemesi: başlık değiştirilebilir (sıkıştırma kendi sözünü kullanır)', () => {
  assert.equal(readingLabel({ total: 100, cache: 0, processed: 50, elapsedMs: 4000 }, 'eski mesajlar okunuyor'), 'eski mesajlar okunuyor %50 · yaklaşık 4 sn kaldı');
  assert.equal(readingLabel({}, 'eski mesajlar okunuyor'), 'eski mesajlar okunuyor');
});

test('sonuç satırı: süzülmüş liste yeniden süzülmez (sayı, özet mesajındaki sayıyla aynı kalır)', () => {
  const xs = [U('Fotosentez nedir?'), A('Işıkla besin üretimidir.'), U('koyu temaya geç', { cmd: true }), A('Tema koyu.', { via: 'Jarvis' }), U('özet çıkar', { cmd: true }), A('Kaynakların özeti: bitkiler ışıkla besin üretir.', { title: 'Özet' })];
  const list = summarizable(xs);
  assert.equal(list.length, 4);
  /* süzülmüş listede komut balonu ("özet çıkar") cevabından koparsa yeniden süzmek onu gevezelik sayabilir: filtered bunu önler */
  assert.match(compactStat(list, 'x'.repeat(10), { filtered: true }), /^4 mesaj \(/);
  assert.match(compactStat(xs, 'x'.repeat(10)), /^4 mesaj \(/);
  assert.match(compactStat([list[0], list[2]], 'ab', { filtered: true }), /^2 mesaj \(.* → 2 karakterlik özet$/);
  assert.match(compactStat([list[0], list[2]], 'ab'), /^1 mesaj \(/, 'süzülmemiş çağrıda cevabı olmayan komut balonu sayılmaz');
});

test('yalın kip: "bunu not al" ve adresli kısa mesaj modele gitmeden tanınır; kendi notu, uzun soru ve YouTube karışmaz', () => {
  for (const t of ['bunu not al', 'Bunu not al.', 'bunu nota ekle', 'şunu not et', 'bunu nota kaydet', 'bunu notlarıma ekle', 'bunu not alır mısın', 'onu notlara ekle lütfen', 'BUNU NOT AL', 'lütfen bunu not al',
    'Jarvis, bunu not al', 'bunu not alırmısın', 'bunu not alabilir misin', 'bunu not alsana', 'bunu not olarak kaydeder misin', 'bunu da not al'])
    assert.deepEqual(leanIntent(t), { kind: 'noteLast', explicit: false }, t);
  /* cevabı açıkça gösteren cümle: her motorda modele gitmeden çalışır (iyelik ekli, uyandırma sözcüklü, "da"lı yazımlar da) */
  for (const t of ['son cevabı notlara kaydet', 'cevabı nota kaydeder misin', 'son cevabı not al', 'bu cevabı not olarak kaydet', 'son yanıtı notlara ekle', 'bu mesajı nota kaydet', 'Son cevabı notlara kaydet.',
    'son cevabını not al', 'Jarvis, son cevabı not al', 'hey class son cevabı notlara ekle', 'şimdi son cevabı not al', 'son cevabı da not al', 'son cevabı lütfen notlara kaydet', 'son yanıtını notlara kaydedebilir misin'])
    assert.deepEqual(leanIntent(t), { kind: 'noteLast', explicit: true }, t);
  assert.equal(leanIntent('bunu not olarak kaydeter misin'), null, 'yanlış yazım komut sayılmaz');
  assert.deepEqual(leanIntent('https://example.com ne anlatıyor'), { kind: 'url', url: 'https://example.com' });
  /* parantezle biten adres bozulmaz; yalnız eşi olmayan ")" atılır */
  assert.deepEqual(leanIntent('https://tr.wikipedia.org/wiki/Merkür_(gezegen) ne anlatıyor'), { kind: 'url', url: 'https://tr.wikipedia.org/wiki/Merkür_(gezegen)' });
  assert.deepEqual(leanIntent('(https://example.com/yazi) ne anlatıyor'), { kind: 'url', url: 'https://example.com/yazi' });
  assert.deepEqual(leanIntent('https://example.com/a_(b)_c nedir'), { kind: 'url', url: 'https://example.com/a_(b)_c' });
  assert.deepEqual(leanIntent('https://example.com adresine git'), { kind: 'url', url: 'https://example.com' }, '"git" fiili komut sayılmaz');
  /* tırnağa alınarak yapıştırılan adres de sayfa sorusudur (koddan sayılmaz); tırnak adrese karışmaz */
  for (const t of ['"https://example.com/yazi" ne anlatıyor', "'https://example.com/yazi' ne anlatıyor", '“https://example.com/yazi” ne anlatıyor', '«https://example.com/yazi» ne anlatıyor', '`https://example.com/yazi` ne anlatıyor',
    'şu sayfa: "https://example.com/yazi" ne diyor', '<https://example.com/yazi> ne anlatıyor', 'bu ne: "https://example.com/yazi".'])
    assert.deepEqual(leanIntent(t), { kind: 'url', url: 'https://example.com/yazi' }, t);
  assert.equal(trimUrl('https://example.com/yazi”'), 'https://example.com/yazi');
  assert.equal(trimUrl('https://example.com/yazi".'), 'https://example.com/yazi');
  assert.equal(trimUrl("https://example.com/x_(y)')"), 'https://example.com/x_(y)');
  /* tırnak kodun içindeyse (atama, çağrı, dizi, nesne) sayfa sorusu değildir */
  for (const t of ['const u = "https://example.com/a" ne yapar', 'window.open("https://example.com") çalışmıyor', "open('https://example.com') ne yapar", '["https://example.com/a"] nedir', '{"url": "https://example.com/a"} nedir',
    'x = \'https://example.com\' hata veriyor', 'a + "https://example.com" olur mu'])
    assert.equal(leanIntent(t), null, JSON.stringify(t));
  /* kod / komut sorusu, yerel adres ve gerçek olmayan adres sayfa okuma isteği değildir: modele gider */
  for (const t of ['curl https://api.github.com ne yapar', 'git clone https://github.com/a/b.git komutu ne yapar', "fetch('https://api.example.com') neden hata veriyor", 'http://localhost:3000 açılmıyor neden',
    'http ile https://... arasındaki fark nedir', 'http://192.168.1.1 açılmıyor', 'href="https://example.com" ne demek', 'wget https://example.com/a.zip nasıl kullanılır', 'npm install https://github.com/a/b neden olmuyor'])
    assert.equal(leanIntent(t), null, JSON.stringify(t));
  assert.equal(trimUrl('https://example.com/a?b=1.'), 'https://example.com/a?b=1');
  assert.equal(trimUrl('https://example.com/yazi).'), 'https://example.com/yazi');
  assert.equal(trimUrl('https://tr.wikipedia.org/wiki/Merkür_(gezegen)'), 'https://tr.wikipedia.org/wiki/Merkür_(gezegen)');
  assert.equal(trimUrl('https://example.com/x_(y)),'), 'https://example.com/x_(y)');
  assert.equal(trimUrl('https://example.com/liste]'), 'https://example.com/liste');
  assert.deepEqual(leanIntent('https://example.com'), { kind: 'url', url: 'https://example.com' });
  assert.deepEqual(leanIntent('bu sayfayı oku: https://example.com/a?b=1.'), { kind: 'url', url: 'https://example.com/a?b=1' });
  assert.deepEqual(leanIntent('bu linki kaynak olarak ekle https://example.com/yol'), { kind: 'url', url: 'https://example.com/yol' });
  for (const t of ['', 'https://youtu.be/abc123 kaynak ekle', 'https://www.youtube.com/watch?v=abc123 ne anlatıyor', 'not al: süt al', 'Kira ödemesi 5’inde diye not al', 'bunu aklında tut', 'bunu kopyala',
    'bunu sesli oku', 'notlarımı özetle', 'bunu not almak ister misin', 'toplantıyı not al', 'bunu nota ekleme', 'merhaba', 'fotosentez nedir', 'bunu not al\nikinci satır',
    'şu hatayı alıyorum: Failed to load resource https://cdn.x/y.js net::ERR_BLOCKED nasıl çözerim', 'https://example.com adresindeki sitenin tasarımına benzer bir site yapmak için hangi adımları izlemeliyim anlatır mısın'])
    assert.equal(leanIntent(t), null, JSON.stringify(t));
});

test('leanIntent: kod satırındaki tırnaklı adres sayfa sorusu değildir; adresin içindeki ’ ` « adresi kesmez', () => {
  for (const q of ['baseURL: "https://api.example.com/v1" ne demek', "url: 'https://example.com/a' ne işe yarar", '"homepage": "https://example.com/" ne demek', '"url": "https://example.com/a" ne işe yarar',
    'base_url: "https://example.com/a" ne demek', 'echo "https://example.com/a" ne yapar', 'return "https://example.com/a" ne demek', 'print "https://example.com/a" ne yazar', '#define URL "https://example.com/a" ne demek',
    'open "https://example.com/a" ne yapar', 'case "https://example.com/a": ne demek', 'proxy_pass "https://example.com/a"; ne yapar', '"https://example.com/api/" + id ne döndürür', 'f(a, "https://example.com/x") ne döndürür'])
    assert.equal(leanIntent(q), null, q);
  /* düz yazı: iki nokta ya da virgülden sonra tırnağa alınmış adres */
  assert.deepEqual(leanIntent('şu sayfa: "https://example.com/haber" ne diyor'), { kind: 'url', url: 'https://example.com/haber' });
  assert.deepEqual(leanIntent('şuna bak, "https://example.com/haber" ne diyor'), { kind: 'url', url: 'https://example.com/haber' });
  assert.deepEqual(leanIntent('adres: “https://example.com/haber” özetle'), { kind: 'url', url: 'https://example.com/haber' });
  assert.deepEqual(leanIntent('link: "https://example.com/haber" ne anlatıyor'), { kind: 'url', url: 'https://example.com/haber' });
  /* adresin içindeki kıvrık kesme, ters tırnak ve « adresi kesmez; yalnız aynı türden açılış tırnağı varsa kapanışta biter */
  assert.deepEqual(leanIntent('https://tr.wikipedia.org/wiki/Türkiye’nin_illeri nedir'), { kind: 'url', url: 'https://tr.wikipedia.org/wiki/Türkiye’nin_illeri' });
  assert.deepEqual(leanIntent('https://example.com/a`b nedir'), { kind: 'url', url: 'https://example.com/a`b' });
  assert.deepEqual(leanIntent('https://example.com/a«b nedir'), { kind: 'url', url: 'https://example.com/a«b' });
  assert.deepEqual(leanIntent('“https://example.com/haber” ne anlatıyor'), { kind: 'url', url: 'https://example.com/haber' });
  assert.deepEqual(leanIntent('«https://example.com/haber» ne anlatıyor'), { kind: 'url', url: 'https://example.com/haber' });
  assert.deepEqual(leanIntent('‘https://example.com/haber’ ne anlatıyor'), { kind: 'url', url: 'https://example.com/haber' });
});
