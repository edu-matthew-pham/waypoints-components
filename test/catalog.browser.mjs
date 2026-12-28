import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import http from 'node:http';
const root=new URL('../',import.meta.url),catalog=JSON.parse(await readFile(new URL('catalog.json',root),'utf8'));
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
  try{const url=new URL(req.url,'http://localhost'),path=url.pathname.replace(/^\//,'');
    if(!/^(catalog\.json|(?:demo|src|dist|examples)\/[a-z0-9/_.-]+|node_modules\/jsxgraph\/distrib\/[a-z0-9/_.-]+)$/i.test(path)||path.includes('..'))throw Error();
    res.setHeader('Content-Type',types[path.split('.').pop()]||'application/octet-stream');res.end(await readFile(new URL(path,root)));
  }catch{res.writeHead(404);res.end();}
}).listen(0);
await new Promise(r=>server.on('listening',r));const origin='http://localhost:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for(const width of [1280,390]){
    const p=await browser.newPage({viewport:{width,height:900}}),errors=[],external=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin))external.push(r.url());});
    await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
    await p.goto(origin+'/demo/index.html');await p.locator('article').first().waitFor();
    assert.equal(await p.locator('article').count(),catalog.components.length);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    for(const c of catalog.components){
      await p.locator('article').filter({hasText:c.title}).getByRole('link',{name:'Try demo'}).click();
      assert.equal(new URL(p.url()).pathname,'/'+c.demo.split('?')[0]);
      if(c.id==='linear-graph'){
        const g=p.locator('wp-linear-graph');await g.getByRole('slider',{name:'Slope'}).fill('2');assert.equal(await g.evaluate(e=>e.evaluate(2)),2);
      }else if(c.id==='number-line')await p.locator('wp-number-line').getByRole('slider').press('ArrowRight');
      else if(c.id==='probability-trials'){const w=p.locator('wp-probability-trials');await w.getByRole('button',{name:'Run 10',exact:true}).click();assert.equal(await w.evaluate(e=>e.state.trials),10);}
      else if(c.id==='sheet-grid'){const w=p.locator('wp-sheet-grid');await w.locator('[data-cell="B2"]').press('Enter');await w.getByRole('textbox').fill('6');await w.getByRole('textbox').press('Enter');assert.equal(await w.locator('[data-cell="D2"]').textContent(),'15');}
      else if(c.id==='timeline'){const w=p.locator('wp-timeline');await w.getByRole('button',{name:'Next'}).click();assert.equal(await w.evaluate(e=>e.state.index),1);assert.equal(await w.evaluate(e=>e.scrollWidth<=e.clientWidth),true);}
      else if(c.id==='viewer-3d'){await p.frameLocator('iframe').locator('select').selectOption('Seat');await p.getByText('You chose: Seat').waitFor();}
      else if(c.id==='identify-hotspots'){
        const stage=p.frameLocator('iframe').locator('#stage');await stage.waitFor();await stage.locator('img').evaluate(img=>img.decode());
        for(const [x,y] of [[.26,.26],[.74,.73]]){const b=await stage.boundingBox();await stage.click({position:{x:b.width*x,y:b.height*y}});}
        await p.waitForFunction(()=>document.querySelector('[role=status]').textContent==='Correct');
      }
      else if(c.id==='text-identification'){
        const w=p.locator('wp-text-identification');await w.getByRole('button',{name:'score',exact:true}).first().waitFor();
        for(const b of await w.getByRole('button',{name:'score',exact:true}).all())await b.press('Enter');
        await w.getByRole('button',{name:'Check answer'}).click();assert.equal(await w.evaluate(e=>e.state.correct),true);
        await p.locator('select').selectOption('maths');await w.getByRole('button',{name:'3x + 2 = 15',exact:true}).click();
        await w.getByRole('button',{name:'Check answer'}).click();assert.equal(await w.evaluate(e=>e.state.correct),true);
      }
      else if(c.id==='reading-analysis'){
        const f=p.frameLocator('iframe');await f.locator('.reading .ra-t').filter({hasText:'A drip system'}).press('Enter');await f.locator('simple-toolbar-button#check').locator('button').press('Enter');await p.waitForFunction(()=>document.querySelector('[role=status]').textContent==='Correct');
      }else if(c.id==='image-dropzone'){
        const f=p.frameLocator('iframe');await f.locator('button.dz-zone').first().waitFor();
        for(const [label,zone] of [['Effort','Left arrow'],['Pivot','Triangle support'],['Load','Right block']]){
          await f.locator('button.dz-label').filter({hasText:label}).press('Enter');await f.locator('button.dz-zone').filter({hasText:zone}).press('Enter');
        }
        await f.locator('simple-toolbar-button#check').locator('button').press('Enter');await p.waitForFunction(()=>document.querySelector('[role=status]').textContent==='Correct');
      }
      await p.goto(origin+'/demo/index.html');
    }
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await p.close();console.log('catalogue: all demos exercised at '+width+'px, no external requests');
  }
}finally{await browser?.close();server.close();}
