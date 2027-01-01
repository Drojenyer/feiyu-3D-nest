import {runBrowser} from "./browser.mjs";
import assert from "node:assert/strict";
await runBrowser(async(page,url)=>{
  const errors=[];
  page.on("pageerror",e=>{console.error(e);errors.push(String(e))});
  await page.goto(url);
  const state=async s=>{
    await page.waitForSelector('canvas[data-ball="'+s+'"]',{timeout:45000});
    console.log(s);if(s==="pickup")await page.waitForTimeout(320);if(s==="carry")await page.waitForTimeout(650);
    if(process.env.SCREENSHOT)await page.screenshot({path:"previews/ball-"+s+".jpg"});
  };
  await state("floor");
  await page.keyboard.press("q");
  await state("held");
  await page.click("#ball");
  await state("flight");
  await state("pickup");
  await page.keyboard.press("r");
  await state("carry");

  await page.keyboard.press("r");
  await state("give");
  await state("held");
  assert.deepEqual(errors,[]);
});
