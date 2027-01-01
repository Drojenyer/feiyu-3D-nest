import * as T from "three";

// Four spring stages drive the existing weighted hair sections. No new vertices.
export function secondaryMotion(bones){
  const hair=[],tail=[],q=new T.Quaternion();
  for(const [name,joint] of bones){
    const h=/^J_Sec_Hair([1-4])_(11|14|17|18)_1$/.exec(name);
    const t=/^J_Opt_C_FoxTail([1-5])_01_1$/.exec(name);
    if(h)hair.push({joint,i:+h[1]-1,offset:+h[2]});
    if(t)tail.push({joint,i:+t[1]-1,y:new T.Vector3(0,1,0).applyQuaternion(joint.b.getWorldQuaternion(new T.Quaternion()).invert())});
  }
  const springs=Array.from({length:4},()=>({x:0,z:0,vx:0,vz:0}));
  let phase=0;
  return function update(dt,time,turn,walk,stride,dance){
    phase+=dt*(2.45+walk*1.9+dance*3);
    const lateral=T.MathUtils.clamp(turn*.048,-.34,.34)+.065*walk*Math.sin(stride)+dance*.18*Math.sin(7*time);
    const back=.14*walk+.035*Math.sin(time*2)+.04*walk*Math.cos(2*stride);
    const steps=Math.ceil(dt*100);
    for(let j=0;j<steps;j++){
      const h=dt/steps;
      for(let i=0;i<4;i++){
        const s=springs[i],prev=springs[i-1];
        s.vx+=(( (prev?.x??back)-s.x)*165-17*s.vx)*h;
        s.vz+=(( (prev?.z??lateral)-s.z)*165-17*s.vz)*h;
        s.x+=s.vx*h;s.z+=s.vz*h;
      }
    }
    for(const {joint:b,i,offset} of hair){
      const s=springs[i];
      b.b.quaternion.copy(b.rest).multiply(q.setFromAxisAngle(b.x,s.x*.42))
        .multiply(q.setFromAxisAngle(b.z,s.z*.5+.014*Math.sin(phase-i*.54+offset)));
    }
    for(const {joint:b,i,y} of tail){
      b.b.quaternion.copy(b.rest).multiply(q.setFromAxisAngle(y,(.16+.055*walk)*Math.sin(phase-i*.64)-springs[i%4].z*.32))
        .multiply(q.setFromAxisAngle(b.x,.054*Math.cos(phase*1.4-i*.65)+walk*.025));
    }
  };
}
