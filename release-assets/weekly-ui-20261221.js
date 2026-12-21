import {INTRO,LIVE} from 'penalty-preview/assets/weekly-images.js';
import {WEEKLY_REWARD,WEEKLY_SECONDS,DESK_W,DESK_H,STUDIO_TOP,deskLayout,liveRevealed,weeklyStatus,getWeekly,startWeekly,searchDesk,weeklyClock} from 'penalty-preview/assets/weekly-rules.js';
import {SAVE_KEY,testReplayButton} from 'penalty-preview/assets/local-progress.js';
import {routeParams} from 'penalty-preview/assets/portable-route.js';
import {paintArcade} from 'penalty-preview/assets/arcade-art.js';
import {seeded} from 'penalty-preview/assets/skill-core.js';
const $=s=>document.querySelector(s),el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const btn=(text,cls='btn')=>{const b=el('button',cls,text);b.type='button';return b;};
const img=(src,alt,cls)=>{const i=el('img',cls);i.src=src;i.alt=alt;i.decoding='async';return i;};
const fmt=n=>n.toLocaleString('pt-BR');
const VOLUME_KEY=SAVE_KEY+'-weekly-volume';
function readVolume(){try{const v=localStorage.getItem(VOLUME_KEY);if(v!==null&&Number.isFinite(+v))return Math.min(1,Math.max(0,+v));}catch{}return .15;}
function coinReward(){const c=el('canvas','arcade-mini-icon');paintArcade(c,'coin');c.setAttribute('aria-hidden','true');const n=el('span','weekly-reward');n.append(c,el('strong','',fmt(WEEKLY_REWARD)+' MOEDAS'));return n;}
function renderFeature(){
 const host=$('#weekly-feature');if(!host)return;host.replaceChildren();
 const d=weeklyStatus(),preview=img(INTRO,'Tela de introdução de brasilraphael','weekly-feature-image'),copy=el('div','weekly-feature-copy');
 copy.append(el('div','weekly-kicker','DESAFIO ESPECIAL DA SEMANA'),el('h2','','Salve a live do brasilraphael!'),el('p','','A live está na intro há 15 minutos. Encontre o botão LIVE antes que o tempo acabe!'),coinReward());
 const area=el('div','weekly-feature-actions'),clock=el('div','weekly-next');clock.append(el('small','','NOVO DESAFIO EM'),el('strong','weekly-countdown',weeklyClock()));
 if(d.available){const a=el('a',d.finished?'btn weekly-result-link':'btn weekly-play',d.finished?'VER RESULTADO':d.phase==='playing'?'CONTINUAR BUSCA':'JOGAR DESAFIO');a.href='#?weekly=1';area.append(a);}else area.append(el('strong','','NOVO DESAFIO EM BREVE'));
 area.append(clock);host.append(preview,copy,area);
}
export function initWeekly(){
 const active=routeParams(location.hash).get('weekly')==='1';renderFeature();
 let week=weeklyStatus().week;
 if(!active){setInterval(()=>{const d=weeklyStatus();if(d.week!==week){week=d.week;renderFeature();}else document.querySelectorAll('.weekly-countdown').forEach(n=>n.textContent=weeklyClock());},1000);addEventListener('penalty-save-restored',renderFeature);return;}
 $('#home').hidden=$('#detail').hidden=$('#play-page').hidden=$('#arcade-page').hidden=$('#skill-page').hidden=true;$('#weekly-page').hidden=false;document.title='Desafio semanal — Penalty Lobby';
 const body=$('#weekly-body'),notice=$('#weekly-notice'),volumeWrap=$('#weekly-sound'),countdown=$('#weekly-reset-clock');$('#weekly-reward').replaceChildren(coinReward());countdown.textContent=weeklyClock();
 let state=null,busy=false,audio=null,audioError=false,volume=readVolume(),canvas=null,lit=false,sceneItems=[];
 const audioPromise=import('penalty-preview/assets/weekly-audio.js').then(m=>{audio=new Audio(m.INTRO_AUDIO);audio.volume=volume;audio.loop=false;audio.preload='auto';audio.addEventListener('ended',syncSound);audio.addEventListener('pause',syncSound);audio.addEventListener('play',syncSound);syncSound();}).catch(()=>{audioError=true;syncSound();});
 const toggle=btn('▶ OUVIR INTRO','weekly-audio-toggle'),label=el('label','','VOLUME'),range=el('input','weekly-volume'),number=el('output','',Math.round(volume*100)+'%');
 range.id='weekly-volume-slider';range.type='range';range.min='0';range.max='100';range.value=String(Math.round(volume*100));label.htmlFor=range.id;number.htmlFor=range.id;volumeWrap.replaceChildren(toggle,label,range,number);
 function syncSound(){toggle.textContent=audioError?'SOM INDISPONÍVEL':audio&&!audio.paused?'Ⅱ PAUSAR':'▶ OUVIR INTRO';toggle.disabled=audioError||!audio||!!state?.finished||!!state&&!state.available;}
 function stopSound(reset=false){if(!audio)return;audio.pause();if(reset)audio.currentTime=0;syncSound();}
 function playSound(restart=false){if(!audio)return;if(restart)audio.currentTime=0;else if(state?.phase==='playing')audio.currentTime=Math.max(0,Math.min(69.95,(Date.now()-state.startedAt)/1000));audio.volume=volume;audio.play().catch(()=>{notice.textContent='Clique em OUVIR INTRO para ativar o som.';});}
 range.oninput=()=>{volume=Number(range.value)/100;if(audio)audio.volume=volume;number.textContent=range.value+'%';try{localStorage.setItem(VOLUME_KEY,String(volume));}catch{}};
 toggle.onclick=()=>audio&&!audio.paused?stopSound():playSound(!state||state.phase==='idle');
 function updateTimer(){countdown.textContent=weeklyClock();if(!state)return;const t=$('#weekly-timer');if(t&&state.phase==='playing'){const seconds=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));t.textContent=seconds+'s';t.classList.toggle('low',seconds<=10);}}
 function draw(){if(!canvas||!state)return;lit=state.won||liveRevealed(sceneItems,state.removed);paintDesk(canvas,sceneItems,state.removed,lit);}
 function workstation(won=false,interactive=false){
  const desk=el('div','weekly-desk-frame weekly-pov');canvas=el('canvas','weekly-desk');canvas.width=DESK_W;canvas.height=DESK_H;
  canvas.setAttribute('aria-label','Vista do computador e da mesa repleta de objetos sobrepostos. Encontre o botão LIVE.');
  if(!interactive)canvas.classList.add('still');
  desk.append(canvas,img(won?LIVE:INTRO,won?'A live do brasilraphael começou':'A live está começando — brasil_raphael','weekly-monitor-screen'));
  sceneItems=deskLayout(state.week);draw();
  return desk;
 }
 function render(){
  canvas=null;body.replaceChildren();syncSound();if(!state){body.append(el('p','','Carregando desafio…'));return;}
  if(!state.available){body.append(el('h2','','Novo desafio em breve'),el('p','','Um novo desafio especial chega a cada semana.'));stopSound();return;}
  if(state.phase==='idle'){
   const wrap=el('div','weekly-intro');wrap.append(workstation(),el('h2','','A LIVE ESTÁ NA INTRO HÁ 15 MINUTOS!'),el('p','','O brasilraphael perdeu o botão LIVE na bagunça da mesa. Clique nos objetos para afastá-los e encontre o botão em 70 segundos.'));
   const start=btn('COMEÇAR BUSCA');start.onclick=async()=>{if(busy)return;busy=true;start.disabled=true;notice.textContent='';try{if(!audio&&!audioError)await audioPromise;playSound(true);state=await startWeekly(state.week);}catch{stopSound();notice.textContent='Não foi possível iniciar o desafio.';}finally{busy=false;render();}};wrap.append(start);body.append(wrap);return;
  }
  if(state.finished){
   stopSound();const end=el('div','weekly-ending '+(state.won?'weekly-win':'weekly-loss'));
   end.append(workstation(state.won),el('h2','',state.won?'AALOOOU':'A LIVE CONTINUA NA INTRO…'),el('p','',state.won?'Você encontrou o botão LIVE e salvou os brasileirinhos!':'O tempo acabou. O próximo desafio especial começa na segunda-feira.'));
   if(state.won)end.append(coinReward());
   const replay=testReplayButton('weekly',async()=>{state=await getWeekly();notice.textContent='';render();});if(replay)end.append(replay);
   const back=el('a','btn','VOLTAR AO LOBBY');back.href='#weekly-feature';end.append(back);body.append(end);return;
  }
  const game=el('div','weekly-game'),aside=el('aside','weekly-aside'),meter=el('div','weekly-time');
  meter.append(el('small','','TEMPO RESTANTE'),el('strong','',Math.ceil((state.deadline-Date.now())/1000)+'s'));meter.lastChild.id='weekly-timer';
  aside.append(meter,el('p','','Encontre o botão LIVE. Clique nos objetos amontoados para afastá-los.'));
  const desk=workstation(false,true);game.append(aside,desk);body.append(game);
  canvas.addEventListener('click',async e=>{if(busy||state.phase!=='playing')return;const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*DESK_W/r.width,y=(e.clientY-r.top)*DESK_H/r.height;busy=true;
   if(audio?.paused)playSound();
   try{state=await searchDesk(state.week,state.moves,x,y);notice.textContent='';if(state.finished)render();else draw();}catch{notice.textContent='Não foi possível registrar a ação.';}finally{busy=false;updateTimer();}
  });draw();updateTimer();
 }
 async function refresh(){if(busy)return;busy=true;try{state=await getWeekly();render();}catch{notice.textContent='Não foi possível carregar o desafio.';}finally{busy=false;}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSound();else{if(state?.phase==='playing'&&Date.now()>=state.deadline)void refresh();updateTimer();}});
 addEventListener('pagehide',()=>stopSound());
 addEventListener('storage',e=>{if(e.key!==SAVE_KEY)return;try{if(JSON.stringify(JSON.parse(e.oldValue??'{}').weekly)!==JSON.stringify(JSON.parse(e.newValue??'{}').weekly))void refresh();}catch{}});
 setInterval(()=>{updateTimer();if(lit&&state?.phase==='playing'&&!document.hidden)draw();if(!busy&&state&&(state.week!==weeklyStatus().week||state.phase==='playing'&&Date.now()>=state.deadline))void refresh();},200);void refresh();
}
const PALETTE=['#ba5960','#5b91b6','#b99b52','#639875','#a583ba','#d78855'];
function paintDesk(canvas,items,removed,lit=false){
 const C=canvas.getContext('2d');C.imageSmoothingEnabled=false;
 const r=(x,y,w,h,col)=>{C.fillStyle=col;C.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
 const rand=seeded('desk-room-pov-v2');
 const poly=(points,col)=>{C.fillStyle=col;C.beginPath();points.forEach(([x,y],i)=>i?C.lineTo(x,y):C.moveTo(x,y));C.closePath();C.fill();};
 // Neutral home studio: shadowed walls, acoustic wood panels, one screen.
 r(0,0,640,DESK_H,'#2d3439');r(0,0,640,8,'#181d22');r(0,8,640,2,'#454e50');C.save();C.translate(0,STUDIO_TOP);
 poly([[0,14],[115,42],[115,210],[0,247]],'#242a2e');
 poly([[640,14],[525,42],[525,210],[640,247]],'#242a2e');
 r(115,42,410,171,'#343c40');
 for(let i=0;i<11;i++){r(28+i*8,43+i*2,4,166-i*2,'#141a1d');r(524+i*8,63-i*2,4,145+i*2,'#171c20');}
 r(130,20,380,177,'#20272b');
 // The two warm light pools give the room depth without colored LEDs.
 for(const x of [70,570]){
  const g=C.createRadialGradient(x,148,5,x,148,103);
  g.addColorStop(0,'#e9d4a833');g.addColorStop(.55,'#e9d4a816');g.addColorStop(1,'#e9d4a800');
  C.fillStyle=g;C.fillRect(x-106,32,212,190);
 }
 // The display area is overlaid with the exact two supplied images.
 r(155,10,330,191,'#10151a');r(159,13,322,183,'#4e5658');r(163,15,314,178,'#13181d');r(165,17,310,174,'#0e1114');
 r(159,194,322,6,'#262e32');r(312,197,17,2,'#777e7a');r(467,196,3,2,'#83ba96');
 // Professional camera and lens mounted on top of the single display.
 r(309,5,24,7,'#13181d');r(314,1,15,7,'#404a4e');
 r(294,-17,49,22,'#171c20');r(297,-15,43,17,'#41494d');
 r(300,-22,14,7,'#20272b');r(323,-21,10,6,'#262e32');
 r(332,-13,15,14,'#151c22');r(334,-11,11,10,'#67737a');
 r(335,-10,9,8,'#172a32');r(337,-9,5,6,'#3d6879');r(338,-8,2,2,'#bdd6d7');
 r(300,-12,7,3,'#c7c9bd');r(299,0,5,2,'#79867b');
 r(305,200,30,26,'#1b2025');r(309,201,7,24,'#353c41');
 // A shallower desk, wider in the foreground, with a visible front edge.
 poly([[92,207],[548,207],[640,333],[640,365],[0,365],[0,333]],'#78573e');
 poly([[99,209],[541,209],[640,337],[640,359],[0,359],[0,337]],'#a68462');
 for(let y=214;y<359;y+=14){const edge=Math.max(0,Math.round(96-(y-209)*.78));r(edge,y,640-edge*2,1,'#72533c');}
 for(let i=0;i<155;i++){const y=214+Math.floor(rand()*143),edge=Math.max(0,Math.round(96-(y-209)*.78)),x=edge+Math.floor(rand()*(640-edge*2-12));r(x,y,5+Math.floor(rand()*13),1,i%4===0?'#c3a282':'#947453');}
 r(0,359,640,6,'#c29c72');r(0,365,640,10,'#5a3f32');r(0,375,640,3,'#352823');
 // Monitor stand and realistic, unlit peripherals in the rear of the table.
 poly([[292,225],[348,225],[363,235],[277,235]],'#20262a');r(302,226,36,3,'#424b4d');
 function speaker(x){r(x,162,28,67,'#182024');r(x+3,166,22,57,'#303a3e');r(x+6,172,16,16,'#111a20');r(x+9,175,10,10,'#4a555a');r(x+5,194,18,19,'#10191c');r(x+9,198,10,11,'#657073');r(x+12,217,4,2,'#c7cdbc');}
 speaker(118);speaker(494);
 // A full-size mechanical keyboard with clearly distinct keys and a space bar.
 poly([[200,234],[415,234],[428,277],[187,277]],'#171b1e');
 poly([[202,237],[413,237],[423,271],[195,271]],'#394046');
 for(let j=0;j<4;j++)for(let i=0;i<18;i++){
  const x=207+i*11-j*2,y=239+j*7;
  r(x,y,9,6,'#171c20');r(x+1,y+1,7,4,(i===0||i===17)?'#9da5a5':'#687476');r(x+2,y+1,2,1,'#c3ccca');
 }
 r(260,267,80,5,'#929d9e');r(345,267,14,5,'#778387');r(196,275,225,2,'#15191c');
 // A clear mouse pad and mouse, centred beside the keyboard with a visible scroll wheel.
 poly([[439,233],[496,233],[509,282],[427,282]],'#353e42');poly([[441,236],[494,236],[505,279],[431,279]],'#283237');
 r(453,239,28,3,'#15191c');r(449,242,36,29,'#171c20');r(453,245,28,23,'#59666a');r(455,243,24,12,'#748184');r(466,243,2,15,'#2b363a');r(464,247,6,6,'#b1b9b8');r(455,264,24,5,'#465257');
 C.strokeStyle='#20272b';C.lineWidth=2;C.beginPath();C.moveTo(467,240);C.lineTo(467,226);C.lineTo(445,222);C.lineTo(422,220);C.stroke();
 // Two matching lamps, both turned on. Warm light falls down onto the tabletop.
 function lamp(x){
  const light=C.createLinearGradient(x,144,x,224);
  light.addColorStop(0,'#ffe5ac48');light.addColorStop(1,'#ffe5ac00');
  poly([[x-18,147],[x+18,147],[x+50,223],[x-50,223]],light);
  r(x-2,149,5,70,'#20272b');r(x-18,216,36,7,'#363e42');
  poly([[x-15,129],[x+15,129],[x+23,151],[x-23,151]],'#465057');r(x-19,148,38,5,'#fff0bf');r(x-15,150,30,2,'#fff9e2');
 }
 lamp(81);lamp(550);
 // An upright white PS5 console on the right-hand side of the desk.
 poly([[551,243],[584,243],[590,250],[547,250]],'#22292c');
 poly([[552,164],[568,167],[572,243],[553,245]],'#eceae0');
 poly([[568,169],[579,167],[581,243],[572,243]],'#162027');
 poly([[579,167],[588,163],[586,245],[581,243]],'#d9dbd5');
 r(555,171,2,63,'#ffffff');r(584,172,2,61,'#f8f6e9');
 r(574,184,3,44,'#404b51');r(574,230,4,1,'#b1b8b7');r(573,236,4,2,'#858d90');
 r(558,233,7,2,'#b1b5b1');
 // Generic, unbranded cigarette pack placed on the top of the console.
 poly([[551,151],[572,148],[584,154],[562,157]],'#f6eee0');
 poly([[551,151],[562,157],[562,165],[551,160]],'#b43a36');
 poly([[562,157],[584,154],[584,163],[562,166]],'#e5ddcc');
 r(564,158,17,3,'#b43a36');r(566,162,9,1,'#716960');
 r(552,151,18,1,'#d7cbbc');

 C.restore();
 const hidden=new Set(removed);
 for(const a of items){
  if(hidden.has(a.id))continue;
  C.save();C.translate(a.x+a.w/2,a.y+a.h/2);C.rotate(a.angle||0);C.translate(-a.w/2,-a.h/2);C.scale(a.w/32,a.h/32);const col=PALETTE[a.color%PALETTE.length],dark='#2c2b31',light='#f3dfbd',black='#171923';
  const box=(x,y,w,h,c)=>{r(x+2,y+2,w,h,'#33292288');r(x,y,w,h,dark);r(x+2,y+2,w-4,h-4,c);r(x+3,y+3,w-6,2,'#ffffff3c');};
  const dot=(x,y,c)=>{r(x,y,4,4,c);r(x+1,y+1,2,2,'#ffffff33');};
  const t=a.type;
  if(t==='live'){
   if(lit){
    const pulse=Math.floor(Date.now()/200)%4;
    r(-3,-1,38,34,'#ffd56a35');r(-1,1,34,30,'#ffe47575');
    r(0,2,32,28,'#ffb74c');r(1,3,30,26,'#ffe391');
    // Pixel-art gleam, not a directional clue until the button is uncovered.
    for(const [x,y] of [[-5,6],[32,0],[34,24],[-3,28]]){const n=(pulse%2)?2:3;r(x-n,y,2*n+1,1,'#fff5b0');r(x,y-n,1,2*n+1,'#fff5b0');}
   }
   box(1,4,30,24,'#33313b');r(4,7,24,18,'#8e293a');r(6,9,20,14,lit?'#ff7564':'#dc4c4d');r(7,10,18,2,'#ffb2a1');
   const letters={L:['100','100','100','100','111'],I:['111','010','010','010','111'],V:['101','101','101','101','010'],E:['111','100','110','100','111']};
   [...'LIVE'].forEach((ch,j)=>letters[ch].forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')r(8+j*4+x,14+y,1,1,'#fff4d8');})));
  }else if(t==='book'||t==='notebook'){
   box(1,1,30,30,col);r(3,3,4,26,'#d7c6a9');r(7,3,20,4,'#e5d6bb');r(9,10,16,2,'#f5eace');r(9,15,12,2,'#d7c6a9');r(8,27,19,2,'#e5dac4');if(t==='notebook')for(let y=5;y<29;y+=5)r(2,y,5,1,black);
  }else if(t==='perfume'||t==='bottle'){
   box(9,1,14,9,t==='perfume'?'#d7b36a':'#d6dbe0');box(5,8,22,23,t==='perfume'?col:'#5aadae');r(8,14,16,10,'#e7d8b7');r(11,17,10,2,col);r(8,9,2,19,'#ffffff55');
  }else if(t==='controller'){
   box(2,7,28,16,'#c8cbd0');box(1,14,10,15,'#343c4e');box(21,14,10,15,'#343c4e');r(7,12,8,3,black);r(9,9,3,9,black);dot(22,9,'#73bc9b');dot(26,13,'#c86576');dot(18,13,'#b1aa62');dot(22,17,'#719fc9');r(13,20,3,4,black);r(17,20,3,4,black);
  }else if(t==='glass'||t==='mug'){
   if(t==='mug'){box(21,8,10,15,'#e8ddd0');r(24,12,4,7,'#523d33');}
   box(2,3,25,26,t==='mug'?col:'#b9dbe0');r(5,6,19,19,'#573a2b');r(7,8,15,3,'#d9b48c');r(6,26,17,2,'#edf0e3');
  }else if(t==='phone'||t==='remote'){
   box(4,1,24,30,'#38404d');r(7,4,18,24,t==='phone'?'#456777':'#59606b');
   if(t==='phone'){r(8,7,16,13,'#7c9fb0');r(10,9,3,3,'#d9c477');r(14,9,8,3,'#a4c7bc');r(13,25,6,2,'#252935');}
   else for(let y=8;y<26;y+=5)for(let x=8;x<24;x+=5)r(x,y,3,3,y===8?'#d76165':'#cbd5da');
  }else if(t==='headphones'){
   r(5,5,22,5,black);r(2,9,6,15,black);r(24,9,6,15,black);box(1,17,10,13,col);box(21,17,10,13,col);r(4,20,4,8,'#343640');r(24,20,4,8,'#343640');
  }else if(t==='mouse'){
   box(6,2,20,29,'#cdd1d0');r(15,4,2,14,'#43444d');r(13,7,6,6,col);r(9,20,14,8,'#a1aeb3');
  }else if(t==='keys'){
   box(3,4,16,14,'#e7bd77');r(7,8,7,6,'#684c35');r(16,12,13,5,'#c8b294');r(23,16,4,5,'#c8b294');r(28,14,3,7,'#c8b294');box(4,18,12,11,col);
  }else if(t==='wallet'){
   box(1,4,30,24,col);r(3,6,26,3,'#f2d9a333');r(4,24,23,2,'#48333a');r(23,12,7,10,'#36323b');dot(24,15,'#cea96f');
  }else if(t==='camera'){
   box(1,5,30,24,'#3b414d');r(6,2,12,5,'#252833');box(9,9,16,16,'#9b9fb0');r(12,12,10,10,'#303a53');r(14,14,5,5,'#6ca3b1');r(24,8,4,4,'#f5e7b5');
  }else if(t==='pen'||t==='brush'){
   box(2,11,26,9,col);r(28,13,3,5,'#e4d3bb');r(1,12,3,7,'#2d3340');if(t==='brush')r(19,5,11,10,'#c39d64');
  }else if(t==='glasses'||t==='sunglasses'){
   r(1,12,30,3,black);box(1,8,13,15,t==='sunglasses'?'#272f39':'#7d9ca3');box(18,8,13,15,t==='sunglasses'?'#272f39':'#7d9ca3');r(4,11,7,2,'#deebe7');r(21,11,7,2,'#deebe7');
  }else if(t==='snack'){
   box(2,2,28,28,col);r(4,7,24,17,'#edc879');r(7,11,19,3,'#ae6944');r(10,16,12,4,'#fff1c1');r(4,5,24,2,'#e2d3b1');r(4,25,24,2,'#e2d3b1');
  }else if(t==='watch'||t==='clock'){
   if(t==='watch'){box(10,0,12,32,col);}
   box(6,6,20,20,'#d4c6a0');r(9,9,14,14,'#e5dec7');r(15,10,2,8,black);r(15,16,6,2,black);r(14,14,4,4,'#a65b58');
  }else if(t==='coin'||t==='tape'||t==='compact'){
   box(4,4,24,24,t==='coin'?'#d4a84e':col);r(9,9,14,14,t==='coin'?'#e7c56e':'#d8c6ae');r(12,12,8,8,t==='tape'?'#4c4650':'#b38b51');r(13,7,6,2,light);
  }else if(t==='card'){
   box(1,5,30,22,col);r(4,8,24,4,'#ebe1ce');r(6,16,10,3,'#d8bc79');r(18,20,9,2,'#e9d8bd');
  }else if(t==='charger'||t==='usb'){
   box(4,6,21,21,'#d9d9d1');r(25,11,6,4,'#aab0ad');r(25,19,6,4,'#aab0ad');r(9,11,11,10,'#444a4d');r(12,15,5,2,col);
  }else if(t==='tissue'){
   box(1,5,30,23,col);r(8,11,16,7,'#eee5d9');r(12,7,8,12,'#fbf2df');r(4,23,24,2,'#f4d2ab');
  }else if(t==='speaker'){
   box(4,2,24,28,'#393a44');for(let y=6;y<27;y+=4)for(let x=9;x<25;x+=4)r(x,y,2,2,'#9a9ba8');r(12,26,8,2,col);
  }
  else if(t==='paper'||t==='sticky'){
   box(1,1,30,30,t==='paper'?'#eee8d8':'#e5c76a');r(5,6,19,2,'#b0a397');for(let y=11;y<26;y+=5)r(5,y,18-(y%4),1,'#94958d');r(25,25,5,5,'#c6c1ac');
  }else if(t==='soda'){
   box(5,1,22,30,col);r(7,3,18,4,'#c4cbd2');r(13,4,6,2,'#41474c');r(8,13,16,5,'#f1e7c7');r(10,21,12,2,'#e5d7b6');r(7,27,18,2,'#c4cbd2');
  }else if(t==='chips'||t==='gamecase'){
   box(1,1,30,30,col);r(4,4,24,3,'#ddd1b8');r(5,9,22,16,t==='chips'?'#e7bf62':'#42616a');r(8,12,16,3,'#f6ead1');r(9,19,15,4,t==='chips'?'#ad7745':'#8ba784');r(4,27,24,2,'#f3d9b4');
  }else if(t==='pencilcase'){
   box(1,2,30,28,col);r(3,8,26,2,black);for(let x=5;x<27;x+=3)r(x,9,1,3,'#e9c48e');r(25,8,3,7,'#dbbd85');r(4,25,23,2,'#211d2533');
  }else if(t==='scissors'){
   box(1,3,13,12,col);r(4,6,6,5,'#77604b');box(1,17,13,12,col);r(4,20,6,5,'#77604b');r(12,13,7,6,'#a5a9ac');r(18,12,12,3,'#dddcd7');r(18,17,12,3,'#a5a9ac');
  }else if(t==='earbuds'){
   box(2,7,28,22,'#dcd9ce');r(5,11,22,12,'#c2c6c5');box(8,9,6,10,'#f8f6ec');box(18,9,6,10,'#f8f6ec');r(14,26,4,2,'#6eb98c');
  }else if(t==='cap'){
   box(2,5,25,19,col);r(6,5,17,3,'#ffffff33');r(9,12,10,2,'#e9d7a4');r(9,14,7,2,'#e9d7a4');box(13,20,18,9,col);
  }else if(t==='cable'){
   C.strokeStyle='#252b2e';C.lineWidth=4;C.beginPath();C.moveTo(6,4);C.lineTo(27,4);C.lineTo(27,26);C.lineTo(6,26);C.lineTo(6,11);C.lineTo(21,11);C.lineTo(21,20);C.lineTo(12,20);C.stroke();r(1,2,8,6,'#b2b6b5');r(23,25,7,5,'#d3d9d4');
  }else if(t==='rubber'){
   box(2,4,28,24,'#f0d7b7');r(5,7,12,18,col);r(6,10,8,2,'#eff0d0');
  }else if(t==='cookie'){
   box(4,3,24,26,'#b9884e');r(8,8,16,16,'#d9b16c');for(const [x,y] of [[11,10],[20,12],[13,16],[18,21],[8,20]])r(x,y,3,3,'#79543d');
  }else if(t==='calculator'){
   box(3,1,26,30,'#444a56');r(6,4,20,7,'#a1c5ad');for(let y=14;y<27;y+=5)for(let x=6;x<27;x+=5)r(x,y,3,3,y===24?'#e1bd73':'#c6cbd0');
  }else if(t==='battery'){
   box(5,3,22,28,'#333747');r(11,0,10,4,'#bbb9ae');r(7,5,18,12,col);r(7,17,18,3,'#dab974');r(9,23,14,2,'#8b9299');
  }else if(t==='flashlight'){
   box(7,10,18,21,col);box(3,2,26,11,'#474e53');r(7,5,18,4,'#e9e1b5');r(12,14,8,4,'#c9cccb');
  }else if(t==='comb'){
   box(1,4,30,10,col);for(let x=3;x<30;x+=3)r(x,13,1,15,col);
  }else if(t==='disk'||t==='medal'){
   box(3,3,26,26,t==='disk'?'#c2c6cc':'#d7ad58');r(7,7,18,18,t==='disk'?'#9ca8b6':'#b78842');r(13,13,6,6,'#4f4b48');r(9,7,13,2,'#fff0c1');if(t==='medal')r(13,1,6,9,col);
  }else if(t==='lighter'){
   box(7,8,18,23,col);box(7,2,18,10,'#b9b8b2');r(12,4,8,3,black);r(10,13,3,12,'#ffffff44');
  }
  C.restore();
 }
 C.save();C.translate(0,STUDIO_TOP);
 // Boom arm: mounted on the near left edge of the tabletop, not on the wall.
 r(21,341,29,5,'#22282c');r(25,346,21,17,'#171c20');r(30,349,12,16,'#4e585b');r(23,362,26,4,'#1c2226');
 poly([[29,344],[45,344],[91,265],[84,258]],'#171c20');
 poly([[35,340],[40,340],[87,264],[84,262]],'#687174');
 poly([[81,261],[88,255],[142,231],[146,239]],'#1b2024');
 poly([[89,259],[93,257],[141,235],[142,237]],'#647073');
 for(const [x,y] of [[31,337],[83,256],[137,231]]){r(x,y,10,10,'#13191d');r(x+3,y+3,4,4,'#b0b6b5');}
 C.save();C.translate(147,232);C.rotate(.3);r(-12,-19,25,42,'#171c20');r(-10,-19,21,21,'#30393d');
 for(let y=-16;y<1;y+=3)r(-7,y,15,1,'#758083');
 r(-8,4,17,14,'#444f52');r(-4,8,7,2,'#a2aaa8');r(-5,21,10,3,'#171c20');C.restore();
 C.restore();
}
