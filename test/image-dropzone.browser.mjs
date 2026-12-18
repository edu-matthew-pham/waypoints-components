import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source=await readFile(new URL('../dist/image-dropzone.html',import.meta.url),'utf8');
const config=JSON.parse(await readFile(new URL('../examples/lever-labelling.json',import.meta.url),'utf8'));
config.src='data:image/svg+xml;base64,'+(await readFile(new URL('../examples/lever-labelling.svg',import.meta.url))).toString('base64');
const html=source.replace('__WP_IMAGE_DROPZONE_CONFIG__',()=>JSON.stringify(config).replace(/</g,'\\u003c'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try{
  for(const width of [1280,390]){
    const p=await browser.newPage({viewport:{width,height:900},hasTouch:width===390});p.setDefaultTimeout(10000);
    const errors=[],requests=[],csp=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy'))csp.push(m.text());});
    await p.setContent('<style>body{margin:0}iframe{border:0;width:100%;height:850px}</style><iframe sandbox="allow-scripts" title="Lever"></iframe>');
    await p.evaluate(html=>{window.reports=[];const f=document.querySelector('iframe');addEventListener('message',e=>{if(e.source===f.contentWindow)reports.push(e.data)});f.srcdoc=html},html);
    const frame=p.frameLocator('iframe'), activity=frame.locator('image-dropzone');
    const label=name=>frame.locator('button.dz-label').filter({hasText:name});const zone=name=>frame.locator('button.dz-zone').filter({hasText:name});
    const pick=async(name,where,keyboard=false)=>{if(keyboard){await label(name).press('Enter');await zone(where).press('Enter');}else if(width===390){await label(name).tap();await zone(where).tap();}else{await label(name).click();await zone(where).click();}};
    await zone('Left arrow').waitFor();for(const target of await frame.locator('button.dz-zone').all()){const box=await target.boundingBox();assert.ok(box.width>=24&&box.height>=24);}
    await pick('Effort','Right block');await pick('Load','Left arrow');await pick('Pivot','Triangle support');
    await frame.locator('simple-toolbar-button#check').locator('button').press('Enter');
    await p.waitForFunction(()=>reports.some(r=>r.name==='correct'&&r.value===false));
    assert.equal(await activity.evaluate(el=>el.isCorrect()),false);
    await p.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'retry',value:true},'*'));
    await zone('Right block').waitFor();await zone('Right block').press('Enter');await zone('Left arrow').press('Enter');
    await pick('Effort','Left arrow',true);await pick('Load','Right block',true);
    await frame.locator('simple-toolbar-button#check').locator('button').press('Enter');
    await p.waitForFunction(()=>reports.some(r=>r.name==='correct'&&r.value===true));assert.equal(await activity.evaluate(el=>el.isCorrect()),true);
    assert.deepEqual(await p.evaluate(()=>Array.from(new Set(reports.map(r=>r.name))).sort()),['attempts','correct','result']);
    assert.deepEqual(await activity.evaluate(()=>{let storage=false,parentRead=false;try{localStorage.setItem('probe','1');storage=true}catch{}try{void parent.document;parentRead=true}catch{}return {storage,parentRead}}),{storage:false,parentRead:false});
    assert.deepEqual(errors,[]);assert.deepEqual(csp,[]);assert.deepEqual(requests.filter(r=>/^https?:/.test(r)),[]);
    const image=activity.locator('img').first();assert.ok(await image.evaluate(el=>el.complete&&el.naturalWidth>0));
    console.log('image labelling passed at '+width+'px: wrong, retry, correct, sandbox and no external requests');await p.close();
  }
}finally{await browser.close();}
