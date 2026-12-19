import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { clubs, players } from '../assets/football-catalog.js';
import { challengeDay, comparePlayer, compareClub } from '../assets/daily-rules.js';

const derive = promisify(scrypt);
const hash = value => createHash('sha256').update(value).digest('hex');
const secret = () => randomBytes(32).toString('base64url');
const sessionMillis = 14 * 86400000;
export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new ApiError(status, message); };
const usernameKey = name => {
  if (typeof name !== 'string' || !/^[a-zA-Z0-9_]{3,24}$/.test(name)) fail(400, 'Nome de usuário: 3 a 24 letras, números ou _.');
  return name.toLowerCase();
};
const validatePassword = pass => {
  if (typeof pass !== 'string' || pass.length < 12 || Buffer.byteLength(pass) > 128) fail(400, 'Use uma senha exclusiva de 12 a 128 caracteres (máximo 128 bytes).');
};
const scryptOptions = { N:32768, r:8, p:3, maxmem:64*1024*1024 };
async function passwordHash(pass, salt) {
  return Buffer.from(await derive(pass, salt, 32, scryptOptions)).toString('hex');
}
function equalHex(a,b) { return timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex')); }
function modeData(mode) {
  if (mode === 'club') return {key:'club', pool:clubs, compare:compareClub};
  if (mode === 'player') return {key:'name', pool:players, compare:comparePlayer};
  fail(400, 'Modo inválido.');
}
export function createStore(filename, { now = () => new Date() } = {}) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY, username TEXT NOT NULL, username_key TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL, password_hash TEXT NOT NULL, recovery_hash TEXT NOT NULL, gems INTEGER NOT NULL DEFAULT 0 CHECK(gems>=0));
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account_id);
    CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS challenges (day TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('club','player')), answer TEXT NOT NULL, PRIMARY KEY(day,mode));
    CREATE TABLE IF NOT EXISTS daily_progress (account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      day TEXT NOT NULL, mode TEXT NOT NULL, attempts TEXT NOT NULL DEFAULT '[]', won INTEGER NOT NULL DEFAULT 0,
      reward INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(account_id,day,mode));
    CREATE TABLE IF NOT EXISTS hero_saves (account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
      version INTEGER NOT NULL CHECK(version>0), payload TEXT NOT NULL, updated_at INTEGER NOT NULL);
  `);
  db.prepare('INSERT OR IGNORE INTO config VALUES (?,?)').run('daily_secret',secret());
  const dailySecret=db.prepare('SELECT value FROM config WHERE key=?').get('daily_secret').value;
  const dummySalt = randomBytes(16).toString('hex');
  const dummyHash = randomBytes(32).toString('hex');
  const byKey = key => db.prepare('SELECT * FROM accounts WHERE username_key=?').get(key);
  const account = id => db.prepare('SELECT id,username,gems FROM accounts WHERE id=?').get(id);
  const tx = fn => {
    db.exec('BEGIN IMMEDIATE');
    try { const result=fn(); db.exec('COMMIT'); return result; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  function issueSession(id) {
    const token=secret(), ms=now().getTime();
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(ms);
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(token),id,ms+sessionMillis);
    return token;
  }
  async function register(username,password) {
    const key=usernameKey(username); validatePassword(password);
    const salt=randomBytes(16).toString('hex'), password_hash=await passwordHash(password,salt), recoveryCode=secret();
    return tx(()=>{
      if(byKey(key)) fail(409,'Este nome de usuário já está em uso.');
      const {lastInsertRowid:id}=db.prepare('INSERT INTO accounts(username,username_key,salt,password_hash,recovery_hash) VALUES (?,?,?,?,?)')
        .run(username,key,salt,password_hash,hash(recoveryCode));
      return { user:account(id), token:issueSession(id), recoveryCode };
    });
  }
  async function login(username,password) {
    const key=usernameKey(username);
    if(typeof password!=='string'||Buffer.byteLength(password)>128) fail(401,'Nome ou senha inválidos.');
    const row=byKey(key), actual=await passwordHash(password,row?.salt??dummySalt);
    if(!equalHex(actual,row?.password_hash??dummyHash)||!row) fail(401,'Nome ou senha inválidos.');
    return tx(()=>{
      const latest=byKey(key);
      if(!latest || latest.password_hash!==row.password_hash || latest.salt!==row.salt) fail(401,'Nome ou senha inválidos.');
      return {user:account(row.id),token:issueSession(row.id)};
    });
  }
  async function recover(username,code,password) {
    const key=usernameKey(username);validatePassword(password);
    if(typeof code!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(code)) fail(401,'Nome ou código de recuperação inválidos.');
    const row=byKey(key);
    if(!equalHex(hash(code),row?.recovery_hash??dummyHash)||!row) fail(401,'Nome ou código de recuperação inválidos.');
    const salt=randomBytes(16).toString('hex'), passHash=await passwordHash(password,salt), recoveryCode=secret();
    return tx(()=>{
      const latest=byKey(key);
      if(!latest||latest.recovery_hash!==row.recovery_hash) fail(401,'Código de recuperação inválido.');
      db.prepare('UPDATE accounts SET salt=?,password_hash=?,recovery_hash=? WHERE id=?').run(salt,passHash,hash(recoveryCode),row.id);
      db.prepare('DELETE FROM sessions WHERE account_id=?').run(row.id);
      return {user:account(row.id),token:issueSession(row.id),recoveryCode};
    });
  }
  function authenticate(token) {
    if(typeof token!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const session=db.prepare('SELECT account_id FROM sessions WHERE token_hash=? AND expires>?').get(hash(token),now().getTime());
    return session?account(session.account_id):null;
  }
  function logout(token) { if(typeof token==='string') db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token)); }
  function dailyInfo(mode,day) {
    const data=modeData(mode);
    let row=db.prepare('SELECT answer FROM challenges WHERE day=? AND mode=?').get(day.id,mode);
    if(!row){
      const digest=createHmac('sha256',dailySecret).update(day.id+':'+mode).digest();
      const chosen=data.pool[digest.readUInt32BE(0)%data.pool.length];
      db.prepare('INSERT OR IGNORE INTO challenges VALUES (?,?,?)').run(day.id,mode,JSON.stringify(chosen));
      row=db.prepare('SELECT answer FROM challenges WHERE day=? AND mode=?').get(day.id,mode);
    }
    const answer=JSON.parse(row.answer);
    const pool=data.pool.some(x=>x[data.key]===answer[data.key])?data.pool:[...data.pool,answer];
    return {...data, pool, answer};
  }
  function progress(id,mode,day,info) {
    const row=db.prepare('SELECT attempts,won,reward FROM daily_progress WHERE account_id=? AND day=? AND mode=?').get(id,day.id,mode);
    return {day:day.id,mode,options:info.pool.map(x=>x[info.key]).sort((a,b)=>a.localeCompare(b,'pt')),attempts:row?JSON.parse(row.attempts):[],
      won:!!row?.won, reward:row?.reward??0, gemsPerWin:day.gemsPerWin, gems:account(id).gems};
  }
  function getDaily(id,mode) {
    const day=challengeDay(now());
    return progress(id,mode,day,dailyInfo(mode,day));
  }
  function guess(id,mode,expectedDay,name) {
    return tx(()=>{
      const day=challengeDay(now());
      if(expectedDay!==day.id) fail(409,'O dia mudou. Abra o desafio de novo.');
      const info=dailyInfo(mode,day), state=progress(id,mode,day,info);
      if(state.won) return state; // idempotent retry, no second reward
      if(typeof name!=='string'||name.length>100) fail(400,'Tentativa inválida.');
      const entry=info.pool.find(x=>x[info.key]===name);
      if(!entry) fail(400,'Escolha uma opção da lista.');
      if(state.attempts.some(x=>x.name===name)) return state;
      const won=name===info.answer[info.key], reward=won?day.gemsPerWin:0;
      state.attempts.push({name,attributes:{...entry},matches:info.compare(entry,info.answer),won});
      db.prepare(`INSERT INTO daily_progress VALUES (?,?,?,?,?,?) ON CONFLICT(account_id,day,mode)
        DO UPDATE SET attempts=excluded.attempts,won=excluded.won,reward=excluded.reward`)
        .run(id,day.id,mode,JSON.stringify(state.attempts),+won,reward);
      if(reward) db.prepare('UPDATE accounts SET gems=gems+? WHERE id=?').run(reward,id);
      return progress(id,mode,day,info);
    });
  }
  function getSave(id) {
    const row=db.prepare('SELECT version,payload,updated_at FROM hero_saves WHERE account_id=?').get(id);
    return row?{version:row.version,save:JSON.parse(row.payload),updatedAt:row.updated_at}:{version:0,save:null,updatedAt:null};
  }
  // Client game progress is distinct from the authoritative wallet. Never grant gems from save JSON.
  function putSave(id,version,save) {
    if(!Number.isSafeInteger(version)||version<0||!save||typeof save!=='object'||Array.isArray(save)) fail(400,'Gravação inválida.');
    if(Object.hasOwn(save,'crystals')||Object.hasOwn(save,'gems')) fail(400,'A carteira não pode ser escrita por uma gravação.');
    const payload=JSON.stringify(save);
    if(Buffer.byteLength(payload)>96*1024) fail(413,'Gravação grande demais.');
    return tx(()=>{
      const previous=getSave(id);
      if(version!==previous.version) fail(409,'Há uma gravação mais recente. Recarregue o jogo antes de continuar.');
      const updatedAt=now().getTime(), next=version+1;
      db.prepare(`INSERT INTO hero_saves VALUES (?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET
        version=excluded.version,payload=excluded.payload,updated_at=excluded.updated_at`).run(id,next,payload,updatedAt);
      return {version:next,save,updatedAt};
    });
  }
  return {register,login,recover,authenticate,logout,account,getDaily,guess,getSave,putSave,close:()=>db.close()};
}
