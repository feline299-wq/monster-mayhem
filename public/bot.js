/* Local practice opponent. Never sends moves to the multiplayer API. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine'));else root.ArenaBot=factory(root.Engine);})(globalThis,function(E){
  function choose(g,id,rng=Math.random){
    if(g.status!=='in progress'||g.current!==id)return null;
    const player=g.players.find(p=>p.id===id), foes=g.pieces.filter(p=>p.owner!==id), options=[];
    const score=(type,x,y)=>{const target=E.at(g,x,y);if(target){if(target.owner===id)return -1000;return E.beats[type]===target.type?100:target.type===type?12:-100;}const distance=foes.length?Math.min(...foes.map(p=>Math.abs(p.x-x)+Math.abs(p.y-y))):Math.abs(4.5-x)+Math.abs(4.5-y);return 12-distance;};
    if(!g.placed){for(let y=0;y<10;y++)for(let x=0;x<10;x++)if(E.edgeOK(player.edge,x,y))for(const type of E.TYPES)options.push({action:'place',type,x,y,score:score(type,x,y)+rng()*2+(foes.some(p=>E.beats[type]===p.type)?3:0)});}
    else for(const p of E.piecesOf(g,id))if(p.canMove)for(let y=0;y<10;y++)for(let x=0;x<10;x++)if(E.legalMove(g,p,x,y))options.push({action:'move',pieceId:p.id,x,y,score:score(p.type,x,y)+rng()*2});
    options.sort((a,b)=>b.score-a.score);if(!options.length||options[0].score< -10)return {action:'end'};const {score:unused,...action}=options[0];return action;
  }
  return {choose};
});
