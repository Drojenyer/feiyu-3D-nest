import {dialogueApi} from "./dialogue-api.mjs";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {dist} from "../tools/build.mjs";

export async function serve(port=0,inbox){
  const api=dialogueApi();
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,"http://localhost");
      if(url.pathname.startsWith("/api/"))return api.handle(req,res,url);
      const route=decodeURIComponent(url.pathname);
      const file=resolve(dist,"."+(route==="/"?"/index.html":route));
      if(!file.startsWith(resolve(dist)+sep))throw Error();
      const buffer=await readFile(file);
      const mime={".js":"text/javascript",".html":"text/html; charset=utf-8",".json":"application/json",".webp":"image/webp",".glb":"model/gltf-binary",".md":"text/plain; charset=utf-8"};
      res.writeHead(200,{"Content-Type":mime[extname(file)]??"application/octet-stream"});res.end(buffer);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise((ok,fail)=>{server.once("error",fail);server.listen(port,"127.0.0.1",ok);});
  if(inbox)await api.watch(inbox);
  return {url:"http://127.0.0.1:"+server.address().port,close:()=>new Promise(ok=>{api.close();server.close(ok)})};
}
