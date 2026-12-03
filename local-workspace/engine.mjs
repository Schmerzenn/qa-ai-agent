import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const fail = msg => { throw new Error(msg); };
export const OPS = { fill: 'Ввести текст', click: 'Нажать', select: 'Выбрать вариант', check: 'Установить флажок', uncheck: 'Снять флажок', assert_text: 'Проверить точный текст', assert_visible: 'Проверить видимость', assert_hidden: 'Проверить скрытие', assert_count: 'Проверить количество видимых элементов', assert_total_count: 'Проверить общий счётчик товаров', assert_changed_list: 'Проверить изменение исходного списка', assert_list: 'Проверить состав и порядок', assert_valid: 'Проверить HTML-валидацию', assert_errors: 'Проверить отсутствие ошибок JS', assert_http: 'Проверить HTTP начальной страницы', assert_response: 'Проверить ответ API', viewport: 'Размер экрана', assert_fit: 'Проверить отсутствие горизонтальной прокрутки', assert_value: 'Проверить значение поля', assert_checked: 'Проверить отметку', assert_enabled: 'Проверить доступность', assert_url: 'Проверить адрес страницы', assert_path: 'Проверить путь страницы', assert_nonempty: 'Проверить непустой список', assert_contains: 'Проверить наличие текста', assert_all_contains: 'Проверить совпадение всех элементов', assert_sorted_prices: 'Проверить порядок цен', capture_list: 'Запомнить текущий список', assert_saved_list: 'Сравнить с исходным списком', api_get: 'GET API по контракту' };
const targetOps = new Set(['fill', 'click', 'select', 'check', 'uncheck', 'assert_text', 'assert_visible', 'assert_hidden', 'assert_count', 'assert_total_count', 'assert_changed_list', 'assert_list', 'assert_valid', 'assert_value', 'assert_checked', 'assert_enabled', 'assert_nonempty', 'assert_contains', 'assert_all_contains', 'assert_sorted_prices', 'capture_list', 'assert_saved_list']);
const assertions = new Set(Object.keys(OPS).filter(o => o.startsWith('assert_')));
export function localURL(raw, ownPort) { let u; try {
    u = new URL(raw);
}
catch {
    fail('Введите полный адрес, например http://127.0.0.1:3000/catalog.');
} if (!['http:', 'https:'].includes(u.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname) || !u.port || u.username || u.password || [ownPort].flat().map(String).includes(u.port) || /(?:token|secret|password|session|api[_-]?key)=/i.test(u.search+u.hash))
    fail('Разрешены только доверенные локальные тестовые сайты с явным портом, кроме порта самого агента.'); return u.href; }
