import { registerViewer3d } from './viewer-3d.js';
import { attachEmbedAdapter } from './component-adapter.js';
registerViewer3d();
const el = document.createElement('wp-viewer-3d');
attachEmbedAdapter(el, {
  actions: {
    choose_part: (element, value) => element.choose(value),
    set_view: (element, value) => element.setView(value),
    colour_part: (element, value) => element.colourPart(value),
    hide_part: (element, value) => element.showPart(value, false),
    show_part: (element, value) => element.showPart(value, true),
  },
  events: { 'part-change': ({ part }) => ({ part }), 'view-change': ({ view }) => ({ view }) },
});
document.querySelector('main').append(el);
el.configure(JSON.parse(document.getElementById('viewer-3d-config').textContent));
