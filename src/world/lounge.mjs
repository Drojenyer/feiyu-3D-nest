import {furnish} from "./home-life.mjs";
import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

export function lounge(scene){
  const world={bounds:{minX:-12,maxX:12,minZ:-7,maxZ:29},obstacles:[]};
  const pieces=[],fallback=[];
  let batch=pieces;
  const oak=0xb88054,cream=0xffefcf,green=0x478880,dark=0x704934,gold=0xe9a64e;
  function add(g,c,x,y,z,rz=0,ry=0){
    if(g.index)g=g.toNonIndexed();
    g.deleteAttribute("uv");
    g.rotateZ(rz).rotateY(ry).translate(x,y,z);
    const color=new T.Color(c),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)color.toArray(colors,i);
    g.setAttribute("color",new T.BufferAttribute(colors,3));
    batch.push(g);
  }
  function box(c,x,y,z,w,h,d,r=0,a=0){
    add(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z,a);
  }
  function oval(c,x,y,z,w,h,d,a=0,ry=0){
    add(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z,a,ry);
  }
  function cylinder(c,x,y,z,r,h,b=r){
    add(new T.CylinderGeometry(r,b,h,32),c,x,y,z);
  }
  function block(x,z,w,d,height=1.72){
    world.obstacles.push({x,z,height,halfX:w/2,halfZ:d/2,angle:0});
    oval(0xc79970,x,.004,z,w*.59,.005,d*.62);
  }
  // Staggered oak boards, paneled walls and a recessed bay.
  box(0xc29570,0,-.065,2,24,.1,18);
  for(let j=0;j<45;j++)for(let i=-1;i<7;i++){
    const x=-12+i*3.6+(j%3)*1.2,l=Math.max(-12,x),r=Math.min(12,x+3.6);
    if(r-l>.1)box([0xe4b988,0xeac596,0xe8be90,0xeac194][(i+5+j*3)%4],(l+r)/2,-.026,j*.4-6.8,r-l-.009,.052,.393);
  }
  box(cream,0,5.6,2,24,.2,18);
  for(const s of [-1,1]){
    box(0xf4dfbe,s*12.1,2.75,2,.2,5.5,18);
    box(0x91b6a6,s*11.96,.66,2,.08,1.32,18);
    box(cream,s*11.91,1.32,2,.14,.1,18);
    box(0xf4dfbe,s*8.05,2.75,-7.1,7.9,5.5,.2);
    box(oak,s*5.8,5.32,2,.23,.36,18);
    for(let i=-6;i<=10;i++)box(0x759e8f,s*11.9,.65,i,.06,1.28,.065);
  }

  box(green,0,.43,-7,8.3,.86,.24);
  box(cream,0,5,-7,8.3,1,.2);
  for(const y of [.84,3.5,4.48])box(cream,0,y,-6.9,8.6,.12,.25);
  for(let i=-2;i<=2;i++)box(cream,i*2.04,2.66,-6.94,.115,3.68,.2);
  box(oak,0,.8,-6.79,8.7,.13,.48,.04);
  box(0xa6dff1,0,3,-15,42,18,.2);
  for(let i=-9;i<=9;i++){
    oval(i%2?0x80b7a5:0x699c94,i*2,.1,-13,3,2+Math.cos(i*4),2);
    oval(0xa5c977,i*1.5,.2,-10,1.6,1.3+Math.sin(i*3)*.6,1);
    if(i%3===0)oval(0xfff9da,i*2,4+Math.sin(i),-14,2,.42,.45);
  }
  for(const s of [-1,1])for(let i=0;i<9;i++)
    oval(i%2?0x57978f:0x6fafa1,s*(3.56+i*.13),2.5,-6.65,.14,2.36,.16);
  for(const s of [-1,1]){
    box(oak,s*6.9,.13,10.94,10.2,.25,.1);
    box(oak,0,5.23,2+s*8.87,24,.3,.27);
  }
  // Woven oval rug with a double border.
  for(const [i,r,c] of [[0,1,0x478589],[1,.972,cream],[2,.952,0x559b98],[3,.895,cream],[4,.884,0x77b5ac]])
    oval(c,0,.017+i*.003,0,3.95*r,.012,3.1*r);
  function sofa(x,z){
    block(x,z,4.6,1.56);
    batch=fallback;
    for(const s of [-1,1]){
      box(green,x+s*2.07,.65,z,.48,1.12,1.56,.2);
      box(0x74afa4,x+s*.92,.52,z,1.86,.55,1.5,.18);
      box(0x58978d,x+s*.92,1.05,z-.56,1.88,1.32,.43,.2);
      box(s>0?gold:cream,x+s*1.38,1.15,z,.79,.79,.32,.15,-s*.21);
    }
    box(dark,x,.23,z,4.45,.25,1.35,.08);
  }
  sofa(-4.7,-4.72);
  batch=pieces;
  // A pair of framed coastal prints above the sofa.
  for(const x of [-7.45,-5.55]){
    box(dark,x,2.95,-6.92,1.64,2.05,.12);
    box(cream,x,2.95,-6.83,1.54,1.95,.08);
    box(0x9fcfc8,x,2.95,-6.77,1.29,1.7,.04);
    oval(0xffd381,x+.22,3.26,-6.72,.28,.28,.025);
    oval(green,x-.11,2.55,-6.68,.52,.36,.03);
    oval(0x54859a,x+.21,2.4,-6.64,.42,.25,.03);
  }
  block(-7.32,-3.1,.79,.79,2.77);
  batch=fallback;
  cylinder(dark,-7.32,.065,-3.1,.41,.13);
  cylinder(oak,-7.32,1.28,-3.1,.05,2.5);
  cylinder(0xffce80,-7.32,2.42,-3.1,.42,.7,.69);
  batch=pieces;
  // Reading nook on the opposite wall.
  for(const z of [-1.4,1.3]){
    block(7.83,z,1.55,1.9);
    box(0xcf784c,7.83,.46,z,1.55,.74,1.9,.23);
    box(0xe69d68,8.38,1.04,z,.48,1.48,1.9,.22);
    for(const s of [-1,1])box(0xde885b,7.82,.85,z+s*.82,1.5,.55,.3,.14);
    box(cream,8.02,1.12,z,.32,.72,.76,.14,-.18);
  }
  block(-4.7,-2.05,2.6,1.14,.64);
  batch=fallback;
  box(oak,-4.7,.56,-2.05,2.6,.16,1.14,.075);
  for(const i of [-1,1])for(const j of [-1,1])cylinder(dark,-4.7+i,.25,-2.05+j*.35,.06,.5);
  for(let i=0;i<3;i++)box([green,cream,0xcc7251][i],-5,.69+i*.1,-2,.59,.095,.4);
  batch=pieces;
  function shelf(x,z){
    block(x,z,3.35,.7,3.3);
    box(dark,x,1.65,z,3.35,3.3,.64);
    for(let i=0;i<5;i++){
      box(oak,x,.15+i*.63,z,3.42,.09,.76);
      for(let j=0;j<17;j++){
        const h=.34+.19*Math.abs(Math.sin(i*13+j*4));
        if((i+j)%11>8)continue;
        box([green,cream,0xd77b50,gold,0x879bb7][(i+j*3)%5],x-1.44+j*.18,.2+i*.63+h/2,z+.31,.16,h,.34);
      }
    }
  }
  shelf(6.4,-6.46);
  furnish(scene,world,{box,cylinder,oval,block});
  for(const [x,z] of [[-6.92,-5.99],[3.5,-5.85],[6.8,3.85],[-7.9,3.9],[7.7,-2.7]]){
    block(x,z,1.12,1.12,2.42);
    cylinder(0xca754f,x,.44,z,.52,.88,.38);
    cylinder(cream,x,.84,z,.55,.12);
    for(let j=0;j<12;j++){
      const a=j*2.4,h=.65+.28*Math.sin(j*4);
      oval([0x387b63,0x74a45d,0x53935d][j%3],x+.34*Math.cos(a),1.28+h*.48,z-.34*Math.sin(a),.23,h,.13,-.55,a);
    }
  }
  for(const x of [-5,0,5]){
    cylinder(dark,x,4.99,0,.023,1.02);
    cylinder(0xf3af53,x,4.32,0,.23,.46,.68);
    oval(0xfff7c4,x,4.09,0,.38,.13,.38);
  }
  const room=new T.Mesh(mergeGeometries(pieces),new T.MeshLambertMaterial({vertexColors:true}));
  world.furniture=new T.Mesh(mergeGeometries(fallback),room.material);
  scene.add(world.furniture);
  world.shell=room;
  scene.add(room,new T.HemisphereLight(0xfff9ec,0xffd8bb,1.88));
  const sun=new T.DirectionalLight(0xfff5df,1.65);
  sun.position.set(-4,8,5);scene.add(sun);
  return world;
}
