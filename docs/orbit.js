// Positions live on rotating spheres, an equatorial ring plane and a spiral disk.
// Render to an additive pixel buffer so the same point clouds work without WebGL.
(() => {
  const tau = 2*Math.PI;
  const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
  let seed = 80255;
  function random(){
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  }
  const scatter = () => random()+random()+random()-1.5;
  const play = document.querySelector("#spin");
  const sky = document.querySelector("#sky");
  const dialog = document.querySelector("dialog");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const phonePortrait = matchMedia("(max-width: 600px) and (orientation: portrait)");
  let playing = !motion.matches;
  let frame = 0;
  let clock = 0;
  let previous = 0;

  let land;
  const map = new Image();
  map.onload = () => {
    // Natural Earth land outlines, rasterized from the QGIS world map.
    const mask = document.createElement("canvas");
    mask.width = 1024;
    mask.height = 512;
    const context = mask.getContext("2d");
    context.drawImage(map,0,0);
    land = context.getImageData(0,0,1024,512).data;
    const earth = scenes.find(s=>s.kind==="earth");
    earth.cloud = null;
    request();
  };
  map.src = "art/continents.png";

  const ctx = sky.getContext("2d");
  let stars=[], w,h, trails=[],visibleMap=false;
  function prepareSky() {
    const dpr=Math.min(1.35,devicePixelRatio);
    w=sky.clientWidth;h=sky.clientHeight;
    sky.width=w*dpr; sky.height=h*dpr;
    ctx.scale(dpr,dpr);
    const save=seed;
    seed=719;
    stars=Array.from({length:Math.max(230,Math.round(w*h/1100))},()=>({
      x:random()*w,y:random()*h,phase:random()*tau,m:random()**7,speed:.24+random()*.45,opacity:.32+random()*.65
    }));
    seed=save;
    placeOrbits();
  }
  function placeOrbits(){
    visibleMap=document.body.classList.contains("map");
    trails=[];
    if(!visibleMap)return;
    const atlas=document.getElementById("atlas");
    const width=atlas.clientWidth,height=atlas.clientHeight;
    for(const button of atlas.children){
      const kind=button.dataset.group;
      if(kind==="galaxy")continue;
      const r=button.offsetWidth*.412;
      const tilt=kind==="mars"?.31:kind==="earth"?-.38:-.45;
      const dots=Array.from({length:Math.floor(r*7)},()=>[random()*tau,1+scatter()*.032,random()**3]);
      trails.push({kind,x:(w-width)/2+button.offsetLeft,y:(h-height)/2+button.offsetTop,r,
         tilt,dots,phase:kind==="mars"?3.35:kind==="earth"?.25:2.89,
         color:kind==="earth"?"#adcefc":"#ffd292"});
    }
  }
  function paintSky(){
    ctx.clearRect(0,0,w,h);
    let i=0;
    const rotation=clock*.0045,cos=Math.cos(rotation),sin=Math.sin(rotation);
    for(const star of stars){
      const {x,y,phase,m,speed,opacity}=star;
      const drift=1+m*1.5;
      const dx=(x-w/2)*cos-(y-h/2)*sin+w/2;
      const dy=(x-w/2)*sin+(y-h/2)*cos+h/2;
      const px=(dx+clock*(1.7+m*5)+parallax.x*drift+Math.sin(clock*.17+y*.005+phase*.14)*6*drift+2*w)%w;
      const py=(dy-clock*(.7+m*1.6)+parallax.y*drift+Math.sin(clock*.24+x*.005+phase*.13)*8*drift+2*h)%h;
      ctx.globalAlpha=opacity*(.75+.25*Math.sin(clock*speed+phase));
      ctx.fillStyle=i++%5===0?"#ffdda4":"#deeaff";
      ctx.beginPath();ctx.arc(px,py,.38+1.05*m,0,tau);ctx.fill();
      if(m>.64){
        ctx.globalAlpha*=.16;
        ctx.beginPath();ctx.arc(px,py,3,0,tau);ctx.fill();
        ctx.globalAlpha*=.24;
        ctx.beginPath();ctx.arc(px,py,6,0,tau);ctx.fill();
      }
    }
    for(const {kind,x,y,r,tilt,dots,phase,color} of trails){
      const obj=scenes.find(s=>s.kind===kind);
      if(!obj||progress>.99)continue;
      const phone = phonePortrait.matches;
      ctx.save();
      ctx.translate(phone ? obj.x : x+obj.ox, phone ? obj.y : y+obj.oy);
      ctx.rotate(tilt);
      ctx.fillStyle=ctx.strokeStyle=color;
      ctx.lineWidth=.72;ctx.globalAlpha=.19*(1-progress);
      ctx.beginPath();ctx.ellipse(0,0,r*1.42,r*.46,0,-.83,.83);ctx.stroke();
      ctx.beginPath();ctx.ellipse(0,0,r*1.42,r*.46,0,Math.PI-.83,Math.PI+.83);ctx.stroke();
      for(const [angle,radius,light] of dots){
        const a=angle+clock*.055;
        const xx=r*1.42*radius*Math.cos(a),yy=r*.46*radius*Math.sin(a);
        if(xx*xx+yy*yy<r*r)continue;
        ctx.globalAlpha=light*.65*(1-progress);
        ctx.fillRect(xx,yy,1,1);
      }
      const t=phase+clock*.084;
      const sx=r*1.42*Math.cos(t),sy=r*.46*Math.sin(t);
      ctx.globalAlpha=(1-progress)*clamp((Math.hypot(sx,sy)/r-.97)*8);
      ctx.shadowBlur=12;ctx.shadowColor=color;
      ctx.beginPath();ctx.arc(sx,sy,clamp(r*.037,2.4,5),0,tau);ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha=1;
  }

  // Cylindrical coordinates: radius, latitude height, azimuth, angular velocity.
  const stride=11;
  function makeCloud(kind,count) {
    const data=new Float32Array(count*stride);
    const galaxy=kind==="galaxy", saturn=kind==="saturn";
    const surface=galaxy?0:saturn?Math.floor(count*.68):count;
    for(let i=0;i<count;i++){
      const offset=i*stride;
      let az=random()*tau, height=random()*2-1;
      let radius=Math.sqrt(1-height*height);
      let speed=.049, red=1, green=.826, blue=.603;
      let energy=.21+random()**3*1.6;
      const cloud=Math.sin(az*7+height*20+2*Math.sin(az*3+height*7));
      if(i<surface){
        if(saturn){
          const lat=height+.023*cloud;
          const belts=.74+.2*Math.cos(lat*26)+.13*Math.sin(lat*55)+.12*Math.cos(lat*112);
          energy*=belts*(Math.abs(lat+.32)<.048?1.95:1);
          green=.77+random()*.18;
          blue=.54+random()*.31;
          if(random()<.045)radius+=.026*scatter();
        } else if(kind==="earth") {
          const u=Math.floor((az/tau)*1024);
          const v=Math.floor((Math.asin(height)/Math.PI+.5)*511);
          const ground=land && land[(v*1024+u)*4]>0;
          const clouds=cloud+.21*Math.sin(height*45+az*22);
          az+=Math.PI*1.45;
          speed=.042;
          if(ground){
            const light=random();
            red=1;green=.71+.23*light;blue=.39+.35*light;
            energy*=light>.8?3.7:1.55;
          } else {
            red=.39;green=.66;blue=1;
            energy*=.68;
          }
          if(clouds>1.01&&random()<.61){
            red=.75;green=.88;blue=1;
            energy+=.65*random();
            radius*=1.01;
          }
        } else {
          const veins=Math.cos(az*4+height*17+cloud*1.3);
          if(kind==="venus"){
            energy*=.84+.4*veins+.25*cloud;
            green=.66+random()*.2;blue=.32+random()*.27;
          }else{
            energy*=.83+.27*veins+.17*Math.sin(height*32+cloud);
            green=.44+random()*.25;blue=.26+random()*.2;
            if(Math.abs(height)>.9)green=blue=.8;
          }
        }
      } else if(galaxy){
        const arm=i%3;
        radius=random()**.98;
        const diffuse=random()<.37;
        az=arm*tau/3+5.9*Math.log(.16+radius)+scatter()*(diffuse?2.1:.48);
        height=scatter()*(.035+.053*(1-radius)**4);
        if(!diffuse)radius+=.005*scatter();
        speed=.048+.009/(.7+radius);
        energy*=1+.57*(1-radius)**3;green=.69+random()*.17;blue=.41+random()*.22;
        if(diffuse){red=.56;green=.68;blue=1;energy*=.7}
      } else {
        // Distinct ring bands and the dark gap between the two main rings.
        const band=random();
        if(band<.48)radius=1.16+random()*.34;
        else if(band<.76)radius=1.54+random()*.23;
        else radius=[1.095,1.143,1.22,1.353,1.413,1.484,1.569,1.788,1.85][i%9]+scatter()*.01;
        height=scatter()*(i%15===0?.05:.009);
        speed=.105/Math.pow(radius,1.5);
        energy*=.68+.3*Math.sin(radius*86);
        if(i%41===0){radius+=scatter()*.24;height+=scatter()*.1}
      }
      data.set([radius,height,az,speed,red,green,blue,energy,random(),scatter(),scatter()],offset);
    }
    return {data,surface};
  }

  // All objects share a single full-window point buffer. Model coordinates never
  // change on scatter, so reversing the transition restores the actual grains.
  const field=document.createElement('canvas');
  field.id="points"; field.setAttribute("aria-hidden","true"); sky.after(field);
  let gl=field.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true});
  const uniforms={};
  const vertex=`
  precision highp float;
  attribute vec4 orbit,tone;
  attribute vec3 seed;
  uniform vec2 viewport,center;
  uniform vec4 pose,style,hand,wake;
  uniform vec3 tail;
  uniform float time,scatter,volume;
  varying mediump vec3 light;
  varying mediump float halo;
  void main(){
    float radius=orbit.x, az=orbit.z+pose.x+time*orbit.w;
    vec3 p=vec3(radius*sin(az),orbit.y,radius*cos(az));
    float pitch=pose.y,tilt=pose.z;
    p.yz=mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch))*p.yz;
    p.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.xy;
    float z=p.z, luck=seed.x;
    bool spiral=style.x==2., ring=style.x==1.&&radius>1.06;
    if(!spiral&&z<0.&&(!ring||dot(p.xy,p.xy)<1.)){
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    float energy=tone.w;
    vec3 color=tone.xyz;
    if(!spiral&&!ring){
      float sun=clamp(dot(p,vec3(-.64,-.70,.38)),0.,1.);
      float rim=pow(max(0.,1.-z),3.);
      energy*=.15+1.56*sun+rim*(.31+sun*.62);
      if(volume>0.){
        float daylight=smoothstep(-.32,.67,dot(p,vec3(-.52,-.56,.64)));
        float edge=rim*(.24+.57*sun);
        energy=tone.w*(.13+1.58*daylight+edge);
      }
      if(style.x==3.||style.x==1.){
        color=mix(color*vec3(.43,.69,1.02),color,smoothstep(.0,.32,sun));
        if(style.x==3.)color=mix(color,vec3(.58,.84,1.),rim*.75);
      }
    }else if(ring){energy*=.69-.19*p.x+.12*z;}
    else{energy*=.82+.25*z;}
    vec2 pos=p.xy/(spiral?1.-z*.14:1.-z*volume*.14);
    float grain=fract(137.21*luck);
    pos+=seed.yz*.0025*sin(1.1*time+6.28*luck);
    // A soft fingertip, expanding wavefronts and a lagging vortex.
    vec2 d=pos-hand.xy;
    float dist=length(d);
    float reach=style.x==1.?.213:.305;
    if(dist<reach*2.8 && hand.z>0.001){
      vec2 normal=d/max(.006,dist);
      vec2 tangent=vec2(-normal.y,normal.x);
      float r=dist/reach;
      float mask=1.-smoothstep(.0,1.12,r);
      float wave=sin(r*12.-time*6.+seed.y*.45)*exp(-1.28*r);
      pos+=hand.z*reach*((mask*(.54+.63*luck)+.13*wave)*normal
             +.32*mask*tangent+seed.yz*mask*.25);
      energy*=1.+hand.z*(mask*.66+.34*wave);
    }
    vec2 v=pos-wake.xy;
    float u=length(v)/reach;
    float f=tail.z*exp(-2.2*u*u);
    pos+=f*(vec2(-v.y,v.x)*(.35+luck)+tail.xy*(.55+grain)+seed.yz*.04);
    if(scatter>0.){
      float phase=clamp((scatter-.12*grain)/.88,0.,1.);
      float a=phase*(.75+seed.y);
      pos=mat2(cos(a),sin(a),-sin(a),cos(a))*pos;
      pos+=(pos*(.5+luck)+seed.yz*1.8)*phase*phase*style.w;
      energy*=1.-smoothstep(.16,1.,phase);
    }
    energy*=.93+.11*sin(6.283*grain+time*(.8+luck*2.));
    vec2 pixel=center+pos*pose.w;
    gl_Position=vec4((pixel/viewport*2.-1.)*vec2(1.,-1.),0.,1.);
    halo=step(.984,luck);
    gl_PointSize=style.y*(1.65+grain*.94+halo*3.1);
    light=color*energy*style.z;
  }`;
  const fragment=`
  precision mediump float;
  varying mediump vec3 light;
  varying mediump float halo;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float r=dot(p,p);
    float alpha=mix(exp(-r*17.),exp(-r*35.)+.11*exp(-r*10.),halo);
    gl_FragColor=vec4(light*alpha,min(1.,alpha*2.));
  }`;
  function init(){
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    ['orbit','tone','seed'].forEach((name,i)=>gl.bindAttribLocation(program,i,name));
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    for(const key of 'viewport center pose style hand wake tail time scatter volume'.split(' '))uniforms[key]=gl.getUniformLocation(program,key);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    for(let i=0;i<3;i++)gl.enableVertexAttribArray(i);
  }
  if(gl)try{init()}catch(err){console.warn(err);gl=null}
  const parallax={x:0,y:0},target={x:0,y:0};
  let dpr=1,selected='',progress=0,opening=false,ready=null;
  const scenes=[...document.querySelectorAll('canvas[data-body]')].map((canvas,i)=>{
    const kind=canvas.dataset.body;
    const hit=canvas.closest('button,a');
    const scene={kind,canvas,hit,index:i,yaw:0,pitch:0,velocity:0,ox:0,oy:0,
      mx:0,my:0,hx:0,hy:0,wx:0,wy:0,force:0,hover:false,drag:null};
    function move(e){
      const b=canvas.getBoundingClientRect();
      scene.mx=(e.clientX-b.left-b.width/2-scene.ox)/scene.scale;
      scene.my=(e.clientY-b.top-b.height/2-scene.oy)/scene.scale;
      if(!scene.hover&&scene.force<.1){
        scene.hx=scene.wx=scene.mx;scene.hy=scene.wy=scene.my;
      }
      scene.hover=true;
      if(!scene.drag)return;
      const drag=scene.drag;
      if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>7)scene.moved=true;
      if(!scene.moved)return;
      const delta=(e.clientX-drag.x)/scene.scale;
      scene.yaw+=delta;
      scene.velocity=clamp(delta*14,-1.7,1.7);
      scene.pitch=clamp(scene.pitch+(e.clientY-drag.y)/scene.scale*.52,-.57,.63);
      drag.x=e.clientX;drag.y=e.clientY;request();
    }
    hit.addEventListener('pointermove',move);
    hit.addEventListener('pointerdown',e=>{
      if(e.button||!e.isPrimary)return;
      scene.moved=false;move(e);
      scene.drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY};
      hit.setPointerCapture(e.pointerId);
    });
    hit.addEventListener('pointerleave',()=>scene.hover=false);
    hit.addEventListener('lostpointercapture',e=>{scene.drag=null;if(e.pointerType!=='mouse')scene.hover=false});
    hit.addEventListener('dragstart',e=>e.preventDefault());
    hit.addEventListener('click',e=>{
      if(scene.moved&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
      scene.moved=false;
    },true);
    return scene;
  });
  window.addEventListener('pointermove',e=>{
    target.x=(.5-e.clientX/w)*12;target.y=(.5-e.clientY/h)*9;
  });
  function resize(){
    prepareSky();
    dpr=Math.min(devicePixelRatio||1,1.8,Math.sqrt(3400000/(w*h)));
    field.width=Math.round(w*dpr);field.height=Math.round(h*dpr);
    if(gl)gl.viewport(0,0,field.width,field.height);
    for(const s of scenes){
      const {canvas,kind}=s;
      const ww=canvas.clientWidth;
      const hero=kind==='saturn', spiral=kind==='galaxy';
      s.scale=ww*(hero?.244:spiral?.46:.412);
      s.type=hero?1:spiral?2:kind==='earth'?3:0;
      s.volume=phonePortrait.matches&&!hero&&!spiral?1:0;
      s.tilt=spiral?-.34:hero?-.365:kind==='earth'?-.24:-.38;
      s.incline=spiral?(phonePortrait.matches?.46:.36):hero?.188:.07;
      const density=hero?.21:spiral?.26:.46;
      s.count=Math.round(clamp(ww*ww*density*(gl?Math.min(1.6,dpr):.47),gl?11000:4000,gl?(hero?390000:162000):(hero?83000:39000)));
      s.cloud=null;
    }
    request();
  }
  function update(s,dt){
    const follow=1-Math.exp(-dt*21),slow=1-Math.exp(-dt*7);
    s.hx+=(s.mx-s.hx)*follow;s.hy+=(s.my-s.hy)*follow;
    s.wx+=(s.hx-s.wx)*slow;s.wy+=(s.hy-s.wy)*slow;
    s.force+=((s.hover&&!selected?1:0)-s.force)*(s.hover?follow:slow);
    if(!s.drag){s.yaw+=dt*s.velocity;s.velocity*=Math.exp(-dt*3.5)}
    const drift=Math.min(s.scale*.052,14),phase=clock*.35+s.index*2;
    s.ox=drift*Math.sin(phase*.71)+parallax.x*.61;
    s.oy=drift*Math.sin(phase)+parallax.y*.61;
    const b=s.canvas.getBoundingClientRect();
    s.x=b.left+b.width/2+s.ox;s.y=b.top+b.height/2+s.oy;
    if(s.kind==="saturn")window.gravityPlanet={x:s.x,y:s.y,r:s.scale};
    s.angle=s.incline+s.pitch+Math.sin(phase*.6)*.026;
    s.burst=selected===s.kind?progress:0;
    s.fade=selected&&selected!==s.kind?1-clamp(progress*1.65):1;
    if(!s.cloud){
      seed=424242+17*s.index;
      s.cloud=makeCloud(s.kind,s.count);
      if(gl){
        s.buffer??=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);gl.bufferData(gl.ARRAY_BUFFER,s.cloud.data,gl.STATIC_DRAW);
      }
    }
  }
  function draw(s){
    if(!s.fade||s.burst===1)return;
    if(!gl)return software(s);
    gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);
    for(let i=0;i<3;i++)gl.vertexAttribPointer(i,i===2?3:4,gl.FLOAT,false,stride*4,i*16);
    const pointScale=clamp(s.scale/(s.type===2?260:230),.78,1.14)*dpr;
    const brightness=[.80,.85,.28,.94][s.type]*clamp(s.scale*s.scale/s.count*[3.2,3.4,1.4,3.2][s.type]*(dpr/pointScale)**2,.46,2.1);
    gl.uniform2f(uniforms.center,s.x,s.y);
    gl.uniform4f(uniforms.pose,s.yaw,s.angle,s.tilt,s.scale);
    gl.uniform4f(uniforms.style,s.type,pointScale,s.fade*brightness,clamp(w/s.scale*.5,2,6));
    gl.uniform4f(uniforms.hand,s.hx,s.hy,s.force,0);
    gl.uniform4f(uniforms.wake,s.wx,s.wy,0,0);
    gl.uniform3f(uniforms.tail,clamp(s.hx-s.wx,-.18,.18),clamp(s.hy-s.wy,-.18,.18),s.force*clamp(Math.hypot(s.hx-s.wx,s.hy-s.wy)*4));
    gl.uniform1f(uniforms.scatter,s.burst);
    gl.uniform1f(uniforms.volume,s.volume);
    gl.drawArrays(gl.POINTS,0,s.count);
  }
  // Bilinear splats preserve subpixel motion even for the smallest grains.
  function deposit(pixels,index,weight,r,g,b) {
    pixels[index]+=r*weight;
    pixels[index+1]+=g*weight;
    pixels[index+2]+=b*weight;
    pixels[index+3]+=2450*weight;
  }
  function point(scene,x,y,r,g,b,energy,large){
    const width=scene.canvas.width;
    if(x<2||x>=width-3||y<2||y>=scene.canvas.height-3)return;
    const ix=x|0,iy=y|0,fx=x-ix,fy=y-iy;
    const index=(iy*width+ix)*4, below=index+width*4;
    const pixels=scene.image.data;
    deposit(pixels,index,energy*(1-fx)*(1-fy),r,g,b);
    deposit(pixels,index+4,energy*fx*(1-fy),r,g,b);
    deposit(pixels,below,energy*(1-fx)*fy,r,g,b);
    deposit(pixels,below+4,energy*fx*fy,r,g,b);
    if(large){
      const extra=energy*.17;
      deposit(pixels,index-4,extra,r,g,b);
      deposit(pixels,index-width*4,extra,r,g,b);
      deposit(pixels,below+8,extra,r,g,b);
      deposit(pixels,below+4+width*4,extra,r,g,b);
    }
  }
  // Software path keeps the same rotating 3D model on machines without WebGL.
  function software(s){
    const {data,surface}=s.cloud;
    const burst=s.burst,scale=Math.min(250,s.scale*1.25)/(1+burst*burst*1.75);
    const radius=Math.min(250,s.scale*1.25)*(s.type===1?2.01:1.35);
    const width=Math.ceil(radius*2),height=Math.ceil(s.type===1?width*.74:width);
    if(!s.layer||s.layer.canvas.width!==width||s.layer.canvas.height!==height){
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const context=canvas.getContext('2d');
      s.layer={canvas,context,image:context.createImageData(width,height)};
    }
    const {canvas,context,image}=s.layer;
    image.data.fill(0);
    const cp=Math.cos(s.angle),sp=Math.sin(s.angle),ca=Math.cos(s.tilt),sa=Math.sin(s.tilt);
    const norm=clamp(scale*scale/s.count*(s.type===2?.48:s.type===1?2.35:2.55),.36,2.6);
    for(let i=0;i<s.count;i++){
      const k=i*stride,a=data[k+2]+clock*data[k+3]+s.yaw;
      const depth=data[k]*Math.cos(a),z=depth*cp-data[k+1]*sp;
      const x=data[k]*Math.sin(a),y=data[k+1]*cp+depth*sp;
      if(s.type!==2&&z<0&&(i<surface||x*x+y*y<1))continue;
      let dx=x*ca-y*sa,dy=y*ca+x*sa;
      const light=clamp(-dx*.6-dy*.72+.39*z),luck=data[k+8];
      let e=data[k+7]*norm*(i<surface?.26+light*1.82+(1-z)**3*.65:.82);
      if(s.volume){
        const daylight=clamp((-.52*dx-.56*dy+.64*z+.32)/.99);
        const edge=(1-z)**3;
        e=data[k+7]*norm*(.13+1.58*daylight*daylight*(3-2*daylight)+edge*(.24+.57*light));
        const perspective=1-z*.14;
        dx/=perspective;
        dy/=perspective;
      }
      if(s.force>.01){
        const rx=dx-s.hx,ry=dy-s.hy,r=Math.sqrt(rx*rx+ry*ry);
        if(r<.49){
          const mask=clamp(1-r/.28)**2,shift=s.force*(mask*(.118+luck*.16)+.014*Math.sin(r*43-clock*6)*clamp(1-2*r))/Math.max(r,.012);
          dx+=(rx-ry*.48)*shift+data[k+9]*mask*.075;
          dy+=(ry+rx*.48)*shift+data[k+10]*mask*.075;
          e*=1+mask*.65;
          const swirl=s.force*clamp(1-r/.45)*.7;
          dx+=swirl*clamp(s.hx-s.wx,-.13,.13);
          dy+=swirl*clamp(s.hy-s.wy,-.13,.13);
        }
      }
      if(burst){
        dx+=(dx*luck+data[k+9])*burst*burst*2.8;
        dy+=(dy*luck+data[k+10])*burst*burst*2.8;
      }
      point(s.layer,dx*scale+width*.5,dy*scale+height*.5,255*data[k+4],255*data[k+5],255*data[k+6],e,luck>.93);
    }
    context.putImageData(image,0,0);
    const ratio=s.scale/scale;
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=s.fade*(1-burst*burst);
    ctx.drawImage(canvas,s.x-width*ratio/2,s.y-height*ratio/2,width*ratio,height*ratio);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  function request(){
    if(!frame&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(document.hidden)return;
    const dt=previous?Math.min(.07,(now-previous)/1000):.016;
    previous=now;
    if(playing){
      clock+=dt;
      parallax.x+=(target.x-parallax.x)*(1-Math.exp(-dt*3));
      parallax.y+=(target.y-parallax.y)*(1-Math.exp(-dt*3));
    }
    if(selected){
      progress=playing?clamp(progress+dt*(opening?1.37:-1.24)):(opening?1:0);
      if(!opening&&!progress)selected='';
      if(opening&&progress>=.72&&ready){
        const cb=ready;ready=null;cb();
      }
    }
    const visible=scenes.filter(s=>(s.kind!=='saturn')===visibleMap);
    if(!dialog.open||progress<1)for(const s of visible)update(s,playing?dt:0);
    paintSky();
    // Diffuse reflected light also provides soft silhouettes in software mode.
    for(const s of visible){
      if(!s.fade||s.burst>=1||s.type===2)continue;
      const r=s.scale,c=s.type===3?'86,161,252':s.kind==='mars'?'250,126,69':'255,216,142';
      if(s.volume){
        const limb=r*1.04;
        ctx.globalAlpha=s.fade*(1-s.burst)**3;
        const air=ctx.createRadialGradient(s.x,s.y,r*.94,s.x,s.y,r*1.2);
        air.addColorStop(0,'rgba('+c+',.18)');
        air.addColorStop(.31,'rgba('+c+',.13)');
        air.addColorStop(1,'rgba('+c+',0)');
        ctx.fillStyle=air;
        ctx.fillRect(s.x-r*1.2,s.y-r*1.2,r*2.4,r*2.4);
        const shading=ctx.createRadialGradient(s.x-r*.40,s.y-r*.46,r*.06,s.x,s.y,limb);
        shading.addColorStop(0,'rgba('+c+',.23)');
        shading.addColorStop(.53,'rgba('+c+',.08)');
        shading.addColorStop(.94,'#03050ef5');
        shading.addColorStop(1,'#03050e00');
        ctx.fillStyle=shading;
        ctx.beginPath();
        ctx.arc(s.x,s.y,limb,0,tau);
        ctx.fill();
        ctx.globalAlpha=1;
        continue;
      }
      const light=ctx.createRadialGradient(s.x-r*.48,s.y-r*.54,0,s.x,s.y,r*1.07);
      light.addColorStop(0,'rgba('+c+',.125)');light.addColorStop(.86,'rgba('+c+',.04)');
      light.addColorStop(.94,'rgba('+c+',.085)');light.addColorStop(1,'rgba('+c+',0)');
      ctx.globalAlpha=s.fade*(1-s.burst)**3;
      ctx.fillStyle=light;ctx.fillRect(s.x-r*1.1,s.y-r*1.1,2.2*r,2.2*r);
      ctx.globalAlpha=1;
    }
    if(gl){
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniforms.viewport,w,h);gl.uniform1f(uniforms.time,clock);
    }
    if(!dialog.open||progress<1)for(const s of visible)draw(s);
    if(playing||ready)request();
  }
  window.enterOrbit=(id,callback)=>{
    if(opening||dialog.open)return;
    selected=id;opening=true;ready=callback;progress=0;
    document.body.classList.add('entering');request();
  };
  function restore(){
    opening=false;ready=null;
    document.body.classList.remove('entering');
    for(const s of scenes)s.hover=false;
    request();
  }
  function toggle(enabled){
    playing=enabled;previous=0;
    play.title=playing?'暂停动画':'播放动画';
    play.setAttribute('aria-label',play.title);
    play.classList.toggle('paused',!enabled);
    request();
  }
  window.addEventListener('scenechange',()=>{restore();progress=0;selected='';resize()});
  window.addEventListener('resize',resize);
  play.onclick=()=>toggle(!playing);
  motion.addEventListener('change',e=>toggle(!e.matches));
  document.addEventListener('visibilitychange',request);
  dialog.addEventListener('close',restore);
  field.addEventListener('webglcontextlost',e=>e.preventDefault());
  field.addEventListener('webglcontextrestored',()=>{init();for(const s of scenes)s.buffer=null;resize()});
  resize();toggle(playing);
})();
