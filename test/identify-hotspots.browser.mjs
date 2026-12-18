import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../dist/identify-hotspots.html',import.meta.url),'utf8');
const config=JSON.parse(await readFile(new URL('../examples/open-switches.json',import.meta.url),'utf8'));
config.src='data:image/svg+xml;base64,'+(await readFile(new URL('../examples/open-switches.svg',import.meta.url))).toString('base64');
const html=source.replace('__WP_IDENTIFY_HOTSPOTS_CONFIG__',()=>JSON.stringify(config).replace(/</g,'\\u003c'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 for(const width of [1280,390]){
  const p=await browser.newPage({viewport:{width,height:900},hasTouch:width===390});p.setDefaultTimeout(10000);
  const errors=[],requests=[],csp=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy'))csp.push(m.text());});
  await p.setContent('<style>body{margin:0}iframe{border:0;width:100%;height:850px}</style><iframe sandbox="allow-scripts" title="Switches"></iframe>');
  await p.evaluate(html=>{window.reports=[];const f=document.querySelector('iframe');addEventListener('message',e=>{if(e.source===f.contentWindow)reports.push(e.data)});f.srcdoc=html},html);
  const frame=p.frameLocator('iframe'),activity=frame.locator('identify-hotspots'),stage=activity.locator('#stage');
  await stage.waitFor();await stage.locator('img').evaluate(img=>img.decode());
  const pick=async(x,y)=>{const box=await stage.boundingBox();const position={x:box.width*x/100,y:box.height*y/100};if(width===390)await stage.tap({position});else await stage.click({position});};
  await pick(74,26);await pick(50,50);
  await p.waitForFunction(()=>reports.some(r=>r.name==='correct'&&r.value===false));
  if(width===1280){await frame.locator('simple-toolbar-button#reveal').locator('button').press('Enter');await frame.locator('simple-toolbar-button#reset').locator('button').press('Enter');}
  else await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'retry',value:true},'*'));
  await stage.locator('img').waitFor();
  // Reset keyboard crosshair starts in the centre. Move to A with shift-arrows.
  await stage.focus();
  for(let i=0;i<2;i++)await stage.press('Shift+ArrowLeft');
  for(let i=0;i<2;i++)await stage.press('Shift+ArrowUp');
  await stage.press('Enter');
  await pick(74,73);
  await p.waitForFunction(()=>reports.some(r=>r.name==='correct'&&r.value===true));
  assert.equal(await activity.evaluate(e=>e.isCorrect()),true);
  assert.equal(await activity.evaluate(e=>e.attempts),2);
  assert.deepEqual(await p.evaluate(()=>[...new Set(reports.map(r=>r.name))].sort()),['attempts','correct','result']);
  assert.deepEqual(await activity.evaluate(()=>{let storage=false,parentRead=false;try{localStorage.setItem('probe','1');storage=true}catch{}try{void parent.document;parentRead=true}catch{}return {storage,parentRead}}),{storage:false,parentRead:false});
  assert.deepEqual(errors,[]);assert.deepEqual(csp,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
  console.log('hotspots: wrong, retry, keyboard and '+(width===390?'touch':'pointer')+', no network at '+width+'px');await p.close();
 }
}finally{await browser.close();}
