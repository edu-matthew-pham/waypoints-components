import { registerProbabilityTrials } from './probability-trials.js';
import { attachEmbedAdapter } from './component-adapter.js';
registerProbabilityTrials();
const config = JSON.parse(document.getElementById('probability-config').textContent);
const el = document.createElement('wp-probability-trials');
// A catalogue host gives outcomes as rows, { label, counts }; a list of labels with a separate target still works.
const rows = Array.isArray(config.outcomes) && config.outcomes.every(o => o && typeof o === 'object');
el.configure(rows ? { ...config, outcomes: config.outcomes.map(o => o.label), target: config.outcomes.filter(o => o.counts === true).map(o => o.label) } : config);
attachEmbedAdapter(el, {
  actions: {
    reset(element, value) { if (value === true) element.reset(); },
    run(element, value) { if (typeof value === 'number') element.runTrials(value); },
  },
  events: {
    'trial-change': state => ({
      trials: state.trials, successes: state.successes, probability: state.probability,
      frequency: state.relativeFrequency ?? -1,
    }),
  },
});
document.querySelector('main').append(el);
// Report the start (no trials yet), so a host can use the values straight away.
el.dispatchEvent(new CustomEvent('trial-change', { detail: el.state }));
