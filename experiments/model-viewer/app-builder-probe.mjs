// Optional cross-host smoke test. Run probe.mjs first to generate the local asset.
// APP_BUILDER_DIR points at a built waypoints-tools/app-builder checkout.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,stat,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';

const root=resolve(process.env.APP_BUILDER_DIR||'../waypoints-tools/app-builder');
const html=await readFile(new URL('../../dist/model-viewer-probe/index.html',import.meta.url),'utf8');
const {buildStandaloneHtml}=await import(pathToFileURL(join(root,'src/standalone-export.js')).href);
const data='data:text/html;charset=utf-8;base64,'+Buffer.from(html).toString('base64');
const object=(name,kind,x,y,w,h,text='',extra={})=>({name,kind,instanceVars:[],instances:[{id:name,x,y,w,h,text,visible:true,vars:{},...extra}]});
const event=(id,cond,actions)=>({id,else:false,conds:[cond],actions,children:[]});
const send=view=>({type:'sendToEmbed',target:'Viewer',message:'set_view',value:'"'+view+'"'});
const project={version:2,name:'Model-viewer integration probe',device:'wide',features:{level:4},variables:[],pages:[{name:'viewer',data}],screens:[{id:'main',name:'Model',objects:[
  object('Viewer','embed',24,24,780,610,'3D viewer',{page:'viewer',sends:'ready, view, part_selected',listens:'set_view, select_part'}),
  object('Status','text',830,30,330,65,'Waiting for the model'),
  object('View','text',830,106,330,58,'No view selected'),
  object('Part','text',830,180,330,58,'No part selected'),
  object('Front','button',830,255,300,48,'Set front view'),object('Side','button',830,315,300,48,'Set side view'),
],events:[
  event('ready',{type:'onEmbedSends',target:'Viewer',message:'ready'},[{type:'setText',target:'Status',value:'"Ready: {Viewer.ready}"'}]),
  event('view',{type:'onEmbedSends',target:'Viewer',message:'view'},[{type:'setText',target:'View',value:'"View: {Viewer.view}"'}]),
  event('part',{type:'onEmbedSends',target:'Viewer',message:'part_selected'},[{type:'setText',target:'Part',value:'"Part: {Viewer.part_selected}"'}]),
  event('front',{type:'onClicked',target:'Front'},[send('front')]),event('side',{type:'onClicked',target:'Side'},[send('side')]),
]}]};
const base='http://127.0.0.1:8123/',types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const dir=await mkdtemp(join(tmpdir(),'wp-model-viewer-host-'));
try{
 async function exercise(p,prefix=''){
  const widget=n=>p.locator(prefix+"[data-ab='widget:"+n+"']");
  const frame=widget('Viewer').frameLocator('iframe'),viewer=frame.locator('model-viewer');
  await widget('Status').getByText('Ready: true',{exact:true}).waitFor({timeout:30000});
  assert.equal(await widget('Viewer').locator('iframe').getAttribute('sandbox'),'allow-scripts');
  assert.equal(await viewer.evaluate(el=>el.loaded),true);
  await widget('Side').click();
  await widget('View').getByText('View: side',{exact:true}).waitFor();
  assert.ok(Math.abs(await viewer.evaluate(el=>el.getCameraOrbit().theta)-Math.PI/2)<.05);
  await widget('Front').click();
  await widget('View').getByText('View: front',{exact:true}).waitFor();
  await frame.getByRole('button',{name:'Base plate',exact:true}).press('Enter');
  await widget('Part').getByText('Part: base',{exact:true}).waitFor();
  assert.equal(await viewer.evaluate(()=>{try{void localStorage.length;return false}catch{return true}}),true);
 }
 for(const standalone of [false,true]){
   const ctx=await browser.newContext({viewport:{width:1450,height:1000}}), p=await ctx.newPage(),errors=[],external=[],csp=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|Refused to/.test(m.text()))csp.push(m.text().slice(0,300));});
   p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url());});
   await ctx.route(/^https?:/,async r=>{
     if(!r.request().url().startsWith(base))return r.abort();
     const path=resolve(root,new URL(r.request().url()).pathname.slice(1)||'index.html');
     if(!path.startsWith(root+'/'))return r.abort();
     try{if(!(await stat(path)).isFile())return r.fulfill({status:404,body:''});return r.fulfill({body:await readFile(path),contentType:types[extname(path)]||'application/octet-stream'});}catch{return r.fulfill({status:404,body:''});}
   });
   if(standalone){
     const file=join(dir,'app.html'),shell=await readFile(join(root,'player-shell.html'),'utf8');
     await writeFile(file,buildStandaloneHtml(structuredClone(project),shell));
     await ctx.setOffline(true);await p.goto(pathToFileURL(file).href);await exercise(p);
   }else{
     await p.goto(base+'index.html');await p.waitForSelector("[data-ab='tab:design']");
     await p.evaluate(j=>window.__app.loadProject(JSON.parse(j)),JSON.stringify(project));
     await p.click("[data-ab='tab:run']");await p.click("[data-ab='run-fullscreen']");
     await ctx.setOffline(true);await exercise(p,'.view-run ');
   }
   assert.deepEqual(errors,[]);assert.deepEqual(csp,[]);assert.deepEqual(external,[]);
   console.log((standalone?'Standalone HTML':'App Builder Run')+': camera and selection messages, unchanged sandbox, offline, no external requests');
   await ctx.close();
 }
}finally{await browser.close();await rm(dir,{recursive:true,force:true});}
