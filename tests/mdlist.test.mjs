import test from 'node:test';
import assert from 'node:assert/strict';
import { createLists, isItem, indentOf } from '../docs/mdlist.js';

/* md()'nin liste yolu: maddeler, boş satır, devam satırı, düz yazı */
const run = (t) => {
  const L = createLists((s) => s); let h = '';
  for (const l of t.split('\n')) {
    if (isItem(l)) h += L.item(l);
    else if (!l.trim()) L.blank();
    else { h += L.into(indentOf(l)); h += L.open ? L.text(l.trim()) : `<p>${l}</p>`; }
  }
  return h + L.close();
};

test('alt madde numarayı baştan başlatmaz (iç içe ve düz yazım)', () => {
  assert.equal(run('1. a\n2. b\n   - x\n   - y\n3. c'), '<ol><li>a</li><li>b<ul><li>x</li><li>y</li></ul></li><li>c</li></ol>');
  assert.equal(run('1. a\n- x\n2. b\n- y'), '<ol><li>a</li></ol><ul><li>x</li></ul><ol start="2"><li>b</li></ol><ul><li>y</li></ul>');
  assert.equal(run('- a\n  1. x\n  2. y\n- b'), '<ul><li>a<ol><li>x</li><li>y</li></ol></li><li>b</li></ul>');
  assert.equal(run('1) a\n2) b'), '<ol><li>a</li><li>b</li></ol>');
});
test('boş satır, açıklama ve düz yazı araya girince sayı sürer', () => {
  assert.equal(run('1. a\n\n2. b\n\n3. c'), '<ol><li>a</li><li>b</li><li>c</li></ol>');
  assert.equal(run('1. a\n\n1. b'), '<ol><li>a</li><li>b</li></ol>', '"1. 1. 1." yazılınca sayı artar');
  assert.equal(run('1. a\n   açıklama\n2. b'), '<ol><li>a<br>açıklama</li><li>b</li></ol>');
  assert.equal(run('1. a\n\n   uzun açıklama\n\n2. b'), '<ol><li>a<p>uzun açıklama</p></li><li>b</li></ol>');
  assert.equal(run('1. a\nDüz yazı\n2. b'), '<ol><li>a</li></ol><p>Düz yazı</p><ol start="2"><li>b</li></ol>');
  assert.equal(run('3. c\n5. e'), '<ol start="3"><li>c</li><li value="5">e</li></ol>', 'yazılan numara gösterilir');
});
test('girinti kaymaları listeyi bozmaz, etiketler hep dengeli kapanır', () => {
  assert.equal(run('- a\n  - b\n    - c\n- d'), '<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ul>');
  assert.equal(run('  - a\n - b\n- c'), '<ul><li>a</li><li>b</li><li>c</li></ul>');
  assert.equal(run('\t- a\n\t\t- b\n\t- c'), '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>');
  for (const t of ['1. a\n      - b\n   - c\n 2. d', '- a\n1. b\n  - c\n- d\n   3. e\nson', '* a\n\n\n    x\n  y\nz\n- b', '10. a\n   1. b\n11. c']) {
    const h = run(t), st = []; for (const [, c, n] of h.matchAll(/<(\/?)(ul|ol|li|p)\b[^>]*>/g)) { if (c) assert.equal(st.pop(), n, `${t} → ${h}`); else { if (n === 'li') assert.match(st.at(-1) || '', /^[uo]l$/); st.push(n); } }
    assert.deepEqual(st, [], h);
  }
  assert.equal(isItem('-5 derece'), false); assert.equal(isItem('2.5 kg'), false); assert.equal(isItem('2026. yılda'), true);
});
