import { registerProbabilityTrials } from './probability-trials.js';
import { attachEmbedAdapter } from './component-adapter.js';
registerProbabilityTrials();
const config = JSON.parse(document.getElementById('probability-config').textContent);
const el = document.createElement('wp-probability-trials');
el.configure(config);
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
