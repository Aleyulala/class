/* Plus paneli (docs/panel): mesaj yerinin kodu (Kod.gs) Google'sız ortamda çalıştırılır, panel dosyasının değişmez kuralları denetlenir.
   Çalıştırma:  node --test tests/panel.test.mjs */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { apps, sunucu } from './panel/yer.mjs';
const oku = (f) => fs.readFileSync(new URL('../docs/panel/' + f, import.meta.url), 'utf8');
const K1 = 'a'.repeat(32), K2 = 'b'.repeat(32); let say = 0; const no = () => (++say).toString(16).padStart(32, '0');
const yaz = (A, x) => A.gonder({ is: 'yaz', oda: 'genel', ad: 'Elif', metin: 'merhaba', no: no(), kim: K1, ...x });
const liste = (A, oda = 'genel') => A.al({ is: 'liste', oda }).mesajlar, sil = (A, id, x) => A.gonder({ is: 'sil', oda: 'genel', id, ...x });
/* tabloya doğrudan satır koyar: binlerce mesaj beklemeden */ const satirKoy = (A, oda, z, metin, gizle = '') => A.sayfa().r.push([new Date(z), oda, gizle, JSON.stringify({ id: no(), z, oda, ad: 'Elif', metin, ust: '', no: no(), iz: 'x' }), 'Elif', metin]);

