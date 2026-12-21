'use strict';
const $=id=>document.getElementById(id), L=window.ChessLogic;
const FIREBASE_CONFIG={apiKey:"AIzaSyBrU_Lt25vXnw2q8wvHJX1IThhwiKIwXxk",authDomain:"anime-pixel-dungeon-b5a49.firebaseapp.com",projectId:"anime-pixel-dungeon-b5a49"};
let db=null,auth=null,uid=null;
try{if(window.firebase){firebase.initializeApp(FIREBASE_CONFIG);auth=firebase.auth();db=firebase.firestore();}}catch(e){}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NAMES={k:'King',q:'Queen',r:'Rook',b:'Bishop',n:'Knight',p:'Pawn'};
const ACCENT={k:'#ffc928',q:'#20d6c7',r:'#7fb2ff',b:'#a855f7',n:'#ff6a2a',p:'#c084fc'};
function tier(r){return r>=2400?'CHESS GOD':r>=2000?'Grandmaster':r>=1750?'Queen':r>=1550?'Rook':r>=1400?'Bishop':r>=1300?'Knight':'Pawn';}
let profile=JSON.parse(localStorage.getItem('animeChessProfile')||'null')||{name:'Guest',coins:500,rating:1200,wins:0,losses:0,draws:0,powers:{k:1},quest:{wins:0,captures:0,kingCaptures:0},survivalUsed:false,title:'New Challenger',pfp:'',banner:'',role:'player'};
profile.quest=profile.quest||{wins:0,captures:0,kingCaptures:0};if(profile.quest.kingCaptures===undefined)profile.quest.kingCaptures=profile.quest.checkmates||0;L.ensureOwnerProfile(profile);
let foresight=null,godMoveOn=false,infiniteTurnOn=false,freezeEnemyOn=false,timeStopOn=false,stealArmed=false,state=L.start(),mode='bot',difficulty=2,myColor='w',selected=-1,legalCache=[],anim=null,lastMove=null,gameOver=false,roomId=null,roomUnsub=null,queueUnsub=null,oppProfile={name:'Bot',rating:1200,title:'Bot'},timers={w:600,b:600},timerInt=null,chatUnsub=null,playersCache=[];
function save(){L.ensureOwnerProfile(profile);localStorage.setItem('animeChessProfile',JSON.stringify(profile));renderProfile();if(db&&uid)db.collection('animeChessPlayers').doc(uid).set({...profile,uid,updated:Date.now()},{merge:true}).catch(()=>{});}
function toast(t){const e=$('toast');e.textContent=t;e.style.opacity=1;setTimeout(()=>e.style.opacity=0,2400);}
function nav(v){document.querySelectorAll('.view').forEach(x=>x.classList.add('hidden'));$(v).classList.remove('hidden');if(v==='social')loadSocial();if(v==='powers')renderPowers();if(v==='profile')renderProfileEdit();window.scrollTo(0,0);}
document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>nav(b.dataset.nav));
function avatarHTML(p,size){const bg=p.pfp?`background-image:url(${p.pfp})`:(p.avatar?`background:${p.avatar}`:'');return `<div class="avatar ${p.initial?'botAvatar':''}" style="${size?`width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px;`:''}${bg}">${p.initial?esc(p.initial):''}</div>`;}
function isOwner(p){return L.isOwnerProfile(p||profile);}
function roleTagHTML(p){const t=L.roleTag(p);return t?`<span class="roleTag ${t==='OWNER'?'ownerTag':'adminTag'}">${t}</span>`:'';}
function displayTitle(p){return isOwner(p)?'OWNER':(p.title||'Challenger');}
function nameHTML(p){return `<span class="${isOwner(p)?'ownerName':''}">${esc(p.name)}</span>${roleTagHTML(p)}`;}
function renderGodMove(){const b=$('godMoveBtn');if(!b)return;b.classList.toggle('hidden',!isOwner());b.classList.toggle('on',!!(isOwner()&&godMoveOn));b.setAttribute('aria-pressed',String(!!(isOwner()&&godMoveOn)));b.textContent='GOD MOVE: '+(godMoveOn?'ON — ANY PIECE ANYWHERE':'OFF');}
const OWNER_ORDER=['infiniteTurn','reviveArmy','nukeBoard','freezeEnemy','stealPiece','promoteAll','timeStop','winNow'];
function ownerToggleOn(k){return k==='infiniteTurn'?infiniteTurnOn:k==='freezeEnemy'?freezeEnemyOn:k==='timeStop'?timeStopOn:k==='stealPiece'?stealArmed:false;}
function ownerPowerLabel(k){const p=L.OWNER_POWERS[k];return p.name+(p.toggle?': '+(ownerToggleOn(k)?'ON':'OFF'):'');}
function renderOwnerPowers(){const box=$('ownerPowers');if(box){box.classList.toggle('hidden',!isOwner());
  box.innerHTML=isOwner()?'<b>OWNER POWERS</b>'+OWNER_ORDER.map(k=>`<button data-owner-power="${k}" class="ownerPowerBtn ${ownerToggleOn(k)?'on':''} ${k==='winNow'||k==='nukeBoard'?'danger':''}" aria-pressed="${ownerToggleOn(k)}">${ownerPowerLabel(k)}</button>`).join(''):'';}
 document.querySelectorAll('[data-owner-power]').forEach(b=>{const k=b.dataset.ownerPower;
  b.textContent=ownerPowerLabel(k);b.classList.toggle('on',ownerToggleOn(k));b.setAttribute('aria-pressed',String(ownerToggleOn(k)));
  b.onclick=()=>ownerAction(k);});}
function syncOnline(){if(mode==='online'&&roomId&&db)db.collection('animeChessRooms').doc(roomId).update({state:JSON.stringify(state),lastBy:uid,updated:Date.now()}).catch(()=>{});}
function ownerAction(k){if(!isOwner())return toast('Owner only');if(gameOver)return toast('Game over');
 const color=myColor;
 if(k==='stealPiece'){stealArmed=!stealArmed;toast(stealArmed?'STEAL PIECE armed — click an enemy piece (not the King)':'STEAL PIECE off');renderOwnerPowers();return;}
 if(k==='infiniteTurn')infiniteTurnOn=!infiniteTurnOn;
 if(k==='freezeEnemy')freezeEnemyOn=!freezeEnemyOn;
 if(k==='timeStop')timeStopOn=!timeStopOn;
 const value=k==='infiniteTurn'?infiniteTurnOn:k==='freezeEnemy'?freezeEnemyOn:k==='timeStop'?timeStopOn:undefined;
 state=L.ownerPower(state,k,color,-1,value);
 const last=state.history[state.history.length-1];
 const msgs={infiniteTurn:'INFINITE TURN '+(infiniteTurnOn?'ON — move again and again':'OFF'),
  freezeEnemy:'FREEZE ENEMY '+(freezeEnemyOn?'ON — enemy turns skipped':'OFF'),
  timeStop:'TIME STOP '+(timeStopOn?'ON — your clock is stopped':'OFF'),
  reviveArmy:'REVIVE ARMY — '+(last.count||0)+' pieces back!',
  nukeBoard:'NUKE BOARD — '+(last.count||0)+' enemy pieces destroyed!',
  promoteAll:'PROMOTE ALL — '+(last.count||0)+' pawns are Queens!',
  winNow:'WIN NOW — Owner victory!'};
 toast(msgs[k]||L.OWNER_POWERS[k].name);
 selected=-1;legalCache=[];syncOnline();renderOwnerPowers();drawBoard();
 const winner=L.winnerOf(state);if(winner)finish(winner,winReasonText());}
