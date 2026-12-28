import { registerLinearGraph } from './linear-graph.js';
import { PlainGraph } from './plain-graph.js';
import { attachEmbedAdapter } from './component-adapter.js';
registerLinearGraph(PlainGraph);
const config = JSON.parse(document.getElementById('linear-graph-config').textContent);
const el = document.createElement('wp-linear-graph');
el.slope = config.slope; el.intercept = config.intercept;
const report = () => el.dispatchEvent(new CustomEvent('line-change', { detail: { slope: el.slope, intercept: el.intercept } }));
const number = set => (element, value) => { if (typeof value === 'number' && Number.isFinite(value)) { set(value); report(); } };
attachEmbedAdapter(el, {
  actions: { set_slope: number(v => { el.slope = v; }), set_intercept: number(v => { el.intercept = Math.max(-1000, Math.min(1000, v)); }) },
  events: { 'line-change': detail => detail },
});
el.addEventListener('slope-change', report);
document.querySelector('main').append(el);
el.querySelector('input').step = '0.1'; // whole tenths, so the equation stays readable
report();
