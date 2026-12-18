import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const json=file=>JSON.parse(readFileSync(new URL(file,root),'utf8'));
test('catalogue has unique component IDs, existing demos and all manifest assets',()=>{
  const {components}=json('catalog.json'),manifest=json('manifest.json');
  assert.equal(new Set(components.map(c=>c.id)).size,components.length);
  const assets=new Set();
  for(const c of components){
    assert.match(c.id,/^[a-z0-9-]+$/);
    assert.ok(existsSync(new URL(c.demo.split('?')[0],root)));
    if(c.stage==='prototype'){assert.equal(c.appBuilderTemplate,null);assert.equal(c.tutorialsLesson,null);}
    else {assert.match(c.appBuilderTemplate,/^[a-z0-9-]+$/);assert.match(c.tutorialsLesson,/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/);}
    for(const a of c.assets){assert.ok(Object.hasOwn(manifest.assets,a));assets.add(a);}
  }
  assert.deepEqual([...assets].sort(),Object.keys(manifest.assets).sort());
});
