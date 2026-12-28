// wp-viewer-3d: a 3D model people can turn, zoom and choose parts of. The model is a .glb file, or is made from simple
// shapes. Uses Three.js (MIT). Its files never come from the network: a .glb is a data: URL given by the host.
import {
  AmbientLight, Box3, Box3Helper, BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group, Mesh,
  MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Raycaster, Scene, Sphere, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createParts, readPartColour, readView, sameName, VIEWS } from './viewer-3d-model.js';

const SHAPE = {
  box: () => new BoxGeometry(1, 1, 1),
  ball: () => new SphereGeometry(0.5, 40, 24),
  cylinder: () => new CylinderGeometry(0.5, 0.5, 1, 40),
  cone: () => new ConeGeometry(0.5, 1, 40),
};
const RAD = Math.PI / 180;

function readGlb(src) {
  const m = /^data:[^,]*;base64,([A-Za-z0-9+/=]+)$/.exec(src);
  if (!m) throw new Error('This 3D file can’t be read.');
  const bytes = Uint8Array.from(atob(m[1]), c => c.charCodeAt(0));
  if (String.fromCharCode(...bytes.slice(0, 4)) !== 'glTF') throw new Error('This isn’t a .glb file. In your 3D program, export the model as GLB.');
  return bytes.buffer;
}
async function loadFile(src) {
  const buffer = readGlb(src);
  try { return (await new GLTFLoader().parseAsync(buffer, '')).scene; }
  catch (error) {
    throw new Error(/draco|meshopt|ktx2|basisu/i.test(error?.message ?? '')
      ? 'This 3D file is compressed in a way that isn’t supported. Export it again without compression.'
      : 'This 3D file can’t be opened. Export it again as one GLB file.');
  }
}