test('Kod.gs: yazılan mesaj listede, başka odada değil; yazanın sırrı dışarı çıkmaz', () => {
  const A = apps(); assert.deepEqual(liste(A), []); assert.equal(A.tablolar.size, 0, 'yalnız okuyan ziyaretçi tablo oluşturmaz');
  const r = yaz(A, { metin: '  Merhaba\r\ndünya  ' }); assert.equal(r.tamam, true); assert.equal(r.mesaj.metin, 'Merhaba\ndünya');
  assert.deepEqual(liste(A), [r.mesaj]); assert.deepEqual(liste(A, 'negronshow.blogspot.com/p/muhabbet.html'), []); assert.equal(A.tablolar.size, 1);
  assert.ok(!JSON.stringify(A.al({ is: 'liste', oda: 'genel' })).includes(K1)); assert.ok(!JSON.stringify(A.sayfa().r).includes(K1), 'tabloda da yalnız özeti durur');
});
test('Kod.gs: "yeniden dene" aynı mesajı iki kez yazmaz', () => {
  const A = apps(), n = no(), a = yaz(A, { no: n }), b = yaz(A, { no: n }); assert.equal(a.mesaj.id, b.mesaj.id); assert.equal(liste(A).length, 1);
  yaz(A, { no: n, kim: K2 }); assert.equal(liste(A).length, 2, 'başkasının aynı numarası ayrı mesajdır');
});
test('Kod.gs: tablo yazıyı formüle, sayıya, tarihe çeviremez; HTML olduğu gibi metin kalır', () => {
  const A = apps(), m = ['=IMPORTXML("http://x.y","//a")', '+905551112233', '-1', '@ben', '1/2', '00123', 'true', "'tırnak", '<img src=x onerror=alert(1)>', '{"a":1}', '😀 ığüşöç İ'];
  m.forEach((metin, i) => { A.saatKur(1e12 + i * 6e4); yaz(A, { metin, ad: metin.slice(0, 20) }); }); assert.deepEqual(liste(A).map((x) => x.metin), m); assert.deepEqual(liste(A).map((x) => x.ad), m.map((x) => x.slice(0, 20).trim()));
  const g = A.sayfa().r.slice(1); assert.ok(g.every((r) => typeof r[4] === 'string' && typeof r[5] === 'string' && r[5] !== '#FORMÜL!'), JSON.stringify(g.map((r) => r[5]))); assert.equal(g[0][5], m[0]);
});
test('Kod.gs: bozuk istekler kaydedilmez, sebebi kısa kodla döner, içerisi sızmaz', () => {
  const A = apps(), h = (x) => yaz(A, x).hata;
  assert.equal(h({ metin: '  \n ' }), 'bos'); assert.equal(h({ ad: '\u202e\u0007 ' }), 'ad'); assert.equal(h({ oda: '' }), 'oda'); assert.equal(h({ oda: 'x'.repeat(161) }), 'oda'); assert.equal(h({ no: 'kısa' }), 'istek'); assert.equal(h({ kim: '' }), 'istek');
  assert.equal(A.gonder('{bozuk').hata, 'istek'); assert.equal(A.gonder('null').hata, 'istek'); assert.equal(A.gonder({ is: 'hepsiniSil' }).hata, 'istek'); assert.equal(A.al({ is: 'liste' }).hata, 'oda'); assert.equal(A.tablolar.size, 0);
  const r = yaz(A, { metin: 'x'.repeat(9000), ad: 'y'.repeat(300), ust: 'olmayan' }).mesaj; assert.equal(r.metin.length, 2000); assert.equal(r.ad.length, 40); assert.equal(r.ust, '');
  A.prop.set('TABLO', 'silinmis'); const s = yaz(A); assert.deepEqual(s, { hata: 'sunucu' });
});
test('Kod.gs: yanıt aynı odadaki mesaja bağlanır', () => {
  const A = apps(), a = yaz(A).mesaj; assert.equal(yaz(A, { ust: a.id }).mesaj.ust, a.id); assert.equal(yaz(A, { ust: a.id, oda: 'başka' }).mesaj.ust, '');
});
test('Kod.gs: Blogger yorumuna yanıt saklanır; yazı kartlarındaki sayılar tek istekte, gizlenenler sayılmaz', () => {
  const A = apps(), S = 'x.blogspot.com', a = yaz(A, { oda: S + '/2026/12/bir.html', ust: 'b501' }); assert.equal(a.mesaj.ust, 'b501'); for (const ust of ['b', 'b12x', 'b' + '1'.repeat(25), '<b>', 'uydurma']) assert.equal(yaz(A, { ust, kim: no() }).mesaj.ust, '');
  yaz(A, { oda: S + '/2026/12/bir.html' }); const g = yaz(A, { oda: S + '/p/x.html' }); yaz(A, { oda: 'y.blogspot.com/2026/12/bir.html' }); yaz(A, { oda: S + '.kotu.com/a.html' }); sil(A, g.mesaj.id, { oda: S + '/p/x.html', kim: K1 });
  assert.deepEqual(A.al({ is: 'sayi', site: S }).sayi, { '/2026/12/bir.html': 2 }); assert.deepEqual(A.al({ is: 'sayi', site: 'y.blogspot.com' }).sayi, { '/2026/12/bir.html': 1 }); assert.equal(A.al({ is: 'sayi' }).hata, 'oda');
  /* iki dakika saklanır: her ziyarette tablo okunmaz */ const o = A.say.okuma; A.al({ is: 'sayi', site: S }); assert.equal(A.say.okuma, o); assert.deepEqual(apps().al({ is: 'sayi', site: S }).sayi, {}, 'tablo yokken boş, tablo oluşturmaz');
  for (let i = 0; i < 450; i++) satirKoy(A, S + '/2025/01/' + i + '.html', i, 'x'); A.cache.clear(); const s = A.al({ is: 'sayi', site: S }).sayi; assert.equal(Object.keys(s).length, 400); assert.equal(s['/2025/01/449.html'], 1);
});
test('Kod.gs: "Son yorumlar" bir sitenin bütün yazılarından ve Genel\'den gelir; başka site, gizli mesaj ve sır çıkmaz; az okur', () => {
  const A = apps(), S = 'x.blogspot.com'; A.saatKur(1e12); const son = (site = S) => A.al({ is: 'son', site }).son; assert.deepEqual(son(), []); assert.equal(A.tablolar.size, 0, 'yalnız okuyan ziyaretçi tablo oluşturmaz'); A.cache.clear();
  const a = yaz(A, { oda: S + '/2026/12/bir.html', metin: 'bir' }).mesaj; A.saatKur(1e12 + 1e3); yaz(A, { oda: S + '/2026/12/bir.html', metin: 'x'.repeat(1500), ust: a.id }); A.saatKur(1e12 + 2e3); yaz(A, { metin: 'genelden' }); yaz(A, { oda: 'y.blogspot.com/2026/12/bir.html', metin: 'başka site' }); yaz(A, { oda: S + '.kotu.com/a.html', metin: 'taklit' }); const g = yaz(A, { oda: S + '/p/x.html', metin: 'silinecek' }).mesaj; sil(A, g.id, { oda: S + '/p/x.html', kim: K1 });
  A.cache.clear(); const l = son(); assert.deepEqual(l.map((m) => [m.oda, m.metin.length, m.ust]), [[S + '/2026/12/bir.html', 3, ''], [S + '/2026/12/bir.html', 300, a.id], ['genel', 8, '']]); assert.deepEqual(Object.keys(l[0]).sort(), ['ad', 'id', 'metin', 'no', 'oda', 'sahip', 'ust', 'z']); assert.ok(!JSON.stringify(l).includes(K1)); assert.equal(A.al({ is: 'son' }).hata, 'oda');
  const o = A.say.okuma; son(); assert.equal(A.say.okuma, o, 'bir dakika saklanır');
  for (let i = 0; i < 20000; i++) satirKoy(A, i % 100 ? 'başka' : S + '/2025/01/' + i + '.html', 1e12 + 1e4 + i, 'm' + i); A.cache.clear(); A.say.okuma = 0; const u = son(); assert.equal(u.length, 100); assert.equal(u.at(-1).metin, 'm19900'); assert.ok(A.say.okuma <= 9, A.say.okuma + ' okuma');
});
test('Kod.gs: mesajı yazan siler, başkası silemez; Gizle sütunu da gizler', () => {
  const A = apps(); A.saatKur(1e12); const a = yaz(A).mesaj, b = yaz(A, { metin: 'ikinci' }).mesaj;
  assert.equal(sil(A, a.id, { kim: K2 }).hata, 'izin'); assert.equal(sil(A, a.id).hata, 'izin'); assert.equal(sil(A, a.id, { kim: K2, sifre: '' }).hata, 'izin', 'şifre konmamışken boş şifre sahip sayılmaz'); sil(A, a.id, { kim: K1, oda: 'başka' }); assert.equal(liste(A).length, 2);
  assert.equal(sil(A, a.id, { kim: K1 }).tamam, true); assert.deepEqual(liste(A).map((x) => x.id), [b.id]); assert.equal(A.sayfa().r.length, 3, 'satır tabloda durur, yalnız gizlenir'); assert.equal(sil(A, 'yok', { kim: K1 }).tamam, true);
  A.sayfa().r[2][2] = 'x'; A.saatKur(1e12 + 26e3); assert.deepEqual(liste(A), []); yaz(A, { metin: 'ikinci', no: b.no }); assert.equal(A.sayfa().r.length, 3, 'sahibinin gizlediği mesaj "yeniden dene" ile geri gelmez'); assert.deepEqual(liste(A), []);
  const B = apps(); assert.equal(sil(B, a.id, { kim: K1 }).tamam, true); assert.equal(B.tablolar.size, 0, 'silme isteği boş yere tablo oluşturmaz');
});
test('Kod.gs: şifre varsa sahibinin adı korunur, sahip herkesinkini silebilir', () => {
  const A = apps({ sifre: 'mavi-kedi' }); for (const ad of ['Ali', 'ALİ', 'alı', ' a l i ', 'A.l.i', 'Âli']) assert.equal(yaz(A, { ad }).hata, 'korunan', ad);
  assert.equal(yaz(A, { ad: 'Ali', sifre: 'mavi' }).hata, 'korunan'); const s = yaz(A, { ad: 'Ali', sifre: 'mavi-kedi', kim: K2 }).mesaj; assert.equal(s.sahip, true); const e = yaz(A, { ad: 'Alican' }).mesaj; assert.equal(e.sahip, false);
  assert.ok(!JSON.stringify([A.sayfa().r, liste(A)]).includes('mavi-kedi'), 'şifre hiçbir yere yazılmaz');
  assert.equal(sil(A, e.id, { kim: K2, sifre: 'yanlış' }).hata, 'izin'); assert.equal(sil(A, e.id, { kim: K2, sifre: 'mavi-kedi' }).tamam, true); assert.deepEqual(liste(A).map((x) => x.id), [s.id]);
  assert.equal(yaz(apps(), { ad: 'Ali' }).mesaj.sahip, false, 'şifre konmamışsa kimse "Yazar" görünmez');
});
test('Kod.gs: şifre deneme-yanılmayla bulunamaz; sınır bir dakika sonra açılır', () => {
  const A = apps({ sifre: '0042' }); A.saatKur(1e12); const say = {}; for (let i = 0; i < 100; i++) { const r = yaz(A, { ad: 'Ali', sifre: String(i).padStart(4, '0'), kim: K2 }); say[r.hata || 'girdi'] = (say[r.hata || 'girdi'] || 0) + 1; } assert.deepEqual(say, { korunan: 20, yavas: 80 }, 'sınır dolunca doğru şifre de o dakika kabul edilmez, denendiği anlaşılmaz');
  const e = yaz(A).mesaj; assert.ok(e, 'şifresiz yazanlar etkilenmez'); assert.equal(sil(A, e.id, { kim: K2, sifre: '0042' }).hata, 'yavas', 'silme de aynı sayaca bağlı'); A.saatKur(1e12 + 61e3); assert.equal(yaz(A, { ad: 'Ali', sifre: '0042' }).mesaj.sahip, true);
});
test('Kod.gs: hız sınırı kişi ve oda başına; bir dakika sonra açılır', () => {
  const A = apps(); A.saatKur(1e12); for (let i = 0; i < 8; i++) assert.ok(yaz(A).tamam); assert.equal(yaz(A).hata, 'yavas'); assert.ok(yaz(A, { kim: K2 }).tamam);
  let r; for (let i = 0; i < 70 && !r?.hata; i++) r = yaz(A, { kim: (1000 + i).toString(16).padStart(32, 'c') }); assert.equal(r.hata, 'yogun'); assert.ok(yaz(A, { oda: 'başka', kim: K2 }).tamam); const n = liste(A).length; assert.equal(n, 60);
  A.saatKur(1e12 + 61e3); assert.ok(yaz(A).tamam); assert.equal(liste(A).length, n + 1);
  /* uydurma odalarla sel: bütün odalar için de sınır var, gerçek odanın mesajı yerinde kalır */
  const B = apps(); B.saatKur(1e12); yaz(B, { metin: 'gerçek' }); let gecen = 0; for (let i = 0; i < 400; i++) gecen += yaz(B, { oda: 'uydurma' + i, kim: (i + 9000).toString(16).padStart(32, 'd') }).tamam ? 1 : 0; assert.equal(gecen, 119); assert.deepEqual(liste(B).map((x) => x.metin), ['gerçek']);
});
test('Kod.gs: tablo ne kadar uzarsa uzasın eski yazının yorumları kaybolmaz, az okumayla gelir', () => {
  const A = apps(); A.saatKur(1e12); const a = yaz(A, { oda: 'yazı', metin: 'ilk yorum' }).mesaj; for (let i = 0; i < 9000; i++) satirKoy(A, 'genel', 1e12 + i, 'sohbet ' + i); A.saatKur(2e12);
  assert.deepEqual(liste(A, 'yazı').map((x) => x.metin), ['ilk yorum']); assert.equal(liste(A).at(-1).metin, 'sohbet 8999'); assert.equal(yaz(A, { oda: 'yazı', ust: a.id, metin: 'yanıt' }).mesaj.ust, a.id); assert.equal(sil(A, a.id, { oda: 'yazı', kim: K1 }).tamam, true); assert.deepEqual(liste(A, 'yazı').map((x) => x.metin), ['yanıt']);
  /* satırları dağınık oda: her okuma Google'da zaman alır */
  const B = apps(); B.saatKur(1e12); yaz(B); for (let i = 0; i < 400 * 60; i++) satirKoy(B, i % 60 ? 'başka' + (i % 7) : 'dağınık', 1e12 + i, String(i)); B.say.okuma = 0; const d = liste(B, 'dağınık'); assert.equal(d.length, 200); assert.equal(d.at(-1).metin, String(399 * 60)); assert.ok(B.say.okuma <= 9, B.say.okuma + ' okuma');
  /* açık duran paneller: tablonun numarası günlük sınırı olan yerden her seferinde okunmaz */
  B.say.ozellik = 0; for (let i = 0; i < 240; i++) { B.saatKur(1e12 + 1e6 + i * 15e3); liste(B, 'oda' + (i % 3)); } assert.ok(B.say.ozellik <= 1, B.say.ozellik + ' özellik okuması');
});
test('Kod.gs: yüzlerce mesaj gizlenince ya da silinince gerçek yorumlar panelde kalır', () => {
  const metin = (A, oda) => liste(A, oda).map((x) => x.metin); let A = apps(); A.saatKur(1e12); const ilk = yaz(A, { metin: 'ilk yorum' }).mesaj; for (let i = 1; i < 40; i++) satirKoy(A, 'genel', 1e12 + i, 'yorum ' + i);
  /* bir ziyaretçi, sınırların izin verdiği hızla 400 mesaj yazıp kendininkileri siler */ let son; for (let i = 0; i < 400; i++) { A.saatKur(1e12 + 1e6 + i * 8e3); son = no(); const m = yaz(A, { metin: 'dolgu ' + i, no: son, kim: K2 }).mesaj; assert.ok(m, 'dolgu ' + i); assert.equal(sil(A, m.id, { kim: K2 }).tamam, true); }
  const g = metin(A); assert.equal(g.length, 40); assert.deepEqual([g[0], g.at(-1)], ['ilk yorum', 'yorum 39']); const n = A.sayfa().r.length; A.saatKur(1e12 + 9e6); assert.ok(yaz(A, { metin: 'dolgu 399', no: son, kim: K2 }).tamam); assert.equal(A.sayfa().r.length, n, 'silinmiş mesaj "yeniden dene" ile geri gelmez'); assert.equal(metin(A).length, 40);
  assert.equal(yaz(A, { ust: ilk.id, metin: 'yanıt' }).mesaj.ust, ilk.id); assert.equal(sil(A, ilk.id, { kim: K1 }).tamam, true); assert.ok(!metin(A).includes('ilk yorum'));
  /* sahibi 1000 reklama x koyar; gerçek mesajlar 200'den çoksa yine son 200'ü görünür */
  A = apps(); A.saatKur(1e12); yaz(A); for (let i = 0; i < 300; i++) satirKoy(A, 'genel', 1e12 + i, 'g' + i); for (let i = 0; i < 1000; i++) satirKoy(A, 'genel', 1e12 + 1e5 + i, 'reklam', 'x'); A.saatKur(2e12); assert.equal(metin(A).length, 200); assert.equal(metin(A).at(-1), 'g299');
});
test('Kod.gs: gizli "veri" sütunu görünenlerin arasında: seçip sıralayınca satırından kopmaz', () => {
  const A = apps(); yaz(A); const s = A.sayfa(), b = s.r[0]; assert.equal(b[s.gizli - 1], 'veri (silme)'); assert.ok(s.gizli > 1 && s.gizli < b.length, 'en sağda olsa A–E seçimi onu dışarıda bırakırdı'); assert.equal(b[2], 'Gizle'); assert.equal(JSON.parse(s.r[1][s.gizli - 1]).metin, 'merhaba');
});
test('Kod.gs: liste okunurken yazılan mesaj eski listeyle örtülmez', () => {
  const A = apps(); A.saatKur(1e12); yaz(A, { metin: 'bir' }); let araya = null; A.kanca.okudu = () => { araya = yaz(A, { metin: 'iki' }); };
  assert.deepEqual(liste(A).map((x) => x.metin), ['bir']); assert.ok(araya.tamam); A.saatKur(1e12 + 1e3); assert.deepEqual(liste(A).map((x) => x.metin), ['bir', 'iki'], 'bir sonraki okuma yeni mesajı gösterir'); const o = A.say.okuma; liste(A); assert.equal(A.say.okuma, o, 'değişmeyen liste tablodan yeniden okunmaz');
  A.kanca.okudu = () => sil(A, araya.mesaj.id, { kim: K1 }); A.saatKur(1e12 + 27e3); liste(A); A.saatKur(1e12 + 28e3); assert.deepEqual(liste(A).map((x) => x.metin), ['bir'], 'silme de öyle');
});
test('Kod.gs: metin işareti hücrede kalsa da oda bulunur; dağınık odada bütün tablo okunmaz', () => {
  const A = apps(); A.saatKur(1e12); yaz(A, { metin: 'bir' }); A.sayfa().r[1][1] = "'genel"; A.saatKur(1e12 + 6e4); assert.deepEqual(liste(A).map((x) => x.metin), ['bir']); yaz(A, { oda: "'tırnak", metin: 'x' }); assert.deepEqual(liste(A, "'tırnak").map((x) => x.metin), ['x']); assert.deepEqual(liste(A, 'tırnak'), []);
  const B = apps(); B.saatKur(1e12); yaz(B); for (let i = 0; i < 30000; i++) satirKoy(B, i % 5000 === 7 ? 'eski' : 'genel', 1e12 + i, String(i)); B.say.okuma = B.say.satir = 0; const d = liste(B, 'eski'); assert.equal(d.length, 6); assert.ok(B.say.okuma <= 9 && B.say.satir < 30001 + 100, JSON.stringify(B.say));
});
test('Kod.gs: sınıra denk gelen emoji yarım kalmaz', () => {
  const A = apps(), r = yaz(A, { ad: 'a'.repeat(39) + '😀', metin: 'b'.repeat(1999) + '😀' }).mesaj; assert.equal(r.ad, 'a'.repeat(39)); assert.equal(r.metin, 'b'.repeat(1999)); assert.equal(yaz(A, { ad: 'Ayşe 👩‍🚀', metin: '👍🏽' }).mesaj.metin, '👍🏽');
});
test('Kod.gs: sahibi tabloyu elle düzenlese de sohbet durmaz', () => {
  const kur = () => { const A = apps(); A.saatKur(1e12); for (const [i, m] of ['bir', 'iki', 'üç', 'dört'].entries()) { A.saatKur(1e12 + i * 6e4); yaz(A, { metin: m }); } A.saatKur(1e12 + 1e6); return A; }, metin = (A) => liste(A).map((x) => x.metin); let A = kur(), r = A.sayfa().r;
  for (const x of r.slice(1)) x[2] = false; assert.deepEqual(metin(A), ['bir', 'iki', 'üç', 'dört'], 'Gizle sütununa konan işaretsiz onay kutusu gizlemez'); r[2][2] = true; A.saatKur(1e12 + 2e6); assert.deepEqual(metin(A), ['bir', 'üç', 'dört']);
  A = kur(); A.sayfa().r.splice(1, 4, ...A.sayfa().r.slice(1).reverse()); assert.deepEqual(metin(A), ['bir', 'iki', 'üç', 'dört'], 'yeniden eskiye sıralanmış tablo'); for (let i = 0; i < 300; i++) satirKoy(A, 'genel', 1e12 + 1e6 + i, 'n' + i); A.sayfa().r.splice(1, 304, ...A.sayfa().r.slice(1).reverse()); A.saatKur(1e12 + 3e6); assert.equal(metin(A).length, 200); assert.equal(metin(A).at(-1), 'n299', 'en yeni 200 mesaj');
  A = kur(); A.sayfa().r.forEach((x) => x.fill('')); assert.deepEqual(metin(A), []); A.saatKur(1e12 + 4e6); yaz(A, { metin: 'temizlikten sonra' }); assert.deepEqual(metin(A), ['temizlikten sonra'], 'başlık satırı da silinmiş tabloda ilk mesaj kaybolmaz');
  A = kur(); A.sayfa().r.splice(2, 1); A.sayfa().r.push([new Date(1e12), 'genel', '', '', 'ben', 'elle yazılmış satır'], [new Date(1e12), 'genel', '', '{yarım', 'ben', 'bozuk'], [new Date(1e12), 'genel', '', 'null', 'ben', 'boş']); assert.deepEqual(metin(A), ['bir', 'üç', 'dört']);
});
test('Kod.gs: "Dene" tabloyu gerçekten açar; tablo silinince söyler, yeniTablo kurtarır', () => {
  const A = apps(); assert.deepEqual(A.al({}), { tamam: true, ad: 'Plus Sohbet', surum: 1 }); assert.equal(A.tablolar.size, 0); assert.deepEqual(A.al({ is: 'dene' }), { tamam: true, ad: 'Plus Sohbet', surum: 1, tablo: true }); assert.equal(A.tablolar.size, 1); A.al({ is: 'dene' }); assert.equal(A.tablolar.size, 1); assert.ok(yaz(A).tamam);
  A.tablolar.clear(); A.cache.delete('dene'); assert.equal(A.al({ is: 'dene' }).tablo, false); assert.equal(yaz(A).hata, 'sunucu'); assert.equal(A.tablolar.size, 0, 'geçici bir Google hatasında mesajlar iki tabloya bölünmesin: kendiliğinden yenisi açılmaz'); A.yeniTablo(); assert.equal(A.al({ is: 'dene' }).tablo, true); assert.ok(yaz(A).tamam); assert.equal(A.tablolar.size, 1);
  /* depolama alanı dolu: tablo açılır ama yazılamaz */ const B = apps(); yaz(B); const once = JSON.stringify(B.sayfa().r); assert.equal(B.al({ is: 'dene' }).tablo, true); assert.equal(JSON.stringify(B.sayfa().r), once, 'denemek tabloyu değiştirmez'); B.kanca.yazilamaz = true; B.cache.delete('dene'); assert.equal(B.al({ is: 'dene' }).tablo, false); assert.equal(yaz(B).hata, 'sunucu');
  /* sürekli denenirse mesaj yazanları bekletmez */ B.kanca.yazilamaz = false; assert.equal(B.al({ is: 'dene' }).tablo, true); B.say.okuma = 0; for (let i = 0; i < 50; i++) B.al({ is: 'dene' }); assert.equal(B.say.okuma, 0); B.tablolar.clear(); B.yeniTablo(); assert.equal(B.al({ is: 'dene' }).tablo, true); assert.equal(B.tablolar.size, 1, 'yeniTablo saklanan cevabı da unutur');
});
test('Kod.gs: değişmeyen liste yeniden gönderilmez; uzun sohbette son 200 mesaj', () => {
  const A = apps(); A.saatKur(1e12); yaz(A); const a = A.al({ is: 'liste', oda: 'genel' }); assert.deepEqual(A.al({ is: 'liste', oda: 'genel', iz: a.iz }), { tamam: true, ayni: true }); yaz(A); const b = A.al({ is: 'liste', oda: 'genel', iz: a.iz }); assert.equal(b.mesajlar.length, 2); assert.notEqual(b.iz, a.iz);
  for (let i = 0; i < 230; i++) { A.saatKur(1e12 + i * 6e4); yaz(A, { metin: 'ş'.repeat(2000) + i, kim: K2 }); } const l = liste(A); assert.equal(l.length, 200); assert.ok(l.every((x, i) => !i || x.z >= l[i - 1].z));
});
test('Kod.gs: gerçek adres gibi yönlendiren sunucudan okunur', async () => {
  const A = apps(), S = await sunucu(A); try { const r = await (await fetch(S.adres, { method: 'POST', body: JSON.stringify({ is: 'yaz', oda: 'genel', ad: 'İpek', metin: 'ğüşiöç', no: no(), kim: K1 }) })).json(); assert.equal(r.mesaj.metin, 'ğüşiöç'); assert.equal((await (await fetch(S.adres + '?is=liste&oda=genel')).json()).mesajlar[0].ad, 'İpek'); } finally { await S.kapat(); }
});

