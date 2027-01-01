import {randomUUID} from "node:crypto";
import {mkdir,readdir,readFile,rename,stat,writeFile} from "node:fs/promises";
import {join} from "node:path";

const expressions=["neutral","smile","happy","blush","squint","angry","love","surprised","sad","wink"];
const actions=["none","nod","shake","wave","dance","jump"];
const maxBytes=16384;
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
function parse(raw){
  try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))}
  catch{fail("需要 UTF-8 编码的合法 JSON")}
}
function checkFields(data,allowed){
  if(!data||typeof data!=="object"||Array.isArray(data))fail("请求体应为一个对象");
  for(const key of Object.keys(data))if(!allowed.includes(key))fail("未知字段 "+key);
}
function textOf(text){
  if(typeof text!=="string"||!text.trim()||text.length>300)fail("text 需要 1 至 300 个字符");
  return text.trim();
}
function character(data){
  checkFields(data,["text","expression","action","durationMs","replyTo"]);
  const {expression,action,replyTo}=data;
  const text=data.text===undefined?undefined:textOf(data.text);
  if(!text&&expression===undefined&&action===undefined)fail("至少指定 text、expression 或 action");
  if(expression!==undefined&&!expressions.includes(expression))fail("expression 可选 "+expressions.join(", "));
  if(action!==undefined&&!actions.includes(action))fail("action 可选 "+actions.join(", "));
  if(replyTo!==undefined&&(!Number.isSafeInteger(replyTo)||replyTo<=0))fail("replyTo 应为正整数");
  const durationMs=data.durationMs===undefined?Math.max(3200,Math.min(30000,(text?.length||0)*130+1200)):data.durationMs;
  if(!Number.isInteger(durationMs)||durationMs<800||durationMs>30000)fail("durationMs 需要 800 至 30000 的整数");
  return {text,expression,action,durationMs,replyTo};
}
function player(data){
  checkFields(data,["text","location","activity","screenshot"]);
  const {location,activity}=data;
  if(location!==undefined&&!["room","yard"].includes(location))fail("无效的 location");
  if(activity!==undefined&&(typeof activity!=="string"||activity.length>80))fail("无效的 activity");
  const {screenshot}=data;
  if(screenshot!==undefined){
    if(typeof screenshot!=="string"||!screenshot.startsWith("data:image/jpeg;base64,"))fail("screenshot 应为 JPEG Data URL");
    const raw=screenshot.slice(23),bytes=Buffer.from(raw,"base64");
    if(bytes.toString("base64")!==raw||bytes.length<4||bytes.readUInt16BE(0)!==0xffd8||bytes.readUInt16BE(bytes.length-2)!==0xffd9)fail("无效的 JPEG 编码");
  }
  return {text:textOf(data.text),location,activity,screenshot};
}
function send(res,status,data){
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});
  res.end(JSON.stringify(data));
}
async function body(req,limit=maxBytes){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]||""))fail("请使用 application/json",415);
  let size=0;const parts=[];
  for await(const chunk of req){
    size+=chunk.length;
    if(size>limit)fail("请求超过 "+limit/1024+" KiB",413);
    parts.push(chunk);
  }
  return parse(Buffer.concat(parts));
}

