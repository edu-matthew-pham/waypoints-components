// A small one-stage fair-event simulator, adapted from the Tutorials events board's seed/trial model.
// No framework, storage, network, or host dependencies.
export function seededRandom(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
}
export function createTrials({outcomes=['1','2','3','4','5','6'],target=['6'],seed=null}={}) {
  if (!Array.isArray(outcomes) || outcomes.length<2 || outcomes.length>12 || outcomes.some(v=>typeof v!=='string'||!v.trim()||v.length>40) || new Set(outcomes).size!==outcomes.length) throw new Error('Use 2–12 distinct outcome labels.');
  if (!Array.isArray(target) || target.some(v=>!outcomes.includes(v))) throw new Error('Choose target outcomes from the sample space.');
  if(seed!==null&&!Number.isSafeInteger(seed))throw new Error('Seed must be an integer.');
  const choices=outcomes.slice();let selected=new Set(target),counts,rng,trials,successes;
  function reset(){counts=Array(choices.length).fill(0);rng=seed===null?Math.random:seededRandom(seed);trials=0;successes=0;}
  function state(){return {outcomes:choices.slice(),target:choices.filter(v=>selected.has(v)),counts:counts.slice(),trials,successes,probability:selected.size/choices.length,relativeFrequency:trials?successes/trials:null};}
  reset();
  return {
    state,reset,
    setTarget(values){if(!Array.isArray(values)||values.some(v=>!choices.includes(v)))throw new Error('Unknown outcome.');const next=new Set(values);if(next.size===selected.size&&[...next].every(v=>selected.has(v)))return;selected=next;reset();},
    run(n){if(!Number.isSafeInteger(n)||n<1||n>1000||trials+n>1000000)throw new Error('Run 1–1000 trials at a time; reset after one million.');for(let i=0;i<n;i++){const index=Math.floor(rng()*choices.length);counts[index]++;if(selected.has(choices[index]))successes++;}trials+=n;return state();},
  };
}
export function registerProbabilityTrials(){
  if(customElements.get('wp-probability-trials'))return;
  class ProbabilityTrials extends HTMLElement{
    #model=createTrials();#root;#choices;#summary;#results;#status;#locked=false;
    constructor(){
      super();this.#root=this.attachShadow({mode:'open'});this.#root.innerHTML=`<style>
      :host{display:block;min-width:0;color:#172235;font:15px system-ui}.panel{box-sizing:border-box;background:#fff;border:1px solid #cad2df;border-radius:10px;padding:16px;display:grid;gap:14px}fieldset{border:0;margin:0;padding:0}legend{font-weight:600;margin-bottom:8px} .choices,.buttons{display:flex;flex-wrap:wrap;gap:8px}.choices label{display:flex;gap:6px;align-items:center;padding:7px 12px;border:1px solid #cbd5e1;border-radius:7px;min-height:24px;cursor:pointer}.choices input{accent-color:#2563eb;width:17px;height:17px}button{font:inherit;padding:9px 13px;min-height:40px;border:1px solid #94a3b8;border-radius:7px;background:#f8fafc;color:#172235;cursor:pointer}button:hover{background:#e2e8f0}button:focus-visible,input:focus-visible{outline:3px solid #2563eb;outline-offset:2px}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:0}dl div{background:#f1f5f9;padding:10px;border-radius:6px}dt{font-size:13px;color:#475569}dd{margin:3px 0 0;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}table{border-collapse:collapse;width:100%;font-size:13px;text-align:left}th,td{padding:5px;border-bottom:1px solid #e2e8f0}td:last-child,th:last-child{text-align:right;font-variant-numeric:tabular-nums}.meter{width:100%;height:10px;border-radius:3px;background:#e2e8f0;overflow:hidden}.bar{height:100%;background:#64748b}.selected .bar{background:#2563eb}.status{font-size:12px;color:#475569;margin:0}
      </style><div class="panel"><fieldset><legend>Choose outcomes for event A</legend><div class="choices"></div></fieldset><dl></dl><div class="buttons"><button data-run="1">Run 1</button><button data-run="10">Run 10</button><button data-run="100">Run 100</button><button data-run="1000">Run 1,000</button><button data-reset>Reset trials</button></div><p class="status" role="status">Trials start at zero.</p><table><thead><tr><th>Outcome</th><th>Observed frequency</th><th>Count</th></tr></thead><tbody></tbody></table></div>`;
      this.#choices=this.#root.querySelector('.choices');this.#summary=this.#root.querySelector('dl');this.#results=this.#root.querySelector('tbody');this.#status=this.#root.querySelector('.status');
      this.#root.querySelector('.buttons').addEventListener('click',e=>{const button=e.target.closest('button');if(!button)return;if(button.hasAttribute('data-reset'))this.reset();else this.runTrials(Number(button.dataset.run));});
      this.#choices.addEventListener('change',()=>{this.#model.setTarget([...this.#choices.querySelectorAll('input:checked')].map(el=>el.value));this.#update('Event changed. Trials reset.');this.#emit();});
    }
    connectedCallback(){this.#renderChoices();this.#update('Trials start at zero.');}
    configure({outcomes,target,seed=null,locked=false}){this.#model=createTrials({outcomes,target,seed});this.#locked=!!locked;this.#renderChoices();this.#update('Trials start at zero.');}
    get state(){return this.#model.state();}
    runTrials(n){try{this.#model.run(n);}catch(err){this.#status.textContent=err.message;return false;}this.#update('Added '+n+' trials.');this.#emit();return true;}
    reset(){this.#model.reset();this.#update('Trials reset.');this.#emit();}
    #emit(){this.dispatchEvent(new CustomEvent('trial-change',{bubbles:true,composed:true,detail:this.state}));}
    #renderChoices(){this.#choices.replaceChildren();const state=this.state;for(const outcome of state.outcomes){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=outcome;input.checked=state.target.includes(outcome);input.disabled=this.#locked;label.append(input,document.createTextNode(outcome));this.#choices.append(label);}}
    #update(message){const s=this.state;this.#status.textContent=message;this.#summary.replaceChildren();const percent=n=>`${(n*100).toFixed(1)}%`;for(const [name,value] of [['Theoretical P(A)',`${s.target.length}/${s.outcomes.length} (${percent(s.probability)})`],['Trials',s.trials.toLocaleString('en')],['Event A occurred',s.successes.toLocaleString('en')],['Relative frequency',s.relativeFrequency===null?'Not yet measured':percent(s.relativeFrequency)]]){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;div.append(dt,dd);this.#summary.append(div);}
      this.#results.replaceChildren();s.outcomes.forEach((outcome,i)=>{const tr=document.createElement('tr'),label=document.createElement('th'),chart=document.createElement('td'),count=document.createElement('td'),meter=document.createElement('div'),bar=document.createElement('div');label.scope='row';label.textContent=outcome+(s.target.includes(outcome)?' (A)':'');count.textContent=s.counts[i];meter.className='meter';meter.setAttribute('aria-hidden','true');bar.className='bar';bar.style.width=(s.trials?s.counts[i]/s.trials*100:0)+'%';meter.append(bar);chart.append(meter);if(s.target.includes(outcome))tr.className='selected';tr.append(label,chart,count);this.#results.append(tr);});}
  }
  customElements.define('wp-probability-trials',ProbabilityTrials);
}
