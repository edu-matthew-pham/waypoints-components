import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=(await readFile(new URL('../dist/sheet-grid.html',import.meta.url),'utf8')).replace('__WP_SHEET_CONFIG__',()=>JSON.stringify({cols:2,rows:2,cells:{A1:'3',B1:'=A1*2'},editable:['A1','B1'],inputs:{set_qty:'A1'},outputs:{total:'B1'}}));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
  const p=await browser.newPage(),errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
  await p.setContent('<iframe width="640" height="500" sandbox="allow-scripts"></iframe>');
  await p.evaluate(html=>{window.reports=[];const f=document.querySelector('iframe');addEventListener('message',e=>{if(e.source===f.contentWindow)reports.push(e.data);});f.srcdoc=html;},html);
  const frame=p.frameLocator('iframe'),w=frame.locator('wp-sheet-grid'),cell=k=>w.locator('button[data-cell="'+k+'"]');
  await cell('B1').waitFor();
  await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'set_qty',value:7},'*'));
  await p.waitForFunction(()=>reports.some(r=>r.name==='total'&&r.value===14));
  await cell('B1').press('Enter');assert.equal(await cell('B1').getAttribute('aria-pressed'),'true');await w.getByRole('textbox').fill('=B1');await w.getByRole('textbox').press('Enter');
  await p.waitForFunction(()=>reports.some(r=>r.name==='total_valid'&&r.value===false));
  await p.waitForFunction(()=>reports.some(r=>r.name==='total_display'&&r.value==='Not available'));
  assert.equal(await cell('B1').textContent(),'#CIRC!');
  await w.evaluate(()=>window.postMessage({name:'reset',value:true},'*'));await p.waitForTimeout(100);assert.equal(await cell('B1').textContent(),'#CIRC!');
  await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'reset',value:true},'*'));
  await p.waitForFunction(()=>reports.some(r=>r.name==='total'&&r.value===6));
  assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
  console.log('sheet Embed: numeric messages, error state, reset, sandbox, no network');
}finally{await browser.close();}
