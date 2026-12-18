// A small editable cell grid, independent of host, storage and networking.
import {calc, MESSAGES, text} from './sheet-model.js';
export function createSheet({cols=4,rows=4,cells={},editable=null}={}){
  const dims={c:cols,r:rows};
  const values=calc(cells,dims);
  const keys=Object.keys(values);
  if(editable!==null&&(!Array.isArray(editable)||editable.some(k=>!keys.includes(k))))throw new Error('Invalid editable cell list.');
  const allowed=new Set(editable===null?keys:editable), initial={...cells};
  let raws={...initial}, computed=values;
  function state(){return {cols,rows,cells:{...raws},values:Object.fromEntries(Object.entries(computed).map(([k,v])=>[k,{...v}])),editable:[...allowed]};}
  return {
    get state(){return state();},
    setCell(key,raw){if(!allowed.has(key)||typeof raw!=='string'||raw.length>256)return false;const next={...raws,[key]:raw};computed=calc(next,dims);raws=next;return true;},
    reset(){raws={...initial};computed=calc(raws,dims);},
  };
}

export function registerSheetGrid(){
  if(customElements.get('wp-sheet-grid'))return;
  class SheetGrid extends HTMLElement{
    #model=createSheet(); #root; #table; #form; #field; #label; #apply; #status; #selected='A1'; #buttons=new Map();
    constructor(){
      super();this.#root=this.attachShadow({mode:'open'});
      this.#root.innerHTML=`<style>
        :host{display:block;min-width:0;font:15px system-ui;color:#172235}
        .panel{box-sizing:border-box;background:#fff;border:1px solid #cad2df;border-radius:10px;padding:12px;display:grid;gap:10px}
        .editor{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0}label{font-weight:600;min-width:72px}
        input,button{font:inherit;color:inherit;box-sizing:border-box;min-height:40px;border:1px solid #94a3b8;border-radius:5px;background:#fff}
        input{padding:7px 9px;flex:1;min-width:80px;width:1px}input:read-only{background:#f1f5f9}
        button{cursor:pointer;padding:6px 10px}button:disabled{cursor:default;opacity:.65}
        button:focus-visible,input:focus-visible{outline:3px solid #2563eb;outline-offset:-2px}
        .grid{overflow-x:auto;max-width:100%;border:1px solid #cbd5e1;border-radius:6px}
        table{border-collapse:collapse;width:100%;table-layout:fixed;min-width:var(--grid-width,240px)}
        th{background:#edf2f7;font-size:13px;padding:6px;color:#475569}th:first-child{width:25px}
        td{padding:0;border:1px solid #dce3eb;height:44px}td button{border:0;border-radius:0;width:100%;height:100%;text-align:left;padding:5px 8px;overflow-wrap:anywhere;background:#f8fafc}
        td button.editable{background:#fff}td button[aria-pressed=true]{box-shadow:inset 0 0 0 2px #2563eb;background:#eff6ff}
        td button.error{color:#a82424} .status{min-height:20px;margin:0;font-size:13px;color:#475569}
      </style><section class="panel" aria-label="Spreadsheet"><div class="editor"><label for="cell-input">Cell A1</label><input id="cell-input" maxlength="256" autocomplete="off" spellcheck="false"><button type="button">Apply</button></div><div class="grid"><table aria-label="Sheet cells"></table></div><p class="status" role="status"></p><div><button type="button" data-reset>Reset sheet</button></div></section>`;
      this.#table=this.#root.querySelector('table');this.#form=this.#root.querySelector('.editor');this.#field=this.#root.querySelector('input');this.#label=this.#root.querySelector('label');this.#apply=this.#form.querySelector('button');this.#status=this.#root.querySelector('.status');
      const apply=()=>{if(!this.#field.readOnly)this.setCell(this.#selected,this.#field.value);};
      this.#apply.addEventListener('click',apply);
      this.#field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply();}});
      this.#root.querySelector('[data-reset]').addEventListener('click',()=>this.reset());
      this.#table.addEventListener('keydown',e=>{
        const cell=e.target.closest('button[data-cell]');if(!cell)return;
        const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
        if(e.key==='F2'){e.preventDefault();this.#field.focus();return;}
        if(!Object.hasOwn(moves,e.key))return;
        e.preventDefault();const [dc,dr]=moves[e.key], k=cell.dataset.cell;
        const next=String.fromCharCode(k.charCodeAt(0)+dc)+(Number(k.slice(1))+dr);
        if(this.#buttons.has(next)){this.#select(next);this.#buttons.get(next).focus();}
      });
    }
    connectedCallback(){this.#build();this.#paint();}
    configure(config){this.#model=createSheet(config);this.#selected='A1';this.#build();this.#paint();}
    get state(){return this.#model.state;}
    setCell(key,raw){if(!this.#model.setCell(key,raw))return false;this.#paint();this.#emit('edit',key);return true;}
    reset(){this.#model.reset();this.#paint();this.#emit('reset',null);}
    #emit(action,cell){this.dispatchEvent(new CustomEvent('sheet-change',{bubbles:true,composed:true,detail:{action,cell,...this.state}}));}
    #build(){
      const s=this.state;this.#buttons.clear();this.#table.replaceChildren();this.#table.style.setProperty('--grid-width', (s.cols*64+25)+'px');
      const head=this.#table.createTHead().insertRow();head.append(document.createElement('th'));
      for(let c=0;c<s.cols;c++){const th=document.createElement('th');th.scope='col';th.textContent=String.fromCharCode(65+c);head.append(th);}
      const body=this.#table.createTBody();for(let r=1;r<=s.rows;r++){
        const tr=body.insertRow(),th=document.createElement('th');th.scope='row';th.textContent=r;tr.append(th);
        for(let c=0;c<s.cols;c++){const k=String.fromCharCode(65+c)+r,td=tr.insertCell(),button=document.createElement('button');button.type='button';button.dataset.cell=k;button.addEventListener('click',()=>{this.#select(k);if(!this.#field.readOnly){this.#field.focus();this.#field.select();}});td.append(button);this.#buttons.set(k,button);}
      }
    }
    #select(key){this.#selected=key;this.#paint();}
    #paint(){
      const s=this.state, editable=new Set(s.editable);for(const [key,button] of this.#buttons){const v=s.values[key],shown=v.err||text(v.v);button.textContent=shown;button.classList.toggle('editable',editable.has(key));button.classList.toggle('error',!!v.err);button.setAttribute('aria-pressed',String(key===this.#selected));button.setAttribute('aria-label',key+(shown?': '+shown:', blank')+(editable.has(key)?', editable':', read only'));}
      const k=this.#selected, v=s.values[k], locked=!editable.has(k);this.#label.textContent='Cell '+k;this.#field.value=s.cells[k]||'';this.#field.readOnly=locked;this.#apply.disabled=locked;
      this.#status.textContent=v.err?MESSAGES[v.err]:locked?'Read-only cell. Select an editable cell to change it.': 'Edit a value or formula, then press Enter or Apply.';
    }
  }
  customElements.define('wp-sheet-grid',SheetGrid);
}
