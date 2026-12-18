import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const source=await readFile(new URL('dist/compare-image.html',root),'utf8');
const config=JSON.parse(await readFile(new URL('examples/storm-comparison.json',root),'utf8'));
for(const part of ['before','after'])config[part].src='data:image/svg+xml;base64,'+(await readFile(new URL('examples/storm-'+part+'.svg',root))).toString('base64');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
  for(const width of [1280,390]){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390});
    const errors=[],requests=[],csp=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
    page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy'))csp.push(m.text());});
    await page.setContent('<style>body{margin:0}iframe{border:0;width:100%;height:850px}</style><iframe sandbox="allow-scripts" title="Compare images"></iframe>');
    const load=async (mode)=>page.evaluate(html=>{window.reports=[];const f=document.querySelector('iframe');if(!window.listening){addEventListener('message',e=>{if(e.source===f.contentWindow)reports.push(e.data)});window.listening=true;}f.srcdoc=html;},
      source.replace('__WP_COMPARE_CONFIG__',()=>JSON.stringify({...config,mode}).replace(/</g,'\\u003c')));
    for(const mode of ['wipe','fade']){
      await load(mode);
      const frame=page.frameLocator('iframe'),widget=frame.locator('a11y-compare-image'),slider=widget.getByRole('slider',{name:'Compare before and after'});
      await slider.waitFor();
      await page.waitForFunction(()=>reports.some(r=>r.name==='position'&&r.value===50));
      await slider.press('Home');await page.waitForFunction(()=>reports.some(r=>r.name==='position'&&r.value===0));
      assert.equal(await widget.evaluate(e=>e.position),0);
      await slider.press('End');await page.waitForFunction(()=>reports.some(r=>r.name==='position'&&r.value===100));
      assert.equal(await widget.evaluate(e=>e.position),100);
      assert.match(await slider.getAttribute('aria-valuetext'),/100%.*gully/);
      await slider.press('PageDown');await page.waitForFunction(()=>reports.some(r=>r.name==='position'&&r.value===90));
      const box=await slider.boundingBox();
      if(width===390)await slider.tap({position:{x:Math.floor(box.width*.25),y:Math.floor(box.height*.5)}});
      else await slider.click({position:{x:Math.floor(box.width*.25),y:Math.floor(box.height*.5)}});
      assert.ok(await widget.evaluate(e=>e.position<90));
      await page.locator('iframe').evaluate(f=>f.contentWindow.postMessage({name:'set_position',value:37},'*'));
      await page.waitForFunction(()=>reports.some(r=>r.name==='position'&&r.value===37));
      assert.equal(await widget.evaluate(e=>e.position),37);
      await widget.evaluate(()=>window.postMessage({name:'set_position',value:70},'*'));
      await page.waitForTimeout(100);
      assert.equal(await widget.evaluate(e=>e.position),37);
      assert.equal(await widget.evaluate(e=>[...e.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth===640)),true);
      assert.equal(await widget.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      assert.deepEqual(await widget.evaluate(()=>{let parentRead=false,storage=false;try{void parent.document;parentRead=true}catch{}try{localStorage.setItem('x','1');storage=true}catch{}return{parentRead,storage}}),{parentRead:false,storage:false});
    }
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.deepEqual(csp,[]);
    console.log('Compare image: wipe, fade, keyboard, pointer, bridge, isolation and offline at '+width+'px');
    await page.close();
  }
}finally{await browser.close()}
