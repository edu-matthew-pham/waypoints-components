import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
try {
  for (const width of [1280,390]) {
    const page=await browser.newPage({ viewport: { width,height: 720 }, hasTouch: width===390 });
    const errors=[]; page.on('pageerror', e => errors.push(e.message));
    await page.route('http://components.test/**',async r => {
      const path=new URL(r.request().url()).pathname;
      await r.fulfill({body:await readFile(new URL('..'+path,import.meta.url)),contentType:path.endsWith('.js')?'text/javascript':'text/html'});
    });
    await page.goto('http://components.test/demo/number-line.html');
    const line=page.locator('wp-number-line'), slider=line.getByRole('slider',{name:'P'});
    await slider.waitFor();
    assert.equal(await line.evaluate(el=>el.value),0);
    await line.evaluate(el=>{ window.values=[];el.addEventListener('value-change',e=>window.values.push(e.detail.value)); });
    await slider.press('ArrowLeft'); assert.equal(await line.evaluate(el=>el.value),-0.5);
    await slider.press('End'); assert.equal(await line.evaluate(el=>el.value),5);
    if(width===390) { const rect=await slider.boundingBox(); await page.touchscreen.tap(rect.x+rect.width*0.25,rect.y+rect.height/2); assert.ok(await line.evaluate(el=>el.value<0)); }
    assert.ok(await page.evaluate(()=>values.includes(-0.5)&&values.includes(5)));
    const result=await line.evaluate(el=>{el.value=500; const clamped=el.value;el.value=-500;const low=el.value;el.points=[{label:'<img src=x>',value:1}];return {clamped,low,point:el.points[0].label,unsafe:el.shadowRoot.querySelector('img')!==null,output:el.shadowRoot.querySelector('output').textContent};});
    assert.deepEqual(result,{clamped:5,low:-5,point:'<img src=x>',unsafe:false,output:'P: -5'});
    assert.deepEqual(errors,[]);await page.close();console.log('number line passed at '+width+'px');
  }
} finally {await browser.close();}
