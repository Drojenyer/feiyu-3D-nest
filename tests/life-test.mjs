import {daylightLayout} from "../src/world/daylight-layout.mjs";
import * as T from "three";
import assert from "node:assert/strict";
import {companion} from "../src/character/companion.mjs";
import {lounge} from "../src/world/lounge.mjs";
import {places} from "../src/world/home-life.mjs";
const scene=new T.Scene(),actor=new T.Group(),viewer=new T.Vector3(.65,1.62,3);
scene.add(actor);
const world=lounge(scene),friend=companion(actor,new T.Group(),world,viewer,[]);
if(process.argv.includes("--daylight"))daylightLayout(world);
function until(label){
  for(let i=0;i<720;i++){
    const state=friend.tick(.05);
    if(state.label.includes(label))return;
  }
  assert.fail(label+" "+actor.position.toArray());
}
for(const [key,place] of Object.entries(places)){
  friend.interact(key);
  until(place.label);
  for(let i=0;i<30;i++)friend.tick(.05);
  if(key==="meal")until("在喝水");
  console.log(key,actor.position.toArray());
  friend.interact("C");until("你好");
}
viewer.set(2,1.62,18);
friend.interact("T");for(let i=0;i<450;i++)friend.tick(.05);
assert(actor.position.z>16);
console.log("Outdoor following passed");
