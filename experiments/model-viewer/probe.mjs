import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import { BoxGeometry } from 'three';
import { chromium } from 'playwright';

// Generate an original, untextured two-piece mounting bracket. No model downloads.
const box=new BoxGeometry(1,1,1);
const chunks=[box.attributes.position.array,box.attributes.normal.array,box.index.array].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength));
let offset=0;
const views=chunks.map((chunk,i)=>{const v={buffer:0,byteOffset:offset,byteLength:chunk.length,target:i===2?34963:34962};offset+=chunk.length;return v;});
const bin=Buffer.concat(chunks);
const gltf={asset:{version:'2.0',generator:'Waypoints original bracket experiment'},scene:0,scenes:[{nodes:[0,1]}],
nodes:[{mesh:0,scale:[1.6,.22,1.2],translation:[0,0,0]},{mesh:1,scale:[1.6,1.3,.22],translation:[0,.75,-.49]}],
meshes:[0,1].map(material=>({primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,material}]})),
materials:[{pbrMetallicRoughness:{baseColorFactor:[.11,.35,.62,1],metallicFactor:.05,roughnessFactor:.6}},{pbrMetallicRoughness:{baseColorFactor:[.95,.48,.12,1],metallicFactor:.05,roughnessFactor:.6}}],
buffers:[{byteLength:bin.length}],bufferViews:views,
accessors:[{bufferView:0,componentType:5126,count:24,type:'VEC3',min:[-.5,-.5,-.5],max:[.5,.5,.5]},{bufferView:1,componentType:5126,count:24,type:'VEC3'},{bufferView:2,componentType:5123,count:36,type:'SCALAR'}]};
function pad(b,byte){return Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,byte)]);}
function chunk(b,t){const header=Buffer.alloc(8);header.writeUInt32LE(b.length);header.writeUInt32LE(t,4);return Buffer.concat([header,b]);}
const body=Buffer.concat([chunk(pad(Buffer.from(JSON.stringify(gltf)),32),0x4e4f534a),chunk(pad(bin,0),0x004e4942)]);
const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(12+body.length,8);
const model=Buffer.concat([header,body]); const data='data:model/gltf-binary;base64,'+model.toString('base64');
const upstream=(await readFile(new URL('node_modules/@google/model-viewer/dist/model-viewer.min.js',import.meta.url),'utf8')).replace(/<\/script/gi,'<\\/script');
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; connect-src data: blob:; img-src data: blob:; base-uri 'none'; form-action 'none'"><style>body{margin:0;font:16px system-ui;color:#172b4b}model-viewer{width:100%;height:320px;background:#edf3fa}button{font:inherit}.spot{background:white;border:1px solid #254160;border-radius:12px;padding:4px 8px;cursor:pointer}#views{display:flex;gap:8px;flex-wrap:wrap;padding:8px}p{padding:0 8px}</style><h2 style="margin:8px">Mounting bracket</h2><model-viewer id="viewer" src="${data}" alt="Two joined rectangular plates, a blue flat base and orange upright." camera-controls camera-orbit="30deg 65deg 105%" interaction-prompt="none" touch-action="pan-y" shadow-intensity="0.4"><button type="button" class="spot" slot="hotspot-base" data-position="0m 0.11m 0.30m" data-normal="0m 1m 0m">Base</button></model-viewer><div id="views"><button id="front">Front</button><button id="side">Side</button><button id="reset">Reset view</button><button id="base">Base plate</button></div><p role="status" id="status">Loading model…</p><script type="text/plain" id="viewer-source">${upstream}</script><script>
const v=document.querySelector('#viewer'), status=document.querySelector('#status');
const send=(name,value)=>{if(parent!==window)parent.postMessage({name,value},'*')};
const select=id=>{if(id==='base'){status.textContent='Base plate: the flat blue plate.';send('part_selected','base');}};
const views={front:'0deg 90deg 105%',side:'90deg 90deg 105%',reset:'30deg 65deg 105%'};
function setView(name){if(Object.hasOwn(views,name)&&v.loaded){v.cameraOrbit=views[name];v.jumpCameraToGoal();send('view',name);}}
v.addEventListener('load',()=>{status.textContent='Model ready. Use the view buttons or rotate.';send('ready',true);});
function fallback(){v.hidden=true;for(const id of ['front','side','reset'])document.getElementById(id).disabled=true;status.textContent='3D unavailable. The bracket has a flat blue base and orange upright plate.';send('ready',false);}
v.addEventListener('error',fallback);
for(const k of Object.keys(views)) document.getElementById(k).onclick=()=>setView(k);
document.querySelector('.spot').onclick=document.querySelector('#base').onclick=()=>select('base');
window.addEventListener('message',e=>{if(e.source!==parent||parent===window)return;const {name,value}=e.data||{};if(name==='set_view'&&typeof value==='string')setView(value);if(name==='select_part'&&value==='base')select(value)});
let gl;try{gl=document.createElement('canvas').getContext('webgl2')}catch{}
if(!gl)fallback();else{gl.getExtension('WEBGL_lose_context')?.loseContext();const moduleScript=document.createElement('script');moduleScript.type='module';moduleScript.textContent=document.getElementById('viewer-source').textContent;document.head.append(moduleScript);}
</script></html>`;
const output=new URL('../../dist/model-viewer-probe/',import.meta.url);
await mkdir(output,{recursive:true});
await writeFile(new URL('index.html',output),html);
console.log('HTML bytes',Buffer.byteLength(html),'GLB bytes',model.length);
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:850}}), errors=[],external=[],csp=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|Refused to/.test(m.text()))csp.push(m.text().slice(0,300));});
  await page.route(/^https?:/,r=>r.abort());
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:100%;height:650px"></iframe><script>window.received=[];window.addEventListener("message",e=>{if(e.source===document.querySelector("iframe").contentWindow)window.received.push(e.data)});</script>');
  await page.locator('iframe').evaluate((e,html)=>e.srcdoc=html,html);
  const f=page.frameLocator('iframe'), v=f.locator('model-viewer');
  await v.waitFor();
  await page.waitForFunction(()=>window.received.some(m=>m.name==='ready'),{},{timeout:25000});
  console.log('result',width, await page.evaluate(()=>window.received), errors,csp,external);
  assert.equal(await v.evaluate(e=>e.loaded),true);
  const camera=()=>v.evaluate(e=>e.getCameraOrbit().theta);
  await f.getByRole('button',{name:'Side',exact:true}).press('Enter');
  await page.waitForFunction(()=>window.received.some(m=>m.name==='view'&&m.value==='side'));
  assert.ok(Math.abs(await camera()-Math.PI/2)<.05);
  await page.locator('iframe').evaluate(e=>e.contentWindow.postMessage({name:'set_view',value:'front'},'*'));
  await page.waitForFunction(()=>window.received.some(m=>m.name==='view'&&m.value==='front'));
  assert.ok(Math.abs(await camera())<.05);
  await f.getByRole('button',{name:'Base',exact:true}).click();
  await page.waitForFunction(()=>window.received.some(m=>m.name==='part_selected'&&m.value==='base'));
  await f.getByRole('button',{name:'Base plate',exact:true}).press('Enter');
  await f.getByRole('button',{name:'Reset view',exact:true}).press('Enter');
  await page.waitForFunction(()=>window.received.some(m=>m.name==='view'&&m.value==='reset'));
  assert.ok(Math.abs(await camera()-Math.PI/6)<.05);
  // The child cannot impersonate its parent or access same-origin storage.
  assert.equal(await v.evaluate(e=>{try{void localStorage.length;return false}catch{return true}}),true);
  await v.evaluate(()=>window.postMessage({name:'set_view',value:'side'},'*'));
  await page.waitForTimeout(100);
  assert.ok(Math.abs(await camera()-Math.PI/6)<.05);
  assert.deepEqual(errors,[]);assert.deepEqual(csp,[]);assert.deepEqual(external,[]);
  await page.screenshot({path:new URL('view-'+width+'.png',output).pathname});
  await page.close();console.log('PASS',width);
 }
  const strict=await browser.newPage(), errors=[];
  strict.on('pageerror',e=>errors.push(e.message));
  await strict.route(/^https?:/,r=>r.abort());
  await strict.setContent('<iframe sandbox="allow-scripts"></iframe>');
  await strict.locator('iframe').evaluate((e,source)=>e.srcdoc=source,html.replace(" 'wasm-unsafe-eval'",''));
  await strict.waitForFunction(()=>document.querySelector('iframe')!==null);
  await strict.frameLocator('iframe').locator('model-viewer').waitFor();
  for(let i=0;i<50&&!errors.some(e=>e.includes('WebAssembly.instantiate'));i++)await strict.waitForTimeout(100);
  assert.ok(errors.some(e=>e.includes('WebAssembly.instantiate')), 'Expected strict-policy upstream Wasm incompatibility; re-evaluate if upstream changes');
  console.log('Strict policy: upstream eagerly instantiates WebAssembly, as expected.');
  await strict.close();
  const fallbackPage=await browser.newPage();
  await fallbackPage.setContent('<iframe sandbox="allow-scripts"></iframe><script>window.reports=[];window.addEventListener("message",e=>{if(e.source===document.querySelector("iframe").contentWindow)window.reports.push(e.data)});</script>');
  const noGL=html.replace("let gl;try{","let gl;HTMLCanvasElement.prototype.getContext=()=>null;try{");
  await fallbackPage.locator('iframe').evaluate((e,source)=>e.srcdoc=source,noGL);
  await fallbackPage.waitForFunction(()=>window.reports.some(m=>m.name==='ready'&&m.value===false));
  const frame=fallbackPage.frameLocator('iframe');
  assert.match(await frame.locator('p#status').textContent(),/3D unavailable/);
  assert.equal(await frame.getByRole('button',{name:'Front',exact:true}).isDisabled(),true);
  await frame.getByRole('button',{name:'Base plate',exact:true}).press('Enter');
  await fallbackPage.waitForFunction(()=>window.reports.some(m=>m.name==='part_selected'&&m.value==='base'));
  await fallbackPage.close();
  console.log('Simulated missing WebGL: readable fallback and alternative part button.');
}finally{await browser?.close();}
