// Dates are author-supplied labels, in chronological order; this is not a scaled axis.
export function createTimeline(config = {}) {
  if (!Array.isArray(config.events) || config.events.length < 2 || config.events.length > 12)
    throw new RangeError('Supply 2–12 ordered events');
  const field = (value, max) => {
    if (typeof value !== 'string' || !value.trim() || value.length > max)
      throw new TypeError('Invalid timeline text');
    return value.trim();
  };
  const events = config.events.map(e => ({
    date: field(e?.date, 60), heading: field(e?.heading, 120), detail: field(e?.detail, 1200),
  }));
  let index = 0;
  const select = value => {
    if (!Number.isInteger(value) || value < 0 || value >= events.length) return false;
    index = value;
    return true;
  };
  if (config.index !== undefined && !select(config.index)) throw new RangeError('Invalid initial index');
  return {
    select,
    get state() { return { index, count: events.length, events: events.map(e => ({...e})) }; },
  };
}

export function registerTimeline() {
  if (customElements.get('wp-timeline')) return;
  customElements.define('wp-timeline', class extends HTMLElement {
    #model;
    #buttons = [];
    constructor() {
      super();
      this.attachShadow({mode:'open'});
      this.shadowRoot.innerHTML = `<style>
        :host{display:block;color:#182334;font:inherit;box-sizing:border-box;min-width:0}
        *{box-sizing:border-box} .wrap{border:1px solid #c7d0da;border-radius:12px;padding:14px;background:#fff}
        p{margin:.5em 0;line-height:1.5;overflow-wrap:anywhere}
        .note{font-size:.875em;color:#4b5563;margin-top:0}
        ol{list-style:none;padding:0;margin:12px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:6px}
        button{font:inherit;cursor:pointer;color:inherit;background:#fff;border:1px solid #9baabd;border-radius:7px;min-height:44px;padding:8px;overflow-wrap:anywhere}
        button:focus-visible{outline:3px solid #2563eb;outline-offset:2px}
        li button{width:100%;height:100%;text-align:left} li button span{display:block;font-size:.85em}
        button[aria-current=step]{background:#eaf2ff;color:#153e79;border:2px solid #2563eb}
        button:disabled{cursor:default;opacity:.5}
        section{padding:12px;background:#f4f7fa;border-radius:8px;min-height:100px}
        h3{margin:4px 0;font-size:1.15em;overflow-wrap:anywhere}
        .controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-top:12px}
        .controls span{font-size:.85em}
      </style><div class="wrap"><p class="note">Events in chronological order, not to scale.</p><ol aria-label="Timeline events"></ol><section aria-live="polite" aria-atomic="true"><p id="date"></p><h3></h3><p id="detail"></p></section><div class="controls"><button type="button" id="previous">Previous</button><span id="position"></span><button type="button" id="next">Next</button></div></div>`;
      this.shadowRoot.querySelector('#previous').addEventListener('click',()=>this.select(this.state.index-1));
      this.shadowRoot.querySelector('#next').addEventListener('click',()=>this.select(this.state.index+1));
    }
    configure(config) {
      this.#model = createTimeline(config);
      const list = this.shadowRoot.querySelector('ol');
      this.#buttons = this.state.events.map((event,i) => {
        const li = document.createElement('li'), button = document.createElement('button'), date = document.createElement('span');
        button.type = 'button'; date.textContent = event.date;
        button.append(date, document.createTextNode(event.heading));
        button.addEventListener('click',()=>this.select(i));
        li.append(button); return button;
      });
      list.replaceChildren(...this.#buttons.map(b=>b.parentElement));
      this.#render();
    }
    get state() { return this.#model?.state; }
    select(index) {
      if (!this.#model?.select(index)) return false;
      this.#render();
      this.dispatchEvent(new CustomEvent('timeline-change',{detail:this.state,bubbles:true,composed:true}));
      return true;
    }
    #render() {
      const {index,count,events} = this.state, selected = events[index], root = this.shadowRoot;
      this.#buttons.forEach((button,i)=> i===index ? button.setAttribute('aria-current','step') : button.removeAttribute('aria-current'));
      root.querySelector('#date').textContent = selected.date;
      root.querySelector('h3').textContent = selected.heading;
      root.querySelector('#detail').textContent = selected.detail;
      root.querySelector('#position').textContent = `Event ${index+1} of ${count}`;
      root.querySelector('#previous').disabled = index===0;
      root.querySelector('#next').disabled = index===count-1;
    }
  });
}
