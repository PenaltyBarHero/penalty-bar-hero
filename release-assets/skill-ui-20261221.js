import {SKILL_MODES,SKILL_GAMES,SKILL_DIRECTIONS,MEMORY_COLORS,memoryColorCount,memoryTiming,puzzle,seeded,secondsLeft} from 'penalty-preview/assets/skill-core.js';
import {skillStatus,getSkill,startSkill,skillAction,settleSkillTimeouts} from 'penalty-preview/assets/skill-rules.js';
import {paintSkillIcon,paintFlag,flagLabel} from 'penalty-preview/assets/skill-art.js';
import {paintArcade} from 'penalty-preview/assets/arcade-art.js';
import {st} from 'penalty-preview/assets/skill-text.js';
import {getLanguage} from 'penalty-preview/assets/lobby-i18n.js';
import {routeParams} from 'penalty-preview/assets/portable-route.js';
import {challengeCycle,nextModeReset} from 'penalty-preview/assets/daily-rules.js';
import {SAVE_KEY,testReplayButton} from 'penalty-preview/assets/local-progress.js';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const fmt=n=>n.toLocaleString(getLanguage());
const COLORS=MEMORY_COLORS;
const clock=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');
let nextReset=+nextModeReset('memory');
function dailyClock(){const now=Date.now();if(now>=nextReset)nextReset=+nextModeReset('memory',new Date(now));return clock(Math.max(0,Math.ceil((nextReset-now)/1000)));}
function icon(mode,cls){const c=el('canvas',cls);c.setAttribute('aria-hidden','true');paintSkillIcon(c,mode);return c;}
function coins(mode,cls='arcade-reward',amount=SKILL_GAMES[mode].coins){const s=el('span',cls),c=el('canvas','arcade-mini-icon');paintArcade(c,'coin');c.setAttribute('aria-hidden','true');s.append(c,el('strong','',fmt(amount)+' '+st('coins')));return s;}
function button(text,cls='btn'){const b=el('button',cls,text);b.type='button';return b;}
function renderCards(){
 const cards=$('#all-game-cards');if(!cards)return;cards.querySelectorAll('.skill-card').forEach(e=>e.remove());
 for(const mode of SKILL_MODES){
  const game=SKILL_GAMES[mode],state=skillStatus(mode),a=el('article','game-card skill-card skill-card-'+mode),link=el('a','arcade-visual skill-visual');
  link.href='#?arcade='+mode;link.setAttribute('aria-label',game.name);
  const mark=el('div','arcade-wordmark');mark.append(document.createTextNode(game.name.split(' ')[0].toUpperCase()),el('em','','HERO'));
  link.append(icon(mode,'arcade-card-icon'),mark);
  const copy=el('div','copy arcade-copy');copy.append(coins(mode),el('h3','',game.name),el('p','',st(mode)));
  const action=el('a',state.finished?'finished-countdown lobby-card-countdown':'btn arcade-play',state.finished?undefined:st(state.phase==='playing'?'resume':'play'));
  action.href='#?arcade='+mode;
  if(state.finished){action.append(el('span','',st('next')),el('strong','skill-card-clock',dailyClock()),el('span','sr-only',st('view')));action.title=st('view');}
  copy.append(action);a.append(link,copy);cards.append(a);
 }
}
function renderHow(){
 const grid=$('#como .how-grid');if(!grid)return;grid.querySelectorAll('.skill-how-card').forEach(n=>n.remove());
 for(const mode of SKILL_MODES){const card=el('article','skill-how-card arcade-how-card');card.append(icon(mode,'how-icon arcade-how-icon'),el('h3','',SKILL_GAMES[mode].name),el('p','',st(mode+'Rule')),el('strong','how-reward',fmt(SKILL_GAMES[mode].coins)+' '+st('coinWin')));grid.append(card);}
}
function renderGuide(){
 const host=$('#skill-guide-items');if(!host)return;host.replaceChildren();
 for(const mode of SKILL_MODES){const d=el('details','guide-section'),s=el('summary','',SKILL_GAMES[mode].name),body=el('div','guide-body'),a=el('a','btn',st('play')+' '+SKILL_GAMES[mode].name);a.href='#?arcade='+mode;body.append(el('p','',st(mode+'Rule')),a);d.append(s,body);host.append(d);}
}
function updateHomeText(){const e=$('#skill-daily-label');if(e)e.textContent=st('dailyGroup');renderHow();renderGuide();}
export function initSkills(){
 const raw=routeParams(location.hash).get('arcade'),mode=SKILL_MODES.includes(raw)?raw:null;
 renderCards();updateHomeText();
 let lastDay=challengeCycle('memory').id,homeSettling=false;
 const refreshHome=()=>{all('.skill-card-clock').forEach(e=>e.textContent=dailyClock());const day=challengeCycle('memory').id;if(day!==lastDay){lastDay=day;renderCards();}
  if(!homeSettling){homeSettling=true;settleSkillTimeouts().then(changed=>{if(changed)renderCards();}).finally(()=>homeSettling=false);}
 };
 addEventListener('penalty-save-restored',()=>{renderCards();});
 addEventListener('storage',e=>{if(e.key!==SAVE_KEY)return;try{const a=JSON.parse(e.oldValue??'{}').skills,b=JSON.parse(e.newValue??'{}').skills;if(JSON.stringify(a)===JSON.stringify(b))return;if(mode&&JSON.stringify(a?.[mode])!==JSON.stringify(b?.[mode]))void syncGame();}catch{}renderCards();});
 if(!mode){
  $('#language').addEventListener('change',()=>{renderCards();updateHomeText();});
  setInterval(refreshHome,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHome();});refreshHome();return;
 }
 const g=SKILL_GAMES[mode],body=$('#skill-body'),status=$('#skill-status');
 $('#home').hidden=true;$('#detail').hidden=true;$('#play-page').hidden=true;$('#arcade-page').hidden=true;$('#skill-page').hidden=false;
 document.title=g.name+' — Penalty Lobby';
 let holdTimer=null;
 let state=null,busy=false,memPhase='ready',memInput=[],memGeneration=0,notice='',mazeCanvas=null,mazeMoves=null,inputRef=null,puzzleSelected=-1,puzzlePicture=null;
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 function stopHold(){if(holdTimer!==null){clearInterval(holdTimer);holdTimer=null;}}
 function clearMemory(){memGeneration++;memPhase='ready';memInput=[];}
 function header(){
  $('#skill-back').textContent='← '+st('back');$('#skill-title').textContent=g.name;$('#skill-description').textContent=st(mode);$('#skill-reward-label').textContent=st('reward');$('#skill-reward').replaceChildren(coins(mode));$('#skill-reset-label').textContent=st('next');$('#skill-reset-clock').textContent=dailyClock();$('#skill-rules').textContent=st(mode+'Rule');
 }
 function refreshHud(){
  $('#skill-reset-clock').textContent=dailyClock();
  const t=$('#skill-timer');if(t&&state&&state.phase==='playing'&&state.deadline!==null)t.textContent=secondsLeft(state)+'s';
  const timerWrap=$('#skill-time-box');if(timerWrap&&state&&state.deadline!==null&&state.phase==='playing')timerWrap.classList.toggle('skill-low-time',secondsLeft(state)<=10);
  if(mazeMoves)mazeMoves.textContent=String(state.moves);
 }
 function hud(){
  const h=el('div','skill-hud');
  const metric=(label,value,id,boxId)=>{const m=el('div','skill-metric');if(boxId)m.id=boxId;const n=el('strong','',value);if(id)n.id=id;m.append(el('small','',label),n);h.append(m);return n};
  if(mode==='maze'||mode==='puzzle')mazeMoves=metric(st('moves'),String(state.moves));
  if(mode==='puzzle')metric(st('pieces'),state.board.filter((v,i)=>v===i).length+' / 16');
  else if(mode!=='maze'){metric(st('round'),Math.min(g.total,state.results.length+1)+' / '+g.total);metric(st('score'),state.score+' / '+g.total);}
  if(g.seconds)metric(st('time'),state.finished?'—':(secondsLeft(state)??g.seconds)+'s','skill-timer','skill-time-box');
  return h;
 }
 function results(){
  if(mode==='maze'||mode==='puzzle')return null;
  const r=el('div','skill-results');
  for(let i=0;i<g.total;i++){const value=state.results[i],cell=el('span','skill-result-dot'+(value===true?' good':value===false?' miss':''),value===true?'✓':value===false?'×':String(i+1));cell.setAttribute('aria-label',st('round')+' '+(i+1)+(value===true?' — '+st('correct'):value===false?' — '+st('incorrect'):''));r.append(cell);}
  return r;
 }
 function showReady(){
  const stage=el('div','skill-welcome');stage.append(icon(mode,'skill-hero-icon'),el('h2','',g.name));
  const b=button(st('start'));b.addEventListener('click',async()=>{if(busy)return;busy=true;b.disabled=true;notice='';try{state=await startSkill(mode,state.day,getLanguage());}catch{notice=st('error');}finally{busy=false;render();}});stage.append(b);body.append(stage);
 }
 function showFinished(){
  const r=el('div','skill-finish '+(state.won?'skill-won':'skill-lost'));r.append(icon(mode,'skill-hero-icon'),el('h2','',st(state.won?'victory':'loss')));
  if(state.won)r.append(coins(mode,'arcade-reward',state.awardedCoins));
  if(mode==='puzzle')r.append(el('p','',st('pieces')+': '+state.board.filter((v,i)=>v===i).length+' / 16'));else if(mode!=='maze')r.append(el('p','',st('score')+': '+state.score+' / '+g.total));
  const a=el('a','btn',st('back'));a.href='#jogos';const replay=testReplayButton(mode,async()=>{clearMemory();puzzleSelected=-1;state=await getSkill(mode);notice='';render();});if(replay)r.append(replay);r.append(a);body.append(r);
 }
 async function syncGame(){
  if(!mode||busy)return;busy=true;
  const old=state;
  try{const next=await getSkill(mode);if(old&&old.day===next.day&&old.phase===next.phase&&old.moves===next.moves&&old.results.length===next.results.length){state=next;refreshHud();return;}
   if(mode==='memory')clearMemory();puzzleSelected=-1;state=next;notice='';busy=false;render();
  }catch{notice=st('error');status.textContent=notice;}finally{busy=false;}
 }
 async function submitAnswer(value){
  if(busy||state?.phase!=='playing')return;busy=true;const step=state.results.length;const hadInput=!!inputRef;inputRef?.setAttribute('disabled','');
  try{const next=await skillAction(mode,state.day,{type:'answer',step,value});state=next;const result=next.last;
   notice=result?(result.correct?st('correct'):st('incorrect')+((mode==='math'||mode==='flag'||mode==='typing')?' '+st('solution')+' '+(mode==='flag'?flagLabel(result.answer,getLanguage()):result.answer):'')):'';
  }catch{notice=st('error');}finally{busy=false;if(mode==='memory')clearMemory();render();if(hadInput&&!state.finished)inputRef?.focus({preventScroll:true});}
 }
 async function showSequence(){
  if(busy||memPhase!=='ready'||state.phase!=='playing')return;
  const token=++memGeneration,seq=puzzle(mode,state.day,state.lang,state.version??1).rounds[state.results.length];memPhase='showing';memInput=[];notice='';render();
  const alive=()=>token===memGeneration&&state?.phase==='playing'&&!document.hidden;
  const [flash,pause]=memoryTiming(state.results.length,state.version??1);await sleep(350);
  for(const n of seq){
   if(!alive())return;const tile=body.querySelector('[data-memory-color="'+n+'"]');if(!tile)return;
   tile.classList.add('flash');await sleep(flash);
   tile.classList.remove('flash');if(!alive())return;await sleep(pause);
  }
  if(alive()){memPhase='input';render();}
 }
 function memoryTap(n){
  if(busy||memPhase!=='input'||state.phase!=='playing')return;
  const len=puzzle(mode,state.day,state.lang,state.version??1).rounds[state.results.length].length;if(n>=memoryColorCount(state.results.length,state.version??1)||memInput.length>=len)return;memInput.push(n);
  const slots=body.querySelector('.skill-memory-slots');if(slots){const slot=slots.children[memInput.length-1];slot.classList.add('filled',COLORS[n]);slot.textContent=String(n+1);}
  if(memInput.length===len)void submitAnswer([...memInput]);
 }
 function memory(){
  const stage=el('div','skill-stage skill-memory-stage'),board=el('div','skill-memory-board');
  const seq=puzzle(mode,state.day,state.lang,state.version??1).rounds[state.results.length];
  stage.append(el('h2','',st(memPhase==='showing'?'observe':memPhase==='input'?'repeat':'ready')));
  const palette=COLORS.slice(0,memoryColorCount(state.results.length,state.version??1));board.style.gridTemplateColumns='repeat('+(palette.length===4?2:palette.length===6?3:4)+',minmax(0,1fr))';palette.forEach((name,n)=>{const b=button(String(n+1),'skill-memory-tile '+name);b.dataset.memoryColor=n;b.setAttribute('aria-label',(n+1)+' '+st(name));b.append(el('small','',st(name)));b.disabled=memPhase!=='input'||busy;b.addEventListener('click',()=>memoryTap(n));board.append(b);});stage.append(board);
  const slots=el('div','skill-memory-slots');for(let i=0;i<seq.length;i++)slots.append(el('span','', '·'));stage.append(slots);
  if(memPhase==='ready'){const b=button(st('show'));b.onclick=showSequence;stage.append(b);}body.append(stage);
 }
 function answerForm(typing=false){
  const form=el('form','skill-answer-form'),label=el('label','sr-only',st('answer')),input=el('input','skill-input'),submit=button(st('confirm'));
  input.id='skill-answer';label.htmlFor=input.id;input.type='text';input.inputMode=typing?'text':'numeric';input.autocomplete='off';input.autocapitalize='none';input.spellcheck=false;input.maxLength=typing?60:4;input.placeholder=st('answer');input.required=true;
  if(!typing)input.pattern='[0-9]{1,4}';else input.addEventListener('paste',e=>e.preventDefault());
  submit.type='submit';submit.disabled=busy;form.append(label,input,submit);inputRef=input;
  form.onsubmit=e=>{e.preventDefault();if(!input.value.trim()||(!typing&&!/^\d{1,4}$/.test(input.value.trim())))return;void submitAnswer(input.value);};
  return form;
 }
 function math(){
  const stage=el('div','skill-stage');const q=puzzle(mode,state.day,state.lang,state.version??1).rounds[state.results.length];stage.append(el('div','skill-math-question',q.text+' = ?'),answerForm());body.append(stage);
 }
 function flag(){
  const stage=el('div','skill-stage skill-flag-stage'),q=puzzle(mode,state.day,state.lang,state.version??1).rounds[state.results.length],c=el('canvas','skill-flag');paintFlag(c,q.answer);c.setAttribute('aria-label',st('whichFlag'));const choices=el('div','skill-flag-options');
  stage.append(el('h2','',st('whichFlag')),c);
  for(const code of q.options){const b=button(flagLabel(code,getLanguage()),'arcade-option');b.disabled=busy;b.onclick=()=>void submitAnswer(code);choices.append(b);}stage.append(choices);body.append(stage);
 }
 function typing(){
  const stage=el('div','skill-stage'),word=puzzle(mode,state.day,state.lang,state.version??1).rounds[state.results.length];stage.append(el('h2','',st('word')),el('div','skill-typing-word',word),answerForm(true));body.append(stage);
 }
 function drawMaze(){
  if(!mazeCanvas||!state)return;const p=puzzle(mode,state.day,state.lang,state.version??1),ctx=mazeCanvas.getContext('2d'),n=p.grid.length,k=8;
  ctx.clearRect(0,0,n*k,n*k);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){ctx.fillStyle=p.grid[y][x]?'#294b40':((x+y)%2?'#0c201c':'#11291f');ctx.fillRect(x*k,y*k,k,k);if(p.grid[y][x]){ctx.fillStyle='#416950';ctx.fillRect(x*k,y*k,k,1);}}
  for(const [gx,gy] of p.goals){ctx.fillStyle='#61d785';ctx.fillRect(gx*k+1,gy*k+1,6,6);ctx.fillStyle='#d5ffdc';ctx.fillRect(gx*k+2,gy*k+2,4,2);}
  const [x,y]=state.position;ctx.fillStyle='#ffd66b';ctx.fillRect(x*k+1,y*k+1,6,6);ctx.fillStyle='#182a20';ctx.fillRect(x*k+2,y*k+3,1,1);ctx.fillRect(x*k+5,y*k+3,1,1);
 }
 async function move(direction){
  if(busy||state?.phase!=='playing')return;
  busy=true;
  try{const next=await skillAction(mode,state.day,{type:'move',step:state.moves,direction});state=next;if(next.finished){stopHold();render();}else{drawMaze();refreshHud();}}
  catch{notice=st('error');status.textContent=notice;}finally{busy=false;}
 }
 function maze(){
  const stage=el('div','skill-stage skill-maze-stage'),canvas=el('canvas','skill-maze');const n=puzzle(mode,state.day,state.lang,state.version??1).grid.length;canvas.width=n*8;canvas.height=n*8;canvas.tabIndex=0;canvas.setAttribute('aria-label',st('mazeRule'));mazeCanvas=canvas;
  const legend=el('div','skill-maze-legend');legend.append(el('span','skill-maze-player',st('player')),el('span','skill-maze-exit',st('exit')));
  const controls=el('div','skill-dpad');for(const [dir,arrow] of [['up','↑'],['left','←'],['down','↓'],['right','→']]){const b=button(arrow,'skill-direction dir-'+dir);b.setAttribute('aria-label',st(dir));b.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();stopHold();b.setPointerCapture?.(e.pointerId);void move(dir);holdTimer=setInterval(()=>void move(dir),145);});
    for(const evt of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(evt,stopHold);
    b.addEventListener('click',e=>{if(e.detail===0)void move(dir);});controls.append(b);}
  canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),nx=Math.floor((e.clientX-r.left)*n/r.width),ny=Math.floor((e.clientY-r.top)*n/r.height),dx=nx-state.position[0],dy=ny-state.position[1];const dir=Object.keys(SKILL_DIRECTIONS).find(k=>SKILL_DIRECTIONS[k][0]===dx&&SKILL_DIRECTIONS[k][1]===dy);if(dir)void move(dir);};
  stage.append(legend,canvas,controls);body.append(stage);drawMaze();
 }
 function picturePuzzle(){
  const p=puzzle(mode,state.day,state.lang,state.version??1),key=p.theme+':'+p.artSeed;if(puzzlePicture?.key!==key){const canvas=document.createElement('canvas');paintPuzzle(canvas,p.theme,p.artSeed);puzzlePicture={key,canvas};}const scene=puzzlePicture.canvas;
  const stage=el('div','skill-stage puzzle-stage'),board=el('div','puzzle-board'),ref=el('aside','puzzle-reference');
  board.setAttribute('aria-label',st('puzzle'));ref.append(el('h3','',st('reference')),scene);
  const buttons=[];
  for(let i=0;i<16;i++){
   const b=button('', 'puzzle-tile'+(i===puzzleSelected?' selected':''));b.setAttribute('aria-label',st('piece')+' '+(i+1));b.setAttribute('aria-pressed',String(i===puzzleSelected));b.disabled=busy;
   const c=el('canvas');c.width=c.height=16;const k=state.board[i];c.getContext('2d').drawImage(scene,(k%4)*16,Math.floor(k/4)*16,16,16,0,0,16,16);b.append(c);board.append(b);buttons.push(b);
   b.onclick=async()=>{
    if(busy||state.phase!=='playing')return;
    if(puzzleSelected===i||puzzleSelected===-1){puzzleSelected=puzzleSelected===i?-1:i;buttons.forEach((v,n)=>{v.classList.toggle('selected',n===puzzleSelected);v.setAttribute('aria-pressed',String(n===puzzleSelected));});return;}
    const from=puzzleSelected;puzzleSelected=-1;busy=true;buttons.forEach(v=>v.disabled=true);
    try{state=await skillAction(mode,state.day,{type:'swap',step:state.moves,from,to:i});notice='';}
    catch{notice=st('error');}finally{busy=false;render();if(!state.finished)body.querySelectorAll('.puzzle-tile')[i]?.focus({preventScroll:true});}
   };
  }
  stage.append(board,ref,el('p','puzzle-instruction',st('swap')));body.append(stage);
 }
 function render(){
  stopHold();header();status.textContent=notice;body.replaceChildren();mazeCanvas=null;mazeMoves=null;inputRef=null;
  if(!state){body.append(el('p','',st('loading')));return;}
  if(state.phase==='idle'){showReady();return;}
  body.append(hud());const r=results();if(r)body.append(r);
  if(state.finished){showFinished();return;}
  ({memory,math,flag,typing,maze,puzzle:picturePuzzle})[mode]();refreshHud();
 }
 function tick(){
  refreshHud();if(!state||busy)return;
  if(state.day!==challengeCycle(mode).id||(state.phase==='playing'&&state.deadline!==null&&Date.now()>=state.deadline))void syncGame();
 }
 document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.target?.closest?.('input,textarea,select,dialog')||state?.phase!=='playing')return;
  if(mode==='memory'&&memPhase==='input'&&/^[1-8]$/.test(e.key)&&Number(e.key)<=memoryColorCount(state.results.length,state.version??1)){e.preventDefault();memoryTap(Number(e.key)-1);}
  if(mode==='maze'){const dir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'}[e.key];if(dir){e.preventDefault();void move(dir);}}
 });
 $('#language').addEventListener('change',()=>{notice='';if(mode==='memory')clearMemory();render();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHold();if(document.hidden&&mode==='memory'&&memPhase==='showing'){clearMemory();render();}else if(!document.hidden)void syncGame();});
 addEventListener('pagehide',()=>{clearMemory();stopHold();});
 addEventListener('penalty-save-restored',()=>void syncGame());
 render();void syncGame();setInterval(tick,200);
}

