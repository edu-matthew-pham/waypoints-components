// Optional HAX image-labelling pilot. A host supplies a local image and named label regions.
import '@haxtheweb/image-dropzone/image-dropzone.js';
import { SimpleIconsetStore } from '@haxtheweb/simple-icon/lib/simple-iconset.js';
import { attachEmbedAdapter } from '../component-adapter.js';
import { labellingConfig } from '../from-settings.js';
import { startOrExplain } from '../show-problem.js';
for (const [set, icons] of Object.entries(__WP_READING_ICONS__)) SimpleIconsetStore.registerIconset(set, icons);
startOrExplain(()=>{
const config=labellingConfig(JSON.parse(document.getElementById('image-dropzone-config').textContent),__WP_EXAMPLE__);
// The shared distribution deliberately accepts only embedded images, never a network URL.
if (!/^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i.test(config.src)) throw new Error('Use a local embedded image.');
const activity=document.createElement('image-dropzone');
activity.setAttribute('src',config.src);activity.setAttribute('alt',config.alt);activity.setAttribute('question',config.question);
activity.setAttribute('media-title',config.title || '');activity.setAttribute('max-attempts','0');
for(const item of config.labels){
  const input=document.createElement('input');input.type='checkbox';input.value=item.label;
  if(item.zone){input.dataset.zone=item.zone;for(const key of ['x','y','width','height'])input.dataset[key]=String(item[key]);}
  activity.append(input);
}
activity.addEventListener('user-engagement',event=>event.stopPropagation());
attachEmbedAdapter(activity, {
  actions:{retry:(el,value)=>{if(value===true)el.resetAnswer();}},
  events:{'question-element-state': detail=>({attempts:detail.attempts,correct:detail.correct,result:detail.correct?'Correct':'Try again'})},
});
document.querySelector('main').append(activity);
});
