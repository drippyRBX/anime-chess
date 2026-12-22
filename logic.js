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
 winNow:{name:'WIN NOW',desc:'Win the game instantly.'},
 jumpscareMode:{name:'JUMPSCARE MODE',desc:'WARNING: flashing face + loud sound (volume capped) on the enemy screen whenever they move.',toggle:1}};
// Admin powers: strong, but cooldown-capped and NEVER usable against the Owner.
const ADMIN_POWERS={
 adminExtraMove:{name:'ADMIN EXTRA MOVE',desc:'Move again after your next move.',cd:8,target:'none'},
 adminRevive:{name:'ADMIN REVIVE',desc:'Revive one captured piece (up to Rook) on an empty square.',cd:10,target:'empty'},
 adminShieldKing:{name:'ADMIN KING SHIELD',desc:'Your King cannot be captured until after your next turn. Owner ignores it.',cd:8,target:'none'},
 adminTeleport:{name:'ADMIN TELEPORT',desc:'Teleport one of your pieces (not King) to any empty square.',cd:8,target:'own-empty'},
 adminFreeze:{name:'ADMIN FREEZE',desc:'Freeze one enemy piece (not King) for 2 rounds.',cd:8,target:'enemy'}};
const MODES={
 classic:{name:'CLASSIC 1V1',seats:2,teams:0,desc:'Normal Anime Chess.'},
 team2:{name:'2V2 TEAM CHESS',seats:4,teams:2,desc:'Two teammates share one army. Turns rotate A1, B1, A2, B2. Bots fill empty seats.'},
 team3:{name:'3V3 TEAM CHESS',seats:6,teams:2,desc:'Three teammates share one army. Turns rotate through all six seats. Bots fill empty seats.'},
 ffa3:{name:'3-PLAYER FREE-FOR-ALL',seats:3,teams:0,desc:'Three armies — Gold, Purple and Red. Capture a King to eliminate that player. Last King standing wins.'}};
const ABILITIES={
 teleport:{name:'Teleport',desc:'Teleport one of your pieces (not King) to any empty square.',cost:700,cd:6,target:'own-empty',quest:{captures:20}},
 swap:{name:'Swap Pieces',desc:'Swap two of your own pieces.',cost:600,cd:5,target:'own-own',quest:{wins:3}},
 clonePawn:{name:'Clone Pawn',desc:'Clone one of your pawns onto an adjacent empty square.',cost:500,cd:6,target:'pawn-adjacent',quest:{captures:15}},
 meteor:{name:'Meteor Strike',desc:'Destroy one enemy piece (not King) from the sky.',cost:1400,cd:8,target:'enemy',quest:{wins:8,kingCaptures:3}},
 shieldAll:{name:'Shield All',desc:'Shield every piece you own. Each shield blocks one capture.',cost:900,cd:8,target:'none',quest:{wins:5}},
 doubleMove:{name:'Double Move',desc:'After your next move, move again.',cost:800,cd:6,target:'none',quest:{captures:25}},
 reverseTurn:{name:'Reverse Turn',desc:'Reverse the turn order. In 1v1/team games your side moves again after this turn.',cost:750,cd:7,target:'none',quest:{wins:4}},
 bombPawn:{name:'Bomb Pawn',desc:'Arm one pawn. If captured, it explodes and destroys adjacent enemy pieces (not Kings).',cost:650,cd:6,target:'own-pawn',quest:{captures:18}},
 freezePiece:{name:'Freeze Piece',desc:'Freeze one enemy piece for 2 rounds. It cannot move.',cost:700,cd:6,target:'enemy',quest:{wins:3,captures:10}},
 healRevive:{name:'Heal / Revive',desc:'Revive one of your captured pieces onto an empty square.',cost:850,cd:7,target:'empty',quest:{wins:6}},
 gravityPull:{name:'Gravity Pull',desc:'Pull every enemy piece (not Kings) one square toward the center.',cost:950,cd:7,target:'none',quest:{captures:35}},
 portal:{name:'Portal',desc:'Send one piece (not King) through a portal to any empty square, shielded on arrival.',cost:1000,cd:7,target:'own-empty',quest:{wins:7,captures:20}}};
function start(mode){mode=MODES[mode]?mode:'classic';const b=Array(64).fill(null);const back=['r','n','b','q','k','b','n','r'];
 for(let x=0;x<8;x++){b[x]={t:back[x],c:'b'};b[8+x]={t:'p',c:'b'};b[48+x]={t:'p',c:'w'};b[56+x]={t:back[x],c:'w'};}
 let castling={wK:1,wQ:1,bK:1,bQ:1};
 if(mode==='ffa3'){b.fill(null);castling={wK:0,wQ:0,bK:0,bQ:0};
  const army=(c,back,pawns)=>{back.forEach(([t,i])=>b[i]={t,c});pawns.forEach(i=>b[i]={t:'p',c});};
  army('w',[['q',59],['k',60],['b',61],['n',62],['r',63]],[52,53,54,55]);
  army('b',[['q',3],['k',4],['b',5],['n',6],['r',7]],[12,13,14,15]);
  army('r',[['r',16],['n',24],['b',32],['q',40],['k',48]],[25,33,41,49]);}
 return{mode,board:b,turn:'w',castling,ep:-1,half:0,full:1,history:[],captured:{w:[],b:[],r:[]},shields:{},cooldowns:{w:{},b:{},r:{}},extraMove:null,shieldKing:null,powerMeter:{w:0,b:0,r:0},survivalReady:{w:null,b:null,r:null},winner:null,winReason:null,infiniteTurn:{w:false,b:false,r:false},freezeEnemy:{w:false,b:false,r:false},timeStop:{w:false,b:false,r:false},jumpscareMode:{w:false,b:false,r:false},jumpscareEvent:null,adminCd:{w:{},b:{},r:{}},adminShieldKing:null,roles:{},ownerUid:null,eliminated:{},seats:[],activeSeat:0,abilityCd:{w:{},b:{},r:{}},doubleMove:{},reverseDir:1,portals:[]};}
