import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ApiError } from './store.mjs';

const cookieName='penalty_session';
const maxBody=128*1024;
const staticFiles=new Map([
  ['/','lobby.html'], ['/lobby.html','lobby.html'], ['/assets/lobby-client.js','assets/lobby-client.js'],
  ['/assets/gameplay-en.gif','assets/gameplay-en.gif']
]);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.gif':'image/gif'};
const getToken=req=>req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
const err=(status,message)=>{throw new ApiError(status,message)};
async function body(req) {
  if(req.headers['content-type']?.split(';')[0]!=='application/json') err(415,'Envie JSON.');
  let count=0; const chunks=[];
  for await (const chunk of req) {
    count+=chunk.length;
    if(count>maxBody) { err(413,'Pedido grande demais.'); }
    chunks.push(chunk);
  }
  try {
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!data||typeof data!=='object'||Array.isArray(data)) throw Error();
    return data;
  } catch {err(400,'Pedido inválido.');}
}
export function createLobbyServer({store,root,origin,secureCookies=true}) {
  const rates=new Map();let authRunning=0;
  function rate(key,limit,period) {
    const now=Date.now();
    if(rates.size>4096) for(const [k,v] of rates) if(v.end<=now) rates.delete(k);
    let v=rates.get(key);
    if(!v||v.end<=now){if(rates.size>8192)err(429,'Muitos pedidos. Tente mais tarde.');v={n:0,end:now+period};rates.set(key,v);}
    if(++v.n>limit) err(429,'Muitas tentativas. Tente mais tarde.');
  }
  function json(res,status,data) {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify(data));
  }
  const cookie=(token,maxAge)=>cookieName+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+(secureCookies?'; Secure':'');
  const server=createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if(secureCookies)res.setHeader('Strict-Transport-Security','max-age=31536000');
    try {
      const url=new URL(req.url,'http://local.invalid'),path=url.pathname,method=req.method;
      if(!path.startsWith('/api/')){
        if(method!=='GET'||!staticFiles.has(path))err(404,'Página não encontrada.');
        const file=staticFiles.get(path),ext=file.slice(file.lastIndexOf('.'));
        const data=await readFile(resolve(root,file));
        res.writeHead(200,{'Content-Type':types[ext],'Cache-Control':'no-cache'});res.end(data);return;
      }
      if(!['GET','POST'].includes(method))err(405,'Método não permitido.');
      if(method==='POST'&&(req.headers.origin!==origin||req.headers['x-penalty-request']!=='1'))err(403,'Origem não autorizada.');
      const token=getToken(req);
      const ip=req.socket.remoteAddress??'unknown'; // never trust arbitrary forwarded headers
      rate('api:'+ip,300,60000);
      if(method==='POST'&&['/api/register','/api/login','/api/recover'].includes(path)){
        rate('auth:'+ip,20,900000);
        const b=await body(req);
        if(typeof b.username==='string'&&b.username.length<=24)rate('name:'+b.username.toLowerCase(),8,900000);
        if(authRunning>=4)err(429,'Servidor ocupado. Tente de novo.');
        authRunning++;
        try{
          const result=path==='/api/register'?await store.register(b.username,b.password):path==='/api/login'?await store.login(b.username,b.password):await store.recover(b.username,b.code,b.password);
          res.setHeader('Set-Cookie',cookie(result.token,14*86400));
          const {user,recoveryCode}=result;json(res,path==='/api/register'?201:200,{user,recoveryCode});return;
        }finally{authRunning--;}
      }
      if(method==='POST'&&path==='/api/logout'){
        store.logout(token);res.setHeader('Set-Cookie',cookie('',0));json(res,200,{ok:true});return;
      }
      const user=store.authenticate(token);
      if(method==='GET'&&path==='/api/me'){json(res,200,{user:user??null});return;}
      if(!user)err(401,'Entre na sua conta.');
      if(method==='GET'&&path==='/api/daily'){json(res,200,store.getDaily(user.id,url.searchParams.get('mode')));return;}
      if(method==='POST'&&path==='/api/guess'){
        rate('guess:'+user.id,90,60000);const b=await body(req);json(res,200,store.guess(user.id,b.mode,b.day,b.name));return;
      }
      if(method==='GET'&&path==='/api/hero/save'){json(res,200,store.getSave(user.id));return;}
      if(method==='POST'&&path==='/api/hero/save'){const b=await body(req);json(res,200,store.putSave(user.id,b.version,b.save));return;}
      err(404,'Rota não encontrada.');
    }catch(e){
      if(res.headersSent||res.destroyed){res.destroy();return;}
      if(e instanceof ApiError){json(res,e.status,{error:e.message});return;}
      console.error('Request failed:',e.code??e.name);json(res,500,{error:'Erro interno. Tente novamente.'});
    }
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  return server;
}
