// Built-in entries reference the templates in index.html.
const categories = [
  {id:"venus", title:"商业实践", en:"Business Impact", color:"#ffd297"},
  {id:"earth", title:"产品与工具", en:"Products & Tools", color:"#a5d3ff"},
  {id:"mars", title:"影像与叙事", en:"Visual Storytelling", color:"#ffb187"},
  {id:"galaxy", title:"创意实验室", en:"Creative Lab", color:"#ffe0ad"}
];
const projects = [
  {id:"robot", group:"venus", name:"AI 陪伴机器人", summary:"0 → 1 增长｜独立推进新品需求、内容上线与搜索监测。"},
  {id:"geo", group:"venus", name:"某知名 500 强企业医药品牌", summary:"0 → 1 增长｜品类提及率 6.6% → 58.3%，有排名推荐率 5.7% → 52.5%。"},
  {id:"airwallex", group:"venus", name:"空中云汇 Airwallex", summary:"跨境支付场景研究、内容选题与账号运营实践。"},
  {id:"margin", group:"earth", name:"余地 MARGIN", summary:"用 AI Coding 做出面向异地实习、租房等场景的手机端预算模拟工具。"},
  {id:"os", group:"earth", name:"GEO OS 工作台", summary:"将多项目预算、排期及监测数据整合为可运行的项目分析工具。"},
  {id:"film", group:"mars", name:"AI 漫剧《末日航班》", summary:"参与前期开发与 AI 剧本策划，项目累计播放超 300 万。"},
  {id:"weaver", group:"mars", name:"原创文学《织网者》", summary:"将原创短篇发展为 8 集短剧小说，探索 AI 辅助改编与人工校订。"},
  {id:"account", group:"mars", name:"二次元内容账号运营", summary:"独立完成抖音内容制作与数据复盘，单篇最高播放 10 万。"},
  {id:"cut", group:"mars", name:"分镜节奏对比", summary:"独立视频产品概念 · 节奏交互原型", supplement:true},
  {id:"signal", group:"galaxy", name:"Signal Atlas 互动作品集", summary:"构建四类项目索引，并实现粒子触碰、散开及重聚交互。"}
];
const picksList=["margin","os","film"];
const caseLinks=projects.map(p=>"#"+p.id);
window.folioImages=Array.from({length:11},(_,i)=>"art/folio-"+(i+1)+".jpeg");
function roman(n){
  let value="";
  for(const [unit,symbol] of [[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]]){
    while(n>=unit){value+=symbol;n-=unit}
  }
  return value;
}
const find = selector => document.querySelector(selector);
const detail = find("#detail");
const content = find("#content");
const closeButton = find("#close");
const next = find("#next");
const atlas = find("#atlas");
const about = {id:"about", name:"苏春梦"};
let returnAction=()=>detail.close(), currentGroup=null;


function money(value) {
  return value.toLocaleString("zh-CN")+" 元";
}
function mountRent(){
const rent = find("#rent");
function quote() {
  const amount = rent.valueAsNumber;
  const balance = 180*22 - 1400 - amount;
  const delta = balance - 1000;
  find("#rent-text").value = money(amount);
  find("#balance").value = money(balance);
  find("#gap").textContent = delta === 0 ? "刚好达标" :
    (delta > 0 ? "超出目标 " : "距目标还差 ") + money(Math.abs(delta));
  rent.setAttribute("aria-valuetext",money(amount));
  rent.style.setProperty("--filled",(amount-800)/22+"%");
}
rent.addEventListener("input",quote);
quote();

}

function addButton(parent, label, handler) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = handler;
  parent.append(button);
  return button;
}

