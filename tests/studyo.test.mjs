/* Çalışma çıktıları: modelin yarım / sarılı cevabı, düz yazı özeti ve "quizi göster" sözleri */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseJson, normalize, outline, demo, TYPES } from '../docs/rich.js';
import { outputOpen, mediaOpen, classify } from '../docs/agents/route.js';

const O = ['Ribozom', 'Mitokondri', 'Çekirdek', 'Golgi'];
const Q = (n) => ({ title: 'Hücre', questions: Array.from({ length: n }, (_, i) => ({ q: `Soru ${i + 1}?`, options: O, answer: 1, explanation: `Açıklama ${i + 1} [a] {b} "c"` })) });
const n = (text, type = 'quiz') => { const d = normalize(type, parseJson(text, type)); return [d.title, (d.questions || d.cards || d.branches || d.turns || d.points).length]; };

test('tam cevap: kod çiti, önce / sonra düz yazı, sondaki virgül', () => {
  const j = JSON.stringify(Q(3));
  for (const t of [j, '```json\n' + j + '\n```', `İşte {quiz}: \n${j}\nBaşka [soru] ister misin?`, j.replace(/\}\]\}$/, '},]}'), `[Düşünüyorum] ${j}`]) assert.deepEqual(n(t), ['Hücre', 3], t.slice(0, 40));
});
test('sarılmış nesne ve yalın dizi', () => {
  const q = Q(2);
  assert.deepEqual(n(JSON.stringify({ quiz: q })), ['Hücre', 2]); assert.deepEqual(n(JSON.stringify({ title: 'Dış', quiz: { questions: q.questions } })), ['Dış', 2]);
  assert.deepEqual(n(JSON.stringify(q.questions)), ['Quiz', 2]); assert.deepEqual(n(JSON.stringify({ title: 'Hücre', sorular: q.questions })), ['Hücre', 2]);
  assert.deepEqual(n(JSON.stringify({ title: 'T', etiketler: ['a', 'b'], sonuc: { quiz: q.questions } })), ['T', 2], 'yazı dizisi soru listesi sanılmaz');
  assert.deepEqual(n(JSON.stringify([{ front: 'a', back: 'b' }, { front: 'c', back: 'd' }]), 'cards'), ['Bilgi kartları', 2]);
});
test('yarıda kesilen cevap: tamamlanan sorular kalır, yarım soru (şıklarının ortasında kesilse de) atılır', () => {
  const j = JSON.stringify(Q(4)), at = (s) => j.slice(0, j.indexOf(s));
  assert.deepEqual(n(at('Soru 4') + 'Soru 4?","options":["Ribozom","Mitok'), ['Hücre', 3]); assert.deepEqual(n(at('"answer":1,"explanation":"Açıklama 3')), ['Hücre', 2]);
  assert.deepEqual(n('```json\n' + at('Açıklama 2')), ['Hücre', 1]); assert.deepEqual(n(JSON.stringify(Q(3).questions).slice(0, -30)), ['Quiz', 2], 'yalın dizi de');
  assert.deepEqual(n('{"quiz":' + at('Soru 3')), ['Hücre', 2], 'sarılmış da');
  assert.throws(() => n(at('Soru 1')), (e) => !/JSON|Unexpected|position/i.test(e.message) && /[çğıöşü]/.test(e.message));
  assert.deepEqual(n('{"title":"Harita","branches":[{"title":"A","children":["x","y"]},{"title":"B","children":["z"]},{"title":"C","children":["k","l', 'map'), ['Harita', 2]);
});
test('ortadaki bir soru bozuksa yalnız o atılır', () => {
  const j = JSON.stringify(Q(3)).replace('"Soru 2?"', '"Soru "iki" nedir?"'); assert.deepEqual(n(j), ['Hücre', 2]);
  assert.deepEqual(n(JSON.stringify(Q(2)).replace('Soru 1?', 'Soru\n1?')), ['Hücre', 2], 'yazının içindeki ham satır sonu');
});
test('hiç çıktı yoksa sade Türkçe hata', () => { for (const t of ['', 'Elbette, hazırlıyorum.', '{', '[]', 'null', '{"title":"x"}']) assert.throws(() => n(t), (e) => !/JSON|Unexpected|undefined|not iterable|position/i.test(e.message), t); });

