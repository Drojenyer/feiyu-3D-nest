import * as T from "three";

// Render only the WebGL world. Neither the desktop nor the DOM enters this image.
export function characterView(renderer,scene,actor,friend){
  const width=640,height=360;
  const eye=new T.PerspectiveCamera(74,width/height,.045,80);
  friend.eyePose(eye);
  const target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace});
  const pixels=new Uint8Array(width*height*4);
  const previous=renderer.getRenderTarget(),visible=actor.visible;
  try{
    actor.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,eye);
    renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
  }finally{
    renderer.setRenderTarget(previous);
    actor.visible=visible;
    target.dispose();
  }
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext("2d"),image=ctx.createImageData(width,height);
  for(let y=0;y<height;y++){
    const offset=(height-1-y)*width*4;
    image.data.set(pixels.subarray(offset,offset+width*4),y*width*4);
  }
  ctx.putImageData(image,0,0);
  return canvas.toDataURL("image/jpeg",.78);
}
