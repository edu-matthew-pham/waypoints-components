import test from 'node:test';
import assert from 'node:assert/strict';
import {createTimeline} from '../src/timeline.js';
const events=[{date:'300 BCE',heading:'First',detail:'Earlier'},{date:'80 CE',heading:'Second',detail:'Later'}];
test('keeps authored order and copies data',()=>{
  const t=createTimeline({events,index:1});
  assert.equal(t.state.index,1);
  t.state.events[0].date='wrong'; assert.equal(t.state.events[0].date,'300 BCE');
  assert.equal(t.select(0),true); assert.deepEqual(t.state,{index:0,count:2,events});
});
test('rejects invalid selection',()=>{
  const t=createTimeline({events});
  for(const n of [-1,2,1.5,'1',NaN,Infinity]) assert.equal(t.select(n),false);
  assert.equal(t.state.index,0);
});
test('rejects malformed or oversized config',()=>{
  for(const e of [[],[events[0]],Array(13).fill(events[0]),[null,events[0]],[{...events[0],detail:'x'.repeat(1201)},events[1]]])
    assert.throws(()=>createTimeline({events:e}));
  assert.throws(()=>createTimeline({events,index:2}));
});
