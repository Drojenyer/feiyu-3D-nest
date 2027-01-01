import {daylightLayout} from "./daylight-layout.mjs";
import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {garden} from "./garden.mjs";

// Keep UV0 for Cycles irradiance. Tile fine surface detail at real-world scale.
function baked(mesh,maps,light){
  const source=mesh.material;
  const kind=source.name.split(":")[0];
  const mat=new T.MeshBasicMaterial({color:source.color,side:T.DoubleSide,fog:false});
  mat.customProgramCacheKey=()=>kind;
  mat.onBeforeCompile=shader=>{
    const detail=["oak","floor"].includes(kind)?maps.oak:maps.wool;
    Object.assign(shader.uniforms,light);
    shader.uniforms.bounce={value:maps.bounce};
    shader.uniforms.grain={value:detail};
    shader.vertexShader="varying vec3 surface; varying vec3 nrm; varying vec2 lm;\n"+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      surface=position;nrm=normal;lm=uv;`);
    shader.fragmentShader=`varying vec3 surface; varying vec3 nrm; varying vec2 lm;
      uniform vec3 tint;uniform float lamps;uniform sampler2D bounce;uniform sampler2D grain;
      #define ${kind.toUpperCase()}
    `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec3 lightTex=texture2D(bounce,lm).rgb;
      vec3 radiance=lightTex*lightTex*5.;
      vec3 n=abs(normalize(nrm));
      vec2 p=n.y>.65?surface.xz:n.x>.65?surface.zy:surface.xy;
      float textureGain=1.;
      #ifdef FLOOR
        vec2 plank=p*vec2(.44,4.8);
        plank.x+=floor(plank.y)*.398;
        float shade=fract(sin(dot(floor(plank),vec2(17.32,45.63)))*923.76);
        vec2 seam=min(fract(plank),1.-fract(plank));
        float edge=min(seam.x*2.27,seam.y*.21);
        textureGain=.92+shade*.135+(texture2D(grain,p*.64+shade).r-.596)*1.28-.23*(1.-smoothstep(.0,.0035,edge));
      #endif
      #ifdef OAK
        textureGain=1.+(texture2D(grain,p*.79).r-.596)*1.68;
      #endif
      #ifdef LINEN
        textureGain=1.+(texture2D(grain,p*1.58).r-.57)*.8;
      #endif
      #ifdef WOOL
        textureGain=1.+(texture2D(grain,p*.84).r-.57)*1.65;
      #endif
      #ifdef PLASTER
        textureGain=1.+(texture2D(grain,p*.52).r-.57)*.19;
      #endif
      vec3 rgb=diffuseColor.rgb*textureGain*(radiance*1.12+vec3(.14,.14,.135));
      #if defined(FLOOR) || defined(WOOL) || defined(LINEN)
        // Low winter sun through the south glazing, with a penumbra on the mullions.
        float dist=surface.z+6.94;
        float glassX=surface.x+.73*dist;
        float height=surface.y+.565*dist;
        float blur=.055+max(0.,dist)*.026;
        float band=(1.-smoothstep(7.55-blur,7.55+blur,abs(glassX)))*(1.-smoothstep(4.62-blur,4.62+blur,height));
        float bar=abs(fract(glassX/2.63+.5)-.5)*2.63;
        float strip=smoothstep(.02,.074+blur,bar);
        float curtain=mix(.16,1.,smoothstep(.24,.64+blur,abs(abs(glassX)-2.6)));
        rgb+=diffuseColor.rgb*vec3(.65,.55,.42)*band*strip*curtain*max(0.,nrm.y)*smoothstep(.38,1.5,radiance.r);
      #endif
      vec3 offset=surface-vec3(-7.32,2.12,-3.1);
      float pool=6./(1.+dot(offset,offset));
      offset=surface-vec3(4.8,2.85,7.96);
      pool+=6.5/(1.+dot(offset,offset));
      offset=surface-vec3(0.,4.3,2.);
      pool+=8./(1.+dot(offset,offset));
      offset=surface-vec3(0.,3.45,11.);
      pool+=4./(1.+dot(offset,offset));
      float ao=smoothstep(.015,.78,dot(radiance,vec3(.333)));
      rgb=rgb*tint*(1.-lamps*.73)+diffuseColor.rgb*textureGain*vec3(1.,.585,.31)*lamps*(.085+.92*pool)*(.28+.72*ao);
      #ifdef LIGHT
        rgb+=diffuseColor.rgb*(1.05+lamps*2.4);
      #endif
      #ifdef GLASS
        rgb+=.055+.11*smoothstep(.57,.62,fract(.09*surface.z-.13*surface.y));
      #endif
      #ifdef ART
        vec2 st=vec2(abs(surface.x)-6.18,surface.y-2.93);
        if(distance(st,vec2(.22,.32))<.22)rgb*=vec3(1.4,.87,.39);
        if(st.y<sin(st.x*2.8)*.17-.12)rgb*=vec3(.56,.72,.71);
        if(st.y<cos(st.x*3.6)*.13-.39)rgb*=vec3(.49,.73,.72);
      #endif
      vec3 exposed=rgb/(.93+rgb*.85);
      #ifdef WOOL
        exposed*=1.+(texture2D(grain,p*.84).r-.57)*1.16;
      #endif
      diffuseColor.rgb=exposed;
    `);
  };
  mesh.material=mat;source.dispose();
}

