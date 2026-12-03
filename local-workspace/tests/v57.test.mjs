import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileAIPlan,aiPlan} from '../planner.mjs';
import {jsonShape,matchesContract,validatePlan} from '../engine.mjs';
const lines=[
 'GET /api/health возвращает HTTP 200 и JSON-объект с обязательными ключами status, service.',
 'GET /api/products возвращает HTTP 200 и JSON-массив минимум из 3 элементов.',
 'GET /api/products/1 возвращает HTTP 200 и JSON-объект с обязательными ключами id, title, price, inStock.',
 'GET /api/products/999 возвращает HTTP 404 и JSON-объект с обязательными ключами error, message.',
 'GET /api/error возвращает HTTP 500 и JSON-объект с обязательными ключами error, message.'
];
const requirements=lines.map((x,i)=>`${i+1}. ${x}`).join('\n');
const compile=(cases=[],req=requirements)=>compileAIPlan({cases},{inventory:[],requirements:req,pageURL:'http://127.0.0.1:4107/',allowPartial:true});
test('v5.7 fallback compiles the five exact API requirements from reported failure',()=>{const p=compile();assert.equal(p.ruleCount,5);assert.equal(p.uncovered.length,0);assert.deepEqual(p.cases.map(c=>c.steps[0].value),[
{path:'/api/health',status:200,keys:['status','service'],shape:'object'},
{path:'/api/products',status:200,keys:[],shape:'array',minItems:3},
{path:'/api/products/1',status:200,keys:['id','title','price','inStock'],shape:'object'},
{path:'/api/products/999',status:404,keys:['error','message'],shape:'object'},
{path:'/api/error',status:500,keys:['error','message'],shape:'object'}]);assert.ok(p.cases.every(c=>c.steps.length===1&&c.steps[0].op==='api_get'));});
test('v5.7 accepts equivalent API contracts and key order, rejects weaker or wrong contracts',()=>{const p=compile();const proposals=p.cases.map((c,i)=>({...c,requirementId:i+1,steps:c.steps.map(s=>({...s,value:{shape:s.value.shape,keys:[...s.value.keys].reverse(),status:s.value.status,path:s.value.path,...(s.value.minItems!==undefined?{minItems:s.value.minItems}:{})}}))}));assert.equal(compile(proposals).aiAccepted,5);for(const value of [{...p.cases[0].steps[0].value,status:404},{...p.cases[0].steps[0].value,keys:['status']},{...p.cases[0].steps[0].value,path:'/api/error'},{...p.cases[0].steps[0].value,shape:'any'}]){const r=compile([{...proposals[0],steps:[{op:'api_get',value}]}]);assert.equal(r.aiAccepted,0);assert.equal(r.ruleCount,5);assert.equal(r.cases[0].steps[0].value.status,200);}});
test('v5.7 explicit one API requirement preserves intentionally incorrect expected status',()=>{const p=compile([],lines[3].replace('404','200'));assert.equal(p.ruleCount,1);assert.equal(p.cases[0].steps[0].value.status,200);});
test('v5.7 incomplete or unsafe explicit GET requirements are not guessed',()=>{for(const r of ['GET https://example.test/api возвращает HTTP 200 и JSON-объект с обязательными ключами id.','GET //other/api возвращает HTTP 200 и JSON-объект с обязательными ключами id.','GET /api/health возвращает HTTP 200 и JSON-объект с обязательными ключами id, id.','GET /api/health возвращает HTTP 999 и JSON-объект с обязательными ключами id.','GET /api/products возвращает HTTP 200 и JSON-массив минимум из 201 элементов.','GET /api/health возвращает HTTP 200.']){const p=compile([],`1. ${r}`);assert.equal(p.cases.length,0);assert.equal(p.uncovered.length,1);}});
test('v5.7 expected 404 and 500 pass matching response metadata; wrong statuses and missing keys fail',()=>{const values=compile().cases.map(c=>c.steps[0].value);const meta=(status,body)=>({status,...jsonShape(body)});assert.ok(matchesContract(meta(404,{error:'x',message:'y'}),values[3]));assert.ok(matchesContract(meta(500,{error:'x',message:'y'}),values[4]));assert.ok(!matchesContract(meta(200,{error:'x',message:'y'}),values[3]));assert.ok(!matchesContract(meta(404,{error:'x'}),values[3]));assert.ok(!matchesContract(meta(200,[1,2]),values[1]));assert.ok(!matchesContract(meta(200,{id:1}),values[1]));assert.ok(matchesContract(meta(200,[1,2,3]),values[1]));});
test('v5.8 dedicated API mocked model reply with five contracts and malformed reply fallback',async()=>{const p=compile();let calls=0;const r=await aiPlan({inventory:[],task:'API',requirements,allowPartial:true,send:async payload=>{calls++;assert.match(payload.messages[0].content,/ровно один шаг api_get/);return JSON.stringify({cases:p.cases.map((c,i)=>({requirementId:i+1,title:c.title,contract:{...c.steps[0].value,minItems:c.steps[0].value.minItems??null,propertyTypes:[]}}))});}});assert.equal(r.aiAccepted,5);assert.equal(r.ruleCount,0);assert.equal(calls,1);const fallback=await aiPlan({inventory:[],task:'API',requirements,allowPartial:true,send:async()=>'{broken'});assert.equal(fallback.ruleCount,5);assert.equal(fallback.uncovered.length,0);});
