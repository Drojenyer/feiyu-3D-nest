import * as T from "three";
import {rank,suits} from "./card-rules.mjs";

const w=.208,h=.295,r=.017;
function silhouette(){
  const shape=new T.Shape();
  shape.moveTo(-w/2+r,-h/2);
  for(let i=0;i<4;i++){
    const x=i===0||i===1?w/2-r:r-w/2;
    const y=i===1||i===2?h/2-r:r-h/2;
    shape.absarc(x,y,r,(i-1)*Math.PI/2,i*Math.PI/2,false);
  }
  shape.closePath();
  return shape;
}
function artwork(id){
  const canvas=document.createElement("canvas");
  canvas.width=320;canvas.height=456;
  const c=canvas.getContext("2d");
  c.fillStyle="#fffaf0";c.fillRect(0,0,320,456);
  c.textAlign="center";c.textBaseline="middle";
  if(id==="back"){
    const ocean=c.createLinearGradient(0,0,200,456);
    ocean.addColorStop(0,"#154675");ocean.addColorStop(1,"#0c6777");
    c.fillStyle=ocean;c.beginPath();c.roundRect(9,9,302,438,23);c.fill();
    c.strokeStyle="#86decf";c.lineWidth=3;c.beginPath();c.roundRect(20,20,280,416,17);c.stroke();
    for(const y of [65,388]){
      for(let j=0;j<2;j++){
        c.beginPath();
        for(let i=0;i<=12;i++)c.lineTo(52+18*i,y+9*Math.sin(i*1.57)+j*12);
        c.stroke();
      }
    }
    c.fillStyle="#d2f4ed";
    c.fill(new Path2D("M54 232 C53 166 156 159 187 217 Q227 265 246 200 Q209 190 217 156 Q241 156 252 177 Q270 146 289 156 Q289 190 259 201 C267 312 53 322 54 232Z"));
    c.fillStyle="#3e9bbc";
    c.fill(new Path2D("M54 232 C53 166 156 159 187 217 Q214 246 237 217 Q207 273 155 249 Q85 224 60 255Z"));
    c.fillStyle="#76c4ce";c.fill(new Path2D("M148 237 Q179 253 174 276 Q138 268 137 238Z"));
    c.fillStyle="#123954";c.beginPath();c.arc(100,221,7,0,Math.PI*2);c.fill();
    c.fillStyle="#f7cf82";
    for(const [x,y,R] of [[115,139,9],[149,117,6],[90,164,4],[180,316,6],[133,340,4],[234,300,4]]){
      c.beginPath();c.arc(x,y,R,0,2*Math.PI);c.fill();
    }
  }else{
    const joker=id===52,suit=suits[Math.floor(id/13)];
    c.fillStyle=joker?"#8755a8":Math.floor(id/13)%2?"#c83e43":"#172d39";
    for(let i=0;i<2;i++){
      c.font="bold 61px Arial";c.fillText(joker?"★":rank(id),46,48);
      c.font="54px 'Segoe UI Symbol',serif";c.fillText(joker?"":suit,46,104);
      c.translate(320,456);c.rotate(Math.PI);
    }
    c.font=joker?"bold 70px system-ui":"144px 'Segoe UI Symbol',serif";
    c.fillText(joker?"鬼牌":suit,160,230);
    if(joker){c.font="bold 23px Georgia";c.fillText("J O K E R",160,293)}
  }
  const print=document.createElement("canvas");
  print.width=192;print.height=274;
  const ctx=print.getContext("2d");
  ctx.imageSmoothingQuality="high";ctx.drawImage(canvas,0,0,192,274);
  const map=new T.CanvasTexture(print);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshBasicMaterial({map});
}
export function whaleDeck(){
  const shape=silhouette();
  const core=new T.ExtrudeGeometry(shape,{depth:.004,bevelSize:.0008,bevelThickness:.0006,bevelSegments:2,curveSegments:5}).translate(0,0,-.002);
  const face=new T.ShapeGeometry(shape,5);
  const uv=face.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/w+.5,uv.getY(i)/h+.5);
  const edge=new T.MeshStandardMaterial({color:0xebd9ac,roughness:.52});
  const back=artwork("back"),faces=new Map();
  function card(id){
    if(!faces.has(id))faces.set(id,artwork(id));
    const mesh=new T.Mesh(core,edge);
    const front=new T.Mesh(face,faces.get(id)),reverse=new T.Mesh(face,back);
    front.position.z=.0028;reverse.position.z=-.0028;reverse.rotation.y=Math.PI;
    mesh.add(front,reverse);
    mesh.name="Card-"+id;mesh.userData.id=id;
    return mesh;
  }
  return {card};
}
