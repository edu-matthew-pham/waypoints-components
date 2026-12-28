// The parts of a 3D model made from settings, and the names of its views. Pure (no DOM, no WebGL).
import { readColour } from './contract.js';

export const SHAPES = ['box', 'ball', 'cylinder', 'cone'];
// where the camera is, looking at the middle: [left to right, up, front to back]
export const VIEWS = { start: [0.75, 0.6, 1], front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, 0.0001] };
export const readView = text => { const name = String(text).trim().toLowerCase(); return Object.hasOwn(VIEWS, name) ? name : null; };

// `Seat = red` or `Seat: #dc2626` → { name, colour }
export function readPartColour(text) {
  const m = /^\s*(.+?)\s*[=:]\s*([^=:]+)$/.exec(String(text)), colour = m && readColour(m[2]);
  return colour ? { name: m[1], colour } : null;
}
export const sameName = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

export function createParts(rows) {
  if (!Array.isArray(rows) || rows.length > 60) throw new Error('A model can have up to 60 parts.');
  const seen = [];
  return rows.map(raw => {
    const number = (key, fallback) => { const v = raw[key] ?? fallback; if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${raw.name}: ${key} needs a number.`); return v; };
    const name = String(raw.name ?? '').trim();
    if (!name || seen.some(n => sameName(n, name))) throw new Error('Every part needs a name of its own.');
    seen.push(name);
    if (!SHAPES.includes(raw.shape)) throw new Error(`${name}: use box, ball, cylinder or cone.`);
    const size = ['width', 'height', 'depth'].map(k => { const v = number(k, 1); if (v <= 0) throw new Error(`${name}: ${k} must be more than 0.`); return v; });
    // `up` is the height of its underside, before any tilt, so 0 stands it on the ground
    return { name, shape: raw.shape, size, at: [number('across', 0), number('up', 0) + size[1] / 2, number('forward', 0)],
      turn: number('turn', 0), tilt: number('tilt', 0), colour: readColour(raw.colour ?? 'blue') ?? '#2563eb', about: String(raw.about ?? '') };
  });
}
