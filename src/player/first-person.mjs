import {tableGames} from "../games/table-games.mjs";
import {tables} from "../games/tables.mjs";
import {characterView} from "../character/character-view.mjs";
import {dialogue} from "./dialogue.mjs";
import {playerHands} from "./player-hands.mjs";
import {companion,expressions} from "../character/companion.mjs";
import {loadResident} from "../character/load.mjs";
import {playBall} from "../games/ball.mjs";
import * as T from "three";

import {isRoomPointFree,nearestRoomPoint,roomRoute,roomSegmentFree} from "../world/navigation.mjs";

export function firstPerson(scene,camera,canvas,world,renderer){
  const status=document.querySelector("#status"),buttons=[...document.querySelectorAll("[data-key]")];
  const events=new AbortController(),keys=new Set();
  const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:events.signal});
  const games=tableGames(scene,on,table=>{
    keys.clear();focusTable=table;tracking=lookAtFriend=false;
    route=roomRoute(pos,{x:table.x,z:table.z+2.02},world,.22);
  });
  const feed=document.querySelector("#feed");
  const actor=new T.Group();
  const ball=playBall(scene,world,camera),ballButton=document.querySelector("#ball");
  const hands=playerHands(scene,camera,actor,ball);
  let tracking=false;
  const useBall=()=>{
    if((friend||canvas.dataset.resident==="none")&&!chat.typing&&!games.busy&&ball.use()){
      route=[];lookAtFriend=false;
      tracking=!!friend&&ball.state==="flight";
      friend?.interact("Q");
    }
  };
  on(ballButton,"click",useBall);
  const dropButton=document.querySelector("#drop-ball");
  on(dropButton,"click",()=>ball.drop(friend?actor:null));
  scene.add(actor);
  const spot=nearestRoomPoint({x:0,z:.6},world,.45);
  actor.position.set(spot.x,0,spot.z);
  const spotNow=actor.position;
  const start=nearestRoomPoint({x:spot.x+.65,z:spot.z+2.4},world,.22);
  const pos=camera.position;
  let yaw,pitch,drag,friend;
  const faces=[];
  on(feed,"click",()=>{
    if(friend?.feed()){
      route=[];lookAtFriend=true;tracking=false;keys.clear();
    }
  });
  const menu=document.querySelector("#menu"),locationTitle=document.querySelector("aside strong");
  const moods=[...document.querySelectorAll("[data-mood]")];
  const places=[...document.querySelectorAll("[data-place]")];
  let route=[],lookAtFriend=false,focusTable=null;
  const chat=dialogue(camera,on,()=>{keys.clear();route=[];drag=down=null;focusTable=null;tracking=lookAtFriend=false;friend?.listen(0)},()=>characterView(renderer,scene,actor,friend));
  const viewpoints={mat:[-1.8,4.24],sofa:[-2.6,-1.75],meal:[6.98,8.48],
    bed:[-6.34,9.58],yard:[.4,15.22],swing:[1.15,19.4]};
  function guide(x,z){
    const avoid={...world,obstacles:[...world.obstacles,{x:spotNow.x,z:spotNow.z,halfX:.6,halfZ:.6,angle:0}]};
    const d=Math.hypot(pos.x-spotNow.x,pos.z-spotNow.z)||1;
    if(d<1.12){
      const away={x:spotNow.x+(pos.x-spotNow.x)*1.22/d,z:spotNow.z+(pos.z-spotNow.z)*1.22/d};
      const path=roomRoute(away,{x,z},avoid,.22);
      if(path.length&&roomSegmentFree(pos,away,world,.22))return [away,...path];
    }
    return roomRoute(pos,{x,z},avoid,.22);
  }
  on(menu,"click",e=>{
    const {place,mood,go}=e.target.dataset;
    if(!place&&!mood&&!go)return;
    if(games.busy)games.stop();
    menu.open=false;
    if(go){
      lookAtFriend=false;
      const table=tables[go];focusTable=table;
      const end=table?{x:table.x,z:table.z+2.02}:{x:1,z:go==="outside"?17:3};
      route=go==="stop"?[]:roomRoute(pos,end,world,.22);
    }else{
      focusTable=null;friend?.interact(place||mood);lookAtFriend=true;
      if(place){
        const [x,z]=viewpoints[place];
        route=guide(x,z);
      }
    }
  });
  function reset(){
    if(!friend)pos.set(start.x,1.62,start.z);
    yaw=Math.atan2(pos.x-spotNow.x,pos.z-spotNow.z);
    pitch=-Math.atan2(.59,Math.hypot(pos.x-spotNow.x,pos.z-spotNow.z));
    camera.fov=62;
    camera.near=.035;
    camera.updateProjectionMatrix();
    camera.rotation.set(pitch,yaw,0,"YXZ");
  }
  reset();
  canvas.setAttribute("aria-label","第一人称小屋，拖动环顾，WASD 移动");
  for(const b of buttons){
    b.hidden=true;
    on(b,"click",()=>command(b.dataset.key));
  }
  function command(key){
    focusTable=null;
    if(!friend)return;
    if((key==="F"||key==="G")&&Math.hypot(pos.x-spotNow.x,pos.z-spotNow.z)<3.6){route=[];lookAtFriend=true}
    if(key==="C"||key==="T"){route=[];lookAtFriend=key==="C"}
    friend?.interact(key);
  }
  on(window,"keydown",e=>{
    if(games.open){if(e.key==="Escape"){e.preventDefault();games.stop()}return}
    focusTable=null;
    if(games.busy){if(e.key==="Escape")games.stop();return}
    if(chat.keydown(e))return;
    keys.add(e.code);
    if(["KeyW","KeyA","KeyS","KeyD"].includes(e.code)){route=[];lookAtFriend=false}
    if(e.code==="KeyR"&&friend)reset();
    if(e.code==="KeyX"){ball.drop(friend?actor:null);return}
    if(!e.repeat&&e.code==="KeyQ")useBall();
    else if(!e.repeat&&e.code.startsWith("Key"))command(e.code.slice(3));
  });
  on(window,"keyup",e=>keys.delete(e.code));
  on(window,"blur",()=>{keys.clear();drag=null});
  let down;
  on(canvas,"pointerdown",e=>{if(games.busy||chat.typing)return;canvas.setPointerCapture(e.pointerId);down=drag=e});
  on(canvas,"pointerup",e=>{
    if(games.busy||chat.typing||!down||e.button!==0||Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>5)return;
    const rect=canvas.getBoundingClientRect();
    if(ball.state==="held"||(ball.canGrab()&&ball.hit(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)))useBall();
  });
  on(canvas,"lostpointercapture",()=>drag=null);
  on(canvas,"pointermove",e=>{
    if(!drag||chat.typing)return;
    tracking=false;lookAtFriend=false;route=[];
    yaw-=(e.clientX-drag.clientX)*.005;
    pitch=T.MathUtils.clamp(pitch-(e.clientY-drag.clientY)*.005,-1.45,1.45);
    focusTable=null;drag=e;
  });

  loadResident(expressions).then(({model,source})=>{
    if(events.signal.aborted)return;
    if(!model){
      canvas.dataset.resident="none";
      document.body.classList.add("scene-only");
      document.querySelector("footer").textContent="WASD 移动　·　拖动环顾　·　Shift 快走　·　Q 拿球 / 投球　·　X 放球";
      status.textContent="自由探索";
      scene.remove(actor);
      return;
    }
    model.traverse(o=>{if(o.morphTargetInfluences)faces.push(o.morphTargetInfluences)});
    if(model.userData.weights)faces.push(model.userData.weights);
    actor.add(model);
    friend=companion(actor,model,world,pos,faces,ball);
    canvas.dataset.resident=source;
  }).catch(error=>{console.error(error);status.textContent="角色加载失败，请刷新重试"});

  let frames=0,elapsed=0,fastWindows=0;
  return {
    get view(){return games.camera||camera},
    tick(delta){
      const dt=Math.min(delta,.1);

      if(friend&&games.busy&&!route.length){keys.clear();lookAtFriend=true;focusTable=null}
      const x=+keys.has("KeyD")-keys.has("KeyA"),z=+keys.has("KeyS")-keys.has("KeyW");
      const speed=dt*(keys.has("ShiftLeft")||keys.has("ShiftRight")?3.6:2.1)/Math.max(1,Math.hypot(x,z));
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      for(const [k,d] of [["x",x*cos+z*sin],["z",z*cos-x*sin]]){
        const old=pos[k];
        pos[k]+=d*speed;
        if(!isRoomPointFree(pos,world,.22)||(friend&&Math.hypot(pos.x-spotNow.x,pos.z-spotNow.z)<.8))pos[k]=old;
      }
      if(route.length){
        const next=route[0],dx=next.x-pos.x,dz=next.z-pos.z;
        const len=Math.hypot(dx,dz)||.0001,step=Math.min(len,dt*3.4);
        const nx=pos.x+dx*step/len,nz=pos.z+dz*step/len;
        if(!friend||Math.hypot(nx-spotNow.x,nz-spotNow.z)>.8){
          pos.x=nx;pos.z=nz;
          if(len<=step+.0001)route.shift();
        }else{
          const end=route.at(-1);
          route=guide(end.x,end.z);
        }
        const diff=Math.atan2(-dx,-dz)-yaw;
        yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-7*dt));
        pitch=T.MathUtils.damp(pitch,-.07,6,dt);
      }
      if(lookAtFriend&&Math.abs(spotNow.x+9.48)<.4&&spotNow.y>.75)pos.y=T.MathUtils.damp(pos.y,2.55,4,dt);
      else pos.y=T.MathUtils.damp(pos.y,1.62,5,dt);
      if(focusTable&&!route.length){
        const dx=pos.x-focusTable.x,dz=pos.z-focusTable.z;
        const diff=Math.atan2(dx,dz)-yaw;
        yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-6*dt));
        pitch=T.MathUtils.damp(pitch,-Math.atan2(pos.y-.78,Math.hypot(dx,dz)),6,dt);
      }else if(tracking||(lookAtFriend&&!route.length)){
        if(ball.state==="held")tracking=false;
        const dx=pos.x-spotNow.x,dz=pos.z-spotNow.z;
        const diff=Math.atan2(dx,dz)-yaw;
        yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-5*dt));
        pitch=T.MathUtils.damp(pitch,-Math.atan2(pos.y-(spotNow.y>.8?1.16:.86),Math.hypot(dx,dz)),5,dt);
      }
      camera.rotation.set(pitch,yaw,0,"YXZ");
      if(canvas.dataset.resident){
        if(friend&&chat.typing){
          friend.listen(dt);
          chat.update(friend,true,status.textContent);
          return true;
        }
        friend?.resume();
        ball.tick(dt,actor,!friend);
        const {label,near,following,touch}=friend?friend.tick(dt,chat.next()):{label:"自由探索",near:false};
        if(friend)chat.update(friend,near,label);
        hands.update(touch);
        ball.sync(actor);
        const fetching=["pickup","carry","give","flight"].includes(ball.state);
        const available=ball.state==="floor";
        games.update(dt,pos,friend,available,camera);
        feed.hidden=!friend||!available||games.busy||!friend.canFeed();
        const location=pos.z>11?"花树小院":"日光客厅";
        if(locationTitle.textContent!==location)locationTitle.textContent=location;
        for(const b of moods)b.disabled=!near||fetching;
        for(const b of places)b.disabled=fetching;
        if(canvas.dataset.ball!==ball.state)canvas.dataset.ball=ball.state;
        dropButton.hidden=ball.state!=="held";
        ballButton.hidden=!ball.canGrab()&&ball.state!=="held";
        const title=ball.state==="held"?"投皮球":"拿皮球";
        if(ballButton.firstChild.textContent!==title)ballButton.firstChild.textContent=title;
        for(const b of buttons){
          const key=b.dataset.key;
          b.hidden=!friend||fetching||(!near&&key!=="T"&&key!=="C");
          if(key==="T"&&b.getAttribute("aria-pressed")!==String(following)){
            b.setAttribute("aria-pressed",String(following));
            b.firstChild.textContent=following?"自由活动":"跟着我";
          }
        }
        if(status.textContent!==label)status.textContent=label;
      }
      // Exclude the loader, shader compilation and returning from a suspended tab.
      if(!canvas.dataset.resident||delta>.5){frames=elapsed=fastWindows=0;return true}
      elapsed+=delta;frames++;
      if(elapsed>2){
        const ratio=renderer.getPixelRatio(),limit=Math.min(devicePixelRatio,1.5);
        const fps=frames/elapsed;
        fastWindows=fps>56?fastWindows+1:0;
        if(fps<35&&ratio>.75)renderer.setPixelRatio(Math.max(.75,ratio-.25));
        if(fastWindows>=2&&ratio<limit){
          renderer.setPixelRatio(Math.min(limit,ratio+.25));
          fastWindows=0;
        }
        elapsed=frames=0;
      }
      return true;
    },
    dispose(){
      events.abort();chat.dispose();friend?.dispose();ball.dispose();hands.dispose();
      actor.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();o.skeleton?.dispose()});
      actor.removeFromParent();
    }
  };
}
