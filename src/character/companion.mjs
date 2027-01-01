import {contact,surfaceY} from "../world/contact.mjs";
import {places} from "../world/home-life.mjs";
import {emotion} from "./emotion.mjs";
import * as T from "three";
import {roomRoute,isRoomPointFree,roomSegmentFree} from "../world/navigation.mjs";
import {secondaryMotion} from "./secondary-motion.mjs";

export const expressions=["Fcl_EYE_Close","Fcl_ALL_Joy","Fcl_ALL_Fun","Fcl_ALL_Surprised","Fcl_EYE_Close_R","Fcl_MTH_Up","Fcl_ALL_Angry","Fcl_EYE_Joy","Fcl_MTH_A","Fcl_ALL_Sorrow"];
const gestures={
  B:["有点害羞…",3.6,5],N:["眯起眼睛",3,7],K:["哼，生气了！",3,6],L:["喜欢你！",3.8,1],
  E:["你好呀！",2.2,1],F:["好舒服呀～",2.8,2],G:["咦？吓我一跳！",2.3,3],H:["一起跳舞吧！",5,1]
};
const stops=[
  [0,-5.3,"在窗边看风景"],[5.9,-4.8,"在窗边看风景"],[5.5,2,"在客厅散步"],
  [-2,3.9,"在地毯旁伸懒腰"],[-4.5,-.5,"在茶几旁休息"],[0,0,"在地毯上发呆"]
];
export function companion(actor,model,world,viewer,faces,ball){
  actor.rotation.order="YXZ";
  const bones=new Map(),p=actor.position;
  model.updateMatrixWorld(true);
  model.traverse(b=>{
    if(!b.isBone)return;
    const inv=b.getWorldQuaternion(new T.Quaternion()).invert();
    bones.set(b.name,{b,rest:b.quaternion.clone(),x:new T.Vector3(1,0,0).applyQuaternion(inv),z:new T.Vector3(0,0,1).applyQuaternion(inv)});
  });
  const q=new T.Quaternion(),headPoint=new T.Vector3();
  const headBone=bones.get("頭")?.b;
  const bindHead=headBone?.getWorldQuaternion(new T.Quaternion()).invert();
  const fold={value:0},underQuilt={value:0};
  model.traverse(o=>{
    if(!["裙子","裙子边"].includes(o.material?.name))return;
    const toon=o.material.onBeforeCompile;
    o.material.onBeforeCompile=shader=>{
      toon.call(o.material,shader);
      shader.uniforms.seated=fold;shader.uniforms.underQuilt=underQuilt;
      // Shape the lap after skinning so thigh weights cannot pull the front hem inside.
      shader.vertexShader="uniform float seated, underQuilt;\n"+shader.vertexShader.replace("#include <skinning_vertex>",`#include <skinning_vertex>
        float skirt=1.-smoothstep(.425,.64,position.y);
        float front=smoothstep(-.02,.16,position.z);
        vec3 drape=position;
        float hem=1.-smoothstep(.22,.35,position.y);
        float lap=front*(1.-smoothstep(.14,.32,abs(position.x)));
        drape.y=max(position.y,.446+front*.019+lap*.155);
        drape.y-=smoothstep(.233,.354,position.z)*(.16+.045*hem)*front;
        drape.y+=.009*sin(position.x*58.)*skirt;
        drape.z+=front*skirt*.064;
        drape.x*=1.+skirt*.04;
        transformed=mix(transformed,drape,seated*skirt);
        transformed.z*=1.-.62*underQuilt*skirt;
      `);
    };
  });
  // Align shoulder and forearm to a world-space point on the spoon or cup.
  function reach(side,goal,mix){
    const arm=bones.get("腕"+side)?.b,elbow=bones.get("ひじ"+side)?.b,wrist=bones.get("手首"+side)?.b;
    if(!wrist||!arm||!elbow)return;
    const position=b=>b.getWorldPosition(new T.Vector3());
    const origin=position(arm),a=position(elbow).distanceTo(origin),b=position(wrist).distanceTo(position(elbow));
    const dir=goal.clone().sub(origin),d=T.MathUtils.clamp(dir.length(),.06,a+b-.001);
    dir.normalize();
    const along=(a*a-b*b+d*d)/(2*d);
    const pole=new T.Vector3(side==="R"?-.6:.6,-1,0).applyQuaternion(actor.quaternion);
    pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    const bend=origin.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    function align(parent,child,target){
      const from=position(parent),inv=parent.parent.getWorldQuaternion(new T.Quaternion()).invert();
      const rot=new T.Quaternion().setFromUnitVectors(position(child).sub(from).normalize(),target.clone().sub(from).normalize());
      parent.quaternion.slerp(inv.multiply(rot).multiply(parent.getWorldQuaternion(new T.Quaternion())),mix);
    }
    align(arm,elbow,bend);align(elbow,wrist,goal);
  }
  const emote=emotion(actor,model);
  const secondary=secondaryMotion(bones);
  function pose(name,x,z=0){
    const joint=bones.get(name);
    if(!joint)return;
    joint.b.quaternion.copy(joint.rest).multiply(q.setFromAxisAngle(joint.x,x)).multiply(q.setFromAxisAngle(joint.z,z));
  }
  const shadow=contact(.55,0x3b2816,.41);
  shadow.rotation.x=-Math.PI/2;
  actor.parent.add(shadow);
  let path=[],wait=3,mode="wander",action="",remaining=0,clock=0,stride=0,walk=0,planIn=0;
  let destination=5,stuck=0;
  const distance=()=>Math.hypot(viewer.x-p.x,viewer.z-p.z);
  const nearby=()=>distance()<3.6&&roomSegmentFree(p,viewer,world,.16);
  let activity="",progress=0,restTime=0,leaving=false,pending="",nextActivity=0;
  const routine=["mat","meal","yard","swing","sofa","bed"];
  let feedTime=0,feedQueued=false;
  function canFeed(){
    return mode!=="fetch"&&!feedQueued&&!feedTime&&
      Math.hypot(viewer.x-4.8,viewer.z-7.96)<2.95&&Math.hypot(p.x-4.8,p.z-7.96)<2.85;
  }
  function feed(){
    if(!canFeed())return false;
    if(activity!=="meal"||leaving)interact("meal");
    feedQueued=true;
    return true;
  }
  function endGame(){
    if(places[pending]?.game)pending="";
    if(!places[activity]?.game)return;
    if(progress>0)leaving=true;
    else{activity="";path=[];wait=2}
  }
  function visit(key){
    const [x,z]=places[key].approach;
    const around={...world,obstacles:[...world.obstacles,{x:viewer.x,z:viewer.z,halfX:.33,halfZ:.33,angle:0}]};
    const d=distance()||1;
    if(d<1.1){
      const away={x:viewer.x+(p.x-viewer.x)*1.19/d,z:viewer.z+(p.z-viewer.z)*1.19/d};
      const detour=roomSegmentFree(p,away,world,.54)?roomRoute(away,{x,z},around,.54):[];
      path=detour.length?[away,...detour]:[];
    }else path=roomRoute(p,{x,z},around,.54);
    if(!path.length)path=roomRoute(p,{x,z},world,.54);
    if(!path.length)return;
    mode="wander";activity=key;remaining=restTime=progress=0;leaving=false;stuck=0;
  }
  function interact(key){
    if(key!=="meal"&&(places[key]||gestures[key]||["C","T","Q"].includes(key))){feedQueued=false;feedTime=0}
    if(mode==="fetch"&&key!=="Q")return;
    if(activity){
      if(!places[key]&&!gestures[key]&&!["C","Q","T"].includes(key))return;
      if(progress>0){pending=key;leaving=true;return}
      activity="";path=[];wait=1;
    }
    if(places[key]){visit(key);return}
    if(key==="Q"){
      mode=ball.state==="flight"?"fetch":"wander";
      remaining=0;path=[];planIn=0;wait=2;stuck=0;
      return;
    }
    if(mode==="fetch")return;
    if(key==="T"||key==="C"){
      mode=key==="C"?"call":mode==="follow"?"wander":"follow";
      path=[];planIn=0;remaining=0;wait=1;
    }else if(gestures[key]&&nearby()){
      action=key;remaining=gestures[key][1];path=[];wait=1;planIn=0;
    }
  }
  function plan(goal=viewer){
    if(mode==="wander"){
      destination=(destination+1+Math.floor(Math.random()*5))%stops.length;
      const [x,z]=stops[destination];
      path=roomRoute(p,{x,z},world,.54);
      wait=2.8+Math.random()*2.5;
    }else{
      const chasing=goal!==viewer;
      const bearing=Math.atan2(p.z-goal.z,p.x-goal.x);
      const routeWorld=chasing?{...world,obstacles:[...world.obstacles,
        {x:viewer.x,z:viewer.z,halfX:.295,halfZ:.295,angle:0}]}:world;
      path=[];
      if(chasing&&!isRoomPointFree(p,routeWorld,.54)){
        const d=distance()||1;
        const away={x:viewer.x+(p.x-viewer.x)*1.08/d,z:viewer.z+(p.z-viewer.z)*1.08/d};
        if(roomSegmentFree(p,away,world,.54)){path=[away];planIn=.12;return}
        routeWorld.obstacles.pop();
      }
      // Search outwards from the direct approach, including tight corners.
      for(const radius of chasing?[.55,.72,.97,1.24]:[1.55,1.15,1.85]){
        for(let i=0;i<24&&!path.length;i++){
          const a=bearing+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/12;
          const target={x:goal.x+radius*Math.cos(a),z:goal.z+radius*Math.sin(a)};
          if(chasing&&Math.hypot(target.x-viewer.x,target.z-viewer.z)<.85)continue;
          if(isRoomPointFree(target,routeWorld,.54)&&roomSegmentFree(target,goal,world,.12))
            path=roomRoute(p,target,routeWorld,.54);
        }
        if(path.length)break;
      }
      planIn=chasing ? (ball.v.length()<.1&&path.length ? 12 : .32) : .65;
    }
  }
  const weights=new Float32Array(expressions.length);
  function tick(dt,cue=null){
    clock+=dt;planIn-=dt;
    remaining=Math.max(0,remaining-dt);
    const d=distance();
    if(activity&&!path.length){
      const seconds=activity==="bed"?2.42:places[activity].seat?1.43:.75;
      progress=T.MathUtils.clamp(progress+dt*(leaving?-1.18:1)/seconds,0,1);
      if(progress===1){
        if(activity==="meal"&&feedQueued){feedQueued=false;feedTime=.001;restTime=0}
        if(feedTime){feedTime+=dt;if(feedTime>=3.55)feedTime=0}
        else restTime+=dt;
      }
      if(!places[activity].game&&restTime>(activity==="meal"?10:activity==="bed"?18:12))leaving=true;
      if(!progress&&leaving){
        const [x,z]=places[activity].approach;
        p.set(x,.045,z);
        activity="";leaving=false;wait=2;
        const key=pending;pending="";
        if(key)interact(key);
      }
    }
    if(!remaining&&!activity){
      if(mode==="fetch"){
        if(ball.state==="flight"){
          const gap=Math.hypot(p.x-ball.p.x,p.z-ball.p.z);
          if(gap<1.26&&ball.p.y<.32&&ball.v.length()<1.15&&roomSegmentFree(p,ball.p,world,.12)
            &&(gap<.61||!path.length)){
            path=[];ball.enter("pickup");planIn=0;
          }else if(planIn<=0&&ball.p.y<1.4)plan(ball.p);
        }else if(ball.state==="carry"){
          if(d<1.95&&nearby()&&(!path.length||d<1.56)){path=[];ball.enter("give")}
          else if(planIn<=0){
            plan();
            if(!path.length&&nearby()&&d<2)ball.enter("give");
          }
        }else if(ball.state==="held"){mode="wander";wait=3;interact("E")}
      }else if(mode!=="wander"){
        if(d<1.95&&nearby()){
          path=[];
          if(mode==="call"){mode="wander";interact("E")}
        }else if(planIn<=0)plan();
      }else if(!path.length&&(wait-=dt)<=0){
        if(world.animate&&nextActivity%2===0)visit(routine[(nextActivity/2)%routine.length]);
        else plan();
        nextActivity++;
      }
    }
    const target=path[0];
    let speed=0;
    if(target&&!remaining){
      const dx=target.x-p.x,dz=target.z-p.z,len=Math.hypot(dx,dz)||.0001;
      const step=Math.min(len,dt*(activity?1.76:mode==="wander"?1.03:mode==="fetch"?1.94:1.58));
      const x=p.x+step*dx/len,z=p.z+step*dz/len;
      if(Math.hypot(viewer.x-x,viewer.z-z)>.82){
        p.set(x,0,z);stride+=step*9.2;speed=1;stuck=0;
        if(len<=step+.001)path.shift();
      }else if((stuck+=dt)>.55){path=[];wait=.3;stuck=0;planIn=0;if(activity){const key=activity;activity="";visit(key)}}
    }
    const watchingBall=mode==="fetch"&&(ball.state==="flight"||ball.state==="pickup");
    const look=target&&!remaining?target:watchingBall?ball.p:(d<4||remaining||mode!=="wander")?viewer:null;
    const place=places[activity],amount=T.MathUtils.smoothstep(progress,0,1);
    const {lift:spoon,drink,angle:arc,spoon:utensil,cup,swing:seatRig,feed:grasp=0,serve=0}=world.animate?.(activity,restTime,amount,feedTime)??{lift:0,drink:0,angle:0};
    const ease=T.MathUtils.smoothstep;
    const sleep=activity==="bed"?ease(progress,.48,1):0;
    const sit=place?.seat?ease(progress,.19,.84)*(1-sleep):0;
    const bend=place?.seat?Math.sin(Math.PI*progress):0;
    const meal=activity==="meal"?amount:0;
    const angle=place&&!target?place.yaw:look?Math.atan2(look.x-p.x,look.z-p.z):destination<2?Math.PI:actor.rotation.y;
    const diff=angle-actor.rotation.y;
    const turn=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-8*dt));
    actor.rotation.y+=turn;
    walk=T.MathUtils.damp(walk,speed,12,dt);
    const gesture=remaining?gestures[action]:null;
    const amp=gesture?Math.min(1,remaining*4,(gesture[1]-remaining)*5):0;
    // The remote layer never changes the route, task timer or player interaction.
    const blend=cue?Math.min(1,cue.elapsed*5,cue.left*5):0;
    const motion=cue?.action;
    const free=mode!=="fetch"&&!amount&&!gesture;
    const strength=free?blend:0;
    const dance=action==="H"&&gesture?amp:motion==="dance"?strength:0;
    const canWave=free||(!gesture&&["sofa","mat","yard"].includes(activity));
    const wave=action==="E"&&gesture?amp:motion==="wave"&&canWave?blend:0;
    const pet=action==="F"?amp:0;
    const nod=motion==="nod"?blend*.24*Math.sin(clock*7):0;
    const shake=motion==="shake"?blend*.24*Math.sin(clock*8):0;
    const beat=Math.sin(clock*7),swing=Math.sin(stride)*walk;
    const jump=motion==="jump"&&free ? .23*Math.sin(Math.PI*Math.min(1,cue.elapsed/.65))
      :action==="G"&&remaining>1.65 ? .18*Math.sin(Math.PI*(2.3-remaining)/.65) : 0;
    const crouch=ball?.state==="pickup"?Math.sin(Math.PI*Math.min(1,ball.age/.85)):0;
    const carry=ball?.state==="carry"?1:ball?.state==="pickup"?T.MathUtils.smoothstep(ball.age,0,.38):ball?.state==="give"?1-T.MathUtils.smoothstep(ball.age,.1,.48):0;
    actor.position.y=.045-.029*walk*Math.abs(swing)+dance*.086*Math.abs(beat)+jump-.165*crouch;
    if(place?.seat&&!target){
      const [x,h,z]=place.seat,[ax,az]=place.approach;
      const travel=ease(progress,.08,.91);
      p.x=T.MathUtils.lerp(ax,x,travel);
      p.z=T.MathUtils.lerp(az,z,travel)-3.55*Math.sin(arc);
      // Lift over the front lip, fold the knees, then settle under gravity.
      const height=ease(progress,.08,.77);
      p.y=T.MathUtils.lerp(p.y,h-.433,height)+(.075+Math.max(0,h-.46)*.55)*bend*bend+3.55*(1-Math.cos(arc));
      if(activity==="bed"){
        const climb=ease(progress,.04,.51);
        p.y=.045+.431*climb+.69*sleep+.09*bend;
        p.x=T.MathUtils.lerp(ax,-8.45,climb)-1.03*ease(progress,.46,1);
      }
    }
    actor.rotation.x=-Math.PI*.5*sleep+arc*.6;
    actor.rotation.z=activity==="bed"?.18*bend:0;
    shadow.visible=amount<.82;shadow.material.opacity=.41*(1-amount);
    shadow.position.set(p.x,surfaceY(p,world)+.009,p.z);
    for(const [side,s] of [["L",1],["R",-1]]){
      const lift=Math.max(0,s*Math.cos(stride))*walk;
      const knee=.085+.97*lift+.16*walk*Math.abs(swing)+.2*dance+1.65*crouch;
      const thigh=-s*.36*swing-.53*knee;
      const legsOut=activity==="mat";
      const seatedThigh=legsOut?-1.51:-1.49+.105*Math.sin(clock*3)*Math.abs(arc);
      pose("足D"+side,T.MathUtils.lerp(thigh,seatedThigh,sit),s*.055*sit);
      pose("ひざD"+side,T.MathUtils.lerp(knee,legsOut?.28:1.31,sit));
      pose("足首D"+side,T.MathUtils.lerp(-thigh-knee+.28*lift,legsOut?.54:.055,sit));
      const hand=side==="R"?wave:0;
      const raise=side==="R"?spoon:drink;
      const hold=carry||meal*(1-grasp);
      // Relax at the shoulder, with a small forward bend to clear the skirt.
      const relax=(1-walk*.58)*(1-hand)*(1-dance)*(1-sit)*(1-hold);
      pose("腕"+side,T.MathUtils.lerp(s*.42*swing-.36*hand-.46*sit-.53*relax,-1.12+.54*crouch-.36*raise,hold),
        s*T.MathUtils.lerp(-.34-.35*relax+hand*1.35+dance*(1.05+.57*s*beat),-.73,hold));
      pose("手首"+side,.17*relax,-s*.215*relax);
      pose("ひじ"+side,-.24+.12*relax-.16*pet-.47*hold-.83*raise,s*(hand*(.82+.38*Math.sin(clock*13))-.17*hold+.16*relax));
    }
    pose("頭",nod-.093*serve+.11*bend+.045*Math.sin(clock*2)+wave*.18*Math.sin(clock*6)+pet*.19,pet*.23+beat*dance*.17+.04*Math.sin(clock));
    const skull=bones.get("頭");
    if(skull&&shake)skull.b.rotateY(shake);
    pose("上半身",.236*bend+.069*serve+.04*walk+.015*Math.sin(clock*2)+.69*crouch,dance*.13*beat+.04*swing);
    fold.value=sit;underQuilt.value=sleep;
    if(meal&&!feedTime){
      reach("R",utensil.localToWorld(new T.Vector3(0,0,-.22)),meal);
      reach("L",cup.localToWorld(new T.Vector3(.085,0,0)),meal*Math.min(1,drink*4));
    }
    if(activity==="swing"&&sit){
      for(const [side,sign] of [["L",-1],["R",1]]){
        reach(side,seatRig.localToWorld(new T.Vector3(sign*.455,-3.12,-.13)),sit);
      }
    }
    secondary(dt,clock,turn/Math.max(dt,.001),walk,stride,dance);
    weights.fill(0);
    weights[0]=Math.max(0,1-Math.abs(clock%3.8-1.9)*10)*(1-amp);

    if(sleep)weights[0]=sleep;
    else if(feedTime){
      weights[8]=serve*.84*(1-ease(feedTime,1.86,2.15));
      weights[1]=.82*ease(feedTime,1.95,2.4)*(1-ease(feedTime,3,3.55));
    }else if(meal)weights[8]=spoon*.66+drink*.25;
    else if(carry)weights[2]=carry*.65;
    else if(gesture)weights[gesture[2]]=amp*.85;
    else if(!target){
      weights[5]=.48;
      weights[4]=Math.max(0,1-Math.abs(wait-1.2)*3);
    }
    if(cue?.expression){
      for(let i=0;i<weights.length;i++)weights[i]*=1-blend;
      const index={smile:5,happy:1,blush:5,squint:7,angry:6,love:1,surprised:3,sad:9,wink:4}[cue.expression];
      if(index!==undefined)weights[index]+=blend*.9;
      emote(({love:"L",blush:"B"})[cue.expression],blend,clock);
    }else emote(action,amp,clock);
    if(cue?.text&&!meal&&!sleep)weights[8]+=blend*.16*(1+Math.sin(clock*19));
    if(model.userData.starEyes&&(cue?.expression==="love"||(!cue?.expression&&action==="L"&&amp))){
      weights[5]=weights[1];weights[1]=0;
    }
    for(const face of faces)for(let i=0;i<weights.length;i++)face[i]=T.MathUtils.damp(face[i],weights[i],24,dt);
    model.userData.animate?.(cue?.expression||action,cue?.expression?blend:amp,clock);
    const near=nearby()||(amount>0&&distance()<3.6);
    if(feedTime)return {near,following:false,label:feedTime<2?"等你喂一口":"好吃！",touch:{key:"feed",spoon:utensil,grasp}};
    if(activity)return {near,following:false,label:target?(p.z>11?"在小院散步 · 去":"在客厅散步 · 去")+place.name:leaving?"正在起身":activity==="meal"&&restTime>6?"在喝水":place.label};
    if(mode==="fetch")return {near,following:false,label:({flight:"追皮球！",pickup:"捡到啦！",carry:"把球带回来",give:"给你，再玩一次！"})[ball.state]};
    const head=bones.get("頭")?.b;
    const touch=head&&gesture&&["F","G"].includes(action)?
      {key:action,time:gesture[1]-remaining,left:remaining,head:head.getWorldPosition(headPoint)}:null;
    return {near,touch,following:mode==="follow",label:gesture?gesture[0]:mode==="call"?"这就来！":mode==="follow"?"跟着你":target?"在客厅散步":near?"正在看你":stops[destination][2]};
  }
  // Suspend the activity in place, including travel, eating and swing timers.
  // Keep the original pose so resuming doesn't restart the task.
  let listening=null;
  const lookOrigin=new T.Vector3(),lookRotation=new T.Quaternion(),localHead=new T.Quaternion();
  const headRest=bindHead?.clone().invert(),up=new T.Vector3(0,1,0),angles=new T.Euler();
  function listen(dt){
    if(!listening){
      listening={body:actor.quaternion.clone(),head:headBone?.quaternion.clone(),
        eyes:faces.map(face=>face.slice())};
    }
    const dx=viewer.x-p.x,dz=viewer.z-p.z;
    const yaw=Math.atan2(dx,dz);
    if(!progress){
      lookRotation.setFromAxisAngle(up,yaw);
      actor.quaternion.slerp(lookRotation,1-Math.exp(-12*dt));
    }
    if(!headBone)return;
    headBone.getWorldPosition(lookOrigin);
    const pitch=Math.atan2(viewer.y-lookOrigin.y-.08,Math.hypot(viewer.x-lookOrigin.x,viewer.z-lookOrigin.z));
    const headYaw=Math.atan2(viewer.x-lookOrigin.x,viewer.z-lookOrigin.z);
    lookRotation.setFromEuler(angles.set(-pitch,headYaw,0,"YXZ")).multiply(headRest);
    headBone.parent.getWorldQuaternion(localHead).invert().multiply(lookRotation);
    headBone.quaternion.slerp(localHead,1-Math.exp(-15*dt));
    for(const face of faces)for(const i of [0,1,2,4,7,8])face[i]=T.MathUtils.damp(face[i],0,15,dt);
    model.userData.animate?.("",0,clock);
  }
  function resume(){
    if(!listening)return;
    if(progress)actor.quaternion.copy(listening.body);
    if(headBone)headBone.quaternion.copy(listening.head);
    faces.forEach((face,j)=>listening.eyes[j].forEach((weight,i)=>face[i]=weight));
    listening=null;
  }
  return {tick,listen,resume,interact,feed,canFeed,endGame,
    playStone(point,mix){
      const aim=point.clone().add(new T.Vector3(0,.065,-.055));
      pose("上半身",.235*mix,-.09*mix);
      pose("頭",.11*mix);
      reach("R",aim,mix);
      pose("手首R",-.34*mix);
      return bones.get("手首R")?.b.getWorldPosition(new T.Vector3());
    },
    seated:key=>activity===key&&progress===1&&!leaving,
    eyePose(camera){
      if(!headBone)return;
      headBone.getWorldPosition(camera.position);
      headBone.getWorldQuaternion(camera.quaternion).multiply(bindHead);
      camera.position.add(new T.Vector3(0,.087,.15).applyQuaternion(camera.quaternion));
      camera.rotateY(Math.PI);camera.rotateX(-.085);
    },
    headPosition(out){
    const head=bones.get("頭")?.b;
    if(head)head.getWorldPosition(out);
    else out.copy(p).y+=1;
    out.y+=.61;
    return out;
  },dispose(){shadow.removeFromParent();shadow.geometry.dispose();shadow.material.dispose()}};
}
