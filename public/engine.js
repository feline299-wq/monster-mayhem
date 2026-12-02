(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.Engine=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES=['vampire','werewolf','ghost'];
const EDGES=['north','south','west','east'];
const beats={vampire:'werewolf',werewolf:'ghost',ghost:'vampire'};
function fail(message,status=422){const e=new Error(message);e.status=status;throw e;}
function onBoard(x,y){return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<10&&y<10;}
function edgeOK(edge,x,y){return onBoard(x,y)&&({north:y===0,south:y===9,west:x===0,east:x===9}[edge]);}
function alive(g){return g.players.filter(p=>!p.eliminated);}
function piecesOf(g,id){return g.pieces.filter(p=>p.owner===id);}
function at(g,x,y){return g.pieces.find(p=>p.x===x&&p.y===y);}
function startRound(g,rng=Math.random){g.round++; const list=alive(g).map(p=>({id:p.id,count:piecesOf(g,p.id).length}));
 // Shuffle before stable sorting, so tied players get a random order.
 for(let i=list.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
 g.order=list.sort((a,b)=>a.count-b.count).map(p=>p.id);g.turnIndex=0;g.current=g.order[0];g.placed=false;
 for(const p of g.pieces)p.canMove=true;
}
function makeGame(id,maxPlayers,isPrivate=false){return {id,status:'waiting',maxPlayers,isPrivate,round:0,order:[],turnIndex:0,current:null,placed:false,winner:null,players:[],pieces:[],nextPiece:1};}
function join(g,id,name,rng=Math.random){if(g.status!=='waiting')fail('Game is not waiting.',409);if(g.players.some(p=>p.id===id))fail('Already in this game.',409);if(g.players.length>=g.maxPlayers)fail('Game is full.',409);g.players.push({id,name,edge:EDGES[g.players.length],lost:0,eliminated:false});if(g.players.length===g.maxPlayers){g.status='in progress';startRound(g,rng);}}
function assertTurn(g,id){if(!g.players.some(p=>p.id===id))fail('You are not a player in this game.',403);if(g.status!=='in progress')fail('Game is not in progress.',409);if(g.current!==id)fail('It is not your turn.',409);}
function remove(g,p,event){g.pieces=g.pieces.filter(q=>q.id!==p.id);const owner=g.players.find(q=>q.id===p.owner);owner.lost++;event.removed.push({id:p.id,owner:p.owner,type:p.type,x:p.x,y:p.y});}
function resolve(g,p,event){const other=g.pieces.find(q=>q.id!==p.id&&q.x===p.x&&q.y===p.y);if(!other)return;event.combat=true;if(p.type===other.type){remove(g,p,event);remove(g,other,event);}else if(beats[p.type]===other.type)remove(g,other,event);else remove(g,p,event);}
function checkElimination(g,event){for(const p of alive(g)){if(p.lost>=10){p.eliminated=true;event.eliminated.push(p.id);for(const q of piecesOf(g,p.id))event.cleared.push({...q});g.pieces=g.pieces.filter(q=>q.owner!==p.id);}}
 const left=alive(g);if(left.length<=1){g.status='finished';g.winner=left[0]?.id??null;g.current=null;}}
function advance(g,rng){if(g.status!=='in progress')return;do{g.turnIndex++;}while(g.turnIndex<g.order.length&&!alive(g).some(p=>p.id===g.order[g.turnIndex]));if(g.turnIndex>=g.order.length)startRound(g,rng);else{g.current=g.order[g.turnIndex];g.placed=false;}}
function legalMove(g,p,x,y){if(!onBoard(x,y)||!p.canMove)return false;const dx=x-p.x,dy=y-p.y,ax=Math.abs(dx),ay=Math.abs(dy);if(!ax&&!ay)return false;if(dx&&dy&&(ax!==ay||ax>2))return false;const steps=Math.max(ax,ay);for(let i=1;i<steps;i++){const blocker=at(g,p.x+Math.sign(dx)*i,p.y+Math.sign(dy)*i);if(blocker&&blocker.owner!==p.owner)return false;}return true;}
function apply(g,id,action,rng=Math.random){assertTurn(g,id);const event={action:action.action,player:id,round:g.round,removed:[],cleared:[],eliminated:[],combat:false};const player=g.players.find(p=>p.id===id);
 if(action.action==='end'){advance(g,rng);return event;}
 if(action.action==='place'){if(g.placed)fail('You already summoned a monster this turn.');if(!TYPES.includes(action.type))fail('Unknown monster type.');if(!edgeOK(player.edge,action.x,action.y))fail('Summon a monster on your own edge.');const p={id:g.nextPiece++,owner:id,type:action.type,x:action.x,y:action.y,canMove:false};g.placed=true;g.pieces.push(p);event.piece=p.id;event.type=p.type;event.to=[p.x,p.y];resolve(g,p,event);}
 else if(action.action==='move'){const p=g.pieces.find(q=>q.id===action.pieceId);if(!p)fail('Monster not found.');if(p.owner!==id)fail('That monster does not belong to you.',403);if(!legalMove(g,p,action.x,action.y))fail('Illegal move: check distance, blockers and movement availability.');event.piece=p.id;event.type=p.type;event.from=[p.x,p.y];p.x=action.x;p.y=action.y;p.canMove=false;event.to=[p.x,p.y];resolve(g,p,event);}
 else fail('Unknown action.');
 checkElimination(g,event);if(g.status==='in progress'&&(player.eliminated||!piecesOf(g,id).some(p=>p.canMove)))advance(g,rng);return event;
}
return {TYPES,EDGES,beats,onBoard,edgeOK,at,piecesOf,makeGame,join,apply,legalMove};});
