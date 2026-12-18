import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../dist/text-identification.html',import.meta.url),'utf8');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 for(const [width,example] of [[1280,'code'],[390,'maths']]){
  const config=JSON.parse(await readFile(new URL('../examples/identify-'+example+'.json',import.meta.url),'utf8'));
  const html=source.replace('__WP_TEXT_IDENTIFICATION_CONFIG__',()=>JSON.stringify(config).replace(/</g,'\\u003c'));
  const p=await browser.newPage({viewport:{width,height:800},hasTouch:width===390});const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
  await p.setContent('<style>body{margin:0}iframe{width:100%;height:650px;border:0}</style><iframe sandbox="allow-scripts"></iframe>');
  await p.evaluate(html=>{window.reports=[];const f=document.querySelector('iframe');addEventListener('message',e=>{if(e.source===f.contentWindow)reports.push(e.data)});f.srcdoc=html},html);
  const w=p.frameLocator('iframe').locator('wp-text-identification');
  const wrong=w.getByRole('button',{name:example==='code'?'print':'3(x + 2) = 15',exact:true});
  await wrong.press('Enter');await w.getByRole('button',{name:'Check answer'}).press('Enter');
  await p.waitForFunction(()=>reports.some(r=>r.name==='correct'&&r.value===false));
  await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'retry',value:true},'*'));
  await wrong.waitFor();await w.getByRole('button',{name:'Check answer'}).waitFor();
  if(example==='code'){for(const b of await w.getByRole('button',{name:'score',exact:true}).all())await b.press('Enter');}
  else await w.getByRole('button',{name:'3x + 2 = 15',exact:true}).tap();
  await w.getByRole('button',{name:'Check answer'}).press('Enter');await p.waitForFunction(()=>reports.some(r=>r.name==='correct'&&r.value===true));
  assert.equal(await w.evaluate(e=>e.state.attempts),2);
  assert.equal(await w.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
  assert.deepEqual(await p.evaluate(()=>[...new Set(reports.map(r=>r.name))].sort()),['attempts','correct','result']);
  assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
  console.log('text identification: '+example+', wrong/retry/correct, offline at '+width+'px');await p.close();
 }
}finally{await browser.close();}
