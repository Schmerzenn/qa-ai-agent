import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {compileAIPlan} from '../planner.mjs';
import {createWorkspace} from '../server.mjs';
import {inspect,execute} from '../engine.mjs';
const url='http://localhost:3000/catalog';
const inv=[
 {id:'E1',type:'text',name:'Поиск по названию товара',visible:true,formKey:'F1'},
 {id:'E2',type:'button',name:'Найти',visible:true,submit:true,safeGet:true,formKey:'F1'},
 {id:'E3',type:'checkbox',name:'Декор',visible:true},
 {id:'E4',type:'link',name:'Декор',href:'/catalog?category=decor',visible:true},
 {id:'E5',type:'link',name:'Дешевле',href:'/catalog?sort=asc',visible:true},
 {id:'E6',type:'link',name:'Дороже',href:'/catalog?sort=desc',visible:true},
 {id:'E7',type:'group',group:true,name:'Группа main article (9)',selector:'main article',visible:true,count:9,sample:['Ваза Декор 300 ₽','Держатель Аксессуары 100 ₽']},
 {id:'E8',type:'group',group:true,name:'Группа main article h2 (9)',selector:'main article h2',visible:true,count:9,sample:['Ваза','Держатель']},
];
const requirements=`1. Изначально в каталоге отображается 6 товаров.
2. Поиск «Ваза» возвращает 2 товара.
3. Поиск «XYZ123» возвращает 0 товаров.
4. Категория Vases отображает только 2 товара соответствующей категории.
5. Сортировка по возрастанию цены располагает товары от дешёвых к дорогим.
6. Сортировка по убыванию цены располагает товары от дорогих к дешёвым.
7. После сброса поиска и фильтров отображаются все 6 товаров.`;
const runCompile=(raw,req=requirements,allowGetForm=true)=>compileAIPlan(raw,{inventory:inv,requirements:req,pageURL:url,allowPartial:true,options:{allowGetForm}});
test('v4: exact numbered requirements, no category substitution, safe fallback and baseline warning',()=>{
 const raw={cases:[{requirementId:1,title:'Количество',expectation:'9 карточек',steps:[{op:'assert_count',target:'E7',value:9}]},{requirementId:4,title:'Фильтрация',expectation:'1 товар',steps:[{op:'click',target:'E4'},{op:'assert_count',target:'E7',value:1}]},{requirementId:5,title:'Сортировка',expectation:'Дешевле',steps:[{op:'click',target:'E6'},{op:'assert_sorted_prices',target:'E7',value:'asc'}]}]};
 const plan=runCompile(raw);assert.equal(plan.aiAccepted,0);assert.equal(plan.ruleCount,5);assert.equal(plan.rejected.length,3);assert.deepEqual(plan.uncovered.map(r=>r.id),[4,7]);assert.match(plan.warnings[0],/ожидается 6.*9 карточек/);assert.equal(plan.cases.find(c=>c.title.includes('Начальное')).steps[0].value,6);assert.ok(plan.cases.some(c=>c.steps.some(s=>s.op==='fill'&&s.value==='Ваза')&&c.steps.some(s=>s.op==='assert_count'&&s.value===2)));assert.ok(plan.cases.some(c=>c.steps.some(s=>s.op==='assert_sorted_prices'&&s.value==='desc')));
});
test('v4: valid exact model step accepted, missing replies use templates, GET remains opt-in',()=>{
 const exact={cases:[{requirementId:5,title:'Сортировка',expectation:'asc',steps:[{op:'click',target:'E5'},{op:'assert_sorted_prices',target:'E7',value:'asc'}]}]};const p=runCompile(exact);assert.equal(p.aiAccepted,1);assert.equal(p.ruleCount,4);assert.match(p.cases[0].expectation,/возрастанию/);const q=runCompile('not-json',requirements,false);assert.equal(q.ruleCount,3);assert.deepEqual(q.uncovered.map(x=>x.id),[2,3,4,7]);assert.ok(!q.cases.some(c=>c.steps.some(s=>s.target==='E2')));
});
test('v4: real exact checkbox preferred over matching link; reset exercises search and filter before comparing original list',()=>{
 const req=requirements.replace('Категория Vases','Категория Декор');const p=runCompile({cases:[]},req);assert.equal(p.ruleCount,7);assert.equal(p.uncovered.length,0);const filter=p.cases.find(c=>c.title==='Фильтрация: Декор');assert.equal(filter.steps[0].target,'E3');assert.equal(filter.steps[0].op,'check');assert.ok(filter.steps.some(s=>s.op==='assert_all_contains'));const reset=p.cases.find(c=>c.title.includes('сброса'));assert.equal(reset.steps.length,12);assert.equal(reset.steps[0].op,'capture_list');assert.ok(reset.steps.some(s=>s.op==='uncheck'));assert.ok(reset.steps.some(s=>s.op==='fill'&&s.value===''));assert.equal(reset.steps.at(-1).op,'assert_saved_list');
});
test('v4: document preview and downloads, historical runs, confirmation, origin and scoped deletion',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'qa-v4-'));const engine={inspect:async()=>({status:200,items:inv,errors:[],blocked:[]}),execute:async(plan,_inv,_url,onCase)=>plan.cases.map(c=>{const out={id:c.id,title:c.title,expectation:c.expectation,status:'failed',steps:c.steps.map(s=>({...s,label:s.op,status:'failed',actual:500})),diagnostics:{},screenshot:Buffer.from('fixture')};onCase(out);return out;})};const w=await createWorkspace({data:tmp,port:0,engine});try{const base=await w.listen();const post=(p,data,origin=base)=>fetch(base+p,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)});const sess=await post('/api/scan',{kind:'url',title:'Тестовый каталог',url,authorized:true}).then(r=>r.json());const p=await post('/api/plan',{sessionId:sess.id,method:'manual',checks:['http'],authorized:true}).then(r=>r.json());const r=await post('/api/run',{sessionId:sess.id,plan:p.plan,authorized:true}).then(r=>r.json());const r2=await post('/api/replay',{id:r.id,authorized:true}).then(r=>r.json());assert.ok(r.id&&r2.id);const root=base+'/api/runs/'+r.id+'/documents/';const list=await fetch(root.slice(0,-1)).then(r=>r.json());assert.equal(list.length,5);for(const file of ['report.md','plan.json','results.json','test-cases/TC-01.md','bug-reports/BUG-TC-01.md']){const doc=await fetch(root+file).then(r=>r.json());assert.equal(doc.name,file);assert.ok(doc.content.length>20);const download=await fetch(root+file+'?download=1');assert.equal(download.status,200);assert.equal(await download.text(),doc.content);assert.match(download.headers.get('content-disposition'),/attachment/);}assert.equal((await fetch(root+'bug-reports/BUG-TC-99.md')).status,404);assert.equal((await post('/api/runs/delete',{id:r.id,confirmed:false})).status,400);assert.equal((await post('/api/runs/delete',{id:r.id,confirmed:true},'http://other.local')).status,403);assert.equal((await post('/api/runs/delete',{id:'../projects',confirmed:true})).status,400);assert.equal((await post('/api/runs/delete',{id:r.id,confirmed:true})).status,200);const h=await fetch(base+'/api/history').then(r=>r.json());assert.deepEqual(h.map(x=>x.id),[r2.id]);assert.equal((await fetch(base+'/api/projects').then(r=>r.json())).length,1);assert.equal((await fs.readdir(path.join(tmp,'runs'))).length,1);assert.equal((await fetch(root+'report.md')).status,400);}finally{await w.close();await fs.rm(tmp,{recursive:true,force:true});}
});
// Actual DOM inspection and Playwright execution (no external AI calls).
test('v4: exact templates exercise a real catalogue fixture in Chromium',async()=>{
 const html=`<!doctype html><meta charset="utf-8"><main><h1>Каталог</h1><form><label for="q">Поиск по названию товара</label><input id="q" type="search" name="q"><button>Найти</button></form><label><input type="checkbox" id="decor">Декор</label><button id="asc">Дешевле</button><button id="desc">Дороже</button><section id="items"></section></main><script>const rows=[['Ваза A','Декор',300],['Держатель','Аксессуары',100],['Ваза B','Декор',200]],q=document.querySelector('#q'),cb=document.querySelector('#decor'),items=document.querySelector('#items');let search='',sort='';function render(){let shown=rows.filter(x=>(!search||x[0].toLowerCase().includes(search.toLowerCase()))&&(!cb.checked||x[1]==='Декор'));if(sort)shown.sort((a,b)=>sort==='asc'?a[2]-b[2]:b[2]-a[2]);items.innerHTML=shown.map(x=>'<article><h2>'+x[0]+'</h2><p>'+x[1]+'</p><p>'+x[2]+' ₽</p></article>').join('');}q.form.onsubmit=e=>{e.preventDefault();search=q.value;render()};cb.onchange=render;document.querySelector('#asc').onclick=()=>{sort='asc';render()};document.querySelector('#desc').onclick=()=>{sort='desc';render()};render();</script>`;
 const loadPage=async page=>{await page.setContent(html);return 200;};const found=await inspect(url,{loadPage});const req=requirements.replaceAll('6 товаров','3 товаров').replace('Категория Vases','Категория Декор');const plan=compileAIPlan({cases:[]},{inventory:found.items,requirements:req,pageURL:url,allowPartial:true,options:{allowGetForm:true}});assert.equal(plan.ruleCount,7);assert.equal(plan.uncovered.length,0);const results=await execute(plan,found.items,url,()=>{},{loadPage,allowGetForm:true});assert.deepEqual(results.map(r=>[r.title,r.status]),plan.cases.map(c=>[c.title,'passed']));
});
