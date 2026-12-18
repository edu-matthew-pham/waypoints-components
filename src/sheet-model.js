// Formula engine extracted from waypoints-tutorials, playground-board/widgets/sheet.js (b4c0151).
// Bounded, host-independent calculation; formulas are parsed, never executed as JavaScript.
export const MESSAGES = Object.freeze({
  '#DIV/0!': 'A formula divides by zero (or by an empty cell).',
  '#NAME?': 'A word in a formula is not recognised. Check the spelling of the function or cell name.',
  '#REF!': 'A formula refers to a cell that is not on this sheet.',
  '#VALUE!': 'A formula uses a value it cannot calculate, such as text in a sum or a number too large.',
  '#CIRC!': 'A formula refers to itself, directly or through other cells.',
  '#ERROR!': 'A formula is not written correctly. Check the brackets and commas.',
});

function colName(i) { return String.fromCharCode(65 + i); }
function SErr(code) { var e = new Error(code); e.code = code; return e; }

// ---------- formulas ----------
function tokenize(src) {
  var toks = [], s = String(src), i = 0, m;
  while (i < s.length) {
    var rest = s.slice(i);
    if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue; }
    if ((m = /^(\d+(?:\.\d*)?|\.\d+)(%?)/.exec(rest))) { toks.push({ t: 'num', v: Number(m[1]) / (m[2] ? 100 : 1) }); i += m[0].length; continue; }
    if ((m = /^"([^"]*)"/.exec(rest))) { toks.push({ t: 'str', v: m[1] }); i += m[0].length; continue; }
    if ((m = /^(TRUE|FALSE)\b(?!\()/i.exec(rest))) { toks.push({ t: 'bool', v: /^t/i.test(m[1]) }); i += m[0].length; continue; }
    if ((m = /^([A-Za-z][A-Za-z0-9.]*)\s*(?=\()/.exec(rest))) { toks.push({ t: 'fn', v: m[1].toUpperCase() }); i += m[0].length; continue; }
    if ((m = /^\$?([A-Za-z])\$?(\d+)(?::\$?([A-Za-z])\$?(\d+))?(?![A-Za-z0-9_])/.exec(rest))) {
      var c1 = m[1].toUpperCase().charCodeAt(0) - 65, r1 = Number(m[2]);
      if (m[3]) toks.push({ t: 'range', c1: c1, r1: r1, c2: m[3].toUpperCase().charCodeAt(0) - 65, r2: Number(m[4]) });
      else toks.push({ t: 'ref', c: c1, r: r1 });
      i += m[0].length; continue;
    }
    if ((m = /^(<>|<=|>=|[-+*\/^&=<>(),])/.exec(rest))) { toks.push({ t: 'op', v: m[1] }); i += m[0].length; continue; }
    if (/^[A-Za-z_]/.test(rest)) throw SErr('#NAME?');
    throw SErr('#ERROR!');
  }
  return toks;
}

function parseFormula(src) {
  var toks = tokenize(src), p = 0;
  var isOp = function (v) { var t = toks[p]; return t && t.t === 'op' && t.v === v; };
  var need = function (v) { if (!isOp(v)) throw SErr('#ERROR!'); p++; };
  function cmp() {
    var l = cat();
    while (toks[p] && toks[p].t === 'op' && /^(=|<>|<=|>=|<|>)$/.test(toks[p].v)) { var op = toks[p++].v; l = { n: 'bin', op: op, l: l, r: cat() }; }
    return l;
  }
  function cat() { var l = add(); while (isOp('&')) { p++; l = { n: 'bin', op: '&', l: l, r: add() }; } return l; }
  function add() { var l = mul(); while (isOp('+') || isOp('-')) { var op = toks[p++].v; l = { n: 'bin', op: op, l: l, r: mul() }; } return l; }
  function mul() { var l = pow(); while (isOp('*') || isOp('/')) { var op = toks[p++].v; l = { n: 'bin', op: op, l: l, r: pow() }; } return l; }
  function pow() { var l = un(); while (isOp('^')) { p++; l = { n: 'bin', op: '^', l: l, r: un() }; } return l; }
  function un() { if (isOp('-')) { p++; return { n: 'neg', e: un() }; } if (isOp('+')) { p++; return un(); } return prim(); }
  function prim() {
    var t = toks[p++];
    if (!t) throw SErr('#ERROR!');
    if (t.t === 'num' || t.t === 'str' || t.t === 'bool') return { n: 'lit', v: t.v };
    if (t.t === 'ref') return { n: 'ref', c: t.c, r: t.r };
    if (t.t === 'range') return { n: 'range', c1: t.c1, r1: t.r1, c2: t.c2, r2: t.r2 };
    if (t.t === 'fn') {
      need('(');
      var args = [];
      if (!isOp(')')) { args.push(cmp()); while (isOp(',')) { p++; args.push(cmp()); } }
      need(')');
      return { n: 'fn', name: t.v, args: args };
    }
    if (t.t === 'op' && t.v === '(') { var e = cmp(); need(')'); return e; }
    throw SErr('#ERROR!');
  }
  var tree = cmp();
  if (p < toks.length) throw SErr('#ERROR!');
  return tree;
}

var NUM = /^\s*-?(\d+(\.\d*)?|\.\d+)\s*$/;
function num(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (NUM.test(v)) return Number(v);
  throw SErr('#VALUE!');
}
export function text(v) { return v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'number' ? String(Math.abs(v) < 1e15 ? Math.round(v * 1e10) / 1e10 : v) : String(v); }
function compare(a, b) {
  if (a === null) a = typeof b === 'string' ? '' : 0;
  if (b === null) b = typeof a === 'string' ? '' : 0;
  var ta = typeof a, tb = typeof b;
  if (ta === 'boolean') { a = a ? 1 : 0; ta = 'number'; }
  if (tb === 'boolean') { b = b ? 1 : 0; tb = 'number'; }
  if (ta === 'number' && tb === 'number') return a < b ? -1 : a > b ? 1 : 0;
  if (ta !== tb) return ta === 'number' ? -1 : 1;
  a = a.toLowerCase(); b = b.toLowerCase();
  return a < b ? -1 : a > b ? 1 : 0;
}
function truth(v) { if (typeof v === 'boolean') return v; if (v === null) return false; if (typeof v === 'number') return v !== 0; throw SErr('#VALUE!'); }

// The sheet's own working: cells are evaluated on demand, once each; a cell that needs itself is #CIRC!.
function makeCtx(raws, dims) {
  var cache = {}, stack = {}, trees = {};
  function cellValue(raw) {
    if (raw === undefined || raw === '') return null;
    if (NUM.test(raw)) return Number(raw);
    return raw;
  }
  function get(c, r) {
    if (c < 0 || c >= dims.c || r < 1 || r > dims.r) throw SErr('#REF!');
    var k = colName(c) + r;
    if (cache[k]) { if (cache[k].err) throw SErr(cache[k].err); return cache[k].v; }
    if (stack[k]) throw SErr('#CIRC!');
    stack[k] = true;
    try {
      var raw = raws[k], v;
      if (typeof raw === 'string' && raw.charAt(0) === '=') {
        if (!trees[k]) trees[k] = parseFormula(raw.slice(1));
        v = ev(trees[k]);
      } else v = cellValue(raw);
      if (typeof v === 'number' && !Number.isFinite(v) || typeof v === 'string' && v.length > 1024) throw SErr('#VALUE!');
    cache[k] = { v: v };
      return v;
    } catch (e) {
      if (!e.code) throw e;
      cache[k] = { err: e.code };
      throw e;
    } finally { delete stack[k]; }
  }
  function cells(n) {
    var out = [], c1 = Math.min(n.c1, n.c2), c2 = Math.max(n.c1, n.c2), r1 = Math.min(n.r1, n.r2), r2 = Math.max(n.r1, n.r2);
    for (var r = r1; r <= r2; r++) for (var c = c1; c <= c2; c++) out.push(get(c, r));
    return out;
  }
  // The numbers in a function's arguments: ranges count only their numbers; a single value must be a number.
  function numbers(args) {
    var out = [];
    args.forEach(function (a) {
      if (a.n === 'range') cells(a).forEach(function (v) { if (typeof v === 'number') out.push(v); });
      else { var v = ev(a); if (v !== null) out.push(num(v)); }
    });
    return out;
  }
  function matches(v, crit) {
    var m = /^(<>|<=|>=|<|>|=)?(.*)$/.exec(typeof crit === 'string' ? crit : String(crit));
    var op = m[1] || '=', want = m[2];
    var w = NUM.test(want) ? Number(want) : want;
    if (typeof crit === 'number') { op = '='; w = crit; }
    if (v === null) return op === '=' && w === '';
    var c = compare(v, w);
    return op === '=' ? c === 0 : op === '<>' ? c !== 0 : op === '<' ? c < 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c >= 0;
  }
  var FN = {
    SUM: function (a) { return numbers(a).reduce(function (s, x) { return s + x; }, 0); },
    AVERAGE: function (a) { var n = numbers(a); if (!n.length) throw SErr('#DIV/0!'); return n.reduce(function (s, x) { return s + x; }, 0) / n.length; },
    MIN: function (a) { var n = numbers(a); return n.length ? Math.min.apply(null, n) : 0; },
    MAX: function (a) { var n = numbers(a); return n.length ? Math.max.apply(null, n) : 0; },
    COUNT: function (a) { return numbers(a).length; },
    ROUND: function (a) { if (a.length < 1 || a.length > 2) throw SErr('#ERROR!'); var d = a.length === 2 ? num(ev(a[1])) : 0, f = Math.pow(10, d), x = num(ev(a[0])); return Math.round(x * f + (x < 0 ? -1e-9 : 1e-9)) / f; },
    ABS: function (a) { if (a.length !== 1) throw SErr('#ERROR!'); return Math.abs(num(ev(a[0]))); },
    IF: function (a) { if (a.length < 2 || a.length > 3) throw SErr('#ERROR!'); return truth(ev(a[0])) ? ev(a[1]) : (a.length === 3 ? ev(a[2]) : false); },
    COUNTIF: function (a) {
      if (a.length !== 2 || a[0].n !== 'range') throw SErr('#ERROR!');
      var crit = ev(a[1]), n = 0;
      cells(a[0]).forEach(function (v) { if (matches(v, crit)) n++; });
      return n;
    },
  };
  function ev(n) {
    if (n.n === 'lit') return n.v;
    if (n.n === 'ref') return get(n.c, n.r);
    if (n.n === 'range') throw SErr('#VALUE!');
    if (n.n === 'neg') return -num(ev(n.e));
    if (n.n === 'fn') { if (!Object.hasOwn(FN, n.name)) throw SErr('#NAME?'); return FN[n.name](n.args); }
    var a = ev(n.l), b = ev(n.r), op = n.op;
    if (op === '&') { var joined = text(a) + text(b); if (joined.length > 1024) throw SErr('#VALUE!'); return joined; }
    if (op === '=' || op === '<>' || op === '<' || op === '>' || op === '<=' || op === '>=') {
      var c = compare(a, b);
      return op === '=' ? c === 0 : op === '<>' ? c !== 0 : op === '<' ? c < 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c >= 0;
    }
    var x = num(a), y = num(b);
    if (op === '+') return x + y;
    if (op === '-') return x - y;
    if (op === '*') return x * y;
    if (op === '/') { if (y === 0) throw SErr('#DIV/0!'); return x / y; }
    var r = Math.pow(x, y);
    if (!isFinite(r)) throw SErr('#VALUE!');
    return r;
  }
  return { get: get };
}

/** Work out every cell of a sheet. raws: { A1: "text" | "12" | "=B1*2" }; dims: { c: columns, r: rows }. Returns { A1: { v } or { err } }. */
export function calc(raws, dims) {
  if (!dims || !Number.isInteger(dims.c) || dims.c < 1 || dims.c > 12 || !Number.isInteger(dims.r) || dims.r < 1 || dims.r > 30) throw new Error('Sheet dimensions must be within 12 columns and 30 rows.');
  if (!raws || typeof raws !== 'object' || Array.isArray(raws)) throw new Error('Cells must be an object.');
  for (const [key, value] of Object.entries(raws)) {
    if (!/^[A-L](?:[1-9]|[12][0-9]|30)$/.test(key) || key.charCodeAt(0)-65 >= dims.c || Number(key.slice(1)) > dims.r || typeof value !== 'string' || value.length > 256) throw new Error('Invalid cell or contents: ' + key);
  }
  var ctx = makeCtx(raws, dims), out = {};
  for (var r = 1; r <= dims.r; r++) for (var c = 0; c < dims.c; c++) {
    var k = colName(c) + r;
    try { out[k] = { v: ctx.get(c, r) }; } catch (e) { if (!e.code) throw e; out[k] = { err: e.code }; }
  }
  return out;
}
