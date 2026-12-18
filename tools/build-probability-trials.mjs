import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const result = await build({ entryPoints: [new URL('src/probability-trials-embed.js', root).pathname], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022' });
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Probability trials</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'"><style>body{margin:8px;font:16px system-ui}main{max-width:100%}</style></head><body><main></main><script type="application/json" id="probability-config">__WP_PROBABILITY_CONFIG__</script><script>${script}</script></body></html>`;
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/probability-trials.html', root), html);
console.log('dist/probability-trials.html: '+ Buffer.byteLength(html)+' bytes');
