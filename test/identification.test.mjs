import test from 'node:test';
import assert from 'node:assert/strict';
import {createTextIdentification} from '../src/text-identification.js';
import {validateHotspots} from '../src/identify-hotspots/config.js';
import {readFileSync} from 'node:fs';
const fixture=n=>JSON.parse(readFileSync(new URL('../examples/'+n+'.json',import.meta.url),'utf8'));
test('text selection has exact match, retries, immutable state and no double submit',()=>{
  const m=createTextIdentification(fixture('identify-code'));
  assert.equal(m.check(),false);assert.equal(m.toggle(1),false);assert.equal(m.toggle('0'),false);
  m.toggle(0);assert.equal(m.check(),true);assert.equal(m.state.correct,false);assert.equal(m.check(),false);
  assert.equal(m.toggle(4),false);m.retry();assert.deepEqual(m.state.selected,[]);
  for(const i of [0,4,6,12])m.toggle(i);
  m.state.selected.pop();assert.equal(m.check(),true);assert.equal(m.state.correct,true);assert.equal(m.state.attempts,2);
});
test('maths exact selection rejects extra lines',()=>{
  const m=createTextIdentification(fixture('identify-maths'));m.toggle(2);m.toggle(4);m.check();assert.equal(m.state.correct,false);
  m.retry();m.toggle(2);m.check();assert.equal(m.state.correct,true);
});
test('validation rejects missing answers, wrong types and unsafe image sources',()=>{
  assert.throws(()=>createTextIdentification({question:'Q',parts:[{text:'x',correct:true},{text:'y',selectable:true}]}));
  const c={...fixture('open-switches'),src:'data:image/png;base64,AA=='};
  assert.equal(validateHotspots(c).regions.length,4);
  assert.throws(()=>validateHotspots({...c,src:'https://example.org/image.png'}));
  assert.throws(()=>validateHotspots({...c,regions:[{...c.regions[0],x:99}]}));
  assert.throws(()=>validateHotspots({...c,regions:c.regions.map(r=>({...r,correct:false}))}));
});
