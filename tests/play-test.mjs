import {runBrowser} from "./browser.mjs";
import {build} from "esbuild";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
await runBrowser(async(page,url)=>{
  const errors=[];
  page.on("console",m=>{if(m.type()==="error"){console.log(m.text().slice(0,800));errors.push(m.text())}});
  page.on("pageerror",e=>{errors.push(String(e));console.error(e)});
  // Drive the actual player and scene at fixed time steps for reproducible views.
  const app=await readFile("src/app.mjs","utf8");
  const output=await build({stdin:{contents:app.slice(0,app.indexOf("let last"))+`
  window.residentPosition=()=>scene.getObjectByName("頭").parent.parent.getWorldPosition(camera.position.clone()).toArray();
  window.otherCard=()=>{
    const v=player.view;
    const cards=[];
    scene.traverse(o=>{if(o.name.startsWith("Card-")&&o.visible&&o.parent.visible&&o.position.z<-.2)cards.push(o)});
    const card=cards[Math.floor(cards.length/2)];
    const pos=card.getWorldPosition(camera.position.clone()).project(v);
    return [(pos.x+1)*innerWidth/2,(1-pos.y)*innerHeight/2];
  };
  window.timeAt=h=>{updateLight(new Date(2026,5,5,h,15),true);renderer.render(scene,player.view)};
  window.frame=(count,x,y,z,tx,ty,tz)=>{
    for(let i=0;i<count;i++)player.tick(.05);
    if(x!=null){camera.position.set(x,y,z);camera.lookAt(tx,ty,tz)}
    renderer.render(scene,player.view);
    return document.querySelector("#status").textContent;
  };
  `,resolveDir:process.cwd()+"/src"},format:"esm",write:false,bundle:true});
  await page.route("**/app.js",r=>r.fulfill({contentType:"text/javascript",body:output.outputFiles[0].text}));
  await page.addInitScript(()=>{
    // Use a reproducible deal so the UI replay check has a bounded length.
    let seed=71;
    const source=Math.random;
    window.seedDeck=()=>{Math.random=()=>((seed=seed*16807%2147483647)/2147483647)};
    window.restoreRandom=()=>{Math.random=source};
  });
  await page.goto(url);
  await page.waitForSelector('[data-resident][data-style="daylight"]');
  const frame=(...args)=>page.evaluate(args=>window.frame(...args),args);
  const shot=async name=>{if(process.env.SCREENSHOT)await page.screenshot({path:"previews/play-"+name+".jpg",quality:93})};
  await frame(1);
  const empty=await page.locator("#room canvas").getAttribute("data-resident")==="none";
  for(const h of [7,12,18,22,12]){
    await page.evaluate(hour=>window.timeAt(hour),h);
    await shot("hour"+h);
  }
  if(empty){
    assert.equal(await page.locator("#talk").isVisible(),false);
    await page.keyboard.press("Enter");
    assert(await page.locator("#say").isHidden());
  }else{
  await page.keyboard.press("Enter");
  await frame(24);
  await shot("listen");
  await page.keyboard.press("Escape");
  await frame(2);
  assert(await page.locator("#say").isHidden());
  await page.keyboard.press("Enter");
  await frame(24);
  const fixed=await page.evaluate(()=>window.residentPosition());
  await frame(120);
  const still=await page.evaluate(()=>window.residentPosition());
  assert(Math.hypot(...fixed.map((n,i)=>n-still[i]))<.001);
  await page.getByRole("textbox").fill("你现在看到什么？");
  await page.check("[name=snapshot]");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#say",{state:"hidden",timeout:4000});
  const msg=(await (await fetch(url+"/api/messages")).json()).messages[0];
  assert.match(msg.screenshot,/^data:image\/jpeg;base64,/);
  assert.deepEqual(await page.evaluate(async uri=>{
    const im=new Image();im.src=uri;await im.decode();return [im.width,im.height];
  },msg.screenshot),[640,360]);
  if(process.env.SCREENSHOT)await (await import("node:fs/promises")).writeFile("previews/play-eye.jpg",Buffer.from(msg.screenshot.split(",")[1],"base64"));
  console.log("character screenshot",msg.screenshot.length);
  }
  await page.keyboard.press("q");await frame(3);
  await page.keyboard.press("x");await frame(15);
  assert.equal(await page.locator("#room canvas").getAttribute("data-ball"),"floor");
  for(const key of ["gomoku","turtle","stud"]){
    const destination=key==="gomoku"?key:"cards";
    await page.click("summary");await page.click('[data-go="'+destination+'"]');
    await frame(126);
    await shot(key+"-table");
    if(key!=="gomoku")await page.evaluate(()=>window.seedDeck());
    await page.click("#invite",{timeout:3000});
    if(key!=="gomoku")await page.click('[data-mode="'+key+'"]');
    const surface=page.locator(key==="gomoku"?"#chess":"#card-ui");
    for(let i=0;i<65&&!await surface.isVisible();i++)await frame(10);
    assert(await surface.isVisible(),key);
    if(key==="gomoku"){
      await frame(18);
      await page.mouse.click(550,420);await frame(10);await shot("black");
      await frame(30);await shot("white");await frame(20);
      assert.equal(await surface.getAttribute("data-moves"),"2");
      assert.match(await page.locator("#chess strong").innerText(),/轮到你/);
      await page.mouse.click(630,420);await frame(60);
      assert.equal(await surface.getAttribute("data-moves"),"4");
    }else{
      await frame(25);await shot(key);
      const turn=()=>surface.getAttribute("data-turn");
      if(key==="turtle"){
        await page.setViewportSize({width:390,height:844});
        await frame(12);await shot("narrow");
        await page.setViewportSize({width:1100,height:780});
        await frame(12);
        const [px,py]=await page.evaluate(()=>window.otherCard());
        await page.mouse.move(px,py);await frame(4);await page.mouse.click(px,py);
        await frame(11);await shot("draw");await frame(54);
        assert.notEqual(await surface.getAttribute("data-round"),"0");
        for(let i=0;i<200&&await turn()!=="done";i++){
          if(await turn()==="0")await page.click('[data-move="random"]',{timeout:2000});
          await frame(67);
        }
      }else{
        for(let i=0;i<15&&await turn()!=="done";i++){
          if(await turn()==="0")await page.locator('[data-move="check"],[data-move="call"]').first().click();
          await frame(28);
          if(i===1)await shot("stud-bets");
        }
      }
      assert.equal(await turn(),"done");await frame(12);await shot(key+"-end");
      await page.click('[data-move="again"]');await frame(3);
      assert.equal(await surface.getAttribute("data-round"),"0");
      await page.evaluate(()=>window.restoreRandom());
    }
    await surface.locator(".exit").click();await frame(35);
    console.log(key,"passed");
  }
  if(!empty)for(const [key,label] of [["meal","吃白米饭"],["mat","坐垫上"],["sofa","沙发上"],["bed","床上"],["swing","荡秋千"]]){
    await page.click("summary");await page.click('[data-place="'+key+'"]');
    let status;
    for(let i=0;i<120;i++){status=await frame(5);if(status.includes(label))break}
    console.log(key,status);assert(status.includes(label));
    await frame(15);await shot(key+"-mid");await frame(42);await shot(key);
    if(key==="meal"){
      await page.click("#feed",{timeout:3000});await frame(32);
      await shot("feed");assert.match(await frame(14),/好吃/);await frame(34);
    }
  }
  if(empty){
    await page.click("summary");await page.click('[data-go="outside"]');await frame(160);
    assert.equal(await page.locator("aside strong").textContent(),"花树小院");
  }
  for(const h of [7,12,18,22]){
    await page.evaluate(hour=>window.timeAt(hour),h);await shot("garden"+h);
  }
  assert.deepEqual(errors,[]);
});