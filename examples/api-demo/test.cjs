'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {createServer}=require('./server.cjs');
test('Local API contracts',async t=>{const s=createServer();await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve)});t.after(()=>new Promise(resolve=>s.close(resolve)));const base=`http://127.0.0.1:${s.address().port}`;async function get(path,status){const r=await fetch(base+path);assert.equal(r.status,status);assert.match(r.headers.get('content-type'),/application\/json/);return r.json();}
await t.test('HTML landing page',async()=>{const r=await fetch(base+'/');assert.equal(r.status,200);assert.match(await r.text(),/Учебный API/);});
await t.test('Health',async()=>assert.deepEqual(await get('/api/health',200),{status:'ok',service:'qa-demo-api'}));
await t.test('Products array',async()=>{const a=await get('/api/products',200);assert.ok(Array.isArray(a));assert.equal(a.length,3);for(const p of a){assert.equal(typeof p.id,'number');assert.equal(typeof p.title,'string');assert.equal(typeof p.price,'number');assert.equal(typeof p.inStock,'boolean');}});
await t.test('Product 1',async()=>assert.deepEqual(await get('/api/products/1',200),{id:1,title:'Notebook',price:75000,inStock:true}));
await t.test('Expected 404',async()=>assert.equal((await get('/api/products/999',404)).error,'NOT_FOUND'));
await t.test('Expected 500',async()=>assert.equal((await get('/api/error',500)).error,'INTERNAL_ERROR'));
await t.test('POST refused',async()=>assert.equal((await fetch(base+'/api/products',{method:'POST'})).status,405));
});
