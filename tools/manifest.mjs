// Refresh manifest.json's hashes and version after a build: node tools/manifest.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
const json = file => JSON.parse(readFileSync(new URL(file, root), 'utf8'));
const hash = file => createHash('sha256').update(readFileSync(new URL(file, root))).digest('hex');
const files = list => Object.fromEntries(list.map(f => [f, hash(f)]));
const assets = [...new Set(json('catalog.json').components.flatMap(c => c.assets))];
writeFileSync(new URL('manifest.json', root), JSON.stringify({ version: json('package.json').version, contract: files(['catalog.json', 'src/contract.js']), assets: files(assets) }, null, 2) + '\n');