function finishSwing(swing,maps){
  const [left,right,seat]=swing.children;
  seat.geometry.dispose();
  seat.geometry=new RoundedBoxGeometry(1.19,.126,.72,3,.035);
  seat.material.color.set(0xe9b675);
  seat.material.map=maps.oak;
  seat.material.needsUpdate=true;
  seat.receiveShadow=true;
  const brass=new T.MeshStandardMaterial({color:0x9e753b,metalness:.33,roughness:.52});
  const ropeTex=maps.wool.clone();
  ropeTex.repeat.set(1,9);ropeTex.needsUpdate=true;
  for(const rope of [left,right]){
    rope.material.map=ropeTex;rope.material.color.set(0xffe3a6);rope.material.needsUpdate=true;
    const {x,z}=rope.position;
    for(const y of [-3.485,-3.61,-.103]){
      const ring=new T.Mesh(new T.CylinderGeometry(.053,.056,.036,18),brass);
      ring.position.set(x,y,z);swing.add(ring);
    }
    const knot=new T.Mesh(new T.TorusKnotGeometry(.044,.021,48,8),rope.material);
    knot.position.set(x,-3.67,z);swing.add(knot);
  }
}

export async function daylight(scene,world,renderer){
  const loader=new T.TextureLoader(),maps={};
  const [{scene:room}]=await Promise.all([
    new GLTFLoader().loadAsync("./daylight/room.glb"),
    ...["bounce","oak","wool","grass","spray"].map(async name=>{
      const map=await loader.loadAsync("./daylight/"+name+".webp");
      if(name==="bounce"){map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter}
      else {map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4}
      maps[name]=map;
    })
  ]);
  room.traverse(m=>{if(m.isMesh)baked(m,maps,world.light)});
  const outside=garden(maps,world.light);
  scene.add(room,outside);
  scene.background=new T.Color(0xd4e9f3);
  scene.fog=new T.FogExp2(0xe7f1f2,.021);

  world.quilt.material.color.set(0xada891);
  finishSwing(world.swing,maps);
  daylightLayout(world);
  scene.remove(world.shell,world.furniture);
  world.shell.geometry.dispose();world.furniture.geometry.dispose();world.shell.material.dispose();
  const sun=scene.children.find(o=>o.isDirectionalLight);
  sun.position.set(9,14,9);
  sun.target.position.set(0,0,20);scene.add(sun.target);
  sun.castShadow=true;sun.intensity=2.34;
  Object.assign(sun.shadow.camera,{left:-17,right:17,top:16,bottom:-16,near:.5,far:45});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.028;sun.shadow.bias=-.00024;
  sun.shadow.radius=2;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
}
