import assert from "node:assert/strict";
import * as T from "three";
import {lounge} from "../src/world/lounge.mjs";
import {companion} from "../src/character/companion.mjs";
import {isRoomPointFree,roomSegmentFree} from "../src/world/navigation.mjs";
const scene=new T.Scene(),world=lounge(scene),actor=new T.Group(),viewer=new T.Vector3();
scene.add(actor);
const friend=companion(actor,new T.Group(),world,viewer,[]);
for(const [x,z] of [[-4.7,-6.05],[-4.7,-.6],[8.5,-5.6],[8.7,6.7],[-7.1,6.7],[0,3]]){
  viewer.set(x,1.62,z);
  assert(isRoomPointFree(viewer,world,.22));
  friend.interact("C");
  let arrived=false;
  for(let i=0;i<650;i++){
    const state=friend.tick(.04);
    assert(isRoomPointFree(actor.position,world,.539));
    if(state.label.includes("你好")){
      assert(roomSegmentFree(viewer,actor.position,world,.16));
      arrived=true;break;
    }
  }
  assert(arrived,"Failed to reach "+[x,z]);
}
console.log("6 approach routes passed");