const xy=i=>[i%8,(i/8)|0], idx=(x,y)=>y*8+x, inside=(x,y)=>x>=0&&x<8&&y>=0&&y<8, opp=c=>c==='w'?'b':'w';
const COLORS=['w','b','r'];
function colorsOf(s){return s&&s.mode==='ffa3'?COLORS:['w','b'];}
function aliveColors(s){return colorsOf(s).filter(c=>!s.eliminated?.[c]&&kingSq(s,c)>=0);}
function nextColor(s,c){const cs=colorsOf(s);let i=cs.indexOf(c);for(let k=0;k<cs.length;k++){i=(i+(s.reverseDir||1)+cs.length)%cs.length;const n=cs[i];if(!s.eliminated?.[n]&&kingSq(s,n)>=0)return n;}return c;}
function advanceSeat(s){if(!s.seats||!s.seats.length)return;const dir=s.reverseDir||1;for(let k=1;k<=s.seats.length;k++){const i=((s.activeSeat+dir*k)%s.seats.length+s.seats.length)%s.seats.length;const seat=s.seats[i];if(seat&&seat.color===s.turn&&!s.eliminated?.[seat.color]){s.activeSeat=i;return;}}}
function clone(s){if(!s||typeof s!=='object')return s;const o={...s};
 o.board=Array.isArray(s.board)?s.board.map(p=>p?{...p}:null):s.board;
 o.castling={...(s.castling||{})};o.history=Array.isArray(s.history)?s.history.slice():[];
 o.captured={};o.cooldowns={};o.abilityCd={};
 for(const c of COLORS){o.captured[c]=Array.isArray(s.captured?.[c])?s.captured[c].slice():[];
  o.cooldowns[c]={...(s.cooldowns?.[c]||{})};o.abilityCd[c]={...(s.abilityCd?.[c]||{})};}
 o.shields={...(s.shields||{})};o.powerMeter={...(s.powerMeter||{})};
 o.survivalReady={...(s.survivalReady||{})};o.eliminated={...(s.eliminated||{})};
 o.doubleMove={...(s.doubleMove||{})};o.portals=Array.isArray(s.portals)?s.portals.slice():[];o.adminCd={};for(const c of COLORS)o.adminCd[c]={...(s.adminCd?.[c]||{})};o.roles={...(s.roles||{})};o.jumpscareEvent=s.jumpscareEvent?{...s.jumpscareEvent}:null;
 for(const k of['infiniteTurn','freezeEnemy','timeStop','jumpscareMode'])o[k]={...(s[k]||{})};
 o.seats=Array.isArray(s.seats)?s.seats.map(x=>x?{...x,powers:x.powers?{...x.powers}:x.powers}:x):[];
 return o;}
function powersFor(powers,color){if(!powers)return{};const nested=['w','b','r'].some(c=>powers[c]&&typeof powers[c]==='object');return nested?(powers[color]||{}):powers;}
function ensureWinState(s){const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
 if(!MODES[s.mode])s.mode='classic';
 s.powerMeter=obj(s.powerMeter);s.survivalReady=obj(s.survivalReady);
 if(!COLORS.includes(s.winner))s.winner=null;
 if(typeof s.winReason!=='string')s.winReason=null;
 for(const k of['infiniteTurn','freezeEnemy','timeStop','jumpscareMode'])s[k]=obj(s[k]);
 s.adminCd=obj(s.adminCd);for(const c of COLORS)s.adminCd[c]=obj(s.adminCd[c]);
 s.roles=obj(s.roles);if(typeof s.ownerUid!=='string'||!s.ownerUid)s.ownerUid=null;if(!COLORS.includes(s.adminShieldKing))s.adminShieldKing=null;
 if(!s.jumpscareEvent||typeof s.jumpscareEvent!=='object')s.jumpscareEvent=null;
 s.captured=obj(s.captured);s.cooldowns=obj(s.cooldowns);s.abilityCd=obj(s.abilityCd);
 for(const c of COLORS){if(!Array.isArray(s.captured[c]))s.captured[c]=[];
  s.cooldowns[c]=obj(s.cooldowns[c]);s.abilityCd[c]=obj(s.abilityCd[c]);
  if(s.powerMeter[c]===undefined)s.powerMeter[c]=0;}
 s.eliminated=obj(s.eliminated);if(!Array.isArray(s.seats))s.seats=[];
 if(s.activeSeat===undefined)s.activeSeat=0;
 s.doubleMove=obj(s.doubleMove);if(s.reverseDir!==-1)s.reverseDir=1;
 if(!Array.isArray(s.portals))s.portals=[];s.shields=obj(s.shields);
 if(!COLORS.includes(s.shieldKing))s.shieldKing=null;
 return s;}
// Remote/old saved states may miss fields the renderer needs (shields, board
// holes...). Normalize before drawing so pieces can never crash into invisibility.
function normalizeState(s){if(!s||typeof s!=='object'||Array.isArray(s))return start();
 if(!Array.isArray(s.board))s.board=start(s.mode).board;
 else if(s.board.length!==64){const b=Array(64).fill(null);s.board.forEach((p,i)=>{if(i<64)b[i]=p;});s.board=b;}
 s.board=s.board.map(p=>{if(!(p&&typeof p==='object'&&VAL[p.t]!==undefined&&COLORS.includes(p.c)))return null;
  const q={t:p.t,c:p.c};if(p.frozen>0)q.frozen=Math.min(9,p.frozen|0);if(p.bomb)q.bomb=1;return q;});
 if(!MODES[s.mode])s.mode='classic';
 if(!COLORS.includes(s.turn)||(s.mode!=='ffa3'&&s.turn==='r'))s.turn='w';
 if(!s.castling||typeof s.castling!=='object')s.castling={wK:0,wQ:0,bK:0,bQ:0};
 if(!Array.isArray(s.history))s.history=[];
 s.history=s.history.filter(h=>h&&typeof h==='object'&&((h.move&&Number.isInteger(h.move.from)&&Number.isInteger(h.move.to))||h.ability||h.ownerPower||h.adminPower)).slice(-400);
 if(!Number.isInteger(s.ep)||s.ep<-1||s.ep>63)s.ep=-1;
 s.half=Math.max(0,Math.min(999,+s.half||0));
 ensureWinState(s);
 for(const c of COLORS){s.captured[c]=s.captured[c].filter(t=>VAL[t]!==undefined);
  s.powerMeter[c]=Math.max(0,Math.min(POWER_GOAL,+s.powerMeter[c]||0));
  for(const k in s.cooldowns[c])s.cooldowns[c][k]=Math.max(0,+s.cooldowns[c][k]||0);
  for(const k in s.abilityCd[c])s.abilityCd[c][k]=Math.max(0,+s.abilityCd[c][k]||0);
  for(const k in s.adminCd[c])s.adminCd[c][k]=Math.max(0,+s.adminCd[c][k]||0);}
 for(const k in s.shields)if(!s.board[k])delete s.shields[k];
 s.seats=s.seats.filter(x=>x&&typeof x==='object'&&COLORS.includes(x.color)).slice(0,6);
 s.activeSeat=s.seats.length?Math.max(0,Math.min(s.seats.length-1,s.activeSeat|0)):0;
 if(s.eliminated[s.turn])s.turn=nextColor(s,s.turn);
 return s;}
