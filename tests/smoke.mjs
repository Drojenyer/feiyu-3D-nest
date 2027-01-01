import {runBrowser} from "./browser.mjs";
import {existsSync} from "node:fs";
import assert from "node:assert/strict";
await runBrowser(async(page,url)=>{
  const errors=[];
  page.on("pageerror",e=>{console.error(e);errors.push(String(e))});
  await page.goto(url);
  await page.waitForSelector('canvas[data-resident]',{timeout:30000});
  const custom=process.env.NEST_SCENE_ONLY!=="1"&&existsSync("feiyu.glb")&&existsSync("local-character/materials.json");
  assert.equal(await page.locator("#room canvas").getAttribute("data-resident"),custom?"feiyu":"none");
  const shot=async name=>{if(process.env.SCREENSHOT)await page.screenshot({path:"previews/"+name+".jpg"})};
  const state=label=>page.waitForFunction(t=>document.querySelector("#status").textContent.includes(t),label);
  await state("正在看你");
  await shot("lounge");
  for(const [key,label] of [["e","你好"],["f","舒服"],["g","一跳"],["h","跳舞"]]){
    await page.keyboard.press(key);
    await state(label);
    await page.waitForTimeout(400);
    await shot("lounge-"+key);
  }
  await page.click('[data-key="T"]');
  await state("跟着你");
  await page.keyboard.down("s");
  await page.waitForTimeout(1600);
  await page.keyboard.up("s");
  await page.keyboard.press("t");
  await page.keyboard.press("c");
  await state("你好");
  await page.keyboard.press("r");
  await state("散步");
  await page.waitForTimeout(1100);
  await shot("lounge-walk");
  assert.deepEqual(errors,[]);
});
