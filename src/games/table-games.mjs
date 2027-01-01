import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {size} from "./table-rules.mjs";

import {cardTable} from "./card-table.mjs";
import {gomoku} from "./gomoku.mjs";
import {tables} from "./tables.mjs";
function wood(ctx){
  const g=ctx.createLinearGradient(0,0,640,700);
  g.addColorStop(0,"#f8dc9f");g.addColorStop(1,"#dfab62");
  ctx.fillStyle=g;ctx.fillRect(0,0,720,720);
  ctx.strokeStyle="#90511e12";
  for(let i=0;i<230;i++){
    ctx.beginPath();ctx.moveTo(0,i*3.2);ctx.bezierCurveTo(175,i*3.2+12*Math.sin(i),495,i*3.2-13,720,i*3.2);ctx.stroke();
  }
}
function drawBoard(canvas){
  const ctx=canvas.getContext("2d");
  wood(ctx);
  ctx.fillStyle=ctx.strokeStyle="#613d26";ctx.lineWidth=1.6;
  const dot=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
  for(let i=0;i<size;i++){
    const d=45+i*45;
    ctx.beginPath();ctx.moveTo(45,d);ctx.lineTo(675,d);ctx.moveTo(d,45);ctx.lineTo(d,675);ctx.stroke();
  }
  for(const [a,b] of [[3,3],[11,3],[7,7],[3,11],[11,11]])dot(45+a*45,45+b*45,5);
}
function furniture(scene,key){
  const {x,z}=tables[key],group=new T.Group();
  const chess=key==="gomoku";
  group.position.set(x,0,z);scene.add(group);

  function part(geo,c,x,y,z){
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.72}));
    mesh.position.set(x,y,z);group.add(mesh);return mesh;
  }
  const trim=0xa67948;
  part(new RoundedBoxGeometry(2.32,.155,1.66,3,.07),0x795237,0,.69,0);
  part(new RoundedBoxGeometry(2.29,.055,1.63,2,.02),trim,0,.753,0);
  for(const s of [-1,1])for(const t of [-1,1])
    part(new T.CylinderGeometry(.082,.054,.66,12),trim,s*.94,.33,t*.62);
  part(new RoundedBoxGeometry(2.16,.025,1.48,2,.012),chess?0x69432d:0x175b50,0,.787,0);
  part(new T.CylinderGeometry(.405,.36,.17,24),0x527668,0,.395,-1.19);
  part(new T.CylinderGeometry(.24,.3,.32,24),trim,0,.16,-1.19);

  if(chess){
    const map=document.createElement("canvas");map.width=map.height=720;drawBoard(map);
    part(new RoundedBoxGeometry(1.44,.066,1.44,2,.011),0xbb8143,0,.833,0);
    const plane=part(new T.PlaneGeometry(1.41,1.41),0xffffff,0,.867,0);
    plane.rotation.x=-Math.PI/2;
    plane.material.roughness=.66;
    plane.material.map=new T.CanvasTexture(map);plane.material.map.colorSpace=T.SRGBColorSpace;
    for(const s of [-1,1]){
      part(new T.CylinderGeometry(.17,.12,.118,24),0x492814,s*.91,.85,s*.37);
      for(let j=0;j<12;j++){
        const d=.034*Math.sqrt(j);
        part(new T.SphereGeometry(.043,10,7),s>0?0x202126:0xfff9e9,s*.91+Math.sin(j*2.4)*d,.922,s*.37+Math.cos(j*2.4)*d).scale.y=.6;
      }
    }
    return plane;
  }
}

export function tableGames(scene,on,positionPlayer){
  const chess=gomoku(scene,furniture(scene,"gomoku"),on,stop);
  furniture(scene,"cards");
  const cards=cardTable(scene,on,stop);
  const invite=document.querySelector("#invite"),choice=document.querySelector("#choose");
  let key="",near="",friend,waiting=false,elapsed=0,mode="";
  function stop(){
    waiting=false;key="";friend?.endGame();
    document.body.classList.remove("inviting");
    if(choice.open)choice.close();
    if(chess.playing)chess.stop();
    if(cards.playing)cards.stop();
  }
  function begin(game){
    mode=game;key=near;waiting=true;elapsed=0;
    if(choice.open)choice.close();
    document.body.classList.add("inviting");
    positionPlayer(tables[key]);
    friend?.interact(key);
  }
  on(choice.querySelector(".exit"),"click",()=>choice.close());
  for(const b of choice.querySelectorAll("[data-mode]"))on(b,"click",()=>begin(b.dataset.mode));
  on(invite,"click",()=>{
    if(waiting){stop();return}
    if(!near)return;
    if(near==="cards")choice.showModal();
    else begin("gomoku");
  });
  function update(dt,pos,resident,available,camera){
    friend=resident;
    if(choice.open)return;
    if(cards.playing){cards.tick(dt,camera);return}
    if(chess.playing){chess.tick(dt,camera,friend);return}
    if(waiting){
      elapsed+=dt;
      const t=tables[key];
      if(elapsed>38||Math.hypot(pos.x-t.x,pos.z-t.z)>3.65){stop();return}
      if(!friend||friend.seated(key)){
        waiting=false;document.body.classList.remove("inviting");
        if(key==="gomoku"){chess.start();chess.tick(dt,camera,friend)}
        else{cards.start(mode);cards.tick(dt,camera)}
        return;
      }
      invite.textContent="取消邀请 · 等待入座";invite.hidden=false;return;
    }
    near=available&&Object.keys(tables).find(k=>Math.hypot(pos.x-tables[k].x,pos.z-tables[k].z)<2.95);
    invite.hidden=!near;
    if(near){
      const text=(friend?"邀请 · ":"开始 · ")+tables[near].name;
      if(invite.textContent!==text)invite.textContent=text;
    }
  }
  return {update,stop,get busy(){return waiting||this.open},
    get open(){return choice.open||chess.playing||cards.playing},
    get camera(){return chess.playing?chess.view:cards.playing?cards.view:null}};

}
