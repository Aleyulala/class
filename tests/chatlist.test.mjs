/* Sohbet listesi (v2.1.33): ad verme, adın mesajla birlikte taşınması, gün grupları, sohbetlerde arama. Ekranı tests/e2e/genchat.e2e.mjs dener. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { NAME_MAX, cleanName, nameOf, stampName, chatTitle, firstLine, groupChats, findChats, greet } from '../docs/chatlist.js';

const u = (id, text, extra = {}) => ({ id, role: 'user', text, ...extra }), a = (id, text, extra = {}) => ({ id, role: 'assistant', text, ...extra });

test('cleanName: tek satır, uçtaki tırnaklar gider, uzun ad kısalır, boş ad boş kalır', () => {
  assert.equal(cleanName('  “Toplantı   işleri” '), 'Toplantı işleri');
  assert.equal(cleanName('Ali’nin\nlistesi'), 'Ali’nin listesi', 'addaki kesme işareti kalır');
  assert.equal(cleanName('x'.repeat(200)).length, NAME_MAX);
  assert.equal(cleanName('"  "'), ''); assert.equal(cleanName(null), '');
});

test('stampName: ad ilk mesajda durur; ilk mesaj silinince ya da taşınınca sıradakine geçer', () => {
  const list = [{ id: 'k', card: true, text: 'kart' }, u('1', 'soru'), a('2', 'cevap'), u('3', 'ikinci')];
  assert.equal(stampName(list, 'Tatil').id, '1'); assert.equal(list[1].chatName, 'Tatil'); assert.equal(nameOf(list), 'Tatil'); assert.equal(list[0].chatName, undefined, 'kart kaydedilmez, ad ona yazılmaz');
  const rest = list.slice(2); stampName(rest, 'Tatil'); assert.equal(rest[0].chatName, 'Tatil');
  /* silinen ilk mesaj geri gelince ad iki yerde kalmaz */
  stampName(list, 'Tatil'); assert.deepEqual(list.filter((m) => m.chatName).map((m) => m.id), ['1']);
  stampName(list, ''); assert.equal(nameOf(list), ''); assert.ok(!list.some((m) => 'chatName' in m), 'ad kaldırılınca alan da kalkar');
  assert.equal(stampName([], 'x'), null); assert.equal(stampName(null, 'x'), null);
});

test('chatTitle: verilen ad; yoksa ilk gerçek soru; uygulama komutu ada yazılmaz', () => {
  const list = [u('1', 'koyu temaya geç', { cmd: true }), a('2', 'Koyu temaya geçildi.'), u('3', '  Fotosentez\nnedir? '), a('4', '…')];
  assert.equal(chatTitle(list), 'Fotosentez nedir?');
  stampName(list, 'Biyoloji'); assert.equal(chatTitle(list), 'Biyoloji');
  assert.equal(chatTitle([u('1', 'yardım', { cmd: true })]), 'yardım', 'yalnız komut varsa ilki');
  assert.equal(chatTitle([a('1', 'Süre doldu')]), 'Süre doldu'); assert.equal(chatTitle([]), 'Sohbet'); assert.equal(chatTitle([u('1', '')]), 'Sohbet');
  assert.equal(chatTitle([u('1', 'a'.repeat(300))]).length, 80);
  assert.equal(chatTitle([a('1', '**Merhaba, ben Class.** Kaynaklarını (PDF, Word…) ekle.')]), 'Merhaba, ben Class.', 'karşılama: ilk cümle, yıldızsız');
  assert.equal(chatTitle([a('1', '**Merhaba**'), u('2', '2 ** 3 kaç eder?')]), '2 ** 3 kaç eder?', 'kullanıcının sorusu olduğu gibi');
  assert.equal(firstLine('**Merhaba, ben Class.** Kaynaklarını (PDF, Word, ses, web'), 'Merhaba, ben Class.'); assert.equal(firstLine(''), '');
});

