/* Dosyadan metin çıkarma ve metni arama parçalarına bölme (docs/extract.js). Çalıştırma: node --test tests/extract.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readDoc, readText, decodeText, pdfWhy, pdfScanned, chunkText, dateKind, dateText } from '../docs/extract.js';
import { zipOf, xlsxOf, win1254 } from './e2e/fixtures/dosyalar.mjs';

/* 2.1.31'deki bölücü: düz yazıda parçalar (dolayısıyla cevaplardaki alıntılar) birebir aynı kalmalı */
function eski(text, max = 900) {
  const paras = text.replace(/\r/g, '').split(/\n{2,}/).map((p) => p.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  const out = []; let cur = '';
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  for (const p of paras) {
    if (p.length > max) { push(); const sents = p.split(/(?<=[.!?…])\s+/); for (const s of sents) { if ((cur + ' ' + s).length > max) push(); cur += (cur ? ' ' : '') + s; } push(); continue; }
    if ((cur + '\n\n' + p).length > max) push();
    cur += (cur ? '\n\n' : '') + p;
  }
  push(); return out;
}
const cumle = (i) => `Bu, ${i}. cümledir; içinde virgül, noktalı virgül ve ${i},5 gibi sayılar geçer${i % 3 ? '.' : i % 2 ? '!' : '?'}`;
const yazi = (n, k) => Array.from({ length: n }, (_, i) => (i % 7 === 0 ? `## Başlık ${i}\n` : '') + Array.from({ length: (i % k) + 1 }, (_, j) => cumle(i * 10 + j)).join(i % 4 ? ' ' : '\n')).join('\n\n');

test('düz yazı: parçalar eskisiyle birebir aynı', () => {
  const siir = Array.from({ length: 12 }, (_, i) => `Akşam olur, ${i}. yıldız doğar\nBen seni beklerim`).join('\n\n');
  const srt = Array.from({ length: 60 }, (_, i) => `${i + 1}\n00:00:${String(i).padStart(2, '0')},000 --> 00:00:${String(i).padStart(2, '0')},900\nAltyazı satırı, ${i}`).join('\n\n');
  const liste = Array.from({ length: 30 }, (_, i) => `- madde ${i}: kısa açıklama.\n\t- alt madde`).join('\n');
  for (const [ad, t] of Object.entries({ kisa: 'Merhaba dünya.', bos: '', bosluk: ' \n\n \t\n', yazi: yazi(60, 5), uzun: yazi(12, 40), siir, srt, liste, tekSekme: 'Ad:\tMehmet\n\nSoyad:\tYılmaz', crlf: yazi(20, 9).replace(/\n/g, '\r\n') })) assert.deepEqual(chunkText(t), eski(t), ad);
});
test('bölünemeyen uzun yazı: satır sonundan, sonra boşluktan kesilir; metin kaybolmaz', () => {
  const satir = Array.from({ length: 200 }, (_, i) => `Öğrenci adı ${i}`).join('\n'), a = chunkText(satir);
  assert.ok(a.length > 3 && a.every((c) => c.length <= 900)); assert.equal(a.join('\n'), satir);
  const uzun = 'kelime '.repeat(2000).trim(), b = chunkText(uzun); assert.ok(b.every((c) => c.length <= 900)); assert.equal(b.join(' '), uzun);
  const emoji = '😀'.repeat(3000), c = chunkText(emoji); assert.equal(c.join(''), emoji); assert.ok(c.every((x) => x.length <= 900 && !/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(x)));
});
const satirlar = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
test('uzun tablo: her parçada başlık var, satırlar bölünmez, hiçbiri kaybolmaz', () => {
  for (const [sep, show] of [['\t', ' | '], [';', ';'], [',', ','], [' | ', ' | ']]) {
    const head = ['No', 'Ad Soyad', 'Not'].join(sep), rows = satirlar(700, (i) => [i, `Öğrenci ${i}`, 50 + (i % 50)].join(sep));
    const a = chunkText(['## Liste', head, ...rows].join('\n')), H = head.replaceAll(sep, show);
    assert.ok(a.length > 10); assert.ok(a.every((c) => c.length <= 1500 && c.split('\n').filter((l) => l === H).length === 1 && c.startsWith('## Liste\n')), sep);
    assert.deepEqual(a.flatMap((c) => c.split('\n').filter((l) => /^\d/.test(l))), rows.map((r) => r.replaceAll(sep, show)), sep);
  }
});
test('tablo: başlığı bulur (sayfa başlığı, boş satır, iki satırlı başlık), veriyi başlık sanmaz', () => {
  const rows = satirlar(200, (i) => `${i}\tAli ${i}\t${i * 3}`);
  const son = (t) => chunkText(t).at(-1).split('\n');
  assert.deepEqual(son(['## Okul', '2025-2026 Not Listesi', '', 'No\tAd\tPuan', ...rows].join('\n')).slice(0, 2), ['## Okul', 'No | Ad | Puan']);
  assert.deepEqual(son(['## Okul', 'Not Listesi', '\t\t2. Dönem', 'No\tAd\tPuan', ...rows].join('\n')).slice(0, 4), ['## Okul', 'Not Listesi', '| | 2. Dönem', 'No | Ad | Puan']);
  assert.match(son(rows.join('\n'))[0], /^\d+ \| Ali/, 'başlıksız listede ilk satır tekrarlanmaz');
  assert.equal(son(['Ad\t2024\t2025', ...satirlar(200, (i) => `Şube ${i}\t${i}\t${i + 9}`)].join('\n'))[0], 'Ad | 2024 | 2025', 'yıl sütunu başlıktır');
  /* arada boş satır olan liste: sonraki parçalar da başlığı taşır; yeni tablo kendi başlığını getirir */
  const a = chunkText(['Ad\tBorç', ...satirlar(80, (i) => `Kişi ${i}\t${i}${i % 9 ? '' : '\n'}`), '', 'Ürün\tFiyat\tStok', ...satirlar(80, (i) => `Ürün ${i}\t${i}\t5`)].join('\n'));
  for (const c of a) for (const [rx, h] of [[/^Kişi/m, 'Ad | Borç'], [/^Ürün \d/m, 'Ürün | Fiyat | Stok']]) if (rx.test(c)) assert.ok(c.includes(h) && c.indexOf(h) < c.search(rx), c.slice(0, 200));
});
test('küçük tablo: boş hücre sütunu kaydırmaz; eski kayıtlı Excel metni de düzelir', () => {
  assert.deepEqual(chunkText('## Borçlar\nAd\tTelefon\tBorç\nMehmet\t\t850'), ['## Borçlar\nAd | Telefon | Borç\nMehmet | | 850']);
  const eskiKayit = ['## sheet1', 'Ad\tBorç', ...satirlar(100, (i) => `Kişi ${i}\t${i}`), '## sheet2', 'Ürün\tFiyat', ...satirlar(100, (i) => `Mal ${i}\t${i}`)].join('\n');
  for (const c of chunkText(eskiKayit)) { if (/^Kişi/m.test(c)) assert.ok(c.startsWith('## sheet1\nAd | Borç'), c.slice(0, 60)); if (/^Mal/m.test(c)) assert.match(c, /## sheet2\nÜrün \| Fiyat/); }
});
test('Markdown tablosu ve çok geniş tablo', () => {
  const md = ['| Ad | Not |', '|----|:---:|', ...satirlar(150, (i) => `| Kişi ${i} | ${i} |`)].join('\n');
  assert.ok(chunkText(md).every((c) => c.startsWith('| Ad | Not |\n|----|:---:|\n| Kişi')));
  const genis = [satirlar(120, (i) => `Sütun adı ${i}`).join('\t'), ...satirlar(20, (r) => satirlar(120, (i) => r * i).join('\t'))].join('\n');
  assert.ok(chunkText(genis).every((c) => c.length <= 1500), 'küçük modelin sınırına sığar');
  assert.ok(chunkText(satirlar(400, (i) => `Ali ${i},5`).join('\n')).at(-1).startsWith('Ali '), '"Ali 12,5" tablo değildir');
});
test('kod dili verilince kod bölücü çalışır', () => { assert.ok(chunkText('function a() {}\nfunction b() {}', 900, 'javascript').length >= 1); });

const oku = (buf, ad = 'x.xlsx') => readDoc(new File([buf], ad));
test('Excel: boş hücre, tarih, sayfa adı ve sırası, zengin metin, sayı temizliği', async () => {
  const x = xlsxOf([
    { name: 'Borçlar & Alacak', rows: [['Ad', 'Telefon', 'Borç', 'Son ödeme'], ['Mehmet', null, 850, { n: 46114, s: 1 }], [], [null, null, 0.30000000000000004, { n: 46114.6041666667, s: 4 }], [null, 'çok\nsatırlı\thücre', { n: 12, s: 5 }, { n: 0.75, s: 3 }]] },
    { name: 'Boş', rows: [] },
    { name: 'İkinci', rows: [[null, null, 'C'], [null, null, { xml: '<c r="C2" t="inlineStr"><is><r><t>Ka</t></r><r><rPr><b/></rPr><t xml:space="preserve">lın &amp; ince</t></r><rPh sb="0" eb="1"><t>okunuş</t></rPh></is></c>' }, { xml: '<c r="D2" t="b"><v>1</v></c>' }, { xml: '<c r="E2"><f>SUM(A1:A2)</f></c>' }, { xml: "<c r='F2' t='str'><f>A1</f><v></v></c>" }, { xml: '<c r="H2"><f>H1*2</f><v/></c>' }, { xml: '<c r="G2" t="e"><v>#N/A</v></c>' }, { xml: '<c r="AA2" t="str"><v>son</v></c>' }]] },
  ]);
  assert.equal(await oku(x), '## Borçlar & Alacak\nAd\tTelefon\tBorç\tSon ödeme\nMehmet\t\t850\t02.04.2026\n\n\t\t0.3\t02.04.2026 14:30\n\tçok satırlı hücre\t12\t18:00\n\n## İkinci\nC\nKalın & ince\tDOĞRU\t=SUM(A1:A2)\t#N/A\t=H1*2\tson');
});
test('Excel: 1904 tarih sistemi, ad alanı önekli XML, workbook.xml olmayan dosya', async () => {
  assert.match(await oku(xlsxOf([{ name: 'M', rows: [[{ n: 46114 - 1462, s: 1 }, { n: 0.5, s: 3 }]] }], { date1904: true })), /02\.04\.2026\t12:00/);
  const s = (n, v) => [`xl/worksheets/sheet${n}.xml`, `<x:worksheet xmlns:x="u"><x:cols><x:col min="1"/></x:cols><x:sheetData><x:row><x:c><x:v>${v}</x:v></x:c><x:c/><x:c t="inlineStr"><x:is><x:t>ad${v}</x:t></x:is></x:c></x:row></x:sheetData></x:worksheet>`];
  assert.equal(await oku(zipOf(Object.fromEntries([s(10, 10), s(2, 2)]))), '## sheet2\n2\tad2\n\n## sheet10\n10\tad10');
});
test('tarih biçimi tanıma: tarih olmayan biçim tarihe çevrilmez', () => {
  const k = (c) => dateKind(200, c);
  for (const c of ['General', '0.00', '#,##0.00\\ "TL"', '#,##0\\ "gün"', '[Red]0', '[$₺-41F]#,##0.00', '_-* #,##0.00\\ _T_L_-', '@', '0.00E+00', '"Sayı: "0']) assert.equal(k(c), '', c);
  assert.equal(k('dd/mm/yyyy;@'), 'd'); assert.equal(k('[$-41F]d mmmm yyyy'), 'd'); assert.equal(k('mmm-yy'), 'd'); assert.equal(k('dd.mm.yyyy hh:mm'), 'dt'); assert.equal(k('[h]:mm'), 't'); assert.equal(k('hh:mm:ss AM/PM'), 'ts'); assert.equal(dateKind(14), 'd'); assert.equal(dateKind(22), 'dt'); assert.equal(dateKind(4), '');
  assert.equal(dateText(1, 'd'), '01.01.1900'); assert.equal(dateText(61, 'd'), '01.03.1900'); assert.equal(dateText(45351, 'd'), '29.02.2024'); assert.equal(dateText(1.5, 't'), '36:00', 'süre'); assert.equal(dateText(0, 'd'), '0'); assert.equal(dateText(-5, 'd'), '-5');
});

const TR = "Şükrü ağabey, ığdır'dan çiğ köfte getirdi. İĞÜŞÖÇ";
const enc = (s) => new TextEncoder().encode(s), u16 = (s, be) => { const b = Buffer.from(s, 'utf16le'); return new Uint8Array(be ? b.swap16() : b); };
test('metin çözme: UTF-8, UTF-16, Windows-1254; gerçek metin ikili sanılmaz', () => {
  assert.equal(decodeText(enc(TR)), TR); assert.equal(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...enc(TR)])), TR);
  assert.equal(decodeText(new Uint8Array(win1254(TR))), TR); assert.equal(decodeText(new Uint8Array(win1254('ğ'))), 'ğ');
  assert.equal(decodeText(new Uint8Array([0xff, 0xfe, ...u16(TR)])), TR); assert.equal(decodeText(new Uint8Array([0xfe, 0xff, ...u16(TR, true)])), TR); assert.equal(decodeText(u16(TR)), TR, 'imzasız'); assert.equal(decodeText(u16(TR, true)), TR);
  for (const t of ['', 'a', 'ğ', '\n', 'BMW fiyat listesi 2026 ve diğer modeller', 'PK kısaltması', 'print("merhaba")\n\x1a', '\x1b[32mtamam\x1b[0m günlük', 'sayfa 1\x0csayfa 2', 'x\x01y', '日本語のテキスト', '😀']) assert.equal(decodeText(enc(t)), t, JSON.stringify(t));
  const kesik = enc(TR.repeat(20)).slice(0, -1); assert.ok(decodeText(kesik).startsWith(TR), 'yarım kalan son harf bütün dosyayı bozmaz');
});
test('metin olmayan dosya ayırt edilir', () => {
  const jpg = [0xff, 0xd8, 0xff, 0xe0, ...Array.from({ length: 3000 }, (_, i) => (i * 73 + (i >> 3) * 31) & 255)];
  for (const b of [jpg, [0, 1, 2, 3], new Uint8Array(zipOf({ 'a.txt': 'x' })), Array(100).fill(0)]) assert.equal(decodeText(new Uint8Array(b)), null);
});
test('belge okuma: neden Türkçe söylenir, uzantısı yanlış belge yine okunur', async () => {
  const f = (b, n) => new File([b], n), pdf = async () => 'PDF METNİ', oku2 = (b, n) => readText(f(b, n), pdf), ole = (d) => Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(504), Buffer.from(d, 'utf16le'), Buffer.alloc(80)]);
  await assert.rejects(readDoc(f('PK bozuk', 'a.docx')), /^Error: dosya bozuk/); await assert.rejects(readDoc(f(zipOf({ 'a.txt': 'x' }), 'a.xlsx')), /dosya bozuk/); await assert.rejects(readDoc(f(ole('EncryptedPackage'), 'a.xlsx')), /dosya parolalı/);
  for (const [d, rx] of [['WordDocument', /eski Word.*\.docx/], ['Workbook', /eski Excel.*\.xlsx/], ['PowerPoint Document', /eski PowerPoint.*\.pptx/], ['Başka', /okunamıyor/]]) await assert.rejects(oku2(ole(d), 'a.doc'), rx);
  await assert.rejects(oku2('{\\rtf1 a}', 'a.rtf'), /RTF/); await assert.rejects(oku2(zipOf({ 'a.txt': 'x' }), 'a.zip'), /sıkıştırılmış/); await assert.rejects(oku2(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 1, 2, 3, 4]), 'a.png'), /resim/); await assert.rejects(oku2(Buffer.from([1, 2, 3, 4, 5, 6]), 'a.dat'), /belge ya da metin dosyası değil/);
  assert.equal(await oku2('%PDF-1.4 …', 'a.bin'), 'PDF METNİ'); assert.equal(await oku2('PDF anlatımı: dosya %PDF-1.4 ile başlar', 'a.txt'), 'PDF anlatımı: dosya %PDF-1.4 ile başlar');
  assert.equal(await oku2(xlsxOf([{ name: 'S', rows: [['Ad', 1]] }]), 'a.xlsm'), '## S\nAd\t1');
  assert.ok(pdfScanned(' \n\nCamScanner ile tarandı\n\n Scanned with CamScanner')); assert.ok(!pdfScanned('Merhaba')); assert.match(pdfWhy({ name: 'PasswordException' }), /parolalı/); assert.match(pdfWhy(new Error('Invalid PDF structure.')), /bozuk/); assert.match(pdfWhy(new Error('Setting up fake worker failed')), /yüklenemedi/);
});
