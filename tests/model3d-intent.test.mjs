import test from 'node:test';
import assert from 'node:assert/strict';
import { model3dIntent, model3dInstallIntent, extractProgram, model3dMessages, fileSlug, fmtSize, SAND3D_PROMPT } from '../docs/agents/model3d.js';
import { classify } from '../docs/agents/route.js';

/* "3D model yap" niyeti: konu doğru ayrılır, 3D ile ilgisiz cümleler yakalanmaz */
const YES = [
  ['masa 3D modeli yap', 'masa'],
  ['3D model yap: kupa', 'kupa'],
  ['/3d dişli çark', 'dişli çark'],
  ['bir sandalyenin üç boyutlu modelini oluştur', 'sandalye'],
  ['3D bir kupa yap', 'kupa'],
  ['Eyfel kulesinin 3d modelini çizer misin', 'Eyfel kulesi'],
  ['3 boyutlu masa modeli oluştur', 'masa'],
  ['bana 3d araba yap', 'araba'],
  ['vazo için 3D model hazırla', 'vazo'],
  ['ahşap bir sandalye 3D modeli üretir misin?', 'ahşap bir sandalye'],
  ['lego tuğlası 3D baskı dosyası hazırla', 'lego tuğlası'],
  ['Ali\'nin 3d modelini yap', 'Ali'],
  ['3D model oluştur: basit bir raf', 'basit bir raf'],
];
const EMPTY = ['3d model yap', '/3d', '3D model oluşturur musun'];
const NO = ['3D yazıcı nedir?', '3D modelleme hakkında kaynak bul', '3D film izledim', 'fotosentezi 3 boyutlu anlat', '3d görsel çiz', '3D logo yap', 'masa yap', 'bir kedi çiz', 'model seç', '3 boyutlu geometri nedir'];

test('3D niyeti: konu ayrılır', () => {
  for (const [t, s] of YES) assert.deepEqual(model3dIntent(t), { subject: s }, t);
  for (const t of EMPTY) assert.deepEqual(model3dIntent(t), { subject: '' }, t);
  for (const t of NO) assert.equal(model3dIntent(t), null, t);
});

test('yönlendirici: 3D istekleri model3d, "3D görsel çiz" görsele, kaynak bul kaynağa', () => {
  assert.equal(classify('masa 3D modeli yap'), 'model3d');
  assert.equal(classify('/3d dişli çark'), 'model3d');
  assert.notEqual(classify('3d görsel çiz'), 'model3d');
  assert.equal(classify('3D modelleme hakkında kaynak bul'), 'srcfind');
  assert.equal(classify('3D motorunu kur'), 'model3d:install');
  assert.equal(classify('sand3d kur'), 'model3d:install');
});

test('kurulum niyeti', () => {
  for (const t of ['3D motorunu kur', 'sand3d kur', '3d motoru yükle', '3D motorunu kurar mısın']) assert.equal(model3dInstallIntent(t), true, t);
  for (const t of ['masa 3d modeli yap', 'motoru kur', 'python kur']) assert.equal(model3dInstallIntent(t), false, t);
});

test('program çıkarma: python bloğu, düz metin, blok yoksa boş', () => {
  assert.equal(extractProgram('Tabii!\n```python\nimport sand3d as s3d\nmodel = s3d.box("a", 1, 1, 1)\n```\nİyi çalışmalar'), 'import sand3d as s3d\nmodel = s3d.box("a", 1, 1, 1)');
  assert.equal(extractProgram('```\nimport sand3d as s3d\nmodel = 1\n```'), 'import sand3d as s3d\nmodel = 1');
  assert.equal(extractProgram('import sand3d as s3d\nmodel = 1'), 'import sand3d as s3d\nmodel = 1');
  assert.equal(extractProgram('```bash\nls\n```\n```python\nimport sand3d as s3d\n```'), 'import sand3d as s3d');
  assert.equal(extractProgram('Bunu yapamam.'), '');
});

test('istem: kısa başvuru, export yasağı, düzeltme turu', () => {
  assert.match(SAND3D_PROMPT, /Do NOT call s3d\.export/);
  assert.ok(SAND3D_PROMPT.length < 6000, `küçük modellere sığmalı (${SAND3D_PROMPT.length} karakter)`);
  const m = model3dMessages('masa');
  assert.equal(m.length, 2); assert.match(m[1].content, /masa/);
  const r = model3dMessages('masa', { code: 'model = 1', error: 'line 1: TypeError' });
  assert.equal(r.length, 4); assert.equal(r[2].role, 'assistant'); assert.match(r[3].content, /TypeError/);
});

test('dosya adı ve ölçü biçimi', () => {
  assert.equal(fileSlug('Ahşap Masa'), 'ahsap-masa'); assert.equal(fileSlug('Işık direği'), 'isik-diregi'); assert.equal(fileSlug(''), 'model');
  assert.equal(fmtSize([80, 40, 6]), '80 × 40 × 6 mm');
  assert.equal(fmtSize([800, 500, 725]), '80 × 50 × 72,5 cm');
  assert.equal(fmtSize([3000, 2000, 2500]), '3 × 2 × 2,5 m');
});
