import {STEP,COLLISION,advance,circular,releaseVelocity,forecast} from './gravity-physics.js';
const canvas=document.querySelector('#gravity-layer'), ctx=canvas.getContext('2d');
const spark=document.querySelector('#spark'),hint=document.querySelector('#hint');
const instructions=document.querySelector('#instructions'),demoBtn=document.querySelector('#demo'),resetBtn=document.querySelector('#reset');
const message=document.querySelector('#orbit-message'),saturn=document.querySelector('#saturn');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const hero=document.querySelector('.hero'),detail=document.querySelector('#detail'),spin=document.querySelector('#spin');
const TAU=Math.PI*2,initial={x:-1.12,y:-.82};
let width=innerWidth,height=innerHeight,dpr=1,center={x:0,y:0,r:1};
let p={...initial},v={x:0,y:0},mode='idle',drag=null, trail=[], dust=[], prediction=[],acc=0;
let t0=performance.now(),last=t0,angle=0,totalAngle=0,flightStart=0,returnAt=0,demoStart=0,clicked=false,wasDemo=false,demonstrated=false,done=false,noticeUntil=0;
let statusText='';
function setStatus(text){if(text!==statusText){statusText=text;instructions.textContent=text}}
function reference(){
  const b=saturn.getBoundingClientRect(),live=window.gravityPlanet;
  center=live&&live.r>0?{...live}:{x:b.left+b.width/2,y:b.top+b.height/2,r:b.width*.244};
}
function screen(q){return {x:center.x+q.x*center.r,y:center.y+q.y*center.r}}
function norm(x,y){return {x:(x-center.x)/center.r,y:(y-center.y)/center.r}}
function reset(manual=false){
  p={...initial};v={x:0,y:0};mode='idle';drag=null;trail=[];dust=[];prediction=[];acc=0;
  totalAngle=0;done=false;spark.classList.remove('dragging','flying','gone');message.classList.remove('show');
  setStatus('拖动星辰，松开以改变轨迹。');
  if(manual){clicked=true;demonstrated=true;wasDemo=false}
}
function resize(){
  width=innerWidth;height=innerHeight;dpr=Math.min(devicePixelRatio||1,1.65);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);reference();
}
function renderBody(pos){
  const s=screen(pos);spark.style.left=s.x+'px';spark.style.top=s.y+'px';
  // Always keep the instruction readable; its pointer follows the small star.
  const right=width<=720?s.x<width-155:s.x<410;
  hint.style.left=(right?s.x+25:s.x-25)+'px';hint.style.top=s.y+'px';
  hint.style.transform=right?'translateY(-50%)':'translate(-100%,-50%)';
  hint.style.flexDirection=right?'row':'row-reverse';
  hint.classList.toggle('hide',mode!=='idle'&&mode!=='demo-guide');
}
function getDragVelocity(now){
  if(!drag||drag.samples.length<2)return {x:0,y:0};
  const samples=drag.samples,tail=samples[samples.length-1];
  if(now-tail.t>125)return {x:0,y:0};
  let head=samples[0];
  for(const s of samples){if(tail.t-s.t>=105)head=s;else break}
  const dt=Math.max(.055,(tail.t-head.t)/1000);
  if(head===tail)return {x:0,y:0};
  return {x:(tail.p.x-head.p.x)/dt,y:(tail.p.y-head.p.y)/dt};
}
function leaveTrail(q,now,strong=false){
  const prior=trail.at(-1);
  if(!prior||Math.hypot(prior.x-q.x,prior.y-q.y)>.014){
    trail.push({x:q.x,y:q.y,t:now});
    if(trail.length>220)trail.shift();
    if(!reduce.matches)for(let i=0;i<(strong?3:1);i++){
      dust.push({x:q.x+(Math.random()-.5)*.027,y:q.y+(Math.random()-.5)*.027,vx:(Math.random()-.5)*.13,vy:(Math.random()-.5)*.13,t:now,life:450+Math.random()*800,size:.45+Math.random()*.8});
    }
  }
  if(dust.length>460)dust.splice(0,dust.length-460);
}
function launch(now,vel,fromDemo=false){
  v={...vel};mode='flight';wasDemo=fromDemo;flightStart=now;angle=Math.atan2(p.y,p.x);totalAngle=0;acc=0;done=false;
  prediction=[];spark.classList.remove('dragging','gone');spark.classList.add('flying');
  setStatus('星辰正在飞行。你可以随时再次抓住它。');
  noticeUntil=0;
}
function burst(now,text){
  mode='return';returnAt=now+1150;spark.classList.add('gone');
  if(!reduce.matches)for(let i=0;i<62;i++){
    const a=Math.random()*TAU,s=.14+Math.random()*.65;
    dust.push({x:p.x,y:p.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:now,life:400+Math.random()*570,size:.55+Math.random()*1.35});
  }
  setStatus(text);
}
function outOfBounds(q){
  const s=screen(q);return s.x<-25||s.x>width+25||s.y<35||s.y>height-15||Math.hypot(q.x,q.y)>5.3;
}
function pointerdown(e){
  if(e.button!==0||!e.isPrimary)return;
  e.preventDefault();clicked=true;demonstrated=true;wasDemo=false;
  reference();mode='drag';done=false;message.classList.remove('show');
  spark.classList.remove('flying','gone');spark.classList.add('dragging');
  const q=norm(e.clientX,e.clientY);
  drag={id:e.pointerId,offset:{x:p.x-q.x,y:p.y-q.y},samples:[{p:{...p},t:performance.now()}]};
  spark.setPointerCapture(e.pointerId);setStatus('移动星辰，虚线预示松开后的轨迹。');
}
function pointermove(e){
  if(!drag||e.pointerId!==drag.id)return;
  const q=norm(e.clientX,e.clientY);p={x:q.x+drag.offset.x,y:q.y+drag.offset.y};
  let now=performance.now();drag.samples.push({p:{...p},t:now});
  while(drag.samples.length>2&&now-drag.samples[0].t>175)drag.samples.shift();
  leaveTrail(p,now,true);
  const f=forecast(p,releaseVelocity(p,getDragVelocity(now)),4.2);prediction=f.points;
}
function pointerup(e){
  if(!drag||e.pointerId!==drag.id)return;
  let now=performance.now();const velocity=releaseVelocity(p,getDragVelocity(now));
  const id=drag.id;drag=null;
  if(spark.hasPointerCapture(id))spark.releasePointerCapture(id);
  launch(now,velocity);
}
spark.addEventListener('pointerdown',pointerdown);spark.addEventListener('pointermove',pointermove);
spark.addEventListener('pointerup',pointerup);
spark.addEventListener('pointercancel',()=>reset(true));
spark.addEventListener('lostpointercapture',()=>{if(drag)reset(true)});
spark.addEventListener('click',e=>{if(e.detail===0){clicked=true;demonstrated=true;launch(performance.now(),circular(p))}});
spark.addEventListener('keydown',e=>{
  if(e.key==='Escape'){reset(true);return}
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();clicked=true;demonstrated=true;
  const q={...p},d=.2;if(e.key==='ArrowUp')q.y-=d;if(e.key==='ArrowDown')q.y+=d;if(e.key==='ArrowLeft')q.x-=d;if(e.key==='ArrowRight')q.x+=d;
  p=q;launch(performance.now(),circular(p));
});
function startDemo(now){
  if(drag)return;
  reset();wasDemo=true;demonstrated=true;mode='demo-guide';demoStart=now;
  setStatus('演示中：拖动星辰，然后松开。');
}
demoBtn.addEventListener('click',()=>{clicked=true;startDemo(performance.now())});
resetBtn.addEventListener('click',()=>reset(true));
function draw(now,dt){
  ctx.clearRect(0,0,width,height);
  if(prediction.length>1&&mode==='drag'){
    ctx.strokeStyle='#ffe0a29b';ctx.lineWidth=1.25;ctx.setLineDash([3,6]);ctx.beginPath();
    prediction.forEach((q,i)=>{let s=screen(q);if(i)ctx.lineTo(s.x,s.y);else ctx.moveTo(s.x,s.y)});ctx.stroke();ctx.setLineDash([]);
    const end=screen(prediction.at(-1));ctx.strokeStyle='#ffdf9d77';ctx.beginPath();ctx.arc(end.x,end.y,3,0,TAU);ctx.stroke();
  }
  trail=trail.filter(q=>now-q.t<1900);
  for(let i=1;i<trail.length;i++){
    const a=screen(trail[i-1]),b=screen(trail[i]),fade=Math.max(0,1-(now-trail[i].t)/1900);
    ctx.strokeStyle='rgba(248,199,111,'+fade*fade*.68+')';ctx.lineWidth=.7+fade*1.1;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  dust=dust.filter(q=>now-q.t<q.life);
  ctx.globalCompositeOperation='lighter';
  for(const q of dust){
    q.x+=q.vx*dt;q.y+=q.vy*dt;
    const a=screen(q),fade=1-(now-q.t)/q.life;
    ctx.fillStyle='rgba(254,215,146,'+fade*.89+')';ctx.beginPath();ctx.arc(a.x,a.y,q.size*Math.max(.35,fade),0,TAU);ctx.fill();
  }
  ctx.globalCompositeOperation='source-over';
  if(mode==='demo-guide'){
    // A hand-like ring briefly indicates the action (not a blocking overlay).
    const a=screen(p);ctx.strokeStyle='#ffe5b7';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.arc(a.x+10,a.y+10,13,0,TAU);ctx.stroke();
    ctx.fillStyle='#f6dfb1';ctx.font='11px system-ui';ctx.fillText('拖动',a.x+26,a.y+24);
  }
}
function tick(now){
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  if(hero.inert||detail.open||document.hidden){t0=now;if(mode!=='idle')reset();requestAnimationFrame(tick);return}
  reference();
  const paused=spin.classList.contains('paused');
  if(mode==='idle'&&!clicked&&!demonstrated&&!reduce.matches&&!paused&&now-t0>5400)startDemo(now);
  if(mode==='demo-guide'){
    const progress=Math.min(1,(now-demoStart)/1620);
    const ease=progress*progress*(3-2*progress);
    const a=Math.atan2(initial.y,initial.x)+.48*ease,r=Math.hypot(initial.x,initial.y)-.04*ease;p={x:r*Math.cos(a),y:r*Math.sin(a)};
    leaveTrail(p,now,true);
    if(progress>=1)launch(now,circular(p),true);
  }
  if(mode==='flight'){
    acc+=paused?0:dt;
    while(acc>=STEP){
      acc-=STEP;advance(p,v);
      const r=Math.hypot(p.x,p.y),a=Math.atan2(p.y,p.x);
      totalAngle+=Math.atan2(Math.sin(a-angle),Math.cos(a-angle));angle=a;
      if(r<COLLISION){burst(now,'星辰落入土星的引力范围，正在重新聚集。');break}
      if(outOfBounds(p)){burst(now,'星辰挣脱了引力，正在返回。');break}
    }
    if(mode==='flight'){ 
      leaveTrail(p,now,true);
      if(!done&&Math.abs(totalAngle)>=TAU){
        done=true;message.classList.add('show');setStatus('你创造了一条完整的轨道。再拖一次，试试另一种可能。');
      }
      if(wasDemo&&now-flightStart>6000){reset();wasDemo=false;}
    }
  }
  if(mode==='return'&&now>=returnAt)reset();
  if(mode==='drag'&&drag){
    // Recompute a stationary hover forecast as release momentum decays.
    const f=forecast(p,releaseVelocity(p,getDragVelocity(now)),4.2);prediction=f.points;
  }
  draw(now,dt);
  const visual=mode==='idle'?{x:p.x+(reduce.matches||paused?0:.018*Math.sin(now*.0021)),y:p.y+(reduce.matches||paused?0:.018*Math.sin(now*.0016))}:p;
  renderBody(visual);
  requestAnimationFrame(tick);
}
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden&&mode==='demo-guide')reset()});
resize();reset();requestAnimationFrame(tick);
