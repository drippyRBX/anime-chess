(function(root){'use strict';
const VAL={p:100,n:320,b:330,r:500,q:900,k:20000};
const POWER_GOAL=100,POWER_POINTS={p:10,n:20,b:20,r:30,q:50,k:0};
const BOTS=[
 {level:1,difficulty:'Easy',name:'Milo the Pawn',title:'Easy Bot · Friendly Pawn',rating:800,initial:'M',avatar:'linear-gradient(135deg,#62e884,#1769e8)',banner:'linear-gradient(90deg,#14532d,#62e884)',powers:{k:1}},
 {level:2,difficulty:'Medium',name:'Ren the Knight',title:'Medium Bot · Flame Knight',rating:1200,initial:'R',avatar:'linear-gradient(135deg,#ffb020,#ff5a3c)',banner:'linear-gradient(90deg,#7c2d12,#ffb020)',powers:{k:1,n:1}},
 {level:3,difficulty:'Hard',name:'Sakura the Queen',title:'Hard Bot · Fox Queen',rating:1650,initial:'S',avatar:'linear-gradient(135deg,#ff7ac8,#7c3aed)',banner:'linear-gradient(90deg,#831843,#ff7ac8)',powers:{k:1,q:1,b:1}},
 {level:4,difficulty:'Nightmare',name:'KAIJU',title:'Nightmare Bot · Chess Kaiju',rating:2250,initial:'K',avatar:'linear-gradient(135deg,#111827,#dc2626 55%,#ffc928)',banner:'linear-gradient(90deg,#000,#7f1d1d,#ffc928)',powers:{k:1,q:1,r:1,survival:1}}];
const POWERS={
 k:{name:'Sun God Shield',desc:'King cannot be captured next turn; attackers are pushed back.',cost:0,cd:6},
 q:{name:'Fox Barrage',desc:'Queen may move again immediately after a capture.',cost:600,cd:5},
 r:{name:'Castle Wall',desc:'Rook gains a shield that blocks one capture.',cost:400,cd:6},
 b:{name:'Sword Slash',desc:'Bishop captures through one piece diagonally.',cost:500,cd:5},
 n:{name:'Flame Jump',desc:'Knight burns an adjacent enemy pawn after landing.',cost:450,cd:4},
 p:{name:'Ninja Dash',desc:'Pawn dashes two squares forward even after moving.',cost:300,cd:4}};
const OWNER_POWERS={
 godMove:{name:'GOD MOVE',desc:'Any piece to any square, anywhere, no limit, unblockable.',toggle:1},
 infiniteTurn:{name:'INFINITE TURN',desc:'Move again after every move. The enemy never gets a turn while it is ON.',toggle:1},
 reviveArmy:{name:'REVIVE ARMY',desc:'Bring back every captured piece of yours onto the board.'},
 nukeBoard:{name:'NUKE BOARD',desc:'Destroy every enemy piece except their King.'},
 freezeEnemy:{name:'FREEZE ENEMY',desc:'Enemy is frozen: their turns are skipped while it is ON.',toggle:1},
 stealPiece:{name:'STEAL PIECE',desc:'Arm it, then click an enemy piece (not the King) to steal it to your side.',toggle:1},
 promoteAll:{name:'PROMOTE ALL',desc:'Every one of your pawns becomes a Queen.'},
 timeStop:{name:'TIME STOP',desc:'Your clock stops while it is ON. The enemy clock keeps ticking.',toggle:1},
 winNow:{name:'WIN NOW',desc:'Win the game instantly.'}};
function start(){const b=Array(64).fill(null);const back=['r','n','b','q','k','b','n','r'];
 for(let x=0;x<8;x++){b[x]={t:back[x],c:'b'};b[8+x]={t:'p',c:'b'};b[48+x]={t:'p',c:'w'};b[56+x]={t:back[x],c:'w'};}
 return{board:b,turn:'w',castling:{wK:1,wQ:1,bK:1,bQ:1},ep:-1,half:0,full:1,history:[],captured:{w:[],b:[]},shields:{},cooldowns:{w:{},b:{}},extraMove:null,shieldKing:null,powerMeter:{w:0,b:0},survivalReady:{w:null,b:null},winner:null,winReason:null,infiniteTurn:{w:false,b:false},freezeEnemy:{w:false,b:false},timeStop:{w:false,b:false}};}
const xy=i=>[i%8,(i/8)|0], idx=(x,y)=>y*8+x, inside=(x,y)=>x>=0&&x<8&&y>=0&&y<8, opp=c=>c==='w'?'b':'w';
function clone(s){return JSON.parse(JSON.stringify(s));}
function powersFor(powers,color){if(!powers)return{};return (powers.w||powers.b)?(powers[color]||{}):powers;}
function ensureWinState(s){if(!s.powerMeter)s.powerMeter={w:0,b:0};if(!s.survivalReady)s.survivalReady={w:null,b:null};if(s.winner===undefined)s.winner=null;if(s.winReason===undefined)s.winReason=null;for(const k of['infiniteTurn','freezeEnemy','timeStop'])if(!s[k])s[k]={w:false,b:false};return s;}
function addPower(s,color,type){ensureWinState(s);s.powerMeter[color]=Math.min(POWER_GOAL,(s.powerMeter[color]||0)+(POWER_POINTS[type]||0));if(!s.winner&&s.powerMeter[color]>=POWER_GOAL){s.winner=color;s.winReason='power';}}
function attacked(s,sq,by){const[x,y]=xy(sq);
 for(const[dx,dy]of[[-1,-1],[1,-1],[-1,1],[1,1],[-2,-1],[-2,1],[-1,-2],[1,-2],[2,-1],[2,1],[-1,2],[1,2]]){const a=x+dx,b2=y+dy;if(inside(a,b2)){const p=s.board[idx(a,b2)];if(p&&p.c===by&&p.t==='n')return true;}}
 for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;const a=x+dx,b2=y+dy;if(inside(a,b2)){const p=s.board[idx(a,b2)];if(p&&p.c===by&&p.t==='k')return true;}}
 const pd=by==='w'?1:-1;for(const dx of[-1,1]){const a=x+dx,b2=y+pd;if(inside(a,b2)){const p=s.board[idx(a,b2)];if(p&&p.c===by&&p.t==='p')return true;}}
 const dirs=[[[1,0],[-1,0],[0,1],[0,-1],'rq'],[[1,1],[1,-1],[-1,1],[-1,-1],'bq']];
 for(const group of dirs){const types=group[4];for(let d=0;d<4;d++){let a=x,b2=y;while(1){a+=group[d][0];b2+=group[d][1];if(!inside(a,b2))break;const p=s.board[idx(a,b2)];if(p){if(p.c===by&&types.includes(p.t))return true;break;}}}}
 return false;}
function kingSq(s,c){return s.board.findIndex(p=>p&&p.t==='k'&&p.c===c);}
function inCheck(s,c){return attacked(s,kingSq(s,c),opp(c));}
function pseudo(s,i,powers){const p=s.board[i];if(!p)return[];powers=powersFor(powers,p.c);const[x,y]=xy(i),moves=[];
 if(powers.godMove){for(let to=0;to<64;to++){if(to===i)continue;const t=s.board[to];if(t&&t.c===p.c)continue;moves.push(t?{from:i,to,capture:t.t,god:1}:{from:i,to,god:1});}return moves;}
 const add=(a,b,extra)=>{if(!inside(a,b))return false;const t=s.board[idx(a,b)];if(!t){moves.push(Object.assign({from:i,to:idx(a,b)},extra));return true;}if(t.c!==p.c)moves.push(Object.assign({from:i,to:idx(a,b),capture:t.t},extra));return false;};
 if(p.t==='p'){const d=p.c==='w'?-1:1,startRow=p.c==='w'?6:1;
  if(inside(x,y+d)&&!s.board[idx(x,y+d)]){moves.push({from:i,to:idx(x,y+d)});if(y===startRow&&!s.board[idx(x,y+2*d)])moves.push({from:i,to:idx(x,y+2*d),double:1});}
  if(powers.p&&inside(x,y+2*d)&&!s.board[idx(x,y+d)]&&!s.board[idx(x,y+2*d)]&&y!==startRow)moves.push({from:i,to:idx(x,y+2*d),power:'p'});
  for(const dx of[-1,1]){const a=x+dx,b=y+d;if(!inside(a,b))continue;const t=s.board[idx(a,b)];if(t&&t.c!==p.c)moves.push({from:i,to:idx(a,b),capture:t.t});if(idx(a,b)===s.ep)moves.push({from:i,to:idx(a,b),capture:'p',ep:1});}}
 else if(p.t==='n'){for(const[dx,dy]of[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]])add(x+dx,y+dy);}
 else if(p.t==='k'){for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(dx||dy)add(x+dx,y+dy);
  const home=p.c==='w'?60:4;if(i===home){const rights=p.c==='w'?['wK','wQ']:['bK','bQ'];
   if(s.castling[rights[0]]&&!s.board[home+1]&&!s.board[home+2])moves.push({from:i,to:home+2,castle:'K'});
   if(s.castling[rights[1]]&&!s.board[home-1]&&!s.board[home-2]&&!s.board[home-3])moves.push({from:i,to:home-2,castle:'Q'});}}
 else{let dirs=[];if(p.t==='r'||p.t==='q')dirs.push([1,0],[-1,0],[0,1],[0,-1]);if(p.t==='b'||p.t==='q')dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
  for(const[dx,dy]of dirs){let a=x,b=y,skipped=0;while(1){a+=dx;b+=dy;if(!inside(a,b))break;const t=s.board[idx(a,b)];
   if(!t){moves.push({from:i,to:idx(a,b)});continue;}
   if(t.c!==p.c){moves.push({from:i,to:idx(a,b),capture:t.t});if(p.t==='b'&&powers.b&&!skipped){skipped=1;continue;}}
   else if(p.t==='b'&&powers.b&&!skipped){skipped=1;continue;}
   break;}}}
 return moves;}