function renderProfile(){L.ensureOwnerProfile(profile);$('coins').textContent=profile.coins+' Chess Coins';
 $('profileCard').innerHTML=`${avatarHTML(profile)}<div><b>${nameHTML(profile)}</b><br><small>${esc(displayTitle(profile))} · Crown ${profile.rating} ${tier(profile.rating)}</small></div>`;
 $('profileCard').onclick=()=>showProfile(profile);
 $('ownerBtn').classList.toggle('hidden',!isOwner());$('adminBtn').classList.toggle('hidden',profile.role!=='admin'||isOwner());$('ownerFloatBtn').classList.toggle('hidden',!isOwner()||$('app').classList.contains('hidden'));renderGodMove();renderOwnerPowers();
 $('myCard').innerHTML=playerCard(profile);$('oppCard').innerHTML=playerCard(oppProfile);
 $('myCard').onclick=()=>showProfile(profile);$('oppCard').onclick=()=>showProfile(oppProfile);}
function playerCard(p){return `<div class="banner" style="${p.banner?(p.banner.startsWith('linear-gradient')?`background:${p.banner}`:`background-image:url(${p.banner})`):''}"></div><div style="display:flex;gap:9px;align-items:center">${avatarHTML(p)}<div><b>${nameHTML(p)}</b><br><small>${esc(displayTitle(p))}</small><br><small>Crown ${p.rating||1200} · ${tier(p.rating||1200)}</small></div></div>`;}
function showProfile(p){$('profilePopupCard').innerHTML=`<div class="banner" style="${p.banner?(p.banner.startsWith('linear-gradient')?`background:${p.banner}`:`background-image:url(${p.banner})`):''}"></div>${avatarHTML(p,92)}<h2>${nameHTML(p)}</h2><p>${esc(displayTitle(p))}</p>${isOwner(p)?'<p><b>GOD MOVE + OP OWNER POWERS</b> — infinite turn, revive army, nuke board, freeze enemy, steal piece, promote all, time stop, win now</p>':''}<p><b>Crown Rating ${p.rating||1200}</b> · ${tier(p.rating||1200)}</p><p>Wins ${p.wins||0} · Losses ${p.losses||0} · Draws ${p.draws||0}</p><button onclick="document.getElementById('profilePopup').classList.add('hidden')">CLOSE</button>`;
 $('profilePopup').classList.remove('hidden');}
$('profilePopup').onclick=e=>{if(e.target.id==='profilePopup')e.target.classList.add('hidden');};

// Classic 3D-looking chess piece models drawn with gradients, bevels and shadows.
function drawPiece(ctx,type,color,x,y,s,alpha=1){ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(s/100,s/100);
 const light=color==='w',base=light?'#fff3cf':'#2b2340',mid=light?'#e8b64c':'#5b3a8e',dark=light?'#8a5a12':'#120d24',hi=light?'#ffffff':'#c4b5fd',accent=ACCENT[type];
 ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(0,42,34,9,0,0,7);ctx.fill();
 const grad=ctx.createLinearGradient(-30,0,30,0);grad.addColorStop(0,dark);grad.addColorStop(.28,mid);grad.addColorStop(.48,hi);grad.addColorStop(.68,base);grad.addColorStop(1,dark);
 ctx.fillStyle=grad;ctx.strokeStyle=dark;ctx.lineWidth=2.5;ctx.lineJoin='round';
 const path=pts=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fill();ctx.stroke();};
 const ellipse=(cx,cy,rx,ry)=>{ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,7);ctx.fill();ctx.stroke();};
 const collar=(cy,w)=>{ellipse(0,cy,w,8);};
 // pedestal base for every classic piece
 path([[-30,42],[-24,28],[24,28],[30,42]]);ellipse(0,28,27,8);
 if(type==='p'){path([[-15,30],[-10,8],[10,8],[15,30]]);collar(8,17);ctx.beginPath();ctx.arc(0,-12,17,0,7);ctx.fill();ctx.stroke();}
 else if(type==='r'){path([[-20,30],[-17,-18],[17,-18],[20,30]]);collar(12,22);
   for(const bx of[-20,-7,6])path([[bx,-18],[bx,-34],[bx+13,-34],[bx+13,-18]]);path([[-22,-20],[22,-20],[22,-12],[-22,-12]]);}
 else if(type==='n'){path([[-20,30],[-14,2],[-24,-18],[-8,-38],[12,-34],[24,-12],[8,-8],[16,8],[18,30]]);
   ctx.fillStyle=dark;ctx.beginPath();ctx.arc(7,-24,3.4,0,7);ctx.fill();ctx.strokeStyle=accent;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-13,-34);ctx.quadraticCurveTo(-25,-8,-15,10);ctx.stroke();}
 else if(type==='b'){path([[-18,30],[-11,2],[11,2],[18,30]]);collar(2,20);
   ctx.beginPath();ctx.moveTo(0,-42);ctx.bezierCurveTo(20,-24,19,-4,10,4);ctx.lineTo(-10,4);ctx.bezierCurveTo(-19,-4,-20,-24,0,-42);ctx.fill();ctx.stroke();
   ctx.strokeStyle=dark;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-7,-27);ctx.lineTo(8,-12);ctx.stroke();ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,-45,6,0,7);ctx.fill();ctx.stroke();}
 else if(type==='q'){path([[-22,30],[-15,-8],[15,-8],[22,30]]);collar(8,24);collar(-8,19);
   for(let i=-2;i<=2;i++){const px=i*11,py=-18-Math.abs(i)*2;path([[px-6,-12],[px,py-18],[px+6,-12]]);ctx.beginPath();ctx.arc(px,py-20,5,0,7);ctx.fill();ctx.stroke();}}
 else if(type==='k'){path([[-22,30],[-15,-10],[15,-10],[22,30]]);collar(8,24);collar(-10,20);
   path([[-17,-12],[-13,-30],[13,-30],[17,-12]]);ctx.fillStyle=accent;ctx.fillRect(-3,-48,6,20);ctx.fillRect(-10,-41,20,6);ctx.strokeRect(-3,-48,6,20);}
 // glossy highlight + anime power gem
 ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-13,24);ctx.quadraticCurveTo(-16,-4,-8,-24);ctx.stroke();
 ctx.fillStyle=accent;ctx.beginPath();ctx.arc(0,20,5,0,7);ctx.fill();ctx.strokeStyle=dark;ctx.lineWidth=1.5;ctx.stroke();ctx.restore();}
