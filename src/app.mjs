import {lighting} from "./world/time-of-day.mjs";
import {daylight} from "./world/daylight.mjs";
import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {lounge} from "./world/lounge.mjs";
import {firstPerson} from "./player/first-person.mjs";

const renderer=new T.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
const camera=new T.PerspectiveCamera(62,1,.035,80),scene=new T.Scene();
scene.background=new T.Color(0xbbe6fa);
document.querySelector("#room").append(renderer.domElement);
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight,false);
}
resize();
window.addEventListener("resize",resize);
const world=lounge(scene);
const updateLight=lighting(scene,world,renderer);
const player=firstPerson(scene,camera,renderer.domElement,world,renderer);
const variant=new URLSearchParams(location.search).get("furniture");
const classic=new URLSearchParams(location.search).get("style")==="classic"||variant==="original";
if(!classic){
  daylight(scene,world,renderer).then(()=>{
    renderer.domElement.dataset.furniture="blender";
    updateLight(new Date(),true);
    renderer.domElement.dataset.style="daylight";
  }).catch(error=>console.warn("保留原场景",error));
}else if(variant!=="original"){
  new GLTFLoader().loadAsync("./lounge-nook.glb").then(({scene:asset})=>{
    const mesh=asset.getObjectByName("Lounge");
    if(!mesh?.geometry.attributes.color)throw Error("Missing furniture vertex colours");
    const old=world.furniture.geometry;
    world.furniture.geometry=mesh.geometry;
    old.dispose();
    mesh.material.dispose();
    renderer.domElement.dataset.furniture="blender";
  }).catch(error=>console.warn("保留原版家具",error));
}
let last=performance.now();
renderer.setAnimationLoop(now=>{
  updateLight();
  player.tick(Math.max(0,(now-last)/1000));
  last=now;
  renderer.render(scene,player.view);
});
