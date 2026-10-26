import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { recommend, InputError } from './recommend.mjs';
import { createStore } from './store.mjs';

const MIME = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const allowedHost = (host) => /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host ?? '');
const safeHeaders = {
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'Cache-Control':'no-store'
};

async function body(req) {
  if (!(req.headers['content-type'] ?? '').startsWith('application/json')) throw new InputError('请使用JSON请求',415);
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) throw new InputError('提交内容过大',413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new InputError('JSON格式不正确'); }
}

function validateEntry(data, catalog, kind) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new InputError('内容格式不正确');
  if (!catalog.canteens.some(c => c.id === data.canteenId)) throw new InputError('请选择有效食堂');
  if (typeof data.text !== 'string' || data.text.trim().length < 2 || data.text.trim().length > 1000) throw new InputError('内容须为2至1000字');
  const row={canteenId:data.canteenId,text:data.text.trim()};
  if (kind === 'corrections') {
    if (!['menu','price','hours','location','other'].includes(data.field)) throw new InputError('请选择纠错类型');
    row.field=data.field;
  }
  return row;
}

export async function createApp({root, storeFile, masterApiUrl} = {}) {
  const masterApiBase=masterApiUrl ?? process.env.CHISHA_MASTER_API_URL ?? 'http://127.0.0.1:8787';
  const base=resolve(root ?? new URL('..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
  const catalog=JSON.parse(await readFile(resolve(base,'data/catalog.json'),'utf8'));
  const demo=JSON.parse(await readFile(resolve(base,'data/demo-meals.json'),'utf8'));
  const publicDir=resolve(base,'public');
  const store=createStore(storeFile ?? resolve(base,'data/local/state.json'));
  const token=randomBytes(24).toString('hex');
  const json=(res,status,value)=>{res.writeHead(status,{...safeHeaders,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};

  return createServer(async(req,res)=>{
    try {
      if (!allowedHost(req.headers.host)) throw new InputError('仅允许本机访问',403);
      const url=new URL(req.url,'http://' + req.headers.host);
      if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) throw new InputError('不允许跨来源访问',403);
      if (url.pathname.startsWith('/master-api/')) {
        const upstreamPath='/api/'+url.pathname.slice('/master-api/'.length);
        if (!/^(health|recommendations|reviews(?:\/[^/]+(?:\/(?:vote|replies))?)?|reports|submissions|me\/(?:profile|favorites|dining-history(?:\/[^/]+)?)|admin\/(?:reports|submissions)(?:\/[^/]+\/resolve)?|campuses\/shnu-fengxian\/(?:map|stalls)|auth\/(?:session|login|logout|register)|admin\/(?:login|session|logout|maps\/shnu-fengxian|stalls(?:\/[^/]+(?:\/dishes)?)?|invites|uploads)|uploads\/[a-f0-9-]+\.(?:png|jpg|webp|gif))$/i.test(upstreamPath.slice(5))) throw new InputError('接口不存在',404);
        const chunks=[];
        let size=0;
        if (!['GET','HEAD'].includes(req.method)) for await (const chunk of req) {
          size+=chunk.length;
          if(size>12*1024*1024) throw new InputError('提交内容过大',413);
          chunks.push(chunk);
        }
        const headers={};
        if (req.headers.origin) headers.origin=req.headers.origin;
        if (req.headers.cookie) headers.cookie=req.headers.cookie;
        if (req.headers['content-type']) headers['content-type']=req.headers['content-type'];
        const upstream=await fetch(masterApiBase+upstreamPath+url.search,{method:req.method,headers,body:chunks.length?Buffer.concat(chunks):undefined,redirect:'manual',signal:AbortSignal.timeout(10000)});
        const responseHeaders={...safeHeaders,'Content-Type':upstream.headers.get('content-type')||'application/json; charset=utf-8'};
        const cookies=upstream.headers.getSetCookie?.()||[];
        if(cookies.length)responseHeaders['Set-Cookie']=cookies;
        res.writeHead(upstream.status,responseHeaders);
        res.end(req.method==='HEAD'?undefined:Buffer.from(await upstream.arrayBuffer()));
        return;
      }
      if (!['GET','HEAD'].includes(req.method)) {
        if (req.headers['x-chisha-token'] !== token) throw new InputError('页面会话已更新，请刷新重试',403);
      }
      if (url.pathname.startsWith('/api/')) {
        if (req.method === 'GET' && url.pathname === '/api/config') return json(res,200,{token,mode:'local-single-user',aiConnected:false});
        if (req.method === 'GET' && url.pathname === '/api/catalog') return json(res,200,catalog);
        if (req.method === 'GET' && url.pathname === '/api/health') return json(res,200,{ok:true,version:'0.1.0',campus:'fengxian'});
        if (req.method === 'POST' && url.pathname === '/api/recommendations') return json(res,200,recommend(catalog,demo,await body(req)));
        const match=url.pathname.match(/^\/api\/(notes|corrections)(?:\/([0-9a-f-]+))?$/);
        if (match) {
          const [,kind,id]=match;
          if (req.method === 'GET' && !id) return json(res,200,(await store.read())[kind]);
          if (req.method === 'POST' && !id) return json(res,201,await store.add(kind,validateEntry(await body(req),catalog,kind)));
          if (req.method === 'DELETE' && id) {
            const removed=await store.remove(kind,id);
            return json(res,removed?200:404,removed?{ok:true}:{error:'记录不存在'});
          }
        }
        return json(res,404,{error:'接口不存在'});
      }
      if (!['GET','HEAD'].includes(req.method)) return json(res,405,{error:'不支持的请求方式'});
      const requested=decodeURIComponent(url.pathname);
      const file=resolve(publicDir,'.' + (requested === '/' ? '/index.html' : requested));
      if (!file.startsWith(publicDir+sep) || requested.includes('\\')) throw new InputError('路径不可访问',403);
      const mime=MIME[extname(file)];
      if (!mime) return json(res,404,{error:'文件不存在'});
      try {
        const bytes=await readFile(file);
        res.writeHead(200,{...safeHeaders,'Content-Type':mime});
        res.end(req.method === 'HEAD'?undefined:bytes);
      } catch(e) { if(e.code==='ENOENT') return json(res,404,{error:'文件不存在'}); throw e; }
    } catch(e) {
      const status=e instanceof InputError?e.status:500;
      if(status===500) console.error(e);
      if(!res.headersSent) json(res,status,{error:status===500?'本机服务暂时无法完成请求，请稍后重试':e.message});
      else res.end();
    }
  });
}
