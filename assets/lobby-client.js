const $=s=>document.querySelector(s);
const auth=$('#account'), authForm=$('#auth-form'), authStatus=$('#account-status');
const section=$('#challenge'),select=$('#guess'),form=$('#guess-form'),status=$('#challenge-status'),history=$('#attempts');
let user=null, active=null, authMode='login', authBusy=false, guessBusy=false, generation=0;
const labels={name:'Jogador',nationality:'Nacionalidade',position:'Posição',club:'Clube',league:'Liga',country:'País'};
async function api(path,data){
  const res=await fetch('/api/'+path,data===undefined?{credentials:'same-origin',cache:'no-store'}:{
    method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-Penalty-Request':'1'},body:JSON.stringify(data)
  });
  const result=await res.json().catch(()=>({error:'Servidor de testes indisponível.'}));
  if(!res.ok)throw Object.assign(new Error(result.error||'Erro no servidor.'),{status:res.status});
  return result;
}
function wallet(gems){if(user){user.gems=gems;$('#wallet').textContent='💎 '+gems;}}
function setUser(value){
  generation++;user=value;active=null;section.hidden=true;history.replaceChildren();
  $('#account-header').hidden=!user;auth.hidden=!!user;
  document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=!user);
  if(user){$('#username').textContent=user.username;wallet(user.gems);}
  else{$('#recovery-box').hidden=true;$('#recovery-code').textContent='';}
}
function setMode(mode){
  authMode=mode;authStatus.textContent='';
  document.querySelectorAll('[data-auth]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.auth===mode)));
  const password=authForm.elements.password;
  password.autocomplete=mode==='login'?'current-password':'new-password';password.minLength=mode==='login'?1:12;
  $('#recovery-input').hidden=mode!=='recover';authForm.elements.code.required=mode==='recover';authForm.elements.code.disabled=mode!=='recover';
  $('#auth-submit').textContent={login:'Entrar',register:'Criar conta',recover:'Redefinir senha'}[mode];
}
document.querySelectorAll('[data-auth]').forEach(b=>b.onclick=()=>{if(!authBusy)setMode(b.dataset.auth)});
authForm.onsubmit=async e=>{
  e.preventDefault();if(authBusy)return;authBusy=true;$('#auth-submit').disabled=true;authStatus.textContent='';
  const body=Object.fromEntries(new FormData(authForm));const mode=authMode;
  try{
    const r=await api(mode,body);authForm.reset();setUser(r.user);
    if(r.recoveryCode){$('#recovery-code').textContent=r.recoveryCode;$('#recovery-box').hidden=false;}
  }catch(e){authStatus.textContent=e.message;}finally{authBusy=false;$('#auth-submit').disabled=false;}
};
$('#recovery-done').onclick=()=>{$('#recovery-code').textContent='';$('#recovery-box').hidden=true;};
$('#logout').onclick=async()=>{
  $('#logout').disabled=true;
  try{await api('logout',{});setUser(null);authStatus.textContent='Sessão encerrada.';setMode('login');}
  catch(e){authStatus.textContent=e.message;}finally{$('#logout').disabled=false;}
};
function render(state){
  active=state;wallet(state.gems);
  select.replaceChildren(...state.options.filter(n=>!state.attempts.some(a=>a.name===n)).map(n=>new Option(n,n)));
  form.hidden=state.won;status.textContent=state.won?'Acertou! +'+state.reward+' gema(s) na sua conta.':'Verde = certo; vermelho = errado. Recompensa: '+state.gemsPerWin+' gema(s).';
  history.replaceChildren();
  for(const a of [...state.attempts].reverse()){
    const row=document.createElement('div');row.className='attempt';
    for(const [key,value] of Object.entries(a.attributes)){
      const cell=document.createElement('span'),match=key==='name'?a.won:a.matches[key];
      cell.className=match?'match':'miss';cell.textContent=(labels[key]||key)+': '+value+' '+(match?'✓':'✗');
      row.append(cell);
    }
    history.append(row);
  }
}
function handleError(e){if(e.status===401){setUser(null);authStatus.textContent='Sua sessão expirou. Entre novamente.';}else{status.textContent=e.message;}}
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=async()=>{
  if(!user)return;const request=++generation;active=null;section.hidden=false;form.hidden=true;history.replaceChildren();status.textContent='Carregando desafio...';
  $('#challenge-title').textContent=btn.dataset.mode==='club'?'Adivinhe o Clube':'Adivinhe o Jogador';
  try{const state=await api('daily?mode='+btn.dataset.mode);if(request===generation){render(state);section.scrollIntoView({behavior:'smooth'});}}
  catch(e){if(request===generation)handleError(e);}
});
form.onsubmit=async e=>{
  e.preventDefault();if(!active||guessBusy)return;guessBusy=true;
  const request=generation,previous=active,button=form.querySelector('button');button.disabled=true;
  try{const state=await api('guess',{mode:previous.mode,day:previous.day,name:select.value});if(request===generation)render(state);}
  catch(e){if(request===generation){handleError(e);if(e.status===409){form.hidden=true;active=null;}}}
  finally{guessBusy=false;button.disabled=false;}
};
setMode('login');
try{const initial=await api('me');setUser(initial.user);}catch(e){authStatus.textContent='Servidor de testes indisponível. O sistema de contas ainda não está hospedado nesta página.';auth.hidden=true;}
