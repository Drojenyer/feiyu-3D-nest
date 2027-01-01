import {runBrowser} from "./browser.mjs";
import {build} from "esbuild";
import {readFile} from "node:fs/promises";
await runBrowser(async(page,url)=>{
  const src=await readFile("src/app.mjs","utf8");
  const {outputFiles}=await build({stdin:{contents:src.slice(0,src.indexOf("let last"))+`
    window.sample=async()=>{
      const gl=renderer.getContext(),e=gl.getExtension("WEBGL_debug_renderer_info");
      const out={gpu:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):"unknown"};
      player.tick(.016);
      camera.position.set(-3.55,1.62,-.45);
      camera.lookAt(-4.7,1,-4.65);
      renderer.setPixelRatio(1);
      const frames=[];
      for(let i=0;i<105;i++){
        const now=await new Promise(requestAnimationFrame);
        if(i>=14)frames.push(now);
        camera.rotation.y+=.00018;
        renderer.render(scene,camera);
      }
      const gaps=frames.slice(1).map((v,i)=>v-frames[i]).sort((a,b)=>a-b);
      return {...out,fps:90000/(frames.at(-1)-frames[0]),p95:gaps[85],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
    };`,resolveDir:process.cwd()+"/src"},format:"esm",write:false,bundle:true});
  await page.route("**/app.js",r=>r.fulfill({contentType:"text/javascript",body:outputFiles[0].text}));
  for(const variant of process.argv.slice(2)){
    await page.goto(url+"/?style=classic&furniture="+variant);
    await page.waitForSelector("canvas[data-resident]");
    if(variant!=="original")await page.waitForSelector("canvas[data-furniture=blender]");
    await page.waitForTimeout(500);
    console.log(variant,await page.evaluate(()=>window.sample()));
    await page.screenshot({path:"previews/nook-"+variant+".jpg",quality:94});
  }
});