function suggestUsername(name){const base=String(name||'player').trim().replace(/[^A-Za-z0-9 _.-]/g,'').slice(0,16)||'player';
 return base+Math.floor(100+Math.random()*900);}
function usernameTakenMessage(name){return 'Username "'+name+'" is already taken. If that is YOUR account, the password was wrong — check it and tap LOG IN. If it is not yours, pick a different username (try "'+suggestUsername(name)+'") and tap CREATE ACCOUNT. Or tap PLAY AS GUEST to play right now.';}
function addPower(s,color,type){ensureWinState(s);s.powerMeter[color]=Math.min(POWER_GOAL,(s.powerMeter[color]||0)+(POWER_POINTS[type]||0));if(!s.winner&&s.powerMeter[color]>=POWER_GOAL){s.winner=color;s.winReason='power';}}
function attacked(s,sq,by){const[x,y]=xy(sq);
 for(const[dx,dy]of[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){const a=x+dx,b2=y+dy;if(inside(a,b2)){const p=s.board[idx(a,b2)];if(p&&p.c===by&&p.t==='n')return true;}}
 for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;const a=x+dx,b2=y+dy;if(inside(a,b2)){const p=s.board[idx(a,b2)];if(p&&p.c===by&&p.t==='k')return true;}}
 if(by==='r'){for(const dy of[-1,1]){const a=x-1,b2=y+dy;if(inside(a,b2)){const p=s.board[idx(a,b2)];if(p&&p.c===by&&p.t==='p')return true;}}}
 else{const pd=by==='w'?1:-1;for(const dx of[-1,1]){const a=x+dx,b2=y+pd;if(inside(a,b2)){const p=s.board[idx(a,b2)];if(p&&p.c===by&&p.t==='p')return true;}}}
 const dirs=[[[1,0],[-1,0],[0,1],[0,-1],'rq'],[[1,1],[1,-1],[-1,1],[-1,-1],'bq']];
 for(const group of dirs){const types=group[4];for(let d=0;d<4;d++){let a=x,b2=y;while(1){a+=group[d][0];b2+=group[d][1];if(!inside(a,b2))break;const p=s.board[idx(a,b2)];if(p){if(p.c===by&&types.includes(p.t))return true;break;}}}}
 return false;}
function kingSq(s,c){return s.board.findIndex(p=>p&&p.t==='k'&&p.c===c);}
function inCheck(s,c){const k=kingSq(s,c);if(k<0)return false;return colorsOf(s).some(o=>o!==c&&attacked(s,k,o));}
// state.roles is authoritative ONLY because the game recomputes it from
// verified identity (applyStateRoles/startGame) on every local/remote state;
// a seat merely named rizz or claiming role:'owner' never becomes Owner here.
function colorRole(s,color){if(s.roles&&['owner','admin','player'].includes(s.roles[color]))return s.roles[color];const seat=(s.seats||[]).find(x=>x&&x.color===color);if(seat)return isOwnerProfile(seat,s.ownerUid)?'owner':(seat.role==='admin'?'admin':'player');return'player';}
function isOwnerColor(s,color){return colorRole(s,color)==='owner';}
function isAdminColor(s,color){return colorRole(s,color)==='admin';}
function ownerOpponent(s,color){return colorsOf(s).some(c=>c!==color&&!s.eliminated?.[c]&&isOwnerColor(s,c));}
function adminBlockReason(s,color){if(isOwnerColor(s,color))return'Owner uses OWNER POWERS, not admin powers';if(!isAdminColor(s,color))return'Admin only';if(ownerOpponent(s,color))return'ADMIN POWERS DISABLED VS OWNER — the Owner is immune';return'';}
function pseudo(s,i,powers){const p=s.board[i];if(!p||(p.frozen>0&&!isOwnerColor(s,p.c)))return[];powers=powersFor(powers,p.c);const[x,y]=xy(i),moves=[];
 if(powers.godMove){for(let to=0;to<64;to++){if(to===i)continue;const t=s.board[to];if(t&&t.c===p.c)continue;moves.push(t?{from:i,to,capture:t.t,god:1}:{from:i,to,god:1});}return moves;}
 const add=(a,b,extra)=>{if(!inside(a,b))return false;const t=s.board[idx(a,b)];if(!t){moves.push(Object.assign({from:i,to:idx(a,b)},extra));return true;}if(t.c!==p.c)moves.push(Object.assign({from:i,to:idx(a,b),capture:t.t},extra));return false;};
 if(p.t==='p'&&p.c==='r'){const startCol=1;
  if(inside(x+1,y)&&!s.board[idx(x+1,y)]){moves.push({from:i,to:idx(x+1,y)});if(x===startCol&&!s.board[idx(x+2,y)])moves.push({from:i,to:idx(x+2,y),double:1});}
  if(powers.p&&!(s.cooldowns?.[p.c]?.p>0)&&inside(x+2,y)&&!s.board[idx(x+1,y)]&&!s.board[idx(x+2,y)]&&x!==startCol)moves.push({from:i,to:idx(x+2,y),power:'p'});
  for(const dy of[-1,1]){const a=x+1,b=y+dy;if(!inside(a,b))continue;const t=s.board[idx(a,b)];if(t&&t.c!==p.c)moves.push({from:i,to:idx(a,b),capture:t.t});}}
 else if(p.t==='p'){const d=p.c==='w'?-1:1,startRow=p.c==='w'?6:1;
  if(inside(x,y+d)&&!s.board[idx(x,y+d)]){moves.push({from:i,to:idx(x,y+d)});if(y===startRow&&!s.board[idx(x,y+2*d)])moves.push({from:i,to:idx(x,y+2*d),double:1});}
  if(powers.p&&!(s.cooldowns?.[p.c]?.p>0)&&inside(x,y+2*d)&&!s.board[idx(x,y+d)]&&!s.board[idx(x,y+2*d)]&&y!==startRow)moves.push({from:i,to:idx(x,y+2*d),power:'p'});
  for(const dx of[-1,1]){const a=x+dx,b=y+d;if(!inside(a,b))continue;const t=s.board[idx(a,b)];if(t&&t.c!==p.c)moves.push({from:i,to:idx(a,b),capture:t.t});if(idx(a,b)===s.ep){const behind=s.board[idx(a,y)];if(behind&&behind.t==='p'&&behind.c!==p.c)moves.push({from:i,to:idx(a,b),capture:'p',ep:1});}}}
 else if(p.t==='n'){for(const[dx,dy]of[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]])add(x+dx,y+dy);}
 else if(p.t==='k'){for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(dx||dy)add(x+dx,y+dy);
  const home=p.c==='w'?60:4;if(i===home){const rights=p.c==='w'?['wK','wQ']:['bK','bQ'];
   const danger=sq=>colorsOf(s).some(o=>o!==p.c&&attacked(s,sq,o));
   if(s.castling[rights[0]]&&!s.board[home+1]&&!s.board[home+2]&&s.board[home+3]?.t==='r'&&s.board[home+3]?.c===p.c&&!danger(home)&&!danger(home+1)&&!danger(home+2))moves.push({from:i,to:home+2,castle:'K'});
   if(s.castling[rights[1]]&&!s.board[home-1]&&!s.board[home-2]&&!s.board[home-3]&&s.board[home-4]?.t==='r'&&s.board[home-4]?.c===p.c&&!danger(home)&&!danger(home-1)&&!danger(home-2))moves.push({from:i,to:home-2,castle:'Q'});}}
 else{let dirs=[];if(p.t==='r'||p.t==='q')dirs.push([1,0],[-1,0],[0,1],[0,-1]);if(p.t==='b'||p.t==='q')dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
  for(const[dx,dy]of dirs){let a=x,b=y,skipped=0;while(1){a+=dx;b+=dy;if(!inside(a,b))break;const t=s.board[idx(a,b)];
   if(!t){moves.push({from:i,to:idx(a,b)});continue;}
   if(t.c!==p.c){moves.push({from:i,to:idx(a,b),capture:t.t});if(p.t==='b'&&powers.b&&!(s.cooldowns?.[p.c]?.b>0)&&!skipped){skipped=1;continue;}}
   else if(p.t==='b'&&powers.b&&!(s.cooldowns?.[p.c]?.b>0)&&!skipped){skipped=1;continue;}
   break;}}}
 return moves;}
