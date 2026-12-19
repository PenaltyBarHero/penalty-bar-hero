import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from '../server/store.mjs';
import { createLobbyServer } from '../server/http.mjs';

const pass='Long unique test password';
const nextPass='Another unique test password';
const fresh=()=>createStore(':memory:');
const rejectsStatus=(promise,status)=>assert.rejects(promise,e=>e.status===status);
function solve(store,id,mode) {
  let s=store.getDaily(id,mode);
  assert.equal(Object.hasOwn(s,'answer'),false);
  for(const name of s.options){
    s=store.guess(id,mode,s.day,name);
    if(s.won)return s;
  }
  throw Error('Missing answer');
}
test('accounts start at zero, credentials are checked, and sessions revoke',async()=>{
  const s=fresh();
  try{
    await rejectsStatus(s.register('bad_name','short'),400);
    const a=await s.register('Player_One',pass);
    assert.deepEqual({...a.user},{id:1,username:'Player_One',gems:0});
    assert.equal(a.recoveryCode.length,43);
    await rejectsStatus(s.register('PLAYER_ONE',pass),409);
    await rejectsStatus(s.login('player_one','wrong'),401);
    const b=await s.login('player_one',pass);
    assert.notEqual(a.token,b.token);
    assert.equal(s.authenticate(b.token).id,a.user.id);
    s.logout(b.token);assert.equal(s.authenticate(b.token),null);
    assert.ok(s.authenticate(a.token));
  }finally{s.close();}
});
test('recovery rotates code and invalidates all old sessions and passwords',async()=>{
  const s=fresh();
  try{
    const a=await s.register('recover_me',pass),b=await s.login('recover_me',pass);
    await rejectsStatus(s.recover('recover_me','A'.repeat(43),nextPass),401);
    const r=await s.recover('recover_me',a.recoveryCode,nextPass);
    assert.notEqual(r.recoveryCode,a.recoveryCode);
    assert.equal(s.authenticate(a.token),null);assert.equal(s.authenticate(b.token),null);
    assert.equal(s.authenticate(r.token).id,a.user.id);
    await rejectsStatus(s.recover('recover_me',a.recoveryCode,pass),401);
    await rejectsStatus(s.login('recover_me',pass),401);
    assert.ok((await s.login('recover_me',nextPass)).token);
  }finally{s.close();}
});
test('daily reward is awarded exactly once, Thursday doubles, Friday resets, accounts independent',async()=>{
  let t=new Date('2026-12-17T13:00:00Z');
  const s=createStore(':memory:',{now:()=>t});
  try{
    const a=(await s.register('thursday_one',pass)).user,b=(await s.register('thursday_two',pass)).user;
    const c=solve(s,a.id,'club');
    assert.equal(c.reward,2);assert.equal(c.gems,2);
    assert.equal(s.guess(a.id,'club',c.day,c.attempts.at(-1).name).gems,2);
    const p=solve(s,a.id,'player');
    assert.equal(p.reward,2);assert.equal(p.gems,4);
    assert.equal(s.getDaily(b.id,'club').attempts.length,0);assert.equal(s.account(b.id).gems,0);
    t=new Date('2026-12-18T13:00:00Z');
    assert.throws(()=>s.guess(a.id,'club',c.day,c.options[0]),e=>e.status===409);
    assert.equal(s.getDaily(a.id,'club').attempts.length,0);
    assert.equal(solve(s,a.id,'club').gems,5);
    assert.equal(solve(s,b.id,'club').gems,1);
  }finally{s.close();}
});
test('duplicate guesses do not change attempt history or balance',async()=>{
  const s=fresh();
  try{
    const a=(await s.register('duplicate',pass)).user, first=s.getDaily(a.id,'player');
    const chosen=first.options[0], guess=s.guess(a.id,'player',first.day,chosen);
    assert.deepEqual(s.guess(a.id,'player',first.day,chosen),guess);
    assert.throws(()=>s.getDaily(a.id,'invalid'),e=>e.status===400);
  }finally{s.close();}
});
test('personal saves reject stale versions, and cannot credit the wallet',async()=>{
  const s=fresh();
  try{
    const a=(await s.register('save_one',pass)).user,b=(await s.register('save_two',pass)).user;
    assert.equal(s.getSave(a.id).version,0);
    const r=s.putSave(a.id,0,{level:3,coins:200});
    assert.equal(r.version,1);assert.deepEqual(s.getSave(a.id).save,{level:3,coins:200});
    assert.equal(s.getSave(b.id).save,null);
    assert.throws(()=>s.putSave(a.id,0,{level:100}),e=>e.status===409);
    assert.throws(()=>s.putSave(a.id,1,{crystals:999999}),e=>e.status===400);
    assert.throws(()=>s.putSave(a.id,1,{gems:999999}),e=>e.status===400);
    assert.equal(s.account(a.id).gems,0);
  }finally{s.close();}
});
test('SQLite persists accounts, progress, sessions and wallet after restart; secrets not stored in plain text',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'penalty-lobby-')),file=join(dir,'test.sqlite');let s=createStore(file);
  try{
    const a=await s.register('persist_user',pass), p=solve(s,a.user.id,'player');
    s.putSave(a.user.id,0,{level:2});s.close();s=createStore(file);
    assert.equal(s.authenticate(a.token).username,'persist_user');
    assert.equal(s.account(a.user.id).gems,p.reward);
    assert.equal(s.getDaily(a.user.id,'player').won,true);
    assert.equal(s.getSave(a.user.id).save.level,2);
    const d=new DatabaseSync(file);
    const row=d.prepare('SELECT * FROM accounts').get(),sess=d.prepare('SELECT * FROM sessions').get();
    assert.notEqual(row.password_hash,pass);assert.equal(row.password_hash.length,64);
    assert.notEqual(row.recovery_hash,a.recoveryCode);assert.notEqual(sess.token_hash,a.token);
    d.close();
  }finally{s.close();rmSync(dir,{recursive:true,force:true});}
});
test('expired sessions cannot access account',async()=>{
  let time=new Date('2026-12-19T13:00:00Z');const s=createStore(':memory:',{now:()=>time});
  try{
    const a=await s.register('expiry',pass);time=new Date(time.getTime()+14*86400000);
    assert.equal(s.authenticate(a.token),null);
  }finally{s.close();}
});
test('HTTP integration: cookies, CSRF, account isolation, daily reward and safe routes',async()=>{
  const store=fresh(),origin='http://127.0.0.1:8787';
  const server=createLobbyServer({store,root:new URL('../',import.meta.url).pathname,origin,secureCookies:true});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const post=(path,b,cookie,src=origin)=>fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Penalty-Request':'1',Origin:src,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(b)});
  const get=(path,cookie)=>fetch(base+path,{headers:cookie?{Cookie:cookie}:{}});
  try{
    assert.equal((await get('/')).status,200);
    assert.equal((await get('/server/store.mjs')).status,404);
    assert.equal((await get('/private-data/lobby.sqlite')).status,404);
    assert.equal((await get('/api/daily?mode=club')).status,401);
    assert.equal((await post('register',{username:'api_user',password:pass},null,'https://different.example')).status,403);
    const reg=await post('register',{username:'api_user',password:pass});
    assert.equal(reg.status,201);const cookieHeader=reg.headers.get('set-cookie');
    assert.match(cookieHeader,/HttpOnly/);assert.match(cookieHeader,/SameSite=Strict/);assert.match(cookieHeader,/Secure/);
    const cookie=cookieHeader.split(';')[0],r=await reg.json();
    assert.equal(r.user.gems,0);assert.equal(Object.hasOwn(r,'token'),false);
    assert.equal((await (await get('/api/me',cookie)).json()).user.username,'api_user');
    let daily=await (await get('/api/daily?mode=club',cookie)).json();
    for(const name of daily.options){const g=await post('guess',{mode:'club',day:daily.day,name},cookie);assert.equal(g.status,200);daily=await g.json();if(daily.won)break;}
    assert.ok(daily.won);const previous=daily.gems;
    const replay=await (await post('guess',{mode:'club',day:daily.day,name:daily.attempts.at(-1).name},cookie)).json();
    assert.equal(replay.gems,previous);
    assert.equal((await post('hero/save',{version:0,save:{gems:100000}},cookie)).status,400);
    assert.equal((await post('hero/save',{version:0,save:{level:2}},cookie)).status,200);
    const second=await post('register',{username:'api_other',password:pass});
    const secondCookie=second.headers.get('set-cookie').split(';')[0];
    assert.equal((await (await get('/api/hero/save',secondCookie)).json()).save,null);
    assert.equal((await (await get('/api/me',secondCookie)).json()).user.gems,0);
    assert.equal((await post('logout',{},cookie)).status,200);
    assert.equal((await get('/api/daily?mode=club',cookie)).status,401);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));store.close();}
});
