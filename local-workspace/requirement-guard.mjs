// Numbered acceptance criteria are separate contracts, not suggestions for the model.
// A small deterministic compiler handles only unambiguous catalogue requirements.
const norm=v=>String(v??'').normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g,' ');
export function numberedRequirements(text){const lines=String(text||'').split(/\r?\n/).filter(x=>x.trim());const out=[];let ended=false;for(const line of lines){const m=line.match(/^\s*(\d{1,2})[.)]\s+(.+)$/);if(!m){if(out.length)ended=true;continue;}if(ended)return [];out.push(m);}if(!out.length){const t=lines.length===1?lines[0].trim():"";if(t&&compileAPIRequirement({text:t})?.case)return [{id:1,text:t}];if(t&&(/^(?:сброс формы|проверка формы)\s*:/iu.test(t)||/форма успешно проходит валидацию/iu.test(t)))return [{id:1,text:t}];if(t&&/^(?:изначально|при первоначальной загрузке(?: каталога)?)\s+отображается\s+\d+\s+карточ\p{L}*(?:\s+товар\p{L}*)?\.?$/iu.test(t))return [{id:1,text:t}];return [];}const result=out.map(x=>({id:Number(x[1]),text:x[2].trim()}));return new Set(result.map(x=>x.id)).size===result.length?result:[];}
const visible=r=>r.visible!==false;
const one=a=>a.length===1?a[0]:null;
const countOf=t=>{const counter=t.match(/(?:Найдено товаров|Всего товаров|Total products|Products found)\s*:\s*(\d+(?:[ \u00a0\u202f]\d{3})*)/i);if(counter)return Number(counter[1].replace(/\s/g,''));const m=[...t.matchAll(/\b(\d+)\s+(?:товар\p{L}*|карточ\p{L}*|результат\p{L}*|products?|items?|cards?)/giu)];return m.length===1?Number(m[0][1]):null;};
const searchOf=t=>t.match(/(?:поиск|запрос(?:у)?)\s*[«"“]([^»"”]+)[»"”]/iu)?.[1]??t.match(/(?:по запросу|запрос|поиск)\s+([\p{L}\p{N}_-]+)\s+(?:возвращает|показывает|да[её]т)/iu)?.[1];
// A reset may explicitly describe its own empty search. Do not silently substitute a different query.
const resetQueryOf=t=>t.match(/(?:ввести|введите)\s+(?:[«"“]([^»"”]+)[»"”]|([\p{L}\p{N}_-]+))\s*,\s*(?:нажать|нажмите)/iu)?.slice(1).find(Boolean);
const describesEmpty=t=>/отсутстви[ея]\s+(?:товар|карточ|результат)|(?:0|ноль)\s+(?:товар|карточ|результат)|товары не найдены|нет (?:товаров|карточек|результатов)/iu.test(t);
const categoryOf=t=>t.match(/категори[яию]\s+(?:[«"“]([^»"”]+)[»"”]|([\p{L}\p{N}_-]+))/iu)?.slice(1).find(Boolean);
const dirOf=t=>/сортиров|sort/i.test(t)?(/возрастан|деш[её]вых\s+к\s+дорог|ascending/i.test(t)?'asc':/убыван|дорогих\s+к\s+деш|descending/i.test(t)?'desc':null):null;
const actionOps=new Set(['click','check','uncheck','select','fill']);
const cardGroup=inventory=>{const groups=inventory.filter(r=>r.group&&visible(r));return groups.find(r=>r.selector==='main article')||groups.find(r=>r.selector==='[data-testid=product-list] article')||groups.find(r=>r.selector==='article')||one(groups.filter(r=>/карточк|товар|products|items/i.test(r.name)&&!/(h2|h3|заголов)/i.test(r.name)));};
const titleGroup=(inv,card)=>inv.find(r=>r.group&&r.count===card.count&&['main article h2','main article h3','article h2','article h3'].includes(r.selector))||card;
const searchInput=inv=>one(inv.filter(r=>visible(r)&&['search','text'].includes(r.type)&&(/поиск|search|найти|названи[юе] товар|например,? ваза/i.test(r.name)||r.type==='search')));
const searchButton=(inv,input,opts)=>{const a=inv.filter(r=>visible(r)&&r.type==='button'&&/^(найти|поиск|search|искать)$/i.test(r.name)&&(!r.submit||opts.allowGetForm&&r.safeGet));return one(a.filter(r=>!input.formKey||r.formKey===input.formKey))||(!input.formKey?one(a):null);};
function categoryControl(inv,value,opts){const all=inv.filter(r=>visible(r)&&norm(r.name)===norm(value));return one(all.filter(r=>['checkbox','radio'].includes(r.type)))||one(all.filter(r=>r.type==='button'&&(!r.submit||opts.allowGetForm&&r.safeGet)))||one(all.filter(r=>r.type==='link'&&r.href));}
function sortControl(inv,dir,opts){const pattern=dir==='asc'?/^(дешевле|по возрастанию(?: цены)?|цена: по возрастанию|price: low to high)$/i:/^(дороже|по убыванию(?: цены)?|цена: по убыванию|price: high to low)$/i;const r=one(inv.filter(r=>visible(r)&&['button','link'].includes(r.type)&&pattern.test(r.name)&&(!r.submit||opts.allowGetForm&&r.safeGet)&&(r.type!=='link'||r.href)));if(r)return {op:'click',target:r.id};const matches=inv.filter(r=>visible(r)&&r.type==='select').flatMap(r=>(r.optionLabels||[]).filter(o=>pattern.test(o.label)).map(o=>({op:'select',target:r.id,value:o.value})));return one(matches);}
const actionFor=r=>({op:['checkbox','radio'].includes(r.type)?'check':'click',target:r.id});
// State resets are not all list resets. Compile only explicit, uniquely grounded
// contracts; never infer a successful reset from the initial DOM alone.
const safeButton=(inv,name,opts)=>one(inv.filter(r=>visible(r)&&r.type==='button'&&norm(r.name)===norm(name)&&(!r.submit||opts.allowGetForm&&r.safeGet)));
const scalarNumber=String.raw`-?\d+`;
const scalarLabel=String.raw`[«"“]([^»"”]+)[»"”]`;
// Explicit multi-field contracts: every value and control comes from the user's
// requirement, not the initial DOM or another unrelated scenario.
function compileFormContract(req,inventory,opts){
 const t=req.text;const head=t.match(/^(Сброс формы|Проверка формы)\s*:\s*поля\s+(.+)$/iu);
 const vague=/форма\s+(?:успешно проходит валидацию|заполнена корректно|валидна)|успешн\p{L}*\s+валидаци\p{L}*\s+формы/iu.test(t);
 const result=(title,steps,reason)=>({recognized:true,case:steps?{title,expectation:t,basis:t,steps}:null,reason:reason||'Укажите точные имена и синтетические значения полей, кнопку и ожидаемое состояние.'});
 if(!head)return vague?result('Проверка формы',null,'Для успешной валидации укажите точный текст результата и элемент; одной видимости недостаточно. Используйте явный контракт «Проверка формы: поля …».'):null;
 const reset=norm(head[1])==='сброс формы',title=reset?'Сброс заполненной формы':'Проверка результата формы';
 const parts=head[2].split(/;\s*/u);const end=parts.pop()?.trim(),action=parts.pop()?.trim(),flag=parts.pop()?.trim();
 const btnName=action?.match(/^нажать\s+[«“"]([^»”"]+)[»”"]$/iu)?.[1];
 const flagName=flag?.match(/^флажок\s+[«“"]([^»”"]+)[»”"]$/iu)?.[1];
 const fields=parts.map(part=>part.trim().match(/^[«“"]([^»”"]+)[»”"]\s*=\s*[«“"]([^»”"]+)[»”"]$/u));
 if(!btnName||!flagName||fields.length<1||fields.length>4||fields.some(m=>!m))return result(title,null);
 const names=fields.map(m=>norm(m[1]));if(new Set(names).size!==names.length)return result(title,null,'Поле указано несколько раз.');
 const button=safeButton(inventory,btnName,opts);
 const checkbox=one(inventory.filter(r=>visible(r)&&r.type==='checkbox'&&norm(r.name)===norm(flagName)));
 const inputs=fields.map(m=>({r:one(inventory.filter(r=>visible(r)&&['text','search','email','tel','number','textarea','url','password'].includes(r.type)&&norm(r.name)===norm(m[1]))),value:m[2]}));
 if(!button||button.submit||!button.formKey||!checkbox||checkbox.formKey!==button.formKey||inputs.some(x=>!x.r||x.r.formKey!==button.formKey))return result(title,null,'Не найдены однозначные поля, флажок и безопасная кнопка одной формы.');
 const fieldChecks=val=>inputs.map(x=>({op:'assert_value',target:x.r.id,value:val?x.value:''}));
 const flagCheck=value=>({op:'assert_checked',target:checkbox.id,value});
 const fill=[...inputs.map(x=>({op:'fill',target:x.r.id,value:x.value})),{op:'check',target:checkbox.id}];
 const click={op:'click',target:button.id};
 if(reset){
  if(!/сброс|очист|reset|clear/iu.test(btnName)||!/^до заполнения и после сброса поля пусты, флажок снят\.?$/iu.test(end||''))return result(title,null,'Укажите, что до заполнения и после сброса поля пусты, флажок снят.');
  return result(title,[...fieldChecks(false),flagCheck(false),...fill,...fieldChecks(true),flagCheck(true),click,...fieldChecks(false),flagCheck(false)]);
 }
 const status=end?.match(/^результат\s+[«“"]([^»”"]+)[»”"]\s+из\s+[«“"]([^»”"]+)[»”"]\s+в\s+[«“"]([^»”"]+)[»”"]\.?$/iu);
 if(!status||norm(status[2])===norm(status[3]))return result(title,null,'Укажите разные исходный и ожидаемый точные тексты результата.');
 const display=one(inventory.filter(r=>visible(r)&&!r.group&&r.formKey===button.formKey&&norm(r.name)===norm(status[1])&&(r.role==='status'||r.type==='output')));
 if(!display)return result(title,null,'Не найден однозначный видимый блок результата этой формы (role=status или output).');
 return result(title,[{op:'assert_text',target:display.id,value:status[2]},...fill,...fieldChecks(true),flagCheck(true),click,{op:'assert_text',target:display.id,value:status[3]}]);
}
function compileStateReset(req,inventory,opts,criteria){
 const t=req.text;
 const result=(title,steps,reason)=>({recognized:true,case:steps?{title,expectation:t,basis:t,steps}:null,reason:reason||'Не удалось однозначно определить исходное и изменённое состояние.'});
 const resetName=/сброс|очист|reset|clear/i;
 // A scalar counter contract may spell out all three values, or refer to a
 // separately stated initial value and one-click transition. Observed UI text
 // identifies the element/prefix only, never supplies the expected values.
 const explicit=t.match(new RegExp(String.raw`^Сч[её]тчик:\s*исходное значение (${scalarNumber}),\s*нажать ${scalarLabel} (\d+) раз(?:а)?,\s*проверить значение (${scalarNumber}),\s*нажать ${scalarLabel},\s*проверить значение (${scalarNumber})\.?$`,'iu'));
 const short=t.match(new RegExp(String.raw`^После (двух|тр[её]х|одного|\d+)\s+(?:нажатий|нажатия) кнопки ${scalarLabel} и одного нажатия кнопки ${scalarLabel} сч[её]тчик показывает (${scalarNumber})\.?$`,'iu'));
 if(explicit||short){
  const title='Сброс счётчика';let before,changed,after,action,reset,n;
  if(explicit){[,before,action,n,changed,reset,after]=explicit;n=Number(n);}
  else{let word;[,word,action,reset,after]=short;n=({двух:2,трёх:3,трех:3,одного:1})[word.toLowerCase()]??Number(word);
   const starts=criteria.map(r=>r.text.match(new RegExp(String.raw`^При первоначальной загрузке сч[её]тчик показывает (${scalarNumber})\.?$`,'iu'))).filter(Boolean);
   const transitions=criteria.map(r=>r.text.match(new RegExp(String.raw`^После одного нажатия кнопки ${scalarLabel} сч[её]тчик показывает (${scalarNumber})\.?$`,'iu'))).filter(m=>m&&norm(m[1])===norm(action));
   if(starts.length!==1||transitions.length!==1)return result(title,null,'Укажите исходное значение счётчика и результат одного нажатия или задайте все три значения явно.');
   before=starts[0][1];const delta=Number(transitions[0][2])-Number(before);
   // Repeated increments are linear only when the task names an increment/decrement.
   if(!/^(увеличить|уменьшить|increment|decrement)$/i.test(action)||delta!==( /^(увеличить|increment)$/i.test(action)?1:-1))return result(title,null,'Для повторных нажатий укажите изменённое значение явно.');
   changed=String(Number(before)+n*delta);
  }
  if(![before,changed,after].every(x=>Number.isSafeInteger(Number(x)))||!Number.isInteger(n)||n<1||n>8||Number(before)===Number(changed)||Number(changed)===Number(after)||!resetName.test(reset))return result(title,null,'Нужны разные изменённое и конечное значения, точные кнопки и допустимое число нажатий.');
  const button=safeButton(inventory,action,opts),clear=safeButton(inventory,reset,opts);
  const display=one(inventory.filter(r=>visible(r)&&!r.group&&!['button','link','counter','text','search','email','tel','number','textarea','url','password','select','checkbox','radio'].includes(r.type)&&/^сч[её]тчик\s*:\s*-?\d+$/iu.test(r.name)));
  if(!button||!clear||button.id===clear.id||!display)return result(title,null,'Не найдены однозначные кнопки или отображаемое значение счётчика.');
  const prefix=display.name.replace(/-?\d+$/u,'');const check=v=>({op:'assert_text',target:display.id,value:prefix+v});
  return result(title,[check(before),...Array.from({length:n},()=>({op:'click',target:button.id})),check(changed),{op:'click',target:clear.id},check(after)]);
 }
 // An explicit single-field reset contract. Empty quotes denote an empty field.
 // Do not accept passwords, ambiguous controls, or a button on a different form.
 const field=t.match(/^Поле\s+[«"“]([^»"”]+)[»"”]:\s*исходное значение\s+[«"“]([^»"”]*)[»"”],\s*ввести\s+[«"“]([^»"”]*)[»"”],\s*нажать\s+[«"“]([^»"”]+)[»"”],\s*ожидаемое значение\s+[«"“]([^»"”]*)[»"”]\.?$/iu);
 if(field&&resetName.test(field[4])){
  const [,name,before,changed,reset,after]=field,title=`Сброс поля: ${name}`;
  const input=one(inventory.filter(r=>visible(r)&&['text','search','email','tel','number','textarea','url'].includes(r.type)&&norm(r.name)===norm(name)));
  const button=safeButton(inventory,reset,opts);
  if(!input||!button||input.formKey!==button.formKey||before===changed||changed===after)return result(title,null,'Нужны однозначные поле и кнопка сброса из одной формы и различимые состояния.');
  return result(title,[{op:'assert_value',target:input.id,value:before},{op:'fill',target:input.id,value:changed},{op:'assert_value',target:input.id,value:changed},{op:'click',target:button.id},{op:'assert_value',target:input.id,value:after}]);
 }
 return null;
}

// Only explicit GET contracts are compiled; never derive paths or expectations from page text.
function compileAPIRequirement(req){
 const t=req.text;
 if(!/^GET\s/i.test(t))return null;
 const result=(value,reason)=>({recognized:true,case:value?{title:`Контракт GET ${value.path}`,expectation:t,basis:t,steps:[{op:'api_get',value}]}:null,reason:reason||'Укажите GET, локальный путь, HTTP-статус и точный JSON-контракт.'});
 const m=t.match(/^GET\s+(\/(?!\/)[a-zA-Z0-9/_-]{1,150})\s+возвращает\s+HTTP\s+(\d{3})\s+и\s+JSON[-‑– ](объект|массив)\s+(.+?)\.?$/iu);
 if(!m)return result(null);
 const [,path,rawStatus,rawShape,tail]=m,status=Number(rawStatus);
 if(path.includes('//')||status<100||status>599)return result(null);
 if(norm(rawShape)==='объект'){
  const keysMatch=tail.match(/^с обязательными ключами\s+([a-zA-Z0-9_-]{1,40}(?:\s*,\s*[a-zA-Z0-9_-]{1,40})*)(?:;\s*типы\s+(.+))?$/iu);
  if(!keysMatch)return result(null);
  const keys=keysMatch[1].split(/\s*,\s*/);
  if(keys.length>12||new Set(keys).size!==keys.length)return result(null);
  const propertyTypes=keysMatch[2]?.split(/\s*,\s*/).map(x=>{const m=x.match(/^([a-zA-Z0-9_-]{1,40})\s*:\s*(string|number|integer|boolean|object|array|null)$/);return m?{key:m[1],type:m[2]}:null;});
  if(propertyTypes&&(!propertyTypes.every(x=>x&&keys.includes(x.key))||new Set(propertyTypes.map(x=>x.key)).size!==propertyTypes.length))return result(null,'Укажите типы обязательных ключей без повторов: id: integer, title: string.');
  return result({path,status,keys,shape:'object',...(propertyTypes?{propertyTypes}:{})});
 }
 const n=tail.match(/^минимум из\s+(\d+)\s+элемент(?:а|ов)?$/iu);
 if(!n||Number(n[1])>200)return result(null);
 return result({path,status,keys:[],shape:'array',minItems:Number(n[1])});
}

export function compileKnownRequirement(req,inventory,opts={},criteria=[]){
 const api=compileAPIRequirement(req);if(api)return api;
 const form=compileFormContract(req,inventory,opts);if(form)return form;
 const t=req.text,count=countOf(t),card=cardGroup(inventory),search=searchOf(t),category=categoryOf(t),dir=dirOf(t),reset=/сброс|очист[ки]|reset/i.test(t),initial=/изначальн|первоначальн|до (?:поиска|фильтрац)/i.test(t);let steps,title,reason;
 const result=()=>({recognized:true,case:steps?{title,expectation:t,basis:t,steps}:null,reason:reason||'Не удалось однозначно определить нужные элементы и проверку.'});
 if(reset&&count!==null&&/поиск/i.test(t)){
  title='Восстановление каталога после сброса';const input=searchInput(inventory),button=input&&searchButton(inventory,input,opts);const inline=resetQueryOf(t),empty=criteria.find(r=>searchOf(r.text)!==undefined&&countOf(r.text)===0&&(!inline||searchOf(r.text)===inline));const query=inline&&describesEmpty(t)?inline:empty&&searchOf(empty.text);const categoryReq=criteria.find(r=>categoryOf(r.text)&&countOf(r.text)>0);const categoryName=categoryReq&&categoryOf(categoryReq.text),category=categoryName&&categoryControl(inventory,categoryName,opts);const needsFilter=/фильтр/i.test(t);
  if(!card||!input||!button||!query||needsFilter&&(!category||category.type!=='checkbox')){reason='Для доказательного сброса укажите точный запрос без результатов и, при сбросе фильтров, существующую категорию с ожидаемым количеством. Нужна доступная форма поиска.';return result();}
  steps=[{op:'capture_list',target:card.id}];if(needsFilter)steps.push({op:'check',target:category.id},{op:'assert_changed_list',target:card.id},{op:'assert_count',target:card.id,value:countOf(categoryReq.text)});steps.push({op:'fill',target:input.id,value:query},{op:'click',target:button.id},{op:'assert_count',target:card.id,value:0});
  const resetControl=one(inventory.filter(r=>visible(r)&&['button','link'].includes(r.type)&&/^(сбросить(?: всё| все| фильтры| поиск)?|очистить(?: всё| все| фильтры| поиск)?|reset(?: all| filters)?|clear all)$/i.test(r.name)&&(!r.submit||opts.allowGetForm&&r.safeGet)&&(r.type!=='link'||r.href)));
  // Use separate controls when both search and filter have independent state.
  const canClick=r=>visible(r)&&['button','link'].includes(r.type)&&(!r.submit||opts.allowGetForm&&r.safeGet)&&(r.type!=='link'||r.href);const clearSearch=one(inventory.filter(r=>canClick(r)&&/^(очистить(?: поиск)?|clear search)$/i.test(r.name)&&(!r.formKey||r.formKey===input.formKey)));const clearFilter=one(inventory.filter(r=>canClick(r)&&/^(сбросить(?: фильтры)?|reset filters)$/i.test(r.name)));if(resetControl&&/всё|все|all/i.test(resetControl.name))steps.push({op:'click',target:resetControl.id});else{if(clearSearch)steps.push({op:'click',target:clearSearch.id});else steps.push({op:'fill',target:input.id,value:''},{op:'click',target:button.id});if(needsFilter)steps.push(clearFilter?{op:'click',target:clearFilter.id}:{op:'uncheck',target:category.id});}
  steps.push({op:'assert_count',target:card.id,value:count},{op:'assert_saved_list',target:card.id});if(steps.length>12){steps=null;reason='Сценарий сброса превышает лимит шагов; добавьте две отдельные проверки.';}return result();
 }
 if(reset){const state=compileStateReset(req,inventory,opts,criteria);if(state)return state;reason='Для сброса списка нужны исходный список, изменённое состояние и восстановление. Для счётчика или поля формы укажите точные исходное, изменённое и конечное значения и кнопки.';return result();}
 if(/найдено\s+товар|всего\s+(?:товар|в каталоге)|total\s+(?:products|items)/i.test(t)&&count!==null&&!/карточ/i.test(t)){title='Общее количество найденных товаров';const counter=one(inventory.filter(r=>r.type==='counter'&&visible(r)));if(!counter){reason='Не найден однозначный счётчик общего количества товаров; карточки на странице не заменяют его.';return result();}if(search!==undefined){const input=searchInput(inventory),button=input&&searchButton(inventory,input,opts);if(!input||!button){reason='Нет однозначной формы поиска.';return result();}steps=[{op:'fill',target:input.id,value:search},{op:'click',target:button.id}];}else if(initial||/^\s*(?:найдено|всего|total)/i.test(t)||/^сч[её]тчик\s+[«"“]?найдено товаров[»"”]?\s+показывает/i.test(t))steps=[];else{reason='Укажите действие, предшествующее проверке счётчика.';return result();}steps.push({op:'assert_total_count',target:counter.id,value:count});return result();}
 if(search!==undefined&&(count!==null||/содержат|содержит|совпада|contains/i.test(t))){title=`Поиск «${search}»`;const input=searchInput(inventory),button=input&&searchButton(inventory,input,opts);if(!card||!input||!button){reason='Нет однозначной группы карточек или доступной кнопки поиска. Проверьте разрешение безопасных GET-форм.';return result();}steps=[{op:'fill',target:input.id,value:search},{op:'click',target:button.id}];if(count!==null)steps.push({op:'assert_count',target:card.id,value:count});if(count===null||count>0)steps.push({op:'assert_all_contains',target:titleGroup(inventory,card).id,value:search});return result();}
 if(category&&count!==null){title=`Фильтрация: ${category}`;const r=categoryControl(inventory,category,opts);if(!r||!card){reason=`Категория «${category}» не найдена однозначно среди элементов управления. Подмена другой категорией запрещена.`;return result();}steps=[actionFor(r)];if(['checkbox','radio'].includes(r.type))steps.push({op:'assert_checked',target:r.id,value:true});steps.push({op:'assert_count',target:card.id,value:count});if(count>0&&/только|соответствующ/i.test(t)){if(!(card.sample||[]).some(x=>norm(x).includes(norm(category)))){steps=null;reason=`Категория «${category}» найдена, но принадлежность карточек категории не видна в их тексте. Укажите ожидаемые названия товаров или отдельный контракт API.`;return result();}steps.push({op:'assert_all_contains',target:card.id,value:category});}return result();}
 if(dir){title=dir==='asc'?'Сортировка по возрастанию цены':'Сортировка по убыванию цены';const action=sortControl(inventory,dir,opts);if(!action||!card){reason='Не найдена однозначная кнопка/опция сортировки и группа карточек.';return result();}steps=[action,{op:'assert_sorted_prices',target:card.id,value:dir}];return result();}
 if(initial&&count!==null&&!/найдено|всего в каталоге/i.test(t)){title='Начальное количество карточек';if(!card){reason='Не найдена однозначная группа карточек.';return result();}steps=[{op:'assert_count',target:card.id,value:count}];return result();}
 return {recognized:false};
}
export function checkRequirementCase(c,req,inventory){
 const count=countOf(req.text),search=searchOf(req.text),category=categoryOf(req.text),dir=dirOf(req.text),reset=/сброс|очистк|reset/i.test(req.text),refs=new Map(inventory.map(r=>[r.id,r]));const steps=c.steps;
 if(count!==null&&!steps.some(s=>['assert_count','assert_total_count'].includes(s.op)&&s.value===count))throw new Error('В шаге проверки отсутствует точное количество из требования.');
 if(search!==undefined&&!steps.some(s=>s.op==='fill'&&s.value===search))throw new Error('Поисковый запрос не совпадает с требованием.');
 if(category&&!reset&&!steps.some(s=>actionOps.has(s.op)&&norm(refs.get(s.target)?.name)===norm(category)))throw new Error('Категория не совпадает с требованием.');
 if(dir&&!steps.some(s=>s.op==='assert_sorted_prices'&&s.value===dir))throw new Error('Не проверяется требуемый порядок цен.');
 if(reset){const clear=steps.findIndex(s=>s.op==='fill'&&s.value===''),set=steps.findIndex(s=>s.op==='fill'&&s.value!==''),clickReset=steps.findIndex(s=>s.op==='click'&&/сброс|очист|reset/i.test(refs.get(s.target)?.name||'')),filter=steps.findIndex(s=>['check','select'].includes(s.op)||s.op==='click'&&/категори|фильтр/i.test(refs.get(s.target)?.name||''));const resetAt=Math.max(clear,clickReset);if(/поиск/i.test(req.text)&&!(set>=0&&resetAt>set))throw new Error('Сначала необходимо применить поиск, затем сбросить его.');if(/фильтр/i.test(req.text)&&!(filter>=0&&(clickReset>filter||steps.some((s,i)=>i>filter&&s.op==='uncheck'))))throw new Error('Сначала необходимо применить фильтр и затем снять его.');if(!steps.slice(resetAt+1).some(s=>s.op==='assert_saved_list'||s.op==='assert_count'))throw new Error('Нет проверки результата после сброса.');}
}
export function requirementWarnings(req,c,inventory){if(!c)return [];const count=countOf(req.text);if(count===null||!/изначальн|первоначальн/i.test(req.text))return [];const r=inventory.find(r=>r.id===c.steps.find(s=>['assert_count','assert_total_count'].includes(s.op))?.target);return Number.isInteger(r?.count)&&r.count!==count?[`Требование ${req.id}: ожидается ${count}, при исследовании обнаружено ${r.count} карточек. Сверьте тестовые данные и пагинацию; несоответствие ещё не является подтверждённым багом.`]:[];}
