import { registerTimeline } from './timeline.js';
import { attachEmbedAdapter } from './component-adapter.js';
registerTimeline();
const el = document.createElement('wp-timeline');
el.configure(JSON.parse(document.getElementById('timeline-config').textContent));
attachEmbedAdapter(el, {
  actions: { set_index(element,value) { element.select(value); } },
  events: { 'timeline-change': state => ({event_index:state.index,event_count:state.count}) },
});
document.querySelector('main').append(el);
el.select(el.state.index);
