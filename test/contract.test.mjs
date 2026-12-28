import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { startingSettings, checkSettings, componentPage, filesIn, withFiles } from '../src/contract.js';
import { messageNames } from '../src/compat/embed-bridge.js';
const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const { components } = JSON.parse(read('catalog.json')), manifest = JSON.parse(read('manifest.json'));
const faces = components.filter(c => c.interface).map(c => [c.id, c.interface, c]);
const face = id => components.find(c => c.id === id).interface;
const words = (id, given) => checkSettings(face(id), given).problems.map(p => p.message);

test('every component has a complete interface, and their names can be used as messages', () => {
  assert.deepEqual(faces.map(f => f[0]), components.map(c => c.id));
  assert.equal(new Set(faces.map(f => f[1].label.toLowerCase())).size, faces.length);
  for (const [id, f, c] of faces) {
    assert.match(f.version, /^\d+\.\d+\.\d+$/, id);
    assert.ok(c.assets.includes(f.file), id);
    assert.match(f.objectName, /^[A-Z][A-Za-z]+$/);
    assert.ok(f.label && f.hint && f.hint.length < 60);
    assert.ok(f.size.width > 0 && f.size.height > 0);
    for (const list of [f.sends, f.actions]) {
      const names = list.map(m => m.name);
      assert.deepEqual(messageNames(names.join(',')), names, id);
    }
    // a host may write settings as `label: value; label: value`
    for (const s of f.settings.flatMap(s => [s, ...(s.fields ?? [])])) assert.match(s.label, /^[A-Za-z][\w -]*$/, `${id} ${s.label}`);
    for (const m of f.sends) assert.ok(m.type && m.when && m.help && typeof m.atStart === 'boolean', m.name);
    for (const m of f.actions) assert.ok(m.type && m.does && m.help && m.example !== undefined, m.name);
  }
});
test('defaults and examples pass their own checks', () => {
  for (const [id, f] of faces) {
    assert.deepEqual(checkSettings(f, {}).problems, [], id);
    const start = startingSettings(f);
    assert.deepEqual(checkSettings(f, start), { settings: start, problems: [] }, id);
    start[f.settings[0].name] = null;
    assert.notEqual(startingSettings(f)[f.settings[0].name], null, 'a fresh copy each time');
  }
});
test('settings that would not work are refused in plain words', () => {
  assert.deepEqual(words('number-line', { min: 5, max: 5 }), ['Largest number must be more than Smallest number']);
  assert.deepEqual(words('number-line', { step: 0 }), ['Step must be more than 0']);
  assert.deepEqual(words('number-line', { min: '1' }), ['Smallest number needs a number']);
  assert.deepEqual(words('number-line', { colour: 'red' }), ['There’s no setting called colour']);
  assert.deepEqual(words('number-line', { points: [{ label: 'A', value: 1, x: 2 }] }), ['Fixed points rows don’t have x']);
  assert.deepEqual(words('timeline', { events: [{ date: '1', heading: 'a', detail: 'b' }] }), ['Events needs at least 2']);
  assert.deepEqual(words('timeline', { events: [{ date: '1', heading: 'a', detail: 'b' }, { date: ' ', heading: 'a', detail: 'b' }] }), ['Row 2: Date needs some words']);
  assert.deepEqual(words('probability-trials', { outcomes: [{ label: 'A', counts: true }, { label: 'A', counts: false }] }), ['Row 2: A is already in the list']);
  for (const bad of [null, [], 'x']) assert.equal(checkSettings(face('timeline'), bad).problems.length, 1);
  assert.equal(words('number-line', JSON.parse('{"__proto__":1}')).length, 1);
});
test('choices, colours, files and ticks', () => {
  const part = extra => ({ parts: [{ name: 'A', ...extra }] });
  assert.deepEqual(checkSettings(face('viewer-3d'), part({ shape: 'Ball', colour: 'Red' })).settings.parts[0], { name: 'A', shape: 'ball', width: 1, height: 1, depth: 1, across: 0, up: 0, forward: 0, colour: '#dc2626', turn: 0, tilt: 0, about: '' });
  assert.equal(checkSettings(face('viewer-3d'), part({ colour: '#f80' })).settings.parts[0].colour, '#ff8800');
  assert.deepEqual(words('viewer-3d', part({ shape: 'blob' })), ['Row 1: Shape can be box, ball, cylinder or cone']);
  assert.deepEqual(words('viewer-3d', part({ colour: 'constructor' })), ['Row 1: Colour needs a colour, such as blue or #2563eb']);
  assert.deepEqual(words('viewer-3d', part({ width: 0 })), ['Row 1: Width must be more than 0']);
  const rows = (...right) => ({ sentences: right.map((r, i) => ({ text: 's' + i, right: r })) });
  assert.deepEqual(words('reading-analysis', rows(false, false)), ['Sentences: tick Best evidence for one sentence']);
  assert.deepEqual(words('reading-analysis', rows(true, true)), ['Sentences: tick Best evidence for only one sentence']);
  const compare = face('compare-image'), { settings } = checkSettings(compare, { before: 'old' });
  assert.deepEqual(filesIn(compare, settings), [{ name: 'before', type: 'picture', file: 'old' }]);
  const filled = withFiles(compare, settings, { before: 'data:image/png;base64,AA' });
  assert.deepEqual([filled.before, filled.after, settings.before], ['data:image/png;base64,AA', '', 'old']);
});
test('settings go into the page as text', () => {
  const f = face('timeline'), page = componentPage(f, `<a>${f.marker}</a>`, { events: '</script><b>$&' });
  assert.equal(page, '<a>{"events":"\\u003c/script>\\u003cb>$&"}</a>');
  assert.throws(() => componentPage(f, '<a></a>', {}));
});
test('manifest hashes match', () => {
  for (const [file, hash] of Object.entries({ ...manifest.contract, ...manifest.assets }))
    if (!file.startsWith('dist/')) assert.equal(createHash('sha256').update(readFileSync(new URL(file, root))).digest('hex'), hash, file);
  assert.deepEqual(Object.keys(manifest.contract), ['catalog.json', 'src/contract.js']);
  assert.equal(manifest.version, JSON.parse(read('package.json')).version);
});
