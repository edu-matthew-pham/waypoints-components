// A small stand-in for the few JSXGraph calls wp-linear-graph makes, so its Embed page needs no library (JSXGraph is
// about 1 MB). It draws x and y from -5 to 5 in SVG. Pass it to registerLinearGraph where JSXGraph isn't there already.
const NS = 'http://www.w3.org/2000/svg';
const node = (name, attrs) => { const el = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el; };

class Board {
  constructor(host, { boundingbox: [left, top, right, bottom] }) {
    Object.assign(this, { host, left, top, right, bottom, lines: [] });
    this.svg = node('svg', { width: '100%', height: '100%', 'aria-hidden': 'true', style: 'display:block' });
    host.append(this.svg);
    this.draw();
  }
  create(kind, [fn], { strokeColor = '#2563eb', strokeWidth = 2 } = {}) {
    if (kind !== 'functiongraph') throw new Error('Only function graphs can be drawn');
    this.lines.push({ fn, strokeColor, strokeWidth });
    this.draw();
  }
  update() { this.draw(); }
  resizeContainer() { this.draw(); }
  draw() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    // the same scale both ways, so a slope of 1 looks like 45 degrees
    const unit = Math.min(w / (this.right - this.left), h / (this.top - this.bottom));
    const x = v => w / 2 + v * unit, y = v => h / 2 - v * unit;
    const across = w / 2 / unit, up = h / 2 / unit;
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.svg.replaceChildren();
    const line = (x1, y1, x2, y2, stroke, width) => this.svg.append(node('line', { x1, y1, x2, y2, stroke, 'stroke-width': width }));
    const label = (text, px, py, anchor) => { const t = node('text', { x: px, y: py, 'text-anchor': anchor, 'font-size': 12, fill: '#475569' }); t.textContent = text; this.svg.append(t); };
    for (let v = -Math.floor(across); v <= across; v++) { line(x(v), 0, x(v), h, v ? '#e2e8f0' : '#64748b', v ? 1 : 1.5); if (v && v % 2 === 0) label(String(v).replace('-', '−'), x(v), y(0) + 14, 'middle'); }
    for (let v = -Math.floor(up); v <= up; v++) { line(0, y(v), w, y(v), v ? '#e2e8f0' : '#64748b', v ? 1 : 1.5); if (v && v % 2 === 0) label(String(v).replace('-', '−'), x(0) - 6, y(v) + 4, 'end'); }
    for (const { fn, strokeColor, strokeWidth } of this.lines) {
      const points = [];
      for (let i = 0; i <= 60; i++) { const v = -across + i / 60 * across * 2; points.push(`${x(v).toFixed(1)},${y(fn(v)).toFixed(1)}`); }
      this.svg.append(node('polyline', { points: points.join(' '), fill: 'none', stroke: strokeColor, 'stroke-width': strokeWidth }));
    }
  }
}
export const PlainGraph = { JSXGraph: { initBoard: (host, options) => new Board(host, options), freeBoard: board => board.svg.remove() } };