// Original 64×64 pixel-art scenes, rendered locally without external image dependencies.
export function paintPuzzle(canvas,theme,seed){
 canvas.width=canvas.height=64;const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
 const rand=seeded('puzzle-art-'+seed),r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
 r(0,0,64,64,'#29464b');
 const poly=(pts,col)=>{for(let y=0;y<64;y++)for(let x=0;x<64;x++){let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [a,b]=pts[i],[d,e]=pts[j];if((b>y+.5)!==(e>y+.5)&&x+.5<(d-a)*(y+.5-b)/(e-b)+a)inside=!inside;}if(inside)r(x,y,1,1,col);}};
 const disc=(x,y,n,col)=>{for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++)if(i*i+j*j<=n*n)r(x+i,y+j,1,1,col);};
 const bands=(colors,h=64)=>colors.forEach((v,i)=>r(0,Math.floor(i*h/colors.length),64,Math.floor((i+1)*h/colors.length)-Math.floor(i*h/colors.length),v));
 const cloud=(x,y,col)=>{r(x,y+3,17,3,col);r(x+3,y+1,10,5,col);r(x+6,y,5,4,col);};
 const stars=(count,h,col)=>{for(let i=0;i<count;i++){const x=Math.floor(rand()*64),y=Math.floor(rand()*h);r(x,y,1,1,col);if(i%8===0){r(x-1,y,3,1,col);r(x,y-1,1,3,col);}}};
 const tree=(x,y,col,light)=>{r(x-1,y,3,12,'#694631');poly([[x,y-19],[x-8,y+3],[x+8,y+3]],col);poly([[x,y-14],[x-6,y-1],[x+3,y-1]],light);};
 if(theme===0){
  bands(['#3b385f','#705174','#e58979','#ffd194','#f9b58e'],38);disc(48,17,9,'#ffe2a1');cloud(4,8,'#b78099');cloud(32,27,'#f1c1a6');
  poly([[0,37],[16,12],[30,35],[43,19],[64,39],[64,48],[0,48]],'#554f71');poly([[7,27],[16,12],[24,27],[16,22],[12,26]],'#f7e3ce');
  poly([[0,45],[26,28],[39,44],[55,32],[64,40],[64,64],[0,64]],'#365c66');r(0,47,64,17,'#386f88');
  for(let i=0;i<36;i++){let x=Math.floor(rand()*64),y=48+Math.floor(rand()*16);r(x,y,2+Math.floor(rand()*6),1,i%3?'#5d9fa1':'#edb68d');}tree(5,48,'#183b43','#316b5b');tree(57,53,'#183b43','#316b5b');
 }else if(theme===1){
  bands(['#1a263e','#253956','#47607a'],18);disc(51,7,5,'#ffecb9');r(3,4,3,16,'#a6b2ba');r(1,3,9,3,'#f7dca5');r(54,4,3,15,'#a6b2ba');r(51,3,10,3,'#fff0a5');
  r(0,17,64,17,'#27324f');for(let y=18;y<34;y+=3)for(let x=1;x<64;x+=3)r(x,y,2,2,['#dca2b4','#f8d77e','#65b6c3','#95a3d0','#d3e2be'][Math.floor(rand()*5)]);
  r(0,34,64,5,'#d58a45');for(let x=1;x<64;x+=9){r(x,35,6,2,'#fff3d4');r(x+2,37,2,1,'#fff3d4');}
  for(let x=0;x<64;x+=8)r(x,39,8,25,x%16?'#378a4e':'#449f61');
  r(30,39,1,25,'#eff0d0');r(1,47,11,1,'#eff0d0');r(12,47,1,12,'#eff0d0');r(1,59,12,1,'#eff0d0');r(50,45,13,1,'#eff0d0');r(50,45,1,15,'#eff0d0');r(50,60,13,1,'#eff0d0');disc(31,53,6,'#eff0d0');disc(31,53,5,'#449f61');r(30,52,2,2,'#eff0d0');disc(23,55,4,'#f8f2d8');r(22,54,3,3,'#25344a');r(20,54,1,2,'#25344a');r(26,56,1,1,'#25344a');
 }else if(theme===2){
  bands(['#307db3','#4c9fca','#7ccad5','#b2e0d9'],34);disc(12,11,7,'#ffde87');cloud(30,8,'#e1f4dd');cloud(2,25,'#d4f1e7');r(0,34,64,30,'#299caa');for(let i=0;i<38;i++){let x=Math.floor(rand()*64),y=35+Math.floor(rand()*29);r(x,y,3+Math.floor(rand()*8),1,y%3?'#69cdd0':'#c9efda');}
  poly([[0,54],[18,47],[41,49],[64,41],[64,64],[0,64]],'#eec58a');r(44,23,9,24,'#f4edde');for(let y=25;y<47;y+=8)r(44,y,9,4,'#c7534e');r(43,20,11,4,'#364c6a');poly([[42,20],[49,13],[55,20]],'#b84745');r(47,21,3,3,'#ffdb68');r(47,42,3,5,'#574d58');
  r(8,41,3,20,'#825238');poly([[9,39],[0,34],[0,41],[8,43]],'#28715a');poly([[9,39],[15,31],[22,35],[11,43]],'#368f5f');poly([[9,39],[4,31],[0,31],[8,43]],'#438f62');r(24,56,4,2,'#d79e6c');r(34,58,4,2,'#d79e6c');
 }else if(theme===3){
  bands(['#141932','#212645','#353267','#52456c']);stars(90,64,'#b0c1db');disc(53,15,12,'#df935f');for(let y=8;y<25;y+=4)r(46,y,12,2,'#f6bd78');poly([[39,22],[63,6],[63,10],[40,26]],'#f6d69d');
  poly([[31,9],[22,23],[22,44],[40,44],[40,23]],'#e7ecdc');poly([[31,9],[22,24],[40,24]],'#d96060');r(25,27,12,10,'#7db9d3');r(27,29,8,6,'#2d516c');r(28,29,3,2,'#d6f1e4');poly([[22,36],[16,47],[22,47],[22,43]],'#c34852');poly([[40,36],[46,47],[40,47],[40,43]],'#c34852');r(26,44,10,3,'#8f96a5');poly([[26,47],[36,47],[31,63]],'#f1ad54');poly([[29,47],[34,47],[31,58]],'#f8eab0');disc(8,50,5,'#777aa9');
 }else if(theme===4){
  bands(['#4d597c','#7f92b0','#a4bdc6','#c7d6c6'],38);cloud(1,10,'#d9e3ce');cloud(42,5,'#dce7dc');disc(48,24,7,'#f6d9a0');poly([[0,34],[16,23],[36,37],[48,27],[64,36],[64,64],[0,64]],'#397963');r(0,43,64,21,'#579455');poly([[25,64],[32,43],[39,64]],'#d1a878');
  r(17,26,30,23,'#aeb5aa');r(13,17,12,32,'#c9c7b5');r(40,17,12,32,'#c9c7b5');
  for(let x=13;x<25;x+=4)r(x,13,3,5,'#d7d2bd');for(let x=40;x<52;x+=4)r(x,13,3,5,'#d7d2bd');r(23,22,18,4,'#d5c9b5');r(28,33,8,16,'#535164');r(30,30,4,3,'#535164');
  for(const x of [17,44]){r(x,22,3,5,'#5d5a6c');r(x,34,3,5,'#5d5a6c');}for(let i=0;i<22;i++){let x=13+Math.floor(rand()*39),y=18+Math.floor(rand()*30);if(x<25||x>39||y<30)r(x,y,2,1,'#90968e');}r(18,3,1,10,'#664d46');r(19,3,9,5,'#c65d69');tree(4,44,'#245d49','#3c8b62');tree(60,47,'#245d49','#3c8b62');
 }else{
  bands(['#27394b','#41625f','#6c8c79','#a3a879'],36);disc(48,10,7,'#f5d893');tree(7,28,'#24534c','#36765f');tree(21,32,'#2e6452','#498269');tree(56,30,'#25564f','#3a8169');tree(39,24,'#315d50','#528b60');r(0,37,64,27,'#4e8052');for(let i=0;i<80;i++){let x=Math.floor(rand()*64),y=37+Math.floor(rand()*27);r(x,y,2,1,['#79a45f','#386848','#c9ae63','#5b965d'][i%4]);}
  poly([[18,25],[28,31],[36,31],[46,25],[45,42],[39,49],[25,49],[19,42]],'#db824d');poly([[19,27],[26,33],[21,36]],'#6b3d42');poly([[45,27],[38,33],[43,36]],'#6b3d42');poly([[20,41],[30,45],[34,45],[44,41],[38,51],[26,51]],'#f3dfb9');r(25,39,3,3,'#263444');r(37,39,3,3,'#263444');r(30,45,4,3,'#263444');r(27,51,10,7,'#bd6c44');poly([[38,52],[53,44],[59,45],[55,52],[41,59]],'#db824d');poly([[53,44],[59,45],[55,52],[50,54]],'#f3dfb9');r(23,58,7,3,'#684838');r(34,58,7,3,'#684838');
 }
 // Sparse seeded accents make each day's picture distinct, including same-theme days.
 for(let i=0;i<24;i++){let x=Math.floor(rand()*64),y=Math.floor(rand()*64);r(x,y,1,1,i%2?'#ffffff33':'#10152233');}
}