function apply(s,m,powers){const n=ensureWinState(clone(s)),p=n.board[m.from];if(!p||n.winner)return n;const moverPowers=powersFor(powers,p.c);const captured=m.ep?n.board[m.to+(p.c==='w'?8:-8)]:n.board[m.to];
 // shields (GOD MOVE has no limit and cannot be blocked)
 if(!m.god&&captured&&captured.t==='r'&&n.shields[m.to]){delete n.shields[m.to];n.history.push({move:m,blocked:1});n.turn=opp(p.c);return n;}
 if(!m.god&&captured&&captured.t==='k'&&n.shieldKing===captured.c){n.shieldKing=null;n.history.push({move:m,blocked:1,shieldSaved:1});n.turn=opp(p.c);return n;}
 if(!m.god&&captured&&captured.t==='k'){
   const ready=n.survivalReady[captured.c]===null||n.survivalReady[captured.c]===undefined?!!powersFor(powers,captured.c).survival:!!n.survivalReady[captured.c];
   if(ready){n.survivalReady[captured.c]=false;n.board[m.from]=null;n.ep=-1;n.history.push({move:m,blocked:1,survivalSaved:1,captured:null,piece:p.t});n.turn=captured.c;if(p.c==='b')n.full++;return n;}
 }
 if(captured){n.captured[p.c].push(captured.t);if(captured.t==='k'){n.winner=p.c;n.winReason='king';}else addPower(n,p.c,captured.t);}
 n.board[m.to]=p;n.board[m.from]=null;if(m.ep)n.board[m.to+(p.c==='w'?8:-8)]=null;
 if(m.castle==='K'){const r=p.c==='w'?63:7;n.board[m.to-1]=n.board[r];n.board[r]=null;}
 if(m.castle==='Q'){const r=p.c==='w'?56:0;n.board[m.to+1]=n.board[r];n.board[r]=null;}
 if(p.t==='p'&&((p.c==='w'&&m.to<8)||(p.c==='b'&&m.to>=56)))p.t=m.promo||'q';
 if(p.t==='k'){if(p.c==='w'){n.castling.wK=n.castling.wQ=0;}else{n.castling.bK=n.castling.bQ=0;}}
 const rookHome={56:'wQ',63:'wK',0:'bQ',7:'bK'};if(rookHome[m.from])n.castling[rookHome[m.from]]=0;if(rookHome[m.to])n.castling[rookHome[m.to]]=0;
 n.ep=m.double?m.from+(p.c==='w'?-8:8):-1;
 // powers effects
 let extra=false;
 if(moverPowers[p.t]&&!(n.cooldowns[p.c][p.t]>0)){
   if(p.t==='k'){n.shieldKing=p.c;n.cooldowns[p.c].k=POWERS.k.cd;}
   if(p.t==='r'){n.shields[m.to]=1;n.cooldowns[p.c].r=POWERS.r.cd;}
   if(p.t==='q'&&captured){extra=true;n.cooldowns[p.c].q=POWERS.q.cd;}
   if(p.t==='b'&&m.capture){n.cooldowns[p.c].b=POWERS.b.cd;}
   if(p.t==='p'&&m.power){n.cooldowns[p.c].p=POWERS.p.cd;}
   if(p.t==='n'){const[x,y]=xy(m.to);for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy;if(inside(a,b)){const t=n.board[idx(a,b)];if(t&&t.c!==p.c&&t.t==='p'){n.captured[p.c].push('p');addPower(n,p.c,'p');n.board[idx(a,b)]=null;n.cooldowns[p.c].n=POWERS.n.cd;break;}}}}
 }
 for(const c of['w','b'])for(const k in n.cooldowns[c])if(n.cooldowns[c][k]>0&&!(c===p.c&&k===p.t))n.cooldowns[c][k]--;
 n.history.push({move:m,captured:captured?captured.t:null,piece:p.t});
 const infinite=!!(moverPowers.infiniteTurn||n.infiniteTurn[p.c]);
 const frozen=!!(moverPowers.freezeEnemy||n.freezeEnemy[p.c]);
 if(!n.winner&&(infinite||frozen))extra=true;
 n.turn=(extra&&!n.winner)?p.c:opp(p.c);if(p.c==='b')n.full++;
 return n;}
