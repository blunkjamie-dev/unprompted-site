/* Original board rules and local opponents. Browser UI and offline tests share these functions. */
const ShelfRules = (() => {
  const pick=(a,rng=Math.random)=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];
  const between=(n,upper)=>n>=0 && n<upper;
  const directions=[[0,1],[1,0],[1,1],[1,-1]];
  const fourNew=()=>({board:Array(42).fill(0),turn:1,outcome:0,line:[],moves:0});
  function fourCols(s){return s.outcome?[]:[3,2,4,1,5,0,6].filter(c=>s.board[c]===0);}
  function fourPlay(s,c){
    if(!Number.isInteger(c)||!fourCols(s).includes(c))return null;
    const board=s.board.slice();let row=5;
    while(board[row*7+c])row--;
    board[row*7+c]=s.turn;
    let line=[];
    for(const [dy,dx] of directions){
      const positions=[row*7+c];
      for(const d of [-1,1]){
        for(let r=row+d*dy,x=c+d*dx;between(r,6)&&between(x,7)&&board[r*7+x]===s.turn;r+=d*dy,x+=d*dx)positions.push(r*7+x);
      }
      if(positions.length>=4){line=positions;break;}
    }
    return {board,turn:-s.turn,moves:s.moves+1,line,outcome:line.length?s.turn:s.moves===41?2:0};
  }
  function fourValue(s,side){
    let val=0;
    for(let r=0;r<6;r++)for(let c=0;c<7;c++)for(const [dy,dx] of directions){
      if(!between(r+3*dy,6)||!between(c+3*dx,7))continue;
      let us=0,them=0;
      for(let i=0;i<4;i++){
        const piece=s.board[(r+i*dy)*7+c+i*dx];us+=piece===side;them+=piece===-side;
      }
      if(!them)val+=[0,1,6,65,999][us];
      if(!us)val-=[0,1,6,65,999][them];
    }
    for(let i=3;i<42;i+=7)val+=s.board[i]*side*2;
    return val;
  }

  const ckDirs=(piece)=>Math.abs(piece)===2?[[-1,-1],[-1,1],[1,-1],[1,1]]:[[-Math.sign(piece),-1],[-Math.sign(piece),1]];
  const at=(r,c)=>between(r,8)&&between(c,8)?r*8+c:-1;
  function ckNew(){
    const board=Array.from({length:64},(_,i)=>{
      const r=Math.floor(i/8),c=i%8;return (r+c)%2!==1?0:r<=2?-1:r>=5?1:0;
    });
    return {board,turn:1,outcome:0,moves:0,quiet:0,seen:{[board.join(',')+';1']:1}};
  }
  function ckMoves(board,side){
    const captures=[],steps=[];
    function jumps(b,i,path,taken){
      const piece=b[i],r=Math.floor(i/8),c=i%8;let found=false;
      for(const [dr,dc] of ckDirs(piece)){
        const mid=at(r+dr,c+dc),dst=at(r+dr*2,c+dc*2);
        if(mid<0||dst<0||b[dst]||Math.sign(b[mid])!==-side)continue;
        found=true;const next=b.slice();next[i]=next[mid]=0;next[dst]=piece;
        const pp=path.concat(dst),tt=taken.concat(mid);
        if(Math.abs(piece)===1 && (dst<8||dst>=56))captures.push({path:pp,taken:tt});
        else jumps(next,dst,pp,tt);
      }
      if(!found&&taken.length)captures.push({path,taken});
    }
    for(let i=0;i<64;i++){
      if(Math.sign(board[i])!==side)continue;
      jumps(board,i,[i],[]);
      const r=Math.floor(i/8),c=i%8;
      for(const [dr,dc] of ckDirs(board[i])){
        const dst=at(r+dr,c+dc);if(dst>=0&&!board[dst])steps.push({path:[i,dst],taken:[]});
      }
    }
    return captures.length?captures:steps;
  }
  function ckApply(s,m){
    const board=s.board.slice(),start=m.path[0],dst=m.path.at(-1),piece=board[start];
    board[start]=0;m.taken.forEach(i=>board[i]=0);
    const crown=Math.abs(piece)===1 && (dst<8||dst>=56);
    board[dst]=crown?2*s.turn:piece;
    const turn=-s.turn,key=board.join(',')+';'+turn;
    const seen=m.taken.length||crown?{}:{...s.seen};seen[key]=(seen[key]||0)+1;
    const quiet=m.taken.length||crown?0:s.quiet+1;
    const outcome=!ckMoves(board,turn).length?s.turn:quiet>=80||seen[key]>=3?2:0;
    return {board,turn,outcome,quiet,seen,moves:s.moves+1};
  }
  function ckPlay(s,path){
    if(s.outcome||!Array.isArray(path))return null;
    const m=ckMoves(s.board,s.turn).find(x=>String(x.path)===String(path));
    return m?ckApply(s,m):null;
  }
  function ckValue(s,side){
    let v=0;
    s.board.forEach((p,i)=>{
      if(!p)return;
      const r=Math.floor(i/8),c=i%8,sg=Math.sign(p),advance=sg===1?7-r:r;
      v+=sg*(Math.abs(p)===2?166:100+advance*4);
      if(r>=2&&r<=5&&c>=2&&c<=5)v+=sg*5;
    });
    return v*side;
  }
  function searchMove(s,level,moves,apply,value,depth,rng){
    const choices=moves(s);if(!choices.length)return null;
    if(level===0)return pick(choices,rng);
    function score(node,d,lo,hi){
      if(node.outcome)return node.outcome===2?0:node.outcome*s.turn*(100000+d);
      if(!d)return value(node,s.turn);
      const maximize=node.turn===s.turn;let v=maximize?-Infinity:Infinity;
      for(const move of moves(node)){
        const n=score(apply(node,move),d-1,lo,hi);v=maximize?Math.max(v,n):Math.min(v,n);
        if(maximize)lo=Math.max(lo,v);else hi=Math.min(hi,v);
        if(lo>=hi)break;
      }
      return v;
    }
    let best=-Infinity,selected=null;
    for(const m of choices){
      const n=score(apply(s,m),depth-1,best,Infinity);
      if(n>best){best=n;selected=m;}
    }
    return selected;
  }
  const fourAI=(s,level,rng)=>searchMove(s,level,fourCols,fourPlay,fourValue,level===2?5:2,rng);
  const ckAI=(s,level,rng)=>searchMove(s,level,n=>n.outcome?[]:ckMoves(n.board,n.turn),ckApply,ckValue,level===2?4:2,rng);

  const lengths=[5,4,3,3,2],names=['Carrier','Battleship','Cruiser','Submarine','Patrol boat'];
  function footprint(start,size,vertical){
    if(!Number.isInteger(start)||!between(start,100))return null;
    const r=Math.floor(start/10),c=start%10;
    if(!between(r+(vertical?size-1:0),10)||!between(c+(vertical?0:size-1),10))return null;
    return Array.from({length:size},(_,i)=>start+i*(vertical?10:1));
  }
  function place(fleet,ship,start,vertical){
    if(!Number.isInteger(ship)||!between(ship,lengths.length))return null;
    const cells=footprint(start,lengths[ship],vertical);
    if(!cells||fleet.some((other,i)=>i!==ship&&other?.some(c=>cells.includes(c))))return null;
    return fleet.map((f,i)=>i===ship?cells:f);
  }
  function fleetRandom(rng=Math.random){
    let fleet=lengths.map(()=>null);
    for(let ship=0;ship<lengths.length;ship++){
      const candidates=[];
      for(let i=0;i<100;i++)for(const vertical of [false,true]){
        const option=place(fleet,ship,i,vertical);if(option)candidates.push(option);
      }
      if(!candidates.length)return fleetRandom(rng);
      fleet=pick(candidates,rng);
    }
    return fleet;
  }
  const emptyWater=()=>Array(100).fill(0); // 0 unknown, 1 miss, 2 hit, 3 sunk
  function fire(water,fleet,cell){
    if(!Number.isInteger(cell)||!between(cell,100)||water[cell])return null;
    const shot=water.slice(),idx=fleet.findIndex(f=>f.includes(cell));
    shot[cell]=idx<0?1:2;
    const sunk=idx>=0&&fleet[idx].every(i=>shot[i]>=2);
    if(sunk)fleet[idx].forEach(i=>shot[i]=3);
    return {water:shot,hit:idx>=0,sunk:sunk?idx:null,won:shot.filter(x=>x===3).length===17};
  }
  // Deliberately receives only information printed on the targeting grid.
  function aim(water,remaining,level,rng=Math.random){
    const open=water.map((v,i)=>v===0?i:-1).filter(i=>i>=0);
    if(!open.length)return null;if(level===0)return pick(open,rng);
    const scores=Array(100).fill(0);
    for(const size of remaining)for(let i=0;i<100;i++)for(const vert of [false,true]){
      const cells=footprint(i,size,vert);
      if(!cells||cells.some(c=>water[c]===1||water[c]===3))continue;
      const hits=cells.filter(c=>water[c]===2).length;
      for(const c of cells)if(!water[c])scores[c]+=hits?160*hits*hits:level===2?1:0;
    }
    const best=Math.max(...open.map(i=>scores[i]));return pick(open.filter(i=>scores[i]===best),rng);
  }
  return {fourNew,fourCols,fourPlay,fourAI,ckNew,ckMoves,ckPlay,ckAI,lengths,names,footprint,place,fleetRandom,emptyWater,fire,aim};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ShelfRules;