test('panel-1.js: metni HTML olarak basan ya da kod çalıştıran hiçbir yol yok; dışarıya adres yazılmamış', () => {
  const s = oku('panel-1.js'), kod = s.replace(/\/\*[\s\S]*?\*\//g, ''); for (const x of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'srcdoc', 'createContextualFragment', 'setHTMLUnsafe', 'DOMPurify']) assert.ok(!kod.includes(x), x);
  assert.deepEqual([...kod.matchAll(/https?:\/\/[^\s'"`)\\]+/g)].map((m) => m[0]).filter((u) => !['http://www.w3.org/2000/svg', 'https://a.b'].includes(u)), []); assert.ok(!/\bimport\b|\brequire\(/.test(kod), 'tek dosya, klasik betik');
});
test('tema-1.js / tema-1.css: aynı güvenlik kuralları; dışarıya adres yok; "+" düğmesi yok; kutular ortak köşede (12px)', () => {
  const kod = oku('tema-1.js').replace(/\/\*[\s\S]*?\*\//g, ''), css = oku('tema-1.css').replace(/\/\*[\s\S]*?\*\//g, ''); for (const x of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'srcdoc', 'createContextualFragment', 'setHTMLUnsafe']) assert.ok(!kod.includes(x), x);
  assert.deepEqual([...kod.matchAll(/https?:\/\/[^\s'"`)\\]+/g)].map((m) => m[0]).filter((u) => !['http://www.w3.org/2000/svg', 'https://www.google.com/search?q='].includes(u)), []); assert.ok(!/@import|url\(/.test(css)); assert.ok(!/M12 5v14M5 12h14/.test(kod), 'depo sahibi istemedi');
  assert.deepEqual([...css.matchAll(/border-radius:([^;}]+)/g)].map((m) => m[1].replace('!important', '').trim()).filter((v) => !v.split(/\s+/).every((x) => ['var(--gx-k,12px)', '50%', '0'].includes(x))), [], 'çizgi göstergesi yok, bütün kutular ortak köşede');
});
test('gs-1.js / gs-1.css (Google Script: Feed ve Chat): aynı güvenlik kuralları; yalnız herkese açık yazı listesini bir kez okur; kutular 4px; siteler bloglardakiyle aynı', () => {
  const kod = oku('gs-1.js').replace(/\/\*[\s\S]*?\*\//g, ''), css = oku('gs-1.css').replace(/\/\*[\s\S]*?\*\//g, ''); for (const x of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'srcdoc', 'createContextualFragment', 'setHTMLUnsafe', 'XMLHttpRequest', 'sendBeacon', 'localStorage', 'google.script', 'method:', 'body:']) assert.ok(!kod.includes(x), x);
  /* tek istek: Class'ın da okuduğu, herkese açık yazı listesi; kimlik gönderilmez */ assert.deepEqual(kod.match(/fetch\([^)]*\{[^}]*\}/g).map((x) => x.slice(0, 34)), ["fetch(LISTE, { credentials: 'omit'"]); assert.equal('https://script.google.com/macros/s/' + kod.match(/LISTE = GS \+ '(AKfycb[\w-]+\/exec\?format=json)'/)[1], oku('../akis.js').match(/FEED = '([^']+)'/)[1] + '?format=json');
  const adr = (k) => [...k.matchAll(/https?:\/\/[^\s'"`)\\]+/g)].map((m) => m[0]), B = ['https://script.google.com/macros/s/', 'https://aleyulala.github.io/', 'https://negronshow.blogspot.com/', 'https://aleyulala.blogspot.com/', 'https://blogger.googleusercontent.com/img/']; assert.deepEqual(adr(kod), B); const chat = /'(AKfycb[\w-]+\/exec)'/; assert.equal(kod.match(chat)[1], oku('blog-4.js').match(/'Chat'.*?GS \+ '(AKfycb[\w-]+\/exec)'/)[1], 'Chat adresi iki dosyada aynı');
  assert.ok(!/@import|url\((?!['"]?data:|https:\/\/fonts\.gstatic\.com\/s\/googlesanstext\/v(?:16|29)\/[\w-]+\.woff2\))/.test(css), 'yalnız sitelerin yazı tipi'); assert.deepEqual(css.match(/@font-face\{[^}]*\}/g), oku('../style.css').match(/@font-face\{[^}]*Google Sans Text[^}]*\}/g), 'yazı tipi Class ile aynı: temel harfler ve ş ğ İ ı birlikte'); assert.deepEqual([...new Set([...css.matchAll(/border(?:-[a-z]+-[a-z]+)?-radius:([^;}]+)/g)].map((m) => m[1].trim()))].filter((v) => !v.split(/\s+/).every((x) => ['4px', '0', '50%'].includes(x))), [], 'bütün kutular 4px'); assert.ok(!/font-family:[^;}]*serif/i.test(css.replace(/sans-serif/g, '')), 'serif yok'); assert.ok(!/cekmece-genislet\{display:(?!none|inline-flex;align)/.test(css), 'soldaki menüde "+" düğmesi görünmez');
});
test('blog-4.js / blog-4.css: işaret yoksa hiçbir şey yapmaz; aynı güvenlik kuralları; çizgi göstergesi yok; kutular ortak köşede (12px)', () => {
  const s = oku('blog-4.js'), kod = s.replace(/\/\*[\s\S]*?\*\//g, ''), css = oku('blog-4.css').replace(/\/\*[\s\S]*?\*\//g, ''); for (const x of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'srcdoc', 'createContextualFragment', 'setHTMLUnsafe', 'XMLHttpRequest', 'sendBeacon', 'method:']) assert.ok(!kod.includes(x), x);
  /* tek istek: blogun kendi yazı listesi (etiket rafları); kimlik gönderilmez */ assert.deepEqual([...kod.matchAll(/fetch\([^)]*\)/g)].map((m) => m[0]), ["fetch(LISTE, { credentials: 'omit' })", "fetch(yan('onizle.json')", "fetch('/feeds/posts/default/' + no + '?alt=json', { credentials: 'omit' })"], 'yazı listesi; kapakta durunca hazır video listesi ve yalnız o yazının kaydı'); assert.match(kod, /yan\('onizle\.json'\), \{ credentials: 'omit' \}/); assert.match(kod, /\^\\d\{1,25\}\$\/\.test\(no\)/, 'yazı numarası yalnız rakam'); assert.match(kod, /LISTE = '\/feeds\/posts\/summary\?alt=json&max-results=150'/);
  assert.deepEqual([...kod.matchAll(/https?:\/\/[^\s'"`)\\]+/g)].map((m) => m[0]).filter((u) => u !== 'http://www.w3.org/2000/svg' /* çizimin ad alanı, istek değil */), ['https://script.google.com/macros/s/', 'https://aleyulala.github.io/', 'https://negronshow.blogspot.com/', 'https://aleyulala.blogspot.com/', 'https://blogger.googleusercontent.com/img/'].sort((a, b) => kod.indexOf(a) - kod.indexOf(b)), 'yalnız "Sitelerimiz" bağlantıları ve blogun kendi kapakları'); assert.ok(!/@import|url\((?!['"]?data:|https:\/\/fonts\.gstatic\.com\/s\/googlesanstext\/v29\/[\w-]+\.woff2\))/.test(css), 'yalnız temanın zaten kullandığı yazı tipi'); assert.match(kod, /if \(!K\.dataset\.plus4 \|\| K\.dataset\.pn4\) return;/, 'eski temada etkisiz'); assert.ok(!/M12 5v14M5 12h14/.test(kod + css), 'depo sahibi "+" istemedi');
  /* tek küçük rozet: aramadaki 'Ctrl K' (22px; ortak köşe onu hapa çevirirdi) */ assert.equal(css.match(/border-radius:6px/g).length, 1); assert.match(css, /\.head-search-kbd[^{}]*\{[^}]*border-radius:6px/);
  const k = [...(css.replace(/border-radius:6px/, '') + kod).matchAll(/border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius:([^;}]+)/g)].map((m) => m[1].replace('!important', '').trim()); assert.ok(k.length > 40); assert.deepEqual([...new Set(k)].filter((v) => !v.split(/\s+/).every((x) => ['var(--gx-k)', 'var(--gx-k,12px)', '50%', '0', '0px', 'inherit'].includes(x))), [], 'bütün kutular ortak köşede, yuvarlak olan yalnız resim ve göstergeler'); assert.deepEqual([...css.matchAll(/--gx-k:([^;}!]+)/g)].map((m) => m[1].trim()), ['12px'], 'köşe tek yerde tanımlı: 12px');
  const sel = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((x) => x && !/^@|^(from|to|[\d.]+%)/.test(x)); assert.ok(sel.length > 300); assert.equal(css.match(/@layer[^{;]*[{;]/)[0], '@layer ev,pano;', 'katman sırası: siteye özel yerleşim ortak stili geçer');
});
test('gez-1.js (dört sitenin ortak ok tuşu gezinmesi): metin basmaz, istek atmaz, bir şey saklamaz; yalnız plusGez ekler; bloglar ve Class aynı dosyayı kullanır', () => {
  const kod = oku('gez-1.js').replace(/\/\*[\s\S]*?\*\//g, ''); for (const x of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'srcdoc', 'createContextualFragment', 'setHTMLUnsafe', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', '.cookie', 'postMessage', 'http:', 'https:']) assert.ok(!kod.includes(x), x);
  const w = { addEventListener() {}, matchMedia: () => ({ matches: false }) }, once = Object.keys(w); new Function('window', 'document', 'addEventListener', kod)(w, { addEventListener() {}, documentElement: {} }, () => {}); assert.deepEqual(Object.keys(w).filter((x) => !once.includes(x)), ['plusGez']); assert.deepEqual(Object.keys(w.plusGez).sort(), ['git', 'klavyede']);
  assert.ok(oku('blog-4.js').includes("'gez-1.js'"), 'bloglar gezinmeyi yanından yükler'); assert.match(oku('../nav.js'), /^import '\.\/panel\/gez-1\.js';/m, 'Class aynı dosyayı yükler'); assert.match(oku('../nav.js'), /plusGez/);
});
test('Feed penceresi: adres yalnız temadaki kutudan okunur; eski düzeltme bölümü yalnız yeni stil gelince kapanır', () => {
  const kod = oku('blog-4.js').replace(/\/\*[\s\S]*?\*\//g, ''), css = oku('blog-4.css'); assert.match(kod, /data-apps-url/); assert.match(kod, /\^https:\\\/\\\//, 'yalnız https adres açılır'); assert.match(kod, /getPropertyValue\('--pn-oda'\)/); assert.match(css, /--pn-oda:\s*1/);
  /* o bölümün yaptığı işler ortak dosyada sürer: arama alttan açılır ve tutamacı görünür */ assert.match(css, /#advSearchModal\.pt-ara\.pt-ara\{justify-content:flex-end/); assert.match(css, /#advSearchModal\.pt-ara \.ctxGrip\{display:flex/); assert.match(css, /\.cf-bh-expand/);
});
test('onizle-1.js (kapakta video önizlemesi): metin basmaz, bir şey saklamaz, istek atmaz; yalnız YouTube kareleri ve çerezsiz oynatıcı; ileti yalnız oradan kabul edilir', () => {
  const kod = oku('onizle-1.js').replace(/\/\*[\s\S]*?\*\//g, ''); for (const x of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'srcdoc', 'createContextualFragment', 'setHTMLUnsafe', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'localStorage', 'sessionStorage', 'D.cookie', 'document.cookie']) assert.ok(!kod.includes(x), x);
  assert.deepEqual([...kod.matchAll(/https?:\/\/[^\s'"`)\\]+/g)].map((m) => m[0]), ['https://i.ytimg.com/vi/', 'https://www.youtube-nocookie.com']); assert.match(kod, /e\.origin !== OYN \|\| e\.source !== f\.contentWindow/); assert.match(kod, /NO\.test\(id/); assert.match(kod, /mute: 1/); assert.ok(kod.length < 9000);
  const L = JSON.parse(oku('onizle.json')); assert.ok(Object.keys(L).length >= 9); for (const [k, v] of Object.entries(L)) assert.ok(/^\d{5,25}$/.test(k) && /^[\w-]{11}$/.test(v), k + ' ' + v);
  const w = { addEventListener() {}, matchMedia: () => ({ matches: false }), dispatchEvent() {}, navigator: {} }; new Function('window', 'document', 'matchMedia', 'dispatchEvent', 'Event', 'navigator', kod)(w, { documentElement: {} }, w.matchMedia, w.dispatchEvent, class {}, {}); const n = w.plusOnizle.numara;
  assert.deepEqual(['https://youtu.be/AAAAAAAAAAA?si=1', 'https://www.youtube.com/watch?v=AAAAAAAAAAA', 'https://m.youtube.com/watch?t=1&amp;v=AAAAAAAAAAA"', 'https://www.youtube-nocookie.com/embed/AAAAAAAAAAA', 'https://youtube.com/shorts/AAAAAAAAAAA', 'https://www.youtube.com/@AAAAAAAAAAA', 'https://youtu.be/AAAAAAAAAAAA', '', null].map(n), ['AAAAAAAAAAA', 'AAAAAAAAAAA', 'AAAAAAAAAAA', 'AAAAAAAAAAA', 'AAAAAAAAAAA', '', '', '', '']);
});
test('izle-1.js / izle-1.css (üç sitenin ortak görüntüleyicisi): metin basmaz; yalnız okur İndir’e basınca dosyayı ister; çerçeve yalnız izinli sunuculardan; ileti yalnız YouTube’dan ve kendi çerçevesinden', () => {
  const ham = oku('izle-1.js'), kod = ham.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const x of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'srcdoc', 'createContextualFragment', 'setHTMLUnsafe', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'sessionStorage', '.cookie', 'importScripts']) assert.ok(!kod.includes(x), x);
  assert.deepEqual([...kod.matchAll(/fetch\([^)]*\)/g)].map((m) => m[0]), ["fetch(u,{credentials:'omit'})"], 'tek istek: İndir; kimlik gönderilmez');
  assert.deepEqual([...new Set(kod.match(/https?:\/\/[^\s'"`)\\]+/g))].sort(), ['http://www.w3.org/2000/svg', 'https://www.youtube.com']);
  const S = /new Set\(\[('www\.youtube\.com'[^\]]*)\]\)/.exec(kod)[1].replace(/'/g, '').split(/,\s*/).sort(); assert.deepEqual(S, ['drive.google.com', 'player.vimeo.com', 'www.blogger.com', 'www.facebook.com', 'www.instagram.com', 'www.tiktok.com', 'www.youtube-nocookie.com', 'www.youtube.com']);
  assert.ok([...kod.matchAll(/localStorage\.\w+\(([^,)]*)/g)].every((m) => m[1].startsWith("'plus-izle-'+")), 'anahtarlar kendi adıyla başlar'); assert.match(kod, /origin\s*!==\s*YT|\.origin!==YT/); assert.match(kod, /\.source\s*!==/);
  assert.ok(kod.includes('credentialless'), 'yalıtılmış sayfada (Class) çerçeve kimliksiz açılır'); assert.ok(ham.length < 90000, `boyut ${ham.length}`);
  const css = oku('izle-1.css'); assert.match(css.replace(/\/\*[\s\S]*?\*\//g, ''), /--iz-k:\s*12px/); assert.ok(!/@import|url\(\s*['"]?(?!data:)/.test(css), 'dışarıdan dosya yok'); assert.ok(css.length < 26000, `boyut ${css.length}`);
  assert.ok(oku('blog-4.js').includes("'izle-1.js'"), 'bloglar görüntüleyiciyi yanından yükler');
});
test('panel dosyaları birbirini tutar', () => {
  const satir = '<script src="https://aleyulala.github.io/class/docs/panel/panel-1.js" async="async"></script>'; assert.ok(oku('panel-1.js').includes(satir)); const i = oku('index.html'); assert.ok(i.includes("YER = 'https://aleyulala.github.io/class/docs/panel/panel-1.js'") && i.includes('src="panel-1.js" data-depo="deneme"'));
  assert.ok(!/@import|url\(/.test(oku('plusui-1.css'))); const d = JSON.parse(oku('depo.json')); assert.deepEqual(Object.keys(d), ['depo']); assert.match(d.depo, /^$|^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);
  assert.match(oku('Kod.gs'), /const SAHIP_SIFRE = '';/, 'depoya şifre konmaz');
});
test('sohbet-1.js / sohbet-1.css (Google Script sohbeti): metin basmaz, kendi istek atmaz, yalnız bilinen adresler; yapıştırılacak dosyalarda sır yok', () => {
  const ham = oku('sohbet-1.js'), kod = ham.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const x of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'srcdoc', 'createContextualFragment', 'setHTMLUnsafe', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'sessionStorage', '.cookie', 'importScripts']) assert.ok(!kod.includes(x), x);
  assert.deepEqual([...new Set(kod.match(/https?:\/\/[^\s'"`)\\]+/g).map((u) => new URL(u).host))].sort(), ['aleyulala.blogspot.com', 'aleyulala.github.io', 'i.ytimg.com', 'negronshow.blogspot.com', 'script.google.com', 'www.w3.org', 'www.youtube.com']);
  assert.ok(ham.length < 100000, `boyut ${ham.length}`);
  const css = oku('sohbet-1.css'); assert.match(css, /--k:\s*12px/); assert.ok(!css.includes('@import')); for (const [, u] of css.matchAll(/url\(\s*['"]?([^'")]+)/g)) assert.ok(/^data:image\/svg|^https:\/\/fonts\.gstatic\.com\/s\/googlesanstext\/v29\/[\w-]+\.woff2$/.test(u), u); assert.ok(css.length < 40000, `boyut ${css.length}`);
  const gs = oku('sohbet-kod.txt'), html = oku('sohbet-html.txt');
  for (const [ad, t] of Object.entries({ ham, css, gs, html })) assert.ok(!/AIza[\w-]{20}|AQ\.[\w-]{20}|[\w.-]+@(gmail|hotmail|outlook|yahoo)\./.test(t), ad + ' içinde sır ya da e-posta yok');
  assert.ok(!gs.includes('`') && !/^[ \t]/m.test(gs) && !/^(const|let|class) /m.test(gs), 'telefondan yapıştırınca bozulmayacak biçimde'); assert.ok(html.includes('panel/sohbet-1.js') && html.includes('panel/sohbet-1.css'));
  assert.ok(!ham.includes('sohbet-kur') && !fs.existsSync(new URL('../docs/panel/sohbet-kur.html', import.meta.url)), 'kurulum sayfası kaldırıldı (kullanıcının kararı, 2026-12-30)');
});
