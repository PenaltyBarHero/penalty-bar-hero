import test from 'node:test';
import assert from 'node:assert/strict';
import {challengeDay,comparePlayer,compareClub} from '../assets/daily-rules.js';
import {clubs,players} from '../assets/football-catalog.js';
test('Thursday double rewards and Friday reset',()=>{
 assert.deepEqual(challengeDay(new Date('2026-12-17T12:59:59Z')),{id:'2026-12-16',gemsPerWin:1});
 assert.deepEqual(challengeDay(new Date('2026-12-17T13:00:00Z')),{id:'2026-12-17',gemsPerWin:2});
 assert.deepEqual(challengeDay(new Date('2026-12-18T13:00:00Z')),{id:'2026-12-18',gemsPerWin:1});
});
test('Summer reset follows Lisbon time',()=>{
 assert.equal(challengeDay(new Date('2026-07-02T11:59:59Z')).id,'2026-07-01');
 assert.equal(challengeDay(new Date('2026-07-02T12:00:00Z')).gemsPerWin,2);
});
test('Player comparison',()=>{
 const a={nationality:'França',position:'Avançado',club:'Bayern',league:'Bundesliga'};
 const b={nationality:'Espanha',position:'Avançado',club:'Porto',league:'Liga Portugal'};
 assert.deepEqual(comparePlayer(b,a),{nationality:false,position:true,club:false,league:false});
});
test('Club comparison',()=>{
 assert.deepEqual(compareClub({country:'Inglaterra',league:'Premier League',club:'Arsenal'},{country:'Inglaterra',league:'Premier League',club:'Chelsea'}),{country:true,league:true,club:false});
});
test('Catalog integrity',()=>{
 assert.equal(new Set(clubs.map(c=>c.league)).size,6);
 assert.equal(new Set(players.map(p=>p.name)).size,players.length);
 for(const p of players) assert.ok(clubs.some(c=>c.club===p.club&&c.league===p.league));
});
