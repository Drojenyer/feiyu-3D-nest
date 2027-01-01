import {runBrowser} from "./browser.mjs";
import {build} from "esbuild";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
await runBrowser(async(page,url)=>{
  const errors=[];
  page.on("pageerror",e=>{errors.push(String(e));console.error(e)});
  // Drive the actual player and scene at fixed time steps for reproducible views.
  const app=await readFile("src/app.mjs","utf8");
  const output=await build({stdin:{contents:app.slice(0,app.indexOf("let last"))+`
  const original=world.furniture.geometry;
  window.originalFurniture=()=>world.furniture.visible&&world.furniture.geometry===original;
  window.gloves=()=>scene.children.filter(o=>o.name.startsWith("PlayerGlove")&&o.visible).length;
  window.frame=count=>{
    for(let i=0;i<count;i++)player.tick(.05);

    renderer.render(scene,camera);
    return document.querySelector("#status").textContent;
  };
  `,resolveDir:process.cwd()+"/src"},format:"esm",write:false,bundle:true});
  await page.route("**/app.js",r=>r.fulfill({contentType:"text/javascript",body:output.outputFiles[0].text}));
  await page.goto(url);
  await page.waitForSelector('[data-resident]');
  const frame=(...args)=>page.evaluate(args=>window.frame(...args),args);
  const shot=async name=>{
    const number=await page.evaluate(()=>window.gloves());
    assert.equal(number,["idle","throw"].includes(name)?0:2,name);
    if(process.env.SCREENSHOT)await page.screenshot({path:"previews/hands-"+name+".jpg",quality:93});
  };
  await page.waitForSelector("canvas[data-furniture=blender]");
  await frame(1);
  await shot("idle");
  for(const key of ["f","g"]){
    await page.keyboard.press(key);
    console.log(await frame(15));await shot(key);
    await frame(60);
    assert.equal(await page.evaluate(()=>window.gloves()),0);
  }
  await page.keyboard.press("q");await frame(10);await shot("hold");
  await page.keyboard.press("q");await frame(10);await shot("throw");
  // A missing optional asset must leave the built-in furniture visible.
  await page.route("**/daylight/room.glb",r=>r.fulfill({status:404,body:""}));
  await page.reload();
  await page.waitForSelector("canvas[data-resident]");
  assert(await page.evaluate(()=>window.originalFurniture()));
  assert.deepEqual(errors,[]);
});