function legal(s,c,powers){c=c||s.turn;if(s.winner)return[];const out=[];for(let i=0;i<64;i++){const p=s.board[i];if(!p||p.c!==c)continue;for(const m of pseudo(s,i,powers))out.push(m);}return out;}
function status(s,powers){ensureWinState(s);
 if(s.winner)return s.winReason==='power'?'power-victory':s.winReason==='owner'?'owner-win':'king-captured';
 const wk=kingSq(s,'w'),bk=kingSq(s,'b');if(wk<0)return'king-captured';if(bk<0)return'king-captured';
 if((s.powerMeter.w||0)>=POWER_GOAL||(s.powerMeter.b||0)>=POWER_GOAL)return'power-victory';
 const moves=legal(s,s.turn,powers),check=inCheck(s,s.turn);if(!moves.length)return'stalemate';return check?'check':'playing';}
function winnerOf(s){ensureWinState(s);if(s.winner)return s.winner;if(kingSq(s,'w')<0)return'b';if(kingSq(s,'b')<0)return'w';if((s.powerMeter.w||0)>=POWER_GOAL)return'w';if((s.powerMeter.b||0)>=POWER_GOAL)return'b';return null;}
function ownerPower(s,action,color,target,value){const n=ensureWinState(clone(s));if(n.winner||!OWNER_POWERS[action])return n;
 const enemy=opp(color),king=kingSq(n,color);let count=0;
 const log=extra=>n.history.push(Object.assign({ownerPower:action,move:{from:king>=0?king:0,to:target>=0&&target<64?target:(king>=0?king:0)},piece:'k',captured:null},extra||{}));
 if(action==='infiniteTurn'){n.infiniteTurn[color]=value===undefined?!n.infiniteTurn[color]:!!value;log({on:n.infiniteTurn[color]});}
 else if(action==='timeStop'){n.timeStop[color]=value===undefined?!n.timeStop[color]:!!value;log({on:n.timeStop[color]});}
 else if(action==='freezeEnemy'){n.freezeEnemy[color]=value===undefined?!n.freezeEnemy[color]:!!value;
   if(n.freezeEnemy[color]&&n.turn===enemy){n.turn=color;count=1;}log({on:n.freezeEnemy[color],skipped:count});}
 else if(action==='reviveArmy'){const lost=[...(n.captured[enemy]||[])],still=[];
   const home={w:{p:[48,49,50,51,52,53,54,55],n:[57,62],b:[58,61],r:[56,63],q:[59]},b:{p:[8,9,10,11,12,13,14,15],n:[1,6],b:[2,5],r:[0,7],q:[3]}};
   const fallback=color==='w'?[...Array(64).keys()].reverse():[...Array(64).keys()];
   for(const t of lost){if(t==='k')continue;const spots=[...((home[color]||{})[t]||[]),...fallback];
     const sq=spots.find(i=>!n.board[i]);if(sq===undefined){still.push(t);continue;}
     n.board[sq]={t:(t==='p'&&((color==='w'&&sq<8)||(color==='b'&&sq>=56)))?'q':t,c:color};count++;}
   n.captured[enemy]=still;log({count});}
 else if(action==='nukeBoard'){for(let i=0;i<64;i++){const p=n.board[i];
     if(p&&p.c===enemy&&p.t!=='k'){n.captured[color].push(p.t);n.board[i]=null;delete n.shields[i];count++;}}
   log({count});}
 else if(action==='stealPiece'){const p=n.board[target];
   if(p&&p.c===enemy&&p.t!=='k'){p.c=color;delete n.shields[target];
     if(p.t==='p'&&((color==='w'&&target<8)||(color==='b'&&target>=56)))p.t='q';count=1;}
   log({count});}
 else if(action==='promoteAll'){for(const p of n.board)if(p&&p.c===color&&p.t==='p'){p.t='q';count++;}log({count});}
 else if(action==='winNow'){n.winner=color;n.winReason='owner';count=1;log({count});}
 return n;}
