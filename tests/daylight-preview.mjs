import {runBrowser} from "./browser.mjs";
import {build} from "esbuild";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
await runBrowser(async(page,url)=>{
  await page.setViewportSize({width:1280,height:820});
  const errors=[];
  page.on("pageerror",e=>{errors.push(String(e));console.log(e)});
  page.on("console",msg=>{if(msg.type()==="error"){errors.push(msg.text());console.log(msg.text().slice(0,1100))}});
  const app=await readFile("src/app.mjs","utf8");
  const {outputFiles}=await build({stdin:{contents:app.slice(0,app.indexOf("let last"))+`
    window.shot=async (pose)=>{
      camera.position.set(...pose.slice(0,3));player.tick(.016);camera.lookAt(...pose.slice(3));
      renderer.setPixelRatio(1);
      const times=[];
      for(let i=0;i<56;i++){
        const now=await new Promise(requestAnimationFrame);
        if(i>=10)times.push(now);
        renderer.render(scene,camera);
      }
      return [Math.round(45000/(times.at(-1)-times[0])),renderer.info.render.calls,renderer.info.render.triangles];
    };`,resolveDir:process.cwd()+"/src"},format:"esm",write:false,bundle:true});
  await page.route("**/app.js",r=>r.fulfill({contentType:"text/javascript",body:outputFiles[0].text}));
  await page.goto(url);
  await page.waitForSelector('canvas[data-style=daylight][data-resident]',{timeout:15000});
  for(const [name,pose] of Object.entries({
    main:[.72,1.62,3,0,1,.6],sofa:[-1.72,1.55,-.2,-4.82,1.3,-4.18],
    hall:[-3,1.62,1,5.9,1.6,7.5],garden:[.7,1.62,14,0,1.78,23],
    swing:[-2,1.62,19.6,.65,1.85,23.1],porch:[-2,1.62,19,0,1.6,11]
  })){
    if(process.argv.length>2&&!process.argv.includes(name))continue;
    console.log(name,await page.evaluate(p=>window.shot(p),pose));
    await page.screenshot({path:"previews/daylight-"+name+".jpg",quality:95});
  }
  assert.deepEqual(errors,[]);
});
