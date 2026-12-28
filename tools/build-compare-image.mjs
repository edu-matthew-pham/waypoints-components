import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const license = readFileSync(new URL('node_modules/@haxtheweb/a11y-compare-image/LICENSE', root), 'utf8');
const example = name => 'data:image/svg+xml;base64,' + readFileSync(new URL('examples/' + name + '.svg', root)).toString('base64');
const out = await build({
  entryPoints: [new URL('src/compare-image/widget.js', root).pathname],
  bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', legalComments: 'inline',
  define: { __WP_EXAMPLES__: JSON.stringify({ before: example('storm-before'), after: example('storm-after') }), 'import.meta.url': JSON.stringify('https://offline.invalid/compare-image/widget.js') },
});
const script = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Image comparison</title><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<!-- HAX a11y-compare-image (Apache-2.0):
${license.replace(/-->/g, '-- >')}
-->
<style>body{margin:8px;font:16px system-ui;color:#162c38;background:white}main{max-width:100%}h2{font-size:1.2rem;margin:.5em 0}.image-descriptions{line-height:1.5;font-size:.9rem;overflow-wrap:anywhere}a11y-compare-image{display:block;max-width:100%}</style></head>
<body><main></main><script type="application/json" id="compare-config">__WP_COMPARE_CONFIG__</script><script>${script}</script></body></html>`;
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/compare-image.html', root), html);
console.log('dist/compare-image.html: '+Buffer.byteLength(html)+' bytes');
