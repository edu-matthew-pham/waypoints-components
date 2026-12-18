import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import http from 'node:http';
const server=http.createServer(async(req,res)=>{
  try{const url=new URL(req.url,'http://localhost');const path=url.pathname.replace(/^\//,'');if(!/^(demo\/sheet-grid\.html|src\/sheet-(grid|model)\.js)$/.test(path))throw Error();
    res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':'text/html');res.end(await readFile(new URL('../'+path,import.meta.url)));
  }catch{res.writeHead(404);res.end();}
}).listen(0);
await new Promise(r=>server.on('listening',r));
const origin='http://localhost:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  for(const width of [1280,390]){
    const p=await browser.newPage({viewport:{width,height:800},hasTouch:width===390});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(origin+'/demo/sheet-grid.html');
    const w=p.locator('wp-sheet-grid'),field=w.getByRole('textbox');
    const cell=k=>w.locator('button[data-cell="'+k+'"]');
    await cell('B2').waitFor();
    assert.equal(await cell('D2').textContent(),'10');
    await (width===390?cell('B2').tap():cell('B2').click());
    await field.fill('6');await field.press('Enter');
    assert.equal(await cell('D2').textContent(),'15');
    await cell('D2').click();await field.fill('=D2');await field.press('Enter');assert.equal(await cell('D2').textContent(),'#CIRC!');
    assert.equal(await cell('D3').textContent(),'#CIRC!');
    await field.fill('=B2*C2');await field.press('Enter');assert.equal(await cell('D3').textContent(),'15');
    await cell('A1').click();assert.equal(await field.getAttribute('readonly'),'');
    await cell('A1').press('ArrowRight');assert.equal(await w.locator('button[aria-pressed=true]').getAttribute('data-cell'),'B1');
    await w.getByRole('button',{name:'Reset sheet'}).click();
    assert.equal(await cell('D2').textContent(),'10');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(errors,[]);await p.close();
    console.log('sheet grid passed at '+width+'px: edits, cycle error, repair, lock, keyboard, reset');
  }
}finally{await browser?.close();server.close();}
