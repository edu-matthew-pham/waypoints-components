// Author-defined targets, not automatic tokenisation or code execution.
export function createTextIdentification(config){
  if(!config||typeof config.question!=='string'||!config.question.trim()||config.question.length>400||
    !Array.isArray(config.parts)||config.parts.length<2||config.parts.length>80)throw Error('Supply a question and 2–80 text parts.');
  for(const key of ['hint','explain'])if(config[key]!==undefined&&(typeof config[key]!=='string'||config[key].length>800))throw Error('Invalid feedback text.');
  const parts=config.parts.map((p)=>{
    if(!p||typeof p.text!=='string'||!p.text.length||p.text.length>500||
      (p.selectable!==undefined&&typeof p.selectable!=='boolean')||
      (p.correct!==undefined&&typeof p.correct!=='boolean')||p.correct===true&&p.selectable!==true)
      throw Error('Invalid text part.');
    if(p.selectable&&!p.text.trim())throw Error('Selectable parts must contain text.');
    return {text:p.text,selectable:p.selectable===true,correct:p.correct===true};
  });
  const targets=parts.map((p,i)=>p.correct?i:-1).filter(i=>i>=0);
  if(!targets.length||parts.filter(p=>p.selectable).length<2)throw Error('Supply selectable targets and alternatives.');
  const selected=new Set();let attempts=0,correct=false,checked=false;
  return {
    get state(){return {selected:[...selected].sort((a,b)=>a-b),attempts,correct,checked};},
    toggle(i){if(!Number.isInteger(i)||!parts[i]?.selectable||checked)return false;selected.has(i)?selected.delete(i):selected.add(i);return true;},
    check(){if(checked||!selected.size)return false;attempts++;correct=selected.size===targets.length&&targets.every(i=>selected.has(i));checked=true;return true;},
    retry(){selected.clear();correct=false;checked=false;},
    parts:parts.map(({text,selectable})=>({text,selectable})),
    question:config.question.trim(),hint:config.hint||'Not quite. Try again.',explain:config.explain||'Correct.',
  };
}
export function registerTextIdentification(){
  if(customElements.get('wp-text-identification'))return;
  customElements.define('wp-text-identification',class extends HTMLElement{
    #model;#buttons=[];
    constructor(){
      super();this.attachShadow({mode:'open'});
      this.shadowRoot.innerHTML=`<style>
      :host{display:block;color:#172033;font:inherit}*{box-sizing:border-box}
      .activity{border:1px solid #bfcbd9;border-radius:10px;padding:14px;background:white}
      p{margin:0 0 12px;line-height:1.45} .parts{white-space:pre-wrap;overflow-wrap:anywhere;line-height:2.3;background:#f3f6fa;padding:12px;border-radius:8px}
      .parts.code{font-family:ui-monospace,monospace}button{font:inherit;color:#172033;min-height:36px;cursor:pointer;border:1px solid #9cacc0;background:#fff;border-radius:5px;padding:3px 5px;white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%}
      button[aria-pressed=true]{border-color:#2563eb;box-shadow:inset 0 0 0 1px #2563eb;background:#dbeafe;color:#173e77}button:focus-visible{outline:3px solid #2563eb;outline-offset:2px}
      button:disabled{cursor:default;opacity:.75}.actions{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.actions button{padding:6px 12px;min-height:44px}
      .feedback{margin:12px 0 0;min-height:1.5em}
      </style><div class="activity"><p id="question"></p><div class="parts" role="group" aria-labelledby="question"></div><div class="actions"><button type="button" id="check">Check answer</button><button type="button" id="retry">Try again</button></div><p role="status" tabindex="-1" class="feedback"></p></div>`;
      this.shadowRoot.querySelector('#check').addEventListener('click',()=>{if(this.check())this.shadowRoot.querySelector(this.state.correct?'.feedback':'#retry').focus();});
      this.shadowRoot.querySelector('#retry').addEventListener('click',()=>{this.retry();this.#buttons[0]?.[1].focus();});
    }
    configure(config){
      this.#model=createTextIdentification(config);
      const root=this.shadowRoot,parts=root.querySelector('.parts');root.querySelector('#question').textContent=this.#model.question;
      parts.classList.toggle('code',config.style==='code');
      this.#buttons=[];
      parts.replaceChildren(...this.#model.parts.map((p,i)=>{
        if(!p.selectable)return document.createTextNode(p.text);
        const btn=document.createElement('button');btn.type='button';btn.textContent=p.text;
        btn.setAttribute('aria-pressed','false');
        btn.addEventListener('click',()=>{if(this.#model.toggle(i))this.#render();});
        this.#buttons.push([i,btn]);return btn;
      }));this.#render();
    }
    get state(){return this.#model?.state;}
    check(){if(!this.#model?.check())return false;this.#render();this.dispatchEvent(new CustomEvent('identification-check',{detail:this.state,bubbles:true,composed:true}));return true;}
    retry(){if(!this.#model)return;this.#model.retry();this.#render();}
    #render(){
      const {selected,checked,correct}=this.state,root=this.shadowRoot;
      for(const [i,button] of this.#buttons){button.setAttribute('aria-pressed',String(selected.includes(i)));button.disabled=checked;}
      root.querySelector('#check').disabled=checked||!selected.length;
      root.querySelector('#retry').disabled=!checked;
      root.querySelector('.feedback').textContent=checked?(correct?this.#model.explain:this.#model.hint):'Select the parts that answer the question.';
    }
  });
}
