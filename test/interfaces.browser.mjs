// Each component against its own catalogue entry: what it sends at the start, the types, and every action's example.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startingSettings, componentPage } from '../src/contract.js';
const root = new URL('../', import.meta.url);
const { components } = JSON.parse(await readFile(new URL('catalog.json', root), 'utf8'));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
try {
  for (const { id, interface: face } of components.filter(c => c.interface)) {
    const p = await browser.newPage(), errors = [], requests = [];
    p.on('pageerror', e => errors.push(e.message)); p.on('request', r => requests.push(r.url()));
    const { width, height } = face.size;
    await p.setContent(`<iframe sandbox="allow-scripts" title="Component" style="border:0;width:${width}px;height:${height}px"></iframe>`);
    const html = componentPage(face, await readFile(new URL(face.file, root), 'utf8'), startingSettings(face));
    await p.evaluate(html => { window.reports = []; const f = document.querySelector('iframe'); addEventListener('message', e => { if (e.source === f.contentWindow) reports.push(e.data); }); f.srcdoc = html; }, html);
    const names = face.sends.map(s => s.name), last = names.at(-1);
    await p.waitForFunction(n => reports.some(r => r.name === n), last);
    const start = await p.evaluate(() => reports.splice(0));
    assert.deepEqual(start.map(r => r.name), face.sends.filter(s => s.atStart).map(s => s.name), id + ' at the start');
    for (const r of start) assert.equal(typeof r.value, face.sends.find(s => s.name === r.name).type, `${id} ${r.name}`);
    for (const a of face.actions) {
      await p.locator('iframe').evaluate((f, m) => f.contentWindow.postMessage(m, '*'), { name: a.name, value: a.example });
      await p.waitForFunction(n => reports.some(r => r.name === n), last);
      const after = await p.evaluate(() => reports.splice(0));
      assert.deepEqual([...new Set(after.map(r => r.name))], names, `${id} after ${a.name}`);
    }
    const frame = p.frames()[1];
    const over = await frame.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }));
    assert.ok(over.x <= 0, `${id} fits its starting width`);
    console.log(`${id}: sends ${names.join(', ')}; actions ${face.actions.map(a => a.name).join(', ')}; height over by ${Math.max(0, over.y)}`);
    if (process.env.SHOTS) await p.locator('iframe').screenshot({ path: `${process.env.SHOTS}/${id}.png` });
    assert.deepEqual(errors, []); assert.deepEqual(requests.filter(r => /^https?:/.test(r)), []);
    await p.close();
  }
} finally { await browser.close(); }