export function validatePlan(raw, inventory, { allowGetForm = false } = {}) { if (!raw || !Array.isArray(raw.cases) || !raw.cases.length || raw.cases.length > 20)
    fail('План должен содержать от 1 до 20 сценариев.'); const refs = new Map(inventory.map(x => [x.id, x])); const text = (x, max = 300) => typeof x === 'string' && x.length > 0 && x.length <= max && !/[\x00-\x1f]/.test(x); return { cases: raw.cases.map((c, i) => { if (!c || !text(c.title, 150) || !text(c.expectation, 300) || !Array.isArray(c.steps) || !c.steps.length || c.steps.length > 24 || !c.steps.some(s => s && (assertions.has(s.op)||s.op==='api_get')))
        fail(`Некорректный сценарий ${i + 1}: нужны название, ожидание и проверка.`); return { id: `TC-${String(i + 1).padStart(2, '0')}`, title: c.title, expectation: c.expectation, basis: text(c.basis,300)?c.basis:'Предложение для проверки пользователем', steps: c.steps.map(s => { if (!s || !Object.hasOwn(OPS, s.op))
            fail('Неизвестная операция.'); const r = refs.get(s.target); if (targetOps.has(s.op) && !r)
            fail('План использует необнаруженный элемент.'); const v = s.value; switch (s.op) {
            case 'fill':
                if (!['text', 'search', 'email', 'tel', 'number', 'textarea', 'url', 'password'].includes(r.type) || typeof v !== 'string' || v.length > 120 || /[\x00-\x1f]/.test(v))
                    fail('Недопустимый ввод.');
                break;
            case 'click':
                if (!['button', 'link', 'summary'].includes(r.type) || (r.submit && !(allowGetForm && r.safeGet)))
                    fail('Отправка форм и неизвестные действия запрещены.');
                break;
            case 'select':
                if (r.type !== 'select' || !r.options?.includes(v))
                    fail('Неизвестный вариант списка.');
                break;
            case 'check':
            case 'uncheck':
                if (!['checkbox', 'radio'].includes(r.type))
                    fail('Это не флажок или переключатель.');
                break;
            case 'assert_text':
                if (typeof v !== 'string' || v.length > 400)
                    fail('Нужен ожидаемый текст.');
                break;
            case 'assert_total_count':
                if(r.type!=='counter'||!Number.isInteger(v)||v<0||v>10000000)fail('Нужен обнаруженный счётчик и целое число.');
                break;
            case 'assert_count':
                if (!r.group || !Number.isInteger(v) || v < 0 || v > 200)
                    fail('Нужна группа элементов и количество.');
                break;
            case 'assert_list':
                if (!r.group || !Array.isArray(v) || v.length > 30 || !v.every(t => text(t, 200)))
                    fail('Нужен список ожидаемых текстов.');
                break;
            case 'assert_valid':
                if (!['text', 'search', 'email', 'tel', 'number', 'textarea', 'url', 'password', 'select', 'checkbox', 'radio'].includes(r.type) || typeof v !== 'boolean')
                    fail('Нужно ожидаемое состояние валидности.');
                break;
            case 'assert_value':
                if (!['text','search','email','tel','number','textarea','url','select','password'].includes(r.type) || typeof v !== 'string' || v.length > 200) fail('Нужно ожидаемое значение поля.');
                if(r.type==='password'&&v!==''&&c.steps.slice(0,c.steps.indexOf(s)).filter(t=>t.op==='fill'&&t.target===s.target).at(-1)?.value!==v)fail('Пароль можно сравнить только с ранее введённым синтетическим значением или пустой строкой.');
                break;
            case 'assert_checked':
                if (!['checkbox','radio'].includes(r.type) || typeof v !== 'boolean') fail('Нужно состояние флажка.');
                break;
            case 'assert_enabled':
                if (typeof v !== 'boolean') fail('Нужно состояние доступности.');
                break;
            case 'assert_path':
                if(typeof v!=='string'||!/^\/(?!\/)[^?#\s\\]*$/.test(v)||v.length>200)fail('Нужен точный путь без query.');
                break;
            case 'assert_contains':
            case 'assert_all_contains':
                if(!text(v,200)||(s.op==='assert_all_contains'&&!r.group)||(s.op==='assert_contains'&&r.group))fail('Нужен непустой текст и подходящий элемент.');
                break;
            case 'assert_nonempty':
            case 'capture_list':
            case 'assert_saved_list':
            case 'assert_changed_list':
                if(!r.group)fail('Нужна группа элементов.');
                if(['assert_saved_list','assert_changed_list'].includes(s.op)&&!c.steps.slice(0,c.steps.indexOf(s)).some(t=>t.op==='capture_list'&&t.target===s.target))fail('Сначала запомните исходный список.');
                break;
            case 'assert_sorted_prices':
                if(!r.group||!['asc','desc'].includes(v))fail('Нужна группа карточек и asc/desc.');
                break;
            case 'assert_url':
                if (typeof v !== 'string' || !v.startsWith('/') || v.startsWith('//') || v.length > 200 || /[\x00-\x1f\\]/.test(v)) fail('Укажите путь и query без origin.');
                break;
            case 'assert_fit':
                if (!c.steps.slice(0,c.steps.indexOf(s)).some(t=>t.op==='viewport')) fail('Перед проверкой адаптивности явно установите ширину экрана.');
                break;
            case 'api_get':
            case 'assert_response':
                if (!v || typeof v.path !== 'string' || !/^\/(?!\/)[a-zA-Z0-9/_-]{1,150}$/.test(v.path) || v.path.includes('//') || !Number.isInteger(v.status) || v.status < 100 || v.status > 599 || !Array.isArray(v.keys) || v.keys.length > 12 || !v.keys.every(x => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(x)) || (v.shape!==undefined&&!['object','array','any'].includes(v.shape)) || (v.minItems!==undefined&&(!Number.isInteger(v.minItems)||v.minItems<0||v.minItems>200)) || (v.shape==='array'&&v.keys.length) || (v.minItems!==undefined&&v.shape!=='array') || !validPropertyTypes(v))
                    fail('Нужен контракт наблюдаемого GET: path, status, keys.');
                break;
            case 'viewport':
                if (![375, 768, 1280].includes(v))
                    fail('Поддерживаются ширины 375, 768, 1280.');
                break;
            case 'assert_http':
                if (!Number.isInteger(v) || v < 100 || v > 599)
                    fail('Нужен HTTP-статус.');
                break;
            default: break;
        } return { op: s.op, ...(r && targetOps.has(s.op) ? { target: r.id } : {}), ...(['fill', 'select', 'assert_text', 'assert_count', 'assert_total_count', 'assert_list', 'assert_valid', 'assert_response', 'viewport', 'assert_http', 'assert_value', 'assert_checked', 'assert_enabled', 'assert_url','assert_path','assert_contains','assert_all_contains','assert_sorted_prices','api_get'].includes(s.op) ? { value: v } : {}) }; }) }; }) }; }
export async function browser() { const { chromium } = require(process.env.QA_PLAYWRIGHT_MODULE || 'playwright'); return chromium.launch({ headless: true, ...(process.env.QA_CHROMIUM_PATH ? { executablePath: process.env.QA_CHROMIUM_PATH } : {}), args: ['--disable-background-networking'] }); }
async function open(b, url, loadPage, options = {}) { const origin = new URL(url).origin, permitted = new Set([origin, ...(options.apiOrigin?[options.apiOrigin]:[])]), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', acceptDownloads: false }); const blocked = [], errors = [], network = [], pending = new Set(), active = new Set(), activity={last:Date.now(),requests:0,responses:0}; let status = null; try {
    await ctx.route('**/*', async (route) => { const r = route.request(); let u; try {
        u = new URL(r.url());
    }
    catch {
        return route.abort();
    } if (r.method() !== 'GET' || !permitted.has(u.origin) || (r.isNavigationRequest() && u.origin !== origin) || ['websocket','eventsource'].includes(r.resourceType())) {
        if (blocked.length < 100)
            blocked.push(`${r.method()} ${u.origin === origin ? u.pathname : 'другой origin'}`);
        return route.abort();
    } try {
        const response = await route.fetch({ maxRedirects: 0, timeout: 8000 });
        if (response.status() >= 300 && response.status() < 400) {
            if (blocked.length < 100)
                blocked.push('Редирект заблокирован');
            await response.dispose();
            return route.abort();
        }
        await route.fulfill({ response });
        await response.dispose();
    }
    catch {
        if (blocked.length < 100)
            blocked.push('Не удалось загрузить ресурс');
        await route.abort().catch(() => { });
    } });
    if (ctx.routeWebSocket)
        await ctx.routeWebSocket('**/*', ws => {if(blocked.length<100)blocked.push('WebSocket заблокирован');ws.close();});
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const relevant=r=>['document','script','fetch','xhr'].includes(r.resourceType());
    page.on('request',r=>{if(relevant(r)){active.add(r);activity.last=Date.now();if(['document','fetch','xhr'].includes(r.resourceType()))activity.requests++;}});
    const finished=r=>{if(active.delete(r))activity.last=Date.now();};page.on('requestfinished',finished);page.on('requestfailed',finished);
    page.on('popup', p => p.close().catch(() => { }));
    page.on('dialog', d => d.dismiss().catch(() => { }));
    page.on('pageerror', e => { if (errors.length < 30)
        errors.push(String(e.message).slice(0, 200)); });
    page.on('console', m => { if (m.type() === 'error' && errors.length < 30)
        errors.push(m.text().slice(0, 200)); });
    page.on('response', r => { if(['document','fetch','xhr'].includes(r.request().resourceType())&&r.status()>=200&&r.status()<300)activity.responses++; if (network.length >= 120)
        return; const u = new URL(r.url()); if (!permitted.has(u.origin))
        return; const item = { origin: u.origin, path: u.pathname, type:r.request().resourceType(), method:r.request().method(), status: r.status(), keys: [], shape:null, itemCount:null }; network.push(item); if ((r.headers()['content-type'] || '').includes('application/json')) {
        const job = r.body().then(body=>{if(body.length<=1024*1024)Object.assign(item,jsonShape(JSON.parse(body.toString('utf8'))));}).catch(() => { });
        pending.add(job);
        job.finally(() => pending.delete(job));
    } });
    if (loadPage) {
        status = await loadPage(page, url);
    }
    else {
        const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 12000 });
        status = res?.status() ?? null;
    }
    await page.waitForLoadState('load',{timeout:10000}).catch(()=>{});
    const ready=await settle({page,active,activity},8000,700);
    return { ctx, page, blocked, errors, network, pending, status, active, activity, ready };
}
catch (e) {
    await ctx.close();
    throw e;
} }
async function settle(x,max=6000,quiet=450){const end=Date.now()+max;while(Date.now()<end){if(!x.active.size&&Date.now()-x.activity.last>=quiet){const state=await x.page.evaluate(()=>document.readyState).catch(()=>null);if(state==='complete'||state==='interactive')return true;}await sleep(100);}return false;}
export async function inspect(url, { loadPage, ...options } = {}) { const b = await browser(); try {
    const x = await open(b, url, loadPage, options);
    try {
        const items = await x.page.evaluate(() => { const clean = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 150); const out = [], used = new Set(); const forms=[...document.forms]; const uniq = s => { try {
            return document.querySelectorAll(s).length === 1;
        }
        catch {
            return false;
        } }; for (const e of document.querySelectorAll('input:not([type=hidden]),textarea,select,button,a[href],summary,[role=button],[role=dialog],[role=status],[role=alert],h1,h2,h3,p[id],div[id],span[id],output')) {
            if (out.length >= 75)
                break;
            const tag = e.tagName.toLowerCase(), role = e.getAttribute('role');
            let type = tag === 'input' ? (['submit','button'].includes(e.type)?'button':e.type) : tag === 'a' ? 'link' : role === 'button' ? 'button' : tag;
            let selector = '';
            if (e.id && e.id.length < 100 && uniq('#' + CSS.escape(e.id)))
                selector = '#' + CSS.escape(e.id);
            else if (e.getAttribute('data-testid') && /^[\w-]{1,100}$/.test(e.getAttribute('data-testid')) && uniq(`[data-testid="${e.getAttribute('data-testid')}"]`))
                selector = `[data-testid="${e.getAttribute('data-testid')}"]`;
            else if (e.matches('input[type=checkbox],input[type=radio]')&&e.name&&e.value&&uniq(`${tag}[name=${JSON.stringify(e.name)}][value=${JSON.stringify(e.value)}]`)) selector=`${tag}[name=${JSON.stringify(e.name)}][value=${JSON.stringify(e.value)}]`;
            else if (e.name && /^[\w-]{1,100}$/.test(e.name) && uniq(`${tag}[name="${e.name}"]`))
                selector = `${tag}[name="${e.name}"]`;
            else if (['button', 'link', 'summary', 'h1', 'h2', 'h3'].includes(type)) {
                const t = clean(e.textContent);
                if (t && t.length < 100 && [...document.querySelectorAll(tag)].filter(n => clean(n.textContent) === t).length === 1)
                    selector = { tag, text: t };
            }
            if(!selector && e.matches('input,textarea,select') && e.getAttribute('placeholder')){const ph=e.getAttribute('placeholder');const q=tag+'[placeholder='+JSON.stringify(ph)+']';if(uniq(q))selector=q;}
            if(!selector && e.matches('button,[role=button],input,textarea,select,output,[role=status],[role=alert],[role=dialog]')){const a=e.getAttribute('aria-label');if(a){const q=tag+'[aria-label='+JSON.stringify(a)+']';if(uniq(q))selector=q;}}
            if(!selector && e.matches('input,textarea,select,output,[role=status],[role=alert],[role=dialog]')){const parts=[];let cur=e;for(let depth=0;cur&&cur!==document.body&&depth<8;depth++,cur=cur.parentElement){const t=cur.tagName.toLowerCase();const same=[...(cur.parentElement?.children||[])].filter(n=>n.tagName===cur.tagName);parts.unshift(t+':nth-of-type('+(same.indexOf(cur)+1)+')');if(cur.id&&uniq('#'+CSS.escape(cur.id))){parts[0]='#'+CSS.escape(cur.id);break;}}const q=parts.join(' > ');if(q&&uniq(q))selector=q;}
            if (!selector || used.has(JSON.stringify(selector)))
                continue;
            used.add(JSON.stringify(selector));
            const name = clean(e.getAttribute('aria-label') || [...(e.labels || [])].map(l => l.textContent).join(' ') || e.getAttribute('placeholder') || (e.matches('input,textarea,select') ? e.name || e.id : e.textContent) || e.id || role);
            const form=e.form; let safeGet=false;try{safeGet=!!(form && (e.getAttribute('formmethod')||form.method||'get').toLowerCase()==='get' && new URL(e.getAttribute('formaction')||form.action||location.href,location.href).origin===location.origin && !form.querySelector('input[type=password],input[type=file],input[type=hidden]'));}catch{/* Unknown form action: no submission permission. */}
            let href=null;try{if(tag==='a'){const u=new URL(e.href);if(u.origin===location.origin&&!/(token|secret|password|session|api[_-]?key)=/i.test(u.search+u.hash))href=u.pathname+u.search+u.hash;}}catch{}
            out.push({ id: `E${out.length + 1}`, selector, type, name, href, safeGet, role, formKey:(form||e.closest('form'))?`F${forms.indexOf(form||e.closest('form'))+1}`:null, visible: !!(e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'), submit: !!e.form && ((tag === 'button' && e.type === 'submit') || (tag === 'input' && e.type === 'submit')), options: tag === 'select' ? [...e.options].map(o => o.value).slice(0, 30) : [], optionLabels:tag==='select'?[...e.options].slice(0,30).map(o=>({value:o.value,label:clean(o.textContent)})):[], required: !!e.required });
        } for(const e of document.querySelectorAll('p,span,div,output,[role=status]')){if(out.length>=78)break;const t=clean(e.textContent);if(!/^(?:Найдено товаров|Всего товаров|Total products|Products found)\s*:\s*[\d \u00a0\u202f]+$/i.test(t)||[...e.children].some(c=>/^(?:Найдено товаров|Всего товаров|Total products|Products found)\s*:/i.test(clean(c.textContent))))continue;const tag=e.tagName.toLowerCase(),selector={tag,prefix:t.replace(/:\s*[\d \u00a0\u202f]+$/,':')};if(!e.getClientRects().length||getComputedStyle(e).visibility==='hidden')continue;out.push({id:`E${out.length+1}`,selector,type:'counter',name:selector.prefix,visible:true,count:Number(t.split(':').at(-1).replace(/\s/g,''))});} for (const s of ['main article', 'main article h2', 'main article h3', 'article', 'article h3', 'article h2', '[role=listitem]', 'ul > li', 'tbody tr', '[data-testid=product-list] article']) {
            const els = [...document.querySelectorAll(s)];
            if (els.length && els.length <= 200)
                out.push({ id: `E${out.length + 1}`, selector: s, type: 'group', group: true, name: `Группа ${s} (${els.length})`, visible: true, count:els.length, sample: els.slice(0, 10).map(e => clean(e.textContent)) });
        } for(const container of document.querySelectorAll('ul,ol,[role=list],tbody')){if(out.length>=95)break;if(!container.id || !uniq('#'+CSS.escape(container.id)))continue;const selector='#'+CSS.escape(container.id)+' > '+(container.tagName==='TBODY'?'tr':container.getAttribute('role')==='list'?'[role=listitem]':'li');if(out.some(r=>r.selector===selector))continue;const es=[...document.querySelectorAll(selector)];out.push({id:`E${out.length+1}`,selector,type:'group',group:true,visible:true,count:es.length,name:'Элементы списка '+container.id,sample:es.slice(0,10).map(e=>clean(e.textContent))});} return out; });
        await Promise.race([Promise.allSettled([...x.pending]),sleep(1000)]); return { title: await x.page.title(), url, status: x.status, items, blocked: x.blocked, errors: x.errors, network:x.network.filter(r=>['fetch','xhr'].includes(r.type)).map(({path,status,keys,shape,itemCount})=>({path,status,keys,shape,itemCount})) };
    }
    finally {
        await x.ctx.close();
    }
}
finally {
    await b.close();
} }
const jsonType=v=>v===null?'null':Array.isArray(v)?'array':typeof v==='number'&&Number.isInteger(v)?'integer':typeof v;
const propertyTypeNames=new Set(['string','number','integer','boolean','object','array','null']);
function validPropertyTypes(v){return v.propertyTypes===undefined||v.shape==='object'&&Array.isArray(v.propertyTypes)&&v.propertyTypes.length<=12&&new Set(v.propertyTypes.map(x=>x?.key)).size===v.propertyTypes.length&&v.propertyTypes.every(x=>x&&typeof x==='object'&&Object.keys(x).length===2&&v.keys.includes(x.key)&&propertyTypeNames.has(x.type));}
export function jsonShape(j){return {shape:Array.isArray(j)?'array':j!==null&&typeof j==='object'?'object':'primitive',keys:j&&typeof j==='object'&&!Array.isArray(j)?Object.keys(j).slice(0,100):[],itemCount:Array.isArray(j)?j.length:null,...(j!==null&&typeof j==='object'&&!Array.isArray(j)?{propertyTypes:Object.keys(j).slice(0,100).map(key=>({key,type:jsonType(j[key])}))}:{})};}
export function contractIssues(a,v){
 if(!a)return ['Ответ не наблюдался'];
 const issues=[];
 if(a.status!==v.status)issues.push(`HTTP: ожидалось ${v.status}, получено ${a.status}`);
 if(v.shape&&(v.shape==='any'?!['object','array','primitive'].includes(a.shape):a.shape!==v.shape))issues.push(`JSON: ожидался ${v.shape}, получено ${a.shape||'не определено'}`);
 for(const k of v.keys)if(!a.keys?.includes(k))issues.push(`Отсутствует обязательный ключ: ${k}`);
 if(v.minItems!==undefined&&!(Number.isInteger(a.itemCount)&&a.itemCount>=v.minItems))issues.push(`Элементов: минимум ${v.minItems}, получено ${a.itemCount??'не массив'}`);
 for(const {key,type} of v.propertyTypes||[]){const actual=a.propertyTypes?.find(x=>x.key===key)?.type;if(actual!==type&&!(type==='number'&&actual==='integer'))issues.push(`Тип ${key}: ожидался ${type}, получено ${actual||'отсутствует'}`);}
 return issues;
}
export function matchesContract(a,v){return contractIssues(a,v).length===0;}
// Only GET to the explicitly authorized loopback origin; do not retain JSON values.
export async function readApiContract(request,base,value){
 const target=new URL(value.path,base);
 if(target.origin!==base||!['http:','https:'].includes(target.protocol)||!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||target.username||target.password)throw new Error('API вне разрешённого локального адреса.');
 const response=await request.get(target.href,{maxRedirects:0,timeout:6000});
 const actual={status:response.status(),keys:[],shape:null,itemCount:null};
 try{
  if(actual.status>=300&&actual.status<400)throw new Error('Редирект API запрещён.');
  if(value.keys.length||value.shape||value.minItems!==undefined||value.propertyTypes?.length){
   const body=await response.body();
   if(body.length>1024*1024)throw new Error('Ответ API превышает 1 МБ.');
   try{Object.assign(actual,jsonShape(JSON.parse(body.toString('utf8'))));}catch{actual.shape='not-json';}
  }
  return {...actual,issues:contractIssues(actual,value)};
 }finally{await response.dispose();}
}


export function priceFromText(t){const hits=String(t).match(/(?:\d[\d \u00a0\u202f]*)(?:[,.]\d{1,2})?\s*(?:₽|руб\.?|RUB|€|USD|\$)/gi)||[];if(hits.length!==1)return null;const n=Number(hits[0].replace(/[^\d,.]/g,'').replace(',','.'));return Number.isFinite(n)?n:null;}
async function groupTexts(l){return l.evaluateAll(es=>es.filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.innerText.replace(/\s+/g,' ').trim()));}
const norm = t => String(t ?? '').replace(/\s+/g, ' ').trim();
function locate(page, ref) { if (typeof ref.selector === 'string')
    return page.locator(ref.selector); if(ref.selector.prefix)return page.locator(ref.selector.tag).filter({hasText:new RegExp('^\\s*'+ref.selector.prefix.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*[\\d \\u00a0\\u202f]+\\s*$','i')}); return page.locator(ref.selector.tag).filter({ hasText: new RegExp('^\\s*' + ref.selector.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$') }); }
async function eventually(fn, ms = 7000) { const stop = Date.now() + ms; let out, stableSince=0,last=''; do {
    out = await fn(); const sig=JSON.stringify(out.actual);
    if(out.ok&&!out.incomplete){if(!stableSince||sig!==last)stableSince=Date.now(); if(Date.now()-stableSince>=350)return out;}else stableSince=0;
    last=sig;await sleep(100);
} while (Date.now() < stop); return out?.ok&&(!stableSince||Date.now()-stableSince<350||out.incomplete)?{...out,ok:false,incomplete:true}:out; }
export async function execute(plan, inventory, url, onCase = () => { }, { loadPage, ...options } = {}) { const b = await browser(); const results = []; try {
    for (const c of plan.cases) {
        const result = { id: c.id, title: c.title, expectation: c.expectation, basis:c.basis, status: 'passed', steps: [], diagnostics: {}, screenshot: null };
        let x;
        try {
            x = await open(b, url, loadPage, options);
            const captured=new Map(), changed=new Set();let searchAction=null;const resetCase=c.steps.some(s=>s.op==='assert_saved_list')||/сброс|очистк|reset/i.test(c.title+' '+c.expectation)&&/поиск|фильтр|каталог|search|filter/i.test(c.title+' '+c.expectation);const hasResetEvidence=c.steps.some((save,i)=>save.op==='assert_saved_list'&&c.steps.slice(0,i).some((cap,j)=>cap.op==='capture_list'&&cap.target===save.target&&c.steps.slice(j+1,i).some((proof,k)=>proof.target===save.target&&(proof.op==='assert_changed_list'||proof.op==='assert_count'&&proof.value===0)&&c.steps.slice(j+1,j+1+k).some(st=>['click','fill','check','select'].includes(st.op))&&c.steps.slice(j+2+k,i).some(st=>['click','fill','uncheck','select'].includes(st.op)))));
            if(resetCase&&!hasResetEvidence){result.status='incomplete';result.steps.push({op:'precondition',label:'Проверить предварительные условия сброса',status:'incomplete',actual:'Нет доказательства изменённого списка и восстановления исходного состояния.'});}
            if(!x.ready&&result.status==='passed'){result.status='incomplete';result.steps.push({op:'precondition',label:'Готовность приложения',status:'incomplete',actual:'Не завершилась загрузка ресурсов.'});}
            for (const s of result.status==='passed'?c.steps:[]) {
                const ref = inventory.find(t => t.id === s.target), l = ref ? locate(x.page, ref) : null, step = { ...s, label: OPS[s.op], element: ref?.name, status: 'done', actual: null };
                result.steps.push(step);
                try {
                    if (ref && !loadPage && new URL(x.page.url()).pathname!==new URL(url).pathname) throw new Error('Путь страницы изменился: повторное исследование требуется для элементов новой страницы.');
                    if (l && !ref.group && await l.count() !== 1 && s.op !== 'assert_hidden')
                        throw new Error('Элемент исчез или неоднозначен.');
                    if(l && ['fill','click','select','check','uncheck'].includes(s.op)){const identity=await l.evaluate(e=>{const clean=v=>String(v||'').replace(/\s+/g,' ').trim().slice(0,150);return clean(e.getAttribute('aria-label')||[...(e.labels||[])].map(l=>l.textContent).join(' ')||e.getAttribute('placeholder')||(e.matches('input,textarea,select')?e.name||e.id:e.textContent)||e.id||e.getAttribute('role'));});if(ref.name&&identity!==ref.name)throw new Error('Элемент изменился; требуется повторное исследование.');}
                    let check;
                    switch (s.op) {
                        case 'fill':
                            await l.fill(s.value);
                            step.actual = ref.type === 'password' ? 'Введено синтетическое значение (скрыто)' : await l.inputValue();
                            break;
                        case 'click':
                            if (await l.evaluate((e,allow) => {const a=e.closest('a');if(a&&new URL(a.href).origin!==location.origin)return true;const submit=(!!e.form&&e.matches('button,input')&&e.type==='submit');if(!submit)return false;const f=e.form;return !(allow&&f&&(e.getAttribute('formmethod')||f.method||'get').toLowerCase()==='get'&&new URL(e.getAttribute('formaction')||f.action||location.href,location.href).origin===location.origin&&!f.querySelector('input[type=password],input[type=file],input[type=hidden]'));}, !!options.allowGetForm))
                                throw new Error('Действие выходит за разрешённую область.');
                            {const isSearch=/^(найти|поиск|search|искать)$/i.test(ref.name||'');const group=isSearch?inventory.find(r=>r.group&&['main article','article','[data-testid=product-list] article'].includes(r.selector)):null;const before=group?await groupTexts(locate(x.page,group)):null;const previousResponses=x.activity.responses,previousURL=x.page.url();searchAction=null;await l.click();await settle(x,6000,600);if(isSearch&&group)searchAction={group,before,previousResponses,previousURL};}
                            
                            step.actual = 'Нажатие выполнено';
                            break;
                        case 'select':
                            searchAction=null;await l.selectOption(s.value);
                            await settle(x,6000,450);
                            step.actual = await l.inputValue();
                            break;
                        case 'check':
                        case 'uncheck':
                            searchAction=null;await l.setChecked(s.op === 'check');
                            await settle(x,6000,450);
                            step.actual = await l.isChecked();
                            break;
                        case 'viewport':
                            await x.page.setViewportSize({ width: s.value, height: 800 });
                            step.actual = s.value;
                            break;
                        case 'assert_nonempty':
                            check=async()=>{const a=await groupTexts(l);return {ok:a.length>0,actual:a.length};};break;
                        case 'assert_contains':
                            check=async()=>{const a=await l.count()===1&&await l.isVisible()?norm(await l.innerText()):null;return {ok:a!==null&&a.toLocaleLowerCase().includes(s.value.toLocaleLowerCase()),actual:a};};break;
                        case 'assert_all_contains':
                            check=async()=>{const a=await groupTexts(l);return {ok:a.length>0&&a.every(t=>t.toLocaleLowerCase().includes(s.value.toLocaleLowerCase())),actual:a};};break;
                        case 'capture_list': {const a=await groupTexts(l);changed.delete(s.target);if(!a.length)throw new Error('Исходный список пуст; сравнение не доказательно.');captured.set(s.target,a);step.actual=a;break;}
                        case 'assert_changed_list':
                            check=async()=>{const a=await groupTexts(l),before=captured.get(s.target);return {ok:!!before&&JSON.stringify(a)!==JSON.stringify(before),actual:{before,after:a},incomplete:!before};};break;
                        case 'assert_saved_list':
                            check=async()=>{const a=await groupTexts(l),before=captured.get(s.target);return {ok:!!before&&JSON.stringify(a)===JSON.stringify(before),actual:{before,after:a},incomplete:!before||!changed.has(s.target)};};break;
                        case 'assert_sorted_prices':
                            check=async()=>{const a=(await groupTexts(l)).map(priceFromText);const incomplete=a.length<2||a.some(n=>n===null)||new Set(a).size<2;return {ok:!incomplete&&a.every((n,i)=>i===0||(s.value==='asc'?n>=a[i-1]:n<=a[i-1])),actual:a,incomplete};};break;
                        case 'assert_text':
                            check = async () => { const a = await l.count() === 1 && await l.isVisible() ? norm(await l.innerText()) : null; return { ok: a === norm(s.value), actual: a }; };
                            break;
                        case 'assert_visible':
                            check = async () => { const a = await l.count() === 1 && await l.isVisible(); return { ok: a, actual: a }; };
                            break;
                        case 'assert_hidden':
                            check = async () => { const n = await l.count(), a = n === 0 || n === 1 && !await l.isVisible(); return { ok: a, actual: a, incomplete:n>1 };  };
                            break;
                        case 'assert_total_count':
                            check=async()=>{const text=await l.count()===1?norm(await l.innerText()):'';const m=text.match(/:\s*([\d \u00a0\u202f]+)$/);const actual=m?Number(m[1].replace(/\s/g,'')):null;return {ok:actual===s.value,actual,incomplete:actual===null};};break;
                        case 'assert_count':
                            check = async () => { const actual = await l.evaluateAll(es => es.filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length); return { ok: actual === s.value, actual }; };
                            break;
                        case 'assert_list':
                            check = async () => { const a = await l.evaluateAll(es => es.filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => e.textContent.replace(/\s+/g, ' ').trim())); return { ok: JSON.stringify(a) === JSON.stringify(s.value.map(norm)), actual: a }; };
                            break;
                        case 'assert_valid':
                            check = async () => { const a = await l.evaluate(e => e.validity.valid); return { ok: a === s.value, actual: a }; };
                            break;
                        case 'assert_errors':
                            await sleep(350);
                            check = async () => ({ ok: x.errors.length === 0, actual: [...x.errors] });
                            break;
                        case 'assert_http':
                            check = async () => ({ ok: x.status === s.value, actual: x.status });
                            break;
                        case 'assert_value': check=async()=>{const a=await l.inputValue(),ok=a===s.value;const secret=ref.type==='password'||await l.evaluate(e=>e.type==='password');return {ok,actual:secret?(a===''?'Поле пустое':ok?'Синтетическое значение совпадает (скрыто)':'Непустое значение не совпадает (скрыто)'):a};};break;
                        case 'assert_checked': check=async()=>{const a=await l.isChecked();return {ok:a===s.value,actual:a};};break;
                        case 'assert_enabled': check=async()=>{const a=await l.isEnabled();return {ok:a===s.value,actual:a};};break;
                        case 'assert_path': check=async()=>{const a=new URL(x.page.url()).pathname;return {ok:a===s.value,actual:a};};break;
                        case 'assert_url': check=async()=>{const u=new URL(x.page.url());const a=u.pathname+u.search+u.hash;return {ok:a===s.value,actual:a};};break;
                        case 'api_get': {
                            const actual=await readApiContract(x.ctx.request,options.apiOrigin||new URL(url).origin,s.value);check=async()=>({ok:actual.issues.length===0,actual});break;}
                        case 'assert_response':
                            check = async () => { const matches=x.network.filter(r=>r.path===s.value.path&&r.method==='GET'&&['fetch','xhr'].includes(r.type));const a=new Set(matches.map(r=>r.origin)).size>1?null:matches.at(-1); const issues=contractIssues(a,s.value);return { ok:issues.length===0, actual:a?{...a,issues}:'Ответ не наблюдался', incomplete: !a }; };
                            break;
                        case 'assert_fit':
                            check = async () => { const a = await x.page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth })); return { ok: a.document <= a.viewport + 1, actual: a }; };
                            break;
                    }
                    if (check) {
                        const requiresReaction=searchAction&&['assert_count','assert_all_contains','assert_saved_list','assert_total_count','assert_changed_list'].includes(s.op);let reacted=!requiresReaction;
                        let o=await eventually(async()=>{const observed=await check();if(requiresReaction&&!reacted){const after=await groupTexts(locate(x.page,searchAction.group));reacted=x.activity.responses>searchAction.previousResponses||x.page.url()!==searchAction.previousURL||JSON.stringify(after)!==JSON.stringify(searchAction.before);}return reacted&&!x.active.size?observed:{...observed,ok:false,incomplete:true};});
                        if(requiresReaction){if(!reacted){o={...o,ok:false,incomplete:true};step.note='Не подтверждена реакция каталога на поиск. Дефект сайта не установлен; повторите после проверки готовности приложения.';}searchAction=null;}
                        if(o.ok&&captured.has(s.target)&&(s.op==='assert_changed_list'||s.op==='assert_count'&&s.value===0))changed.add(s.target);
                        if(resetCase&&!o.ok&&(s.op==='assert_changed_list'||s.op==='assert_count'&&s.value===0)){o={...o,incomplete:true};step.note=step.note||'Не подтверждено предварительное изменение списка; сброс не проверен.';}
                        step.actual = o.actual; if(o.incomplete&&!step.note)step.note='Недостаточно однозначных данных для проверки ожидания.';
                        const relevantBlock=x.blocked.some(b=>b!=='WebSocket заблокирован')||x.active.size>0; const diagnosticBlocked=['assert_errors','assert_fit'].includes(s.op)&&relevantBlock; step.status = diagnosticBlocked?'incomplete':o.ok?'passed':(o.incomplete||relevantBlock||s.op==='assert_errors'&&x.blocked.length)?'incomplete':'failed';
                        if (!o.ok || step.status==='incomplete') {
                            result.status = step.status;
                            break;
                        }
                    }
                }
                catch (e) {
                    step.status = 'incomplete';
                    step.actual = String(e.message).slice(0, 240);
                    result.status = 'incomplete';
                    break;
                }
            }
            if (x.blocked.some(b=>b!=='WebSocket заблокирован') && result.status === 'passed')
                result.status = 'limited';
            await settle(x,2500,350);
            if(result.status==='passed'&&(x.active.size||x.blocked.some(b=>b!=='WebSocket заблокирован')))result.status='limited';
            if(x.errors.length&&result.status==='passed'&&c.steps.some(s=>s.op==='assert_errors')){const st=result.steps.find(s=>s.op==='assert_errors');st.actual=[...x.errors];st.status=x.blocked.length?'incomplete':'failed';result.status=st.status;}
            if(x.errors.length&&result.status==='passed'&&!c.steps.some(s=>s.op==='assert_errors'))result.status='limited';
            result.diagnostics = { http: x.status, blocked: x.blocked, errors: x.errors, network: x.network, readiness:x.ready, pendingRequests:x.active.size, runtimeWarnings:x.errors.length?'Ошибки JS наблюдались в этом сценарии. Требуется отдельная оценка QA.':null };
            result.screenshot = await x.page.screenshot({ fullPage: false, timeout: 3000 }).catch(() => null);
        }
        catch (e) {
            result.status = 'incomplete';
            result.diagnostics = { error: String(e.message).slice(0, 250) };
        }
        finally {
            if (x)
                await x.ctx.close();
        }
        results.push(result);
        onCase(result);
    }
    return results;
}
finally {
    await b.close();
} }