const hero = find(".hero"), works = find("#works");
const sections = [...categories,{id:"featured",title:"代表作品",color:"#ffdc99"}];
const groupById = id => sections.find(g=>g.id===id);
let owner=false, loaded=false, failed=false, lastTrigger=null;
const baseCount=projects.length;
let active=null;
async function syncCases(){
  try{
    const response=await fetch('./case-index.json',{cache:'no-store'});
    if(!response.ok)throw Error();
    const data=await response.json();
    projects.splice(baseCount,projects.length-baseCount,...data.cases);
    owner=data.owner;
    failed=false;
  }catch{failed=true}
  loaded=true;
  if(active==="venus" && detail.open)showGroup('venus');
}
function openPanel(id,category,title,hue,back,go){
  active=id;
  returnAction=go;
  find('#privacy-label').hidden=id!=='venus'&&!projects.some(p=>p.id===id&&p.group==='venus');
  detail.classList.toggle('letters',!!groupById(id));
  detail.querySelector('article').classList.remove('unfold');
  find('#intro-line').textContent='';
  find('#case-back').hidden=true;
  detail.style.setProperty("--hue",hue||"#ffda98");
  find("#category").textContent=category;
  find("#detail-title").textContent=title;
  find("#related").replaceChildren();
  content.replaceChildren();
  find("#return").textContent=back;
  find("#return").onclick=go;
  next.hidden=true;
  if (!detail.open){
    lastTrigger=document.activeElement;
    detail.showModal();
  }
  detail.scrollTop=0;
  closeButton.focus({preventScroll:true});
}
const close=()=>detail.close();
function showGroup(id){
  currentGroup=id;
  const group=groupById(id);
  const picks=id==="featured";
  const items=picks?picksList.map(k=>projects.find(p=>p.id===k)):projects.filter(p=>p.group===id&&!p.supplement);
  openPanel(id,picks?"Selected Works":group.en,group.title,group.color,"返回"+(works.inert?"首页":"星图"),close);
  find('#intro-line').textContent=({
    venus:'代表项目 · AI 搜索优化、内容策略与数据复盘。',
    earth:'从实际需求出发，完成产品方案、交互原型与功能迭代。',
    mars:'AI 剧本策划、原创内容开发与短视频账号运营。',
    galaxy:'粒子视觉、互动体验与 AI 辅助编程实践。',
    featured:'从生活预算原型、项目工作台到 AI 漫剧策划。'
  })[id];
  drawHorizon();
  for(const [index,item] of items.entries()){
    const row=addButton(content,"",()=>showProject(item.id,id));
    row.className="work-row";
    row.innerHTML='<i class="number"></i><span class="letter-copy"><strong></strong><span class="summary"></span></span><span class="read"><svg aria-hidden="true" viewBox="0 0 48 44" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.4"><path class="flap" d="M3 15 L24 1 L45 15"/><g class="paper"><rect x="8" y="11" width="32" height="23" rx="1.5"/><path d="M15 16H33M15 20H27"/></g><path class="pocket" d="M3 15V41H45V15L24 29Z"/><path d="M3 41L20 27M45 41L28 27"/></svg>打开案例</span>';
    row.querySelector('.number').textContent=roman(index+1);
    row.querySelector('strong').textContent=item.name;
    row.querySelector('.summary').textContent=item.summary;
  }
  if(id==="venus"){
    const totals=document.createElement('section');totals.className='commercial-total';
    totals.innerHTML='<h3>代表项目 · 内容引用表现</h3><div class="outcome-strip"><div><small>文章被 AI 引用</small><strong>204 / 276</strong><span>引用覆盖率 73.9%</span></div><div><small>累计引用</small><strong>13,288</strong><span>次</span></div></div><p class="note">代表项目内容引用监测结果，统计样本为 276 篇文章。</p>';
    content.append(totals);
    if(!loaded)content.append("正在读取案例…");
    else if(failed)addButton(content,"重新载入更多案例",syncCases).className="under";
    else if(owner)addButton(content,"＋ 添加商业案例",()=>editCase()).className="under";
  }
}
function showProject(id,from){
  const item=projects.find(p=>p.id===id)||about;
  const cat=groupById(item.group);
  const aboutOrigin=from==="about";
  const backLabel=aboutOrigin?"返回关于我":from?"返回"+groupById(from).title:"关闭";
  const goBack=aboutOrigin?()=>{showProject("about");find('#practice-heading')?.scrollIntoView({block:'start'});}:from?()=>showGroup(from):close;
  openPanel(id,cat?.title||"关于我",item.name,cat?.color,backLabel,goBack);
  if(id==="about"){const en=document.createElement('small');en.className='english-name';en.textContent='（Stella Su）';find('#detail-title').append(en);}
  if(from){
    const ids=from==='featured'?picksList:projects.filter(p=>p.group===(aboutOrigin?item.group:from)&&!p.supplement).map(p=>p.id);
    find('#category').textContent=(cat?.title||"关于我")+'　/　'+(item.supplement?'附录':roman(ids.indexOf(id)+1));
    const back=find('#case-back');back.hidden=false;
    back.textContent=backLabel;
    back.onclick=goBack;
  }
  detail.querySelector('article').classList.add('unfold');
  if(!item.custom){
    content.append(document.getElementById(item.id).content.cloneNode(true));
    if(id==="about")mountResume();
    if(id==="account")mountFolio();
    content.querySelectorAll("[data-reader]").forEach(b=>b.onclick=()=>openReader(b.dataset.reader,id,from));
    if(id==="os")mountOS();
    if(id==="cut")mountCut();
    for(const b of content.querySelectorAll('[data-project]'))b.onclick=()=>showProject(b.dataset.project,id==="about"?"about":projects.find(p=>p.id===b.dataset.project).group);
    if(id==="signal")find('#try-sky').onclick=close;
  }else{
    const summary=document.createElement("p");
    summary.textContent=item.summary;
    content.append(summary);
    if(item.image){
      const img=new Image();
      img.alt=item.name;
      img.src="/api/cases/"+item.id+"?v="+item.updated;
      content.append(img);
    }
    const body=document.createElement("p");
    body.style.whiteSpace="pre-line";
    body.textContent=item.body;
    content.append(body);
    if(item.url){
      const a=document.createElement("a");
      a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="打开作品";a.className="primary";
      content.append(a);
    }
    if(owner){
      const actions=document.createElement("div");actions.className="manage";
      addButton(actions,"编辑案例",()=>editCase(item));
      const remove=addButton(actions,"移除案例",async()=>{
        if(!confirm("确认从作品集中移除「"+item.name+"」和附图？"))return;
        remove.disabled=true;
        try{
          await writeCase({id:item.id},"DELETE");
          projects.splice(projects.indexOf(item),1);
          if(active===id&&detail.open)showGroup("venus");
        }catch{remove.disabled=false;remove.textContent="未能移除，重试"}
      });
      content.append(actions);
    }
  }
  if(from&&!aboutOrigin){
    const peers=from==="featured"?picksList:projects.filter(p=>p.group===from&&!p.supplement).map(p=>p.id);
    if(peers.length>1&&!item.supplement){
      const following=projects.find(p=>p.id===peers[(peers.indexOf(id)+1)%peers.length]);
      next.hidden=false;next.textContent="下一项 · "+following.name;
      next.onclick=()=>showProject(following.id,from);
    }
  }
}
async function writeCase(data,method="POST"){
  const response=await fetch("/api/cases",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  if(!response.ok)throw Error("保存失败，请检查内容或刷新后再试。");
  return response.json();
}
function editCase(item){
  openPanel("editing","商业实践",item?"编辑案例":"添加案例",null,"取消编辑",()=>showGroup("venus"));
  content.append(find("#editor").content.cloneNode(true));
  const form=find("#case-form");
  const error=find("#error");
  if(item){
    for(const key of ["name","summary","url","body"])form.elements[key].value=item[key];
    find("#clear-image").hidden=!item.image;
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    const data={id:item?.id,clear:form.elements.clear.checked};
    for(const key of ["name","summary","url","body"])data[key]=form.elements[key].value.trim();
    if(!data.name||!data.summary){error.textContent="请填写案例名称和简介。";return}
    const file=form.elements.media.files[0];
    const submit=form.querySelector("button");
    submit.disabled=true;submit.textContent="正在保存…";
    try{
      if(file){
        if(file.size>3145728||!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("请选择不超过 3 MB 的 JPG、PNG 或 WebP 图片。");
        data.media=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("图片读取失败。"));reader.readAsDataURL(file);
        });
      }
      const saved=await writeCase(data);
      if(item)projects[projects.indexOf(item)]=saved;
      else projects.push(saved);
      if(form.isConnected&&detail.open)showProject(saved.id,"venus");
    }catch(err){
      error.textContent=err.message;submit.disabled=false;submit.textContent="保存案例";
    }
  };
}
atlas.replaceChildren();
for(const group of categories){
  const button=addButton(atlas,"",()=>{
    if(window.enterOrbit)window.enterOrbit(group.id,()=>showGroup(group.id));
    else showGroup(group.id);
  });
  button.dataset.group=group.id;
  button.style.setProperty("--tint",group.color);
  button.setAttribute("aria-haspopup","dialog");
  button.innerHTML='<div class="world"><canvas aria-hidden="true"></canvas></div><strong></strong><em></em>';
  button.querySelector("canvas").dataset.body=group.id;
  button.querySelector("strong").textContent=group.title;
  button.querySelector("em").textContent=group.en;
}
closeButton.onclick=()=>returnAction();
detail.addEventListener("cancel",e=>{e.preventDefault();returnAction()});
detail.addEventListener("close",()=>{
  if(detail.open)return;
  active=null;currentGroup=null;content.replaceChildren();
  if(lastTrigger?.isConnected&&!lastTrigger.closest("[inert]"))lastTrigger.focus({preventScroll:true});
  if(location.hash==="#featured"||caseLinks.includes(location.hash))history.replaceState(null,"",location.pathname);
});
detail.addEventListener("click",e=>{
  if(e.target!==detail)return;
  const b=detail.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)returnAction();
});
find('[data-open="about"]').onclick=()=>showProject("about");
find('[data-open="contact"]').onclick=()=>{
  showProject("about");
  const contact=find('#contact-info');
  contact.focus({preventScroll:true});
  contact.scrollIntoView({block:'nearest'});
};
function navigate(){
  const map=location.hash!=="#top" && (location.pathname.endsWith("/works.html") || ["#works","#catalog"].includes(location.hash));
  if(detail.open)close();
  document.body.classList.toggle("map",map);
  hero.toggleAttribute("inert",map);
  works.toggleAttribute("inert",!map);
  find("#home").hidden=!map;
  for(const a of document.querySelectorAll("nav a")){
    if(a.getAttribute("href")===(map?"works.html":"./"))a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  }
  if(location.hash==="#featured")showGroup("featured");
  if(caseLinks.includes(location.hash)){
    const id=location.hash.slice(1);showProject(id,projects.find(p=>p.id===id).group);
  }
  if(map&&!detail.open)find("#work-title").focus({preventScroll:true});
  window.dispatchEvent(new Event("scenechange"));
}
// Each scene has its own document URL. Navigation works without hash events.
for(const link of document.querySelectorAll('a[href="works.html"],a[href="./"]')){
  link.addEventListener("click",event=>{
    if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||event.button!==0)return;
    try{history.pushState(null,"",link.href)}catch{return}
    event.preventDefault();
    navigate();
  });
}
window.addEventListener("popstate",navigate);
window.addEventListener("hashchange",navigate);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!detail.open&&!works.inert){
    if(document.body.classList.contains("entering"))window.dispatchEvent(new Event("scenechange"));
    else find("#home").click();
  }
});
navigate();
syncCases();

