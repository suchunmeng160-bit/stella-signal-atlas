// Central-body inverse-square gravity with a symplectic fixed timestep.
// Distances are in visual planet radii, time in seconds.
export const MU=3.4, STEP=1/120, COLLISION=1.035;
export function advance(p,v,dt=STEP){
  const r=Math.max(.5,Math.hypot(p.x,p.y)),k=-MU/(r*r*r);
  v.x+=p.x*k*dt;v.y+=p.y*k*dt;p.x+=v.x*dt;p.y+=v.y*dt;
}
export function circular(p,side=1){
  const r=Math.max(COLLISION,Math.hypot(p.x,p.y)),v=Math.sqrt(MU/r)*side;
  return {x:-p.y/r*v,y:p.x/r*v};
}
export function releaseVelocity(p,drag){
  const speed=Math.hypot(drag.x,drag.y);
  const tangent=circular(p, (p.x*drag.y-p.y*drag.x<-.04)?-1:1);
  // Slow release is forgiving: start near a stable circular trajectory.
  // Faster gestures retain their direction and speed.
  const blend=Math.min(1,speed/2.55),limit=Math.min(1,3.9/Math.max(.001,speed));
  return {x:tangent.x*(1-blend)+drag.x*limit*blend,y:tangent.y*(1-blend)+drag.y*limit*blend};
}
export function forecast(pos,vel,seconds=4.5){
  const p={...pos},v={...vel},points=[{...p}];let fate='orbit';
  for(let i=0;i<seconds/STEP;i++){
    advance(p,v);
    if(i%8===0)points.push({...p});
    const r=Math.hypot(p.x,p.y);
    if(r<COLLISION){points.push({...p});fate='collision';break}
    if(r>5.3){fate='escape';break}
  }
  return {points,fate};
}
