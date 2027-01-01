import {join} from "node:path";
import {buildSite,root} from "../tools/build.mjs";
import {serve} from "./serve.mjs";
await buildSite();
const site=await serve(Number(process.env.PORT||4173),join(root,"runtime"));
console.log("小屋预览",site.url,"接口文档",site.url+"/API.md","收件箱",join(root,"runtime","inbox"));
for(const signal of ["SIGINT","SIGTERM"])process.once(signal,async()=>{await site.close();});
