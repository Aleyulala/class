/* Mesajdaki API anahtarı (chatcmd.js keyIn): bölünerek yapıştırılan anahtar da yakalanır, ardındaki sözcükler anahtara yapışmaz, sıradan cümle anahtar sanılmaz. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../docs/chatcmd.js';

const keyIn = (...a) => C.keyIn(...a), P = C.parseSettingCommand, R = C.redactSecrets;
const GEM = 'AIzaSyD4kPq7Lw2Rt9Xb3Vn6Mc8Zj1Hf5Gd0QMn'; /* uydurma */
const OR = 'sk-or-v1-' + '9f3b'.repeat(16), GROQ = 'gsk_a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6';
const RAW = 'k9Qw3Er7Ty1Ui5Op8As2Df6Gh4Jk0Lz'; /* öneki tanınmayan */

test('boşlukla ya da satır sonuyla bölünmüş anahtar tek anahtardır', () => {
  for (const s of [GEM, `${GEM.slice(0, 20)} ${GEM.slice(20)}`, `${GEM.slice(0, 6)}\n${GEM.slice(6, 22)}\n${GEM.slice(22)}`, `${GEM.slice(0, 36)} ${GEM.slice(36)}`, `“${GEM}”`, `\u200b${GEM.slice(0, 9)}\u200b${GEM.slice(9)}`]) {
    assert.deepEqual(keyIn(s), { provider: 'gemini', value: GEM }, JSON.stringify(s));
    assert.deepEqual(P(s), { op: 'secret', provider: 'gemini', value: GEM }, 'kart açık değilken de sohbete gitmez');
    assert.equal(R(s).replace(/[“”]/g, ''), '[gizli anahtar]');
  }
  assert.equal(keyIn(`${OR.slice(0, 30)} ${OR.slice(30)}`).value, OR);
  assert.equal(keyIn(`${GROQ.slice(0, 12)} ${GROQ.slice(12)}`).value, GROQ);
});

test('anahtardan sonraki sözcükler anahtara yapışmaz; benzeyen ama bütünü anahtar olmayan yazı da saklanır', () => {
  assert.deepEqual(keyIn(`${GEM} bunu kaydet`), { provider: 'gemini', value: GEM });
  assert.deepEqual(keyIn(`${GEM} bunu kaydet`, { card: true }), { provider: 'gemini', value: '' }, 'kart yalnız anahtarı ister');
  const cut = `${GEM.slice(0, 20)} ${GEM.slice(20)} bunu kaydet`;
  assert.deepEqual(keyIn(cut), { provider: 'gemini', value: '' });
  assert.deepEqual(P(cut), { op: 'secret', provider: 'gemini', value: '' });
  assert.equal(R(cut), '[gizli anahtar]', 'parçaları balonda kalmaz');
  assert.equal(R(`${GEM.slice(0, 6)} ${GEM.slice(6)} lütfen kaydet`), '[gizli anahtar]');
  assert.equal(R(`bunu kaydet ${GEM}`), 'bunu kaydet [gizli anahtar]');
});

test('öneki tanınmayan anahtar: tek başına yazılınca anahtar sayılır; kart beklerken cümle içinde de saklanır', () => {
  assert.deepEqual(P(RAW), { op: 'secret', provider: '', value: RAW });
  assert.equal(R(RAW), '[gizli anahtar]');
  assert.deepEqual(keyIn(RAW, { card: true }), { provider: '', value: RAW });
  assert.deepEqual(keyIn(`${RAW.slice(0, 14)} ${RAW.slice(14)}`, { card: true }), { provider: '', value: RAW });
  assert.deepEqual(keyIn(`anahtarım ${RAW}`, { card: true }), { provider: '', value: '' });
});

test('anahtar nerede geçerse geçsin yakalanır ve silinir: komut satırı, ayar dosyası, adres, kod, uzun yazı, görünmez karakter', () => {
  const uzun = 'Fotosentez bitkilerin ışıkla besin üretmesidir. '.repeat(20), IZ = /AIza|gsk_|sk-|xai-|hf_/;
  const S = [[`export GEMINI_API_KEY=${GEM}`, 'export GEMINI_API_KEY=[gizli anahtar]'], [`{"apiKey":"${GROQ}"}`, '{"apiKey":"[gizli anahtar]"}'], [`https://ornek.com/v1/models?key=${GEM}`, 'https://ornek.com/v1/models?key=[gizli anahtar]'],
    [`Authorization: Bearer ${OR}`, 'Authorization: Bearer [gizli anahtar]'], [`const key = '${GEM}';`, "const key = '[gizli anahtar]';"], [`${GEM} ve ${GROQ}`, '[gizli anahtar] ve [gizli anahtar]'], [`${uzun}${GEM} ${uzun}`, `${uzun}[gizli anahtar] ${uzun}`],
    [`anahtarım AI\u200bza${GEM.slice(4)} tamam mı`, '[gizli anahtar]']];
  for (const [s, out] of S) { assert.equal(P(s)?.op, 'secret', s.slice(0, 60)); assert.equal(R(s), out); assert.doesNotMatch(R(s), IZ); }
  for (const [k, id] of [['sk-svcacct-' + 'Zx9'.repeat(10), 'openai'], ['sk-ant-api03-' + 'aB3_'.repeat(9), 'anthropic'], ['xai-' + 'q7W'.repeat(12), 'xai'], ['hf_' + 'aB3'.repeat(11), 'hf']]) {
    assert.deepEqual(keyIn(k), { provider: id, value: k }); assert.deepEqual(keyIn(k, { card: true }), { provider: id, value: k }); assert.equal(R(`şunu dene: ${k}`), 'şunu dene: [gizli anahtar]');
  }
});

test('sıradan yazı anahtar değildir (kart beklerken de sohbete gider)', () => {
  for (const s of ['2024 yılında dünya nüfusu ne kadardı?', 'gemini-3.5-flash-lite modeli nasıl?', 'gpt-4o-mini-2024-07-18 iyi mi', 'sk-learn nedir?', 'hf_hub_download ne işe yarar?', 'iPhone15 ile GalaxyS24 karşılaştır', 'IMG_20240506_123456.jpg dosyasını özetle', 'https://aistudio.google.com/apikey nedir', 'AIza kısa', 'merhaba', '3b1f0c9e8d7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c', '123e4567-e89b-12d3-a456-426614174000']) {
    assert.equal(keyIn(s), null, s); assert.equal(R(s), s);
    if (/\s/.test(s)) assert.equal(keyIn(s, { card: true }), null, `kart: ${s}`);
  }
  for (const s of ['TR330006100519786457841326', 'IMG_20240506_123456.jpg', 'gemini-3.5-flash-lite', 'https://ornek.com/a1B2c3D4e5F6g7H8i9J0k1L2']) assert.equal(keyIn(s), null, s);
});
