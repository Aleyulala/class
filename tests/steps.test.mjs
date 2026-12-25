/* Adım kartı: yazılan cevabın hangi seçenek olduğu (docs/steps.js) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepMatch, stepDanger, stepTwin } from '../docs/steps.js';

test('yazılan cevap: numara, sıra sözü ya da seçeneğin adı; devre dışı ve olmayan seçenek -1', () => {
  const opts = [{ label: 'Çalıştır', say: ['tamam', 'ajan yapsın'] }, { label: 'Bilgisayarındaki sunucu', say: ['ollama', 'çağrı kâğıdı'] }, { label: 'Hayır, sohbet et', say: ['hayır'], disabled: false }];
  assert.equal(stepMatch('1', opts), 0);
  assert.equal(stepMatch('ikinci', opts), 1);
  assert.equal(stepMatch('BİLGİSAYARINDAKİ SUNUCU', opts), 1, 'büyük harf'); assert.equal(stepMatch('calistir', opts), 0, 'Türkçe karaktersiz'); assert.equal(stepMatch('Çağrı kağıdı', opts), 1, 'şapkasız yazım');
  assert.equal(stepMatch('ajan yapsın', opts), 0);
  assert.equal(stepMatch('hayır.', opts), 2, 'noktalama yok sayılır');
  assert.equal(stepMatch('4', opts), -1);
  for (const t of ['ilk insan', 'ikinci mahmut']) assert.equal(stepMatch(t, opts), -1, t + ': yeni konu, sıra numarası değil');
  assert.equal(stepMatch('ikinci defter', opts), -1); assert.equal(stepMatch('ikinci defter', opts, { about: 'Hangi defteri açayım?' }), 1);
  assert.equal(stepMatch('belki', opts), -1);
  assert.equal(stepMatch('', opts), -1);
  assert.equal(stepMatch('2', [{ label: 'A' }, { label: 'B', disabled: true }]), -1, 'devre dışı seçenek numarayla da seçilmez');
});

test('geri alınamayan seçenek (danger) numarayla seçilmez; araya mesaj girdiyse yalnız düğmenin tam adı geçer (full)', () => {
  const opts = [{ label: 'Vazgeç', say: ['vazgec', 'hayir'] }, { label: 'Evet, defteri sil', danger: true, say: ['evet sil'] }];
  for (const t of ['2', '2.', 'ikinci']) { assert.equal(stepMatch(t, opts), -1, t); assert.equal(stepDanger(t, opts), true, t); }
  assert.equal(stepMatch('1', opts), 0); assert.equal(stepDanger('1', opts), false); assert.equal(stepDanger('3', opts), false); assert.equal(stepDanger('evet sil', opts), false);
  assert.equal(stepMatch('evet sil', opts), 1); assert.equal(stepMatch('Evet, defteri sil', opts), 1); assert.equal(stepMatch('evet defteri sil.', opts), 1);
  const full = { full: true };
  for (const t of ['1', '2', 'evet sil', 'hayır', 'vaz', '']) assert.equal(stepMatch(t, opts, full), -1, 'full: ' + t);
  assert.equal(stepMatch('evet, defteri sil', opts, full), 1); assert.equal(stepMatch('Vazgeç', opts, full), 0);
  assert.equal(stepMatch('evet defteri sil', [{ label: 'Evet, defteri sil', danger: true, disabled: true }], full), -1, 'devre dışı seçenek seçilmez');
});

test('aynı adlı iki seçenek: ad yazılınca hiçbiri seçilmez (hangisi olduğu belli değil), numara seçer', () => {
  const opts = [{ label: 'Fizik', sub: '1 not · dün' }, { label: 'fizik ', sub: '3 not · 2 ay önce' }, { label: 'Tarih', say: ['fizik değil'] }];
  assert.equal(stepMatch('Fizik', opts), -1); assert.equal(stepTwin('fizik', opts), true); assert.equal(stepMatch('fizik', opts, { full: true }), -1);
  assert.equal(stepMatch('2', opts), 1); assert.equal(stepMatch('tarih', opts), 2); assert.equal(stepTwin('tarih', opts), false); assert.equal(stepTwin('', opts), false);
  assert.equal(stepMatch('fizik', [{ label: 'Fizik' }, { label: 'Fizik', disabled: true }]), 0, 'devre dışı olan sayılmaz');
});