function apply(s,m,powers,trusted){const n=ensureWinState(clone(Array.isArray(s?.board)&&s.board.length===64&&s.captured&&s.cooldowns?s:normalizeState(clone(s))));
 if(!m||!Number.isInteger(m.from)||!Number.isInteger(m.to)||m.from<0||m.from>63||m.to<0||m.to>63||m.from===m.to)return n;
 const p=n.board[m.from];if(!p||n.winner||p.c!==n.turn||(p.frozen>0&&!isOwnerColor(n,p.c)))return n;
 const dest=n.board[m.to];if(dest&&dest.c===p.c)return n;
 if(!trusted){const match=legal(n,p.c,powers).find(x=>x.from===m.from&&x.to===m.to&&!!x.castle===!!m.castle&&!!x.ep===!!m.ep);
  if(!match)return n;m={...match,promo:['q','r','b','n'].includes(m.promo)?m.promo:undefined};}
 if(m.ep){const capSq=m.to+(p.c==='w'?8:-8),cap=n.board[capSq];
  if(p.t!=='p'||p.c==='r'||m.to!==n.ep||dest||!cap||cap.t!=='p'||cap.c===p.c)return n;}
 if(m.castle){const home=p.c==='w'?60:4,rSq=m.castle==='K'?home+3:home-4;
  if(p.t!=='k'||m.from!==home||n.board[rSq]?.t!=='r'||n.board[rSq]?.c!==p.c)return n;}const moverPowers=powersFor(powers,p.c);const captured=m.ep?n.board[m.to+(p.c==='w'?8:-8)]:n.board[m.to];
 // shields (GOD MOVE has no limit and cannot be blocked)
 if(!m.god&&captured&&n.shields[m.to]){delete n.shields[m.to];n.history.push({move:m,blocked:1});n.turn=nextColor(n,p.c);advanceSeat(n);return n;}
 if(!m.god&&captured&&captured.t==='k'&&n.adminShieldKing===captured.c&&!isOwnerColor(n,p.c)){n.adminShieldKing=null;n.history.push({move:m,blocked:1,adminShieldSaved:1});n.turn=nextColor(n,p.c);advanceSeat(n);return n;}
 if(captured&&captured.t==='k'&&n.adminShieldKing===captured.c)n.adminShieldKing=null; // Owner overrides admin shield
 if(!m.god&&captured&&captured.t==='k'&&n.shieldKing===captured.c){n.shieldKing=null;n.history.push({move:m,blocked:1,shieldSaved:1});n.turn=nextColor(n,p.c);advanceSeat(n);return n;}
 if(!m.god&&captured&&captured.t==='k'){
   const ready=n.survivalReady[captured.c]===null||n.survivalReady[captured.c]===undefined?!!powersFor(powers,captured.c).survival:!!n.survivalReady[captured.c];
   if(ready){n.survivalReady[captured.c]=false;n.board[m.from]=null;n.ep=-1;n.history.push({move:m,blocked:1,survivalSaved:1,captured:null,piece:p.t});n.turn=captured.c;advanceSeat(n);if(p.c==='b')n.full++;return n;}
 }
 const wasBomb=captured&&captured.bomb;
 if(captured){n.captured[p.c].push(captured.t);
  if(captured.t==='k'){if(n.mode==='ffa3'){n.eliminated[captured.c]=true;for(let i=0;i<64;i++)if(n.board[i]&&n.board[i].c===captured.c&&i!==m.to)n.board[i]=null;const alive=aliveColors(n).filter(c=>c!==captured.c);if(alive.length===1){n.winner=alive[0];n.winReason='last-standing';}}else{n.winner=p.c;n.winReason='king';}}
  else addPower(n,p.c,captured.t);}
 n.board[m.to]=p;n.board[m.from]=null;if(n.shields[m.from]){n.shields[m.to]=1;delete n.shields[m.from];}
 n.half=(captured||p.t==='p')?0:(n.half||0)+1;if(m.ep)n.board[m.to+(p.c==='w'?8:-8)]=null;
 if(m.castle==='K'){const r=p.c==='w'?63:7;n.board[m.to-1]=n.board[r];n.board[r]=null;}
 if(m.castle==='Q'){const r=p.c==='w'?56:0;n.board[m.to+1]=n.board[r];n.board[r]=null;}
 if(p.t==='p'&&((p.c==='w'&&m.to<8)||(p.c==='b'&&m.to>=56)||(p.c==='r'&&m.to%8===7)))p.t=m.promo||'q';
 if(p.t==='k'){if(p.c==='w'){n.castling.wK=n.castling.wQ=0;}else{n.castling.bK=n.castling.bQ=0;}}
 const rookHome={56:'wQ',63:'wK',0:'bQ',7:'bK'};if(rookHome[m.from])n.castling[rookHome[m.from]]=0;if(rookHome[m.to])n.castling[rookHome[m.to]]=0;
 n.ep=m.double&&p.c!=='r'?m.from+(p.c==='w'?-8:8):-1;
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
 for(const k in n.cooldowns[p.c])if(n.cooldowns[p.c][k]>0&&k!==p.t)n.cooldowns[p.c][k]--;
 let bombHits=0;
 if(wasBomb){const[bx,by]=xy(m.to);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;const a=bx+dx,b2=by+dy;if(!inside(a,b2))continue;const t=n.board[idx(a,b2)];if(t&&t.c===p.c&&t.t!=='k'&&idx(a,b2)!==m.to){n.captured[captured.c].push(t.t);n.board[idx(a,b2)]=null;delete n.shields[idx(a,b2)];bombHits++;}}}
 for(const q of n.board)if(q&&q.frozen>0&&q.c===p.c)q.frozen--;
 if(n.shieldKing&&n.shieldKing!==p.c)n.shieldKing=null;
 for(const k in n.abilityCd[p.c])if(n.abilityCd[p.c][k]>0)n.abilityCd[p.c][k]--;
 for(const k in n.adminCd[p.c])if(n.adminCd[p.c][k]>0)n.adminCd[p.c][k]--;
 if(n.adminShieldKing&&n.adminShieldKing!==p.c&&nextColor(n,p.c)!==n.adminShieldKing)n.adminShieldKing=null;
 n.history.push({move:m,captured:captured?captured.t:null,piece:p.t,bombHits});
 for(const c of colorsOf(n))if(c!==p.c&&n.jumpscareMode[c]&&isOwnerColor(n,c))n.jumpscareEvent={id:Date.now()+'-'+Math.random().toString(36).slice(2,8),by:c,mover:p.c,at:Date.now()};
 const infinite=!!(moverPowers.infiniteTurn||n.infiniteTurn[p.c]);
 const frozen=!!(moverPowers.freezeEnemy||n.freezeEnemy[p.c]);
 if(!n.winner&&(infinite||frozen))extra=true;
 if(!n.winner&&n.doubleMove[p.c]){extra=true;delete n.doubleMove[p.c];}
 const prevTurn=n.turn;
 n.turn=(extra&&!n.winner)?p.c:nextColor(n,p.c);if(p.c==='b')n.full++;
 if(n.turn!==prevTurn||n.turn!==p.c)advanceSeat(n);
 return n;}