test('düz yazı özeti: içerik eksiksiz, sorular ve cevaplar açıklamalardan önce', () => {
  const t = outline('quiz', normalize('quiz', Q(3)));
  for (const x of ['Soru 3?', 'A) Ribozom', 'B) Mitokondri', 'Açıklama 3']) assert.ok(t.includes(x), x);
  assert.match(t, /Soru 3: Soru 3\?\n.*D\) Golgi\n.*cevap: B\) Mitokondri/i); assert.ok(t.indexOf('Soru 3?') < t.indexOf('Açıklama 1'));
  assert.match(outline('cards', { cards: [{ front: 'Hücre', back: 'Yapı birimi' }] }), /Hücre.*Yapı birimi/s);
  assert.match(outline('map', { branches: [{ title: 'Organel', children: ['Ribozom', 'Golgi'] }] }), /Organel.*Ribozom.*Golgi/s);
  assert.match(outline('infographic', { subtitle: 'Alt', points: [{ emoji: '🌱', title: 'Bitki', text: 'Üretir' }], takeaway: 'Son' }), /Alt.*Bitki.*Üretir.*Son/s);
  assert.match(outline('podcast', { turns: [{ speaker: 'Ayşe', text: 'Selam' }, { speaker: 'Can', text: 'Merhaba' }] }), /Ayşe.*Selam.*Can.*Merhaba/s);
  const src = [{ title: 'K', text: 'Hücre canlının en küçük yapı birimidir. Mitokondri hücrenin enerji santralidir. Ribozom protein sentezler ve hücrede bolca bulunur.' }];
  for (const k of Object.keys(TYPES)) assert.ok(outline(k, normalize(k, demo(k, src))).length > 40, k);
  for (const bad of [undefined, {}, { questions: null }]) assert.equal(outline('quiz', bad), '', 'eski / bozuk kayıt kartı düşürmez');
});
test('birleşik emoji kesilmez, uzun yazı yarım karakterle bitmez', () => {
  const e = (emoji) => normalize('infographic', { points: [{ emoji, title: 'a', text: 'b' }, { title: 'c' }] }).points[0].emoji;
  for (const x of ['👨‍👩‍👧‍👦', '🏳️‍🌈', '🇹🇷', '1️⃣', '👩🏽‍🔬', '🌱']) assert.equal(e(x), x); assert.equal(e('🌱🌞'), '🌱'); assert.equal(e(''), '•'); assert.equal(e('Yaprak'), '•'); assert.equal(e(':leaf:'), '•');
  const t = normalize('map', { branches: [{ title: 'a'.repeat(49) + '🌱🌱', children: [] }, { title: 'b' }] }).branches[0].title; assert.ok(t.isWellFormed(), 'yarım emoji kalmaz');
});

test('“quizi göster / aç”, “sesli özeti dinle” son çıktıyı açar', () => {
  const T = { quiz: ['quizi göster', 'quizi aç', 'Quizi açar mısın?', 'son quizi göster', 'quizimi aç', 'lütfen quizi açabilir misin', 'kısa sınavı aç', 'testi başlat', "quiz'i göster", 'quiz aç', 'az önceki quizi getir'],
    podcast: ['sesli özeti dinle', 'sesli özeti aç', 'sesli özeti çal', 'podcasti dinle', "podcast'i oynat", 'sesli özeti dinlemek istiyorum', 'sesli özet dinle', 'son sesli özeti dinleyelim'],
    cards: ['bilgi kartlarını göster', 'kartları aç', 'ezber kartlarımı aç', 'bilgi kartlarını gösterir misin'], map: ['zihin haritasını aç', 'zihin haritasını göster', 'son zihin haritasını göster lütfen'], infographic: ['görsel özeti göster', 'infografiği aç'] };
  for (const [k, xs] of Object.entries(T)) for (const s of xs) assert.equal(outputOpen(s), k, s);
  for (const [k, s] of [['quiz', 'quizi goster'], ['quiz', 'quizi ac'], ['map', 'zihin haritasini goster'], ['podcast', 'sesli ozeti dinle']]) assert.equal(outputOpen(s), k, s);
  assert.equal(classify('quizi göster'), 'open:quiz'); assert.equal(classify('zihin haritasini goster'), 'open:map');
});
test('yeni istek, soru ve başka işler açma sayılmaz', () => {
  for (const s of ['quiz hazırla', 'quiz göster', 'bana quiz göster', 'quizi hazırla', 'quizi yeniden hazırla', 'quizi açıkla', 'quizi açıklar mısın', 'quizin cevaplarını göster', 'quizi göster ve açıkla', 'quizi nasıl açarım', 'zihin haritası çıkar', 'zihin haritası göster', 'sesli özet hazırla', 'sesi aç', 'haritayı aç', 'kartı aç', 'kaynakları göster', 'notlarımı göster', 'müziği çal', 'podcast nedir', 'test sonucunu göster', 'quizi sil', 'özeti göster', '', 'aç'])
    assert.equal(outputOpen(s), null, s);
  assert.equal(classify('quiz hazırla'), 'tool:quiz'); assert.equal(classify('zihin haritası çıkar'), 'tool:map'); assert.equal(classify('quizi göster', { files: [{ name: 'a.pdf' }] }) === 'open:quiz', false);
});
test('“son videoyu aç”, “görüntüleyiciyi aç”: sohbetteki dosya görüntüleyicide açılır; üretme, düzenleme ve soru cümleleri değil', () => {
  const T = { video: ['son videoyu aç', 'videoyu oynat', 'videoyu tam ekran aç'], image: ['son resmi göster', 'fotoğrafı tam ekranda göster', 'gönderdiğim fotoğrafı aç', 'son görseli açar mısın?', 'gorseli goster', 'görüntüleyicide son resmi aç'], audio: ['ses kaydını dinle', 'müziği çal'], '3d': ['3D modeli göster'], '': ['görüntüleyiciyi aç', 'medyayı aç'] };
  for (const [k, xs] of Object.entries(T)) for (const s of xs) assert.equal(mediaOpen(s)?.kind, k, s);
  assert.equal(mediaOpen('son videoyu aç').sure, true); assert.equal(mediaOpen('videoyu aç').sure, false);
  for (const s of ['video aç', 'resim göster', 'resim çiz', 'video stüdyosunu aç', 'videoyu yazıya dök', 'fotoğrafı büyüt', 'fotoğrafı siyah beyaz göster', 'resmi açıkla', 'sesi aç', 'sesi kapat', 'son dosyayı aç', 'sesli özeti dinle', 'videoyu nasıl açarım', 'resmi göster ve anlat']) assert.equal(mediaOpen(s), null, s);
});
