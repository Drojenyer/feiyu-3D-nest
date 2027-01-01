import {daylightLayout} from "../src/world/daylight-layout.mjs";
import * as T from "three";
import {lounge} from "../src/world/lounge.mjs";
import {companion} from "../src/character/companion.mjs";
import {playBall} from "../src/games/ball.mjs";
import assert from "node:assert/strict";
const scene=new T.Scene(),world=lounge(scene),camera=new T.PerspectiveCamera();
const actor=new T.Group();scene.add(actor);
camera.position.set(.65,1.62,3);
if(process.argv.includes("--daylight"))daylightLayout(world);
const ball=playBall(scene,world,camera),friend=companion(actor,new T.Group(),world,camera.position,[],ball);
assert(ball.use());
let failures=0;
for(let i=0;i<24;i++){
  camera.rotation.set([-.24,.15,-1.35,.6][i%4],i*Math.PI/12,0,"YXZ");
  assert(ball.use());friend.interact("Q");
  const phases=new Set();
  // A long throw can cross the open doorway and require a full round trip.
  for(let j=0;j<1200;j++){
    ball.tick(1/30,actor);friend.tick(1/30);
    phases.add(ball.state);
    if(ball.state==="held")break;
  }
  if(!phases.has("held")||!phases.has("pickup")){
    console.log(i,ball.state,ball.p.toArray(),actor.position.toArray());
    failures++;ball.enter("held");
  }
}
assert.equal(failures,0);
console.log("24 throws returned");
