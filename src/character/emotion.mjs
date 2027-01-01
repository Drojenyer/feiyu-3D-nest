import * as T from "three";

export function emotion(actor,model){
  const blush={value:0};
  model.traverse(o=>{
    if(!["脸皮肤","脸皮肤剔轮廓线"].includes(o.material?.name))return;
    // Use rest-space coordinates so the tint follows the skinned cheeks.
    const toon=o.material.onBeforeCompile;
    o.material.onBeforeCompile=shader=>{
      toon.call(o.material,shader);
      shader.uniforms.blush=blush;
      shader.vertexShader="varying vec3 restPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nrestPoint=position;");
      shader.fragmentShader="varying vec3 restPoint;uniform float blush;\n"+shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
        vec2 cheek=(vec2(abs(restPoint.x),restPoint.y)-vec2(.111,.988))/vec2(.059,.029);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.09,.14),blush*.68*exp(-dot(cheek,cheek))*step(.055,restPoint.z));
      `);
    };
  });
  const shape=new T.Shape();
  shape.moveTo(0,-.08);
  shape.bezierCurveTo(-.21,.065,-.055,.14,0,.055);
  shape.bezierCurveTo(.055,.14,.21,.065,0,-.08);
  const heart=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:0xff5477,side:T.DoubleSide}));
  actor.add(heart);
  return (key,amp,t)=>{
    blush.value=key==="B"||key==="L"?amp:key==="F"?.6*amp:0;
    heart.visible=key==="L"&&amp>.01;
    heart.position.set(.36,1.48+.048*Math.sin(t*4),.1);
    heart.scale.setScalar(amp*(1+.15*Math.sin(t*8)));
  };
}
