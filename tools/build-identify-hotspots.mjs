import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const packageFile = (name, file) => new URL('node_modules/@haxtheweb/' + name + '/' + file, root);
const icons = {};
for (const [set, names, pkg] of [
  ['hax', ['head-question'], 'hax-iconset'],
  ['image', ['photo-size-select-large', 'center-focus-strong'], 'simple-icon'],
  ['icons', ['info-outline', 'check', 'check-box', 'close', 'expand-less', 'expand-more', 'flag', 'error-outline', 'visibility'], 'simple-icon'],
]) {
  icons[set] = Object.fromEntries(names.map(name => [name, 'data:image/svg+xml;base64,' +
    readFileSync(packageFile(pkg, 'lib/svgs/' + set + '/' + name + '.svg')).toString('base64')]));
}
// Self-contained English/Latin-script pilot; use system fallback for characters outside these subsets.
// DDD recognises predeclared font faces and won't request external stylesheets.
const fonts = ['roboto', 'roboto-slab', 'roboto-condensed'].map(family => {
  const folder = 'lib/fonts/' + family + '/';
  const css = readFileSync(packageFile('d-d-d', folder + family + '.css'), 'utf8');
  return [...css.matchAll(/@font-face\s*\{[^}]*\}/g)].map(m => m[0])
    .filter(face => /-latin(?:-ext)?-wght-/.test(face))
    .map(face => face.replace(/url\(\.\/([^)]*)\)/g, (_, file) =>
      'url(data:font/woff2;base64,' + readFileSync(packageFile('d-d-d', folder + file)).toString('base64') + ')')).join('\n');
}).join('\n');
const licenses = ['roboto', 'roboto-slab', 'roboto-condensed'].map(family =>
  readFileSync(packageFile('d-d-d', 'lib/fonts/' + family + '/LICENSE'), 'utf8')).join('\n');
const haxLicense = readFileSync(packageFile('identify-hotspots', 'LICENSE'), 'utf8');
const out = await build({
  entryPoints: [new URL('src/identify-hotspots/widget.js', root).pathname],
  bundle: true, minify: true, format: 'esm', write: false, target: 'es2022', legalComments: 'inline',
  define: { __WP_EXAMPLE__: JSON.stringify('data:image/svg+xml;base64,' + readFileSync(new URL('examples/open-switches.svg', root)).toString('base64')), __WP_READING_ICONS__: JSON.stringify(icons), 'import.meta.url': JSON.stringify('https://offline.invalid/identify-hotspots/widget.js') },
});
const script = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; media-src data: blob:; base-uri 'none'; form-action 'none'">
<!-- HAX Identify Hotspots (Apache-2.0) and fonts (OFL):
${(haxLicense + '\n' + licenses).replace(/-->/g, '-- >')}
-->
<style data-haxcms-ssr>${fonts}</style>
<style>body{font:16px system-ui;margin:12px;color:#1d2737}identify-hotspots{display:block;max-width:100%}</style>
</head><body><main></main>
<script type="application/json" id="identify-hotspots-config">__WP_IDENTIFY_HOTSPOTS_CONFIG__</script>
<script type="module">${script}</script></body></html>`;
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/identify-hotspots.html', root), html);
console.log('dist/identify-hotspots.html: ' + Math.round(Buffer.byteLength(html) / 1024) + ' KB (optional)');
