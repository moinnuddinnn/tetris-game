const assert=require('node:assert/strict');
const {Game,SHAPES,emptyBoard,absolute,fits,rotated,clearRows,spawn,bag}=require('./engine');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('seven unique tetrominoes, four blocks each',()=>{assert.equal(Object.keys(SHAPES).length,7);for(const p of Object.values(SHAPES))assert.equal(new Set(p.map(String)).size,4);});
test('four rotations restore coordinates',()=>{for(const p of Object.values(SHAPES)){let q=p;for(let i=0;i<4;i++)q=rotated(q);assert.deepEqual(q,p);}});
test('bag contains every type once',()=>{for(let i=0;i<100;i++)assert.equal(new Set(bag()).size,7);});
test('walls, floor and stack collision',()=>{const b=emptyBoard(),p=spawn('T');assert(fits(b,p));assert(!fits(b,{...p,x:0}));assert(!fits(b,{...p,y:20}));b[1][4]='I';assert(!fits(b,p));});
test('ghost lands above floor and does not mutate piece',()=>{const g=new Game();const before=JSON.stringify(g.active),p=g.ghost();assert(fits(g.board,p));assert(!fits(g.board,{...p,y:p.y+1}));assert.equal(JSON.stringify(g.active),before);});
test('hard drop locks four cells and spawns',()=>{const g=new Game();const prev=g.serial;g.hardDrop();assert.equal(g.board.flat().filter(Boolean).length,4);assert.equal(g.serial,prev+1);assert(g.score>0);});
test('nonadjacent row clears preserve ordering',()=>{const b=emptyBoard();b[17].fill('T');b[19].fill('I');b[18][0]='L';const c=clearRows(b);assert.equal(c.count,2);assert.equal(c.board[19][0],'L');assert.equal(c.board.length,20);});
test('four-row clear scores and advances level',()=>{const g=new Game();g.lines=8;for(let y=16;y<20;y++)for(let x=0;x<10;x++)if(x!==4)g.board[y][x]='J';g.active={type:'I',cells:[[0,-1],[0,0],[0,1],[0,2]],x:4,y:17};g.lock();assert.equal(g.lines,12);assert.equal(g.level,2);assert.equal(g.score,800);assert.equal(g.board.flat().filter(Boolean).length,0);});
test('hold once per piece, resets orientation and position',()=>{const g=new Game();const type=g.active.type;assert(g.hold());assert.equal(g.held,type);assert(!g.hold());g.hardDrop();assert(g.hold());assert.deepEqual(g.active,spawn(type));});
test('O rotation is stable; wall kicks permit legal rotation',()=>{const g=new Game();g.active=spawn('O');const before=JSON.stringify(g.active);g.rotate();assert.equal(JSON.stringify(g.active),before);g.active={...spawn('I'),cells:rotated(SHAPES.I),x:0,y:5};assert(g.rotate());assert(fits(g.board,g.active));});
test('spawn collision triggers game over and reset recovers',()=>{const g=new Game();g.board[0].fill('L');g.board[1].fill('L');g.next();assert(g.over);g.reset();assert(!g.over);assert.equal(g.score,0);});
test('soft drop scores one; gravity moves without score',()=>{const g=new Game();assert(g.softDrop());assert.equal(g.score,1);assert(g.move(0,1));assert.equal(g.score,1);});
test('random play preserves legal active piece and board dimensions',()=>{for(let i=0;i<25;i++){const g=new Game();for(let j=0;j<100&&!g.over;j++){for(let k=0;k<Math.floor(Math.random()*5);k++)g.move(Math.random()<.5?-1:1);g.rotate();g.hardDrop();assert.equal(g.board.length,20);assert(g.board.every(r=>r.length===10));if(!g.over)assert(fits(g.board,g.active));}}});
console.log(`${passed} tests passed.`);
