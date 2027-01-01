import * as T from "three";

const profiles=[
  // horizon, zenith, skylight, sun, sky strength, sun strength, lamps, daylight tint
  [0x354871,0x09132f,0x7e9fe5,0x99bbff,.42,.44,1,0x5d7194],
  [0xffdfbb,0x86b8e3,0xfff3df,0xffca92,1.65,1.72,.14,0xffe8cb],
  [0xfdfbef,0x98d3fa,0xfff9ec,0xfff5df,1.88,2.34,0,0xffffff],
  [0xffad69,0x8b779e,0xffc7ab,0xff9446,1.14,1.89,.53,0xffad76]
];
const stops=[[0,0],[5,0],[6,1],[9,1],[10,2],[16.5,2],[17.5,3],[18.5,3],[19.5,0],[24,0]];
export function lighting(scene,world,renderer){
  const sky=scene.children.find(o=>o.isHemisphereLight);
  const sun=scene.children.find(o=>o.isDirectionalLight);
  const uniforms={horizon:{value:new T.Color()},zenith:{value:new T.Color()},lamps:{value:0},tint:{value:new T.Color()}};
  const lights=[];
  for(const [x,y,z,power,r] of [[-7.32,2,-3.1,8,6],[4.8,2.55,7.96,9,6],[0,4,2,33,14],[-8,3,2,18,9],[5,3,-2,19,8],[0,3.4,12,28,8]]){
    const point=new T.PointLight(0xffd19a,0,r,2);
    point.position.set(x,y,z);scene.add(point);lights.push([point,power]);
  }
  const dial=document.querySelector("#clock");
  let last="";
  function update(date=new Date(),force=false){
    const hour=date.getHours(),minute=date.getMinutes();
    const key=hour+":"+minute;
    if(!force&&last===key)return;
    last=key;
    const time=hour+minute/60;
    const j=stops.findIndex(([t])=>t>time);
    const [a,i]=stops[j-1],[b,k]=stops[j];
    const phase=hour<5||hour>=19?"夜晚":hour<10?"早晨":hour<17?"白天":"黄昏";
    const f=T.MathUtils.smoothstep(time,a,b);
    const color=n=>new T.Color(profiles[i][n]).lerp(new T.Color(profiles[k][n]),f);
    const value=n=>T.MathUtils.lerp(profiles[i][n],profiles[k][n],f);
    uniforms.horizon.value.copy(color(0));uniforms.zenith.value.copy(color(1));uniforms.tint.value.copy(color(7));
    uniforms.lamps.value=value(6);
    sky.color.copy(color(2));sky.groundColor.copy(new T.Color(0xffd8bb).lerp(new T.Color(0x68647c),value(6)));
    sky.intensity=value(4);sun.color.copy(color(3));sun.intensity=value(5);
    sun.position.x=11*Math.cos(Math.PI*(time-5)/14);
    sun.position.y=7+7*Math.max(0,Math.sin(Math.PI*(time-5)/14));
    scene.fog?.color.copy(color(0));scene.background.copy(color(1));
    for(const [lamp,power] of lights)lamp.intensity=power*value(6);
    renderer.shadowMap.needsUpdate=true;
    dial.textContent=phase+" · "+String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0");
  }
  world.light=uniforms;
  update();
  return update;
}