// --- Fast board rendering: pre-rendered piece sprites + cached board base ---
// Each piece type/color is drawn ONCE to an offscreen canvas; frames are just
// drawImage calls. No per-frame gradients, no shadowBlur, no DOM rebuilds.
const pieceSprites={};
function pieceSprite(type,color){const key=type+color;if(pieceSprites[key])return pieceSprites[key];
 const c=document.createElement('canvas');c.width=c.height=200;drawPiece(c.getContext('2d'),type,color,100,104,176);
 pieceSprites[key]=c;return c;}
function warmSprites(){for(const t of['k','q','r','b','n','p'])for(const col of['w','b'])pieceSprite(t,col);}
let boardBase=null;
function makeBoardBase(){const c=document.createElement('canvas');c.width=c.height=800;const ctx=c.getContext('2d'),S=100;
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){const light=(x+y)%2===0;
  ctx.fillStyle=light?'#f0d29a':'#5b2f8f';ctx.fillRect(x*S,y*S,S,S);
  ctx.fillStyle=light?'rgba(255,255,255,.35)':'rgba(0,0,0,.18)';ctx.fillRect(x*S,y*S,S,10);
  ctx.fillStyle=light?'#5b2f8f':'#f0d29a';ctx.font='bold 16px Arial';
  if(x===0)ctx.fillText(8-y,6,y*S+20);if(y===7)ctx.fillText('abcdefgh'[x],x*S+80,790);}
 ctx.strokeStyle='#160a2e';ctx.lineWidth=4;for(let i=1;i<8;i++){ctx.beginPath();ctx.moveTo(i*S,0);ctx.lineTo(i*S,800);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*S);ctx.lineTo(800,i*S);ctx.stroke();}
 return c;}
