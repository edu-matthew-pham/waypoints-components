import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetConfig, cellChange, textConfig, readingConfig, labellingConfig, hotspotsConfig, comparisonSettings } from '../src/from-settings.js';
import { createParts, readPartColour, readView } from '../src/viewer-3d-model.js';
const sheet = (lines, change = '', answer = 'A1') => sheetConfig({ lines: lines.map(cells => ({ cells })), change, answer });

test('sheet rows, with | or tabs, and the cells people can change', () => {
  const s = sheet(['Item | Number', 'Paint |  | =A1&"x"'], 'b1:a2, C2', 'c2');
  assert.deepEqual(s, { cols: 3, rows: 2, cells: { A1: 'Item', B1: 'Number', A2: 'Paint', C2: '=A1&"x"' }, editable: ['A1', 'A2', 'B1', 'B2', 'C2'], answer: 'C2' });
  assert.deepEqual(sheet(['a\tb|c']).cells, { A1: 'a', B1: 'b|c' });
  assert.deepEqual(sheet(['a']).editable, []);
  assert.throws(() => sheet(['a'], 'B1'), /no cell B1/); assert.throws(() => sheet(['a'], '', 'A2'), /no cell A2/);
  assert.throws(() => sheet(['|'.repeat(12)]), /12 cells/);
  const old = { cols: 1, rows: 1, cells: {} }; assert.equal(sheetConfig(old), old);
});
test('a change to one cell', () => {
  assert.deepEqual(cellChange('b2 = 6'), ['B2', '6']); assert.deepEqual(cellChange('B2==A1*2'), ['B2', '=A1*2']);
  assert.deepEqual(cellChange('C10='), ['C10', '']);
  for (const bad of ['6', 'M2=1', 'B0=1', 5, '']) assert.equal(cellChange(bad), null);
});
test('text with choices marked in it', () => {
  const parts = passage => textConfig({ question: 'q', passage }).parts;
  assert.deepEqual(parts('a [[b | right]] [[c]]\n'), [{ text: 'a ' }, { text: 'b ', selectable: true, correct: true }, { text: ' ' }, { text: 'c', selectable: true, correct: false }, { text: '\n' }]);
  assert.deepEqual(parts('[[x[0]|right]][[y[1]]]').map(p => p.text), ['x[0]', 'y[1]']);
  assert.equal(parts('[[a|right]][[b]]' + 'z'.repeat(1200)).length, 5);
  assert.throws(() => parts('[[a|right]]'), /at least two/); assert.throws(() => parts('[[a]] [[b]]'), /right answer/);
});
test('sentences keep apart, one to a row', () => {
  const raw = { question: 'q', sentences: [{ text: 'One', right: false }, { text: 'Two!”', right: true }] };
  assert.deepEqual(readingConfig(raw), { question: 'q', sentences: ['One.', 'Two!”'], answer: 1 });
  assert.throws(() => readingConfig(raw, s => (s === 'One.' ? 2 : 1)), /Row 1 has more than one/);
});
test('boxes stay on the picture, extra labels have none, and an empty picture is the example', () => {
  const place = { x: 90, y: -5, width: 40, height: 0 };
  assert.deepEqual(labellingConfig({ picture: '', labels: [{ label: 'a', zone: 'z', ...place }, { label: 'b', zone: '', ...place }] }, 'eg'),
    { title: undefined, question: undefined, alt: undefined, src: 'eg', labels: [{ label: 'a', zone: 'z', x: 90, y: 0, width: 10, height: 1 }, { label: 'b' }] });
  assert.equal(hotspotsConfig({ picture: 'mine', regions: [] }, 'eg').src, 'mine');
  const c = comparisonSettings({ before: '', beforeAlt: 'b', after: 'x', afterAlt: 'a', fade: true, position: 5 }, { before: 'e1', after: 'e2' });
  assert.deepEqual([c.before.src, c.after.src, c.mode], ['e1', 'x', 'fade']);
});
test('3D parts: standing on the ground, names of their own', () => {
  const [p] = createParts([{ name: 'Leg', shape: 'cylinder', height: 4, up: 1, colour: 'red' }]);
  assert.deepEqual([p.at, p.size, p.colour], [[0, 3, 0], [1, 4, 1], '#dc2626']);
  assert.throws(() => createParts([{ name: 'a', shape: 'box' }, { name: 'A', shape: 'box' }]), /name of its own/);
  assert.throws(() => createParts([{ name: 'a', shape: 'box', width: 0 }]), /more than 0/);
  assert.throws(() => createParts([{ name: 'a', shape: 'toString' }]), /use box/);
  assert.deepEqual(readPartColour('Front leg = Blue'), { name: 'Front leg', colour: '#2563eb' });
  assert.deepEqual(readPartColour('Seat: #0f0'), { name: 'Seat', colour: '#00ff00' });
  for (const bad of ['Seat', 'Seat = wobble', 5]) assert.equal(readPartColour(bad), null);
  assert.equal(readView(' Top '), 'top'); assert.equal(readView('constructor'), null);
});
