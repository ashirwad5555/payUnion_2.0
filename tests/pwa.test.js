import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

test('PayUnion PWA has valid install assets and excludes API data from offline cache',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../public/manifest.webmanifest',import.meta.url),'utf8'));
  assert.equal(manifest.name,'PayUnion');
  assert.equal(manifest.display,'standalone');
  for(const size of [192,512]){
    const bytes=await readFile(new URL(`../public/icon-${size}.png`,import.meta.url));
    assert.equal(bytes.readUInt32BE(16),size);
    assert.equal(bytes.readUInt32BE(20),size);
  }
  const handlers={};
  const self={location:{origin:'http://localhost:8001'},addEventListener:(name,handler)=>handlers[name]=handler};
  const sw=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  runInNewContext(sw,{self,URL,caches:{match:()=>Promise.resolve({ok:true}),open:()=>Promise.resolve({put:()=>Promise.resolve()})},fetch:()=>Promise.resolve({ok:true,clone(){return this}})});
  let intercepted=false,responsePromise;
  handlers.fetch({request:{method:'GET',url:'http://localhost:8001/api/dashboard'},respondWith:()=>{intercepted=true}});
  assert.equal(intercepted,false);
  handlers.fetch({request:{method:'GET',url:'http://localhost:8001/'},respondWith:promise=>{intercepted=true;responsePromise=promise}});
  assert.equal(intercepted,true);
  await responsePromise;
  const css=await readFile(new URL('../public/style.css',import.meta.url),'utf8');
  assert.match(css,/@media\(max-width:700px\)/);
  assert.match(css,/\.workflow-step\.active/);
});