let animLoopOn=false;
function renderBoardFrame(){const c=$('board'),ctx=c.getContext('2d'),S=100;
 if(!boardBase)boardBase=makeBoardBase();
 ctx.drawImage(boardBase,0,0);
 const flip=myColor==='b';
 const cell=i=>{let[x,y]=L.xy(i);if(flip){x=7-x;y=7-y;}return[x,y];};
 if(lastMove)for(const i of[lastMove.from,lastMove.to]){const[x,y]=cell(i);ctx.fillStyle='rgba(255,220,60,.5)';ctx.fillRect(x*S,y*S,S,S);}
 if(selected>=0){const[x,y]=cell(selected);ctx.strokeStyle='#00e5ff';ctx.lineWidth=7;ctx.strokeRect(x*S+4,y*S+4,S-8,S-8);}
 for(const m of legalCache){const[x,y]=cell(m.to);
  if(m.capture){ctx.strokeStyle='rgba(255,45,85,.9)';ctx.lineWidth=8;ctx.beginPath();ctx.arc(x*S+50,y*S+50,40,0,7);ctx.stroke();}
  else{ctx.fillStyle='rgba(0,229,255,.75)';ctx.beginPath();ctx.arc(x*S+50,y*S+50,15,0,7);ctx.fill();}}
 if(foresight){const[fx,fy]=cell(foresight.from),[tx,ty]=cell(foresight.to);
  ctx.strokeStyle='#00e5ff';ctx.lineWidth=10;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(fx*S+50,fy*S+50);ctx.lineTo(tx*S+50,ty*S+50);ctx.stroke();
  ctx.fillStyle='#00e5ff';ctx.beginPath();ctx.arc(tx*S+50,ty*S+50,18,0,7);ctx.fill();}
 const drawAt=(p,i)=>{const[x,y]=cell(i);ctx.drawImage(pieceSprite(p.t,p.c),x*S+2,y*S-2,96,96);
  if(state.shields[i]){ctx.strokeStyle='#54d9ff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(x*S+50,y*S+50,43,0,7);ctx.stroke();}};
 state.board.forEach((p,i)=>{if(p&&(!anim||anim.to!==i))drawAt(p,i);});
 if(anim){const t=Math.min(1,(performance.now()-anim.start)/260),e=1-Math.pow(1-t,3);
  const[fx,fy]=cell(anim.from),[tx,ty]=cell(anim.to);
  const x=(fx+(tx-fx)*e)*S+2,y=(fy+(ty-fy)*e)*S-2-Math.sin(e*Math.PI)*22;
  ctx.drawImage(pieceSprite(anim.piece.t,anim.piece.c),x,y,96,96);
  if(anim.capture&&t<1){ctx.strokeStyle=ACCENT[anim.piece.t];ctx.lineWidth=6;ctx.lineCap='round';
   for(let k=0;k<10;k++){const a=k/10*Math.PI*2+t*2;ctx.beginPath();
    ctx.moveTo(tx*S+50+Math.cos(a)*16,ty*S+50+Math.sin(a)*16);
    ctx.lineTo(tx*S+50+Math.cos(a)*(30+t*34),ty*S+50+Math.sin(a)*(30+t*34));ctx.stroke();}}
  if(t>=1)anim=null;}
 return !!anim;}
function drawBoard(){const moving=renderBoardFrame();updateSide();
 if(moving&&!animLoopOn){animLoopOn=true;
  const step=()=>{if(renderBoardFrame())requestAnimationFrame(step);else{animLoopOn=false;renderBoardFrame();}};
  requestAnimationFrame(step);}}
function notation(m){const f=i=>'abcdefgh'[i%8]+(8-((i/8)|0));return NAMES[state.board[m.to]?.t||'p']+' '+f(m.from)+'→'+f(m.to)+(m.capture?' x':'');}
function updateSide(){const st=L.status(state,activePowers(state.turn));
 $('status').textContent=gameOver?$('status').textContent:(st==='check'?'KING IN DANGER!':state.turn===myColor||mode==='local'?'Your move':'Opponent move');
 $('history').innerHTML=state.history.map((h,i)=>h.ownerPower?`${i+1}. ${L.OWNER_POWERS[h.ownerPower].name}${h.count?' x'+h.count:''}${h.on!==undefined?' '+(h.on?'ON':'OFF'):''}`:`${i+1}. ${h.piece?NAMES[h.piece]:''} ${'abcdefgh'[h.move.from%8]}${8-((h.move.from/8)|0)}→${'abcdefgh'[h.move.to%8]}${8-((h.move.to/8)|0)}`).join('<br>');
 const cap=a=>a.map(t=>NAMES[t]).join(', ')||'None';
 $('capturedByMe').innerHTML='<b>Captured</b><br>'+cap(state.captured[myColor]);$('capturedByOpp').innerHTML='<b>Captured</b><br>'+cap(state.captured[myColor==='w'?'b':'w']);
 $('cooldowns').innerHTML='<b>Power cooldowns</b>'+Object.keys(L.POWERS).map(t=>`<div>${NAMES[t]}: ${state.cooldowns[myColor][t]||0}</div>`).join('');
 const meter=(label,val)=>`<div class="powerMeter"><span>${label} Power ${val||0}/${L.POWER_GOAL}</span><div class="meterBar"><i style="width:${Math.min(100,val||0)}%"></i></div></div>`;
 const oppColor=myColor==='w'?'b':'w';
 if($('powerMeterOpp'))$('powerMeterOpp').innerHTML=meter(esc(oppProfile.name||'Opponent'),state.powerMeter?.[oppColor]);
 if($('powerMeterMe'))$('powerMeterMe').innerHTML=meter(esc(profile.name||'You'),state.powerMeter?.[myColor]);
 renderGodMove();renderOwnerPowers();$('powerInfo').innerHTML='<b>Anime powers</b>'+Object.keys(profile.powers).filter(t=>!L.OWNER_POWERS[t]).map(t=>`<div>${L.POWERS[t]?L.POWERS[t].name:t}</div>`).join('')+(isOwner()?'<div><b>OWNER POWERS</b> — use the buttons above</div>':'')+(profile.powers.foresight?'<button id="foresightBtn">FORESIGHT HINT</button>':'')+(profile.powers.survival?`<div>Survival: ${state.survivalReady&&state.survivalReady[myColor]?'ready — saves your King once':'used'}</div>`:'');
 const fb=$('foresightBtn');if(fb)fb.onclick=()=>{foresight=L.botMove(state,3,bothPowers());toast(foresight?'Foresight shows best move':'No moves');drawBoard();};}
function activePowers(color){const base=(mode==='local'||color===myColor)?profile.powers:(oppProfile.powers||{k:1});const powers={...base};
 for(const k in L.OWNER_POWERS)delete powers[k];
 if(isOwner()&&color===myColor){if(godMoveOn)powers.godMove=1;if(infiniteTurnOn)powers.infiniteTurn=1;if(freezeEnemyOn)powers.freezeEnemy=1;if(timeStopOn)powers.timeStop=1;}
 if(isOwner()&&godMoveOn&&mode==='local')powers.godMove=1;return powers;}
function bothPowers(){return{w:activePowers('w'),b:activePowers('b')};}
function winReasonText(){return state.winReason==='power'?'Power Victory':state.winReason==='owner'?'WIN NOW — Owner victory':'King captured';}
function startGame(m,opp){mode=m;if(opp)oppProfile=opp;state=L.start();
 state.survivalReady[myColor]=!!profile.powers.survival;
 state.survivalReady[myColor==='w'?'b':'w']=mode==='local'?!!profile.powers.survival:!!(oppProfile.powers&&oppProfile.powers.survival);
 selected=-1;legalCache=[];lastMove=null;foresight=null;godMoveOn=false;infiniteTurnOn=false;freezeEnemyOn=false;timeStopOn=false;stealArmed=false;gameOver=false;$('rematchBtn').classList.add('hidden');$('changeBotBtn').classList.add('hidden');timers={w:600,b:600};nav('game');renderProfile();drawBoard();startTimers();}
function startTimers(){clearInterval(timerInt);timerInt=setInterval(()=>{if(gameOver||$('game').classList.contains('hidden'))return;const stopped=isOwner()&&timeStopOn&&state.turn===myColor;if(!stopped)timers[state.turn]--;if(!stopped&&timers[state.turn]<=0)finish(state.turn==='w'?'b':'w','Time out');const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');$('myTimer').textContent=fmt(timers[myColor]);$('oppTimer').textContent=fmt(timers[myColor==='w'?'b':'w']);},1000);}
function doMove(m,remote){const piece=state.board[m.from];anim={from:m.from,to:m.to,piece:{...piece},capture:m.capture,start:performance.now()};lastMove=m;
 if(piece.t==='p'&&((piece.c==='w'&&m.to<8)||(piece.c==='b'&&m.to>=56))&&!m.promo){showPromo(choice=>{m.promo=choice;completeMove(m,remote);});return;}
 completeMove(m,remote);}
function showPromo(cb){const p=$('promo');p.innerHTML='';p.classList.remove('hidden');['q','r','b','n'].forEach(t=>{const b=document.createElement('button');b.textContent=NAMES[t];b.onclick=()=>{p.classList.add('hidden');cb(t);};p.appendChild(b);});}
function completeMove(m,remote){state=L.apply(state,m,bothPowers());selected=-1;legalCache=[];drawBoard();
 const last=state.history[state.history.length-1];
 if(m.god)toast('GOD MOVE!');
 if(last&&last.survivalSaved)toast('SURVIVAL POWER: King saved once — attacker destroyed!');
 if(last&&last.shieldSaved)toast('SUN GOD SHIELD: King capture blocked!');
 if(!remote)syncOnline();
 const winner=L.winnerOf(state);
 if(winner)return finish(winner,winReasonText());
 if(L.status(state,bothPowers())==='stalemate')return finish(null,'Stalemate');
 if(mode==='bot'&&state.turn!==myColor)setTimeout(botTurn,450);}
function botTurn(){if(gameOver||state.turn===myColor)return;const m=L.botMove(state,difficulty,bothPowers());if(m)doMove(m);}
function finish(winner,reason){if(gameOver)return;gameOver=true;let msg=reason;
 if(mode!=='local'){if(winner===myColor){profile.wins++;profile.quest=profile.quest||{wins:0,captures:0,kingCaptures:0};profile.quest.wins++;if(reason==='King captured')profile.quest.kingCaptures=(profile.quest.kingCaptures||0)+1;profile.quest.captures+=state.captured[myColor].length;checkQuestUnlocks();profile.coins+=150;profile.rating+=L.ratingChange(profile.rating,oppProfile.rating||1200,1);msg+=' — YOU WIN +150 Chess Coins';}
  else if(winner){profile.losses++;profile.coins+=35;profile.rating+=L.ratingChange(profile.rating,oppProfile.rating||1200,0);msg+=' — YOU LOSE +35 Chess Coins';}
  else{profile.draws++;profile.coins+=70;msg+=' — DRAW +70 Chess Coins';}save();}
 $('status').textContent=msg;toast(msg);if(mode==='bot'){$('rematchBtn').classList.remove('hidden');$('changeBotBtn').classList.remove('hidden');}drawBoard();}
$('board').onclick=e=>{if(gameOver||anim)return;
 const r=e.target.getBoundingClientRect();let x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);if(myColor==='b'){x=7-x;y=7-y;}const i=y*8+x;
 if(stealArmed&&isOwner()){const p=state.board[i];
  if(p&&p.c!==myColor&&p.t!=='k'){state=L.ownerPower(state,'stealPiece',myColor,i);stealArmed=false;
   toast('STEAL PIECE — '+NAMES[p.t]+' is yours now!');selected=-1;legalCache=[];syncOnline();renderOwnerPowers();drawBoard();return;}
  return toast('STEAL PIECE: click an enemy piece (not the King)');}
 if(mode==='bot'&&state.turn!==myColor)return;if(mode==='online'&&state.turn!==myColor)return;
 const m=legalCache.find(m=>m.to===i);if(m)return doMove(m);
 const p=state.board[i];if(p&&p.c===state.turn&&(mode==='local'||p.c===myColor)){selected=i;legalCache=L.legal(state,state.turn,bothPowers()).filter(m=>m.from===i);}else{selected=-1;legalCache=[];}drawBoard();};
$('resignBtn').onclick=()=>finish(myColor==='w'?'b':'w','Resigned');
$('drawBtn').onclick=()=>{if(mode==='bot'||mode==='local')finish(null,'Draw agreed');else toast('Draw offer sent');};
// Play setup — prominent bot opponents with names, avatars and Crown Ratings
function botProfile(bot){return{...bot,role:'bot',wins:0,losses:0,draws:0};}
function renderBotChoices(){const html=L.BOTS.map(bot=>`<button class="botChoice ${bot.level===difficulty?'selected':''}" data-bot="${bot.level}" aria-pressed="${bot.level===difficulty}">${avatarHTML(botProfile(bot),64)}<span class="botDifficulty">${bot.difficulty.toUpperCase()}</span><b>${esc(bot.name)}</b><small>${esc(bot.title)}</small><strong>Crown Rating ${bot.rating} · ${tier(bot.rating)}</strong></button>`).join('');
 $('homeBotGrid').innerHTML=html;$('diffRow').innerHTML=html;
 document.querySelectorAll('[data-bot]').forEach(b=>b.onclick=()=>{difficulty=+b.dataset.bot;renderBotChoices();toast(L.BOTS[difficulty-1].name+' selected — Crown '+L.BOTS[difficulty-1].rating);});}
function startBotGame(){myColor='w';const bot=L.BOTS[difficulty-1];startGame('bot',botProfile(bot));toast('VS '+bot.name+' · '+bot.difficulty+' · Crown '+bot.rating);}
renderBotChoices();
$('botBtn').onclick=startBotGame;$('homeStartBot').onclick=startBotGame;$('homeBotBtn').onclick=startBotGame;
$('rematchBtn').onclick=startBotGame;
$('changeBotBtn').onclick=()=>{nav('play');renderBotChoices();};
$('localBtn').onclick=()=>{myColor='w';startGame('local',{name:'Player 2',rating:1200,title:'Local'});};
function roomCodeGen(){return Math.random().toString(36).slice(2,7).toUpperCase();}
async function ensureAnon(){if(!auth)return false;if(!auth.currentUser)await auth.signInAnonymously();uid=auth.currentUser.uid;return true;}
async function createRoom(matchmaking){if(!db||!await ensureAnon())return toast('Online needs connection');
 roomId=roomCodeGen();myColor='w';
 await db.collection('animeChessRooms').doc(roomId).set({code:roomId,host:uid,hostProfile:publicProfile(),guest:null,guestProfile:null,status:'waiting',state:JSON.stringify(L.start()),rating:profile.rating,matchmaking:!!matchmaking,created:Date.now()});
 showWaiting();listenRoom();}
function publicProfile(){L.ensureOwnerProfile(profile);return{name:profile.name,nameLower:profile.name.toLowerCase(),rating:profile.rating,title:displayTitle(profile),pfp:profile.pfp,banner:profile.banner,wins:profile.wins,losses:profile.losses,draws:profile.draws,powers:profile.powers,role:profile.role};}
function showWaiting(){$('waiting').classList.remove('hidden');$('waitingText').textContent='Lobby code: '+roomId+' — waiting for friend...';$('waitingPlayers').innerHTML=playerCard(profile);}
$('copyRoom').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(roomId);toast('Code copied '+roomId);};
$('cancelWait').onclick=()=>{$('waiting').classList.add('hidden');if(roomUnsub)roomUnsub();};
$('createRoomBtn').onclick=()=>createRoom(false);
$('joinRoomBtn').onclick=async()=>{const code=$('roomCode').value.trim().toUpperCase();if(!code||!db||!await ensureAnon())return toast('Enter code');
 const ref=db.collection('animeChessRooms').doc(code),snap=await ref.get();if(!snap.exists)return toast('Lobby not found');
 roomId=code;myColor='b';await ref.update({guest:uid,guestProfile:publicProfile(),status:'playing'});listenRoom();};
function listenRoom(){if(roomUnsub)roomUnsub();roomUnsub=db.collection('animeChessRooms').doc(roomId).onSnapshot(s=>{if(!s.exists)return;const d=s.data();
 if(d.status==='playing'){oppProfile=myColor==='w'?d.guestProfile:d.hostProfile;$('waiting').classList.add('hidden');
  if($('game').classList.contains('hidden'))startGame('online',oppProfile);
  if(d.lastBy&&d.lastBy!==uid){const ns=JSON.parse(d.state);if(JSON.stringify(ns)!==JSON.stringify(state)){state=ns;drawBoard();const last=state.history&&state.history[state.history.length-1];if(last&&last.survivalSaved)toast('SURVIVAL POWER: King saved once!');const winner=L.winnerOf(state);if(winner)finish(winner,winReasonText());else if(L.status(state,bothPowers())==='stalemate')finish(null,'Stalemate');}}}});}
$('matchBtn').onclick=async()=>{if(!db||!await ensureAnon())return toast('Online needs connection');$('matchStatus').textContent='Searching near Crown '+profile.rating+'...';
 const snap=await db.collection('animeChessRooms').where('status','==','waiting').where('matchmaking','==',true).limit(20).get();
 let best=null,bd=1e9;snap.forEach(doc=>{const d=doc.data();if(d.host===uid)return;const diff=Math.abs((d.rating||1200)-profile.rating);if(diff<bd){bd=diff;best=doc;}});
 if(best&&bd<450){roomId=best.id;myColor='b';await best.ref.update({guest:uid,guestProfile:publicProfile(),status:'playing'});listenRoom();}
 else createRoom(true);};
function checkQuestUnlocks(){profile.quest=profile.quest||{wins:0,captures:0,kingCaptures:0};
 if(profile.quest.wins>=5&&(profile.quest.kingCaptures||0)>=2&&!profile.powers.survival){profile.powers.survival=1;toast('QUEST COMPLETE: Survival Power unlocked');}
 if(profile.quest.captures>=30&&!profile.powers.foresight){profile.powers.foresight=1;toast('QUEST COMPLETE: Foresight unlocked');}}
// Powers shop
function renderPowers(){$('powerGrid').innerHTML=Object.keys(L.POWERS).map(t=>{const p=L.POWERS[t],owned=profile.powers[t];
 return `<div class="card"><canvas class="powerCanvas" width="220" height="300" data-piece="${t}"></canvas><h3>${NAMES[t]} — ${p.name}</h3><p>${p.desc}</p><p>Cooldown ${p.cd} moves</p><button data-buy="${t}" class="${owned?'dark':'gold'}">${owned?'OWNED':'BUY '+p.cost+' Chess Coins'}</button></div>`;}).join('');
 $('powerGrid').innerHTML+=`<div class="card"><h3>OP QUEST: Survival Power</h3><p>Save your King from being captured once per match — the attacker is destroyed.</p><p>Quest: 5 wins + 2 King captures (${profile.quest?.wins||0}/5, ${profile.quest?.kingCaptures||0}/2)</p><button class="dark">${profile.powers.survival?'OWNED':'QUEST LOCKED'}</button></div>
 <div class="card"><h3>OP QUEST: Foresight</h3><p>See best-move hint arrows in battle.</p><p>Quest: 30 captures (${profile.quest?.captures||0}/30) or buy 1500 Chess Coins</p><button id="buyForesight" class="gold">${profile.powers.foresight?'OWNED':'BUY 1500'}</button></div>`;
 $('powerGrid').innerHTML+=Object.keys(L.OWNER_POWERS).map(k=>{const p=L.OWNER_POWERS[k];
  return `<div class="card godMoveCard"><h3>OWNER POWER: ${p.name}</h3><p>${p.desc}</p><p>${k==='godMove'?'Toggle it in battle with the GOD MOVE button.':'Use it in battle from OWNER POWERS, or in the Owner Panel.'}</p><button class="${isOwner()?'gold':'dark'}">${isOwner()?'OWNED — OWNER ONLY':'OWNER ONLY'}</button></div>`;}).join('');
 const bf=$('buyForesight');if(bf)bf.onclick=()=>{if(profile.powers.foresight)return;if(profile.coins<1500)return toast('Need 1500 Chess Coins');profile.coins-=1500;profile.powers.foresight=1;save();renderPowers();};
 document.querySelectorAll('[data-piece]').forEach(c=>drawPiece(c.getContext('2d'),c.dataset.piece,'w',110,155,190));
 document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const t=b.dataset.buy,cost=L.POWERS[t].cost;if(profile.powers[t])return;if(profile.coins<cost)return toast('Need more Chess Coins');profile.coins-=cost;profile.powers[t]=1;save();renderPowers();toast(L.POWERS[t].name+' unlocked');});}
// Social
async function loadSocial(){renderPlayers(playersCache.length?playersCache:[profile]);
 if(!db)return;await ensureAnon();
 if(!chatUnsub)chatUnsub=db.collection('animeChessChat').orderBy('at','desc').limit(60).onSnapshot(s=>{const msgs=[];s.forEach(d=>msgs.push(d.data()));$('chatBox').innerHTML=msgs.reverse().map(m=>`<div class="chatMsg"><b data-player="${esc(m.name)}" data-role="${esc(m.role||'player')}">${nameHTML(m)}</b> ${esc(m.text)}</div>`).join('');$('chatBox').scrollTop=99999;bindPlayerClicks();});
 const snap=await db.collection('animeChessPlayers').orderBy('rating','desc').limit(30).get().catch(()=>null);
 if(snap){playersCache=[];snap.forEach(d=>playersCache.push(d.data()));renderPlayers(playersCache);}}
function renderPlayers(list){$('playerList').innerHTML=list.map((p,i)=>`<div class="playerRow" data-idx="${i}">${avatarHTML(p)}<div><b>${nameHTML(p)}</b><br><small>${esc(displayTitle(p))} · Crown ${p.rating||1200} ${tier(p.rating||1200)}</small></div></div>`).join('');
 $('leaderboard').innerHTML=[...list].sort((a,b)=>(b.rating||0)-(a.rating||0)).slice(0,10).map((p,i)=>`<div class="playerRow" data-idx="${list.indexOf(p)}"><b>#${i+1}</b>${avatarHTML(p)}<div><b>${nameHTML(p)}</b><br><small>${esc(displayTitle(p))} · Crown ${p.rating||1200}</small></div></div>`).join('');
 document.querySelectorAll('[data-idx]').forEach(e=>e.onclick=()=>showProfile(list[+e.dataset.idx]));}
function bindPlayerClicks(){document.querySelectorAll('[data-player]').forEach(e=>e.onclick=()=>{const p=playersCache.find(x=>x.name===e.dataset.player)||{name:e.dataset.player,role:e.dataset.role,rating:1200};showProfile(p);});}
$('chatSend').onclick=async()=>{const text=$('chatInput').value.trim();if(!text)return;if(!db||!await ensureAnon())return toast('Login for chat');
 L.ensureOwnerProfile(profile);await db.collection('animeChessChat').add({name:profile.name,role:profile.role,title:displayTitle(profile),text,at:Date.now(),uid});$('chatInput').value='';};
// Profile edit
function renderProfileEdit(){L.ensureOwnerProfile(profile);$('bannerPreview').style.backgroundImage=profile.banner?`url(${profile.banner})`:'';$('pfpPreview').style.backgroundImage=profile.pfp?`url(${profile.pfp})`:'';$('titleInput').value=displayTitle(profile);$('titleInput').disabled=isOwner();$('titleInput').placeholder=isOwner()?'OWNER title locked':'Custom title';$('stats').innerHTML=`<p><b>${nameHTML(profile)}</b></p><p>${esc(displayTitle(profile))}</p><p>Crown Rating ${profile.rating} · ${tier(profile.rating)}</p><p>Wins ${profile.wins} · Losses ${profile.losses} · Draws ${profile.draws}</p>${isOwner()?'<p><b>GOD MOVE + OP OWNER POWERS owned</b> — use them in battle.</p>':''}`;}
function readImage(input,key){const f=input.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas'),max=key==='banner'?900:360,sc=Math.min(1,max/img.width);c.width=img.width*sc;c.height=img.height*sc;c.getContext('2d').drawImage(img,0,0,c.width,c.height);profile[key]=f.type==='image/gif'&&f.size<700000?r.result:c.toDataURL('image/webp',.82);renderProfileEdit();};img.src=r.result;};r.readAsDataURL(f);}
$('pfpFile').onchange=e=>readImage(e.target,'pfp');$('bannerFile').onchange=e=>readImage(e.target,'banner');
$('saveProfile').onclick=()=>{profile.title=isOwner()?'OWNER':($('titleInput').value.trim()||profile.title);save();renderProfileEdit();toast('Profile saved');};
$('logoutBtn').onclick=async()=>{if(auth)await auth.signOut().catch(()=>{});uid=null;godMoveOn=false;infiniteTurnOn=false;freezeEnemyOn=false;timeStopOn=false;stealArmed=false;localStorage.removeItem('animeChessGuest');$('staffPanel').classList.add('hidden');$('app').classList.add('hidden');$('login').classList.remove('hidden');renderProfile();};
// Staff panel draggable
function openStaff(kind){const p=$('staffPanel');p.classList.remove('hidden');$('staffTitle').textContent=kind==='owner'?'OWNER PANEL':'ADMIN PANEL';
 $('staffBody').innerHTML=`<button id="grantCoins">+1000 Chess Coins</button><button id="unlockPowers">Unlock all powers</button>
 <input id="staffTarget" placeholder="Player username"><div class="row"><button id="banBtn">BAN</button><button id="unbanBtn">UNBAN</button></div>
 ${kind==='owner'?'<div class="row"><button id="makeAdmin">MAKE ADMIN</button><button id="removeAdmin">REMOVE ADMIN</button></div>':''}
 ${kind==='owner'?'<h3>BATTLE POWERS</h3><div class="ownerPowerGrid">'+OWNER_ORDER.map(k=>`<button data-owner-power="${k}" class="ownerPowerBtn ${ownerToggleOn(k)?'on':''} ${k==='winNow'||k==='nukeBoard'?'danger':''}">${ownerPowerLabel(k)}</button>`).join('')+'</div><p>Battle controls — toggles and instant powers for the current game.</p>':''}
 <h3>Players</h3><div id="staffPlayers"></div>`;
 const list=playersCache.length?playersCache:[profile];$('staffPlayers').innerHTML=list.map((x,i)=>`<div class="playerRow" data-sidx="${i}">${avatarHTML(x)}<b>${nameHTML(x)}</b><small>${esc(displayTitle(x))} · Crown ${x.rating||1200}</small></div>`).join('');
 document.querySelectorAll('[data-sidx]').forEach(e=>e.onclick=()=>{$('staffTarget').value=list[+e.dataset.sidx].name;showProfile(list[+e.dataset.sidx]);});
 $('grantCoins').onclick=()=>{profile.coins+=1000;save();toast('+1000 Chess Coins');};
 $('unlockPowers').onclick=()=>{Object.keys(L.POWERS).forEach(t=>profile.powers[t]=1);profile.powers.survival=1;profile.powers.foresight=1;if(isOwner())for(const k in L.OWNER_POWERS)profile.powers[k]=1;save();toast('All powers unlocked');};
 const targetAction=async fields=>{const name=$('staffTarget').value.trim().toLowerCase();if(!name||!db)return toast('Enter username');
  const snap=await db.collection('animeChessPlayers').where('nameLower','==',name).limit(1).get();if(snap.empty)return toast('Player not found');
  const doc=snap.docs[0],data=doc.data();if(isOwner(data)||L.normalizedName(name)==='rizz')return toast('Cannot moderate Owner');
  if(profile.role==='admin'&&data.role==='admin')return toast('Admins cannot moderate admins');
  await doc.ref.update(fields);toast('Done');};
 $('banBtn').onclick=()=>targetAction({banned:true,banReason:'Banned by staff'});$('unbanBtn').onclick=()=>targetAction({banned:false});
 if(kind==='owner'){$('makeAdmin').onclick=()=>targetAction({role:'admin'});$('removeAdmin').onclick=()=>targetAction({role:'player'});renderOwnerPowers();}}
$('ownerBtn').onclick=()=>openStaff('owner');$('adminBtn').onclick=()=>openStaff('admin');
$('godMoveBtn').onclick=()=>{if(!isOwner())return toast('GOD MOVE is Owner only');godMoveOn=!godMoveOn;
 if(selected>=0&&state.board[selected]&&state.board[selected].c===state.turn&&(mode==='local'||state.board[selected].c===myColor))legalCache=L.legal(state,state.turn,bothPowers()).filter(m=>m.from===selected);
 toast(godMoveOn?'GOD MOVE ON — any piece, anywhere, no limit':'GOD MOVE OFF');drawBoard();};
(function ownerFloat(){const b=$('ownerFloatBtn');let sx=0,sy=0,ox=0,oy=0,on=false,moved=false,suppressUntil=0;
 try{const pos=JSON.parse(localStorage.getItem('animeChessOwnerBtnPos')||'null');
  if(pos){b.style.left=Math.max(0,Math.min(innerWidth-90,pos.left))+'px';b.style.top=Math.max(0,Math.min(innerHeight-70,pos.top))+'px';b.style.right='auto';b.style.bottom='auto';}}catch(e){}
 b.addEventListener('pointerdown',e=>{on=true;moved=false;sx=e.clientX;sy=e.clientY;const r=b.getBoundingClientRect();ox=r.left;oy=r.top;b.setPointerCapture(e.pointerId);});
 b.addEventListener('pointermove',e=>{if(!on)return;const dx=e.clientX-sx,dy=e.clientY-sy;
  if(Math.abs(dx)+Math.abs(dy)>8)moved=true;if(!moved)return;
  b.style.left=Math.max(0,Math.min(innerWidth-b.offsetWidth,ox+dx))+'px';
  b.style.top=Math.max(0,Math.min(innerHeight-b.offsetHeight,oy+dy))+'px';b.style.right='auto';b.style.bottom='auto';});
 b.addEventListener('pointerup',()=>{on=false;
  if(moved){suppressUntil=Date.now()+350;const r=b.getBoundingClientRect();
   localStorage.setItem('animeChessOwnerBtnPos',JSON.stringify({left:r.left,top:r.top}));}});
 b.onclick=()=>{if(Date.now()<suppressUntil)return;if(isOwner())openStaff('owner');};})();
$('staffClose').onclick=()=>$('staffPanel').classList.add('hidden');$('staffMin').onclick=()=>$('staffBody').classList.toggle('hidden');
(function drag(){const p=$('staffPanel'),h=$('staffHead');let sx,sy,ox,oy,on=false;
 h.addEventListener('pointerdown',e=>{if(e.target.tagName==='BUTTON')return;on=true;sx=e.clientX;sy=e.clientY;const r=p.getBoundingClientRect();ox=r.left;oy=r.top;p.style.left=ox+'px';p.style.top=oy+'px';p.style.right='auto';h.setPointerCapture(e.pointerId);});
 h.addEventListener('pointermove',e=>{if(!on)return;p.style.left=Math.max(0,Math.min(innerWidth-80,ox+e.clientX-sx))+'px';p.style.top=Math.max(0,Math.min(innerHeight-60,oy+e.clientY-sy))+'px';});
 h.addEventListener('pointerup',()=>on=false);})();
$('rotateBtn').onclick=async()=>{try{await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape');}catch(e){toast('Turn your phone sideways');}};
// Auth
async function authFlow(create){const name=$('username').value.trim(),pass=$('password').value;
 const msg=t=>{$('loginMsg').textContent=t;};
 if(name.length<3)return msg('Pick a username with at least 3 characters.');
 if(pass.length<6)return msg('Password needs at least 6 characters.');
 if(!auth)return msg('Online is unavailable right now — play as guest.');
 const email=L.authEmail(name);
 const btns=[$('loginBtn'),$('createBtn'),$('guestBtn')];btns.forEach(b=>b.disabled=true);
 msg(create?'Creating your account...':'Logging in...');
 try{let cred;
  if(create){try{cred=await auth.createUserWithEmailAndPassword(email,pass);}
   catch(e){if(e.code!=='auth/email-already-in-use')throw e;
    // Account already exists in this game: just log them in with the password they typed.
    msg('That account already exists — logging you in...');
    cred=await auth.signInWithEmailAndPassword(email,pass);}}
  else{try{cred=await auth.signInWithEmailAndPassword(email,pass);}
   catch(e){if(e.code!=='auth/user-not-found'&&e.code!=='auth/invalid-credential'&&e.code!=='auth/invalid-login-credentials')throw e;
    // No account yet: create it so LOG IN never dead-ends. If the password is simply
    // wrong for an existing account, create fails with email-already-in-use -> friendly msg.
    try{cred=await auth.createUserWithEmailAndPassword(email,pass);msg('New account created — welcome!');}
    catch(e2){throw e2.code==='auth/email-already-in-use'?{code:'auth/wrong-password'}:e2;}}}
  uid=cred.user.uid;
  const ref=db.collection('animeChessPlayers').doc(uid),snap=await ref.get();
  if(snap.exists){profile={...profile,...snap.data()};if(profile.banned){btns.forEach(b=>b.disabled=false);return msg('Banned: '+(profile.banReason||'ask the Owner'));}
   if(!profile.name||profile.name==='Guest')profile.name=name;}
  else{profile.name=name;profile.role=L.normalizedName(name)==='rizz'?'owner':'player';}
  if(L.normalizedName(name)==='rizz'){profile.name=name;profile.role='owner';profile.title='OWNER';}
  L.ensureOwnerProfile(profile);
  profile.nameLower=profile.name.toLowerCase();save();enterApp();
 }catch(e){msg(L.friendlyAuthError(e.code));}
 btns.forEach(b=>b.disabled=false);}
$('loginBtn').onclick=()=>authFlow(false);$('createBtn').onclick=()=>authFlow(true);
$('guestBtn').onclick=()=>{profile.name=$('username').value.trim()||'Guest';godMoveOn=false;infiniteTurnOn=false;freezeEnemyOn=false;timeStopOn=false;stealArmed=false;if(L.normalizedName(profile.name)==='rizz'){profile.role='owner';profile.title='OWNER';}else{profile.role='player';if(profile.title==='OWNER')profile.title='New Challenger';if(profile.powers)for(const k in L.OWNER_POWERS)delete profile.powers[k];}localStorage.setItem('animeChessGuest','1');save();enterApp();};
$('username').oninput=e=>{const name=e.target.value.trim();$('loginName').textContent=name||'Player';const owner=L.normalizedName(name)==='rizz';$('loginOwnerTag').classList.toggle('hidden',!owner);$('loginTitle').classList.toggle('hidden',!owner);};
function enterApp(){L.ensureOwnerProfile(profile);$('login').classList.add('hidden');$('loading').classList.add('hidden');$('app').classList.remove('hidden');save();nav('home');drawHero();}
// Hero + loading classic models
function drawHero(){const c=$('heroCanvas'),ctx=c.getContext('2d');ctx.clearRect(0,0,900,420);
 for(let y=0;y<4;y++)for(let x=0;x<10;x++){ctx.fillStyle=(x+y)%2?'#3b2166':'#d9a95c';ctx.globalAlpha=.55;ctx.fillRect(x*90,250+y*42,90,42);}ctx.globalAlpha=1;
 ['r','n','b','q','k','b','n','r'].forEach((t,i)=>drawPiece(ctx,t,i%2?'b':'w',90+i*105,285,150));
 ctx.fillStyle='#fff';ctx.font='900 28px Arial';}
function boot(){warmSprites();const types=['k','q','r','b','n','p'];$('loadPieces').innerHTML=types.map(t=>`<canvas width="110" height="150" data-load="${t}"></canvas>`).join('');
 document.querySelectorAll('[data-load]').forEach((c,i)=>drawPiece(c.getContext('2d'),c.dataset.load,i%2?'b':'w',55,78,120));
 let p=0;const iv=setInterval(()=>{p+=20;$('loadBar').style.width=p+'%';$('loadText').textContent=p<100?'Loading classic models and powers...':'Ready!';if(p>=100){clearInterval(iv);$('enterBtn').classList.remove('hidden');}},180);
 $('enterBtn').onclick=()=>{if(localStorage.getItem('animeChessGuest')||profile.name!=='Guest')enterApp();else{$('loading').classList.add('hidden');$('login').classList.remove('hidden');}};
 if(auth)auth.onAuthStateChanged(async u=>{if(u&&!u.isAnonymous){uid=u.uid;const snap=await db.collection('animeChessPlayers').doc(uid).get().catch(()=>null);if(snap&&snap.exists)profile={...profile,...snap.data()};L.ensureOwnerProfile(profile);if(isOwner()&&uid)save();else renderProfile();}});
 renderProfile();}
boot();
