'use strict';
const http = require('node:http');
const products = Object.freeze([
  { id: 1, title: 'Notebook', price: 75000, inStock: true },
  { id: 2, title: 'Mouse', price: 1500, inStock: true },
  { id: 3, title: 'Keyboard', price: 3200, inStock: false },
]);
const endpoints = [
  ['/api/health', 200, 'JSON object: status, service'],
  ['/api/products', 200, 'JSON array: 3 items'],
  ['/api/products/1', 200, 'JSON object: id, title, price, inStock'],
  ['/api/products/999', 404, 'JSON object: error, message'],
  ['/api/error', 500, 'JSON object: error, message'],
];
const page = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Учебный API — QA</title><style>*{box-sizing:border-box}body{margin:0;background:#f0f3f8;color:#18233a;font:16px/1.5 system-ui,sans-serif}main{max-width:850px;margin:40px auto;padding:24px}h1{font-size:clamp(24px,5vw,36px);line-height:1.2}article{background:white;border:1px solid #dfe5ef;border-radius:12px;padding:16px;margin:12px 0}a{color:#3459bd;overflow-wrap:anywhere}code{font-size:14px;overflow-wrap:anywhere}.status{display:inline-block;margin-left:10px;font-weight:600}small{display:block;color:#546176}</style></head><body><main><h1>Учебный API</h1><p>Локальный сервер с синтетическими данными. Только GET-запросы. Ответы 404 и 500 предусмотрены контрактом.</p>${endpoints.map(([path,status,desc])=>`<article><a href="${path}"><code>GET ${path}</code></a><span class="status">HTTP ${status}</span><small>${desc}</small></article>`).join('')}</main></body></html>`;
function handler(req,res) {
  const path = new URL(req.url,'http://127.0.0.1').pathname;
  const json = (status, data) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); res.end(JSON.stringify(data)); };
  if (req.method !== 'GET') {res.setHeader('Allow','GET'); return json(405,{error:'METHOD_NOT_ALLOWED',message:'Only GET is supported'});}
  if (path === '/') {res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"});return res.end(page);}
  if (path === '/favicon.ico') {res.writeHead(204);return res.end();}
  if (path === '/api/health') return json(200,{status:'ok',service:'qa-demo-api'});
  if (path === '/api/products') return json(200,products);
  if (path === '/api/error') return json(500,{error:'INTERNAL_ERROR',message:'Intentional test response'});
  const match=path.match(/^\/api\/products\/(\d+)$/);
  if(match){const product=products.find(p=>String(p.id)===match[1]);return product?json(200,product):json(404,{error:'NOT_FOUND',message:'Product not found'});}
  return json(404,{error:'NOT_FOUND',message:'Endpoint not found'});
}
function createServer(){return http.createServer(handler);}
if(require.main===module){const port=Number(process.env.PORT||4107);if(!Number.isInteger(port)||port<1||port>65535){console.error('Invalid PORT');process.exit(1);}const server=createServer();server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Port ${port} is already in use. Choose another PORT.`:e.message);process.exitCode=1;});server.listen(port,'127.0.0.1',()=>console.log(`QA demo: http://127.0.0.1:${port}/`));}
module.exports={createServer};
