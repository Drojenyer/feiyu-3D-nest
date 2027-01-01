import * as T from "three";
import {chooseMove,line} from "./table-rules.mjs";
import {tables} from "./tables.mjs";
import {glove} from "../player/player-hands.mjs";

const {x,z}=tables.gomoku;
const pitch=1.41/16,height=.889;
const ease=T.MathUtils.smoothstep;
function cell(i){return new T.Vector3(x+(i%15-7)*pitch,height,z+(Math.floor(i/15)-7)*pitch)}

export function gomoku(scene,plane,on,quit){
  const strip=document.querySelector("#chess"),title=strip.querySelector("strong");
  const canvas=document.querySelector("#room canvas");
  const view=new T.PerspectiveCamera(40,1,.036,75);
  const ray=new T.Raycaster(),cursor=new T.Vector2();
  const stones=new T.Group();
  scene.add(stones);
  const geo=new T.SphereGeometry(.0395,24,16);
  const materials=[0x161b21,0xfff9e9].map(color=>new T.MeshStandardMaterial({color,roughness:.31,metalness:.06}));
  const marker=new T.Mesh(new T.TorusGeometry(.017,.004,8,24),new T.MeshBasicMaterial({color:0xf7532c}));
  marker.rotation.x=-Math.PI/2;
  const shadowGeo=new T.CircleGeometry(.041,20);
  const shade=new T.MeshBasicMaterial({color:0x412407,transparent:true,opacity:.3,depthWrite:false});
  const ghost=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x182220,transparent:true,opacity:.4}));
  ghost.scale.y=.54;ghost.visible=false;scene.add(ghost);
  const tongs=new T.Group();
  const stick=new T.CylinderGeometry(.008,.0045,1,10);
  const bamboo=new T.MeshStandardMaterial({color:0xab6738,roughness:.53});
  for(let i=0;i<2;i++)tongs.add(new T.Mesh(stick,bamboo));
  tongs.visible=false;scene.add(tongs);
  const hand=glove(1);scene.add(hand.root);
  hand.root.visible=false;
  const cells=new Uint8Array(225);
  let turn=1,playing=false,flight=null,think=0,over=false,entry=0,count=0;
  const point=new T.Vector3();
  function clear(){
    cells.fill(0);stones.clear();ghost.visible=hand.root.visible=tongs.visible=false;
    flight=null;turn=1;count=think=0;over=false;
    title.textContent="你执黑先行 · 点击棋盘交叉点";
    strip.dataset.moves="0";
  }
  function start(){
    clear();entry=0;playing=true;
    strip.hidden=false;document.body.classList.add("chess-mode");
  }
  function stop(){
    playing=false;clear();strip.hidden=true;document.body.classList.remove("chess-mode");
  }
  function indexAt(e){
    const rect=canvas.getBoundingClientRect();
    cursor.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
    ray.setFromCamera(cursor,view);
    const [hit]=ray.intersectObject(plane,false);
    if(!hit)return -1;
    const a=Math.round(hit.uv.x*16)-1,b=Math.round((1-hit.uv.y)*16)-1;
    return a<0||a>=15||b<0||b>=15?-1:a+b*15;
  }
  function begin(i){
    if(i<0||cells[i]||flight||over)return;
    const m=new T.Mesh(geo,materials[turn-1]);
    m.scale.y=.54;stones.add(m);
    const from=new T.Vector3(x+(turn===1?.91:-.91),.966,z+(turn===1?.37:-.37));
    m.position.copy(from);
    flight={i,from,to:cell(i),m,t:0};
    ghost.visible=false;
    title.textContent=turn===1?"黑子落盘":"白子落盘";
  }
  function settle(){
    const {i,m,to}=flight;flight=null;
    m.position.copy(to);
    const shadeMesh=new T.Mesh(shadowGeo,shade);
    shadeMesh.rotation.x=-Math.PI/2;shadeMesh.position.copy(to).add(new T.Vector3(.004,-.02,.004));
    stones.add(shadeMesh);
    cells[i]=turn;strip.dataset.moves=String(++count);
    const won=line(cells,i,turn);
    stones.remove(marker);
    for(const j of won.length?won:[i]){
      const mark=won.length?marker.clone():marker;
      mark.position.copy(cell(j));mark.position.y+=.021;stones.add(mark);
    }
    over=!!won.length||count===225;
    if(over){title.textContent=won.length?(turn===1?"你赢了！":"白方获胜"):"和棋";return}
    turn=3-turn;
    title.textContent=turn===1?"轮到你了 · 执黑":"白方正在思考…";
    if(turn===2)think=.37;
  }
  function ready(){return playing&&entry>=1&&turn===1&&!flight&&!over}
  on(canvas,"pointermove",e=>{
    if(!ready())return;
    const i=indexAt(e);
    ghost.visible=i>=0&&!cells[i];
    if(ghost.visible)ghost.position.copy(cell(i));
  });
  on(canvas,"pointerleave",()=>ghost.visible=false);
  on(canvas,"click",e=>{if(ready())begin(indexAt(e))});
  on(strip.querySelector(".restart"),"click",clear);
  on(strip.querySelector(".exit"),"click",quit);
  function tick(dt,camera,resident){
    if(!playing)return;
    entry=Math.min(1,entry+dt*1.65);
    const u=ease(entry,0,1);
    const zoom=Math.max(1,1.06/camera.aspect);
    view.aspect=camera.aspect;
    view.fov=T.MathUtils.lerp(camera.fov,40,u);view.updateProjectionMatrix();
    view.position.copy(camera.position).lerp(point.set(x, .88+2.36*zoom,z+1.36*zoom),u);
    view.lookAt(x,.88,z-.15);
    view.quaternion.slerp(camera.quaternion,1-u);view.updateMatrixWorld();
    if(!flight&&turn===2&&!over&&(think-=dt)<=0)begin(chooseMove(cells));
    if(!flight)return;
    const f=flight;
    f.t=Math.min(1,f.t+dt/1.04);
    const t=f.t,move=ease(t,.16,.78),grip=ease(t,0,.17)*(1-ease(t,.78,1));
    f.m.position.lerpVectors(f.from,f.to,move);
    f.m.position.y+=.234*Math.sin(move*Math.PI);
    if(turn===1){
      const {root,fingers}=hand;
      root.visible=true;
      root.position.copy(f.m.position).add(point.set(.027,.086,.097+(1-grip)*.32));
      root.rotation.set(-2.18,.17,-.06,"YXZ");root.scale.setScalar(1.17*grip);
      fingers.forEach(({base,tip},i)=>{base.rotation.x=-.13-.11*i;tip.rotation.x=-.45});
    }else{
      const wrist=resident?.playStone(f.m.position,grip);
      tongs.visible=!!wrist&&grip>.01;
      if(tongs.visible){
        for(const [i,stick] of tongs.children.entries()){
          const s=i===0?-1:1;
          const start=wrist.clone().add(new T.Vector3(.009*s,.001,.045));
          const end=start.clone().lerp(f.m.position,grip).add(new T.Vector3(s*.036,.009,0));
          stick.position.lerpVectors(start,end,.5);
          const axis=start.sub(end);
          stick.scale.y=axis.length()+.07;
          stick.quaternion.setFromUnitVectors(point.set(0,1,0),axis.normalize());
        }
      }
    }
    if(t===1){tongs.visible=hand.root.visible=false;settle()}
  }
  return {start,stop,tick,view,get playing(){return playing}};
}