function legal(s,c,powers){c=c||s.turn;if(s.winner||s.eliminated?.[c])return[];const out=[];for(let i=0;i<64;i++){const p=s.board[i];if(!p||p.c!==c)continue;for(const m of pseudo(s,i,powers))out.push(m);}return out;}
function status(s,powers){ensureWinState(s);
 if(s.winner)return s.winReason==='power'?'power-victory':s.winReason==='owner'?'owner-win':s.winReason==='last-standing'?'last-standing':'king-captured';
 if(s.mode==='ffa3'){const alive=aliveColors(s);if(alive.length===1)return'last-standing';}
 else{const wk=kingSq(s,'w'),bk=kingSq(s,'b');if(wk<0)return'king-captured';if(bk<0)return'king-captured';}
 if(colorsOf(s).some(c=>(s.powerMeter[c]||0)>=POWER_GOAL))return'power-victory';
 if((s.half||0)>=100)return'stalemate';const moves=legal(s,s.turn,powers),check=inCheck(s,s.turn);if(!moves.length)return'stalemate';return check?'check':'playing';}
function winnerOf(s){ensureWinState(s);if(s.winner)return s.winner;
 if(s.mode==='ffa3'){const alive=aliveColors(s);if(alive.length===1)return alive[0];}
 else{if(kingSq(s,'w')<0)return'b';if(kingSq(s,'b')<0)return'w';}
 for(const c of colorsOf(s))if((s.powerMeter[c]||0)>=POWER_GOAL)return c;return null;}
function ownerPower(s,action,color,target,value){const n=ensureWinState(clone(s));if(n.winner||!OWNER_POWERS[action]||colorRole(n,color)!=='owner')return s;
 const enemy=color==='w'?'b':'w',enemies=colorsOf(n).filter(c=>c!==color),king=kingSq(n,color);let count=0;
 const log=extra=>n.history.push(Object.assign({ownerPower:action,move:{from:king>=0?king:0,to:target>=0&&target<64?target:(king>=0?king:0)},piece:'k',captured:null},extra||{}));
 if(n.adminShieldKing&&n.adminShieldKing!==color&&ownerOpponent(n,n.adminShieldKing))n.adminShieldKing=null;
 for(const q of n.board)if(q&&q.c===color&&q.frozen)q.frozen=0;
 if(action==='infiniteTurn'){n.infiniteTurn[color]=value===undefined?!n.infiniteTurn[color]:!!value;log({on:n.infiniteTurn[color]});}
 else if(action==='timeStop'){n.timeStop[color]=value===undefined?!n.timeStop[color]:!!value;log({on:n.timeStop[color]});}
 else if(action==='freezeEnemy'){n.freezeEnemy[color]=value===undefined?!n.freezeEnemy[color]:!!value;
   if(n.freezeEnemy[color]&&n.turn!==color){n.turn=color;count=1;advanceSeat(n);}log({on:n.freezeEnemy[color],skipped:count});}
 else if(action==='reviveArmy'){const lost=enemies.flatMap(c=>n.captured[c]||[]),still=[];
   const home={w:{p:[48,49,50,51,52,53,54,55],n:[57,62],b:[58,61],r:[56,63],q:[59]},b:{p:[8,9,10,11,12,13,14,15],n:[1,6],b:[2,5],r:[0,7],q:[3]}};
   const fallback=color==='w'?[...Array(64).keys()].reverse():[...Array(64).keys()];
   for(const t of lost){if(t==='k')continue;const spots=[...((home[color]||{})[t]||[]),...fallback];
     const sq=spots.find(i=>!n.board[i]);if(sq===undefined){still.push(t);continue;}
     n.board[sq]={t:(t==='p'&&((color==='w'&&sq<8)||(color==='b'&&sq>=56)))?'q':t,c:color};count++;}
   for(const c of enemies)n.captured[c]=[];n.captured[enemies[0]]=still;log({count});}
 else if(action==='nukeBoard'){for(let i=0;i<64;i++){const p=n.board[i];
     if(p&&p.c!==color&&p.t!=='k'){n.captured[color].push(p.t);n.board[i]=null;delete n.shields[i];count++;}}
   log({count});}
 else if(action==='stealPiece'){const p=n.board[target];
   if(p&&p.c!==color&&p.t!=='k'){p.c=color;delete n.shields[target];
     if(p.t==='p'&&((color==='w'&&target<8)||(color==='b'&&target>=56)||(color==='r'&&target%8===7)))p.t='q';count=1;}
   log({count});}
 else if(action==='promoteAll'){for(const p of n.board)if(p&&p.c===color&&p.t==='p'){p.t='q';count++;}log({count});}
 else if(action==='jumpscareMode'){n.jumpscareMode[color]=value===undefined?!n.jumpscareMode[color]:!!value;log({on:n.jumpscareMode[color]});}
 else if(action==='winNow'){n.winner=color;n.winReason='owner';count=1;log({count});}
 return n;}
