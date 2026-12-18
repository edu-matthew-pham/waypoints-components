import {registerTextIdentification} from './text-identification.js';
import {attachEmbedAdapter} from './component-adapter.js';
registerTextIdentification();
const el=document.createElement('wp-text-identification');
el.configure(JSON.parse(document.getElementById('text-identification-config').textContent));
attachEmbedAdapter(el,{actions:{retry:(element,value)=>{if(value===true)element.retry();}},events:{'identification-check':state=>({attempts:state.attempts,correct:state.correct,result:state.correct?'Correct':'Try again'})}});
document.querySelector('main').append(el);