function evaluate(s){ensureWinState(s);const win=winnerOf(s);if(win)return win==='w'?99999:-99999;
 let v=((s.powerMeter.w||0)-(s.powerMeter.b||0))*4;
 for(const p of s.board)if(p)v+=(p.c==='w'?1:-1)*VAL[p.t];
 // King danger matters now: an attacked King can simply be captured next move.
 if(inCheck(s,'w'))v-=s.survivalReady.w?120:650;
 if(inCheck(s,'b'))v+=s.survivalReady.b?120:650;
 return v;}
function withoutGodMove(powers){if(!powers)return powers;const clean=o=>{const c={...(o||{})};for(const k in OWNER_POWERS)delete c[k];return c;};
 return (powers.w||powers.b)?{w:clean(powers.w),b:clean(powers.b)}:clean(powers);}
function botMove(s,level,powers){powers=withoutGodMove(powers);const moves=legal(s,s.turn,powers);if(!moves.length)return null;const depth=[0,1,2,3,3][level]||1;
 function search(st,d,alpha,beta){if(winnerOf(st)||d===0)return evaluate(st);const ms=legal(st,st.turn,powers);if(!ms.length)return 0;
  ms.sort((a,b)=>(VAL[b.capture]||0)-(VAL[a.capture]||0));
  if(st.turn==='w'){let best=-1e9;for(const m of ms){best=Math.max(best,search(apply(st,m,powers),d-1,alpha,beta));alpha=Math.max(alpha,best);if(beta<=alpha)break;}return best;}
  let best=1e9;for(const m of ms){best=Math.min(best,search(apply(st,m,powers),d-1,alpha,beta));beta=Math.min(beta,best);if(beta<=alpha)break;}return best;}
 let scored=moves.map(m=>({m,v:search(apply(s,m,powers),depth-1,-1e9,1e9)+(level===1?Math.random()*120:level===2?Math.random()*30:0)}));
 scored.sort((a,b)=>s.turn==='w'?b.v-a.v:a.v-b.v);return scored[0].m;}