function adminPower(s,action,color,from,to){const def=ADMIN_POWERS[action];if(!def)return s;
 const n=ensureWinState(clone(s));
 if(n.winner||n.eliminated[color]||n.turn!==color)return s;
 if(adminBlockReason(n,color))return s; // disabled vs Owner, Owner immune
 if((n.adminCd[color][action]||0)>0)return s;
 const piece=from>=0?n.board[from]:null,target=to>=0?n.board[to]:null;let ok=false,count=0;
 if(action==='adminExtraMove'){if(!n.doubleMove[color]){n.doubleMove[color]=true;ok=true;}}
 else if(action==='adminShieldKing'){if(kingSq(n,color)>=0){n.adminShieldKing=color;ok=true;}}
 else if(action==='adminTeleport'){if(piece&&piece.c===color&&piece.t!=='k'&&to>=0&&!target){n.board[to]=piece;n.board[from]=null;delete n.shields[from];if(piece.t==='p'&&((color==='w'&&to<8)||(color==='b'&&to>=56)||(color==='r'&&to%8===7)))piece.t='q';ok=true;}}
 else if(action==='adminFreeze'){if(target&&target.c!==color&&target.t!=='k'&&!isOwnerColor(n,target.c)){target.frozen=2;ok=true;}}
 else if(action==='adminRevive'){if(to>=0&&!target){let best=null,bestFrom=null,bestIdx=-1;
   for(const c of colorsOf(n)){if(c===color)continue;(n.captured[c]||[]).forEach((t,i)=>{if(t==='k'||t==='q')return;if(!best||VAL[t]>VAL[best]){best=t;bestFrom=c;bestIdx=i;}});}
   if(best){n.captured[bestFrom].splice(bestIdx,1);n.board[to]={t:(best==='p'&&((color==='w'&&to<8)||(color==='b'&&to>=56)||(color==='r'&&to%8===7)))?'q':best,c:color};ok=true;count=1;}}}
 if(!ok)return s;
 n.adminCd[color][action]=def.cd;
 n.history.push({adminPower:action,color,move:{from:from>=0?from:kingSq(n,color),to:to>=0?to:kingSq(n,color)},piece:piece?piece.t:'k',captured:null,count});
 return n;}
function ability(s,id,color,from,to){const n=ensureWinState(clone(s));const def=ABILITIES[id];
 if(!def||n.winner||n.eliminated[color]||n.turn!==color)return s;
 if((from<-1||from>63||to<-1||to>63))return s;
 if((n.abilityCd[color][id]||0)>0)return s;
 const piece=from>=0?n.board[from]:null,target=to>=0?n.board[to]:null;let ok=false,count=0;
 const own=p=>p&&p.c===color,enemy=p=>p&&p.c!==color;
 if(id==='teleport'||id==='portal'){if(own(piece)&&piece.t!=='k'&&to>=0&&!target){n.board[to]=piece;n.board[from]=null;delete n.shields[from];if(id==='portal'){n.portals=[from,to];n.shields[to]=1;}if(piece.t==='p'&&((color==='w'&&to<8)||(color==='b'&&to>=56)||(color==='r'&&to%8===7)))piece.t='q';ok=true;}}
 else if(id==='swap'){if(own(piece)&&own(target)&&from!==to){n.board[from]=target;n.board[to]=piece;
   const sf=n.shields[from],st=n.shields[to];if(st)n.shields[from]=1;else delete n.shields[from];if(sf)n.shields[to]=1;else delete n.shields[to];
   for(const q of[piece,target])if(q.t==='p'&&((color==='w'&&n.board.indexOf(q)<8)||(color==='b'&&n.board.indexOf(q)>=56)||(color==='r'&&n.board.indexOf(q)%8===7)))q.t='q';
   ok=true;}}
 else if(id==='clonePawn'){if(own(piece)&&piece.t==='p'&&to>=0&&!target){const[x1,y1]=xy(from),[x2,y2]=xy(to);if(Math.abs(x1-x2)<=1&&Math.abs(y1-y2)<=1&&(x1!==x2||y1!==y2)){n.board[to]={t:(color==='w'&&to<8)||(color==='b'&&to>=56)||(color==='r'&&to%8===7)?'q':'p',c:color};ok=true;}}}
 else if(id==='meteor'){if(enemy(target)&&target.t!=='k'&&!(isAdminColor(n,color)&&isOwnerColor(n,target.c))){n.captured[color].push(target.t);addPower(n,color,target.t);n.board[to]=null;delete n.shields[to];ok=true;count=1;}}
 else if(id==='shieldAll'){for(let i=0;i<64;i++)if(own(n.board[i])){n.shields[i]=1;count++;}n.shieldKing=color;ok=count>0;}
 else if(id==='doubleMove'){n.doubleMove[color]=true;ok=true;}
 else if(id==='reverseTurn'){n.reverseDir=-(n.reverseDir||1);if(n.mode!=='ffa3'&&!(n.seats&&n.seats.length))n.doubleMove[color]=true;ok=true;}
 else if(id==='bombPawn'){if(own(piece)&&piece.t==='p'&&!piece.bomb){piece.bomb=1;ok=true;}}
 else if(id==='freezePiece'){if(enemy(target)&&target.t!=='k'&&!(isAdminColor(n,color)&&isOwnerColor(n,target.c))){target.frozen=2;ok=true;}}
 else if(id==='healRevive'){if(to>=0&&!target){let found=null;for(const c of colorsOf(n)){if(c===color)continue;const i=(n.captured[c]||[]).findIndex(t=>t!=='k');if(i>=0){found=n.captured[c].splice(i,1)[0];break;}}if(found){n.board[to]={t:(found==='p'&&((color==='w'&&to<8)||(color==='b'&&to>=56)||(color==='r'&&to%8===7)))?'q':found,c:color};ok=true;count=1;}}}
 else if(id==='gravityPull'){const moves=[];for(let i=0;i<64;i++){const q=n.board[i];if(!enemy(q)||q.t==='k')continue;const[x,y]=xy(i);const nx=x+(x<3?1:x>4?-1:0),ny=y+(y<3?1:y>4?-1:0);if((nx!==x||ny!==y)&&inside(nx,ny)&&!n.board[idx(nx,ny)]&&!moves.some(m=>m.to===idx(nx,ny)))moves.push({from:i,to:idx(nx,ny),q});}for(const m of moves){n.board[m.to]=m.q;n.board[m.from]=null;delete n.shields[m.from];count++;}ok=count>0;}
 if(!ok)return s;
 n.abilityCd[color][id]=def.cd;
 n.history.push({ability:id,color,move:{from:from>=0?from:kingSq(n,color),to:to>=0?to:kingSq(n,color)},piece:piece?piece.t:'k',captured:null,count});
 return n;}
