import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { inflateRawSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';

// Import only a reviewed static build. Never install dependencies or execute uploaded Node code.
const MIME = { '.html':'text/html; charset=utf-8','.htm':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.avif':'image/avif' };
const MAX=20*1024*1024, EXPANDED=50*1024*1024;
const bad = message => { throw new Error(message); };
const idOK = id => typeof id==='string' && /^[a-f0-9-]{36}$/.test(id);
const safeName = name => name.length<=240 && !name.startsWith('/') && !name.includes('\\') && name.split('/').filter(Boolean).every(s=>s!=='.'&&s!=='..'&&!s.startsWith('.')&&!/[\x00-\x1f<>:"|?*]/.test(s)&&!/[. ]$/.test(s)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s));
function crc32(buf){let c=0xffffffff;for(const byte of buf){c^=byte;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
export function readStaticZip(buf){
 if(!Buffer.isBuffer(buf)||buf.length<22||buf.length>MAX)bad('ZIP должен быть не больше 20 МБ.');
 let e=-1;for(let i=buf.length-22;i>=Math.max(0,buf.length-65557);i--)if(buf.readUInt32LE(i)===0x06054b50&&i+22+buf.readUInt16LE(i+20)===buf.length){e=i;break;}
 if(e<0||buf.readUInt16LE(e+4)||buf.readUInt16LE(e+6))bad('Нужен обычный однодисковый ZIP.');
 const count=buf.readUInt16LE(e+10),size=buf.readUInt32LE(e+12),start=buf.readUInt32LE(e+16);
 if(!count||count>1200||buf.readUInt16LE(e+8)!==count||start+size!==e)bad('ZIP64, повреждённые или слишком большие архивы не поддерживаются.');
 let at=start,total=0;const entries=new Map(),seen=new Set();
 for(let i=0;i<count;i++){
  if(at+46>e||buf.readUInt32LE(at)!==0x02014b50)bad('Повреждённая таблица ZIP.');
  const flags=buf.readUInt16LE(at+8),method=buf.readUInt16LE(at+10),crc=buf.readUInt32LE(at+16),compressed=buf.readUInt32LE(at+20),length=buf.readUInt32LE(at+24),n=buf.readUInt16LE(at+28),x=buf.readUInt16LE(at+30),c=buf.readUInt16LE(at+32),attrs=buf.readUInt32LE(at+38),offset=buf.readUInt32LE(at+42);
  if(at+46+n+x+c>e||!n||(flags&1)||![0,8].includes(method)||((attrs>>>16)&0xf000)===0xa000)bad('Зашифрованные файлы и ссылки в ZIP не поддерживаются.');
  const name=buf.subarray(at+46,at+46+n).toString('utf8');at+=46+n+x+c;
  if(!safeName(name)||name.includes('\ufffd')||name.includes('//'))bad('Недопустимый путь в ZIP. Архивируйте только готовую сборку без скрытых файлов.');
  const key=name.toLowerCase();if(seen.has(key))bad('Повторяющийся путь в ZIP.');seen.add(key);
  if(name.endsWith('/'))continue;
  total+=length;if(total>EXPANDED||length>12*1024*1024)bad('Распакованный ZIP превышает лимит 50 МБ или 12 МБ на файл.');
  if(offset+30>start||buf.readUInt32LE(offset)!==0x04034b50)bad('Повреждённый локальный заголовок ZIP.');
  const ln=buf.readUInt16LE(offset+26),lx=buf.readUInt16LE(offset+28),pos=offset+30+ln+lx;
  if(pos+compressed>start||buf.subarray(offset+30,offset+30+ln).toString('utf8')!==name||buf.readUInt16LE(offset+8)!==method)bad('Несовпадение заголовков ZIP.');
  // Refuse source trees rather than silently serving an incomplete application.
  entries.set(name,{length,crc,method,bytes:buf.subarray(pos,pos+compressed)});
 }
 if(at!==e)bad('Некорректная таблица ZIP.');
 const candidates=[...entries.keys()].filter(n=>n.endsWith('index.html')&&n.split('/').at(-1)==='index.html').map(n=>n.slice(0,-'index.html'.length));
 const build=candidates.filter(p=>/(?:^|\/)(?:dist|out|build)\/$/.test(p));
 const sorted=(build.length?build:candidates).sort((a,b)=>a.split('/').length-b.split('/').length||a.localeCompare(b));
 if(!sorted.length)bad('Не найден index.html. Для React/Vite архивируйте dist, для серверного приложения используйте URL.');
 if(!build.length&&[...entries.keys()].some(n=>n.split('/').at(-1)==='package.json'))bad('Это архив исходников. Запустите проект по URL или загрузите только готовую сборку.');
 const base=sorted[0];if(sorted.length>1&&sorted[1].split('/').length===base.split('/').length)bad('В архиве несколько приложений. Загрузите одну сборку.');
 if(entries.has(base+'package.json')||entries.has(base+'vite.config.js')||entries.has(base+'next.config.js'))bad('Это исходники, а не готовая статическая сборка. Сначала соберите сайт или подключите его по URL.');
 const files=new Map();
 for(const [name,v] of entries){if(!name.startsWith(base))continue;const rel=name.slice(base.length);if(!MIME[path.extname(rel).toLowerCase()]||rel.split('/').some(s=>['node_modules','private','secrets','src'].includes(s.toLowerCase())))continue;
  let content;try{content=v.method===0?Buffer.from(v.bytes):inflateRawSync(v.bytes,{maxOutputLength:Math.max(1,v.length)});}catch{bad('Не удалось распаковать '+rel);}
  if(content.length!==v.length||crc32(content)!==v.crc)bad('Контрольная сумма файла не совпала.');files.set(rel,content);
 }
 if(!files.has('index.html')||files.size>500)bad('Нет index.html или слишком много файлов.');
 const html=files.get('index.html').toString('utf8');if(/<script\b[^>]*\bsrc\s*=\s*["'][^"']*(?:\/src\/|\.(?:tsx?|jsx)(?:[?"']))/i.test(html))bad('Сборка ссылается на исходный TS/JSX. Используйте dist.');
 return files;
}
export function createImports(root){const listeners=new Map();
 async function save(buf){const files=readStaticZip(buf),id=randomUUID(),dir=path.join(root,id);await fs.mkdir(dir,{recursive:true});try{for(const [name,bytes] of files){const dest=path.join(dir,...name.split('/'));await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes,{flag:'wx'});}return {id,count:files.size};}catch(e){await fs.rm(dir,{recursive:true,force:true});throw e;}}
 async function start(id){if(!idOK(id))bad('Некорректный ID сборки.');if(listeners.has(id))return listeners.get(id).url;if(listeners.size>=20)bad('Открыто слишком много импортированных сборок. Перезапустите агент.');const dir=path.join(root,id);await fs.access(path.join(dir,'index.html'));
  const server=http.createServer(async(req,res)=>{try{const p=server.address().port;if(req.headers.host!==`127.0.0.1:${p}`||req.method!=='GET'){res.writeHead(403);return res.end();}const u=new URL(req.url,`http://127.0.0.1:${p}`);let rel=decodeURIComponent(u.pathname).slice(1)||'index.html';if(!safeName(rel)||rel.includes('//')){res.writeHead(403);return res.end();}if(rel.endsWith('/'))rel+='index.html';if(!path.extname(rel))rel+='/index.html';const type=MIME[path.extname(rel).toLowerCase()];if(!type){res.writeHead(404);return res.end();}const bytes=await fs.readFile(path.join(dir,...rel.split('/')));res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"});res.end(bytes);}catch{res.writeHead(404);res.end('Файл не найден');}});
  await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok);});const url=`http://127.0.0.1:${server.address().port}/`;listeners.set(id,{server,url});return url;}
 function close(){for(const {server} of listeners.values())server.close();listeners.clear();}
 async function stop(id){if(!idOK(id))bad('Некорректный ID сборки.');const entry=listeners.get(id);if(entry){await new Promise(ok=>entry.server.close(ok));listeners.delete(id);}}
 return {save,start,close,stop};
}
