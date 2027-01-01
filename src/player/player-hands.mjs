import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

// The glove frame points along +Y, with the back of the hand facing +Z.
export function glove(side){
  const parts=[];
  function piece(g,x,y,z,color,tilt=0,curl=0){
    if(g.index)g=g.toNonIndexed();
    g.deleteAttribute("uv");
    g.rotateX(curl).rotateZ(tilt).translate(x,y,z);
    const tint=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i);
    g.setAttribute("color",new T.BufferAttribute(colors,3));
    parts.push(g);
  }
  const white=0xfff4df;
  piece(new RoundedBoxGeometry(.116,.124,.061,3,.029),0,0,0,white);
  piece(new T.CylinderGeometry(.047,.04,.071,16).scale(1,1,.61),0,-.058,0,white);
  for(const [y,h,r,col] of [[-.102,.046,.055,0x184466],[-.079,.012,.056,0x55c9c2],[-.115,.006,.056,0xffbf54]])
    piece(new T.CylinderGeometry(r,r,h,24).scale(1,1,.75),0,y,0,col);
  piece(new T.SphereGeometry(.012,12,8).scale(1,1,.36),0,-.098,.041,0xffc45b);
  piece(new T.CapsuleGeometry(.022,.057,6,12),-side*.056,.001,-.016,white,side*.62,-.49);
  piece(new T.CapsuleGeometry(.019,.036,6,12),-side*.074,.036,-.041,white,side*.12,-.84);
  const root=new T.Group();
  root.name=side===1?"PlayerGloveRight":"PlayerGloveLeft";
  const material=new T.MeshLambertMaterial({vertexColors:true});
  root.add(new T.Mesh(mergeGeometries(parts),material));
  const fingers=[];
  for(const [i,length] of [.087,.096,.086,.067].entries()){
    const r=.015-i*.0007;
    const base=new T.Group(),tip=new T.Group();
    base.position.set(side*(i-1.5)*.026,.044-(i===3?.009:0),0);
    const segment=(size,radius)=>{
      const g=new T.CapsuleGeometry(radius,size-radius,5,10).translate(0,size*.5,0);
      g.setAttribute("color",new T.Float32BufferAttribute(Array(g.attributes.position.count).fill(new T.Color(white).toArray()).flat(),3));
      return new T.Mesh(g,material);
    };
    base.add(segment(length*.51,r));
    tip.position.y=length*.51;
    tip.add(segment(length*.49,r*.96));
    base.add(tip);root.add(base);
    fingers.push({base,tip});
  }
  return {root,side,fingers};
}

export function playerHands(scene,camera,actor,ball){
  const pair=[glove(-1),glove(1)];
  for(const {root} of pair){root.visible=false;scene.add(root)}

  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),basis=new T.Matrix4();
  const point=new T.Vector3(),home=new T.Vector3(),target=new T.Vector3();
  function update(touch){
    const holding=ball.state==="held",giving=ball.state==="give",release=ball.state==="flight"&&ball.age<.29;
    const lowering=ball.state==="lower",grip=holding||giving||release||lowering;
    const show=grip||!!touch;
    const feed=touch?.key==="feed";
    for(const {root,side} of pair)root.visible=show&&(!feed||side===1);
    if(!show)return;

    const pet=touch?.key==="F",t=touch?.time??0;
    const reach=feed?touch.grasp:grip?1:T.MathUtils.smoothstep(t,0,.38)*(1-T.MathUtils.smoothstep(.36-touch.left,0,.36));
    for(const {root,side:s,fingers} of pair){
      if(feed){
        touch.spoon.localToWorld(target.set(0,0,-.257));
        home.set(.3,-.29,-.66).applyQuaternion(camera.quaternion).add(camera.position);
        root.position.lerpVectors(home,target,reach);
        y.set(0,.25,1).applyQuaternion(touch.spoon.quaternion);
        z.set(.35,.88,-.22);
        root.scale.setScalar(1.22*reach);
      }else if(grip){
        const close=holding?T.MathUtils.smoothstep(ball.age,0,.19):giving?T.MathUtils.smoothstep(ball.age,.12,.46):1-T.MathUtils.smoothstep(ball.age,0,.29);
        const opening=giving?1-close:holding?1-close:0;
        const handoff=release?1-close:0;
        // Relative to the camera so rapid mouse turns never leave the ball behind.
        target.set(.045+s*(.179+.11*opening+.08*handoff),-.219-.23*opening+.08*handoff,-.815-.15*handoff);
        root.position.copy(target.applyQuaternion(camera.quaternion).add(camera.position));
        y.set(-s*.12,.63,-.765).applyQuaternion(camera.quaternion);
        z.set(s,-.25,-.18).applyQuaternion(camera.quaternion);
        root.scale.setScalar(release?close:lowering?1-T.MathUtils.smoothstep(ball.age,.26,.42):1);
        if(lowering)root.position.copy(ball.p).add(point.set(s*.179,-.05,.045).applyQuaternion(camera.quaternion));
      }else{
        const phase=t*7+s*.94;
        const sweep=pet?.053*Math.sin(phase):.035*Math.cos(phase*1.42);
        // Follow the actual posed head, including its tilt and the teasing jump.
        const local=pet?[s*(.159+sweep),.396+.015*Math.sin(phase),.227]:[s*(.296+sweep),.004,.207];
        point.set(...local).applyQuaternion(actor.quaternion);
        target.copy(touch.head).add(point);
        home.set(s*.34,-.26,-.62).applyQuaternion(camera.quaternion).add(camera.position);
        root.position.lerpVectors(home,target,reach);
        y.set(-s*(pet?.85:.89),pet?.08:.24,pet?-.51:-.38).applyQuaternion(actor.quaternion);
        z.set(s*.24,pet?.96:.41,pet?.36:.9).applyQuaternion(actor.quaternion);
        root.scale.setScalar(1.2*reach);
      }
      y.normalize();x.crossVectors(y,z).normalize();z.crossVectors(x,y);
      root.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));
      for(const [i,{base,tip}] of fingers.entries()){
        const curl=feed?.87:grip?.32:pet?.14+.08*Math.sin(t*7+i*.3):i===0?.035:1.08;
        base.rotation.set(-curl,0,(1.5-i)*s*.054);
        tip.rotation.x=-curl*1.25;
      }
    }
  }
  return {update,dispose(){
    for(const {root} of pair){
      root.removeFromParent();
      root.traverse(o=>o.geometry?.dispose());
      root.children[0].material.dispose();
    }
  }};
}
