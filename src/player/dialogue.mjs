import {Vector3} from "three";

export function dialogue(camera,on,pauseControls,capture){
  const bubble=document.querySelector("#speech"),form=document.querySelector("#say");
  const line=bubble.querySelector("span");
  const field=form.elements.text,talk=document.querySelector("#talk");
  const notice=document.querySelector("#dialogue-notice"),anchor=new Vector3();
  const pending=[];
  let near=false,sending=false,active=null,context={},timeout,stream;
  function notify(text){
    notice.textContent=text;notice.hidden=false;
    clearTimeout(timeout);timeout=setTimeout(()=>notice.hidden=true,3500);
  }
  function connect(){
    stream=new EventSource("/api/character/stream");
    stream.addEventListener("character",e=>{
      const event=JSON.parse(e.data);
      pending.push(event);
      if(pending.length>20)pending.shift();
    });
    stream.onerror=()=>{talk.title="角色消息连接中断，正在重连"};
    stream.onopen=()=>talk.title="说话";
  }
  function close(){
    field.blur();form.hidden=true;
    document.body.classList.remove("typing");
  }
  function open(){
    if(!near||sending)return;
    pauseControls();
    form.hidden=false;document.body.classList.add("typing");
    field.focus();
  }
  on(talk,"click",open);
  on(form.querySelector("[type=button]"),"click",close);
  on(field,"keydown",e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==="Escape"){e.preventDefault();close()}
  });
  on(form,"submit",async e=>{
    e.preventDefault();
    const text=field.value.trim();
    if(!text||sending)return;
    sending=true;field.readOnly=true;
    try{
      const screenshot=form.elements.snapshot.checked?capture():undefined;
      const res=await fetch("/api/messages",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({text,...context,screenshot}),signal:AbortSignal.timeout(6000)});
      if(!res.ok)throw Error();
      field.value="";close();notify("你说："+text);
    }catch{notify("未确认发送，已保留文字，请检查本地服务")}
    finally{field.readOnly=false;sending=false}
  });
  function keydown(e){
    if(!form.hidden)return true;
    if(e.key==="Enter"&&near&&!e.repeat&&!e.isComposing&&!e.target.closest?.("details")){
      e.preventDefault();open();return true;
    }
    return false;
  }
  function next(){
    if(!stream)connect();
    const now=performance.now();
    if(active&&now>=active.until){active=null;bubble.hidden=true}
    if(!active&&pending.length){
      active=pending.shift();
      active.start=now;active.until=now+active.durationMs;
      line.textContent=active.text||"";line.scrollTop=0;
      bubble.hidden=!active.text;
      bubble.dataset.event=String(active.id);
    }
    if(active){
      active.elapsed=(now-active.start)/1000;
      active.left=(active.until-now)/1000;
    }
    return active;
  }
  function update(friend,closeEnough,activity){
    near=closeEnough;talk.hidden=!near;
    context={activity,location:camera.position.z>11?"yard":"room"};
    if(bubble.hidden)return;
    const overflow=line.scrollHeight-line.clientHeight;
    if(overflow>0)line.scrollTop=overflow*Math.max(0,Math.min(1,(active.elapsed*1000/active.durationMs-.12)/.76));
    camera.updateMatrixWorld();
    friend.headPosition(anchor).project(camera);
    const w=bubble.offsetWidth,h=bubble.offsetHeight;
    const x=(anchor.x+1)*innerWidth*.5,y=(1-anchor.y)*innerHeight*.5;
    const dock=anchor.z>1||anchor.z< -1||x<0||x>innerWidth||y<h+12||y>innerHeight-100;
    bubble.classList.toggle("docked",dock);
    bubble.style.left=(dock?innerWidth/2:Math.min(innerWidth-w/2-10,Math.max(w/2+10,x)))+"px";
    bubble.style.top=(dock?Math.min(innerHeight*.42,100+h):y)+"px";
  }
  return {keydown,next,update,get typing(){return !form.hidden},dispose(){clearTimeout(timeout);stream?.close()}};
}
