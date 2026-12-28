import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const license = readFileSync(new URL('node_modules/three/LICENSE', root), 'utf8');
const result = await build({ entryPoints: [new URL('src/viewer-3d-embed.js', root).pathname], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', legalComments: 'none' });
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
// A .glb's own textures are unpacked to blob: addresses; nothing else can be loaded
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>3D viewer</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'">
<!-- Three.js (MIT):
${license.replace(/-->/g, '-- >')}
-->
<style>body{margin:0;font:16px system-ui}main{height:100vh}</style></head><body><main></main><script type="application/json" id="viewer-3d-config">__WP_VIEWER_3D_CONFIG__</script><script>${script}</script></body></html>`;
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/viewer-3d.html', root), html);
console.log('dist/viewer-3d.html: ' + Math.round(Buffer.byteLength(html) / 1024) + ' KB (optional)');
