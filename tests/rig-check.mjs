import {existsSync,readFileSync} from "node:fs";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import {companion} from "../src/character/companion.mjs";
import assert from "node:assert/strict";
async function localModel(){
  const buffer=readFileSync("feiyu.glb");
  const loader=new GLTFLoader().register(parser=>({name:"bonesOnly",beforeRoot(){
    const {nodes,meshes}=parser.json;
    nodes.at(-1).children=nodes.at(-1).children.slice(-1);
    const mesh=meshes.at(-1);
    mesh.primitives=mesh.primitives.slice(0,1);
    delete mesh.primitives[0].targets;delete mesh.weights;
  }}));
  const {scene:model}=await loader.parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.length),"");
  return model;
}
const model=await localModel();
const scene=new T.Scene(),actor=new T.Group(),camera=new T.Vector3(0,1.62,3);
scene.add(actor);actor.add(model);
const ball={state:"floor",age:0};
const world={bounds:{minX:-9,maxX:9,minZ:-7,maxZ:7},obstacles:[]};
const friend=companion(actor,model,world,camera,[],ball);
const names=["ひざDL","腕L","手首L","J_Sec_Hair1_18_1","J_Opt_C_FoxTail1_01_1"];
const joints=names.map(name=>model.getObjectByName(name));

assert(joints.every(Boolean));
const originals=joints.map(b=>b.quaternion.clone());
friend.tick(1/60);
for(const side of ["L","R"]){
  const wrist=actor.worldToLocal(model.getObjectByName("手首"+side).getWorldPosition(new T.Vector3()));
  assert(wrist.y<.59&&Math.abs(wrist.x)<.27,"Resting hand should hang close to the hip");
  assert(Math.hypot(wrist.x,wrist.z)>.26,"Keep resting hand outside the dress");
}
const max=joints.map(()=>0);
for(let i=0;i<300;i++){
  friend.tick(1/60);
  joints.forEach((b,j)=>max[j]=Math.max(max[j],b.quaternion.angleTo(originals[j])));
}

assert(max[0]>.9&&max[1]>.25&&max[3]>.035&&max[4]>.1);
for(const state of ["floor","carry"]){
  ball.state=state;friend.tick(1/60);
  const wrist=actor.worldToLocal(joints[2].getWorldPosition(new T.Vector3()));
  if(state==="carry")assert(wrist.distanceTo(new T.Vector3(0,.81,.39))<.24);
  else assert(wrist.x>.29);
}
console.log("Knee flexion, wrist clearance, hair and tail motion passed");

// Stop a moving character, turn toward an off-axis viewer, and resume the same route.
// Keep the call outside greeting range regardless of the random wander target.
camera.set(actor.position.x+3.9,1.62,actor.position.z+2.1);
ball.state="floor";
friend.interact("C");
friend.tick(.05);
const frozen=actor.position.clone(),eye=new T.PerspectiveCamera();
for(let i=0;i<90;i++)friend.listen(1/60);
friend.eyePose(eye);
assert.equal(actor.position.distanceTo(frozen),0);
assert(eye.getWorldDirection(new T.Vector3()).dot(camera.clone().sub(eye.position).normalize())>.98);
friend.resume();
for(let i=0;i<25;i++)friend.tick(1/60);
assert(actor.position.distanceTo(frozen)>.1);
console.log("Conversation freezes the route, aligns gaze and resumes movement");
