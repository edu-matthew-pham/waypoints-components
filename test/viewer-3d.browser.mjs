// The 3D viewer: choosing by pointer, keyboard and message, a .glb file with a texture, files that can't be shown, and no WebGL.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startingSettings, componentPage } from '../src/contract.js';
const root = new URL('../', import.meta.url), read = file => readFile(new URL(file, root), 'utf8');
const face = JSON.parse(await read('catalog.json')).components.find(c => c.id === 'viewer-3d').interface, page = await read(face.file);

// A small .glb of our own: two boxes named Base and Upright, the first with a 1-pixel picture on it
function glb(change = g => g) {
  const p = [], n = [], uv = [], index = [];
  for (const [axis, side] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
    const at = p.length / 3, [u, v] = [0, 1, 2].filter(a => a !== axis);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0]; c[axis] = side / 2; c[u] = a / 2; c[v] = b / 2; p.push(...c); const f = [0, 0, 0]; f[axis] = side; n.push(...f); uv.push((a + 1) / 2, (b + 1) / 2); }
    const flip = (side > 0) === (axis !== 1);
    index.push(...(flip ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => at + i));
  }
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const pad = (b, with_ = 0) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, with_)]);
  const chunks = [new Float32Array(p), new Float32Array(n), new Float32Array(uv), new Uint16Array(index), png].map(a => pad(Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  let at = 0;
  const bufferViews = chunks.map(c => { const v = { buffer: 0, byteOffset: at, byteLength: c.length }; at += c.length; return v; });
  const json = change({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0, 1] }],
    nodes: [{ name: 'Base plate', mesh: 0, scale: [2, 0.3, 2] }, { name: 'Upright', mesh: 1, scale: [2, 1.5, 0.3], translation: [0, 0.9, -0.8] }],
    meshes: [0, 1].map(material => ({ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material }] })),
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }, { pbrMetallicRoughness: { baseColorFactor: [0.9, 0.4, 0.1, 1] } }],
    textures: [{ source: 0 }], images: [{ bufferView: 4, mimeType: 'image/png' }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 24, type: 'VEC3', min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] }, { bufferView: 1, componentType: 5126, count: 24, type: 'VEC3' }, { bufferView: 2, componentType: 5126, count: 24, type: 'VEC2' }, { bufferView: 3, componentType: 5123, count: 36, type: 'SCALAR' }],
    buffers: [{ byteLength: at }], bufferViews });
  const chunk = (b, type) => { const head = Buffer.alloc(8); head.writeUInt32LE(b.length); head.writeUInt32LE(type, 4); return Buffer.concat([head, b]); };
  const body = Buffer.concat([chunk(pad(Buffer.from(JSON.stringify(json)), 32), 0x4e4f534a), chunk(Buffer.concat(chunks), 0x004e4942)]), head = Buffer.alloc(12);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + body.length, 8);
  return 'data:model/gltf-binary;base64,' + Buffer.concat([head, body]).toString('base64');
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(settings, { width = 480, touch = false, noGL = false } = {}) {
  const p = await browser.newPage({ viewport: { width: 700, height: 600 }, hasTouch: touch });
  Object.assign(p, { errors: [], outside: [] });
  p.on('pageerror', e => p.errors.push(e.message)); p.on('request', r => { if (/^https?:/.test(r.url())) p.outside.push(r.url()); });
  p.on('console', m => { if (m.type() === 'error' && /Content Security|Refused/.test(m.text())) p.errors.push(m.text()); });
  await p.setContent(`<style>body{margin:0}</style><iframe sandbox="allow-scripts" title="Model" style="border:0;width:${width}px;height:460px"></iframe>`);
  let html = componentPage(face, page, { ...startingSettings(face), ...settings });
  if (noGL) html = html.replace('<main>', '<script>HTMLCanvasElement.prototype.getContext=()=>null</script><main>');
  await p.evaluate(html => { window.reports = []; const f = document.querySelector('iframe'); addEventListener('message', e => { if (e.source === f.contentWindow) reports.push(e.data); }); f.srcdoc = html; }, html);
  await p.waitForFunction(() => reports.some(r => r.name === 'view'), null, { timeout: 20000 });
  p.view = p.frameLocator('iframe');
  p.tell = (name, value) => p.locator('iframe').evaluate((f, m) => f.contentWindow.postMessage(m, '*'), { name, value });
  p.latest = name => p.evaluate(n => reports.filter(r => r.name === n).at(-1)?.value, name);
  p.until = (name, value) => p.waitForFunction(([n, v]) => reports.filter(r => r.name === n).at(-1)?.value === v, [name, value], { timeout: 5000 });
  p.shot = async () => { await p.waitForTimeout(250); return (await p.view.locator('canvas').screenshot()).toString('base64'); };
  return p;
}
const done = async p => { assert.deepEqual(p.errors, []); assert.deepEqual(p.outside, []); await p.close(); };
try {
  for (const [width, touch] of [[480, false], [320, true]]) {
    const p = await open({}, { width, touch }), canvas = p.view.locator('canvas'), b = await canvas.boundingBox();
    await p.view.getByRole('button', { name: 'Front' }).click(); await p.until('view', 'front');
    await p.waitForTimeout(200);
    const press = position => (touch ? canvas.tap({ position }) : canvas.click({ position }));
    await press({ x: b.width / 2, y: b.height * 0.3 }); await p.until('part', 'Back');
    await p.view.getByText('Back: Holds you up').waitFor();
    await press({ x: 5, y: 5 }); await p.until('part', '');
    await p.view.locator('select').selectOption('Front left leg'); await p.until('part', 'Front left leg');
    const before = await p.shot();
    await canvas.press('ArrowLeft'); const turned = await p.shot(); assert.notEqual(turned, before);
    await canvas.press('+'); assert.notEqual(await p.shot(), turned);
    await p.tell('set_view', 'front'); await p.tell('choose_part', ''); await p.until('part', ''); const plain = await p.shot();
    await p.tell('colour_part', 'back: green'); const green = await p.shot(); assert.notEqual(green, plain);
    await p.tell('hide_part', 'Back'); const hidden = await p.shot(); assert.notEqual(hidden, green);
    await press({ x: b.width / 2, y: b.height * 0.3 }); await p.waitForTimeout(100); assert.equal(await p.latest('part'), '', 'a hidden part can’t be clicked');
    await p.tell('show_part', 'Back'); assert.equal(await p.shot(), green);
    for (const [name, value] of [['choose_part', 'Wheel'], ['set_view', 'inside'], ['colour_part', 'Back = wobble'], ['hide_part', 5]]) await p.tell(name, value);
    assert.equal(await p.shot(), green); assert.equal(await p.latest('part'), '');
    assert.ok(await p.view.locator('.bar').evaluate(e => e.scrollWidth <= e.clientWidth));
    await done(p); console.log(`3D viewer: ${touch ? 'touch' : 'pointer'}, keyboard and messages at ${width}px`);
  }
  let p = await open({ model: glb() });
  assert.deepEqual(await p.view.locator('option').allTextContents(), ['Choose a part', 'Base plate', 'Upright']);
  await p.tell('set_view', 'top'); await p.until('view', 'top'); await p.waitForTimeout(200);
  const b = await p.view.locator('canvas').boundingBox();
  await p.view.locator('canvas').click({ position: { x: b.width / 2, y: b.height * 0.55 } }); await p.until('part', 'Base plate');
  const seen = await p.shot(); await p.tell('colour_part', 'Upright = blue'); assert.notEqual(await p.shot(), seen);
  await done(p);
  for (const [model, says] of [
    ['data:model/gltf-binary;base64,' + Buffer.from('not a model').toString('base64'), /isn’t a \.glb file/],
    [glb(g => ({ ...g, extensionsUsed: ['KHR_draco_mesh_compression'], extensionsRequired: ['KHR_draco_mesh_compression'], meshes: g.meshes.map(m => ({ primitives: m.primitives.map(q => ({ ...q, extensions: { KHR_draco_mesh_compression: { bufferView: 0, attributes: { POSITION: 0 } } } })) })) })), /without compression/],
    [glb(g => ({ ...g, buffers: [{ byteLength: g.buffers[0].byteLength, uri: 'https://example.com/a.bin' }] })), /can’t be opened/],
  ]) { p = await open({ model }); await p.view.getByText(says).waitFor(); assert.deepEqual(p.outside, []); await p.close(); }
  p = await open({ parts: [] }); await p.view.getByText(/nothing to show/).waitFor(); await done(p);
  p = await open({ spin: true }); const first = await p.shot(); await p.waitForTimeout(400); assert.notEqual(await p.shot(), first);
  await p.view.locator('canvas').click({ position: { x: 3, y: 3 } }); const still = await p.shot(); await p.waitForTimeout(300); assert.equal(await p.shot(), still); await done(p);
  p = await open({}, { noGL: true }); await p.view.getByText(/can’t show 3D/).waitFor();
  await p.view.locator('select').selectOption('Seat'); await p.until('part', 'Seat'); assert.ok(await p.view.getByRole('button', { name: 'Front' }).isDisabled()); await done(p);
  console.log('3D viewer: a .glb with a texture, files that can’t be shown, spinning, and no WebGL');
} finally { await browser.close(); }
