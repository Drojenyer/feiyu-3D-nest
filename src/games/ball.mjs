import {contact,surfaceY} from "../world/contact.mjs";
import * as T from "three";
import {roomSegmentFree} from "../world/navigation.mjs";

const radius=.17;
export function playBall(scene,world,camera){
  const geometry=new T.SphereGeometry(radius,32,20);
  const colors=[];
  for(let i=0;i<geometry.attributes.uv.count;i++){
    const u=geometry.attributes.uv.getX(i),v=geometry.attributes.uv.getY(i);
    const c=v<.12||v>.88?0xffcc48:[0xee503e,0xfff2c5,0x2c91bb,0xfff2c5][Math.round(u*8)%4];
    colors.push(...new T.Color(c).toArray());
  }
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.42}));
  const shadow=contact(.298,0x35210f,.39);
  shadow.rotation.x=-Math.PI/2;
  scene.add(mesh,shadow);
  const p=mesh.position,v=new T.Vector3(),hand=new T.Vector3(),start=new T.Vector3(),normal=new T.Vector3();
  const ray=new T.Raycaster();
  function hit(x,y){
    camera.updateMatrixWorld();
    mesh.updateMatrixWorld();
    ray.setFromCamera({x,y},camera);
    return ray.intersectObject(mesh,false).length>0;
  }
  p.set(1.05,.212,.82);
  let state="floor",age=0;
  function enter(next){state=next;age=0;start.copy(p)}
  function canGrab(){
    return (state==="floor"||state==="flight")&&Math.hypot(p.x-camera.position.x,p.z-camera.position.z)<2.35&&p.y<2.1&&roomSegmentFree(camera.position,p,world,.12);
  }
  function holdPoint(){
    return hand.set(.045,-.17,-.86).applyQuaternion(camera.quaternion).add(camera.position);
  }
  function use(){
    if(canGrab()){enter("held");p.copy(holdPoint());return true}
    if(state!=="held")return false;
    camera.getWorldDirection(v).multiplyScalar(8.6);
    v.y+=2.95;
    // Start at the visible hand unless a nearby wall blocks the release.
    if(!roomSegmentFree(camera.position,p,world,radius))p.copy(camera.position);
    enter("flight");return true;
  }
  function drop(actor){
    if(state!=="held")return;
    camera.getWorldDirection(hand);hand.y=0;hand.normalize();
    const angle=Math.atan2(hand.x,hand.z);
    const spot=camera.position.clone();
    for(const r of [.85,.57,.3,0]){
      for(const a of [0,.6,-.6,1.3,-1.3,Math.PI]){
        spot.set(camera.position.x+r*Math.sin(angle+a),0,camera.position.z+r*Math.cos(angle+a));
        if(!roomSegmentFree(camera.position,spot,world,radius)||(actor&&Math.hypot(spot.x-actor.position.x,spot.z-actor.position.z)<.52))continue;
        spot.y=surfaceY(spot,world)+radius;
        enter("lower");hand.copy(spot);v.set(0,0,0);return;
      }
    }
  }
  function bounce(nx,ny,nz,depth,restitution){
    normal.set(nx,ny,nz);
    p.addScaledVector(normal,depth);
    const speed=v.dot(normal);
    if(speed<0)v.addScaledVector(normal,-speed*(1+restitution));
  }
  function step(h){
    v.y-=9.81*h;
    p.addScaledVector(v,h);
    const b=world.bounds;
    for(const [k,min,max] of [["x",b.minX,b.maxX],["z",b.minZ,b.maxZ]]){
      if(p[k]<min+radius||p[k]>max-radius){
        p[k]=T.MathUtils.clamp(p[k],min+radius,max-radius);
        v[k]*=-.63;
      }
    }
    if(p.z<11&&p.y>5.48-radius)bounce(0,-1,0,p.y+radius-5.48,.58);
    for(const o of world.obstacles){
      const dx=p.x-o.x,dz=p.z-o.z;
      if(Math.abs(dx)>o.halfX+radius||Math.abs(dz)>o.halfZ+radius||p.y>o.height+radius)continue;
      const x=dx-T.MathUtils.clamp(dx,-o.halfX,o.halfX),z=dz-T.MathUtils.clamp(dz,-o.halfZ,o.halfZ);
      const y=Math.max(0,p.y-o.height),len=Math.hypot(x,y,z);
      if(len>=radius)continue;
      if(len>0)bounce(x/len,y/len,z/len,radius-len,.53);
      else if(o.halfX-Math.abs(dx)<o.halfZ-Math.abs(dz))bounce(Math.sign(dx)||1,0,0,o.halfX-Math.abs(dx)+radius,.55);
      else bounce(0,0,Math.sign(dz)||1,o.halfZ-Math.abs(dz)+radius,.55);
      // Nudge a nearly stationary ball towards the edge of a soft cushion.
      if(y>0&&Math.hypot(v.x,v.z)<.55)v.z+=(o.z>0?-1:1)*h*2;
    }
    const floor=surfaceY(p,world);
    if(p.y<floor+radius){
      bounce(0,1,0,floor+radius-p.y,Math.abs(v.y)<.58?0:.58);
      const drag=Math.max(0,1-2.6*h/Math.max(.001,Math.hypot(v.x,v.z)));
      v.x*=drag;v.z*=drag;
    }
    mesh.rotateOnWorldAxis(normal.set(v.z,0,-v.x).normalize(),Math.hypot(v.x,v.z)*h/radius);
  }
  function tick(dt,actor,solo=false){
    if(state==="flight"){
      const count=Math.ceil(dt*120);
      for(let i=0;i<count;i++)step(dt/count);
      if(solo&&v.lengthSq()<.001)enter("floor");
    }else if(state==="lower"){
      p.lerpVectors(start,hand,T.MathUtils.smoothstep(age,0,.42));
      if(age>=.42)enter("floor");
    }else if(state==="held")p.copy(holdPoint());
    else if(state==="pickup"&&age>.9)enter("carry");
    else if(state==="give"){
      p.lerpVectors(start,holdPoint(),T.MathUtils.smoothstep(age,0,.48));
      if(age>.48)enter("held");
    }
    age+=dt;
    sync(actor);
  }
  function sync(actor){
    if(state==="pickup"||state==="carry"){
      hand.set(0,.81,.39).applyQuaternion(actor.quaternion).add(actor.position);
      if(state==="carry")p.copy(hand);
      else p.lerpVectors(start,hand,T.MathUtils.smoothstep(age,.3,.86));
    }
    shadow.position.set(p.x,surfaceY(p,world)+.009,p.z);
    shadow.material.opacity=.52/(1+p.y*1.7);
    shadow.visible=state!=="held";
  }
  return {p,v,tick,sync,hit,use,drop,enter,canGrab,get state(){return state},get age(){return age},
    dispose(){for(const o of [mesh,shadow]){o.removeFromParent();o.geometry.dispose();o.material.dispose()}}};
}
