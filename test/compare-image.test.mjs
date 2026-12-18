import test from 'node:test';
import assert from 'node:assert/strict';
import {comparisonConfig, normalisePosition} from '../src/compare-image/config.js';
const good = {src:'data:image/png;base64,AAAA',alt:'A small slope'};
test('comparison config accepts only bounded local images with alternative text',()=>{
  assert.equal(comparisonConfig({before:good,after:good,position:80.4}).position,80);
  assert.equal(comparisonConfig({before:good,after:good,mode:'fade'}).opacity,true);
  for (const src of ['https://example.com/a.png','data:text/html;base64,AAAA','data:image/png;base64,AA"AA','data:image/png;base64,'+'A'.repeat(2_000_000)]) {
    assert.throws(()=>comparisonConfig({before:{...good,src},after:good}));
  }
  assert.throws(()=>comparisonConfig({before:{...good,alt:'  '},after:good}));
});
test('positions clamp, round and reject non-numeric values',()=>{
  assert.equal(normalisePosition(-4),0);
  assert.equal(normalisePosition(500),100);
  assert.equal(normalisePosition(NaN),50);
  assert.equal(normalisePosition('15'),50);
});
