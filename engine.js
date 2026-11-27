/* Coordinate-based falling-block engine. No DOM or timing dependencies. */
(function (root) {
  'use strict';
  const COLS=10, ROWS=20;
  const SHAPES={I:[[-1,0],[0,0],[1,0],[2,0]], J:[[-1,-1],[-1,0],[0,0],[1,0]], L:[[1,-1],[-1,0],[0,0],[1,0]], O:[[0,-1],[1,-1],[0,0],[1,0]], S:[[0,-1],[1,-1],[-1,0],[0,0]], T:[[0,-1],[-1,0],[0,0],[1,0]], Z:[[-1,-1],[0,-1],[0,0],[1,0]]};
  const emptyRow=()=>Array(COLS).fill(null);
  const emptyBoard=()=>Array.from({length:ROWS},emptyRow);
  const absolute=(piece)=>piece.cells.map(([x,y])=>[x+piece.x,y+piece.y]);
  const fits=(board,piece)=>absolute(piece).every(([x,y])=>x>=0&&x<COLS&&y<ROWS&&(y<0||board[y][x]===null));
  const rotated=(cells,dir=1)=>cells.map(([x,y])=>dir===1?[-y,x]:[y,-x]);
  const landing=(board,piece)=>{let p={...piece};while(fits(board,{...p,y:p.y+1}))p.y++;return p;};
  const clearRows=(board)=>{const rest=board.filter(row=>row.some(c=>c===null));const count=ROWS-rest.length;return {board:[...Array.from({length:count},emptyRow),...rest],count};};
  const spawn=(type)=>({type,cells:SHAPES[type].map(c=>[...c]),x:4,y:1});
  function bag(random=Math.random){const items=Object.keys(SHAPES);for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}return items;}
  class Game {
    constructor(random=Math.random){this.random=random;this.reset();}
    reset(){this.serial=0;this.board=emptyBoard();this.queue=[];this.score=0;this.lines=0;this.level=1;this.held=null;this.canHold=true;this.over=false;this.lastClear=0;this.refill();this.next();}
    refill(){while(this.queue.length<7)this.queue.push(...bag(this.random));}
    next(){this.serial++;this.active=spawn(this.queue.shift());this.refill();this.canHold=true;if(!fits(this.board,this.active))this.over=true;}
    move(dx,dy=0){if(this.over)return false;const p={...this.active,x:this.active.x+dx,y:this.active.y+dy};if(!fits(this.board,p))return false;this.active=p;return true;}
    rotate(dir=1){if(this.over)return false;if(this.active.type==='O')return true;const cells=rotated(this.active.cells,dir); // simple kicks, not official SRS
      for(const [dx,dy] of [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[-1,-1],[1,-1],[0,-2]]){const p={...this.active,cells,x:this.active.x+dx,y:this.active.y+dy};if(fits(this.board,p)){this.active=p;return true;}}return false;}
    ghost(){return landing(this.board,this.active);}
    grounded(){return !fits(this.board,{...this.active,y:this.active.y+1});}
    softDrop(){if(this.move(0,1)){this.score++;return true;}return false;}
    hardDrop(){if(this.over)return;const p=this.ghost();this.score+=2*(p.y-this.active.y);this.active=p;this.lock();}
    hold(){if(this.over||!this.canHold)return false;const old=this.active.type;if(this.held===null){this.next();}else{this.serial++;this.active=spawn(this.held);if(!fits(this.board,this.active))this.over=true;}this.held=old;this.canHold=false;return true;}
    lock(){if(this.over)return;const cells=absolute(this.active);if(cells.some(([x,y])=>y<0)||!fits(this.board,this.active)){this.over=true;return;}
      const board=this.board.map(row=>row.slice());for(const [x,y] of cells)board[y][x]=this.active.type;
      const cleared=clearRows(board);this.board=cleared.board;this.lastClear=cleared.count;this.score+=([0,100,300,500,800][cleared.count]||0)*this.level;this.lines+=cleared.count;this.level=1+Math.floor(this.lines/10);this.next();}
    interval(){return Math.max(65,Math.round(850*Math.pow(.8,this.level-1)));}
  }
  const api={COLS,ROWS,SHAPES,emptyBoard,absolute,fits,rotated,landing,clearRows,spawn,bag,Game};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BlockEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
