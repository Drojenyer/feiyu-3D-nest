import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";


const skin=new Set(["皮肤","脸皮肤","脸皮肤剔轮廓线","袜子","袜子边","丝袜袖套"]);
const cloth=new Set(["头发04","呆毛","后发","后发1","头发07","打底裤","尾巴尖","尾巴","刘海侧","刘海正","鞋子","袖腕","袖子","裙子","耳朵1","耳朵2","耳朵3","耳朵4"]);
function toon(mat,map){
  mat.onBeforeCompile=shader=>{
    shader.uniforms.ramp={value:map};
    shader.vertexShader="varying vec3 toonNormal;\n"+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
      toonNormal=normalize(inverseTransformDirection(normalMatrix*objectNormal,viewMatrix));`);
    shader.fragmentShader="uniform sampler2D ramp; varying vec3 toonNormal;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      float amount=dot(normalize(toonNormal),normalize(vec3(.44,.82,.41)));
      vec3 shade=texture2D(ramp,vec2(.5,.50+.47*amount)).rgb;
      diffuseColor.rgb*=mix(vec3(1.),shade,.48);`);
  };
}
async function loadLocal(textures,expressions){
  const effects=["vee_Anger Mark","vee_Exclamation","vee_Question22","vee_Sweat Drop"];
  const loader=new GLTFLoader().register(parser=>({
    name:"LocalMaterialAdapter",
    beforeRoot(){
      const {nodes,meshes,materials}=parser.json;
      const root=nodes.at(-1);
      root.children=root.children.filter(i=>!["joints","rigidbodies"].includes(nodes[i].name));
      const mesh=meshes[nodes.find(n=>n.skin!==undefined).mesh];
      mesh.primitives=mesh.primitives.filter(p=>textures[materials[p.material].name]);
      parser.json.images=[];parser.json.textures=[];
      const sources=new Map();
      for(const mat of materials){
        const file=textures[mat.name];
        if(!file)continue;
        if(!sources.has(file)){
          const index=parser.json.images.push({uri:"feiyu/"+file})-1;
          parser.json.textures.push({source:index});sources.set(file,index);
        }
        mat.pbrMetallicRoughness={baseColorTexture:{index:sources.get(file)},metallicFactor:0};
        mat.alphaMode="MASK";mat.alphaCutoff=.35;
        mat.extensions={KHR_materials_unlit:{}};
      }
      const names=[...expressions,...effects];
      const ids=names.map(name=>mesh.extras.targetNames.indexOf(name));
      if(ids.includes(-1))throw Error("本地角色缺少所需表情");
      for(const p of mesh.primitives)if(p.targets)p.targets=ids.map(i=>p.targets[i]);
      mesh.extras.targetNames=names;mesh.weights=names.map(()=>0);
    }
  }));
  const texture=new T.TextureLoader();
  const [{scene:model},fabric,body]=await Promise.all([loader.loadAsync("./feiyu.glb"),
    texture.loadAsync("./feiyu/toon.webp"),texture.loadAsync("./feiyu/skin.webp")]);
  fabric.colorSpace=body.colorSpace=T.SRGBColorSpace;
  const box=new T.Box3().setFromObject(model,true),scale=1.57/(box.max.y-box.min.y);
  model.scale.setScalar(scale);model.position.y=-box.min.y*scale;
  const overlays=[],symbols=[],lashes=[];
  model.traverse(o=>{
    const m=o.material;
    if(!m)return;
    m.toneMapped=false;
    if(skin.has(m.name)||cloth.has(m.name))toon(m,skin.has(m.name)?body:fabric);
    if(m.name==="丝袜袖套"){m.transparent=true;m.opacity=.95}
    if(["头发10","头发11","头发12"].includes(m.name)){
      o.visible=false;o.renderOrder=4;m.transparent=true;m.depthWrite=false;
      m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-3;
      overlays.push(o);
    }
    if(["睫毛","眼影"].includes(m.name))lashes.push(o);
    if(m.name==="VEE_Atlas"){o.frustumCulled=false;symbols.push(o)}
  });
  model.userData.starEyes=true;
  model.userData.animate=(key,amp)=>{
    const mode=({L:"love",K:"angry",G:"surprised",B:"blush",N:"squint",H:"happy"})[key]||key;
    for(const o of lashes)o.visible=mode!=="squint"||amp<.4;
    for(const o of overlays){
      const active=({"头发10":"love","头发11":"squint","头发12":"surprised"})[o.material.name]===mode;
      o.visible=active&&amp>.1;o.material.opacity=amp;
    }
    const symbol=({angry:0,surprised:1,wink:2,sad:3})[mode];
    for(const o of symbols){
      o.visible=symbol!==undefined&&amp>.2;
      for(let i=0;i<effects.length;i++)o.morphTargetInfluences[expressions.length+i]=i===symbol?1:0;
    }
  };
  return model;
}

export async function loadResident(expressions){
  try{
    const textures=await (await fetch("./resident.json",{cache:"no-store"})).json();
    if(textures.model){
      const {scene:model}=await new GLTFLoader().loadAsync("./resident.glb");
      const bounds=new T.Box3().setFromObject(model,true);
      const scale=(textures.height||1.57)/(bounds.max.y-bounds.min.y);
      if(!Number.isFinite(scale)||scale<=0)throw Error("角色尺寸无效");
      model.scale.multiplyScalar(scale);
      model.position.y=(model.position.y-bounds.min.y)*scale;
      model.rotation.y+=textures.yaw||0;
      const head=model.getObjectByName("頭");
      if(!head?.isBone){
        const anchor=new T.Bone();anchor.name="頭";
        anchor.position.y=(bounds.max.y-bounds.min.y)*.7;
        model.add(anchor);
      }
      document.querySelector("#credit").textContent=textures.credit||"自制角色";
      return {model,source:"custom"};
    }
    if(Object.keys(textures).length){
      const model=await loadLocal(textures,expressions);
      document.querySelector("#credit").textContent="蓝色大肥鱼 1.12 · 模型制作：水原镜 · MMD 转换绑定：耶栗Yaki · 仅限 MMD 视频制作，禁止商用";
      return {model,source:"feiyu"};
    }
  }catch(error){console.warn("本地资源不可用，进入场景模式",error)}
  return {model:null,source:"none"};
}
