// A picker's settings (catalog.json › interface) are flat, with a row for each item, so a form or a line of event text can
// write them. These turn them into what each component already takes. A configuration in the older shape goes through
// unchanged, so pages made for earlier releases still work. Pure (no DOM).
const clamp = (v, least, most) => Math.max(least, Math.min(most, v));

// `Paint | 3 | =B1*2`, or cells pasted from a spreadsheet, which have tabs between them
export function sheetConfig(raw) {
  if (!Array.isArray(raw.lines)) return raw;
  const rows = raw.lines.map(({ cells }) => cells.split(cells.includes('\t') ? '\t' : '|').map(c => c.trim()));
  const cols = Math.max(...rows.map(r => r.length));
  if (cols > 12) throw new Error('A row can’t have more than 12 cells.');
  const cells = {};
  rows.forEach((row, r) => row.forEach((c, i) => { if (c) cells[String.fromCharCode(65 + i) + (r + 1)] = c; }));
  const inside = key => { const m = /^([A-L])([1-9]\d?)$/.exec(key); return m && m[1].charCodeAt(0) - 65 < cols && Number(m[2]) <= rows.length; };
  const check = key => { if (!inside(key)) throw new Error(`There’s no cell ${key} on this sheet.`); return key; };
  const editable = [];
  for (const part of raw.change.toUpperCase().split(/[\s,;]+/).filter(Boolean)) {
    const [from, to = from] = part.split(':').map(check);
    const across = [from.charCodeAt(0), to.charCodeAt(0)].sort((a, b) => a - b), down = [Number(from.slice(1)), Number(to.slice(1))].sort((a, b) => a - b);
    for (let c = across[0]; c <= across[1]; c++) for (let r = down[0]; r <= down[1]; r++) editable.push(String.fromCharCode(c) + r);
  }
  return { cols, rows: rows.length, cells, editable: [...new Set(editable)], answer: check(raw.answer.trim().toUpperCase()) };
}

// `B2 = 6` → ['B2', '6'], for the set_cell action
export function cellChange(text) {
  const m = /^\s*([A-L][1-9]\d?)\s*=\s?([\s\S]*)$/i.exec(String(text));
  return m ? [m[1].toUpperCase(), m[2].trim()] : null;
}

// `[[score|right]] = [[0]]` → parts to choose from, with the plain text between them
export function textConfig(raw) {
  if (typeof raw.passage !== 'string') return raw;
  const parts = [];
  let at = 0;
  for (const m of raw.passage.matchAll(/\[\[([\s\S]+?)\]\](?!\])/g)) {
    if (m.index > at) parts.push({ text: raw.passage.slice(at, m.index) });
    const right = /\|\s*right\s*$/i.test(m[1]);
    parts.push({ text: right ? m[1].replace(/\|\s*right\s*$/i, '') : m[1], selectable: true, correct: right });
    at = m.index + m[0].length;
  }
  if (at < raw.passage.length) parts.push({ text: raw.passage.slice(at) });
  const choices = parts.filter(p => p.selectable);
  if (choices.length < 2) throw new Error('Put [[ ]] around at least two parts people can choose.');
  if (!choices.some(p => p.correct)) throw new Error('Mark a right answer, like [[this|right]].');
  // the component takes up to 500 letters in a part
  const split = parts.flatMap(p => (p.selectable || p.text.length <= 500 ? [p] : p.text.match(/[\s\S]{1,500}/g).map(text => ({ text }))));
  return { question: raw.question, parts: split, style: raw.code ? 'code' : undefined, hint: raw.hint || undefined, explain: raw.explain || undefined };
}

// The sentences of a reading, each with the full stop that keeps it apart from the next. `count` says how many sentences
// a row really has, the way the component will count them.
export function readingConfig(raw, count = () => 1) {
  if (typeof raw.sentences[0] === 'string') return raw;
  const sentences = raw.sentences.map(({ text }) => (/[.!?…][”’"')\]]*$/.test(text) ? text : text + '.'));
  const long = sentences.findIndex(s => count(s) > 1);
  if (long >= 0) throw new Error(`Put one sentence in each row. Row ${long + 1} has more than one.`);
  return { question: raw.question, sentences, answer: raw.sentences.findIndex(s => s.right) };
}

// A box on a picture, in percent, kept on the picture
function box({ x, y, width, height }) {
  const left = clamp(x, 0, 99), top = clamp(y, 0, 99);
  return { x: left, y: top, width: clamp(width, 1, 100 - left), height: clamp(height, 1, 100 - top) };
}
export function labellingConfig(raw, example) {
  if (raw.picture === undefined) return raw;
  return { title: raw.title, question: raw.question, alt: raw.alt, src: raw.picture || example,
    labels: raw.labels.map(l => (l.zone ? { label: l.label, zone: l.zone, ...box(l) } : { label: l.label })) };
}
export function hotspotsConfig(raw, example) {
  if (raw.picture === undefined) return raw;
  return { title: raw.title, question: raw.question, alt: raw.alt, src: raw.picture || example, maxMisses: raw.maxMisses,
    regions: raw.regions.map(r => ({ label: r.label, correct: r.correct, ...box(r) })) };
}
export function comparisonSettings(raw, examples) {
  if (raw.beforeAlt === undefined) return raw;
  return { title: raw.title, description: raw.description, position: raw.position, mode: raw.fade ? 'fade' : 'wipe',
    before: { src: raw.before || examples.before, alt: raw.beforeAlt }, after: { src: raw.after || examples.after, alt: raw.afterAlt } };
}
