import * as T from "three";

// Reuse one mesh per species/part. Keep the near garden and distant windbreak separate.
export function garden(maps,light){
  const root=new T.Group();
  let seed=4829;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const tau=2*Math.PI;
  const up=new T.Vector3(0,1,0),dummy=new T.Object3D(),v=(...p)=>new T.Vector3(...p);
  const mat=opt=>new T.MeshLambertMaterial(opt);
  function batch(geo,material,cast=true,receive=true){
    const poses=[],colors=[];
    return {
      put(point,w,h,d,c,turn,tilt=0,roll=0){
        dummy.position.copy(point);
        dummy.scale.set(w,h,d);
        if(turn?.isQuaternion)dummy.quaternion.copy(turn);
        else dummy.rotation.set(tilt,turn||0,roll,"YXZ");
        dummy.updateMatrix();poses.push(dummy.matrix.clone());colors.push(c);
      },
      build(){
        const group=new T.InstancedMesh(geo,material,poses.length);
        poses.forEach((m,i)=>{group.setMatrixAt(i,m);group.setColorAt(i,new T.Color(colors[i]))});
        group.castShadow=cast;group.receiveShadow=receive;root.add(group);
      }
    };
  }
  const sky=new T.Mesh(new T.SphereGeometry(64,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:light,
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 horizon,zenith;uniform float lamps;varying vec3 ray;void main(){
      vec3 r=normalize(ray);
      float haze=clamp((r.y+.04)*1.64,0.,1.);
      vec3 color=mix(horizon,zenith,pow(haze,.64));
      color+=vec3(1.,.84,.57)*pow(max(dot(r,normalize(vec3(.5,.62,-.8))),0.),27.)*.66*(1.-lamps);
      vec2 st=vec2(atan(r.x,r.z),asin(r.y))*85.;
      float shine=fract(sin(dot(floor(st),vec2(127.1,311.7)))*43758.54);
      color+=vec3(.9,.95,1.)*step(.993,shine)*(1.-smoothstep(.03,.175,length(fract(st)-.5)))*smoothstep(.76,1.,lamps);
      float moon=distance(r,normalize(vec3(.48,.42,1.)));
      color+=vec3(1.,.94,.76)*(1.-smoothstep(.026,.028,moon)+.22*exp(-moon*18.))*lamps;
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  }));
  sky.position.z=8;root.add(sky);
  const lawnMat=mat({color:0x88a354});
  lawnMat.onBeforeCompile=shader=>{
    shader.uniforms.lawn={value:maps.grass};
    shader.vertexShader="varying vec3 ground;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nground=(modelMatrix*vec4(position,1.)).xyz;");
    shader.fragmentShader="varying vec3 ground;uniform sampler2D lawn;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
      vec2 p=ground.xz;
      float fields=texture2D(lawn,p*.031).x;
      float blades=texture2D(lawn,p*.31).x;
      diffuseColor.rgb*=.95+1.32*(blades-.55)+1.7*(fields-.56);
      diffuseColor.rgb*=.64+.36*smoothstep(0.,2.,abs(p.y-11.));
      diffuseColor.rgb*=.54+.46*smoothstep(.23,2.8,length(vec2(abs(p.x)-3.1,p.y-23.1)));
    `);
  };
  const land=new T.Mesh(new T.PlaneGeometry(100,95),lawnMat);
  land.rotation.x=-Math.PI/2;land.position.set(0,-.013,9);land.receiveShadow=true;root.add(land);
  const timber=mat({});
  timber.onBeforeCompile=shader=>{
    shader.uniforms.fibre={value:maps.oak};
    shader.fragmentShader="uniform sampler2D fibre; varying vec2 grainUV;\n"+shader.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\n diffuseColor.rgb*=.89+1.12*(texture2D(fibre,grainUV).r-.596);");
    shader.vertexShader="varying vec2 grainUV;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n grainUV=uv.yx*vec2(1.45,.34);");
  };
  const fence=batch(new T.BoxGeometry(),timber);
  const barkMat=mat({map:maps.oak.clone()});
  barkMat.map.center.set(.5,.5);barkMat.map.rotation=Math.PI/2;barkMat.map.repeat.set(1.7,1.46);
  barkMat.map.needsUpdate=true;
  const bark=batch(new T.CylinderGeometry(.65,1,1,13),barkMat);
  const raised=batch(new T.SphereGeometry(1,20,12),mat({}),false,false);
  const groundCover=batch(new T.SphereGeometry(1,10,7),mat({map:maps.grass}),false);
  const plane=new T.PlaneGeometry(1,1);
  const foliage=mat({map:maps.spray,side:T.DoubleSide,alphaTest:.43});
  foliage.shadowSide=T.DoubleSide;
  // Cut back crossed leaf cards where wide sprays would enter the house.
  foliage.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 sprig;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nsprig=(instanceMatrix*vec4(position,1.)).xyz;");
    shader.fragmentShader="varying vec3 sprig;\n"+shader.fragmentShader.replace("#include <map_fragment>","if(abs(sprig.x)<12.05 && sprig.z> -7.07 && sprig.z<11.05)discard;\n#include <map_fragment>");
  };
  const leaves=batch(plane,foliage);
  const far=batch(plane,foliage,false,false);
  const stem=batch(new T.CylinderGeometry(.58,1,1,5),mat({}),false);
  function limb(a,b,r,c,holder=bark){
    const axis=b.clone().sub(a);
    holder.put(a.clone().lerp(b,.5),r,axis.length(),r,c,new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
  }
  function tree(x,z,s,hero=false){
    const color=[0x735945,0x765f48,0x675344][Math.floor(rand()*3)];
    const base=v(x,-.08,z),fork=v(x+.18*s,s*(hero?3.65:2.7),z+.13*s);
    limb(base,fork,.405*s,color);
    if(hero)for(let i=0;i<7;i++){
      const a=i*.898;
      limb(v(x,.65,z),v(x+.6*Math.sin(a),.025,z+.6*Math.cos(a)),.117,color);
    }
    for(let j=0;j<(hero?10:7);j++){
      const a=j*2.4+rand()*.3,d=(.9+rand()*1.6)*s;
      const start=base.clone().lerp(fork,.69+rand()*.29);
      const b=fork.clone().add(v(Math.cos(a)*d*.49,(.36+rand())*s,Math.sin(a)*d*.49));
      const tip=fork.clone().add(v(Math.cos(a)*d,(1.15+rand()*2.14)*s,Math.sin(a)*d));
      limb(start,b,.166*s,color);limb(b,tip,.102*s,color);
      for(let k=0;k<(hero?5:3);k++){
        const e=tip.clone().add(v((rand()-.5)*s*2.8,rand()*1.63*s,(rand()-.5)*s*2.8));
        limb(b.clone().lerp(tip,.65),e,.042*s,color);
        for(let m=0;m<(hero?15:6);m++){
          const pos=e.clone().add(v((rand()-.5)*s*2.45,(rand()-.54)*s*1.74,(rand()-.5)*s*2.45));
          const h=(hero?1.18:1.95)*s*(.78+rand()*.57);
          const c=new T.Color([0x89bd82,0x9dc78a,0x94b27a,0xc3d587][j%4]).multiplyScalar(.57+rand()*.82);
          (hero?leaves:far).put(pos,h*1.3,h,1,c,rand()*tau,(rand()-.5)*2.64,rand()*tau);
        }
      }
    }
  }
  for(let j=-5;j<=5;j++){
    tree(j*4.6,32+rand()*3,1.05+rand()*.67);
    tree(j*4.9,-14-rand()*3,1.25+rand()*.5);
    raised.put(v(j*8,-3,-36),16,5+rand()*6,8,0x87a18b);
    raised.put(v(j*7,-3,48),14,6+rand()*5,8,0x8a9e81);
  }
  for(const s of [-1,1]){
    tree(s*3.1,23.1,1,true);
    for(let i=0;i<7;i++)tree(s*(16.5+rand()*2.6),-6+i*5.8,1.2+rand()*.56);
    for(let j=0;j<=48;j++){
      const h=1.08+rand()*.037;
      fence.put(v(s*12,h/2,11+j*.375),.075,h,.25,0xdbccb3);
      if(j%8===0)fence.put(v(s*12,.618,11+j*.375),.165,1.24,.165,0xb6956d);
    }
    for(const h of [.25,.93])fence.put(v(s*11.94,h,20),.093,.114,18.1,0xae8c68);
  }
  for(let j=-32;j<=32;j++){
    fence.put(v(j*.375,.55,29),.25,1.1,.075,0xe1d2b9);
    if(j%8===0)fence.put(v(j*.375,.62,29),.165,1.24,.165,0xb6956d);
  }
  for(const h of [.25,.93])fence.put(v(0,h,28.92),24,.114,.093,0xae8c68);
  limb(v(-3.36,4.2,23.1),v(3.36,4.2,23.1),.137,0x846345);
  const rocks=batch(new T.DodecahedronGeometry(1,1),mat({map:maps.grass}),false);
  for(let i=0;i<10;i++){
    const z=11.55+i*.994;
    rocks.put(v(.57*Math.sin(i*.59),.004,z),.751,.062,.447,[0xffefd7,0xe9dcc6,0xfff1db][i%3],rand()*tau);
  }
  function bush(x,z,r){
    const c=rand()<.45?0x94ba77:0x739452;
    groundCover.put(v(x,r*.17,z),r*.5,r*.39,r*.49,c,rand()*tau);
    for(let j=0;j<14;j++){
      const a=j*2.4;
      leaves.put(v(x+r*.43*sin(a),r*(.32+rand()*.56),z+r*.43*cos(a)),r*1.46,r*1.32,1,c,a,rand()*.84,rand()-.5);
    }
  }
  const sin=Math.sin,cos=Math.cos;
  for(let j=0;j<52;j++){
    const x=(rand()-.5)*39;
    bush(x,-8.5-rand()*2.5,.73+rand()*1.1);
    bush(x,-11-rand()*1.5,1.7+rand()*1.8);
    bush(x,31.6+rand(),1.75+rand()*1.9);
    bush(x,30+rand()*2,.8+rand()*1.2);
  }
  for(const s of [-1,1]){
    for(let j=0;j<40;j++)bush(s*(10.95+rand()*2.8),10+rand()*22,.46+rand()*1.1);
    for(let j=0;j<21;j++)bush(s*(2.8+rand()*8.4),11.88+rand()*.57,.44+rand()*.58);
    for(let j=0;j<13;j++)bush(s*(2.74+rand()*2.67),23+rand()*1.6,.45+rand()*.49);
    for(let j=0;j<17;j++)bush(s*(.9+rand()*11),27.5+rand(),.56+rand()*.6);
  }
  // Pergola over the garden door, wind boards and recessed timber screens.
  fence.put(v(0,5.62,11.4),25,.26,1.48,0x826047);
  fence.put(v(0,5.442,11.34),24.52,.16,1.26,0xd3b48c);
  fence.put(v(0,3.98,11.77),6.56,.18,1.4,0xae8155);
  fence.put(v(0,3.86,12.41),6.67,.185,.185,0x755336);
  for(const s of [-1,1]){
    fence.put(v(3.11*s,1.96,12.3),.16,3.92,.16,0x996c47);
    fence.put(v(s*7.54,2.68,11.16),8.9,5.33,.12,0x967659);
    for(let j=0;j<46;j++)fence.put(v(s*(3.19+j*.193),2.68,11.26),.15,5.36,.11,rand()>.45?0xb99970:0xc6a477);
    fence.put(v(s*2.36,2.22,11.32),.31,.78,.21,0x543e2f);
    fence.put(v(s*2.36,2.22,11.45),.24,.63,.14,0xffeac3);
    for(let j=0;j<8;j++)fence.put(v(s*(.18+j*.41),3.78,11.9),.085,.14,1.4,0xd0af83);
  }
  // The house shades the walk immediately beneath the eaves.
  const shade=new T.Mesh(new T.BoxGeometry(24,5.5,17.9),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
  shade.position.set(0,2.75,2);shade.castShadow=true;root.add(shade);
  // Indoor trees with tall, asymmetrical branches and individual spear leaves.
  const blade=new T.SphereGeometry(1,9,6);
  const potted=batch(blade,mat({}),false,false);
  for(const [x,z] of [[-6.92,-5.99],[3.5,-5.85],[6.8,3.85],[-7.9,3.9],[7.7,-2.7]]){
    const origin=v(x,.79,z);
    for(let i=0;i<11;i++){
      const a=i*2.4,r=.36+rand()*.36;
      const e=v(x+cos(a)*r,.79+.75+rand()*1.28,z+sin(a)*r);
      limb(origin,e,.016,0x676737,stem);
      for(let j=0;j<8;j++){
        const b=a+j*2.38;
        const pivot=origin.clone().lerp(e,.52+j*.07);
        const axis=v(sin(b),.5+rand(),cos(b)).normalize();
        potted.put(pivot.addScaledVector(axis,.151),.079,.203,.022,[0x5b7744,0x687c42,0x47623c][j%3],new T.Quaternion().setFromUnitVectors(up,axis));
      }
    }
  }
  const blooms=batch(new T.IcosahedronGeometry(1,0),mat({}),false);
  for(let i=0;i<570;i++){
    const s=rand()<.5?1:-1;
    const x=s*(i%3===0?2.4+rand()*3:7.4+rand()*4.4),z=i%3===0?21.72+rand()*1.63:11+rand()*18;
    const h=.24+rand()*.48,a=rand()*tau;
    limb(v(x,0,z),v(x+.056,h,z),.006,0x607339,stem);
    const color=[0xffeed2,0xf6bf72,0xffad9e,0xb499d7,0xfff9e7][i%5];
    for(let j=0;j<5;j++){
      const b=a+j*tau/5;
      blooms.put(v(x+.056+.045*cos(b),h+.018,z+.045*sin(b)),.043,.025,.044,color,b);
    }
    blooms.put(v(x+.056,h+.03,z),.033,.031,.033,0xd99327);
  }
  for(const s of [-1,1]){
    for(let k=0;k<33;k++){
      const a=k*2.4,r=.37+rand()*.48,w=.08+rand()*.19;
      rocks.put(v(3.1*s+r*cos(a),.021,23.1+r*sin(a)),w,w*.55,w*.84,rand()<.5?0xb9b69a:0x968776,a);
    }
  }
  // Tufts along the borders and paths leave the walking surface readable.
  const grass=new T.BufferGeometry();
  grass.setAttribute("position",new T.Float32BufferAttribute([-.012,0,0,.012,0,0,.035,1,.13],3));
  grass.computeVertexNormals();
  const meadow=batch(grass,mat({side:T.DoubleSide}),false);
  for(let j=0;j<33000;j++){
    const x=(rand()-.5)*25,z=11+rand()*19;
    const tall=Math.abs(x)>7||z>26||Math.hypot(Math.abs(x)-3.1,z-23.1)<2;
    if(!tall&&Math.abs(x-.57*sin((z-11.55)*.59))<.77)continue;
    meadow.put(v(x,-.017,z),.75+rand()*.64,(.04+rand()*.14)*(tall?1.38:.37),.53,rand()>.48?0xabc56e:0x84a956,rand()*tau);
  }
  for(const b of [fence,raised,groundCover,bark,leaves,far,rocks,stem,potted,blooms,meadow])b.build();
  return root;
}
