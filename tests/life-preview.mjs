import {runBrowser} from "./browser.mjs";
import {build} from "esbuild";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
await runBrowser(async(page,url)=>{
  const errors=[];
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,500))});
  page.on("pageerror",e=>{errors.push(String(e));console.error(e)});
  // Drive the actual player and scene at fixed time steps for reproducible views.
  const app=await readFile("src/app.mjs","utf8");
  const output=await build({stdin:{contents:app.slice(0,app.indexOf("let last"))+`
  window.frame=(count,x,y,z,tx,ty,tz)=>{
    for(let i=0;i<count;i++)player.tick(.05);
    if(x!=null){camera.position.set(x,y,z);camera.lookAt(tx,ty,tz)}
    renderer.render(scene,camera);
    return document.querySelector("#status").textContent;
  };
  `,resolveDir:process.cwd()+"/src"},format:"esm",write:false,bundle:true});
  await page.route("**/app.js",r=>r.fulfill({contentType:"text/javascript",body:output.outputFiles[0].text}));
  await page.goto(url);
  await page.waitForSelector('[data-resident][data-style="daylight"]');
  const frame=(...args)=>page.evaluate(args=>window.frame(...args),args);
  const shot=async name=>page.screenshot({path:"previews/daylight-life-"+name+".jpg",quality:93});
  await frame(1);await shot("idle");
  for(const key of ["b","n","k","l","g"]){
    await page.keyboard.press(key);
    console.log(await frame(12));await shot(key);
  }
  for(const [key,label] of [
    ["mat","坐垫上"],["sofa","沙发上"],["meal","吃白米饭"],
    ["bed","床上"],["yard","看花"],["swing","荡秋千"]
  ]){
    await page.click("summary");await page.click('[data-place="'+key+'"]');
    let status;
    for(let i=0;i<100;i++){status=await frame(5);if(status.includes(label))break}
    console.log(key,status);assert(status.includes(label));
    await frame(41);await shot(key);
    if(key==="meal"){await frame(126);await shot("water")}
  }
  assert.deepEqual(errors,[]);
});
