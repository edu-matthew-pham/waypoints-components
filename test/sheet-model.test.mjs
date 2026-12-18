import test from 'node:test';
import assert from 'node:assert/strict';
import { calc } from '../src/sheet-model.js';
import { createSheet } from '../src/sheet-grid.js';
// Original Tutorials formula cases, copied from tools/check-sheet.mjs at b4c0151.
const sheet = { A1: '4', A2: '6', A3: '10', A4: 'apple', A5: '', B1: '=A1+A2', B2: '=A1*A2', B3: '=A3/A1' };
const dims = { c: 4, r: 6 };
const cases = [
  ['add two cells', sheet, 'B1', 10],
  ['multiply two cells', sheet, 'B2', 24],
  ['divide', sheet, 'B3', 2.5],
  ['a formula keeps up when a cell changes', { ...sheet, A1: '8' }, 'B1', 14],
  ['SUM of a range', { ...sheet, C1: '=SUM(A1:A3)' }, 'C1', 20],
  ['SUM ignores text and empty cells in a range', { ...sheet, C1: '=SUM(A1:A5)' }, 'C1', 20],
  ['AVERAGE', { ...sheet, C1: '=AVERAGE(A1:A3)' }, 'C1', 20 / 3],
  ['MIN and MAX', { ...sheet, C1: '=MAX(A1:A3)-MIN(A1:A3)' }, 'C1', 6],
  ['COUNT counts numbers only', { ...sheet, C1: '=COUNT(A1:A5)' }, 'C1', 3],
  ['COUNTIF with a comparison', { ...sheet, C1: '=COUNTIF(A1:A3,">5")' }, 'C1', 2],
  ['COUNTIF with text', { ...sheet, C1: '=COUNTIF(A1:A5,"apple")' }, 'C1', 1],
  ['IF picks the true branch', { ...sheet, C1: '=IF(A1>3,"tall","short")' }, 'C1', 'tall'],
  ['IF picks the false branch', { ...sheet, C1: '=IF(A1>5,"tall","short")' }, 'C1', 'short'],
  ['ROUND', { ...sheet, C1: '=ROUND(A3/3,1)' }, 'C1', 3.3],
  ['ABS', { ...sheet, C1: '=ABS(A1-A2)' }, 'C1', 2],
  ['precedence: * before +', { ...sheet, C1: '=2+3*4' }, 'C1', 14],
  ['brackets', { ...sheet, C1: '=(2+3)*4' }, 'C1', 20],
  ['power', { ...sheet, C1: '=2^3' }, 'C1', 8],
  ['unary minus', { ...sheet, C1: '=-A1+10' }, 'C1', 6],
  ['percent', { ...sheet, C1: '=50%*A1' }, 'C1', 2],
  ['join text', { ...sheet, C1: '=A4&" pie"' }, 'C1', 'apple pie'],
  ['lower case cell names', { ...sheet, C1: '=a1+a2' }, 'C1', 10],
  ['absolute references work like plain ones', { ...sheet, C1: '=$A$1+A$2' }, 'C1', 10],
  ['an empty cell counts as 0 in sums', { ...sheet, C1: '=A5+1' }, 'C1', 1],
  ['text that is a number counts as one', { ...sheet, A4: ' 7 ', C1: '=A4+1' }, 'C1', 8],
  ['divide by zero', { ...sheet, C1: '=A1/0' }, 'C1', '#DIV/0!'],
  ['divide by an empty cell', { ...sheet, C1: '=A1/A5' }, 'C1', '#DIV/0!'],
  ['AVERAGE of nothing', { ...sheet, C1: '=AVERAGE(A5:A5)' }, 'C1', '#DIV/0!'],
  ['unknown function', { ...sheet, C1: '=SUMM(A1:A3)' }, 'C1', '#NAME?'],
  ['unknown word', { ...sheet, C1: '=A1+total' }, 'C1', '#NAME?'],
  ['a column that is off the sheet', { ...sheet, C1: '=Z99+1' }, 'C1', '#REF!'],
  ['a cell that is off the grid', { ...sheet, C1: '=A9+1' }, 'C1', '#REF!'],
  ['arithmetic on text', { ...sheet, C1: '=A4+1' }, 'C1', '#VALUE!'],
  ['a range used as a single value', { ...sheet, C1: '=A1:A3+1' }, 'C1', '#VALUE!'],
  ['a cell that refers to itself', { ...sheet, C1: '=C1+1' }, 'C1', '#CIRC!'],
  ['two cells that refer to each other', { ...sheet, C1: '=C2', C2: '=C1' }, 'C2', '#CIRC!'],
  ['an error spreads to what uses it', { ...sheet, C1: '=A1/0', C2: '=C1+1' }, 'C2', '#DIV/0!'],
  ['missing bracket', { ...sheet, C1: '=SUM(A1:A3' }, 'C1', '#ERROR!'],
  ['missing operand', { ...sheet, C1: '=A1+' }, 'C1', '#ERROR!'],
  ['a formula can use another formula', { ...sheet, C1: '=B1*2' }, 'C1', 20],
  ['text that only looks like a formula', { ...sheet, C1: 'B1+B2' }, 'C1', 'B1+B2'],
];

for (const [name, cells, ref, want] of cases) test(name,()=>{
  const result=calc(cells,dims)[ref], got=result.err ?? result.v;
  if(typeof want==='number') assert.ok(typeof got==='number' && Math.abs(got-want)<1e-9);
  else assert.equal(got,want);
});
test('bounded dimensions, contents and non-finite values',()=>{
  assert.throws(()=>calc({}, {c:1000,r:1000}));
  assert.throws(()=>calc({A1:'x'.repeat(257)}, {c:1,r:1}));
  assert.throws(()=>calc({A2:'1'}, {c:1,r:1}));
  assert.equal(calc({A1:'=10^300*10^300'}, {c:1,r:1}).A1.err,'#VALUE!');
  let raw={A1:'x'.repeat(200),A2:'=A1&A1',A3:'=A2&A2',A4:'=A3&A3'};
  assert.equal(calc(raw,{c:1,r:4}).A4.err,'#VALUE!');
});
test('model protects locked cells, reports changes and resets',()=>{
  const model=createSheet({cols:2,rows:2,cells:{A1:'4',B1:'=A1*2'},editable:['A1','B2']});
  assert.equal(model.state.values.B1.v,8);
  assert.equal(model.setCell('B1','0'),false);
  assert.equal(model.setCell('A1','5'),true);
  assert.equal(model.state.values.B1.v,10);
  assert.equal(model.setCell('B2','=B2'),true);
  assert.equal(model.state.values.B2.err,'#CIRC!');
  model.reset();assert.equal(model.state.values.B1.v,8);assert.equal(model.state.values.B2.v,null);
  const detached=model.state;detached.cells.A1='999';assert.equal(model.state.cells.A1,'4');
});
