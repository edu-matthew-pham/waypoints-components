// HAX graded image-region identification; no learner record or location crosses the iframe.
import '@haxtheweb/identify-hotspots/identify-hotspots.js';
import { SimpleIconsetStore } from '@haxtheweb/simple-icon/lib/simple-iconset.js';
import { attachEmbedAdapter } from '../component-adapter.js';
import { hotspotsConfig } from '../from-settings.js';
import { startOrExplain } from '../show-problem.js';
import { validateHotspots } from './config.js';
for (const [set,icons] of Object.entries(__WP_READING_ICONS__)) SimpleIconsetStore.registerIconset(set,icons);
startOrExplain(()=>{
const config=validateHotspots(hotspotsConfig(JSON.parse(document.getElementById('identify-hotspots-config').textContent),__WP_EXAMPLE__));
const activity=document.createElement('identify-hotspots');
for(const [attr,value] of Object.entries({src:config.src,alt:config.alt,question:config.question,'media-title':config.title,'max-attempts':0,'max-misses':config.maxMisses}))activity.setAttribute(attr,String(value));
for(const region of config.regions){
  const input=document.createElement('input');input.type='checkbox';input.value=region.label;
  if(region.correct)input.dataset.correct='true';
  for(const key of ['x','y','width','height'])input.dataset[key]=String(region[key]);
  activity.append(input);
}
activity.addEventListener('user-engagement',event=>event.stopPropagation());
attachEmbedAdapter(activity,{
  actions:{retry:(el,value)=>{if(value===true)el.resetAnswer();}},
  events:{'question-element-state':detail=>({attempts:detail.attempts,correct:detail.correct,result:detail.correct?'Correct':'Try again'})},
});
document.querySelector('main').append(activity);
});
