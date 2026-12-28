// Each component against its own catalogue entry: what it sends at the start, the types, and every action's example.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startingSettings, componentPage } from '../src/contract.js';
const root = new URL('../', import.meta.url);
const { components } = JSON.parse(await readFile(new URL('catalog.json', root), 'utf8'));
// What each action is answered with, where that isn't everything the component sends
const REPLIES = {
  'reading-analysis': { retry: [], question: [] }, 'image-dropzone': { retry: [] }, 'identify-hotspots': { retry: [] }, 'text-identification': { retry: [] },
  'viewer-3d': { choose_part: ['part'], set_view: ['view'], colour_part: [], hide_part: [], show_part: [] },
};
const EXPECT = {
  'linear-graph': { set_slope: r => assert.deepEqual(r, { slope: 2, intercept: -2 }), set_intercept: r => assert.equal(r.intercept, -2) },
  'sheet-grid': { set_cell: (r, start) => { assert.deepEqual(start, { answer: 98, answer_text: '98', errors: 0 }); assert.equal(r.answer, 170); }, reset: r => assert.equal(r.answer, 98) },
  'compare-image': { set_position: r => assert.equal(r.position, 100) },
  'viewer-3d': { choose_part: r => assert.equal(r.part, 'Seat'), set_view: r => assert.equal(r.view, 'front') },
};
const CHECK = {
  'reading-analysis': async f => { await f.locator('.reading .ra-t').filter({ hasText: 'A drip system' }).press('Enter'); await f.locator('simple-toolbar-button#check button').press('Enter'); },
  'image-dropzone': async f => {
    for (const [label, zone] of [['Effort', 'Left arrow'], ['Pivot', 'Triangle support'], ['Load', 'Right block']]) { await f.locator('button.dz-label').filter({ hasText: label }).press('Enter'); await f.locator('button.dz-zone').filter({ hasText: zone }).press('Enter'); }
    await f.locator('simple-toolbar-button#check button').press('Enter');
  },
  'identify-hotspots': async f => { const s = f.locator('#stage'); await s.locator('img').evaluate(i => i.decode()); for (const [x, y] of [[0.26, 0.26], [0.74, 0.73]]) { const b = await s.boundingBox(); await s.click({ position: { x: b.width * x, y: b.height * y } }); } },
  'text-identification': async f => { for (const b of await f.getByRole('button', { name: 'score', exact: true }).all()) await b.press('Enter'); await f.getByRole('button', { name: 'Check answer' }).click(); },
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const { id, interface: face } of components.filter(c => c.interface)) {
    const p = await browser.newPage(), errors = [], requests = [];
    p.on('pageerror', e => errors.push(e.message)); p.on('request', r => requests.push(r.url()));
    const { width, height } = face.size;
    await p.setContent(`<iframe sandbox="allow-scripts" title="Component" style="border:0;width:${width}px;height:${height}px"></iframe>`);
    const html = componentPage(face, await readFile(new URL(face.file, root), 'utf8'), startingSettings(face));
    await p.evaluate(html => { window.reports = []; const f = document.querySelector('iframe'); addEventListener('message', e => { if (e.source === f.contentWindow) reports.push(e.data); }); f.srcdoc = html; }, html);
    const frame = p.frames()[1] ?? await p.waitForEvent('frameattached');
    const sent = async (list, what) => {
      if (list.length) await p.waitForFunction(n => reports.some(r => r.name === n), list.at(-1), { timeout: 20000 });
      else await p.waitForTimeout(150);
      const got = await p.evaluate(() => reports.splice(0));
      assert.deepEqual([...new Set(got.map(r => r.name))], list, `${id} ${what}`);
      for (const r of got) assert.equal(typeof r.value, face.sends.find(s => s.name === r.name).type, `${id} ${r.name}`);
      return Object.fromEntries(got.map(r => [r.name, r.value]));
    };
    const names = face.sends.map(s => s.name);
    const start = await sent(face.sends.filter(s => s.atStart).map(s => s.name), 'at the start');
    await p.frameLocator('iframe').locator('main > *').first().waitFor();
    assert.equal(await p.frameLocator('iframe').locator('main > [role=alert]').count(), 0, id);
    for (const a of face.actions) {
      await p.locator('iframe').evaluate((f, m) => f.contentWindow.postMessage(m, '*'), { name: a.name, value: a.example });
      const after = await sent(REPLIES[id]?.[a.name] ?? names, 'after ' + a.name);
      EXPECT[id]?.[a.name]?.(after, start);
    }
    // the ones that only speak when an answer is checked
    if (CHECK[id]) { await CHECK[id](p.frameLocator('iframe')); assert.deepEqual(await sent(names, 'after a check'), { attempts: 1, correct: true, result: 'Correct' }); }
    const over = await frame.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }));
    assert.ok(over.x <= 0, `${id} fits its starting width`);
    console.log(`${id}: sends ${names.join(', ')}; actions ${face.actions.map(a => a.name).join(', ')}; height over by ${Math.max(0, over.y)}`);
    if (process.env.SHOTS) await p.locator('iframe').screenshot({ path: `${process.env.SHOTS}/${id}.png` });
    assert.deepEqual(errors, []); assert.deepEqual(requests.filter(r => /^https?:/.test(r)), []);
    await p.close();
  }
} finally { await browser.close(); }
