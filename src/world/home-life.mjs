import {tables,tableLayout} from "../games/tables.mjs";
import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

// Approach positions are free floor cells. The seat itself may be inside furniture.
export const places={
  ...Object.fromEntries(Object.entries(tables).map(([k,{x,z,name}])=>[k,{name,game:true,approach:[x,z-2.24],seat:[x,.48,z-.942],yaw:0,label:"正在玩"+name}])),
  mat:{name:"坐垫",approach:[-3.25,5.33],seat:[-3.25,.26,6.35],yaw:Math.PI,label:"在坐垫上休息"},
  sofa:{name:"沙发",approach:[-4.65,-3.3],seat:[-4.65,.79,-3.99],yaw:0,label:"在沙发上休息"},
  meal:{name:"餐桌",approach:[4.8,5.68],seat:[4.8,.5,7.014],yaw:0,label:"在吃白米饭"},
  bed:{name:"床",approach:[-7.42,8.2],seat:[-9.48,.81,8.28],yaw:Math.PI,label:"在床上打盹"},
  yard:{name:"小院",approach:[-3.6,17.2],yaw:Math.PI,label:"在院子里看花"},
  swing:{name:"秋千",approach:[0,21.4],seat:[0,.62,22.8],yaw:Math.PI,label:"在树下荡秋千"}
};
export function furnish(scene,world,{box,cylinder,oval,block}){
  tableLayout(world);
  const oak=0xb47b4e,linen=0xffedc8,blue=0x518d9a;
  const obstacle=(x,z,w,d,height)=>world.obstacles.push({x,z,halfX:w/2,halfZ:d/2,angle:0,height});
  for(const s of [-1,1]){
    box(0xf2d9b9,s*6.9,2.75,11,10.2,5.5,.26);
    obstacle(s*6.9,11,10.2,.26,6);
    box(oak,s*1.83,1.8,11,.18,3.6,.42);
    box(0xffe2a3,s*2.28,2.36,10.78,.31,.57,.22,.08);
    for(let i=0;i<3;i++)box(0x965736,s*(1.9+i*.37),1.72,11.3,.31,3.44,.11);
  }
  box(0xf2d9b9,0,4.53,11,3.6,1.95,.26);
  box(oak,0,3.58,11,3.93,.25,.45);
  box(0x986238,0,.025,11,3.6,.05,.45);
  block(-3.25,6.65,1.55,1.55,.26);
  cylinder(0xb45b42,-3.25,.11,6.65,.84,.2);
  cylinder(0xffc267,-3.25,.22,6.65,.83,.08);
  for(let i=0;i<12;i++)oval(linen,-3.25+.66*Math.sin(i*Math.PI/6),.26,6.65+.66*Math.cos(i*Math.PI/6),.05,.015,.05);
  // Bed, folded quilt and striped throw.
  block(-9.48,8.2,2.7,4.05,1);
  box(oak,-9.48,.36,8.2,2.7,.63,4.05,.12);
  box(oak,-9.48,1.03,10.13,2.75,1.92,.18,.08);
  box(linen,-9.48,.71,8.2,2.65,.34,3.95,.16);
  box(blue,-9.48,.86,7.2,2.68,.24,1.98,.12);
  for(let i=0;i<4;i++)box(0x92c8bf,-9.48,.982,6.52+i*.31,2.48,.02,.085);
  box(0xfff5de,-9.48,.937,9.46,1.94,.28,.87,.135);
  // Dining bench and place setting.
  block(4.8,6.8,1.14,.76,.5);
  box(blue,4.8,.4,6.8,1.14,.2,.76,.085);
  block(4.8,7.96,3.1,1.54,.729);
  box(oak,4.8,.67,7.96,3.1,.11,1.54,.065);
  for(const s of [-1,1])for(const t of [-1,1]){
    cylinder(oak,4.8+s*.42,.17,6.8+t*.28,.054,.34);
    cylinder(oak,4.8+s*1.34,.32,7.96+t*.58,.075,.64);
  }
  box(0xe39b66,4.8,.737,7.76,1.7,.018,1);
  cylinder(0xfffaf0,4.75,.813,7.39,.159,.137,.087);
  cylinder(blue,4.75,.862,7.39,.16,.021);
  const item=(geo,c,parent=scene)=>{
    const o=new T.Mesh(geo,new T.MeshLambertMaterial({color:c}));parent.add(o);return o;
  };
  const quilt=item(new RoundedBoxGeometry(1.51,.59,1.58,6,.245),0x67a8ad);
  quilt.position.set(-9.48,1.232,8.31);
  const blanket=quilt.geometry.attributes.position;
  for(let i=0;i<blanket.count;i++){
    const x=blanket.getX(i),z=blanket.getZ(i);
    blanket.setY(i,blanket.getY(i)+.036*Math.cos(12*x+3*z)-.17*Math.pow(x/.72,2));
  }
  quilt.geometry.computeVertexNormals();
  const trim=item(new RoundedBoxGeometry(1.22,.09,.16,2,.04),linen,quilt);
  trim.position.set(0,.251,.536);
  const rice=item(new T.SphereGeometry(.144,24,12),0xffffff);
  rice.position.set(4.75,.874,7.39);
  for(let i=0;i<28;i++){
    const a=i*2.4,r=.12*Math.sqrt(i/28);
    const grain=item(new T.SphereGeometry(.015,6,4),i%2?0xfffaec:0xffffff,rice);
    grain.position.set(Math.sin(a)*r,Math.sqrt(.0207-r*r),Math.cos(a)*r);grain.scale.set(1,1.4,1.6);
  }
  const cup=new T.Group();scene.add(cup);
  const glass=item(new T.CylinderGeometry(.11,.09,.29,20,1,true),0xd3f7ff,cup);
  Object.assign(glass.material,{transparent:true,opacity:.46,side:T.DoubleSide,depthWrite:false});
  const water=item(new T.CylinderGeometry(.099,.088,.21,20),0x60c9e4,cup);
  cup.scale.setScalar(.74);
  const spoon=new T.Group();scene.add(spoon);
  item(new T.SphereGeometry(.06,12,8),0xe2e6de,spoon).scale.set(1,.35,1.3);
  const handle=item(new T.BoxGeometry(.024,.022,.3),0x986239,spoon);
  handle.position.z=-.17;
  const bite=item(new T.SphereGeometry(.05,8,6),0xffffff,spoon);
  bite.position.y=.038;
  // Lawn, boundary, flower drifts and trees beyond the fence.
  box(0x90bf65,0,-.125,23,70,.24,28);
  for(let i=0;i<8;i++)oval(0xe5cf9e,Math.sin(i*.75)*.49,.004,12+i*1.17,.85,.016,.49);
  for(const s of [-1,1]){
    for(let j=0;j<=30;j++)box(linen,s*12,.61,11+j*.6,.14,1.23,.44,.055);
    for(const h of [.34,.89])box(oak,s*12,h,20,.19,.13,18);
  }
  for(let j=-20;j<=20;j++)box(linen,j*.6,.61,29,.44,1.22,.14,.055);
  for(const h of [.34,.89])box(oak,0,h,29,24,.13,.2);
  let seed=28;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function tree(x,z,size){
    const h=size*4.7;
    cylinder(0x885738,x,h/2,z,.27*size,h,.53*size);
    for(let j=0;j<6;j++){
      const a=j*2.4;
      oval([0x57924e,0x7da950,0x4f935c][j%3],x+1.42*size*Math.sin(a),h+size*(.75+random()),z+1.43*size*Math.cos(a),2*size,1.85*size,2*size);
    }
    oval(0x6eaa57,x,.008,z,2.4*size,.014,1.76*size);
  }
  for(let j=0;j<14;j++)tree(-22+j*3.6,32+random()*4,.75+random()*.72);
  for(const s of [-1,1]){
    tree(s*3.1,23.1,1);obstacle(s*3.1,23.1,1.06,1.06,7);
    for(let j=0;j<6;j++)tree(s*(14+random()*3),10+4*j,.94+random()*.6);
    for(let i=0;i<15;i++){
      const x=s*(3.23+random()*1.12),z=22.75+random()*1.6;
      oval(i%2?0x589c45:0x71b74c,x,.15,z,.42,.25+random()*.18,.37);
      for(let k=0;k<3;k++)box([0xffdf8c,0xff9c95,0xffeed9][k],x+.12*k,.39+random()*.1,z-.16,.12,.106,.12);
    }
    for(let j=0;j<76;j++){
      const x=s*(6+random()*9),z=12+random()*18,h=.22+random()*.37;
      cylinder(0x448453,x,h/2,z,.018,h);
      const c=[0xff9a88,0xffe494,0xfefae5,0xbda4df][j%4];
      for(let k=0;k<5;k++)box(c,x+.077*Math.sin(k*1.257),h,z+.077*Math.cos(k*1.257),.094,.065,.094);
      box(0xe7a531,x,h+.035,z,.085,.073,.085);
    }
  }
  box(0x825337,0,4.21,23.1,6.6,.24,.28,.09);
  const swing=new T.Group();world.swing=swing;scene.add(swing);swing.position.set(0,4.11,23.1);
  for(const s of [-1,1])item(new T.CylinderGeometry(.025,.025,3.55,10),0xc28e4f,swing).position.set(s*.46,-1.77,-.13);
  item(new T.BoxGeometry(1.14,.13,.73),oak,swing).position.y=-3.55;
  obstacle(0,23.1,1.2,1.7,.65);
  world.quilt=quilt;
  world.animate=(activity,t,amount,feed=0)=>{
    const feeding=feed>0,step=T.MathUtils.smoothstep;
    quilt.visible=activity==="bed"&&amount>.72;
    quilt.scale.z=step(amount,.72,1);
    quilt.position.z=7.62+.824*quilt.scale.z;
    const ride=activity==="swing"?amount:0;
    swing.rotation.x=.23*Math.sin(t*1.67)*ride;
    const eating=activity==="meal"?amount:0;
    const lift=feeding?0:eating*(t<6?Math.sin(t*Math.PI/2)**2:0);
    const drink=feeding?0:eating*Math.sin(Math.PI*T.MathUtils.clamp((t-6)/3,0,1));
    rice.scale.y=.53-eating*.46*Math.min(t/6,1);
    spoon.position.set(4.45+.3*eating+.05*lift,.78+.177*eating+.104*lift,7.62-.23*eating-.224*lift);
    spoon.rotation.set(0,eating*(.54+1.56*lift),0);spoon.rotateX(-.65*lift);bite.visible=lift>.22&&lift<.96;
    cup.position.set(5.15-.30*drink,.86+.154*drink,7.46-.26*drink);
    cup.rotation.x=-.63*drink;
    water.scale.y=1-.64*eating*T.MathUtils.clamp((t-7)/1.5,0,1);
    water.position.y=-.14+.105*water.scale.y;
    if(feeding){
      const scoop=step(feed,0,.65),serve=step(feed,.65,1.65)-step(feed,2.15,3.06);
      const hold=scoop*(1-step(feed,3.02,3.55));
      spoon.position.set(4.75+.05*serve,.963+.104*serve+.073*Math.sin(Math.PI*serve),7.39-.226*serve);
      spoon.rotation.set(0,2.18,-.08);spoon.rotateX(-.16);
      bite.visible=feed>.55&&feed<1.93;
      return {lift:0,drink:0,angle:0,spoon,cup,feed:hold,serve};
    }
    return {lift,drink,angle:swing.rotation.x,spoon,cup,swing};
  };
  world.animate("",0,0);
}
