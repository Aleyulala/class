/* Plus paneli (docs/panel): mesaj yerinin kodu (Kod.gs) Google'sız ortamda çalıştırılır, panel dosyasının değişmez kuralları denetlenir.
   Çalıştırma:  node --test tests/panel.test.mjs */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { apps, sunucu } from './panel/yer.mjs';
const oku = (f) => fs.readFileSync(new URL('../docs/panel/' + f, import.meta.url), 'utf8');
const K1 = 'a'.repeat(32), K2 = 'b'.repeat(32); let say = 0; const no = () => (++say).toString(16).padStart(32, '0');
const yaz = (A, x) => A.gonder({ is: 'yaz', oda: 'genel', ad: 'Elif', metin: 'merhaba', no: no(), kim: K1, ...x });
const liste = (A, oda = 'genel') => A.al({ is: 'liste', oda }).mesajlar;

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
  const g = A.sayfa().r.slice(1); assert.ok(g.every((r) => typeof r[2] === 'string' && typeof r[3] === 'string' && r[3] !== '#FORMÜL!'), JSON.stringify(g.map((r) => r[3]))); assert.equal(g[0][3], m[0]);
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
test('Kod.gs: mesajı yazan siler, başkası silemez; Gizle sütunu da gizler', () => {
  const A = apps(); A.saatKur(1e12); const a = yaz(A).mesaj, b = yaz(A, { metin: 'ikinci' }).mesaj;
  assert.equal(A.gonder({ is: 'sil', id: a.id, kim: K2 }).hata, 'izin'); assert.equal(A.gonder({ is: 'sil', id: a.id }).hata, 'izin'); assert.equal(A.gonder({ is: 'sil', id: a.id, kim: K2, sifre: '' }).hata, 'izin', 'şifre konmamışken boş şifre sahip sayılmaz'); assert.equal(liste(A).length, 2);
  assert.equal(A.gonder({ is: 'sil', id: a.id, kim: K1 }).tamam, true); assert.deepEqual(liste(A).map((x) => x.id), [b.id]); assert.equal(A.sayfa().r.length, 3, 'satır tabloda durur, yalnız gizlenir'); assert.equal(A.gonder({ is: 'sil', id: 'yok', kim: K1 }).tamam, true);
  A.sayfa().r[2][4] = 'x'; A.saatKur(1e12 + 26e3); assert.deepEqual(liste(A), []);
});
test('Kod.gs: şifre varsa sahibinin adı korunur, sahip herkesinkini silebilir', () => {
  const A = apps({ sifre: 'mavi-kedi' }); for (const ad of ['Ali', 'ALİ', 'alı', ' a l i ', 'A.l.i', 'Âli']) assert.equal(yaz(A, { ad }).hata, 'korunan', ad);
  assert.equal(yaz(A, { ad: 'Ali', sifre: 'mavi' }).hata, 'korunan'); const s = yaz(A, { ad: 'Ali', sifre: 'mavi-kedi', kim: K2 }).mesaj; assert.equal(s.sahip, true); const e = yaz(A, { ad: 'Alican' }).mesaj; assert.equal(e.sahip, false);
  assert.ok(!JSON.stringify([A.sayfa().r, liste(A)]).includes('mavi-kedi'), 'şifre hiçbir yere yazılmaz');
  assert.equal(A.gonder({ is: 'sil', id: e.id, kim: K2, sifre: 'yanlış' }).hata, 'izin'); assert.equal(A.gonder({ is: 'sil', id: e.id, kim: K2, sifre: 'mavi-kedi' }).tamam, true); assert.deepEqual(liste(A).map((x) => x.id), [s.id]);
  assert.equal(yaz(apps(), { ad: 'Ali' }).mesaj.sahip, false, 'şifre konmamışsa kimse "Yazar" görünmez');
});
test('Kod.gs: hız sınırı kişi ve oda başına; bir dakika sonra açılır', () => {
  const A = apps(); A.saatKur(1e12); for (let i = 0; i < 8; i++) assert.ok(yaz(A).tamam); assert.equal(yaz(A).hata, 'yavas'); assert.ok(yaz(A, { kim: K2 }).tamam);
  let r; for (let i = 0; i < 70 && !r?.hata; i++) r = yaz(A, { kim: (1000 + i).toString(16).padStart(32, 'c') }); assert.equal(r.hata, 'yogun'); assert.ok(yaz(A, { oda: 'başka', kim: K2 }).tamam); const n = liste(A).length; assert.equal(n, 60);
  A.saatKur(1e12 + 61e3); assert.ok(yaz(A).tamam); assert.equal(liste(A).length, n + 1);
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
test('panel dosyaları birbirini tutar', () => {
  const satir = '<script src="https://aleyulala.github.io/class/docs/panel/panel-1.js" async="async"></script>'; assert.ok(oku('panel-1.js').includes(satir)); const i = oku('index.html'); assert.ok(i.includes("YER = 'https://aleyulala.github.io/class/docs/panel/panel-1.js'") && i.includes('src="panel-1.js" data-depo="deneme"'));
  assert.ok(!/@import|url\(/.test(oku('plusui-1.css'))); const d = JSON.parse(oku('depo.json')); assert.deepEqual(Object.keys(d), ['depo']); assert.match(d.depo, /^$|^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);
  assert.match(oku('Kod.gs'), /const SAHIP_SIFRE = '';/, 'depoya şifre konmaz');
});
