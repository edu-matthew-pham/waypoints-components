import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../dist/timeline.html',import.meta.url),'utf8');
const html=source.replace('__WP_TIMELINE_CONFIG__',()=>JSON.stringify({events:[{date:'300 BCE',heading:'Well built',detail:'Earlier'},{date:'80 CE',heading:'Bridge opened',detail:'Later'},{date:'210 CE',heading:'Market repaired',detail:'<img src="https://example.invalid/">' }]}).replace(/</g,'\\u003c'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:360,height:740}}), errors=[], requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
 await p.setContent('<iframe sandbox="allow-scripts" title="Timeline" style="width:320px;height:650px"></iframe>');
 await p.evaluate(html=>{window.reports=[];const f=document.querySelector('iframe');addEventListener('message',e=>{if(e.source===f.contentWindow)reports.push(e.data)});f.srcdoc=html;},html);
 const w=p.frameLocator('iframe').locator('wp-timeline');
 await p.waitForFunction(()=>reports.some(r=>r.name==='event_index'&&r.value===0));
 assert.equal(await w.getByRole('button',{name:'Previous'}).isDisabled(),true);
 await w.getByRole('button',{name:'Next'}).press('Enter');
 await p.waitForFunction(()=>reports.some(r=>r.name==='event_index'&&r.value===1));
 assert.equal(await w.getByRole('heading').textContent(),'Bridge opened');
 await w.getByRole('button',{name:/210 CE/}).click();
 assert.equal(await w.getByRole('button',{name:'Next'}).isDisabled(),true);
 assert.equal(await w.locator('#detail').textContent(),'<img src="https://example.invalid/">');
 assert.equal(await w.locator('img').count(),0);
 await w.evaluate(()=>window.postMessage({name:'set_index',value:0},'*'));
 await p.waitForTimeout(100);assert.equal(await w.evaluate(e=>e.state.index),2);
 await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'set_index',value:0},'*'));
 await p.waitForFunction(()=>reports.filter(r=>r.name==='event_index'&&r.value===0).length===2);
 assert.equal(await w.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
 console.log('timeline Embed: keyboard, selection, responsive, safe text, parent messages, offline');
} finally {await browser.close();}