export function registerViewer3d() {
  if (customElements.get('wp-viewer-3d')) return;
  customElements.define('wp-viewer-3d', class extends HTMLElement {
    #config = null; #parts = []; #chosen = ''; #view = 'start'; #ready = false; #turn = 0; #three = null; #root;
    constructor() {
      super();
      this.#root = this.attachShadow({ mode: 'open' });
      this.#root.innerHTML = `<style>
        :host{display:block;height:100%;min-height:220px;font:15px system-ui;color:#172235}*{box-sizing:border-box}
        .viewer{height:100%;display:flex;flex-direction:column;border:1px solid #cad2df;border-radius:10px;overflow:hidden;background:#fff}
        .stage{flex:1;min-height:0;position:relative;background:var(--back,#eef3f9)}
        canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;outline-offset:-3px}canvas:active{cursor:grabbing}
        canvas:focus-visible,button:focus-visible,select:focus-visible{outline:3px solid #2563eb}
        .note{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:16px;margin:0}
        .bar{display:flex;flex-wrap:wrap;gap:6px;padding:8px;border-top:1px solid #dce3eb}
        button,select{font:inherit;color:inherit;min-height:40px;border:1px solid #94a3b8;border-radius:6px;background:#fff;padding:4px 10px}button{cursor:pointer}
        select{flex:1 1 130px;min-width:0}.about{margin:0;padding:0 10px 10px;line-height:1.4;overflow-wrap:anywhere;max-height:35%;overflow-y:auto}.about:empty{display:none}
        [hidden]{display:none!important}
      </style><div class="viewer"><div class="stage"><canvas tabindex="0" role="img"></canvas><p class="note" role="status"></p></div>
      <div class="bar"><select aria-label="Choose a part"></select><span class="views"></span></div><p class="about" role="status"></p></div>`;
      const views = this.#el('.views');
      views.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
      for (const [name, words] of [['front', 'Front'], ['right', 'Side'], ['top', 'Top'], ['start', 'Reset']]) {
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = words; button.dataset.view = name;
        button.addEventListener('click', () => this.setView(name));
        views.append(button);
      }
      this.#el('select').addEventListener('change', event => this.choose(event.target.value));
    }
    #el(selector) { return this.#root.querySelector(selector); }
    get state() { return { ready: this.#ready, part: this.#chosen, view: this.#view, parts: this.#parts.map(({ name, about, object }) => ({ name, about, shown: object ? object.visible : true })) }; }

    // { title, model (a .glb as a data: URL) or parts, spin, controls, background }
    async configure(config) {
      this.#stop();
      this.#config = config; this.#ready = false; this.#chosen = ''; this.#view = 'start'; this.#parts = [];
      const canvas = this.#el('canvas');
      canvas.setAttribute('aria-label', `${config.title || '3D model'}. Use the arrow keys to turn it, and plus or minus to zoom.`);
      this.#el('.stage').style.setProperty('--back', config.background || '#eef3f9');
      this.#el('.bar').hidden = config.controls === false;
      this.#say('Loading the model…');
      try {
        const made = config.model ? null : createParts(config.parts);
        if (made) this.#parts = made.map(({ name, about }) => ({ name, about, object: null }));
        const model = made ? this.#build(made) : await loadFile(config.model);
        if (this.#config !== config) return;
        if (!made) this.#parts = this.#named(model);
        this.#fill();
        this.#start(model);
        this.#ready = true;
        if (this.#three) this.#say('');
      } catch (error) {
        if (this.#config !== config) return;
        this.#stop(); this.#say(error.message);
      }
      this.#send('part-change'); this.#send('view-change');
    }
    #say(words) { const note = this.#el('.note'); note.textContent = words; note.hidden = !words; this.#el('canvas').hidden = !!words; }
    #send(type) { this.dispatchEvent(new CustomEvent(type, { detail: this.state, bubbles: true, composed: true })); }

    #build(parts) {
      const model = new Group();
      parts.forEach((part, i) => {
        const mesh = new Mesh(SHAPE[part.shape](), new MeshStandardMaterial({ color: part.colour, roughness: 0.65 }));
        mesh.scale.set(...part.size); mesh.position.set(...part.at);
        mesh.rotation.set(0, part.turn * RAD, -part.tilt * RAD, 'YXZ');
        this.#parts[i].object = mesh;
        model.add(mesh);
      });
      return model;
    }
    // A file's parts are the objects its maker named
    #named(model) {
      const found = [];
      model.traverse(object => {
        if (!object.isMesh) return;
        let top = object;
        while (top.parent && top.parent !== model && !top.userData.name) top = top.parent;
        const name = top.userData.name || object.name || 'Model';
        if (!found.some(p => p.object === top)) found.push({ name, about: '', object: top });
      });
      const used = new Set();
      for (const part of found) { let name = part.name; for (let n = 2; used.has(name.toLowerCase()); n++) name = `${part.name} ${n}`; part.name = name; used.add(name.toLowerCase()); }
      return found;
    }
    #fill() {
      const select = this.#el('select');
      select.replaceChildren(...['', ...this.#parts.map(p => p.name)].map(name => new Option(name || 'Choose a part', name)));
      select.hidden = !this.#parts.length;
    }

    #start(model) {
      const canvas = this.#el('canvas'), stage = this.#el('.stage');
      let renderer;
      try { renderer = new WebGLRenderer({ canvas: this.#freshCanvas(canvas), antialias: true, alpha: true }); }
      catch { this.#say('This device can’t show 3D. You can still choose a part below.'); for (const b of this.#root.querySelectorAll('[data-view]')) b.disabled = true; return; }
      for (const b of this.#root.querySelectorAll('[data-view]')) b.disabled = false;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      const scene = new Scene(), room = new PMREMGenerator(renderer);
      const surroundings = room.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = surroundings.texture; scene.environmentIntensity = 0.45;
      room.dispose();
      const sun = new DirectionalLight(0xffffff, 1.5);
      scene.add(model, new AmbientLight(0xffffff, 0.2), sun, sun.target);
      model.updateMatrixWorld(true);
      const around = new Box3().setFromObject(model);
      if (around.isEmpty()) throw new Error('There’s nothing to show in this model yet.');
      const ball = around.getBoundingSphere(new Sphere());
      const size = ball.radius || 1;
      sun.position.copy(ball.center).add(new Vector3(2, 4, 3).multiplyScalar(size)); sun.target.position.copy(ball.center);
      const camera = new PerspectiveCamera(35, 1, size / 100, size * 100);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enablePan = false; controls.minDistance = size * 1.2; controls.maxDistance = size * 12;
      controls.enableZoom = false; // the wheel scrolls the page until someone is using the model
      renderer.domElement.style.touchAction = 'pan-y';
      const outline = new Box3Helper(new Box3(), new Color('#111827'));
      outline.visible = false; scene.add(outline);
      const three = this.#three = { renderer, scene, camera, controls, model, outline, ball, surroundings, observer: null };
      controls.addEventListener('change', () => this.#draw());
      this.#listen(renderer.domElement);
      three.observer = new ResizeObserver(() => {
        const w = stage.clientWidth, h = stage.clientHeight;
        if (!w || !h) return;
        const first = !three.sized; three.sized = true;
        renderer.setSize(w, h, false);
        camera.aspect = w / h; camera.updateProjectionMatrix();
        if (first) this.#look(this.#view); else this.#draw();
      });
      three.observer.observe(stage);
      this.#spin();
    }
    // A canvas keeps its old WebGL context, so each model gets a new one
    #freshCanvas(old) { const canvas = old.cloneNode(false); canvas.hidden = false; old.replaceWith(canvas); return canvas; }
    #listen(canvas) {
      const { controls } = this.#three;
      let down = null;
      canvas.addEventListener('pointerdown', event => { controls.enableZoom = true; down = [event.clientX, event.clientY]; this.#rest(); });
      canvas.addEventListener('focus', () => { controls.enableZoom = true; });
      canvas.addEventListener('blur', () => { controls.enableZoom = false; });
      canvas.addEventListener('pointercancel', () => { down = null; });
      canvas.addEventListener('pointerup', event => {
        if (!down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 6) return;
        down = null;
        const box = canvas.getBoundingClientRect();
        this.choose(this.#partAt((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2));
      });
      canvas.addEventListener('keydown', event => {
        const turn = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 15], ArrowDown: [0, -15] }[event.key];
        const zoom = { '+': 0.85, '=': 0.85, '-': 1.18 }[event.key];
        if (!turn && !zoom) return;
        event.preventDefault(); this.#rest();
        const { camera, ball } = this.#three, from = camera.position.clone().sub(ball.center);
        const far = Math.max(controls.minDistance, Math.min(controls.maxDistance, from.length() * (zoom ?? 1)));
        const round = Math.atan2(from.x, from.z) + (turn?.[0] ?? 0) * RAD;
        const up = Math.max(-1.55, Math.min(1.55, Math.asin(from.y / from.length()) + (turn?.[1] ?? 0) * RAD));
        camera.position.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(far).add(ball.center);
        controls.update(); this.#draw();
      });
    }
    #partAt(x, y) {
      const { camera, model } = this.#three, ray = new Raycaster();
      ray.setFromCamera(new Vector2(x, y), camera);
      const shown = object => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; };
      const hit = ray.intersectObject(model, true).find(h => shown(h.object));
      for (let o = hit?.object; o; o = o.parent) { const part = this.#parts.find(p => p.object === o); if (part) return part.name; }
      return '';
    }
    #look(view) {
      const { camera, controls, ball } = this.#three;
      const half = Math.min(camera.fov * RAD / 2, Math.atan(Math.tan(camera.fov * RAD / 2) * camera.aspect));
      camera.position.set(...VIEWS[view]).setLength(ball.radius / Math.sin(half) * 1.05 || 1).add(ball.center);
      controls.maxDistance = Math.max(ball.radius * 12, camera.position.distanceTo(ball.center) * 2);
      controls.target.copy(ball.center); controls.update(); this.#draw();
    }
    #draw() {
      const three = this.#three;
      if (!three?.sized || three.asked) return;
      three.asked = requestAnimationFrame(() => {
        three.asked = 0;
        const part = this.#parts.find(p => p.name === this.#chosen);
        three.outline.visible = !!part?.object?.visible;
        if (three.outline.visible) three.outline.box.setFromObject(part.object).expandByScalar(three.ball.radius * 0.01);
        three.renderer.render(three.scene, three.camera);
      });
    }
    #spin() {
      if (!this.#config.spin || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const { controls } = this.#three;
      controls.autoRotate = true;
      let last = performance.now();
      const step = now => {
        controls.update((now - last) / 1000); this.#draw(); // changed here, drawn in the next frame
        last = now;
        this.#turn = requestAnimationFrame(step);
      };
      this.#turn = requestAnimationFrame(step);
    }
    // Someone is using it, so it stops turning by itself
    #rest() { cancelAnimationFrame(this.#turn); if (this.#three) this.#three.controls.autoRotate = false; }

    #find(name) { return this.#parts.find(p => sameName(p.name, name)); }
    choose(name) {
      const part = this.#find(name);
      if (!part && String(name).trim()) return false;
      this.#chosen = part?.name ?? '';
      this.#el('select').value = this.#chosen;
      this.#el('.about').textContent = part ? (part.about ? `${part.name}: ${part.about}` : part.name) : '';
      this.#draw(); this.#send('part-change');
      return true;
    }
    setView(name) {
      const view = readView(name);
      if (!view || !this.#ready) return false;
      this.#rest(); this.#view = view;
      if (this.#three?.sized) this.#look(view);
      this.#send('view-change');
      return true;
    }
    colourPart(text) {
      const change = readPartColour(text), part = change && this.#find(change.name);
      if (!part?.object) return false;
      part.object.traverse(mesh => {
        if (!mesh.isMesh) return;
        const paint = m => { const own = m.clone(); own.color?.set(change.colour); return own; }; // parts of a file can share a material
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(paint) : paint(mesh.material);
      });
      this.#draw();
      return true;
    }
    showPart(name, shown = true) {
      const part = this.#find(name);
      if (!part?.object) return false;
      part.object.visible = shown; this.#draw();
      return true;
    }
    #stop() {
      this.#rest();
      const three = this.#three;
      if (!three) return;
      this.#three = null;
      cancelAnimationFrame(three.asked); three.observer.disconnect(); three.controls.dispose();
      three.model.traverse(mesh => { mesh.geometry?.dispose(); for (const m of [mesh.material].flat()) { m?.map?.dispose(); m?.dispose(); } });
      three.outline.dispose(); three.surroundings.dispose(); three.renderer.dispose(); three.renderer.forceContextLoss();
    }
    disconnectedCallback() { this.#stop(); }
  });
}
