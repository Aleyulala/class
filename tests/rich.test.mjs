import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, answerIndex } from '../docs/rich.js';

const O = ['Ribozom', 'Mitokondri', 'Çekirdek', 'Golgi'];
const quiz = (...answers) => normalize('quiz', { title: 'Hücre', questions: answers.map((answer, i) => ({ q: `Soru ${i + 1}?`, options: O, answer, explanation: 'x' })) }).questions.map((q) => q.answer);

test('doğru şık: sıra, rakam metni, harf ve şıkkın kendisi', () => {
  assert.deepEqual(quiz(1, '1', 'B', 'b)', 'Mitokondri', 'mitokondri.', 'B) Mitokondri', '(B) Mitokondri'), Array(8).fill(1));
  assert.equal(answerIndex('AB', ['0', 'A', 'B', 'AB']).i, 3, 'şık metni harften önce gelir'); assert.equal(answerIndex('B', ['0', 'A', 'B', 'AB']).i, 2);
  assert.equal(answerIndex('2. Dünya Savaşı', ['1. Dünya Savaşı', '2. Dünya Savaşı', 'Kore']).i, 1);
  assert.equal(answerIndex('3', ['2', '3', '4', '5']).i, 1); assert.equal(answerIndex('Mitokondri', ['A) Ribozom', 'B) Mitokondri']).i, 1);
});
test("1'den sayan modelde hepsi bir eksiltilir; 0 geçiyorsa olduğu gibi kalır", () => {
  assert.deepEqual(quiz(4, 1, 2), [3, 0, 1]); assert.deepEqual(quiz(0, 1, 3), [0, 1, 3]); assert.deepEqual(quiz(1, 2), [1, 2]);
});
test('anlaşılamayan cevapta A uydurulmaz: soru atılır, hiç soru kalmazsa hata', () => {
  assert.deepEqual(quiz(1, 'bilmiyorum', null, 9), [1]); assert.throws(() => quiz('hiçbiri değil'), /Yeterli soru/);
});
test('alanlar temiz: fazladan alan kaydedilmez', () => {
  assert.deepEqual(Object.keys(normalize('quiz', { questions: [{ q: 'S?', options: O, answer: 2, extra: 1 }] }).questions[0]), ['q', 'options', 'answer', 'explanation']);
});