function ratingChange(a,b,score){const e=1/(1+Math.pow(10,(b-a)/400));return Math.round(32*(score-e));}
// Accounts live in a shared Firebase project, so namespace synthetic emails to this game
// (rizz@animechess.game can never collide with rizz in Anime Pixel Dungeon etc.).
function authEmail(name){return String(name||'').trim().toLowerCase().replace(/[^a-z0-9._-]/g,'')+'@animechess.game';}
function friendlyAuthError(code){
 const map={'auth/email-already-in-use':'That username is already registered. Tap LOG IN with your password.',
 'auth/user-not-found':'No account with that username yet. Tap CREATE ACCOUNT to make one.',
 'auth/wrong-password':'Wrong password for that username. Try again.',
 'auth/invalid-credential':'Wrong username or password. If you never made an account, tap CREATE ACCOUNT.',
 'auth/invalid-login-credentials':'Wrong username or password. If you never made an account, tap CREATE ACCOUNT.',
 'auth/weak-password':'Password is too weak — use at least 6 characters.',
 'auth/invalid-email':'That username has characters we cannot use. Letters and numbers work best.',
 'auth/too-many-requests':'Too many tries. Wait a minute, then try again.',
 'auth/network-request-failed':'No connection. Check your internet and try again.',
 'auth/operation-not-allowed':'Accounts are not enabled right now. Play as guest for now.'};
 return map[code]||'Something went wrong signing in. Try again, or play as guest.';}
// Owner identity is name-based as well as role-based, so an older saved profile,
// a guest named rizz, old chat rows, and leaderboard docs all still show OWNER.
function normalizedName(name){return String(name||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');}
function isOwnerProfile(p){return !!p&&(p.role==='owner'||normalizedName(p.name)==='rizz'||normalizedName(p.nameLower)==='rizz');}
function roleTag(p){return isOwnerProfile(p)?'OWNER':p&&p.role==='admin'?'ADMIN':'';}
function ensureOwnerProfile(p){if(!p)return p;
 if(isOwnerProfile(p)){p.role='owner';p.title='OWNER';p.powers=p.powers||{};for(const k in OWNER_POWERS)p.powers[k]=1;}
 return p;}
const api={VAL,BOTS,POWERS,OWNER_POWERS,ownerPower,POWER_GOAL,POWER_POINTS,start,clone,legal,pseudo,apply,status,winnerOf,inCheck,attacked,botMove,evaluate,ratingChange,authEmail,friendlyAuthError,normalizedName,isOwnerProfile,roleTag,ensureOwnerProfile,xy,idx};
if(typeof module!=='undefined')module.exports=api;root.ChessLogic=api;})(typeof window!=='undefined'?window:globalThis);