export function dialogueApi(){
  const channels={character:{history:[],streams:new Set()},player:{history:[],streams:new Set()}};
  let sequence=Date.now()*1000;
  const pending=[];
  const push=(res,entry)=>{
    if(!res.write("id: "+entry.id+"\nevent: "+entry.type+"\ndata: "+JSON.stringify(entry)+"\n\n")&&res.writableLength>4*1024*1024)res.destroy();
  };
  function publish(type,data){
    const event={id:++sequence,type,createdAt:new Date().toISOString(),...data};
    const {history,streams}=channels[type];
    history.push(event);if(history.length>200)history.shift();
    if(type==="player"&&event.screenshot){
      // Bound retained image data without dropping the older text.
      let budget=3*1024*1024;
      for(let i=history.length-1;i>=0;i--){
        const entry=history[i];
        if(!entry.screenshot)continue;
        budget-=entry.screenshot.length;
        if(budget<0)delete entry.screenshot;
      }
    }
    for(const stream of streams)push(stream,event);
    if(type==="character"&&!streams.size){
      pending.push(event);if(pending.length>20)pending.shift();
    }
    return {event,listeners:streams.size};
  }
  function subscribe(res,type,after){
    const {streams,history}=channels[type];
    res.writeHead(200,{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform","X-Accel-Buffering":"no"});
    res.write("retry: 1500\n\n");
    streams.add(res);
    res.once("close",()=>streams.delete(res));
    const fresh=e=>type==="player"||Date.now()-Date.parse(e.createdAt)<60000;
    const replay=after===null?(type==="character"?pending:[]):history.filter(e=>e.id>after);
    for(const e of replay)if(fresh(e))push(res,e);
    if(type==="character")pending.length=0;
    res.write("id: "+sequence+"\nevent: ready\ndata: {}\n\n");
  }
  const timer=setInterval(()=>{
    for(const {streams} of Object.values(channels))for(const res of streams)res.write(": heartbeat\n\n");
  },15000);
  timer.unref();
  async function handle(req,res,url){
    try{
      const host=req.headers.host;
      const port=req.socket.localPort;
      if(!["localhost:"+port,"127.0.0.1:"+port].includes(host)||
        (req.headers.origin&&req.headers.origin!=="http://"+host))fail("仅接受本机同源请求",403);
      const path=url.pathname.slice("/api/".length);
      const raw=req.headers["last-event-id"]||url.searchParams.get("after");
      const after=raw===null?null:Number(raw);
      if(raw!==null&&(!/^\d+$/.test(raw)||!Number.isSafeInteger(after)))fail("after 应为非负整数");
      if(req.method==="GET"){
        if(path==="health")return send(res,200,{ok:true,version:1,clients:channels.character.streams.size,expressions,actions});
        if(path==="messages"){
          const all=channels.player.history,events=all.filter(e=>e.id>(after??0));
          return send(res,200,{messages:events,next:events.at(-1)?.id??after??0});
        }
        if(path==="messages/stream")return subscribe(res,"player",after);
        if(path==="character/stream")return subscribe(res,"character",after);
      }
      if(req.method==="POST"){
        if(path==="character")return send(res,202,publish("character",character(await body(req))));
        if(path==="messages")return send(res,201,publish("player",player(await body(req,256*1024))));
      }
      fail("未找到该接口或请求方法不匹配",404);
    }catch(e){send(res,e.status||500,{error:e.status?e.message:"服务处理失败"})}
  }
  let stopInbox=()=>{};
  return {
    handle,
    async watch(dir){stopInbox=await watchFiles(dir,data=>publish("character",character(data)))},
    close(){
      clearInterval(timer);stopInbox();
      for(const {streams} of Object.values(channels))for(const res of streams)res.end();
    }
  };
}

// Only process stable, regular .json files in the dedicated inbox.
async function watchFiles(dir,receive){
  const inbox=join(dir,"inbox"),done=join(dir,"processed"),bad=join(dir,"rejected");
  await Promise.all([inbox,done,bad].map(path=>mkdir(path,{recursive:true})));
  let busy=false,stopped=false;
  const seen=new Map();
  async function scan(){
    if(busy||stopped)return;
    busy=true;
    try{
      const files=(await readdir(inbox,{withFileTypes:true})).filter(f=>f.isFile()&&/\.json$/i.test(f.name)).map(f=>f.name).sort();
      const current=new Set(files);
      for(const name of seen.keys())if(!current.has(name))seen.delete(name);
      for(const name of files){
        if(stopped)break;
        const file=join(inbox,name),info=await stat(file),mark=info.size+":"+info.mtimeMs;
        if(seen.get(name)!==mark){seen.set(name,mark);continue}
        const id=Date.now()+"-"+randomUUID()+".json";
        const archived=join(done,id);
        await rename(file,archived);
        seen.delete(name);
        try{
          if(info.size>maxBytes)fail("文件超过 16 KiB");
          receive(parse(await readFile(archived)));
        }catch(e){
          await rename(archived,join(bad,id));
          await writeFile(join(bad,id+".txt"),name+"\n"+e.message);
        }
      }
    }catch(e){if(e.code!=="ENOENT")console.warn("收件箱",e.message)}
    finally{busy=false}
  }
  const timer=setInterval(scan,500);timer.unref();
  return ()=>{stopped=true;clearInterval(timer)};
}
