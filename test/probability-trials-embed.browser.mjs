import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source=await readFile(new URL('../dist/probability-trials.html',import.meta.url),'utf8');
const html=source.replace('__WP_PROBABILITY_CONFIG__',()=>JSON.stringify({outcomes:['Heads','Tails'],target:['Heads'],seed:3}));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try {
  const p=await browser.newPage();const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
  await p.setContent('<iframe sandbox="allow-scripts" title="Probability trials"></iframe>');
  await p.evaluate(html=>{window.reports=[];const f=document.querySelector('iframe');addEventListener('message',e=>{if(e.source===f.contentWindow)reports.push(e.data)});f.srcdoc=html;},html);
  const widget=p.frameLocator('iframe').locator('wp-probability-trials');
  await widget.getByRole('button',{name:'Run 10',exact:true}).press('Enter');
  await p.waitForFunction(()=>reports.some(r=>r.name==='trials'&&r.value===10));
  await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'run',value:100},'*'));
  await p.waitForFunction(()=>reports.some(r=>r.name==='trials'&&r.value===110));
  const state=await widget.evaluate(e=>e.state);
  assert.ok(state.successes<=110);assert.equal(state.relativeFrequency,state.successes/110);
  await widget.evaluate(()=>window.postMessage({name:'reset',value:true},'*'));
  await p.waitForTimeout(100);assert.equal(await widget.evaluate(e=>e.state.trials),110);
  await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'reset',value:true},'*'));
  await p.waitForFunction(()=>reports.some(r=>r.name==='frequency'&&r.value===-1));
  assert.equal(await widget.evaluate(e=>e.state.trials),0);
  assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
  console.log('probability Embed: primitive reports, run/reset, rejects self messages, no network');
} finally {await browser.close();}
