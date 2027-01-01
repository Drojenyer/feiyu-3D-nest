import * as T from "three";

// Soft contact shadows follow moving actors without rebaking the room.
export function contact(radius,color,opacity){
  const material=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false});
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 spot;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nspot=uv*2.-1.;");
    shader.fragmentShader="varying vec2 spot;\n"+shader.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.a*=pow(max(0.,1.-dot(spot,spot)),2.5);");
  };
  return new T.Mesh(new T.CircleGeometry(radius,32),material);
}
export function surfaceY(p,world){
  if(world.daylight)return Math.abs(p.x+1.35)<5.7&&Math.abs(p.z+.42)<5.22?.036:0;
  return (p.x/3.95)**2+(p.z/3.1)**2<1?.042:0;
}
