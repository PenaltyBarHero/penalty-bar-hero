import {clubs,players} from './football-catalog.js';
import {challengeDay,comparePlayer,compareClub} from './daily-rules.js';
// Prototype only: production answers and gem awards must be server-side.
export function createGame(mode, now = new Date()) {
 if (!['player','club'].includes(mode)) throw new Error('Invalid mode');
 const day=challengeDay(now);
 const pool=mode==='player'?players:clubs;
 const index=Math.floor(Date.parse(day.id+'T00:00:00Z')/86400000)%pool.length;
 const answer=pool[index];
 const key=mode==='player'?'name':'club';
 const attempts=[];
 let won=false;
 return {day:day.id, options:pool.map(x=>x[key]).sort((a,b)=>a.localeCompare(b,'pt')), guess(name){
 if(won) return {status:'complete',attempts:[...attempts]};
 if(challengeDay().id!==day.id) return {status:'expired'};
 const entry=pool.find(x=>x[key]===name);
 if(!entry) return {status:'invalid'};
 if(attempts.some(x=>x.name===name)) return {status:'duplicate'};
 won=entry===answer;
 const result={name,attributes:{...entry},matches:(mode==='player'?comparePlayer:compareClub)(entry,answer),won};
 attempts.push(result);
 return {status:won?'won':'continue',attempts:[...attempts],potentialGems:won?day.gemsPerWin:0};
 }};
}