function mountOS(){
  const modes=content.querySelectorAll('.modes button');
  const series=[
    [[40,20],' 篇','A 发了 40 篇，B 发了 20 篇。切到文章引用率，看看哪些文章被用到了。'],
    [[30,50],'%','A 有 12 篇被引用，B 有 10 篇。B 的覆盖率更高，但 A 的被引篇数更多。'],
    [[100,80],' 元','假设 A 花费 1,200 元，B 花费 800 元。按每篇被引文章的成本，B 更低，值得小规模追加测试。']
  ];
  function choose(i){
    const [amounts,unit,desc]=series[i];
    modes.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    content.querySelectorAll('.barline').forEach((line,j)=>{
      line.querySelector('i').style.setProperty('--size',amounts[j]/(i===1?100:Math.max(...amounts))*100+'%');
      line.querySelector('output').value=amounts[j]+unit;
    });
    content.querySelector('.os-demo p').textContent=desc;
  }
  modes.forEach((b,i)=>b.onclick=()=>choose(i));choose(0);
}
function mountCut(){
  const screen=find('.screen'),bar=find('.cutline'),play=find('.play'),time=find('.transport output');
  const modes=content.querySelectorAll('.modes button'),shots=bar.querySelectorAll('button');
  let split=4, t=0, start=0, running=false,frame;
  function render(){
    const index=t<split?0:t<6?1:2;
    screen.dataset.frame=index;
    screen.style.setProperty('--vanish',Math.max(0,Math.min(1,(8.5-t)/1.7)));
    screen.style.setProperty('--travel',((t-split)/(6-split)*75)+'px');
    screen.querySelector('.sub').textContent=['“各位旅客，飞机即将降落。”','跑道灯，正一盏盏熄灭。','目的地那一栏，空了。'][index];
    time.value=t.toFixed(1)+' / 9.0 s';
    bar.querySelector('i').style.left=t/9*100+'%';
    shots.forEach((b,j)=>b.setAttribute('aria-pressed',j===index));
    play.textContent=running?'暂停':t===9?'重新播放':t?'继续播放':'播放分镜';
  }
  function stop(){cancelAnimationFrame(frame);running=false}
  function animate(now){
    if(!screen.isConnected)return;
    t=Math.min(9,(now-start)/1000);
    if(t>=9)stop();
    else frame=requestAnimationFrame(animate);
    render();
  }
  play.onclick=()=>{
    if(running)stop();
    else{
      if(t===9)t=0;
      running=true;start=performance.now()-t*1000;
      frame=requestAnimationFrame(animate);
    }
    render();
  };
  function seek(at){stop();t=at;render()}
  find('.restart').onclick=()=>seek(0);
  shots.forEach((b,i)=>b.onclick=()=>seek([0,split,6][i]));
  function choose(i){
    modes.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    split=i?2:4;
    bar.style.gridTemplateColumns=split+'fr '+(6-split)+'fr 3fr';
    shots.forEach((b,j)=>b.textContent=['广播','跑道','登机牌'][j]+' '+[split,6-split,3][j]+'s');
    find('.explain').textContent=i?'第 2 秒就切到跑道。多留两秒黑暗，等观众自己发现异常。':'第 4 秒才切出机舱。先让观众相信，这是一次普通的降落。';
    seek(0);
  }
  modes.forEach((b,i)=>b.onclick=()=>{choose(i);play.click()});choose(0);
}

