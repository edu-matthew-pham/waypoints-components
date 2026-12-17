import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindComponent } from '../src/component-adapter.js';
import { plainValue } from '../src/compat/embed-bridge.js';

test('only finite numbers, booleans and bounded strings cross the bridge', () => {
  for (const value of [0, 2.5, true, false, '', 'hello']) assert.equal(plainValue(value), value);
  for (const value of [Infinity, NaN, null, undefined, [], {}, 'x'.repeat(1001)]) assert.equal(plainValue(value), undefined);
});
test('allowlisted properties, actions, outgoing values and disconnect', () => {
  const element = new EventTarget(); const messages = [];
  const binding = bindComponent(element, {
    properties: { amount: (el, value) => { el.amount = value; } },
    actions: { reset: (el, value) => { if (value === true) el.amount = 0; } },
    events: { change: detail => ({ amount: detail, unsafe: {} }) },
  }, (name,value) => messages.push([name,value]));
  binding.receive('amount', 5); binding.receive('amount', {}); binding.receive('unknown', 'x');
  assert.equal(element.amount, 5); assert.equal(element.unknown, undefined);
  const e = new Event('change'); Object.defineProperty(e,'detail',{value:5}); element.dispatchEvent(e);
  assert.deepEqual(messages,[['amount',5]]);
  binding.receive('reset',true); assert.equal(element.amount,0);
  binding.disconnect(); element.dispatchEvent(e); assert.equal(messages.length,1);
});
