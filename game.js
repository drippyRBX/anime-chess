'use strict';
const $=id=>document.getElementById(id), L=window.ChessLogic;
const FIREBASE_CONFIG={apiKey:"AIzaSyBrU_Lt25vXnw2q8wvHJX1IThhwiKIwXxk",authDomain:"anime-pixel-dungeon-b5a49.firebaseapp.com",projectId:"anime-pixel-dungeon-b5a49"};
let db=null,auth=null,uid=null,knownOwnerUid=null,sessionMode=localStorage.getItem('animeChessGuest')?'guest':(localStorage.getItem('animeChessSession')||null);
try{if(window.firebase){firebase.initializeApp(FIREBASE_CONFIG);auth=firebase.auth();db=firebase.firestore();}}catch(e){}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NAMES={k:'King',q:'Queen',r:'Rook',b:'Bishop',n:'Knight',p:'Pawn'};
const ACCENT={k:'#ffc928',q:'#20d6c7',r:'#7fb2ff',b:'#a855f7',n:'#ff6a2a',p:'#c084fc'};
function tier(r){return r>=2400?'CHESS GOD':r>=2000?'Grandmaster':r>=1750?'Queen':r>=1550?'Rook':r>=1400?'Bishop':r>=1300?'Knight':'Pawn';}
function defaultProfile(){return{name:'Guest',coins:500,rating:1200,wins:0,losses:0,draws:0,powers:{k:1},quest:{wins:0,captures:0,kingCaptures:0},title:'New Challenger',pfp:'',banner:'',role:'player'};}
function sanitizeProfile(p){const d=defaultProfile();if(!p||typeof p!=='object')return d;const o={...d,...p};
 o.name=String(o.name||'Guest').slice(0,24);o.title=String(o.title||d.title).slice(0,40);
 for(const k of['coins','wins','losses','draws'])o[k]=Math.max(0,Math.floor(+o[k]||0));
 o.rating=Math.max(100,Math.min(4000,Math.floor(+o.rating||1200)));
 o.powers=o.powers&&typeof o.powers==='object'?o.powers:{k:1};if(!o.powers.k)o.powers.k=1;
 o.quest=o.quest&&typeof o.quest==='object'?o.quest:{};
 for(const k of['wins','captures','kingCaptures'])o.quest[k]=Math.max(0,Math.floor(+o.quest[k]||0));
 if(o.quest.kingCaptures===0&&o.quest.checkmates)o.quest.kingCaptures=Math.floor(+o.quest.checkmates||0);
 o.pfp=typeof o.pfp==='string'?o.pfp:'';o.banner=typeof o.banner==='string'?o.banner:'';
 if(!['player','admin','owner'].includes(o.role))o.role='player';o.ownerVerified=o.ownerVerified===true;o.ownerUid=typeof o.ownerUid==='string'?o.ownerUid:null;o.uid=typeof o.uid==='string'?o.uid:null;return o;}
let profile;try{profile=sanitizeProfile(JSON.parse(localStorage.getItem('animeChessProfile')||'null'));}catch(e){profile=defaultProfile();}
ensureProfileRole();
let gameToken=0,botTimer=null,authToken=0,roomStartedKey='';
let customMode='team2',roomMode='classic',mySeat=0,isHost=false,armedAbility=null,abilityFrom=-1;
let foresight=null,godMoveOn=false,infiniteTurnOn=false,freezeEnemyOn=false,timeStopOn=false,jumpscareOn=false,stealArmed=false,armedAdmin=null,adminFrom=-1,lastJumpscareId=null,state=L.start(),mode='bot',difficulty=2,myColor='w',selected=-1,legalCache=[],anim=null,lastMove=null,gameOver=false,roomId=null,roomUnsub=null,queueUnsub=null,oppProfile={name:'Bot',rating:1200,title:'Bot'},timers={w:600,b:600,r:600},timerInt=null,chatUnsub=null,playersCache=[];
let saveTimer=null;
function save(){profile=sanitizeProfile(profile);ensureProfileRole();
 try{localStorage.setItem('animeChessProfile',JSON.stringify(profile));}catch(e){toast('Profile picture/banner too big to save on this phone');}
 renderProfile();if(profile.pendingSync&&profile.accountEmail)snapshotLocalAccount();
 const accountUser=sessionMode==='online'&&auth&&auth.currentUser&&!auth.currentUser.isAnonymous?auth.currentUser:null;
 if(db&&accountUser){uid=accountUser.uid;clearTimeout(saveTimer);saveTimer=setTimeout(()=>db.collection('animeChessPlayers').doc(uid).set({name:profile.name,nameLower:String(profile.name||'').toLowerCase(),coins:profile.coins,rating:profile.rating,wins:profile.wins,losses:profile.losses,draws:profile.draws,powers:profile.powers,quest:profile.quest,title:profile.title,pfp:profile.pfp,banner:profile.banner,uid,...(isOwner()?{role:'owner',ownerVerified:true,ownerUid:accountUser.uid,accountEmail:L.OWNER_EMAIL}:{}),updated:Date.now()},{merge:true}).catch(()=>{}),350);}}