function questMet(quest,def){if(!def||!def.quest)return false;quest=quest||{};return Object.entries(def.quest).every(([k,v])=>(quest[k]||0)>=v);}
function evaluateFor(s,color){ensureWinState(s);const win=winnerOf(s);if(win)return win===color?99999:-99999;
 let v=(s.powerMeter[color]||0)*4;
 for(const p of s.board)if(p)v+=(p.c===color?1:-0.55)*VAL[p.t];
 if(inCheck(s,color))v-=s.survivalReady[color]?120:650;
 for(const c of colorsOf(s))if(c!==color&&inCheck(s,c))v+=220;
 return v;}
function evaluate(s){ensureWinState(s);const win=winnerOf(s);if(win)return win==='w'?99999:-99999;
 let v=((s.powerMeter.w||0)-(s.powerMeter.b||0))*4;
 for(const p of s.board)if(p)v+=(p.c==='w'?1:-1)*VAL[p.t];
 if(inCheck(s,'w'))v-=s.survivalReady.w?120:650;
 if(inCheck(s,'b'))v+=s.survivalReady.b?120:650;
 return v;}
function withoutGodMove(powers){if(!powers)return powers;const clean=o=>{const c={...(o||{})};for(const k in OWNER_POWERS)delete c[k];for(const k in ADMIN_POWERS)delete c[k];return c;};
 return ['w','b','r'].some(c=>powers[c]&&typeof powers[c]==='object')?{w:clean(powers.w),b:clean(powers.b),r:clean(powers.r)}:clean(powers);}
function botMove(s,level,powers){s=normalizeState(clone(s));s.history=[];powers=withoutGodMove(powers);const moves=legal(s,s.turn,powers);if(!moves.length)return null;
 if(s.mode==='ffa3'){const me=s.turn;let scored=moves.map(m=>({m,v:evaluateFor(apply(s,m,powers,true),me)+(level===1?Math.random()*140:level===2?Math.random()*40:0)}));scored.sort((a,b)=>b.v-a.v);return scored[0].m;}const depth=[0,1,2,3,3][level]||1;
 let nodes=0;const nodeCap=level>=4?16000:9000;
 function search(st,d,alpha,beta){if(winnerOf(st)||d===0||++nodes>nodeCap)return evaluate(st);const ms=legal(st,st.turn,powers);if(!ms.length)return 0;
  ms.sort((a,b)=>(VAL[b.capture]||0)-(VAL[a.capture]||0));
  if(st.turn==='w'){let best=-1e9;for(const m of ms){best=Math.max(best,search(apply(st,m,powers,true),d-1,alpha,beta));alpha=Math.max(alpha,best);if(beta<=alpha)break;}return best;}
  let best=1e9;for(const m of ms){best=Math.min(best,search(apply(st,m,powers,true),d-1,alpha,beta));beta=Math.min(beta,best);if(beta<=alpha)break;}return best;}
 let scored=moves.map(m=>({m,v:search(apply(s,m,powers,true),depth-1,-1e9,1e9)+(level===1?Math.random()*120:level===2?Math.random()*30:0)}));
 scored.sort((a,b)=>s.turn==='w'?b.v-a.v:a.v-b.v);return scored[0].m;}
function ratingChange(a,b,score){const e=1/(1+Math.pow(10,(b-a)/400));return Math.round(32*(score-e));}
// Accounts live in a shared Firebase project, so namespace synthetic emails to this game
// (rizz@animechess.game can never collide with rizz in Anime Pixel Dungeon etc.).
function authEmail(name){const local=String(name||'').trim().toLowerCase().replace(/[^a-z0-9._-]/g,'').replace(/\.{2,}/g,'.').replace(/^[._-]+|[._-]+$/g,'');
 return (local||'player')+'@animechess.game';}
// Validate BEFORE touching Firebase so friends get the exact reason, not a dead end.
// Username: 3-20 chars, letters/numbers/spaces and _ . - only, and at least 3
// letters-or-numbers (so "!!!" or ". . ." can never become an invalid synthetic email).
function validateCredentials(name,pass){const username=String(name||'').trim().replace(/\s+/g,' '),password=String(pass||'');
 if(!username)return{ok:false,field:'username',error:'Type a username first (3-20 characters).'};
 if(username.length<3)return{ok:false,field:'username',error:'Username is too short — use at least 3 characters.'};
 if(username.length>20)return{ok:false,field:'username',error:'Username is too long — 20 characters max.'};
 if(!/^[A-Za-z0-9 _.-]+$/.test(username))return{ok:false,field:'username',error:'Username can only use letters, numbers, spaces, and _ . - (no emoji or symbols).'};
 if((username.match(/[A-Za-z0-9]/g)||[]).length<3)return{ok:false,field:'username',error:'Username needs at least 3 letters or numbers.'};
 if(!password)return{ok:false,field:'password',error:'Type a password first (at least 6 characters).'};
 if(password.length<6)return{ok:false,field:'password',error:'Password is too short — use at least 6 characters (you typed '+password.length+').'};
 return{ok:true,username,password,email:authEmail(username)};}
