import { registerNumberLine } from './number-line.js';
import { attachEmbedAdapter } from './component-adapter.js';

registerNumberLine();
const config = JSON.parse(document.getElementById('number-line-config').textContent);
const el = document.createElement('wp-number-line');
for (const name of ['min','max','step','value','label']) {
  if (config[name] != null) el.setAttribute(name, String(config[name]));
}
el.points = config.points;
attachEmbedAdapter(el, {
  actions: { set_value(element, value) {
    if (typeof value !== 'number') return;
    element.value = value;
    element.dispatchEvent(new CustomEvent('value-reported', { detail: { value: element.value } }));
  } },
  events: {
    'value-change': detail => ({ value: detail.value }),
    'value-reported': detail => ({ value: detail.value }),
  },
});
document.querySelector('main').append(el);
// Say where the point starts, so a host can use the value before anyone moves it.
el.dispatchEvent(new CustomEvent('value-reported', { detail: { value: el.value } }));
