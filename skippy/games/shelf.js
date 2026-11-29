'use strict';
(() => {
  const R=ShelfRules,$=s=>document.querySelector(s),levels=['Easygoing','Tactical','Sharp'];
  const names={four:'Connect Four',checkers:'Checkers',ships:'Battleship',chess:'Chess'};
  const themes={four:['Drop & connect','Four in a line','#91c0af'],checkers:['Jump & capture','English draughts','#e7ae8b'],
    ships:['Plot & pinpoint','Hidden fleets','#9bbec7'],chess:['Plan & protect','The original','#c8b5d4']};
  const instructions={
    four:'Choose a column to drop a gold disc. Connect four across, up, or diagonally before Skippy’s lavender diamonds. A full board without a line is a draw.',
    checkers:'Gold moves first, diagonally toward the top. Choose a piece, then a dotted square. Jumps are compulsory. Continue a multiple jump with the same piece. Crowning ends the turn. Kings can move and jump both ways. Win by leaving Skippy without a legal move. Three repetitions of a position or 80 half-moves without a capture or crowning make a draw.',
    ships:'Your five ships may touch, but cannot overlap. Use the arranged fleet, shuffle it, or pick a ship and direction, then select its starting square. After launch, fire once per turn. A hit gives no extra shot. Both sides see misses, hits, and every square of a sunk ship. Sink all five enemy ships to win.'
  };
  const games={},scores={};let active='',timer=0,ask=null,store=true,ownExpanded=false;
  const storageKey='ub-skippy-shelf-v1';
  try{
    const raw=JSON.parse(localStorage.getItem(storageKey)||'{}');
    for(const g of ['four','checkers','ships'])for(let l=0;l<3;l++){
      const v=raw?.[g+l];if(Array.isArray(v)&&v.length===3&&v.every(x=>Number.isSafeInteger(x)&&x>=0))scores[g+l]=v;
    }
    localStorage.setItem(storageKey,JSON.stringify(scores));
  }catch{store=false;}
  function button(label,cls='',cb=null){
    const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;
    if(cb)b.addEventListener('click',cb);return b;
  }
  function el(tag,cls='',txt=''){const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e;}
  const coord=i=>String.fromCharCode(65+Math.floor(i/10))+(i%10+1);
  const ckpos=i=>'abcdefgh'[i%8]+(8-Math.floor(i/8));
  function boxes(){
    for(const id of Object.keys(names)){
      const [type,foot,color]=themes[id],a=el('a','box');a.href=id==='chess'?'/skippy/chess/':'#'+id;
      a.style.setProperty('--box',color);
      const head=el('div','box-inner');head.append(el('p','box-type',type),el('h2','',names[id]));
      const art=el('div','art'),mini=el('div','mini-'+({four:'four',checkers:'check',ships:'sea',chess:'chess'}[id]));art.setAttribute('aria-hidden','true');
      if(id==='four')for(let i=0;i<42;i++){const r=Math.floor(i/7),c=i%7;mini.append(el('i',r>4||r>2&&c>1&&c<5||r===2&&c===4?(r+c)%3?'sun':'hot':''));}
      if(id==='checkers')mini.append(el('i'),el('i'),el('i'));
      if(id==='chess')mini.append(el('b','','♞'));
      art.append(mini);const f=el('span','box-foot',foot);f.append(el('b','','↗'));a.append(head,art,f);$('#boxes').append(a);
    }
  }
  function fresh(id,level){
    const base={level,reported:false,event:'',cursor:0};
    if(id==='four')return {...base,state:R.fourNew(),cursor:3};
    if(id==='checkers')return {...base,state:R.ckNew(),path:[],cursor:40};
    const us=R.fleetRandom();
    return {...base,state:{turn:1,outcome:0,moves:0},setup:true,ship:0,vertical:us[0][1]-us[0][0]===10,
      us,them:null,ours:R.emptyWater(),enemy:R.emptyWater(),unsunk:R.lengths.slice(),revealed:[]};
  }
  function report(g){
    const result=g.state.outcome;if(!result||g.reported)return;
    g.reported=true;const key=active+g.level,rec=scores[key]||[0,0,0];
    rec[result===1?0:result===-1?1:2]++;scores[key]=rec;
    if(store)try{localStorage.setItem(storageKey,JSON.stringify(scores));}catch{store=false;}
  }
  function record(g){
    const [w,l,d]=scores[active+g.level]||[0,0,0];
    $('#record').textContent=w+(w===1?' win':' wins')+' · '+l+(l===1?' loss':' losses')+(active==='ships'?'':' · '+d+(d===1?' draw':' draws'));
    $('#persistence').textContent=store?'On this device · '+levels[g.level]:'This visit only · saving unavailable';
  }
  function status(g){
    if(g.state.outcome)return g.state.outcome===2?'It’s a draw.':g.state.outcome===1?'You won!':'Skippy won this round.';
    if(active==='ships'&&g.setup)return 'Place your ships or launch the ready fleet.';
    if(g.state.turn===-1)return 'Skippy is choosing a move…';
    if(active==='checkers'){
      if(g.path.length>1)return 'Continue the jump with this piece.';
      if(g.path.length)return 'Choose a dotted landing square.';
      return R.ckMoves(g.state.board,1)[0]?.taken.length?'A jump is available. You must capture.':'Your move. Choose a gold piece.';
    }
    return active==='four'?'Your move. Drop a gold disc.':'Your shot. Choose open water.';
  }
  function grid(cells,cols,cls,label,g){
    const group=el('div','board '+cls);group.setAttribute('role','group');group.setAttribute('aria-label',label);
    const focusIndex=Math.min(g.cursor,cells.length-1);
    cells.forEach((b,i)=>{
      b.tabIndex=i===focusIndex?0:-1;b.dataset.pos=i;
      b.addEventListener('focus',()=>{g.cursor=i;for(const other of cells)other.tabIndex=other===b?0:-1;});
      b.addEventListener('keydown',e=>{
        let next=i;
        if(e.key==='ArrowLeft'&&i%cols>0)next--;
        else if(e.key==='ArrowRight'&&i%cols<cols-1&&i+1<cells.length)next++;
        else if(e.key==='ArrowUp'&&i-cols>=0)next-=cols;
        else if(e.key==='ArrowDown'&&i+cols<cells.length)next+=cols;
        else if(e.key==='Home')next=i-i%cols;
        else if(e.key==='End')next=Math.min(i-i%cols+cols-1,cells.length-1);
        else if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
        e.preventDefault();cells[next].focus();
      });group.append(b);
    });return group;
  }
  function can(g){return !ask&&!g.state.outcome&&g.state.turn===1;}
  function four(g){
    const s=g.state,cols=Array.from({length:7},(_,c)=>{
      const b=button('','disc-col',()=>{if(!can(g))return;const nxt=R.fourPlay(s,c);if(nxt){g.state=nxt;g.event='You dropped in column '+(c+1)+'.';draw();}});
      b.setAttribute('aria-disabled',String(!can(g)||!!s.board[c]));
      const contents=[];
      for(let r=0;r<6;r++){
        const i=r*7+c,v=s.board[i];contents.push(v===1?'gold':v===-1?'lavender':'empty');
        const disk=el('span','disc '+(v===1?'p':v===-1?'n':'')+(s.line.includes(i)?' win':''));b.append(disk);
      }
      b.append(el('span','col-num',String(c+1)));b.setAttribute('aria-label','Column '+(c+1)+', bottom to top: '+contents.reverse().join(', '));return b;
    });
    return grid(cols,7,'fourboard','Drop a disc into a column',g);
  }
  function checkers(g){
    const s=g.state,legal=R.ckMoves(s.board,1);
    const matching=legal.filter(m=>g.path.every((c,i)=>m.path[i]===c));
    const board=s.board.slice();if(g.path.length>1){
      const piece=board[g.path[0]];board[g.path[0]]=0;matching[0].taken.slice(0,g.path.length-1).forEach(i=>board[i]=0);board[g.path.at(-1)]=piece;
    }
    const mids=new Set(can(g)&&g.path.length?matching.map(m=>m.path[g.path.length]):[]);
    const from=new Set(can(g)&&g.path.length<2?legal.map(m=>m.path[0]):[]);
    const cells=board.map((p,i)=>{
      const dark=(Math.floor(i/8)+i%8)%2===1,b=button('',dark?'dark':'');
      if(mids.has(i))b.classList.add('dest');if(from.has(i))b.classList.add('available');if(g.path.at(-1)===i)b.classList.add('from');
      if(p){const disc=el('span','piece '+(p>0?'p':'n')+(Math.abs(p)===2?' king':''));b.append(disc);}
      const enabled=mids.has(i)||from.has(i);
      b.setAttribute('aria-disabled',String(!enabled));
      const name=!p?'empty':(p>0?'your ':'Skippy’s ')+(Math.abs(p)===2?'king':'piece');
      b.setAttribute('aria-label',ckpos(i)+', '+name+(mids.has(i)?', legal landing square':from.has(i)?', can move':''));
      b.onclick=()=>{
        if(!enabled||!can(g))return;
        if(mids.has(i)){
          const path=g.path.concat(i),finished=R.ckPlay(s,path);
          if(finished){g.state=finished;g.path=[];g.event='You moved '+path.map(ckpos).join(' → ')+'.';}
          else g.path=path;
        }else g.path=g.path.length===1&&g.path[0]===i?[]:[i];
        draw();
      };return b;
    });
    const wrap=el('div','ck-wrap'),top=el('div','ck-top'),left=el('div','ck-left');
    for(let i=0;i<8;i++){top.append(el('span','',String.fromCharCode(97+i)));left.append(el('span','',String(8-i)));}
    top.setAttribute('aria-hidden','true');left.setAttribute('aria-hidden','true');wrap.append(top,left,grid(cells,8,'checkerboard','Checkers board, gold starts at the bottom',g));return wrap;
  }
  const removeOne=(arr,v)=>{const next=arr.slice(),i=next.indexOf(v);if(i>=0)next.splice(i,1);return next;};
  function shoot(g,i,human){
    if(g.setup||g.state.outcome||g.state.turn!==(human?1:-1))return false;
    const key=human?'enemy':'ours',result=R.fire(g[key],human?g.them:g.us,i);if(!result)return false;
    g[key]=result.water;
    if(human&&result.sunk!==null){
      const cells=g.them[result.sunk];
      if(cells.every(c=>result.water[c]===3))g.revealed.push({type:result.sunk,cells:cells.slice()});
    }
    if(!human&&result.sunk!==null)g.unsunk=removeOne(g.unsunk,R.lengths[result.sunk]);
    const info=(human?'You fired':'Skippy fired')+' at '+coord(i)+(result.sunk!==null?' and sank the '+R.names[result.sunk].toLowerCase()+'.':result.hit?' and hit.':' and missed.');
    if(human){g.lastShot=info;g.event=info;}else g.event=(g.lastShot||'')+' '+info;
    g.state={moves:g.state.moves+1,turn:human?-1:1,outcome:result.won?(human?1:-1):0};return true;
  }
  // All five forms are original, overhead tabletop pieces. Their bow occupies the first square.
  const models=[
    `<path class="hull" d="M3 20 16 5 140 5 152 9 190 9 197 14 197 28 190 34 144 34 135 38 119 37 110 33 19 33Z"/>
    <path class="deck" d="M12 20 25 9 139 9 149 13 187 13 191 16 191 26 180 30 24 29Z"/>
    <path class="trim" d="M27 21 178 18M29 25 179 22"/><path class="stripe" d="M31 14h57m-57 3h57"/>
    <path class="bridge" d="M111 27h36l6 4-5 3h-39Z"/><path class="glint" d="M117 29h17"/>`,
    `<path class="hull" d="M3 20Q15 8 42 6L121 6Q142 8 156 14V26Q142 32 122 34H40Q16 31 3 20Z"/>
    <path class="deck" d="M13 20Q29 10 49 10H117Q137 11 148 16V24Q134 29 115 30H45Q27 28 13 20Z"/>
    <path class="bridge" d="m54 15 12-5h24l10 7-5 10H61l-8-5Z"/><path class="glint" d="M64 15h17m-19 5h9"/>
    <circle class="fitting" cx="34" cy="20" r="6"/><circle class="fitting" cx="122" cy="20" r="7"/>
    <path class="stripe" d="M31 18h6m80 0h9"/>`,
    `<path class="hull" d="M3 20Q19 6 45 7L92 9 115 14 117 25 108 29 50 33Q21 33 3 20Z"/>
    <path class="deck" d="M13 20Q27 12 45 12L90 13 108 17 109 23 88 27 49 28Q29 28 13 20Z"/>
    <path class="bridge" d="m29 18 10-5h14l7 5-2 8H37l-8-4Z"/>
    <circle class="fitting" cx="68" cy="20" r="5"/><circle class="fitting" cx="83" cy="20" r="5"/>
    <path class="glint" d="M35 18h13m46 2h11"/>`,
    `<path class="hull" d="M4 20Q10 8 37 9L83 10 99 14 108 6 110 16 117 17 117 23 110 24 108 34 99 26 82 30 36 31Q11 31 4 20Z"/>
    <path class="deck" d="M12 20Q20 14 37 14H78L96 20 78 26H37Q19 25 12 20Z"/>
    <path class="bridge" d="M44 17q5-5 17-4l10 4v6l-11 3H48l-6-4Z"/>
    <path class="glint" d="M49 17h12m-37 3h10"/><circle class="fitting" cx="81" cy="20" r="3"/>`,
    `<path class="hull" d="M3 20Q14 6 32 6L70 10V15L77 16V24L70 25V30L32 34Q14 33 3 20Z"/>
    <path class="deck" d="M13 20Q21 12 33 11L64 14V26L33 29Q21 28 13 20Z"/>
    <path class="bridge" d="m27 16 12-4 12 3v10l-12 3-12-4Z"/>
    <path class="glint" d="m30 17 8-2m17 3h8m-8 4h8"/>`
  ];
  function model(type,cells,selected,sunk){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),g=document.createElementNS(ns,'g');
    const length=cells.length*40,vertical=cells[1]-cells[0]===10,first=cells[0];
    svg.setAttribute('class','fleet-piece vessel-'+type+(selected?' chosen':'')+(sunk?' wreck':''));
    svg.setAttribute('data-type',R.names[type]);svg.setAttribute('data-axis',vertical?'vertical':'horizontal');
    svg.setAttribute('viewBox',vertical?'0 0 40 '+length:'0 0 '+length+' 40');
    svg.setAttribute('preserveAspectRatio','none');
    svg.style.left=(first%10*10)+'%';svg.style.top=(Math.floor(first/10)*10)+'%';
    svg.style.width=(vertical?1:cells.length)*10+'%';svg.style.height=(vertical?cells.length:1)*10+'%';
    if(vertical)g.setAttribute('transform','translate(40 0) rotate(90)');
    g.innerHTML=models[type];svg.append(g);return svg;
  }
  function fleetLayer(pieces,values,selection){
    const layer=el('div','fleet-layer');layer.setAttribute('aria-hidden','true');
    for(const {type,cells} of pieces)layer.append(model(type,cells,type===selection,cells.every(i=>values[i]===3)));
    values.forEach((v,i)=>{
      if(!v)return;
      const mark=el('span','shot-pin pin-'+v,['','•','×','◆'][v]);
      mark.style.left=(i%10*10)+'%';mark.style.top=(Math.floor(i/10)*10)+'%';layer.append(mark);
    });
    return layer;
  }
  function water(g,own,editable){
    const values=own?g.ours:g.enemy,cells=values.map((value,i)=>{
      const boat=own?g.us.findIndex(s=>s.includes(i)):-1;
      const styles=[boat>=0?'boat':'','miss','hit','sunk'];
      const name=coord(i)+', '+(['untried','miss','hit','sunk'][value])+(boat>=0?', your '+R.names[boat]:'');
      if(own&&!editable){const cell=el('span','sea-cell '+styles[value]);cell.title=name;cell.setAttribute('aria-label',name);return cell;}
      const b=button('',styles[value]+(editable&&boat===g.ship?' selected-ship':''));b.setAttribute('aria-label',name);b.setAttribute('aria-disabled',String(!can(g)||(!editable&&value!==0)));
      b.onclick=()=>{
        if(!can(g))return;
        if(editable){
          const n=R.place(g.us,g.ship,i,g.vertical);
          if(n){g.us=n;g.event=R.names[g.ship]+' starts at '+coord(i)+'.';}
          else g.event='That ship would overlap another or extend beyond the board.';
        }else shoot(g,i,true);
        draw();
      };return b;
    });
    const matrix=own&&!editable?el('div','board ocean'):grid(cells,10,'ocean',editable?'Position your fleet':'Enemy targeting grid',g);
    if(own&&!editable)matrix.append(...cells);
    const wrap=el('div','ocean-wrap'),axis=el('div','axis-top'),left=el('div','axis-left');
    for(let i=0;i<10;i++){axis.append(el('span','',String(i+1)));left.append(el('span','',String.fromCharCode(65+i)));}
    const pieces=own?g.us.map((cells,type)=>({type,cells})):g.revealed;
    axis.setAttribute('aria-hidden','true');left.setAttribute('aria-hidden','true');wrap.append(axis,left,matrix,fleetLayer(pieces,values,editable?g.ship:null));return wrap;
  }
  function ships(g){
    const section=el('div','waters');
    if(g.setup){
      const tools=el('div','ship-tools'),select=el('select');select.setAttribute('aria-label','Ship to position');
      R.names.forEach((n,i)=>{const o=el('option','',n+' · '+R.lengths[i]);o.value=i;select.append(o);});select.value=g.ship;
      select.onchange=()=>{g.ship=Number(select.value);g.vertical=g.us[g.ship][1]-g.us[g.ship][0]===10;draw();$('#surface select').focus();};
      const orient=button('↻ Rotate','rotate',()=>{
        g.vertical=!g.vertical;
        const updated=R.place(g.us,g.ship,g.us[g.ship][0],g.vertical),axis=g.vertical?'vertically':'horizontally';
        if(updated){g.us=updated;g.event=R.names[g.ship]+' is now placed '+axis+'.';}
        else g.event='No room to rotate here. Choose a new starting square to place the '+R.names[g.ship].toLowerCase()+' '+axis+'.';
        draw();$('#surface .rotate').focus();
      });
      orient.title='Rotate '+R.names[g.ship];
      const mix=button('Shuffle','shuffle',()=>{g.us=R.fleetRandom();g.vertical=g.us[g.ship][1]-g.us[g.ship][0]===10;g.event='A fresh fleet arrangement is ready.';draw();$('#surface .shuffle').focus({preventScroll:true});});
      const launch=button('Launch fleet','launch',()=>{g.setup=false;g.them=R.fleetRandom();ownExpanded=true;g.event='Both fleets are in position.';g.cursor=0;draw();$('#surface [tabindex="0"]')?.focus();});
      tools.append(select,orient,mix,launch);section.append(tools,water(g,true,true));
    }else{
      section.append(water(g,false,false),el('p','fleet-legend','· Miss   × Hit   ◆ Sunk'));
      const own=el('details','own-summary');own.open=ownExpanded;own.append(el('summary','','Your fleet · '+g.ours.filter(n=>n>=2).length+' of 17 segments hit'),water(g,true,false));
      own.addEventListener('toggle',()=>{if(own.isConnected)ownExpanded=own.open;});section.append(own);
    }
    return section;
  }
  function schedule(g){
    clearTimeout(timer);if(ask||g.state.turn!==-1||g.state.outcome)return;
    const id=active;timer=setTimeout(()=>{
      if(active!==id||ask||games[id]!==g||g.state.turn!==-1||g.state.outcome)return;
      if(id==='four'){
        const c=R.fourAI(g.state,g.level);g.state=R.fourPlay(g.state,c);g.event='Skippy dropped in column '+(c+1)+'.';
      }else if(id==='checkers'){
        const m=R.ckAI(g.state,g.level);g.state=R.ckPlay(g.state,m.path);g.event='Skippy moved '+m.path.map(ckpos).join(' → ')+'.';
      }else{const i=R.aim(g.ours,g.unsunk,g.level);shoot(g,i,false);}
      draw();
    },280);
  }
  function draw(){
    const g=games[active];if(!g)return;
    const boardFocus=$('#surface').contains(document.activeElement)&&document.activeElement.dataset.pos!==undefined;
    report(g);record(g);$('#name').textContent=names[active];$('#kicker').textContent=themes[active][0];$('#skill').value=g.level;
    $('#matlabel').textContent=active==='ships'?(g.setup?'Your shipyard':'Enemy waters'):active==='four'?'Drop board':'Checkerboard';
    $('#sidelabel').textContent=active==='ships'?(g.setup?'Set your fleet':'One shot per turn'):'You · gold';
    $('#status').textContent=status(g);$('#event').textContent=g.event;$('#instructions').textContent=instructions[active];
    $('#surface').replaceChildren(active==='four'?four(g):active==='checkers'?checkers(g):ships(g));
    if(boardFocus)$('#surface [tabindex="0"]')?.focus({preventScroll:true});
    $('#confirm').hidden=!ask;
    if(ask)$('#confirmtext').textContent='Start a new '+levels[ask.level].toLowerCase()+' game? This unfinished round will be set aside.';
    schedule(g);
  }
  function restart(level,force=false){
    const g=games[active];
    if(!force&&!g.state.outcome&&(g.state.moves>0||active==='ships'&&!g.setup)){
      ask={level};clearTimeout(timer);draw();$('#keep').focus();return;
    }
    games[active]=fresh(active,level);ask=null;ownExpanded=false;draw();$('#name').focus({preventScroll:true});
  }
  function route(){
    clearTimeout(timer);ask=null;active=location.hash.slice(1);
    if(!['four','checkers','ships'].includes(active))active='';
    $('#home').hidden=!!active;$('#game').hidden=!active;
    if(active){games[active]??=fresh(active,1);$('#how').open=false;draw();$('#name').focus({preventScroll:true});}
    document.title=active?names[active]+' · Skippy’s game shelf':'Skippy’s game shelf';window.scrollTo(0,0);
  }
  $('#restart').onclick=()=>restart(games[active].level);
  $('#skill').onchange=e=>{
    const level=Number(e.target.value),g=games[active];
    if(active==='ships'&&g.setup){g.level=level;draw();return;}
    restart(level);
  };
  $('#keep').onclick=()=>{ask=null;draw();$('#restart').focus();};
  $('#startover').onclick=()=>restart(ask.level,true);
  $('.skip').onclick=e=>{e.preventDefault();$('#main').focus();};
  boxes();window.addEventListener('hashchange',route);route();
})();