// fallback=true means Firebase itself could not do it (network, blocked domain,
// service down...) — safe to make a LOCAL account on this phone and sync later.
// fallback=false means the credentials themselves were rejected (wrong password,
// name taken...) — never fall back then, that would let anyone into an account.
const AUTH_ERRORS={
 'auth/email-already-in-use':['That username is already taken. If it is yours, tap LOG IN with your password. If not, add numbers to the name and tap CREATE ACCOUNT — or PLAY AS GUEST.',false],
 'auth/user-not-found':['No account with that username yet. Tap CREATE ACCOUNT to make one.',false],
 'auth/wrong-password':['Wrong password for that username. Check caps and try again.',false],
 'auth/invalid-credential':['Wrong password for that username. If you never made an account, tap CREATE ACCOUNT.',false],
 'auth/invalid-login-credentials':['Wrong password for that username. If you never made an account, tap CREATE ACCOUNT.',false],
 'auth/weak-password':['Password is too weak — use at least 6 characters.',false],
 'auth/missing-password':['Type a password first (at least 6 characters).',false],
 'auth/invalid-email':['That username cannot be used. Use letters and numbers, 3-20 characters.',false],
 'auth/user-disabled':['That account is disabled. Ask the Owner.',false],
 'auth/too-many-requests':['Too many tries. Wait a minute, then try again.',false],
 'auth/network-request-failed':['No connection to the account server. Check your internet.',true],
 'auth/timeout':['The account server took too long to answer.',true],
 'auth/unauthorized-domain':['This link is not allowed for accounts yet. Open the official game link (drippyRBX.github.io/anime-chess) in your browser.',true],
 'auth/operation-not-allowed':['Online accounts are not switched on right now.',true],
 'auth/internal-error':['The account server hit an error.',true],
 'auth/invalid-api-key':['The game account setup is broken (bad key). Tell the Owner.',true],
 'auth/api-key-not-valid':['The game account setup is broken (bad key). Tell the Owner.',true],
 'auth/app-not-authorized':['This app is not authorized for accounts. Tell the Owner.',true],
 'auth/auth-domain-config-required':['The game account setup is missing its domain. Tell the Owner.',true],
 'auth/quota-exceeded':['Too many accounts made today. Try again later.',true],
 'auth/unavailable':['The account server is unavailable right now.',true],
 'firestore/unavailable':['Your account worked, but your saved profile could not load.',true],
 'firestore/permission-denied':['Your account worked, but the profile database refused it. Tell the Owner.',true]};
function authErrorInfo(code){const hit=AUTH_ERRORS[code];
 if(hit)return{message:hit[0]+(code?' ['+code+']':''),fallback:hit[1],code:code||''};
 return{message:'Something went wrong signing in'+(code?' ['+code+']':'')+'.',fallback:true,code:code||''};}
function friendlyAuthError(code){return authErrorInfo(code).message;}
// Merge a pending local profile into the online one when sync finally works:
// keep the better progress, never lose coins/powers earned offline.
function mergePendingProfile(online,local){if(!local)return online;const out={...(online||{})};
 for(const k of['coins','rating','wins','losses','draws'])out[k]=Math.max(out[k]||0,local[k]||0);
 out.powers={...(local.powers||{}),...(out.powers||{})};
 out.quest={...(local.quest||{}),...(out.quest||{})};
 for(const k in out.quest)out.quest[k]=Math.max((local.quest||{})[k]||0,(online&&online.quest||{})[k]||0);
 if(!out.pfp&&local.pfp)out.pfp=local.pfp;
 if(!out.banner&&local.banner)out.banner=local.banner;
 if((!out.title||out.title==='New Challenger')&&local.title)out.title=local.title;
 return out;}
// Owner identity (v13): the authenticated rizz@animechess.game account IS
// the Owner — immediately, on its own client, even if the Firestore binding
// doc (animeChessMeta/owner) is missing, stale, or blocked by rules. The
// binding doc is only a best-effort sync hint so other clients recognize the
// Owner; it can never demote the real account to admin/player. A guest,
// local account, anonymous user, or profile merely NAMED rizz — or claiming
// role:'owner' — is never Owner.
const OWNER_EMAIL='rizz@animechess.game';
function normalizedName(name){return String(name||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');}
function isOwnerAuthUser(authUser){return !!authUser&&!authUser.isAnonymous&&!!authUser.uid&&String(authUser.email||'').trim().toLowerCase()===OWNER_EMAIL;}
function ownerClaimDecision(authUser,existingOwnerUid){
 if(!authUser||authUser.isAnonymous||!authUser.uid)return{ok:false,action:'deny',reason:'guest'};
 if(!isOwnerAuthUser(authUser))return{ok:false,action:'deny',reason:'not-owner-account'};
 // Authenticated rizz always wins. A stale/mismatched binding is re-bound
 // best-effort; it never denies Owner to the real account.
 return{ok:true,action:!existingOwnerUid?'claim':existingOwnerUid===authUser.uid?'verified':'rebind',ownerUid:authUser.uid};}
function isOwnerProfile(p,ownerUid){return !!p&&p.ownerVerified===true&&normalizedName(p.name||p.nameLower)==='rizz'&&((!!ownerUid&&(p.uid===ownerUid||p.ownerUid===ownerUid))||String(p.accountEmail||p.email||'').trim().toLowerCase()===OWNER_EMAIL);}
function roleTag(p,ownerUid){return isOwnerProfile(p,ownerUid)?'OWNER':p&&p.role==='admin'?'ADMIN':'';}
function ensureOwnerProfile(p,ownerUid,authedOwner){if(!p)return p;p.powers=p.powers||{};
 if(authedOwner===true||isOwnerProfile(p,ownerUid)){p.role='owner';p.title='OWNER';p.ownerVerified=true;if(ownerUid)p.ownerUid=ownerUid;for(const k in OWNER_POWERS)p.powers[k]=1;for(const k in ADMIN_POWERS)delete p.powers[k];}
 else{if(p.role==='owner')p.role='player';if(p.title==='OWNER')p.title='Challenger';
  for(const k in OWNER_POWERS)delete p.powers[k];
  if(p.role==='admin'){for(const k in ADMIN_POWERS)p.powers[k]=1;}
  else for(const k in ADMIN_POWERS)delete p.powers[k];}
 return p;}
function isAdminProfile(p,ownerUid){return !!p&&!isOwnerProfile(p,ownerUid)&&p.role==='admin';}
const api={VAL,BOTS,POWERS,OWNER_POWERS,ownerPower,ADMIN_POWERS,adminPower,adminBlockReason,colorRole,isOwnerColor,isAdminColor,ownerOpponent,MODES,ABILITIES,ability,questMet,colorsOf,aliveColors,nextColor,evaluateFor,POWER_GOAL,POWER_POINTS,start,clone,legal,pseudo,apply,status,winnerOf,inCheck,attacked,botMove,evaluate,ratingChange,authEmail,validateCredentials,authErrorInfo,friendlyAuthError,mergePendingProfile,normalizeState,suggestUsername,usernameTakenMessage,normalizedName,OWNER_EMAIL,isOwnerAuthUser,ownerClaimDecision,isOwnerProfile,isAdminProfile,roleTag,ensureOwnerProfile,xy,idx};
if(typeof module!=='undefined')module.exports=api;root.ChessLogic=api;})(typeof window!=='undefined'?window:globalThis);
