import '@haxtheweb/a11y-compare-image/a11y-compare-image.js';
import { DDDVariables } from '@haxtheweb/d-d-d/lib/DDDStyles.js';
import { comparisonConfig, normalisePosition } from './config.js';
import { attachEmbedAdapter } from '../component-adapter.js';
import { comparisonSettings } from '../from-settings.js';

const root = document.querySelector('main');
try {
  const config = comparisonConfig(comparisonSettings(JSON.parse(document.getElementById('compare-config').textContent), __WP_EXAMPLES__));
  const style = document.createElement('style');
  style.textContent = DDDVariables.cssText + ':root{--ddd-font-primary:system-ui;--ddd-font-secondary:system-ui}';
  document.head.append(style);
  // HAX handles rendering, pointer input, keyboard navigation and alternative text.
  const el = document.createElement('a11y-compare-image');
  el.position = config.position;
  el.opacity = config.opacity;
  el.label = 'Compare before and after';
  const heading = document.createElement('h2');
  heading.slot = 'heading';
  heading.textContent = config.title;
  const description = document.createElement('p');
  description.slot = 'description';
  description.textContent = config.description;
  el.append(heading, description);
  for (const [slot, data] of [['bottom', config.before], ['top', config.after]]) {
    const image = document.createElement('img');
    image.slot = slot;
    image.src = data.src;
    image.alt = data.alt;
    el.append(image);
  }
  const summaries = document.createElement('p');
  summaries.className = 'image-descriptions';
  summaries.textContent = 'Before: ' + config.before.alt + ' After: ' + config.after.alt;
  root.append(el, summaries);
  let previous;
  function report() {
    const position = normalisePosition(el.position);
    if (position === previous) return;
    previous = position;
    el.dispatchEvent(new CustomEvent('comparison-change', { detail: { position } }));
  }
  // HAX exposes a reflected position property rather than a custom change event.
  const observer = new MutationObserver(report);
  observer.observe(el, { attributes: true, attributeFilter: ['position'] });
  attachEmbedAdapter(el, {
    actions: { set_position(element, value) {
      if (typeof value === 'number' && Number.isFinite(value)) {
        element.position = normalisePosition(value);
        report();
      }
    } },
    events: { 'comparison-change': detail => ({ position: detail.position }) },
  });
  report();
} catch (error) {
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = 'Image comparison could not load. ' + error.message;
  root.replaceChildren(message);
}