let toastTimer=null;function toast(t){const e=$('toast');e.textContent=t;e.style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.style.opacity=0,2400);}
function nav(v){document.querySelectorAll('.view').forEach(x=>x.classList.add('hidden'));$(v).classList.remove('hidden');if(v==='social')loadSocial();if(v==='powers')renderPowers();if(v==='profile')renderProfileEdit();window.scrollTo(0,0);}
document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>nav(b.dataset.nav));
function safeCssImage(v){v=String(v||'');if(/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(v))return `background-image:url("${v}")`;
 if(/^https:\/\/[^"'()\s]+$/i.test(v))return `background-image:url("${v}")`;
 if(/^linear-gradient\([#a-z0-9(),.%\s-]+\)$/i.test(v))return `background:${v}`;return '';}
function bannerStyle(p){return safeCssImage(p&&p.banner);}
function avatarHTML(p,size){const bg=safeCssImage(p.pfp||p.avatar);return `<div class="avatar ${p.initial?'botAvatar':''}" style="${size?`width:${size}px;height:${size}px;font-size:${Math.round(size*.42)}px;`:''}${bg}">${p.initial?esc(p.initial):''}</div>`;}
function currentAuthUser(){return auth&&auth.currentUser&&!auth.currentUser.isAnonymous?auth.currentUser:null;}
// v13: the authenticated rizz@animechess.game account IS Owner — panel,
// powers, make-admin, give-coins — even if the Firestore binding doc/rules
// fail. Guest/local/anonymous "rizz" gets nothing (guest signs out, local
// session blocks, anonymous has no email).
function isOwnerAccount(){return sessionMode!=='guest'&&sessionMode!=='local'&&L.isOwnerAuthUser(currentAuthUser());}
function ownerAuthUid(){const u=currentAuthUser();return isOwnerAccount()?u.uid:null;}
function isOwner(p){if(!p||p===profile)return isOwnerAccount();
 return L.isOwnerProfile(p,knownOwnerUid||ownerAuthUid());}
function ensureProfileRole(){if(isOwnerAccount()){const u=currentAuthUser();knownOwnerUid=u.uid;
   profile.name='rizz';profile.nameLower='rizz';profile.uid=u.uid;profile.ownerUid=u.uid;profile.accountEmail=L.OWNER_EMAIL;
   L.ensureOwnerProfile(profile,u.uid,true);}
  else L.ensureOwnerProfile(profile,knownOwnerUid);
 return profile;}
async function fetchOwnerBinding(){if(isOwnerAccount()){knownOwnerUid=currentAuthUser().uid;return knownOwnerUid;}
 if(!db)return knownOwnerUid;
 try{const snap=await withTimeout(db.collection('animeChessMeta').doc('owner').get(),8000);
  knownOwnerUid=snap.exists&&snap.data()&&typeof snap.data().uid==='string'?snap.data().uid:null;}
 catch(e){}
 return knownOwnerUid;}
// Best-effort binding sync only. Owner powers are granted BEFORE this runs
// and are never taken away if the doc/rules/connection fail.
async function bindOwnerAccount(user){if(!L.isOwnerAuthUser(user)){await fetchOwnerBinding();return false;}
 sessionMode='online';knownOwnerUid=user.uid;uid=user.uid;ensureProfileRole();
 if(db){try{const ref=db.collection('animeChessMeta').doc('owner');
   await withTimeout(db.runTransaction(async tx=>{const snap=await tx.get(ref);
    const existing=snap.exists&&snap.data()?snap.data().uid:null;
    if(existing!==user.uid)tx.set(ref,{uid:user.uid,email:L.OWNER_EMAIL,claimedAt:Date.now()});}),12000);}
  catch(e){/* old rules / offline: Owner still works on this account */}}
 ensureProfileRole();return true;}
function roleTagHTML(p){const t=L.roleTag(p===profile?(isOwner()?{...p,uid:ownerAuthUid(),ownerUid:ownerAuthUid(),ownerVerified:true,accountEmail:L.OWNER_EMAIL}:p):p,knownOwnerUid||ownerAuthUid());return t?`<span class="roleTag ${t==='OWNER'?'ownerTag':'adminTag'}">${t}</span>`:'';}
function displayTitle(p){return isOwner(p)?'OWNER':(p.title||'Challenger');}
function nameHTML(p){return `<span class="${isOwner(p)?'ownerName':''}">${esc(p.name)}</span>${roleTagHTML(p)}`;}
function renderGodMove(){const b=$('godMoveBtn');if(!b)return;b.classList.toggle('hidden',!isOwner());b.classList.toggle('on',!!(isOwner()&&godMoveOn));b.setAttribute('aria-pressed',String(!!(isOwner()&&godMoveOn)));b.textContent='GOD MOVE: '+(godMoveOn?'ON — ANY PIECE ANYWHERE':'OFF');}
const OWNER_ORDER=['infiniteTurn','reviveArmy','nukeBoard','freezeEnemy','stealPiece','promoteAll','timeStop','jumpscareMode','winNow'];
const ADMIN_ORDER=['adminExtraMove','adminRevive','adminShieldKing','adminTeleport','adminFreeze'];
function isAdmin(p){return L.isAdminProfile(p||profile,knownOwnerUid)&&!isOwner(p);}
function ownerToggleOn(k){return k==='infiniteTurn'?infiniteTurnOn:k==='freezeEnemy'?freezeEnemyOn:k==='timeStop'?timeStopOn:k==='jumpscareMode'?jumpscareOn:k==='stealPiece'?stealArmed:false;}
function ownerPowerLabel(k){const p=L.OWNER_POWERS[k];return p.name+(p.toggle?': '+(ownerToggleOn(k)?'ON':'OFF'):'');}
function renderOwnerPowers(){const box=$('ownerPowers');if(box){box.classList.toggle('hidden',!isOwner());
  box.innerHTML=isOwner()?'<b>OWNER POWERS</b>'+OWNER_ORDER.map(k=>`<button data-owner-power="${k}" class="ownerPowerBtn ${ownerToggleOn(k)?'on':''} ${k==='winNow'||k==='nukeBoard'?'danger':''}" aria-pressed="${ownerToggleOn(k)}">${ownerPowerLabel(k)}</button>`).join(''):'';}
 document.querySelectorAll('[data-owner-power]').forEach(b=>{const k=b.dataset.ownerPower;
  b.textContent=ownerPowerLabel(k);b.classList.toggle('on',ownerToggleOn(k));b.setAttribute('aria-pressed',String(ownerToggleOn(k)));
  b.onclick=()=>ownerAction(k);});}
function adminVsOwner(){return L.adminBlockReason(state,myColor);}
function renderAdminPowers(){const box=$('adminPowers');if(box){const show=isAdmin();box.classList.toggle('hidden',!show);
  if(show){const blocked=adminVsOwner();box.innerHTML='<b>ADMIN POWERS</b>'+(blocked?'<p class="adminBlocked">'+esc(blocked)+'</p>':'')+ADMIN_ORDER.map(k=>{const cd=(state.adminCd&&state.adminCd[myColor]&&state.adminCd[myColor][k])||0;return `<button data-admin-power="${k}" class="adminPowerBtn ${armedAdmin===k?'on':''}" ${blocked||cd>0?'disabled':''}>${L.ADMIN_POWERS[k].name}${cd>0?' ('+cd+')':''}</button>`;}).join('')+'<p>Strong, cooldown-capped. Disabled vs Owner — Owner is immune.</p>';}
  else box.innerHTML='';}
 document.querySelectorAll('[data-admin-power]').forEach(b=>{b.onclick=()=>adminAction(b.dataset.adminPower);});}
function adminAction(k){if(!isAdmin())return toast('Admin only');if(gameOver)return toast('Game over');if($('game').classList.contains('hidden'))return toast('Start a game first');
 const blocked=adminVsOwner();if(blocked)return toast(blocked);
 if(state.seats&&state.seats.length?!isMyTurnSeat():state.turn!==myColor)return toast('Use admin powers on your turn');
 if(((state.adminCd||{})[myColor]||{})[k]>0)return toast(L.ADMIN_POWERS[k].name+' cooling down');
 if(L.ADMIN_POWERS[k].target==='none'){useAdminPower(k,-1,-1);return;}
 armedAdmin=armedAdmin===k?null:k;adminFrom=-1;armedAbility=null;
 toast(armedAdmin?L.ADMIN_POWERS[k].name+': '+L.ADMIN_POWERS[k].desc+' Click the board.':'Admin power cancelled');renderAdminPowers();drawBoard();}
function useAdminPower(k,from,to){const ns=L.adminPower(state,k,myColor,from,to);
 if(ns===state){toast('Cannot use '+L.ADMIN_POWERS[k].name+' there');return false;}
 state=ns;armedAdmin=null;adminFrom=-1;selected=-1;legalCache=[];
 toast(L.ADMIN_POWERS[k].name+'!');syncOnline();renderAdminPowers();drawBoard();return true;}
function handleAdminClick(i){const k=armedAdmin,def=L.ADMIN_POWERS[k],p=state.board[i];
 if(def.target==='enemy'||def.target==='empty'){useAdminPower(k,-1,i);return;}
 if(adminFrom<0){if(p&&p.c===myColor&&p.t!=='k'){adminFrom=i;toast('Now click the target square');}else toast('Click one of your pieces (not King) first');return;}
 useAdminPower(k,adminFrom,i);adminFrom=-1;}
// JUMPSCARE MODE (Owner only): enemy screen flash + capped-volume sound when they move.
let jumpscareAudio=null;
function jumpscareSound(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  jumpscareAudio=jumpscareAudio||new AC();if(jumpscareAudio.state==='suspended')jumpscareAudio.resume();
  const ctx=jumpscareAudio,t=ctx.currentTime,gain=ctx.createGain();
  gain.gain.setValueAtTime(0.0001,t);gain.gain.exponentialRampToValueAtTime(0.12,t+0.03); // volume capped at 0.12
  gain.gain.exponentialRampToValueAtTime(0.0001,t+0.55);gain.connect(ctx.destination);
  [180,1240,880,1560].forEach((f,i)=>{const o=ctx.createOscillator();o.type=i?'sawtooth':'square';
   o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(60,f*0.35),t+0.5);
   o.connect(gain);o.start(t);o.stop(t+0.56);});}catch(e){}}
function drawJumpscareFace(){const c=$('jumpscareCanvas');if(!c)return;const ctx=c.getContext('2d');
 const variant=Math.floor(Math.random()*4),W=c.width,H=c.height;
 ctx.fillStyle=['#000','#1a0000','#0a001a','#001a0a'][variant];ctx.fillRect(0,0,W,H);
 const cx=W/2+(Math.random()*80-40),cy=H/2,rx=210+Math.random()*70,ry=270+Math.random()*60;
 ctx.fillStyle=['#e8e3d5','#cfd8c3','#e5d0d0','#d8d8e8'][variant];
 ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,7);ctx.fill();
 ctx.fillStyle='#000';
 for(const sgn of[-1,1]){ctx.beginPath();ctx.ellipse(cx+sgn*rx*0.38,cy-ry*0.28,rx*0.17,ry*0.22,sgn*0.2,0,7);ctx.fill();
  ctx.fillStyle='#f00';ctx.beginPath();ctx.arc(cx+sgn*rx*0.38,cy-ry*0.28,7+Math.random()*6,0,7);ctx.fill();ctx.fillStyle='#000';
  ctx.fillRect(cx+sgn*rx*0.38-6,cy-ry*0.06,12,ry*0.34);}
 ctx.beginPath();ctx.ellipse(cx,cy+ry*0.48,rx*0.34,ry*0.3,0,0,7);ctx.fill();
 ctx.fillStyle='#fff';for(let i=0;i<9;i++){const x=cx-rx*0.3+i*rx*0.075;
  ctx.beginPath();ctx.moveTo(x,cy+ry*0.24);ctx.lineTo(x+rx*0.035,cy+ry*0.24+26+Math.random()*30);ctx.lineTo(x+rx*0.07,cy+ry*0.24);ctx.fill();}
 ctx.strokeStyle='rgba(255,0,0,.8)';ctx.lineWidth=5;
 for(let i=0;i<14;i++){ctx.beginPath();const x=Math.random()*W;ctx.moveTo(x,0);ctx.lineTo(x+Math.random()*60-30,H);ctx.stroke();}}
function triggerJumpscare(){const box=$('jumpscare');if(!box)return;drawJumpscareFace();
 box.classList.remove('hidden');box.classList.add('flash');jumpscareSound();
 if(navigator.vibrate)navigator.vibrate(120);
 setTimeout(()=>{box.classList.add('hidden');box.classList.remove('flash');},520);}
function maybeJumpscare(moverColor){const ev=state.jumpscareEvent;if(!ev||ev.id===lastJumpscareId)return;
 lastJumpscareId=ev.id;
 // Only the enemy who just moved sees it — never the Owner. Local: same screen, still fires.
 if(mode==='local'||moverColor===myColor)triggerJumpscare();}
let lastSyncError=0;function syncOnline(){if(mode==='online'&&roomId&&db)db.collection('animeChessRooms').doc(roomId).update({state:JSON.stringify(state),lastBy:onlineUid(),updated:Date.now()}).catch(()=>{if(Date.now()-lastSyncError>8000){lastSyncError=Date.now();toast('Connection hiccup — move may not have synced');}});}
function onlineUid(){return auth&&auth.currentUser?auth.currentUser.uid:uid;}
function ownerAction(k){if(!isOwner())return toast('Owner only');if(gameOver)return toast('Game over');if($('game').classList.contains('hidden'))return toast('Start a game first');
 const color=myColor;
 if(k==='stealPiece'){stealArmed=!stealArmed;toast(stealArmed?'STEAL PIECE armed — click an enemy piece (not the King)':'STEAL PIECE off');renderOwnerPowers();return;}
 if(k==='infiniteTurn')infiniteTurnOn=!infiniteTurnOn;
 if(k==='freezeEnemy')freezeEnemyOn=!freezeEnemyOn;
 if(k==='timeStop')timeStopOn=!timeStopOn;
 if(k==='jumpscareMode')jumpscareOn=!jumpscareOn;
 const value=k==='infiniteTurn'?infiniteTurnOn:k==='freezeEnemy'?freezeEnemyOn:k==='timeStop'?timeStopOn:k==='jumpscareMode'?jumpscareOn:undefined;
 state=L.ownerPower(state,k,color,-1,value);
 const last=state.history[state.history.length-1]||{};
 const msgs={infiniteTurn:'INFINITE TURN '+(infiniteTurnOn?'ON — move again and again':'OFF'),
  freezeEnemy:'FREEZE ENEMY '+(freezeEnemyOn?'ON — enemy turns skipped':'OFF'),
  timeStop:'TIME STOP '+(timeStopOn?'ON — your clock is stopped':'OFF'),
  jumpscareMode:'JUMPSCARE MODE '+(jumpscareOn?'ON — WARNING: enemy gets a flashing face + loud sound (volume capped) when they move':'OFF'),
  reviveArmy:'REVIVE ARMY — '+(last.count||0)+' pieces back!',
  nukeBoard:'NUKE BOARD — '+(last.count||0)+' enemy pieces destroyed!',
  promoteAll:'PROMOTE ALL — '+(last.count||0)+' pawns are Queens!',
  winNow:'WIN NOW — Owner victory!'};
 toast(msgs[k]||L.OWNER_POWERS[k].name);
 selected=-1;legalCache=[];syncOnline();renderOwnerPowers();drawBoard();
 const winner=L.winnerOf(state);if(winner)finish(winner,winReasonText());}
function renderProfile(){ensureProfileRole();$('coins').textContent=profile.coins+' Chess Coins';
 $('profileCard').innerHTML=`${avatarHTML(profile)}<div><b>${nameHTML(profile)}</b><br><small>${esc(displayTitle(profile))} · Crown ${profile.rating} ${tier(profile.rating)}</small></div>`;
 $('profileCard').onclick=()=>showProfile(profile);
 $('ownerBtn').classList.toggle('hidden',!isOwner());$('adminBtn').classList.toggle('hidden',profile.role!=='admin'||isOwner());$('ownerFloatBtn').classList.toggle('hidden',!isOwner()||$('app').classList.contains('hidden'));renderGodMove();renderOwnerPowers();renderAdminPowers();
 $('myCard').innerHTML=playerCard(profile);$('oppCard').innerHTML=playerCard(oppProfile);
 $('myCard').onclick=()=>showProfile(profile);$('oppCard').onclick=()=>showProfile(oppProfile);}
function playerCard(p){return `<div class="banner" style="${bannerStyle(p)}"></div><div style="display:flex;gap:9px;align-items:center">${avatarHTML(p)}<div><b>${nameHTML(p)}</b><br><small>${esc(displayTitle(p))}</small><br><small>Crown ${Math.floor(+p.rating)||1200} · ${tier(p.rating||1200)}</small></div></div>`;}
function showProfile(p){$('profilePopupCard').innerHTML=`<div class="banner" style="${bannerStyle(p)}"></div>${avatarHTML(p,92)}<h2>${nameHTML(p)}</h2><p>${esc(displayTitle(p))}</p>${isOwner(p)?'<p><b>GOD MOVE + OP OWNER POWERS</b> — infinite turn, revive army, nuke board, freeze enemy, steal piece, promote all, time stop, jumpscare mode, win now</p>':isAdmin(p)?'<p><b>ADMIN POWERS</b> — extra move, revive, king shield, teleport, freeze (cooldowns; disabled vs Owner)</p>':''}<p><b>Crown Rating ${Math.floor(+p.rating)||1200}</b> · ${tier(p.rating||1200)}</p><p>Wins ${Math.floor(+p.wins)||0} · Losses ${Math.floor(+p.losses)||0} · Draws ${Math.floor(+p.draws)||0}</p><button onclick="document.getElementById('profilePopup').classList.add('hidden')">CLOSE</button>`;
 $('profilePopup').classList.remove('hidden');}
$('profilePopup').onclick=e=>{if(e.target.id==='profilePopup')e.target.classList.add('hidden');};

// Classic 3D-looking chess piece models drawn with gradients, bevels and shadows.
function drawPiece(ctx,type,color,x,y,s,alpha=1){ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(s/100,s/100);
 const light=color==='w',red=color==='r',base=light?'#fff3cf':red?'#ff8a75':'#2b2340',mid=light?'#e8b64c':red?'#d92b1f':'#5b3a8e',dark=light?'#8a5a12':red?'#5e0a06':'#120d24',hi=light?'#ffffff':red?'#ffd6cc':'#c4b5fd',accent=ACCENT[type];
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
const pieceSprites={};let spriteBroken=false;
function spriteHasPixels(c){try{const d=c.getContext('2d').getImageData(60,40,80,120).data;
 for(let i=3;i<d.length;i+=16)if(d[i]>0)return true;return false;}catch(e){return true;}}
function pieceSprite(type,color){const key=type+color;if(pieceSprites[key])return pieceSprites[key];
 try{const c=document.createElement('canvas');c.width=c.height=200;
  const ctx=c.getContext('2d');if(!ctx)throw new Error('no 2d context');
  ctx.imageSmoothingEnabled=true;drawPiece(ctx,type,color,100,104,176);
  if(!spriteHasPixels(c))throw new Error('blank sprite');
  pieceSprites[key]=c;return c;}
 catch(e){spriteBroken=true;return null;}}
function warmSprites(){for(const t of['k','q','r','b','n','p'])for(const col of['w','b','r'])pieceSprite(t,col);}
// Draw a piece no matter what: sprite -> direct vector -> bold letter disc.
function drawPieceAt(ctx,p,x,y,size){const spr=spriteBroken?null:pieceSprite(p.t,p.c);
 if(spr){ctx.imageSmoothingEnabled=true;ctx.drawImage(spr,x,y,size,size);return;}
 try{drawPiece(ctx,p.t,p.c,x+size/2,y+size/2+4,size*.92);return;}catch(e){}
 ctx.save();ctx.beginPath();ctx.arc(x+size/2,y+size/2,size*.36,0,7);
 ctx.fillStyle=p.c==='w'?'#fff3cf':p.c==='r'?'#e63b2e':'#2b2340';ctx.fill();
 ctx.lineWidth=5;ctx.strokeStyle='#0a0418';ctx.stroke();
 ctx.fillStyle=p.c==='w'?'#2a1800':'#ffffff';ctx.font='900 '+Math.round(size*.42)+'px Arial';
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText(p.t.toUpperCase(),x+size/2,y+size/2+2);ctx.restore();}
let boardBase=null;
function makeBoardBase(){const c=document.createElement('canvas');c.width=c.height=800;const ctx=c.getContext('2d'),S=100;ctx.imageSmoothingEnabled=true;
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){const light=(x+y)%2===0;
  ctx.fillStyle=light?'#f0d29a':'#5b2f8f';ctx.fillRect(x*S,y*S,S,S);
  ctx.fillStyle=light?'rgba(255,255,255,.35)':'rgba(0,0,0,.18)';ctx.fillRect(x*S,y*S,S,10);
  ctx.fillStyle=light?'#5b2f8f':'#f0d29a';ctx.font='bold 16px Arial';
  if(x===0)ctx.fillText(8-y,6,y*S+20);if(y===7)ctx.fillText('abcdefgh'[x],x*S+80,790);}
 ctx.strokeStyle='#160a2e';ctx.lineWidth=4;for(let i=1;i<8;i++){ctx.beginPath();ctx.moveTo(i*S,0);ctx.lineTo(i*S,800);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*S);ctx.lineTo(800,i*S);ctx.stroke();}
 return c;}
let animLoopOn=false;
function renderBoardFrame(){const c=$('board');if(!c)return false;
 if(c.width!==800||c.height!==800){c.width=800;c.height=800;}
 const ctx=c.getContext('2d');if(!ctx)return false;const S=100;
 ctx.imageSmoothingEnabled=true;try{ctx.imageSmoothingQuality='high';}catch(e){}
 state=L.normalizeState(state);
 if(!boardBase)boardBase=makeBoardBase();
 ctx.clearRect(0,0,800,800);ctx.drawImage(boardBase,0,0);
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
 const drawAt=(p,i)=>{const[x,y]=cell(i);drawPieceAt(ctx,p,x*S+2,y*S-2,96);
  if(state.shields[i]){ctx.strokeStyle='#54d9ff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(x*S+50,y*S+50,43,0,7);ctx.stroke();}
  if(p.frozen>0){ctx.fillStyle='rgba(125,211,252,.55)';ctx.fillRect(x*S+4,y*S+4,S-8,S-8);ctx.fillStyle='#04222e';ctx.font='900 15px Arial';ctx.fillText('FROZEN',x*S+14,y*S+22);}
  if(p.bomb){ctx.fillStyle='#e63b2e';ctx.beginPath();ctx.arc(x*S+80,y*S+20,15,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.font='900 11px Arial';ctx.fillText('BOMB',x*S+62,y*S+24);}};
 state.board.forEach((p,i)=>{if(p&&(!anim||anim.to!==i))drawAt(p,i);});
 if(anim){const t=Math.min(1,(performance.now()-anim.start)/260),e=1-Math.pow(1-t,3);
  const[fx,fy]=cell(anim.from),[tx,ty]=cell(anim.to);
  const x=(fx+(tx-fx)*e)*S+2,y=(fy+(ty-fy)*e)*S-2-Math.sin(e*Math.PI)*22;
  drawPieceAt(ctx,anim.piece,x,y,96);
  if(anim.capture&&t<1){ctx.strokeStyle=ACCENT[anim.piece.t];ctx.lineWidth=6;ctx.lineCap='round';
   for(let k=0;k<10;k++){const a=k/10*Math.PI*2+t*2;ctx.beginPath();
    ctx.moveTo(tx*S+50+Math.cos(a)*16,ty*S+50+Math.sin(a)*16);
    ctx.lineTo(tx*S+50+Math.cos(a)*(30+t*34),ty*S+50+Math.sin(a)*(30+t*34));ctx.stroke();}}
  if(t>=1)anim=null;}
 return !!anim;}
function drawBoard(){const moving=renderBoardFrame();updateSide();
 requestAnimationFrame(()=>renderBoardFrame());
 if(moving&&!animLoopOn){animLoopOn=true;
  const step=()=>{if(renderBoardFrame())requestAnimationFrame(step);else{animLoopOn=false;renderBoardFrame();}};
  requestAnimationFrame(step);}}
function notation(m){const f=i=>'abcdefgh'[i%8]+(8-((i/8)|0));return NAMES[state.board[m.to]?.t||'p']+' '+f(m.from)+'→'+f(m.to)+(m.capture?' x':'');}
function updateSide(){const st=L.status(state,activePowers(state.turn));
 const seatNow=state.seats&&state.seats[state.activeSeat];
 $('status').textContent=gameOver?$('status').textContent:(st==='check'?'KING IN DANGER!':seatNow?(isMyTurnSeat()?'Your move — '+seatNow.name:seatNow.name+' to move'+(seatNow.bot?' (bot)':'')):state.turn===myColor||mode==='local'?'Your move':'Opponent move');
 $('history').innerHTML=state.history.slice(-80).map((h,i0)=>{const i=i0+Math.max(0,state.history.length-80);return h.ability?`${i+1}. ABILITY: ${esc(L.ABILITIES[h.ability]?.name||h.ability)}`:h.adminPower?`${i+1}. ${esc(L.ADMIN_POWERS[h.adminPower]?.name||h.adminPower)}`:h.ownerPower?`${i+1}. ${esc(L.OWNER_POWERS[h.ownerPower]?.name||h.ownerPower)}${h.count?' x'+h.count:''}${h.on!==undefined?' '+(h.on?'ON':'OFF'):''}`:h.move?`${i+1}. ${h.piece?NAMES[h.piece]:''} ${'abcdefgh'[h.move.from%8]}${8-((h.move.from/8)|0)}→${'abcdefgh'[h.move.to%8]}${8-((h.move.to/8)|0)}`:'';}).join('<br>');$('history').scrollTop=99999;
 const cap=a=>(a||[]).map(t=>NAMES[t]||t).join(', ')||'None';
 $('capturedByMe').innerHTML='<b>Captured</b><br>'+cap(state.captured[myColor]);$('capturedByOpp').innerHTML='<b>Captured</b><br>'+cap(state.captured[state.mode==='ffa3'&&state.turn!==myColor?state.turn:(myColor==='w'?'b':'w')]);
 $('cooldowns').innerHTML='<b>Power cooldowns</b>'+Object.keys(L.POWERS).map(t=>`<div>${NAMES[t]}: ${state.cooldowns[myColor][t]||0}</div>`).join('');
 const meter=(label,val)=>`<div class="powerMeter"><span>${label} Power ${val||0}/${L.POWER_GOAL}</span><div class="meterBar"><i style="width:${Math.min(100,val||0)}%"></i></div></div>`;
 const oppColor=state.mode==='ffa3'?(state.turn!==myColor?state.turn:'b'):(myColor==='w'?'b':'w');
 if($('powerMeterOpp'))$('powerMeterOpp').innerHTML=meter(esc(oppProfile.name||'Opponent'),state.powerMeter?.[oppColor]);
 if($('powerMeterMe'))$('powerMeterMe').innerHTML=meter(esc(profile.name||'You'),state.powerMeter?.[myColor]);
 renderGodMove();renderOwnerPowers();renderAdminPowers();$('powerInfo').innerHTML='<b>Anime powers</b>'+Object.keys(profile.powers).filter(t=>!L.OWNER_POWERS[t]&&!L.ADMIN_POWERS[t]).map(t=>`<div>${L.POWERS[t]?L.POWERS[t].name:L.ABILITIES[t]?L.ABILITIES[t].name:t}</div>`).join('')+(isOwner()?'<div><b>OWNER POWERS</b> — use the buttons above</div>':isAdmin()?'<div><b>ADMIN POWERS</b> — use the buttons above'+(adminVsOwner()?' (disabled vs Owner)':'')+'</div>':'')+(profile.powers.foresight?'<button id="foresightBtn">FORESIGHT HINT</button>':'')+(profile.powers.survival?`<div>Survival: ${state.survivalReady&&state.survivalReady[myColor]?'ready — saves your King once':'used'}</div>`:'');
 renderSeats();renderAbilities();
 const fb=$('foresightBtn');if(fb)fb.onclick=()=>{if(state.turn!==myColor&&mode!=='local')return toast('Foresight on your turn');foresight=L.botMove(state,2,bothPowers());toast(foresight?'Foresight shows best move':'No moves');drawBoard();};}
function activePowers(color){const seat=state.seats&&state.seats.find(x=>x.color===color);
 const base=seat&&seat.powers?seat.powers:(mode==='local'||color===myColor)?profile.powers:(oppProfile.powers||{k:1});const powers={...base};
 for(const k in L.OWNER_POWERS)delete powers[k];for(const k in L.ADMIN_POWERS)delete powers[k];
 if(isOwner()&&color===myColor&&isMyTurnSeat()){if(godMoveOn)powers.godMove=1;if(infiniteTurnOn)powers.infiniteTurn=1;if(freezeEnemyOn)powers.freezeEnemy=1;if(timeStopOn)powers.timeStop=1;}
 if(isOwner()&&godMoveOn&&mode==='local')powers.godMove=1;return powers;}
function bothPowers(){return{w:activePowers('w'),b:activePowers('b'),r:activePowers('r')};}
function winReasonText(){return state.winReason==='power'?'Power Victory':state.winReason==='owner'?'WIN NOW — Owner victory':state.winReason==='last-standing'?'LAST KING STANDING':state.winReason==='resign'?'Opponent resigned':state.winReason==='timeout'?'Time out':'King captured';}
function leaveRoom(){if(roomUnsub)roomUnsub();roomUnsub=null;roomId=null;roomStartedKey='';$('waiting').classList.add('hidden');}
function startGame(m,opp,opts){opts=opts||{};if(m!=='online')leaveRoom();gameToken++;clearTimeout(botTimer);anim=null;mode=m;if(opp)oppProfile=opp;state=L.start(opts.custom||'classic');
 if(opts.seats){state.seats=opts.seats;state.activeSeat=0;}
 state.ownerUid=knownOwnerUid||ownerAuthUid();state.roles={};for(const c of L.colorsOf(state)){const seat=state.seats&&state.seats.find(x=>x.color===c);
  state.roles[c]=seat?(L.isOwnerProfile(seat,knownOwnerUid||ownerAuthUid())?'owner':(seat.role==='admin'?'admin':'player')):c===myColor?(isOwner()?'owner':(profile.role==='admin'?'admin':'player')):(L.isOwnerProfile(oppProfile,knownOwnerUid||ownerAuthUid())?'owner':(oppProfile.role==='admin'?'admin':'player'));}
 if(mode==='local')state.roles[myColor==='w'?'b':'w']='player';
 armedAbility=null;abilityFrom=-1;armedAdmin=null;adminFrom=-1;lastJumpscareId=null;
 state.survivalReady[myColor]=!!profile.powers.survival;
 for(const c of L.colorsOf(state))state.survivalReady[c]=c===myColor?!!profile.powers.survival:!!(oppProfile.powers&&oppProfile.powers.survival);
 selected=-1;legalCache=[];lastMove=null;foresight=null;godMoveOn=false;infiniteTurnOn=false;freezeEnemyOn=false;timeStopOn=false;jumpscareOn=false;stealArmed=false;gameOver=false;$('rematchBtn').classList.add('hidden');$('changeBotBtn').classList.add('hidden');timers={w:600,b:600,r:600};nav('game');renderProfile();drawBoard();$('myTimer').textContent='10:00';$('oppTimer').textContent='10:00';startTimers();maybeBotTurn();}
function startTimers(){clearInterval(timerInt);const token=gameToken;timerInt=setInterval(()=>{if(token!==gameToken||gameOver||$('game').classList.contains('hidden'))return;
 const stopped=isOwner()&&timeStopOn&&state.turn===myColor;
 if(!stopped)timers[state.turn]=Math.max(0,(timers[state.turn]??600)-1);
 const fmt=v=>{v=Math.max(0,v||0);return Math.floor(v/60)+':'+String(v%60).padStart(2,'0');};
 $('myTimer').textContent=fmt(timers[myColor]);
 $('oppTimer').textContent=fmt(timers[state.mode==='ffa3'&&state.turn!==myColor?state.turn:(myColor==='w'?'b':'w')]);
 if(!stopped&&timers[state.turn]<=0){const out=state.turn;
  if(state.mode==='ffa3'&&out!==myColor){state.eliminated[out]=true;state.board=state.board.map(q=>q&&q.c===out?null:q);
   const alive=L.aliveColors(state);toast(out.toUpperCase()+' timed out and is eliminated');syncOnline();
   if(alive.length===1)finish(alive[0],'Last King standing');else{state.turn=L.nextColor(state,out);drawBoard();maybeBotTurn();}}
  else finish(state.mode==='ffa3'?L.aliveColors(state).find(c=>c!==out):(out==='w'?'b':'w'),'Time out');}},1000);}
function doMove(m,remote){if(gameOver||!m)return;const piece=state.board[m.from];
 if(!piece||piece.c!==state.turn)return;
 const needsPromo=piece.t==='p'&&((piece.c==='w'&&m.to<8)||(piece.c==='b'&&m.to>=56)||(piece.c==='r'&&m.to%8===7));
 if(needsPromo&&!m.promo&&!remote){const token=gameToken;showPromo(choice=>{if(token!==gameToken||gameOver)return;m.promo=choice;doMove(m,remote);});return;}
 anim={from:m.from,to:m.to,piece:{...piece},capture:m.capture,start:performance.now()};lastMove=m;
 completeMove(m,remote);}
function showPromo(cb){const p=$('promo');p.innerHTML='';p.classList.remove('hidden');['q','r','b','n'].forEach(t=>{const b=document.createElement('button');b.textContent=NAMES[t];b.onclick=()=>{p.classList.add('hidden');cb(t);};p.appendChild(b);});}
function completeMove(m,remote){const before=state,mover=before.board[m.from]?before.board[m.from].c:state.turn;state=L.apply(state,m,bothPowers());
 if(state.history.length===before.history.length&&!L.winnerOf(state)){anim=null;toast('That move is not legal');drawBoard();return;}
 selected=-1;legalCache=[];drawBoard();
 const last=state.history[state.history.length-1];
 if(m.god)toast('GOD MOVE!');
 if(last&&last.survivalSaved)toast('SURVIVAL POWER: King saved once — attacker destroyed!');
 if(last&&last.shieldSaved)toast('SUN GOD SHIELD: King capture blocked!');
 if(last&&last.adminShieldSaved)toast('ADMIN KING SHIELD: King capture blocked!');
 if(!remote)maybeJumpscare(mover);
 if(last&&last.bombHits)toast('BOMB PAWN EXPLODED — '+last.bombHits+' pieces destroyed!');
 if(!remote)syncOnline();
 const winner=L.winnerOf(state);
 if(winner)return finish(winner,winReasonText());
 if(L.status(state,bothPowers())==='stalemate')return finish(null,'Stalemate');
 maybeBotTurn();}
function currentSeat(){return state.seats&&state.seats[state.activeSeat];}
function isMyTurnSeat(){const seat=currentSeat();if(!seat)return mode==='local'||state.turn===myColor;return !!seat.mine||(seat.uid&&seat.uid===onlineUid())||(mode==='local'&&!seat.bot);}
function maybeBotTurn(){if(gameOver)return;const seat=currentSeat(),token=gameToken;
 const schedule=ms=>{clearTimeout(botTimer);botTimer=setTimeout(()=>{if(token===gameToken&&!gameOver)botTurn();},ms);};
 if(seat&&seat.bot&&(mode!=='online'||isHost)){schedule(420);return;}
 if(mode==='bot'&&state.turn!==myColor)schedule(380);}
function botUseAbility(seat){if(!seat||!seat.powers||Math.random()>0.3)return false;
 const color=seat.color,owned=Object.keys(L.ABILITIES).filter(id=>seat.powers[id]&&!(state.abilityCd[color][id]>0));
 for(const id of owned){let from=-1,to=-1;
  if(id==='meteor'||id==='freezePiece'){let best=-1;state.board.forEach((p,i)=>{if(p&&p.c!==color&&p.t!=='k'&&L.VAL[p.t]>best){best=L.VAL[p.t];to=i;}});}
  else if(id==='shieldAll'||id==='doubleMove'){}
  else continue;
  const ns=L.ability(state,id,color,from,to);
  if(ns!==state){state=ns;toast(seat.name+' used '+L.ABILITIES[id].name+'!');syncOnline();drawBoard();const w=L.winnerOf(state);if(w)finish(w,winReasonText());return true;}}
 return false;}
function botTurn(){if(gameOver)return;$('status').textContent='Bot is thinking...';
 const seat=currentSeat();
 if(seat){if(!seat.bot||(mode==='online'&&!isHost))return;botUseAbility(seat);if(gameOver)return;
  const m=L.botMove(state,seat.level||difficulty,bothPowers());if(m)doMove(m);return;}
 if(state.turn===myColor)return;const m=L.botMove(state,difficulty,bothPowers());if(m)doMove(m);}
function finish(winner,reason){if(gameOver)return;gameOver=true;clearTimeout(botTimer);anim=null;let msg=reason;
 if(mode==='online'&&winner&&!state.winner){state.winner=winner;state.winReason=reason==='Resigned'?'resign':'timeout';syncOnline();}
 if(mode!=='local'){if(winner===myColor){profile.wins++;profile.quest=profile.quest||{wins:0,captures:0,kingCaptures:0};profile.quest.wins++;if(reason==='King captured')profile.quest.kingCaptures=(profile.quest.kingCaptures||0)+1;profile.quest.captures+=state.captured[myColor].length;checkQuestUnlocks();profile.coins+=150;profile.rating=Math.max(100,profile.rating+L.ratingChange(profile.rating,oppProfile.rating||1200,1));msg+=' — YOU WIN +150 Chess Coins';}
  else if(winner){profile.losses++;profile.coins+=35;profile.rating=Math.max(100,profile.rating+L.ratingChange(profile.rating,oppProfile.rating||1200,0));msg+=' — YOU LOSE +35 Chess Coins';}
  else{profile.draws++;profile.coins+=70;msg+=' — DRAW +70 Chess Coins';}save();}
 $('status').textContent=msg;toast(msg);if(mode==='bot'||state.mode!=='classic'){$('rematchBtn').textContent=state.mode!=='classic'?'REMATCH '+L.MODES[state.mode].name:'REMATCH BOT';$('rematchBtn').classList.remove('hidden');$('changeBotBtn').classList.remove('hidden');}drawBoard();}
$('board').onpointerdown=e=>{if(gameOver||anim)return;e.preventDefault();
 const r=e.currentTarget.getBoundingClientRect();let x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);
 if(x<0||x>7||y<0||y>7)return;if(myColor==='b'){x=7-x;y=7-y;}const i=y*8+x;
 if(stealArmed&&isOwner()){const p=state.board[i];
  if(p&&p.c!==myColor&&p.t!=='k'){state=L.ownerPower(state,'stealPiece',myColor,i);stealArmed=false;
   toast('STEAL PIECE — '+NAMES[p.t]+' is yours now!');selected=-1;legalCache=[];syncOnline();renderOwnerPowers();drawBoard();return;}
  return toast('STEAL PIECE: click an enemy piece (not the King)');}
 if(armedAdmin){handleAdminClick(i);return;}
 if(armedAbility){handleAbilityClick(i);return;}
 if(state.seats&&state.seats.length&&!isMyTurnSeat())return;
 if(mode==='bot'&&state.turn!==myColor)return;if(mode==='online'&&state.turn!==myColor&&!(state.seats&&state.seats.length))return;
 const m=legalCache.find(m=>m.to===i);if(m)return doMove(m);
 const p=state.board[i];if(p&&p.c===state.turn&&(mode==='local'||p.c===myColor||isMyTurnSeat())){selected=i;legalCache=L.legal(state,state.turn,bothPowers()).filter(m=>m.from===i);}else{selected=-1;legalCache=[];}drawBoard();};
$('resignBtn').onclick=()=>{if(gameOver)return;
 if(state.mode==='ffa3'){state.eliminated[myColor]=true;
  state.board=state.board.map(q=>q&&q.c===myColor?null:q);
  const alive=L.aliveColors(state);
  if(alive.length===1)state.winner=alive[0];
  syncOnline();return finish(alive.length===1?alive[0]:'resigned-ffa','Resigned');}
 finish(myColor==='w'?'b':'w','Resigned');};
$('drawBtn').onclick=()=>{if(gameOver)return;
 if(mode==='bot'||mode==='local')return finish(null,'Draw agreed');
 if(state.drawOffer&&state.drawOffer!==myColor){state.winner=null;syncOnline();return finish(null,'Draw agreed');}
 state.drawOffer=myColor;syncOnline();toast('Draw offer sent — opponent taps DRAW to accept');};

// ----- v7 CUSTOM MODES: 2v2 / 3v3 teams + 3-player free-for-all, bot fill -----
const SEAT_COLORS={team2:['w','b','w','b'],team3:['w','b','w','b','w','b'],ffa3:['w','b','r'],classic:['w','b']};
const COLOR_NAME={w:'GOLD',b:'PURPLE',r:'RED'};
function seatLabel(modeKey,i,color){return modeKey==='ffa3'?COLOR_NAME[color]:'TEAM '+(color==='w'?'GOLD':'PURPLE')+' · SEAT '+(Math.floor(i/2)+1);}
function mySeatObj(color,i){ensureProfileRole();return{name:profile.name,rating:profile.rating,title:displayTitle(profile),pfp:profile.pfp,banner:profile.banner,role:profile.role,ownerVerified:isOwner(),ownerUid:isOwner()?ownerAuthUid():null,accountEmail:isOwner()?L.OWNER_EMAIL:null,powers:{...profile.powers},color,team:color,bot:false,mine:true,uid:onlineUid()||null,label:seatLabel(customMode,i,color)};}
function botSeatObj(color,i,modeKey){const bot=L.BOTS[(difficulty+i-1)%L.BOTS.length];
 return{name:bot.name,rating:bot.rating,title:bot.title,initial:bot.initial,avatar:bot.avatar,banner:bot.banner,role:'bot',powers:{...bot.powers,meteor:bot.level>=3?1:0,freezePiece:bot.level>=2?1:0,shieldAll:bot.level>=3?1:0,doubleMove:bot.level>=4?1:0},color,team:color,bot:true,level:bot.level,label:seatLabel(modeKey,i,color)};}
function buildSeats(modeKey,filled){const colors=SEAT_COLORS[modeKey];filled=filled||[];
 return colors.map((color,i)=>filled[i]?{...filled[i],color,team:color,label:seatLabel(modeKey,i,color)}:(i===0?mySeatObj(color,i):botSeatObj(color,i,modeKey)));}
function startCustomBotGame(modeKey){customMode=modeKey;myColor='w';mySeat=0;isHost=true;roomId=null;
 const seats=buildSeats(modeKey);
 const opp=seats.find(s=>s.color!=='w')||seats[1];
 startGame('bot',opp,{custom:modeKey,seats});
 toast(L.MODES[modeKey].name+' — bots filled the empty seats. You are '+seats[0].label);}
function renderCustomMode(){document.querySelectorAll('[data-custom-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.customMode===customMode));
 $('customDesc').textContent=L.MODES[customMode].name+' — '+L.MODES[customMode].desc;}
document.querySelectorAll('[data-custom-mode]').forEach(b=>b.onclick=()=>{customMode=b.dataset.customMode;renderCustomMode();});
renderCustomMode();
$('customBotBtn').onclick=()=>startCustomBotGame(customMode);
$('customLobbyBtn').onclick=()=>createRoom(false,customMode);
$('customMatchBtn').onclick=()=>matchmake(customMode);
function renderSeats(){const box=$('seatsStrip');if(!box)return;
 if(!state.seats||!state.seats.length){box.innerHTML='';return;}
 box.innerHTML='<b>'+esc(L.MODES[state.mode].name)+'</b>'+state.seats.map((s,i)=>{
  const cls=s.color==='w'?'teamGold':s.color==='r'?'teamRed':'teamPurple';
  const dead=state.eliminated&&state.eliminated[s.color];
  return `<div class="seatChip ${cls} ${i===state.activeSeat&&!gameOver?'active':''} ${dead?'eliminated':''}"><span>${nameHTML(s)}<br><small>${esc(s.label||COLOR_NAME[s.color])}${s.bot?' · BOT':''}${s.mine||(s.uid&&s.uid===onlineUid())?' · YOU':''}</small></span><small>${dead?'ELIMINATED':i===state.activeSeat?'TO MOVE':'Crown '+(Math.floor(+s.rating)||1200)}</small></div>`;}).join('');}
// ----- v7 ABILITIES in battle -----
function renderAbilities(){const box=$('abilityPanel');if(!box)return;
 const owned=Object.keys(L.ABILITIES).filter(id=>profile.powers[id]);
 if(!owned.length){box.innerHTML='<b>ABILITIES</b><p>None owned yet — buy them with Chess Coins or finish quests in POWERS.</p>';return;}
 box.innerHTML='<b>ABILITIES</b><div class="abilityGrid">'+owned.map(id=>{
  const cd=(state.abilityCd&&state.abilityCd[myColor]&&state.abilityCd[myColor][id])||0;
  return `<button class="abilityBtn ${armedAbility===id?'on':''}" data-ability="${id}" ${cd>0?'disabled':''}>${L.ABILITIES[id].name}${cd>0?' ('+cd+')':''}</button>`;}).join('')+'</div>'+(armedAbility?'<p>'+esc(L.ABILITIES[armedAbility].desc)+' Click the board.</p>':'');
 box.querySelectorAll('[data-ability]').forEach(b=>b.onclick=()=>armAbility(b.dataset.ability));}
function armAbility(id){if(gameOver)return toast('Game over');
 if(state.seats&&state.seats.length?!isMyTurnSeat():state.turn!==myColor)return toast('Use abilities on your turn');
 if(((state.abilityCd||{})[myColor]||{})[id]>0)return toast(L.ABILITIES[id].name+' cooling down');
 if(L.ABILITIES[id].target==='none'){useAbility(id,-1,-1);return;}
 armedAbility=armedAbility===id?null:id;abilityFrom=-1;
 toast(armedAbility?L.ABILITIES[id].name+': '+L.ABILITIES[id].desc:'Ability cancelled');drawBoard();}
function useAbility(id,from,to){const ns=L.ability(state,id,myColor,from,to);
 if(ns===state){toast('Cannot use '+L.ABILITIES[id].name+' there');return false;}
 state=ns;armedAbility=null;abilityFrom=-1;selected=-1;legalCache=[];
 toast(L.ABILITIES[id].name+'!');syncOnline();drawBoard();
 const winner=L.winnerOf(state);if(winner)finish(winner,winReasonText());
 return true;}
function handleAbilityClick(i){const id=armedAbility,def=L.ABILITIES[id],p=state.board[i];
 if(def.target==='enemy'||def.target==='empty'){useAbility(id,-1,i);return;}
 if(abilityFrom<0){if(p&&p.c===myColor){abilityFrom=i;toast('Now click the target square');}else toast('Click one of your pieces first');return;}
 useAbility(id,abilityFrom,i);abilityFrom=-1;}

// Play setup — prominent bot opponents with names, avatars and Crown Ratings
function botProfile(bot){return{...bot,role:'bot',wins:0,losses:0,draws:0};}
function renderBotChoices(){const html=L.BOTS.map(bot=>`<button class="botChoice ${bot.level===difficulty?'selected':''}" data-bot="${bot.level}" aria-pressed="${bot.level===difficulty}">${avatarHTML(botProfile(bot),64)}<span class="botDifficulty">${bot.difficulty.toUpperCase()}</span><b>${esc(bot.name)}</b><small>${esc(bot.title)}</small><strong>Crown Rating ${bot.rating} · ${tier(bot.rating)}</strong></button>`).join('');
 $('homeBotGrid').innerHTML=html;$('diffRow').innerHTML=html;
 document.querySelectorAll('[data-bot]').forEach(b=>b.onclick=()=>{difficulty=+b.dataset.bot;renderBotChoices();toast(L.BOTS[difficulty-1].name+' selected — Crown '+L.BOTS[difficulty-1].rating);});}
function startBotGame(){myColor='w';const bot=L.BOTS[difficulty-1];startGame('bot',botProfile(bot));toast('VS '+bot.name+' · '+bot.difficulty+' · Crown '+bot.rating);}
renderBotChoices();
$('botBtn').onclick=startBotGame;$('homeStartBot').onclick=startBotGame;$('homeBotBtn').onclick=startBotGame;
$('rematchBtn').onclick=()=>{if(state.mode&&state.mode!=='classic'&&mode!=='online')startCustomBotGame(state.mode);else startBotGame();};
$('changeBotBtn').onclick=()=>{nav('play');renderBotChoices();};
$('localBtn').onclick=()=>{myColor='w';startGame('local',{name:'Player 2',rating:1200,title:'Local'});};
function roomCodeGen(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let out='';for(let i=0;i<5;i++)out+=chars[Math.floor(Math.random()*chars.length)];return out;}
async function ensureAnon(){if(!auth)return false;
 try{if(!auth.currentUser)await withTimeout(auth.signInAnonymously(),12000);return !!auth.currentUser;}
 catch(e){toast('Online connection failed — check internet and try again');return false;}}
async function createRoom(matchmaking,modeKey){if(!db||!await ensureAnon())return toast('Online needs connection');
 try{const me=onlineUid();roomMode=modeKey||'classic';myColor='w';mySeat=0;isHost=true;roomStartedKey='';
  for(let tries=0;tries<8;tries++){roomId=roomCodeGen();
   const ref=db.collection('animeChessRooms').doc(roomId),snap=await ref.get();
   if(snap.exists)continue;
   const seats=roomMode==='classic'?[]:[{...publicProfile(),uid:me,color:'w',team:'w',bot:false,label:seatLabel(roomMode,0,'w')}];
   await ref.set({code:roomId,host:me,hostProfile:publicProfile(),guest:null,guestProfile:null,status:'waiting',mode:roomMode,seats,state:JSON.stringify(L.start(roomMode)),rating:profile.rating,matchmaking:!!matchmaking,created:Date.now(),updated:Date.now()});
   showWaiting({mode:roomMode,seats});listenRoom();return;}
  toast('Could not make a lobby code — try again');}
 catch(e){toast('Could not create lobby — check connection');}}
function publicProfile(){ensureProfileRole();const u=currentAuthUser();return{name:profile.name,nameLower:profile.name.toLowerCase(),rating:profile.rating,title:displayTitle(profile),pfp:profile.pfp,banner:profile.banner,wins:profile.wins,losses:profile.losses,draws:profile.draws,powers:profile.powers,role:profile.role,uid:sessionMode==='online'&&u?u.uid:null,ownerVerified:isOwner(),ownerUid:isOwner()?ownerAuthUid():null,accountEmail:isOwner()?L.OWNER_EMAIL:null};}
function showWaiting(d){$('waiting').classList.remove('hidden');setTimeout(()=>$('waiting').scrollIntoView({behavior:'smooth',block:'start'}),60);
 const modeKey=(d&&d.mode)||roomMode||'classic';
 $('waitingText').textContent='Lobby code: '+roomId+' · '+L.MODES[modeKey].name+(modeKey==='classic'?' — waiting for friend...':' — waiting for players, or start and bots fill empty seats.');
 if(modeKey==='classic'){$('waitingPlayers').innerHTML=playerCard(profile);$('startWaitBots').classList.add('hidden');return;}
 const filled=(d&&d.seats)||[];
 $('waitingPlayers').innerHTML=SEAT_COLORS[modeKey].map((color,i)=>{
  const s=filled[i];
  return s?`<div class="seatChip ${color==='w'?'teamGold':color==='r'?'teamRed':'teamPurple'}"><span>${nameHTML(s)}<br><small>${esc(s.label||seatLabel(modeKey,i,color))}${s.bot?' · BOT':''}</small></span><small>Crown ${Math.floor(+s.rating)||1200}</small></div>`
   :`<div class="seatChip slotEmpty ${color==='w'?'teamGold':color==='r'?'teamRed':'teamPurple'}"><span>EMPTY SEAT<br><small>${esc(seatLabel(modeKey,i,color))}</small></span><small>BOT FILL</small></div>`;}).join('');
 $('startWaitBots').classList.toggle('hidden',!isHost);}
$('copyRoom').onclick=async()=>{try{await navigator.clipboard.writeText(roomId);toast('Code copied '+roomId);}catch(e){toast('Lobby code: '+roomId);}};
$('startWaitBots').onclick=async()=>{if(!isHost||!db||!roomId)return;
 try{const me=onlineUid(),ref=db.collection('animeChessRooms').doc(roomId),snap=await ref.get();if(!snap.exists)return toast('Lobby gone');
  const d=snap.data(),modeKey=d.mode||roomMode;if(d.status==='playing')return;
  const seats=buildSeats(modeKey,(d.seats||[]).map(s=>s&&s.uid===me?{...s,mine:true}:s));
  const st=L.start(modeKey);st.seats=seats;
  await ref.update({seats,status:'playing',state:JSON.stringify(st),lastBy:me,updated:Date.now()});}
 catch(e){toast('Could not start — check connection');}};
$('cancelWait').onclick=async()=>{const id=roomId,me=onlineUid();
 if(db&&id){try{const ref=db.collection('animeChessRooms').doc(id);
   if(isHost)await ref.update({status:'cancelled',updated:Date.now()});
   else await db.runTransaction(async tx=>{const snap=await tx.get(ref);if(!snap.exists)return;
    const d=snap.data();tx.update(ref,{seats:(d.seats||[]).filter(x=>x.uid!==me),updated:Date.now()});});}
  catch(e){}}
 leaveRoom();toast('Lobby cancelled');};
$('createRoomBtn').onclick=()=>createRoom(false);
$('joinRoomBtn').onclick=async()=>{const code=$('roomCode').value.trim().toUpperCase();
 if(code.length<4)return toast('Enter the lobby code');
 if(!db||!await ensureAnon())return toast('Online needs connection');
 try{const me=onlineUid(),ref=db.collection('animeChessRooms').doc(code);
  const joined=await db.runTransaction(async tx=>{const snap=await tx.get(ref);
   if(!snap.exists)throw new Error('notfound');const d=snap.data(),modeKey=d.mode||'classic';
   if(d.host===me)return{modeKey,host:true,seats:d.seats||[]};
   if(modeKey==='classic'){if(d.status!=='waiting'||d.guest)throw new Error('full');
    tx.update(ref,{guest:me,guestProfile:publicProfile(),status:'playing',updated:Date.now()});
    return{modeKey,seat:1,color:'b'};}
   const seats=d.seats||[];const existing=seats.findIndex(x=>x.uid===me);
   if(existing>=0)return{modeKey,seat:existing,color:seats[existing].color,seats};
   if(d.status!=='waiting'||seats.length>=SEAT_COLORS[modeKey].length)throw new Error('full');
   const seat=seats.length,color=SEAT_COLORS[modeKey][seat];
   seats.push({...publicProfile(),uid:me,color,team:color,bot:false,label:seatLabel(modeKey,seat,color)});
   tx.update(ref,{seats,guest:me,guestProfile:publicProfile(),updated:Date.now()});
   return{modeKey,seat,color,seats};});
  roomId=code;roomMode=joined.modeKey;roomStartedKey='';
  if(joined.host){isHost=true;mySeat=0;myColor='w';showWaiting({mode:roomMode,seats:joined.seats});}
  else{isHost=false;mySeat=joined.seat;myColor=joined.color;
   if(roomMode!=='classic')showWaiting({mode:roomMode,seats:joined.seats});}
  listenRoom();}
 catch(e){toast(e.message==='notfound'?'Lobby not found — check the code':e.message==='full'?'That lobby is full or already started':'Could not join — check connection');}};
function applyStateRoles(){state.ownerUid=knownOwnerUid||ownerAuthUid();state.roles={};for(const c of L.colorsOf(state)){const seat=state.seats&&state.seats.find(x=>x.color===c);
  state.roles[c]=seat?(L.isOwnerProfile(seat,knownOwnerUid||ownerAuthUid())?'owner':(seat.role==='admin'?'admin':'player')):c===myColor?(isOwner()?'owner':(profile.role==='admin'?'admin':'player')):(L.isOwnerProfile(oppProfile,knownOwnerUid||ownerAuthUid())?'owner':(oppProfile.role==='admin'?'admin':'player'));}}
function listenRoom(){if(roomUnsub)roomUnsub();
 roomUnsub=db.collection('animeChessRooms').doc(roomId).onSnapshot(snap=>{
  if(!snap.exists){toast('Lobby closed');$('waiting').classList.add('hidden');return;}
  const d=snap.data(),me=onlineUid();roomMode=d.mode||'classic';
  if(d.status==='waiting'){if(roomMode!=='classic'){showWaiting(d);
    if(isHost&&(d.seats||[]).length>=SEAT_COLORS[roomMode].length)setTimeout(()=>$('startWaitBots').click(),400);}
   return;}
  if(d.status!=='playing')return;
  let remote;try{remote=L.normalizeState(JSON.parse(d.state));}catch(e){return;}
  if(roomMode!=='classic'&&(d.seats||remote.seats)){const seats=d.seats||remote.seats;
   const mine=seats.findIndex(x=>x.uid===me);if(mine>=0){mySeat=mine;myColor=seats[mine].color;}
   oppProfile=seats.find(x=>x.color!==myColor)||d.hostProfile||oppProfile;}
  else oppProfile=myColor==='w'?(d.guestProfile||oppProfile):(d.hostProfile||oppProfile);
  $('waiting').classList.add('hidden');
  const key=roomId+':'+(d.created||'');
  if(roomStartedKey!==key){roomStartedKey=key;
   startGame('online',oppProfile,{custom:roomMode,seats:remote.seats||d.seats||[]});
   state=remote;applyStateRoles();selected=-1;legalCache=[];drawBoard();maybeBotTurn();return;}
  if(d.lastBy&&d.lastBy!==me&&JSON.stringify(remote)!==JSON.stringify(state)){
   state=remote;applyStateRoles();selected=-1;legalCache=[];anim=null;drawBoard();
   const last=state.history&&state.history[state.history.length-1];
   if(last&&last.survivalSaved)toast('SURVIVAL POWER: King saved once!');
   if(state.jumpscareEvent)maybeJumpscare(state.jumpscareEvent.mover);
   if(state.drawOffer&&state.drawOffer!==myColor)toast('Opponent offers a draw — tap DRAW to accept');
   const winner=L.winnerOf(state);
   if(winner)finish(winner,winReasonText());
   else if(L.status(state,bothPowers())==='stalemate')finish(null,'Stalemate');
   else maybeBotTurn();}
 },()=>toast('Lobby connection lost — check internet'));}
async function matchmake(modeKey){modeKey=modeKey||'classic';
 if(!db||!await ensureAnon())return toast('Online needs connection');
 const statusEl=modeKey==='classic'?$('matchStatus'):$('customStatus');
 statusEl.textContent='Searching '+L.MODES[modeKey].name+' near Crown '+profile.rating+'...';
 try{const me=onlineUid();
  const snap=await db.collection('animeChessRooms').where('status','==','waiting').where('matchmaking','==',true).limit(30).get();
  let best=null,bd=1e9;snap.forEach(doc=>{const d=doc.data();if(d.host===me)return;
   if((d.mode||'classic')!==modeKey)return;
   if(Date.now()-(d.created||0)>15*60*1000)return;
   if(modeKey!=='classic'&&(d.seats||[]).length>=SEAT_COLORS[modeKey].length)return;
   const diff=Math.abs((d.rating||1200)-profile.rating);if(diff<bd){bd=diff;best=doc;}});
  if(best&&bd<600){const ref=best.ref;
   const joined=await db.runTransaction(async tx=>{const cur=await tx.get(ref);
    if(!cur.exists)throw new Error('gone');const d=cur.data();
    if(modeKey==='classic'){if(d.status!=='waiting'||d.guest)throw new Error('full');
     tx.update(ref,{guest:me,guestProfile:publicProfile(),status:'playing',updated:Date.now()});
     return{seat:1,color:'b'};}
    const seats=d.seats||[];if(d.status!=='waiting'||seats.length>=SEAT_COLORS[modeKey].length)throw new Error('full');
    const seat=seats.length,color=SEAT_COLORS[modeKey][seat];
    seats.push({...publicProfile(),uid:me,color,team:color,bot:false,label:seatLabel(modeKey,seat,color)});
    tx.update(ref,{seats,guest:me,guestProfile:publicProfile(),updated:Date.now()});
    return{seat,color,seats};});
   roomId=best.id;isHost=false;roomMode=modeKey;roomStartedKey='';
   mySeat=joined.seat;myColor=joined.color;
   if(modeKey!=='classic')showWaiting({mode:modeKey,seats:joined.seats});
   statusEl.textContent='Match found!';
   listenRoom();return;}
  statusEl.textContent='No match yet — lobby created, waiting for a player...';
  createRoom(true,modeKey);}
 catch(e){statusEl.textContent='';toast('Matchmaking failed — check connection and try again');}}
$('matchBtn').onclick=()=>matchmake('classic');
function checkQuestUnlocks(){profile.quest=profile.quest||{wins:0,captures:0,kingCaptures:0};
 if(profile.quest.wins>=5&&(profile.quest.kingCaptures||0)>=2&&!profile.powers.survival){profile.powers.survival=1;toast('QUEST COMPLETE: Survival Power unlocked');}
 if(profile.quest.captures>=30&&!profile.powers.foresight){profile.powers.foresight=1;toast('QUEST COMPLETE: Foresight unlocked');}
 for(const id in L.ABILITIES)if(!profile.powers[id]&&L.questMet(profile.quest,L.ABILITIES[id])){profile.powers[id]=1;toast('QUEST COMPLETE: '+L.ABILITIES[id].name+' unlocked');}}
// Powers shop
function renderPowers(){checkQuestUnlocks();profile=sanitizeProfile(profile);$('powerGrid').innerHTML=Object.keys(L.POWERS).map(t=>{const p=L.POWERS[t],owned=profile.powers[t];
 return `<div class="card"><canvas class="powerCanvas" width="220" height="300" data-piece="${t}"></canvas><h3>${NAMES[t]} — ${p.name}</h3><p>${p.desc}</p><p>Cooldown ${p.cd} moves</p><button data-buy="${t}" class="${owned?'dark':'gold'}">${owned?'OWNED':'BUY '+p.cost+' Chess Coins'}</button></div>`;}).join('');
 $('powerGrid').innerHTML+=`<div class="card"><h3>OP QUEST: Survival Power</h3><p>Save your King from being captured once per match — the attacker is destroyed.</p><p>Quest: 5 wins + 2 King captures (${profile.quest?.wins||0}/5, ${profile.quest?.kingCaptures||0}/2)</p><button class="dark" disabled>${profile.powers.survival?'OWNED':'QUEST LOCKED'}</button></div>
 <div class="card"><h3>OP QUEST: Foresight</h3><p>See best-move hint arrows in battle.</p><p>Quest: 30 captures (${profile.quest?.captures||0}/30) or buy 1500 Chess Coins</p><button id="buyForesight" class="gold">${profile.powers.foresight?'OWNED':'BUY 1500'}</button></div>`;
 $('powerGrid').innerHTML+=Object.keys(L.ABILITIES).map(id=>{const a=L.ABILITIES[id],owned=profile.powers[id];
  const quest=Object.entries(a.quest).map(([k,v])=>k+' '+(profile.quest?.[k]||0)+'/'+v).join(' · ');
  return `<div class="card abilityCard"><h3>ABILITY: ${a.name}</h3><p>${a.desc}</p><p>Cooldown ${a.cd} of your moves</p><p>Quest: ${quest}</p><button data-buy-ability="${id}" class="${owned?'dark':'gold'}">${owned?'OWNED':'BUY '+a.cost+' Chess Coins'}</button></div>`;}).join('');
 $('powerGrid').innerHTML+=Object.keys(L.ADMIN_POWERS).map(k=>{const p=L.ADMIN_POWERS[k];
  return `<div class="card adminCard"><h3>ADMIN POWER: ${p.name}</h3><p>${p.desc}</p><p>Cooldown ${p.cd} of your moves. Disabled vs Owner — the Owner is immune and overrides admin powers.</p><button disabled class="${isAdmin()?'gold':'dark'}">${isAdmin()?'OWNED — ADMIN ONLY':'ADMIN ONLY'}</button></div>`;}).join('');
 $('powerGrid').innerHTML+=Object.keys(L.OWNER_POWERS).map(k=>{const p=L.OWNER_POWERS[k];
  return `<div class="card godMoveCard"><h3>OWNER POWER: ${p.name}</h3><p>${p.desc}</p><p>${k==='godMove'?'Toggle it in battle with the GOD MOVE button.':k==='jumpscareMode'?'WARNING: flashing face + loud sound (volume capped) on the enemy screen when they move. Toggle in OWNER POWERS.':'Use it in battle from OWNER POWERS, or in the Owner Panel.'}</p><button disabled class="${isOwner()?'gold':'dark'}">${isOwner()?'OWNED — OWNER ONLY':'OWNER ONLY'}</button></div>`;}).join('');
 const bf=$('buyForesight');if(bf)bf.onclick=()=>{if(profile.powers.foresight)return;if(profile.coins<1500)return toast('Need 1500 Chess Coins');profile.coins-=1500;profile.powers.foresight=1;save();renderPowers();};
 document.querySelectorAll('[data-piece]').forEach(c=>drawPieceAt(c.getContext('2d'),{t:c.dataset.piece,c:'w'},15,60,190));
 document.querySelectorAll('[data-buy-ability]').forEach(b=>b.onclick=()=>{const id=b.dataset.buyAbility,cost=L.ABILITIES[id].cost;if(profile.powers[id])return;if(profile.coins<cost)return toast('Need '+cost+' Chess Coins');profile.coins-=cost;profile.powers[id]=1;save();renderPowers();toast(L.ABILITIES[id].name+' unlocked');});
 document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const t=b.dataset.buy,cost=L.POWERS[t].cost;if(profile.powers[t])return;if(profile.coins<cost)return toast('Need more Chess Coins');profile.coins-=cost;profile.powers[t]=1;save();renderPowers();toast(L.POWERS[t].name+' unlocked');});}
// Social
async function loadSocial(){renderPlayers(playersCache.length?playersCache:[profile]);
 if(!db){$('chatBox').innerHTML='<div class="chatMsg">Chat needs internet.</div>';return;}
 if(!await ensureAnon()){$('chatBox').innerHTML='<div class="chatMsg">Chat connection failed — reopen SOCIAL to retry.</div>';return;}
 if(!chatUnsub)chatUnsub=db.collection('animeChessChat').orderBy('at','desc').limit(60).onSnapshot(s=>{const msgs=[];s.forEach(d=>msgs.push(d.data()));$('chatBox').innerHTML=msgs.length?msgs.reverse().map(m=>`<div class="chatMsg"><b data-player="${esc(m.name)}" data-role="${esc(m.role||'player')}">${nameHTML(m)}</b> ${esc(m.text)}</div>`).join(''):'<div class="chatMsg">No messages yet — say hi.</div>';$('chatBox').scrollTop=99999;bindPlayerClicks();},()=>{$('chatBox').innerHTML='<div class="chatMsg">Chat could not load.</div>';chatUnsub=null;});
 const snap=await db.collection('animeChessPlayers').orderBy('rating','desc').limit(30).get().catch(()=>null);
 if(snap){playersCache=[];snap.forEach(d=>playersCache.push({...d.data(),uid:(d.data()&&d.data().uid)||d.id,docId:d.id}));renderPlayers(playersCache);}}
function renderPlayers(list){$('playerList').innerHTML=list.map((p,i)=>`<div class="playerRow" data-idx="${i}">${avatarHTML(p)}<div><b>${nameHTML(p)}</b><br><small>${esc(displayTitle(p))} · Crown ${Math.floor(+p.rating)||1200} ${tier(p.rating||1200)}</small></div></div>`).join('');
 $('leaderboard').innerHTML=[...list].sort((a,b)=>(b.rating||0)-(a.rating||0)).slice(0,10).map((p,i)=>`<div class="playerRow" data-idx="${list.indexOf(p)}"><b>#${i+1}</b>${avatarHTML(p)}<div><b>${nameHTML(p)}</b><br><small>${esc(displayTitle(p))} · Crown ${Math.floor(+p.rating)||1200}</small></div></div>`).join('');
 document.querySelectorAll('[data-idx]').forEach(e=>e.onclick=()=>showProfile(list[+e.dataset.idx]));}
function bindPlayerClicks(){document.querySelectorAll('[data-player]').forEach(e=>e.onclick=()=>{const p=playersCache.find(x=>x.name===e.dataset.player)||{name:e.dataset.player,role:e.dataset.role,rating:1200};showProfile(p);});}
let chatSending=false;
async function sendChat(){if(chatSending)return;chatSending=true;try{const text=$('chatInput').value.trim().slice(0,240);if(!text)return;
 if(!db||!await ensureAnon())return toast('Chat needs connection');
 try{ensureProfileRole();
  await db.collection('animeChessChat').add({name:profile.name,role:profile.role,title:displayTitle(profile),text,at:Date.now(),uid:onlineUid(),ownerVerified:isOwner(),ownerUid:isOwner()?ownerAuthUid():null,accountEmail:isOwner()?L.OWNER_EMAIL:null});
  $('chatInput').value='';}
 catch(e){toast('Message did not send — try again');}}finally{chatSending=false;}}
$('chatSend').onclick=sendChat;
$('chatInput').addEventListener('keydown',e=>{if(e.key==='Enter')sendChat();});
// Profile edit
function renderProfileEdit(){ensureProfileRole();$('bannerPreview').style.cssText=safeCssImage(profile.banner);$('pfpPreview').style.cssText=safeCssImage(profile.pfp);$('titleInput').value=displayTitle(profile);$('titleInput').disabled=isOwner();$('titleInput').placeholder=isOwner()?'OWNER title locked':'Custom title';$('stats').innerHTML=`<p><b>${nameHTML(profile)}</b></p><p>${esc(displayTitle(profile))}</p><p>Crown Rating ${profile.rating} · ${tier(profile.rating)}</p><p>Wins ${profile.wins} · Losses ${profile.losses} · Draws ${profile.draws}</p>${isOwner()?'<p><b>GOD MOVE + OP OWNER POWERS owned</b> — use them in battle.</p>':isAdmin()?'<p><b>ADMIN POWERS owned</b> — extra move, revive, king shield, teleport, freeze. Disabled vs Owner.</p>':''}${profile.pendingSync?'<p><b>LOCAL ACCOUNT — sync pending.</b> You can play now. To sync online later, log out and LOG IN with the same username + password when your connection works; your progress merges, nothing is lost.</p>':profile.localAccount?'<p>Local account on this phone.</p>':''}`;}
function readImage(input,key){const f=input.files[0];input.value='';if(!f)return;
 if(!/^image\//.test(f.type))return toast('Pick an image file');
 if(f.size>12*1024*1024)return toast('Image too big — pick one under 12MB');
 const r=new FileReader();r.onerror=()=>toast('Could not read that image');
 r.onload=()=>{const img=new Image();img.onerror=()=>toast('That image could not load');
  img.onload=()=>{try{const c=document.createElement('canvas'),maxW=key==='banner'?900:360,maxH=key==='banner'?420:360;
    const sc=Math.min(1,maxW/img.width,maxH/img.height);
    c.width=Math.max(1,Math.round(img.width*sc));c.height=Math.max(1,Math.round(img.height*sc));
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    profile[key]=f.type==='image/gif'&&f.size<350000?r.result:c.toDataURL('image/webp',.8);
    save();renderProfileEdit();toast((key==='banner'?'Banner':'Profile picture')+' saved');}
   catch(e){toast('Could not save that image');}};
  img.src=r.result;};r.readAsDataURL(f);}
$('pfpFile').onchange=e=>readImage(e.target,'pfp');$('bannerFile').onchange=e=>readImage(e.target,'banner');
$('saveProfile').onclick=()=>{profile.title=isOwner()?'OWNER':($('titleInput').value.trim()||profile.title);save();renderProfileEdit();toast('Profile saved');};
$('logoutBtn').onclick=async()=>{authToken++;gameToken++;clearTimeout(botTimer);if(roomUnsub)roomUnsub();roomUnsub=null;if(chatUnsub)chatUnsub();chatUnsub=null;roomId=null;roomStartedKey='';if(auth)await auth.signOut().catch(()=>{});uid=null;godMoveOn=false;infiniteTurnOn=false;freezeEnemyOn=false;timeStopOn=false;jumpscareOn=false;stealArmed=false;armedAdmin=null;sessionMode=null;localStorage.removeItem('animeChessGuest');localStorage.removeItem('animeChessSession');$('staffPanel').classList.add('hidden');$('app').classList.add('hidden');$('login').classList.remove('hidden');if(profile.name&&profile.name!=='Guest')$('username').value=profile.name;$('password').value='';$('loginMsg').textContent=profile.pendingSync?'Local account saved on this phone. LOG IN with the same password to sync online.':'';renderProfile();};
// Staff panel draggable
function openStaff(kind){if(kind==='owner'&&!isOwner())return toast('Owner only — log in as rizz (not guest)');if(kind==='admin'&&profile.role!=='admin'&&!isOwner())return toast('Admin only');const p=$('staffPanel');p.classList.remove('hidden');$('staffBody').classList.remove('hidden');$('staffTitle').textContent=kind==='owner'?'OWNER PANEL':'ADMIN PANEL';
 $('staffBody').innerHTML=`<button id="grantCoins">+1000 Chess Coins TO ME</button><button id="unlockPowers">Unlock all powers</button>
 <input id="staffTarget" placeholder="Player username (tap a player below)">
 <div class="row"><input id="staffCoinAmount" type="number" min="1" max="1000000" value="1000"><button id="giveCoinsBtn">GIVE COINS TO PLAYER</button></div>
 <div class="row"><button id="banBtn">BAN</button><button id="unbanBtn">UNBAN</button></div>
 ${kind==='owner'?'<div class="row"><button id="makeAdmin">MAKE ADMIN</button><button id="removeAdmin">REMOVE ADMIN</button></div>':''}
 ${kind==='admin'?'<h3>ADMIN BATTLE POWERS</h3><div class="ownerPowerGrid">'+ADMIN_ORDER.map(k=>`<button data-admin-power="${k}" class="adminPowerBtn">${L.ADMIN_POWERS[k].name}</button>`).join('')+'</div><p>Cooldown-capped. Disabled vs Owner — Owner is immune.</p>':''}
 ${kind==='owner'?'<h3>BATTLE POWERS</h3><div class="ownerPowerGrid">'+OWNER_ORDER.map(k=>`<button data-owner-power="${k}" class="ownerPowerBtn ${ownerToggleOn(k)?'on':''} ${k==='winNow'||k==='nukeBoard'?'danger':''}">${ownerPowerLabel(k)}</button>`).join('')+'</div><p>Battle controls — toggles and instant powers for the current game.</p>':''}
 <h3>Players</h3><div id="staffPlayers"></div>`;
 const renderStaffList=()=>{const list=playersCache.length?playersCache:[profile];const box=$('staffPlayers');if(!box)return;
  box.innerHTML=list.map((x,i)=>`<div class="playerRow" data-sidx="${i}">${avatarHTML(x)}<b>${nameHTML(x)}</b><small>${esc(displayTitle(x))} · Crown ${Math.floor(+x.rating)||1200} · ${Math.floor(+x.coins)||0} coins</small></div>`).join('');
  box.querySelectorAll('[data-sidx]').forEach(e=>e.onclick=()=>{$('staffTarget').value=list[+e.dataset.sidx].name;showProfile(list[+e.dataset.sidx]);});};
 renderStaffList();
 if(db)db.collection('animeChessPlayers').orderBy('rating','desc').limit(50).get().then(snap=>{
  if(snap&&!snap.empty){playersCache=[];snap.forEach(d=>playersCache.push({...d.data(),uid:(d.data()&&d.data().uid)||d.id,docId:d.id}));renderStaffList();}}).catch(()=>{});
 $('grantCoins').onclick=()=>{profile.coins+=1000;save();toast('+1000 Chess Coins');};
 $('unlockPowers').onclick=()=>{Object.keys(L.POWERS).forEach(t=>profile.powers[t]=1);profile.powers.survival=1;profile.powers.foresight=1;for(const id in L.ABILITIES)profile.powers[id]=1;if(isOwner())for(const k in L.OWNER_POWERS)profile.powers[k]=1;if(isAdmin())for(const k in L.ADMIN_POWERS)profile.powers[k]=1;save();toast('All powers unlocked');};
 // Resolve target by tapped player doc id first, then nameLower, then exact
 // name (old docs may lack nameLower). fields may be a function of current data.
 const targetAction=async(makeFields,successMsg)=>{const typed=$('staffTarget').value.trim();const name=typed.toLowerCase();
  if(!name)return toast('Enter a player username or tap a player below');
  if(!db)return toast('No connection — staff actions need internet');
  try{let doc=null;
   const cached=playersCache.find(x=>L.normalizedName(x.name)===L.normalizedName(typed)&&(x.docId||x.uid));
   if(cached){const snap=await db.collection('animeChessPlayers').doc(cached.docId||cached.uid).get();if(snap.exists)doc=snap;}
   if(!doc){let snap=await db.collection('animeChessPlayers').where('nameLower','==',name).limit(1).get();
    if(snap.empty)snap=await db.collection('animeChessPlayers').where('name','==',typed).limit(1).get();
    if(!snap.empty)doc=snap.docs[0];}
   if(!doc)return toast('Player "'+typed+'" not found — they must log in once so their account exists');
   const data=doc.data()||{};
   const targetIsOwner=L.isOwnerProfile(data,knownOwnerUid||ownerAuthUid())||String(data.accountEmail||'').toLowerCase()===L.OWNER_EMAIL||doc.id===ownerAuthUid();
   const fields=typeof makeFields==='function'?makeFields(data):makeFields;
   if(targetIsOwner&&!(fields&&Object.keys(fields).length===1&&'coins'in fields))return toast('Cannot moderate Owner');
   if(!isOwner()&&profile.role==='admin'&&data.role==='admin')return toast('Admins cannot moderate admins');
   await doc.ref.update({...fields,updated:Date.now()});
   if(doc.id===(currentAuthUser()&&currentAuthUser().uid)){Object.assign(profile,fields);save();}
   const cachedTarget=playersCache.find(x=>(x.docId||x.uid)===doc.id);if(cachedTarget)Object.assign(cachedTarget,fields);
   renderStaffList();toast(typeof successMsg==='function'?successMsg(data):(successMsg||'Done'));}
  catch(e){toast('Could not update player'+(e&&e.code?' ('+e.code+')':'')+' — if this keeps happening, the v13 Firestore rules need publishing');}};
 $('giveCoinsBtn').onclick=()=>{const amount=Math.max(1,Math.min(1000000,Math.floor(+$('staffCoinAmount').value)||1000));
  targetAction(data=>({coins:(Math.floor(+data.coins)||0)+amount}),data=>'Gave '+(data.name||'player')+' '+amount+' Chess Coins');};
 $('banBtn').onclick=()=>targetAction({banned:true,banReason:'Banned by staff'},data=>'Banned '+(data.name||'player'));
 $('unbanBtn').onclick=()=>targetAction({banned:false},data=>'Unbanned '+(data.name||'player'));
 if(kind==='admin')renderAdminPowers();
 if(kind==='owner'){$('makeAdmin').onclick=()=>targetAction({role:'admin'},data=>'Made '+(data.name||'player')+' ADMIN — they get admin powers next login/refresh');
  $('removeAdmin').onclick=()=>targetAction({role:'player'},data=>'Removed admin from '+(data.name||'player'));renderOwnerPowers();}}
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
// Auth — bulletproof account creation:
// 1) validate first with the exact reason, 2) Firebase with a timeout and exact
// friendly errors, 3) if Firebase itself fails (network/blocked domain/service),
// make a LOCAL account on this phone so friends can play now, and sync/merge it
// on the next successful online login with the same username + password.
// Wrong-password / name-taken NEVER falls back (that would bypass real accounts).
function freshProfile(name){return{name,coins:500,rating:1200,wins:0,losses:0,draws:0,powers:{k:1},quest:{wins:0,captures:0,kingCaptures:0},survivalUsed:false,title:'New Challenger',pfp:'',banner:'',role:'player',ownerVerified:false,ownerUid:null,uid:null};}
function localAccounts(){try{return JSON.parse(localStorage.getItem('animeChessLocalAccounts')||'{}');}catch(e){return{};}}
function storeLocalAccounts(a){try{localStorage.setItem('animeChessLocalAccounts',JSON.stringify(a));}catch(e){}}
function snapshotLocalAccount(){const a=localAccounts(),rec=a[profile.accountEmail];if(!rec)return;rec.profile={...profile};rec.pendingSync=true;rec.updated=Date.now();storeLocalAccounts(a);}
async function passHash(email,pass){const text='animechess:'+email+':'+pass;
 try{if(crypto&&crypto.subtle){const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return 'sha256:'+[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');}}catch(e){}
 let h=5381;for(let r=0;r<1000;r++)for(let i=0;i<text.length;i++)h=((h<<5)+h+text.charCodeAt(i))>>>0;return 'fnv:'+h.toString(16);}
function withTimeout(promise,ms){return Promise.race([promise,new Promise((_,rej)=>setTimeout(()=>rej({code:'auth/timeout'}),ms))]);}
async function localFallback(v,reason,msg){const accounts=localAccounts(),hash=await passHash(v.email,v.password),rec=accounts[v.email];
 if(rec&&rec.hash!==hash){msg('Wrong password for the local account "'+rec.name+'" on this phone. Use the password you made it with, or pick a different username.');return false;}
 if(rec&&rec.profile)profile={...freshProfile(v.username),...rec.profile};
 else if(!profile.name||profile.name==='Guest'||L.normalizedName(profile.name)!==L.normalizedName(v.username))profile=freshProfile(v.username);
 profile.name=v.username;profile.nameLower=v.username.toLowerCase();
 profile.role=profile.role==='admin'?'admin':'player';profile.ownerVerified=false;profile.ownerUid=null;profile.uid=null;sessionMode='local';
 ensureProfileRole();
 profile.localAccount=true;profile.pendingSync=true;profile.accountEmail=v.email;
 accounts[v.email]={name:v.username,hash,profile:{...profile},pendingSync:true,created:(rec&&rec.created)||Date.now(),updated:Date.now()};
 storeLocalAccounts(accounts);uid=null;
 localStorage.setItem('animeChessSession','local');localStorage.removeItem('animeChessGuest');
 ensureProfileRole();save();enterApp();
 toast('Local account ready — you can play now. Online sync pending.');
 msg(reason+' Local account made on this phone so you can play now. Log in again later with the same username + password to sync online.');
 return true;}
let authBusy=false;
async function authFlow(create){if(authBusy)return;authBusy=true;const token=++authToken;const msg=t=>{$('loginMsg').textContent=t;};
 const v=L.validateCredentials($('username').value,$('password').value);
 if(!v.ok){msg(v.error);const el=$(v.field);if(el)el.focus();authBusy=false;return;}
 $('username').value=v.username;
 const btns=[$('loginBtn'),$('createBtn')];btns.forEach(b=>b.disabled=true);
 msg(create?'Creating your account...':'Logging in...');
 try{
  if(!auth)throw{code:'auth/unavailable'};
  let cred;
  if(create){try{cred=await withTimeout(auth.createUserWithEmailAndPassword(v.email,v.password),15000);}
   catch(e){if(e.code!=='auth/email-already-in-use')throw e;
    msg('That username already exists — logging you in with that password...');
    try{cred=await withTimeout(auth.signInWithEmailAndPassword(v.email,v.password),15000);}
    catch(e2){throw{usernameTaken:true,code:e2.code};}}}
  else{try{cred=await withTimeout(auth.signInWithEmailAndPassword(v.email,v.password),15000);}
   catch(e){if(e.code!=='auth/user-not-found'&&e.code!=='auth/invalid-credential'&&e.code!=='auth/invalid-login-credentials')throw e;
    try{cred=await withTimeout(auth.createUserWithEmailAndPassword(v.email,v.password),15000);msg('New account created — welcome!');}
    catch(e2){if(e2.code==='auth/email-already-in-use')throw{usernameTaken:true,code:e.code};throw e2;}}}
  if(token!==authToken){await auth.signOut().catch(()=>{});btns.forEach(b=>b.disabled=false);authBusy=false;return;}
  uid=cred.user.uid;
  // Auth worked. A profile-database failure must NEVER lock them out of the game.
  let remote=null,profileError=null;
  if(db){try{const snap=await withTimeout(db.collection('animeChessPlayers').doc(uid).get(),10000);
    if(snap.exists)remote=snap.data();}
   catch(e){profileError='firestore/'+String(e.code||'unavailable').replace(/^firestore\//,'');}}
  else profileError='firestore/unavailable';
  if(remote&&remote.banned){await auth.signOut().catch(()=>{});uid=null;msg('Banned: '+(remote.banReason||'ask the Owner'));btns.forEach(b=>b.disabled=false);authBusy=false;return;}
  const accounts=localAccounts(),pending=accounts[v.email];
  if(pending&&pending.pendingSync&&pending.profile){
   profile=L.mergePendingProfile(remote||freshProfile(v.username),pending.profile);
   pending.pendingSync=false;pending.updated=Date.now();storeLocalAccounts(accounts);
   msg('Local account synced online — progress merged, nothing lost.');}
  else if(remote)profile={...freshProfile(v.username),...remote};
  else if(!profile.name||profile.name==='Guest'||L.normalizedName(profile.name)!==L.normalizedName(v.username))profile=freshProfile(v.username);
  profile.name=(remote&&remote.name)||v.username;
  profile.nameLower=profile.name.toLowerCase();profile.accountEmail=v.email;
  profile.localAccount=false;profile.pendingSync=!!profileError;sessionMode='online';
  if(String(cred.user.email||'').trim().toLowerCase()===L.OWNER_EMAIL){profile.name=v.username;profile.nameLower=v.username.toLowerCase();await bindOwnerAccount(cred.user);}
  else{profile.ownerVerified=false;profile.ownerUid=null;profile.uid=uid;await fetchOwnerBinding();}
  ensureProfileRole();
  if(db&&!profileError){try{const docData={...profile,uid,updated:Date.now()};if(!isOwner()){delete docData.role;delete docData.ownerVerified;delete docData.ownerUid;}await withTimeout(db.collection('animeChessPlayers').doc(uid).set(docData,{merge:true}),10000);}
   catch(e){profile.pendingSync=true;profileError='firestore/'+String(e.code||'unavailable').replace(/^firestore\//,'');}}
  localStorage.setItem('animeChessSession','online');localStorage.removeItem('animeChessGuest');
  save();enterApp();
  if(profileError)toast(L.friendlyAuthError(profileError)+' Playing anyway — sync will retry next login.');
 }catch(e){if(e&&e.usernameTaken){msg(L.usernameTakenMessage(v.username));
   const el=$('username');el.focus();el.select();btns.forEach(b=>b.disabled=false);authBusy=false;return;}
  const info=L.authErrorInfo(e&&e.code);
  if(info.fallback){msg(info.message+' Making a local account on this phone so you can play now...');
   await localFallback(v,info.message,msg);}
  else msg(info.message);}
 btns.forEach(b=>b.disabled=false);authBusy=false;}
$('loginBtn').onclick=()=>authFlow(false);$('createBtn').onclick=()=>authFlow(true);
$('guestBtn').onclick=()=>{authToken++;const typed=$('username').value.trim();
 const name=/^[A-Za-z0-9 _.-]{3,20}$/.test(typed)?typed:'Guest'+Math.floor(1000+Math.random()*9000);
 if(!profile.name||profile.name==='Guest'||L.normalizedName(profile.name)!==L.normalizedName(name))profile=freshProfile(name);
 profile.name=name;profile.nameLower=name.toLowerCase();profile.localAccount=false;profile.pendingSync=false;
 profile.ownerVerified=false;profile.ownerUid=null;profile.uid=null;profile.role='player';
 sessionMode='guest';uid=null;if(auth)auth.signOut().catch(()=>{});
 localStorage.setItem('animeChessGuest','1');localStorage.removeItem('animeChessSession');
 ensureProfileRole();save();enterApp();toast('Playing as guest — no account needed.');};
$('password').addEventListener('keydown',e=>{if(e.key==='Enter')authFlow(false);});
const showPassEl=$('showPass');if(showPassEl)showPassEl.onchange=()=>{$('password').type=showPassEl.checked?'text':'password';};
$('username').oninput=e=>{const name=e.target.value.trim();$('loginName').textContent=name||'Player';$('loginOwnerTag').classList.add('hidden');$('loginTitle').classList.add('hidden');};
function enterApp(){ensureProfileRole();$('login').classList.add('hidden');$('loading').classList.add('hidden');$('app').classList.remove('hidden');save();nav('home');drawHero();}
// Hero + loading classic models
function drawHero(){const c=$('heroCanvas'),ctx=c.getContext('2d');ctx.clearRect(0,0,900,420);
 for(let y=0;y<4;y++)for(let x=0;x<10;x++){ctx.fillStyle=(x+y)%2?'#3b2166':'#d9a95c';ctx.globalAlpha=.55;ctx.fillRect(x*90,250+y*42,90,42);}ctx.globalAlpha=1;
 ['r','n','b','q','k','b','n','r'].forEach((t,i)=>drawPieceAt(ctx,{t,c:i%2?'b':'w'},15+i*105,210,150));
 ctx.fillStyle='#fff';ctx.font='900 28px Arial';}
function boot(){try{warmSprites();}catch(e){spriteBroken=true;}
 window.addEventListener('resize',()=>{if(!$('game').classList.contains('hidden'))drawBoard();drawHero();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('game').classList.contains('hidden'))drawBoard();});const types=['k','q','r','b','n','p'];$('loadPieces').innerHTML=types.map(t=>`<canvas width="110" height="150" data-load="${t}"></canvas>`).join('');
 document.querySelectorAll('[data-load]').forEach((c,i)=>drawPieceAt(c.getContext('2d'),{t:c.dataset.load,c:i%2?'b':'w'},-5,18,120));
 let p=0;const iv=setInterval(()=>{p+=20;$('loadBar').style.width=p+'%';$('loadText').textContent=p<100?'Loading classic models and powers...':'Ready!';if(p>=100){clearInterval(iv);$('enterBtn').classList.remove('hidden');}},180);
 if(profile.name&&profile.name!=='Guest')$('username').value=profile.name;
 $('enterBtn').onclick=()=>{if(localStorage.getItem('animeChessSession')||localStorage.getItem('animeChessGuest')||(auth&&auth.currentUser&&!auth.currentUser.isAnonymous))enterApp();else{$('loading').classList.add('hidden');$('login').classList.remove('hidden');}};
 fetchOwnerBinding().then(()=>{ensureProfileRole();renderProfile();});
 if(auth)auth.onAuthStateChanged(async u=>{if(u&&!u.isAnonymous&&!localStorage.getItem('animeChessGuest')&&localStorage.getItem('animeChessSession')!=='local'){uid=u.uid;sessionMode='online';localStorage.setItem('animeChessSession','online');let remote=null;if(db){const snap=await db.collection('animeChessPlayers').doc(uid).get().catch(()=>null);if(snap&&snap.exists)remote=snap.data();}if(remote&&L.normalizedName(remote.name)===L.normalizedName(profile.name))profile=sanitizeProfile(profile.pendingSync?L.mergePendingProfile(remote,profile):{...profile,...remote});
  if(String(u.email||'').trim().toLowerCase()===L.OWNER_EMAIL)await bindOwnerAccount(u);
  else{profile.ownerVerified=false;profile.ownerUid=null;await fetchOwnerBinding();}
  ensureProfileRole();if(isOwner()&&uid)save();else renderProfile();}});
 renderProfile();}
boot();