function drawHorizon(){
  if(!detail.open||!detail.classList.contains('letters'))return;
  const canvas=find('#chapter-art'),ctx=canvas.getContext('2d'),w=innerWidth,h=innerHeight;
  const ratio=Math.min(devicePixelRatio,1.5);
  canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);
  ctx.fillStyle=detail.style.getPropertyValue('--hue');
  const r=Math.max(w*.49,h*.53);
  ctx.translate(w*.042,h*.76+r);ctx.rotate(-.08);
  let seed=61269;
  const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
  for(let i=0;i<Math.min(78000,Math.floor(w*46));i++){
    const a=random()*1.44-.26;
    const radius=r*(1+(.5-random())*random()**3*.27-random()**3*.4);
    const size=random()**3*1.55+.36;
    ctx.globalAlpha=random()**2*(.95-.73*a);
    ctx.fillRect(Math.sin(a)*radius,-Math.cos(a)*radius,size,size);
  }
}
window.addEventListener('resize',drawHorizon);

function mountResume(){
 const btn=find('#pull-resume'),sheet=find('#resume-sheet');let y=null;
 const show=()=>{const opening=sheet.hidden;sheet.hidden=!opening;btn.setAttribute('aria-expanded',String(opening));btn.lastElementChild.textContent=opening?'收起简历':'下拉查看简历';if(opening)sheet.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});};
 btn.onclick=show;btn.addEventListener('pointerdown',e=>{y=e.clientY;btn.setPointerCapture(e.pointerId)});btn.addEventListener('pointermove',e=>{if(y!==null)btn.style.setProperty('--pull',Math.min(48,Math.max(0,e.clientY-y))+'px')});btn.addEventListener('pointerup',e=>{let dragged=y!==null&&e.clientY-y>18;y=null;btn.style.setProperty('--pull','0px');if(dragged&&sheet.hidden){show();btn.onclick=null;setTimeout(()=>btn.onclick=show,0);}});btn.addEventListener('pointercancel',()=>{y=null;btn.style.setProperty('--pull','0px')});
}
const readerTitles={'flight-outline':'《末世航班》全局设定与分集总纲','flight-script':'《末世航班》完整剧本','weaver-text':'《织网者》短剧小说版'};
function openReader(key,id,from){
 const title=readerTitles[key];if(!title)return;
 openPanel('reader','影像与叙事 · 剧本阅读',title,'#ffb187','返回项目',()=>showProject(id,from));
 const frame=document.createElement('iframe');frame.title=title;frame.className='reading-frame';frame.src='reading/'+key+'.html';content.append(frame);
}
function mountFolio(){
 const mount=find('#folio-mount');if(!mount)return;
 const images=window.folioImages||[];if(!images.length){mount.textContent='';return;}
 let index=0;const cover=addButton(mount,'',()=>{cover.hidden=true;pages.hidden=false;draw()});cover.className='folio-cover';cover.innerHTML='<span>VISUAL WORKS</span><strong>个人视觉作品选集</strong><em>画面与图像创作</em><span>打开作品册</span>';
 const pages=document.createElement('div');pages.className='folio-pages';pages.hidden=true;mount.append(pages);
 const photo=document.createElement('img');photo.alt='账号图文作品';pages.append(photo);
 const bar=document.createElement('div');bar.className='folio-controls';pages.append(bar);
 const prev=addButton(bar,'上一页',()=>{index--;draw()}),counter=document.createElement('span');bar.append(counter);const nextPage=addButton(bar,'下一页',()=>{index++;draw()});addButton(pages,'合上作品册',()=>{pages.hidden=true;cover.hidden=false}).className='under';
 function draw(){photo.src=images[index];photo.alt='作品册第 '+(index+1)+' 页';counter.textContent=(index+1)+' / '+images.length;prev.disabled=index===0;nextPage.disabled=index===images.length-1;}
}
