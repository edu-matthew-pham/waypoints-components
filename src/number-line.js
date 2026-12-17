// Small, native number-line component. A host owns the lesson/app state and listens for value-change.
export function registerNumberLine() {
  if (customElements.get('wp-number-line')) return;
  const finite = (v, fallback) => v == null || v === '' || !Number.isFinite(Number(v)) ? fallback : Number(v);
  const clean = n => Number(n.toPrecision(12));
  class NumberLine extends HTMLElement {
    static observedAttributes = ['min', 'max', 'step', 'value', 'label'];
    #points = [];
    #input;
    #axis;
    #fixed;
    #output;
    #label;
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      // Static markup only; caller-provided labels are rendered as text below.
      root.innerHTML = `<style>
        :host{display:block;color:#172235;font:16px system-ui;min-width:0}
        .panel{box-sizing:border-box;background:#fff;border:1px solid #cad2df;border-radius:8px;padding:12px 18px}
        .axis{position:relative;height:84px;margin:10px 8px 0}
        .line{position:absolute;top:37px;height:2px;background:#64748b;left:0;right:0}
        .tick{position:absolute;top:32px;width:1px;height:12px;background:#64748b}
        .tick span{position:absolute;top:15px;transform:translateX(-50%);font-size:12px;font-variant-numeric:tabular-nums}
        .point{position:absolute;top:30px;transform:translateX(-50%);width:14px;height:14px;border-radius:50%;background:#475569;border:2px solid white;box-sizing:border-box}
        .point span{position:absolute;bottom:16px;left:50%;transform:translateX(-50%);font-size:11px;white-space:nowrap;color:#475569}
        .moving{position:absolute;top:24px;transform:translateX(-50%);width:13px;height:13px;border:2px solid #fff;outline:1px solid #2563eb;background:#2563eb;box-sizing:border-box;rotate:45deg}
        .control{display:grid;gap:6px}.control label{font-size:14px;font-weight:600}.control input{width:100%;margin:0;accent-color:#2563eb;min-height:30px}
        output{font-size:14px;font-variant-numeric:tabular-nums}.fixed{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:13px;margin:8px 0 0}.fixed span{overflow-wrap:anywhere}
      </style><div class="panel"><div class="axis" aria-hidden="true"></div><div class="control"><label for="value"></label><input id="value" type="range"><output for="value"></output></div><div class="fixed" aria-label="Fixed points"></div></div>`;
      this.#axis = root.querySelector('.axis'); this.#fixed = root.querySelector('.fixed');
      this.#input = root.querySelector('input'); this.#output = root.querySelector('output'); this.#label = root.querySelector('label');
      this.#input.addEventListener('input', () => {
        const value = this.snap(Number(this.#input.value));
        this.value = value;
        this.dispatchEvent(new CustomEvent('value-change', { detail: { value }, bubbles: true, composed: true }));
      });
    }
    get min() { return finite(this.getAttribute('min'), -10); }
    set min(n) { this.setAttribute('min', String(n)); }
    get max() { const n = finite(this.getAttribute('max'), 10); return n > this.min ? n : this.min + 20; }
    set max(n) { this.setAttribute('max', String(n)); }
    get step() { const n = finite(this.getAttribute('step'), 1); return n > 0 && n <= this.max - this.min ? n : Math.min(1, this.max - this.min); }
    set step(n) { this.setAttribute('step', String(n)); }
    snap(n) { const count = Math.floor((this.max - this.min) / this.step + 1e-9); return clean(this.min + Math.max(0, Math.min(count, Math.round((finite(n, 0) - this.min) / this.step))) * this.step); }
    get value() { return this.snap(finite(this.getAttribute('value'), 0)); }
    set value(n) { this.setAttribute('value', String(this.snap(n))); }
    get points() { return this.#points.map(p => ({ ...p })); }
    set points(list) {
      this.#points = Array.isArray(list) ? list.filter(p => p && typeof p.label === 'string' && typeof p.value === 'number' && Number.isFinite(p.value)).slice(0, 8).map(p => ({ label: p.label.slice(0, 80), value: p.value })) : [];
      this.render();
    }
    connectedCallback() { this.render(); }
    attributeChangedCallback() { this.render(); }
    render() {
      const min = this.min, max = this.max, step = this.step, value = this.value;
      const label = this.getAttribute('label') || 'Movable point';
      this.#label.textContent = label;
      this.#input.min = min; this.#input.max = max; this.#input.step = step; this.#input.value = value;
      this.#output.textContent = `${label}: ${value}`;
      const position = n => `${100 * (n - min) / (max - min)}%`;
      const make = (cls, at, text) => { const el = document.createElement('div'); el.className = cls; if (at != null) el.style.left = position(at); if (text != null) { const span = document.createElement('span'); span.textContent = text; el.append(span); } return el; };
      this.#axis.replaceChildren(make('line'));
      // Keep labels legible for phones without requiring a resize observer or custom pointer handling.
      const count = Math.floor((max - min) / step + 1e-9);
      const stride = Math.max(1, Math.ceil(count / 4));
      for (let i = 0; i < count; i += stride) {
        const n = clean(min + i * step);
        if (i && (max - n) / (max - min) < 0.15) continue;
        this.#axis.append(make('tick', n, n));
      }
      this.#axis.append(make('tick', max, max));
      this.#fixed.replaceChildren();
      const visible = this.#points.filter(p => p.value >= min && p.value <= max);
      for (const p of visible) {
        // Label well-separated short points on the drawing. Every point is also read out below.
        const clear = p.label.length <= 4 && visible.every(other => other === p || Math.abs(other.value - p.value) / (max - min) > 0.12);
        this.#axis.append(make('point', p.value, clear ? p.label : null));
        const item = document.createElement('span'); item.textContent = `${p.label}: ${p.value}`; this.#fixed.append(item);
      }
      this.#axis.append(make('moving', value));
    }
  }
  customElements.define('wp-number-line', NumberLine);
}
