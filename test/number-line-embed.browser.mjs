import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source=await readFile(new URL('../dist/number-line.html',import.meta.url),'utf8');
const html=source.replace('__WP_NUMBER_LINE_CONFIG__',()=>JSON.stringify({min:-10,max:10,step:1,value:0,label:'P',points:[{label:'A',value:-4},{label:'B',value:3}]}).replace(/</g,'\\u003c'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try {
  const p=await browser.newPage();const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
  await p.setContent('<iframe sandbox="allow-scripts" title="Number line"></iframe>');
  await p.evaluate(html=>{window.reports=[];const frame=document.querySelector('iframe');addEventListener('message',e=>{if(e.source===frame.contentWindow)reports.push(e.data)});frame.srcdoc=html;},html);
  const frame=p.frameLocator('iframe'), line=frame.locator('wp-number-line'), slider=line.getByRole('slider',{name:'P'});
  await slider.press('ArrowLeft');await p.waitForFunction(()=>reports.some(r=>r.name==='value'&&r.value===-1));
  await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'set_value',value:2},'*'));
  await p.waitForFunction(()=>reports.some(r=>r.name==='value'&&r.value===2));
  assert.equal(await line.evaluate(e=>e.value),2);
  await line.evaluate(()=>window.postMessage({name:'set_value',value:7},'*'));
  await p.waitForTimeout(100);assert.equal(await line.evaluate(e=>e.value),2);
  assert.deepEqual(await line.evaluate(()=>{let parentRead=false;try{void parent.document;parentRead=true}catch{} return {parentRead};}),{parentRead:false});
  assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
  console.log('sandboxed number-line messages, reset, isolation and offline operation passed');
} finally {await browser.close()}
