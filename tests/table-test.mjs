import assert from "node:assert/strict";
import {line,chooseMove} from "../src/games/table-rules.mjs";
const b=new Uint8Array(225);
assert.equal(chooseMove(b),112);
for(const d of [1,15,16,14]){
  b.fill(0);
  for(let i=0;i<4;i++)b[48+i*d]=1;
  const chosen=chooseMove(b);b[chosen]=1;
  assert.equal(line(b,chosen,1).length,5);
}
b.fill(0);[13,14,15,16,17].forEach(i=>b[i]=1);
assert.equal(line(b,15,1).length,0);
console.log("Gomoku threats and edges passed");

import {turtle,draw,stud,options,score,compare,bet,studAI} from "../src/games/card-rules.mjs";
let seed=317;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
for(let i=0;i<150;i++){
  const g=turtle(rand);
  while(g.winner===null&&g.round<500){
    const h=g.hands[1-g.turn];
    draw(g,Math.floor(rand()*h.length),rand);
    const all=[...g.hands.flat(),...g.discard];
    assert.equal(all.length,53);assert.equal(new Set(all).size,53);
  }
  assert.notEqual(g.winner,null);assert.deepEqual(g.hands[1-g.winner],[52]);
}
for(const [i,cards] of [
  [0,[0,4,7,9,24]],[1,[0,13,5,8,9]],[2,[0,13,5,18,9]],
  [3,[0,13,26,8,9]],[4,[0,14,2,3,4]],[5,[0,3,5,7,9]],
  [6,[0,13,26,1,14]],[7,[0,13,26,39,2]],[8,[0,9,10,11,12]]
])assert.equal(score(cards)[0],i);
assert.equal(compare(score([0,14,2,3,4]),score([1,2,3,4,18])),-1);
for(let i=0;i<120;i++){
  const g=stud(rand);
  while(g.winner===null){
    const o=options(g);
    const keys=Object.keys(o);
    const key=g.turn?studAI(g,rand):keys[Math.floor(rand()*keys.length)];
    assert(bet(g,key));assert(g.round<=20);
    assert.equal(g.chips[0]+g.chips[1]+g.pot,200);
    assert(g.chips.every(n=>n>=0));
  }
  assert.equal(g.pot,0);
}
const tie=stud(rand);
tie.hands=[[0,1,2,3,4],[13,14,15,16,17]];
bet(tie,"all");bet(tie,"call");assert.equal(tie.winner,-1);assert.deepEqual(tie.chips,[100,100]);
console.log("Turtle, all hand categories, local decisions, chip conservation and split pots passed");
