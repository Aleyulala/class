/* Adım adım soru akışı: hangi sorunun sorulacağı ve yazılan cevabın hangi seçenek olduğu */
import test from 'node:test';
import assert from 'node:assert/strict';
import { sideDecision, recommendedSide, stepMatch, stepDanger, stepTwin } from '../docs/steps.js';

const S = (local, ai, extra = {}) => ({ local: { ok: local }, ai: { ok: ai }, cur: '', ...extra });

test('tamam: yalnız bir taraf hazırsa soru sorulmaz, o taraf yapar', () => {
  assert.deepEqual(sideDecision({ st: S('', 'yes') }), { act: 'run', side: 'ai' });
  assert.deepEqual(sideDecision({ st: S('prep', '') }), { act: 'run', side: 'local' });
  assert.deepEqual(sideDecision({ st: S('yes', 'none') }), { act: 'run', side: 'local' }, 'müzik: yalnız ajan');
});

test('tamam: iki taraf da kullanılabilirse "kim yapsın" sorulur; önceki seçim varsa sorulmaz', () => {
  assert.deepEqual(sideDecision({ st: S('yes', 'prep') }), { act: 'ask' });
  assert.deepEqual(sideDecision({ st: S('yes', 'yes'), pref: 'ai' }), { act: 'run', side: 'ai' });
  assert.deepEqual(sideDecision({ st: S('yes', 'yes'), pref: 'local' }), { act: 'run', side: 'local' });
  assert.deepEqual(sideDecision({ st: S('yes', 'prep'), pref: 'ai' }), { act: 'run', side: 'ai' }, 'hazırlanabilen önceki seçim de geçerli');
});

test('tamam: hiçbir taraf hazır değilse "ne yapalım" sorulur (deneme motoru varsa o çalışır)', () => {
  assert.deepEqual(sideDecision({ st: S('', '') }), { act: 'need', side: '' });
  assert.deepEqual(sideDecision({ st: S('', 'none') }), { act: 'need', side: 'local' }, 'tek seçenek varsa o taraf için sorulur');
  assert.deepEqual(sideDecision({ st: S('', '', { demo: true }) }), { act: 'run', side: 'demo' });
  assert.deepEqual(sideDecision({}), { act: 'need', side: '' }, 'durum bilinmiyorsa');
});

test('"ajan" / "yapay zekâ" doğrudan: hazırsa başlar, değilse o taraf için sorulur, hiç yoksa söylenir', () => {
  assert.deepEqual(sideDecision({ how: 'local', st: S('yes', 'yes') }), { act: 'run', side: 'local' });
  assert.deepEqual(sideDecision({ how: 'ai', st: S('yes', 'prep') }), { act: 'run', side: 'ai' });
  assert.deepEqual(sideDecision({ how: 'local', st: S('', 'yes') }), { act: 'need', side: 'local' });
  assert.deepEqual(sideDecision({ how: 'ai', st: S('yes', 'none') }), { act: 'none', side: 'ai' });
});

test('önerilen taraf: önceki seçim → çalışan → hazır (önce ajan) → hazırlanabilen', () => {
  assert.equal(recommendedSide(S('yes', 'yes'), 'ai'), 'ai');
  assert.equal(recommendedSide(S('yes', 'yes', { cur: 'ai' })), 'ai');
  assert.equal(recommendedSide(S('yes', 'yes')), 'local');
  assert.equal(recommendedSide(S('prep', 'yes')), 'ai');
  assert.equal(recommendedSide(S('prep', '')), 'local');
  assert.equal(recommendedSide(S('', ''), 'ai'), '', 'kullanılamayan önceki seçim önerilmez');
});

test('yazılan cevap: numara, sıra sözü ya da seçeneğin adı; devre dışı ve olmayan seçenek -1', () => {
  const opts = [{ label: 'Ajan', say: ['yerel', 'ajan yapsın'] }, { label: 'Yapay zekâ', say: ['çevrimiçi'] }, { label: 'Hayır, sohbet et', say: ['hayır'], disabled: false }];
  assert.equal(stepMatch('1', opts), 0);
  assert.equal(stepMatch('ikinci', opts), 1);
  assert.equal(stepMatch('Yapay Zeka', opts), 1, 'büyük harf ve şapkasız yazım');
  assert.equal(stepMatch('ajan yapsın', opts), 0);
  assert.equal(stepMatch('hayır.', opts), 2, 'noktalama yok sayılır');
  assert.equal(stepMatch('4', opts), -1);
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
