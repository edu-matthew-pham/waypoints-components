import {registerSheetGrid} from './sheet-grid.js';
import {attachEmbedAdapter} from './component-adapter.js';
registerSheetGrid();
const config=JSON.parse(document.getElementById('sheet-config').textContent);
const el=document.createElement('wp-sheet-grid');el.configure(config);
const initial=el.state;
const actions={reset(element,value){if(value===true)element.reset();}};
const names=new Set(['errors']);
const nameOK=name=>/^[a-z][a-z0-9_]{0,31}$/.test(name);
for(const [name,key] of Object.entries(config.inputs||{})){
  if(!nameOK(name)||Object.hasOwn(actions,name)||!initial.editable.includes(key))throw new Error('Invalid numeric input mapping.');
  actions[name]=(element,value)=>{if(typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=1e12)element.setCell(key,value.toLocaleString("en-US",{useGrouping:false,maximumSignificantDigits:17}));};
}
const outputs=Object.entries(config.outputs||{});
for(const [name,key] of outputs){
  if(!nameOK(name)||!Object.hasOwn(initial.values,key))throw new Error('Invalid numeric output mapping.');
  for(const n of [name,name+'_valid',name+'_display']){if(names.has(n))throw new Error('Duplicate output message.');names.add(n);}
}
attachEmbedAdapter(el,{actions,events:{'sheet-change':state=>{
  const reports={errors:Object.values(state.values).filter(v=>v.err).length};
  for(const [name,key] of outputs){
    const value=state.values[key].v, valid=typeof value==='number'&&Number.isFinite(value);
    reports[name]=valid?value:0;reports[name+'_valid']=valid;
    reports[name+'_display']=valid?String(Number(value.toPrecision(12))):'Not available';
  }
  return reports;
}}});
document.querySelector('main').append(el);
