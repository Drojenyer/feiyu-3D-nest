import {contact} from "../world/contact.mjs";
import * as T from "three";
import {turtle,draw,stud,options,bet,studAI,score,categories,label,rank} from "./card-rules.mjs";
import {whaleDeck} from "./whale-deck.mjs";
import {tables} from "./tables.mjs";

const {x,z}=tables.cards;
const moveNames={fold:"弃牌",call:"跟注",raise:"加注",check:"看牌",all:"梭哈"};

const smooth=T.MathUtils.smoothstep;
export function cardTable(scene,on,quit){
  const who=["你",document.querySelector("meta[name=resident]").content];
  const ui=document.querySelector("#card-ui"),title=ui.querySelector("h2");
  const info=ui.querySelector(".balance"),hint=ui.querySelector(".hint"),buttons=ui.querySelector(".moves");
  const canvas=document.querySelector("#room canvas");
  const view=new T.PerspectiveCamera(40,1,.035,75);
  const ray=new T.Raycaster(),mouse=new T.Vector2();
  const deck=whaleDeck(),group=new T.Group(),idle=new T.Group();
  group.position.set(x,0,z);scene.add(group);group.add(idle);
  for(let i=0;i<5;i++){
    const c=deck.card([0,24,37,51,7][i]);
    c.position.set((i-2)*.198,.813+i*.008,.037*Math.abs(i-2));
    c.rotation.set(-Math.PI/2,0,(2-i)*.12);idle.add(c);
  }
  for(const side of [-1,1]){
    for(let j=0;j<8;j++){
      const card=deck.card(j);
      card.rotation.set(-Math.PI/2,Math.PI,.095*side);
      card.position.set(side*.78,.81+j*.007,-.08);
      idle.add(card);
    }
  }
  const pieces=new Map(),chipStacks=[];
  const shadows=new T.Group();group.add(shadows);
  const shadow=contact(.184,0x041e1a,.45);
  shadow.rotation.x=-Math.PI/2;shadow.scale.y=.59;
  for(const s of [-1,1]){
    const stack=new T.Group();
    stack.position.set(s*.91,.802,.01);group.add(stack);chipStacks.push(stack);
    for(let j=0;j<15;j++){
      const chip=new T.Mesh(new T.CylinderGeometry(.06,.06,.014,24),
        new T.MeshStandardMaterial({color:j%2?0xeccda0:s===1?0x27426a:0xae503c}));
      chip.position.y=.009+j*.014;stack.add(chip);
    }
    stack.visible=false;
  }
  let game,kind="",message="",time=0,entry=0,wait=0,hover=-1,transfer=null;
  const origin=new T.Vector3(0,.85,0);
  function get(id){
    if(!pieces.has(id)){
      const c=deck.card(id);
      c.position.copy(origin);group.add(c);pieces.set(id,c);
      c.drop=shadow.clone();shadows.add(c.drop);
    }
    return pieces.get(id);
  }
  function reset(){
    for(const c of pieces.values()){c.visible=false;c.position.copy(origin)}
    transfer=null;hover=-1;message="";time=0;wait=.74;
    game=kind==="turtle"?turtle():stud();
    title.textContent=kind==="turtle"?"抓龟":"双人梭哈";
    refresh();
  }
  function actionButton(text,fn,role){
    const b=document.createElement("button");b.textContent=text;b.dataset.move=role;
    b.onclick=fn;buttons.append(b);
  }
  function refresh(){
    buttons.replaceChildren();
    const {turn,hands,winner,round}=game,done=winner!==null;
    ui.dataset.turn=done?"done":String(turn);
    ui.dataset.round=String(round);
    const isStud=kind==="stud";
    info.textContent=isStud?"你 "+game.chips[0]+"　·　底池 "+game.pot+"　·　" +who[1]+" "+game.chips[1]:
      "你 "+hands[0].length+" 张　·　已配 "+game.discard.length/2+" 对　·　" +who[1]+" "+hands[1].length+" 张";
    for(const stack of chipStacks){
      stack.visible=isStud;
      stack.children.forEach((m,j)=>m.visible=j<Math.ceil(game.pot/14));
    }
    if(done){
      const verdict=winner===-1?"平局":who[winner]+"赢了";
      const why=isStud?(game.show?"你 "+categories[score(hands[0])[0]]+" · " +who[1]+" "+categories[score(hands[1])[0]]:message):who[1-winner]+"留下了鬼牌";
      hint.textContent=verdict+"　·　"+why;actionButton("再来一局",reset,"again");
      return;
    }
    const instruction=turn?who[1]+"思考中":isStud?"轮到你 · 左首为暗牌":"点击上方任意一张牌背抽牌";
    if(isStud)title.textContent="梭哈 · 第 "+(hands[0].length-1)+" 轮";
    hint.textContent=(message?message+"　·　":"")+instruction;
    if(!isStud){
      if(!turn)actionButton("随机抽一张",()=>pull(Math.floor(Math.random()*hands[1].length)),"random");
    }else if(!turn){
      for(const [key,cost] of Object.entries(options(game))){
        actionButton(moveNames[key]+(cost?" "+cost:""),()=>stake(key),key);
      }
    }
  }
  function pull(index){
    if(transfer||game.winner!==null)return;
    const move=draw(game,index);
    if(!move)return;
    const mesh=get(move.card);
    transfer={...move,start:time,from:mesh.position.clone()};
    hover=-1;buttons.replaceChildren();hint.textContent=who[move.turn]+"正在抽牌…";
    wait=1.75;
  }
  function stake(key){
    const result=bet(game,key);
    if(!result)return;
    message=who[result.turn]+moveNames[key]+(result.amount?" "+result.amount:"");
    wait=1.1;refresh();
  }
  function pick(e){
    if(kind!=="turtle"||game.turn||transfer||game.winner!==null||time<.45)return -1;
    const rect=canvas.getBoundingClientRect();
    mouse.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
    ray.setFromCamera(mouse,view);
    const hand=game.hands[1].map(get);
    const hit=ray.intersectObjects(hand,false)[0];
    return hit?hand.indexOf(hit.object):-1;
  }
  on(canvas,"pointermove",e=>{
    if(!kind)return;
    hover=pick(e);canvas.style.cursor=hover<0?"":"pointer";
  });
  on(canvas,"pointerleave",()=>{hover=-1});
  on(canvas,"click",e=>{const i=pick(e);if(i>=0)pull(i)});
  on(ui.querySelector(".exit"),"click",quit);
  function start(mode){
    kind=mode;entry=0;ui.hidden=false;idle.visible=false;shadows.visible=true;
    document.body.classList.add("card-mode");reset();
  }
  function stop(){
    ui.hidden=true;idle.visible=true;shadows.visible=false;kind="";transfer=null;
    document.body.classList.remove("card-mode");canvas.style.cursor="";
    for(const c of pieces.values())c.visible=false;
    for(const stack of chipStacks)stack.visible=false;
  }
  function tick(dt,camera){
    if(!kind)return;
    time+=dt;entry+=dt;wait-=dt;
    const zoom=Math.max(1,1.13/camera.aspect),f=smooth(entry,0,.62);
    view.aspect=camera.aspect;view.fov=T.MathUtils.lerp(camera.fov,41,f);view.updateProjectionMatrix();
    view.position.copy(camera.position).lerp(new T.Vector3(x,1.03+1.72*zoom,z+1.99*zoom),f);
    view.lookAt(x,1.07,z-.03);
    view.quaternion.slerp(camera.quaternion,1-f);view.updateMatrixWorld();
    const isStud=kind==="stud";
    if(!transfer&&game.winner===null&&game.turn===1&&wait<=0){
      if(isStud)stake(studAI(game));
      else pull(Math.floor(Math.random()*game.hands[0].length));
    }
    for(const c of pieces.values())c.visible=false;
    for(const [side,hand] of game.hands.entries()){
      const spacing=Math.min(.247,1.63/Math.max(1,hand.length-1));
      for(const [i,id] of hand.entries()){
        if(id===transfer?.card)continue;
        const card=get(id),u=i-(hand.length-1)/2,dx=u*spacing;
        const selected=side&&hover===i&&!transfer;
        const hidden=side&&(isStud?i===0&&!game.show:game.winner===null);
        const fly=T.MathUtils.clamp((time-.025*i)*4,0,1);
        card.visible=true;
        const k=1-Math.exp(-15*dt);
        card.position.x=T.MathUtils.lerp(card.position.x,dx,k);
        const height=(side?1.017:1.09)-.078*dx*dx+(selected ? .095 : 0)+.005*Math.sin(time*1.75+i*.44);
        card.position.y=T.MathUtils.lerp(card.position.y,height,k);
        const tuck=isStud&&i===0&&!game.show ? .048 : 0;
        card.position.z=T.MathUtils.lerp(card.position.z,(side?-.425:.51)+i*.008+(selected ? .065 : 0)+tuck,k);
        card.rotation.order="ZXY";
        card.rotation.x=side?-.49:-.82;
        card.rotation.z=-dx*.185;
        card.rotation.y=hidden?Math.PI:T.MathUtils.damp(card.rotation.y,0,15,dt);
        card.scale.setScalar(fly*(selected?1.12:1));
      }
    }
    if(transfer){
      const {start,turn,card,out,from}=transfer,t=time-start;
      const c=get(card),progress=smooth(t,0,.44);
      c.visible=true;c.position.lerpVectors(from,new T.Vector3(.03,1.19,.04),progress);
      c.rotation.set(-.71,turn===0?Math.PI*(1-progress):0,0);
      c.scale.setScalar(1.16);
      if(out.length){
        const other=get(out[0]);other.visible=true;other.scale.setScalar(1);
        other.position.lerp(new T.Vector3(-.14,1.18,0),1-Math.exp(-14*dt));
        other.rotation.set(-.71,0,0);
        c.position.x+=.105*progress;
        for(const o of [c,other])o.scale.multiplyScalar(1-smooth(t,.71,1));
      }
      if(t>=1){
        message=who[turn]+(out.length?"配成一对 "+rank(card):"抽到 "+label(card));
        transfer=null;refresh();
      }
    }
    for(const card of pieces.values()){
      card.drop.visible=card.visible;
      if(card.visible)card.drop.position.set(card.position.x,.802,card.position.z+.035);
    }
  }
  return {start,stop,tick,view,get playing(){return !!kind}};
}