test('groupChats: yeniden eskiye, gün başlıklarıyla; boş başlık gelmez', () => {
  const now = new Date(2026, 11, 24, 15, 0).getTime(), at = (gun, saat = 12) => new Date(2026, 11, 24 - gun, saat).getTime();
  const g = groupChats([{ id: 'eski', at: at(90) }, { id: 'dun', at: at(1, 23) }, { id: 'bugun', at: at(0, 0) }, { id: 'hafta', at: at(6) }, { id: 'ay', at: at(7) }, { id: 'yeni', at: at(0, 14) }], now);
  assert.deepEqual(g.map((x) => [x.t, x.rows.map((r) => r.id)]), [['Bugün', ['yeni', 'bugun']], ['Dün', ['dun']], ['Son 7 gün', ['hafta']], ['Son 30 gün', ['ay']], ['Daha eski', ['eski']]]);
  assert.deepEqual(groupChats([], now), []); assert.deepEqual(groupChats(null, now), []);
  assert.equal(groupChats([{ id: 'x' }], now)[0].t, 'Daha eski', 'tarihi olmayan kayıt sonda durur'); assert.equal(groupChats([{ id: 'x', at: now + 36e5 }], now)[0].t, 'Bugün', 'saati geri alınan cihaz');
});

test('findChats: Türkçe harf farkı önemsiz; önce adında, sonra mesajında geçenler; mesajın parçası ve kimliği gelir', () => {
  const list = [
    { id: 'a', title: 'Yemek', at: 3, n: 2, msgs: [u('a1', 'Akşama ne pişirsem?'), a('a2', '**Mercimek çorbası** hızlı olur; [tarif](https://ornek.example) burada. ' + 'Uzun açıklama '.repeat(20))] },
    { id: 'b', title: 'Mercimek çorbası tarifi', at: 1, n: 1, msgs: [u('b1', 'tarif')] },
    { id: 'c', title: 'Fizik', at: 2, n: 1, msgs: [u('c1', 'hız'), { id: 'c2', card: true, text: 'mercimek' }, { id: 'c3', live: true, role: 'assistant', text: 'mercimek' }] },
  ];
  const r = findChats(list, 'MERCİMEK corba'); assert.deepEqual(r.map((x) => x.id), ['b', 'a']);
  assert.equal(r[0].mid, undefined); assert.equal(r[1].mid, 'a2'); assert.match(r[1].snip, /^Mercimek çorbası hızlı olur; tarif burada\./, 'işaretler ve adres görünmez'); assert.ok(r[1].snip.length < 100);
  assert.ok(!('msgs' in r[0]), 'bütün mesajlar ekrana taşınmaz');
  assert.deepEqual(findChats(list, 'mercimek ivme'), [], 'sözcüklerin hepsi aynı mesajda ya da adda geçmeli'); assert.deepEqual(findChats(list, '  '), []);
  /* komut ve cevabı aranmaz: "sohbetlerde ıspanak ara" yazmak o sohbeti sonuç yapmaz */
  assert.deepEqual(findChats([{ id: 'k', title: 'Fizik', at: 1, n: 3, msgs: [u('k1', 'hız'), { id: 'k2', role: 'user', cmd: true, text: 'sohbetlerde ıspanak ara' }, { id: 'k3', role: 'assistant', via: 'Jarvis', text: '“ıspanak” hiçbir sohbette geçmiyor.' }] }], 'ıspanak'), []);
  assert.equal(findChats(Array.from({ length: 80 }, (_, i) => ({ id: 's' + i, title: 'Not ' + i, at: i, msgs: [] })), 'not').length, 50);
});

test('greet: günün saatine göre', () => { assert.deepEqual([2, 5, 11, 12, 17, 18, 23].map(greet), ['İyi geceler', 'Günaydın', 'Günaydın', 'İyi günler', 'İyi günler', 'İyi akşamlar', 'İyi akşamlar']); });
