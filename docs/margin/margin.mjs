import { examples } from './examples.mjs?v=4';

const q=(s)=>document.querySelector(s);
const K={draft:'margin:draft:v2',records:'margin:records:v2',picks:'margin:picks:v2'};
const old={draft:'margin:draft:v1',records:'margin:records:v1',picks:'margin:picks:v1'};
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const clone=x=>JSON.parse(JSON.stringify(x));
const read=(k,f)=>{try{const v=localStorage.getItem(k);return v===null?f:JSON.parse(v)}catch{return f}};
let toastTimer;
function notify(t){q('#toast').textContent=t;q('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>q('#toast').classList.remove('show'),2600)}
function saveLocal(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{notify('浏览器储存不可用，本次数据仅保留在页面内');return false}}
const num=x=>Number.isFinite(Number(x))?Math.max(0,Math.min(1e10,Number(x))):0;
const dec=x=>Math.round(x*100)/100;
const fmt=x=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(Math.abs(x));
const money=x=>(x<0?'−':'')+'¥'+fmt(x);
const line=(name,amount,rate='fixed',days=22)=>({id:uid(),name,amount,rate,days});
function makeExample(id) {
 return { ...clone(examples[id].plan), exampleId: id };
}
const blank=()=>({name:'',question:'',period:'monthly',months:1,income:[],expense:[],target:0});
function migrate(p){
 if(!p||typeof p!=='object')return makeExample('internship');
 if(Array.isArray(p.income)&&Array.isArray(p.expense))return clone(p);
 return {name:p.name||'',question:p.question||'',period:'monthly',months:Math.max(1,num(p.months)||1),income:[p.mode==='monthly'?line('月收入',num(p.salary)):line('实习补贴',num(p.daily),'daily',num(p.days))],expense:[line('房租',num(p.rent)),line('生活费',num(p.living))],target:num(p.target),...(p.recordId?{recordId:p.recordId}:{}),...(p.kind?{kind:p.kind}:{})};
}
function calculate(p){const sum=a=>dec(a.reduce((x,l)=>x+num(l.amount)*(l.rate==='daily'?num(l.days):1),0));const income=sum(p.income),expenses=sum(p.expense),surplus=dec(income-expenses),margin=dec(surplus-num(p.target));return {income,expenses,surplus,margin,total:dec(surplus*(p.period==='monthly'?p.months:1))}}
let draft=migrate(read(K.draft,read(old.draft,null)));
let records=read(K.records,null);if(!Array.isArray(records)){records=(read(old.records,[])||[]).filter(r=>Array.isArray(r.versions)).map(r=>({...r,versions:r.versions.map(v=>{let plan=migrate(v.plan);return {...v,plan,result:calculate(plan)}})}));saveLocal(K.records,records)}
let picks=read(K.picks,null);if(!Array.isArray(picks)){picks=(read(old.picks,[])||[]).map(v=>{let plan=migrate(v.plan);return {...v,plan,result:calculate(plan)}});saveLocal(K.picks,picks)}
const E=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n};
function button(label,cls,fn){let b=E('button',cls,label);b.type='button';b.onclick=fn;return b}
const period=()=>draft.period==='monthly'?'每月':'本次';
const name=p=>p.name.trim()||'未命名计划';
function store(){saveLocal(K.draft,draft)}
function usesReserve(plan) {
 return plan.period === 'once' && plan.targetMode === 'reserve';
}
function result(){
 const r=calculate(draft),label=period(),target=num(draft.target),reserve=usesReserve(draft);
 const targetLabel=reserve?'应急预留':'储蓄目标';
 const incomeLabel=reserve?'可用预算':'收入';
 q('#result-label').textContent=target
  ? reserve?'预留应急金后，还剩':label+'达到储蓄目标后，还剩'
  : label+'可用结余';
 q('#margin').textContent=money(r.margin);
 q('.hero').classList.toggle('negative',r.margin<0);
 const hint=r.surplus<0
  ? (reserve?'预算已超出 ':'收支缺口 ')+money(-r.surplus)
  : (reserve?'应急金还差 ':'距离储蓄目标还差 ')+money(-r.margin);
 q('#result-hint').textContent=r.margin<0
  ? hint
  : r.margin===0
    ? reserve?'预算刚好够用。':'恰好达到目标。'
    : '还有一点可以自由安排的余地。';
 q('#income-label').textContent=incomeLabel;
 q('#income-title').textContent=reserve?'预算来源':'收入来源';
 q('#target-label').textContent=targetLabel;
 q('#goal-title').textContent=targetLabel;
 q('#goal-description').textContent=reserve?'留作应急':'期望存下';
 q('#total-income').textContent=money(r.income);q('#total-expenses').textContent=money(r.expenses);q('#total-goal').textContent=money(target);
 const base=Math.max(r.income,r.expenses+target,1);q('#expense-bar').style.width=100*r.expenses/base+'%';q('#goal-bar').style.width=100*target/base+'%';q('#margin-bar').style.width=100*Math.max(0,r.margin)/base+'%';
 q('#goal-value').textContent=money(target);q('#goal-unit').textContent=label;
 const calc=q('#calculation');calc.replaceChildren();let d=E('div','calc-grid');
 const pairs=[[label+incomeLabel,money(r.income)],[label+'支出',money(r.expenses)],[reserve?'预留前结余':label+'结余（未扣储蓄）',money(r.surplus)],[targetLabel,money(target)],[label+'余地',money(r.margin)]];
 if(draft.period==='monthly')pairs.push([draft.months+' 个月预计结余',money(r.total)]);
 for(const [k,v] of pairs)d.append(E('span','',k),E('b','',v));calc.append(d);
 q('#save').textContent=draft.kind==='actual'?'记录实际情况':draft.recordId?'保存新版本':'保存计划';paintGrain();
}
function renderExampleContext() {
 const question=q('#plan-question');
 question.textContent=draft.question;
 question.hidden=!draft.question;

 const example=Object.hasOwn(examples, draft.exampleId) ? examples[draft.exampleId] : null;
 document.querySelectorAll('[data-example]').forEach(control => {
  control.setAttribute('aria-pressed', String(control.dataset.example===draft.exampleId));
 });
 const edit=example?.edit;
 const canTry=Boolean(edit && draft.period===example.plan.period && draft[edit.type].some(item=>item.id===edit.id));
 q('#example-challenge').hidden=!canTry;
 if(canTry) {
  q('#challenge-text').textContent=example.challenge;
  q('#challenge-edit').textContent=edit.label;
  q('#challenge-edit').onclick=()=>editItem(edit.type,edit.id);
 }
}
function chooseExample(id) {
 const next=makeExample(id);
 const active=snap();
 if(JSON.stringify(active)===JSON.stringify(next)) return;
 const current=Object.hasOwn(examples,draft.exampleId) ? makeExample(draft.exampleId) : blank();
 const untouched=JSON.stringify({...active,name:draft.name})===JSON.stringify(current);
 const saved=records.find(record=>record.id===draft.recordId)?.versions.some(
  version=>JSON.stringify(version.plan)===JSON.stringify(active)
 );
 if(!untouched && !saved && !confirm('载入示例会替换当前未保存的修改。继续吗？')) return;
 draft=next;
 store();
 render();
}
for(const [id, example] of Object.entries(examples)) {
 const control=button('', 'example-option',()=>chooseExample(id));
 control.dataset.example=id;
 control.append(E('strong','',example.name),E('span','',example.periodLabel));
 q('#example-list').append(control);
}
function drawRows(){
 for(const type of ['income','expense']){
  const list=q('#'+type+'-list');list.replaceChildren();if(!draft[type].length){list.append(E('p','empty-line','还没有'+(type==='income'?'收入':'支出')+'项目'));continue}
  for(const item of draft[type]){
   const b=button('','item',()=>editItem(type,item.id));const icon=E('span','item-symbol '+(type==='expense'?'expense-symbol':''),type==='income'?'+':'−');let copy=E('span','item-copy');
   copy.append(E('strong','',item.name||'未命名项目'),E('small','',item.rate==='daily'?money(item.amount)+' × '+item.days+' 天':period()+'金额'));
   b.append(icon,copy,E('span','item-value',money(item.amount*(item.rate==='daily'?item.days:1))),E('span','chevron','›'));list.append(b);
  }
 }
}
function render(){q('#plan-title').value=draft.name;renderExampleContext();drawRows();result()}
q('#plan-title').oninput=e=>{draft.name=e.target.value;store()};
let sheetConfirm=null,cleanRuler=null;
function closeSheet(){q('#sheet').close()}
function openSheet(title,confirm){q('#sheet-title').textContent=title;q('#sheet-content').replaceChildren();q('#sheet-error').textContent='';sheetConfirm=confirm;q('#sheet').showModal()}
q('.sheet-close').onclick=closeSheet;q('#sheet').addEventListener('close',()=>{cleanRuler?.();cleanRuler=null});
q('#sheet').addEventListener('click',e=>{if(e.target===q('#sheet')&&e.clientY<q('#sheet').getBoundingClientRect().top)closeSheet()});
q('#sheet-form').onsubmit=e=>{e.preventDefault();try{sheetConfirm?.();store();render();closeSheet()}catch(err){q('#sheet-error').textContent=err.message}};
function field(label,tag,value,attrs={}){let l=E('label','sheet-field');l.append(E('span','',label));let i=E(tag);for(const [k,v] of Object.entries(attrs))i.setAttribute(k,v);if(tag==='select'){for(const [k,v] of attrs.options||[]){const o=E('option','',v);o.value=k;i.append(o)}i.removeAttribute('options')};i.value=value??'';l.append(i);q('#sheet-content').append(l);return i}
function amountEditor(value){
 const wrap=E('div','amount-field'),l=E('label','','金额（元）'),input=E('input','amount-input');input.type='text';input.inputMode='decimal';input.value=String(value);input.setAttribute('aria-label','金额');wrap.append(l,input);q('#sheet-content').append(wrap);
 const ruler=E('div','ruler-wrap');ruler.tabIndex=0;ruler.setAttribute('role','slider');ruler.setAttribute('aria-label','金额刻度尺');ruler.setAttribute('aria-valuemin','0');ruler.setAttribute('aria-valuemax','10000000000');const canvas=E('canvas');ruler.append(canvas);q('#sheet-content').append(ruler,E('p','amount-hint','左右拖动刻度，也可以直接输入金额'));
 let v=num(value),start=null,interval=50;const ctx=canvas.getContext('2d');
 function step(){return v<200?5:v<1000?20:v<5000?50:v<20000?100:v<100000?500:Math.max(1000,Math.pow(10,Math.floor(Math.log10(v))-2))}
 function draw(){if(!canvas.isConnected)return;const w=ruler.clientWidth,h=70,dpr=Math.min(devicePixelRatio,2);if(!w)return;canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);const it=start?interval:step(),center=w/2,gap=13;ctx.font='12px system-ui';ctx.textAlign='center';for(let k=Math.max(0,Math.floor(v/it-center/gap));k<=Math.ceil(v/it+center/gap);k++){const x=center+(k-v/it)*gap;if(x<0||x>w)continue;let major=k%5===0;ctx.strokeStyle=major?'#7a8977':'#c2c8b9';ctx.beginPath();ctx.moveTo(x,8);ctx.lineTo(x,major?28:19);ctx.stroke();if(major&&Math.abs(x-center)>28){ctx.fillStyle='#687369';ctx.fillText(fmt(k*it),x,49)}}ctx.fillStyle='#8d6733';ctx.font='600 12px system-ui';ctx.fillText(fmt(v),center,49);ruler.setAttribute('aria-valuenow',v)}
 function set(x){v=dec(num(x));input.value=String(v);draw()}
 input.addEventListener('input',()=>{if(/^\d+(\.\d*)?$/.test(input.value)){v=num(input.value);draw()}});
 ruler.onpointerdown=e=>{start={x:e.clientX,v};interval=step();ruler.setPointerCapture(e.pointerId)};
 ruler.onpointermove=e=>{if(start)set(Math.round((start.v+(start.x-e.clientX)/13*interval)/interval)*interval)};
 ruler.onpointerup=ruler.onpointercancel=()=>{start=null;draw()};
 ruler.onwheel=e=>{e.preventDefault();set(v+((e.deltaX||e.deltaY)>0?step():-step()))};ruler.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();set(v+(['ArrowRight','ArrowUp'].includes(e.key)?step():-step()))}};
 const observer=new ResizeObserver(draw);observer.observe(ruler);cleanRuler=()=>observer.disconnect();requestAnimationFrame(draw);
 return ()=>{if(!/^\d+(\.\d{0,2})?$/.test(input.value.trim())||Number(input.value)>1e10)throw Error('请输入有效的非负金额（最多两位小数）');return dec(Number(input.value))};
}
function editItem(type,id){
 const original=draft[type].find(l=>l.id===id),item=original?clone(original):line('',0);
 const sourceLabel=usesReserve(draft)?'预算来源':'收入';
 let getAmount,label,rate,days;
 openSheet(original?'编辑'+original.name:'添加'+(type==='income'?sourceLabel:'支出'),()=>{const n=label.value.trim();if(!n)throw Error('请输入项目名称');const newRate=rate.value;let d=Number(days.value);if(newRate==='daily'&&(!Number.isInteger(d)||d<1||d>366))throw Error('请输入 1—366 的天数');const change={...item,name:n,amount:getAmount(),rate:newRate,days:newRate==='daily'?d:1};if(original)draft[type][draft[type].findIndex(x=>x.id===id)]=change;else draft[type].push(change)});
 label=field('项目名称','input',item.name,{maxlength:'40',placeholder:type==='income'?'例如：工资、实习补贴':'例如：房租、餐饮、交通'});
 rate=field('金额方式','select',item.rate,{options:[['fixed',period()+'固定金额'],['daily','按天计'] ]});
 days=field('天数','input',item.days??22,{type:'number',min:'1',max:'366',step:'1'});days.parentElement.hidden=rate.value!=='daily';rate.onchange=()=>days.parentElement.hidden=rate.value!=='daily';
 getAmount=amountEditor(item.amount);
 if(original)q('#sheet-content').append(button('删除此项目','remove',()=>{draft[type]=draft[type].filter(l=>l.id!==id);store();render();closeSheet()}))
}
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>editItem(b.dataset.add));
q('#goal').onclick=()=>{let get;openSheet(usesReserve(draft)?'应急预留':'储蓄目标',()=>draft.target=get());get=amountEditor(draft.target)};
q('#plan-settings').onclick=()=>{
 let title,periodInput,months,question;openSheet('计划设置',()=>{draft.name=title.value.trim();draft.period=periodInput.value;draft.months=draft.period==='monthly'?Math.max(1,Math.min(120,Math.round(Number(months.value)||1))):1;if(!draft.recordId)draft.question=question.value.trim()});
 title=field('计划名称','input',draft.name,{maxlength:40});periodInput=field('预算周期','select',draft.period,{options:[['monthly','每月（适合实习、生活、租房）'],['once','一次性（适合旅行、购物等）']]});months=field('计划时长（月）','input',draft.months,{type:'number',min:1,max:120,step:1});months.parentElement.hidden=draft.period!=='monthly';periodInput.onchange=()=>months.parentElement.hidden=periodInput.value!=='monthly';
 question=field('最初的问题 / 想法','textarea',draft.question,{rows:3,maxlength:300,placeholder:'例如：这次旅行预算够不够？'});question.readOnly=!!draft.recordId;
};
q('#new-plan').onclick=()=>{if(!confirm('开始新计划？当前未保存调整将被替换。'))return;draft=blank();store();go('simulate');render();q('#plan-settings').click()};
function snap(){let p=clone(draft);delete p.recordId;delete p.kind;p.name=name(p);return p}
function savePlan(){let p=snap(),existing=records.find(x=>x.id===draft.recordId),at=new Date().toISOString(),kind=existing?(draft.kind==='actual'?'actual':'revision'):'initial';let version={plan:p,result:calculate(p),at,kind};let next={id:existing?.id||uid(),createdAt:existing?.createdAt||at,updatedAt:at,question:existing?.question??draft.question,versions:[...(existing?.versions||[]),version]};const latest=existing?.versions.at(-1);if(latest&&JSON.stringify(latest.plan)===JSON.stringify(p)&&(kind!=='actual'||latest.kind==='actual')){notify('已保存相同版本');go('memory');return}let updated=[next,...records.filter(x=>x.id!==next.id)];if(!saveLocal(K.records,updated))return;records=updated;draft.recordId=next.id;delete draft.kind;store();notify(kind==='actual'?'已记录实际情况':'已保存计划');go('memory')}
q('#save').onclick=savePlan;
q('#add-compare').onclick=()=>{let p=snap(),key=JSON.stringify(p);if(picks.some(x=>JSON.stringify(x.plan)===key)){notify('这个方案已在比较中');go('compare');return}let v=[...picks,{id:uid(),plan:p,result:calculate(p),question:p.question}];if(!saveLocal(K.picks,v))return;picks=v;notify('已加入比较');go('compare')};
function loadVersion(record,v,kind){draft={...clone(v.plan),question:record?.question??v.plan.question, ...(record?{recordId:record.id}:{}), ...(kind?{kind}:{})};store();go('simulate');render()}
const date=x=>{try{return new Date(x).toLocaleString('zh-CN',{dateStyle:'medium',timeStyle:'short'})}catch{return ''}};
function renderMemory(){
 let c=q('#records');c.replaceChildren();if(!records.length){let box=E('div','empty','还没有预算记忆。保存一个计划，就能回看原始设想和每次调整。');box.append(E('br'),button('开始试算','main-button',()=>go('simulate')));c.append(box);return}
 records.forEach(r=>{const last=r.versions.at(-1);if(!last)return;const d=E('details','memory-card'),s=E('summary'),h=E('div','rec-head');h.append(E('strong','',name(last.plan)),E('b','',money(calculate(last.plan).margin)));s.append(h,E('span','rec-meta',r.versions.length+' 个版本 · '+date(r.updatedAt)));d.append(s);d.open=records[0]===r;
 if(r.question)d.append(E('p','question','最初的问题：'+r.question));
 r.versions.slice().reverse().forEach((v,i)=>{let vers=E('div','version'),rr=calculate(v.plan);vers.append(E('strong','',v.kind==='actual'?'实际情况':v.kind==='initial'?'初始设想':'调整版本'),E('span','rec-meta',date(v.at)),E('p','',(v.plan.period==='monthly'?'每月':'本次')+' · '+(usesReserve(v.plan)?'可用预算':'收入')+' '+money(rr.income)+' · 支出 '+money(rr.expenses)+' · 余地 '+money(rr.margin)));
 let detail=E('details'),summary=E('summary','','查看收支明细');detail.append(summary);for(const item of [...v.plan.income,...v.plan.expense])detail.append(E('p','',item.name+' '+money(item.amount*(item.rate==='daily'?item.days:1))));detail.append(E('p','',(usesReserve(v.plan)?'应急预留':'储蓄目标')+' '+money(v.plan.target)));vers.append(detail);
 let actions=E('div','small-actions');actions.append(button('继续调整','',()=>loadVersion(r,v,'revision')),button('记录实际','',()=>loadVersion(r,v,'actual')),button('复制新计划','',()=>loadVersion(null,v)));vers.append(actions);d.append(vers)});c.append(d)})
}
function renderCompare(){let c=q('#comparisons');c.replaceChildren();if(!picks.length){let box=E('div','empty','在试算页点击「加入比较」，可以对比不同的计划。');box.append(E('br'),button('开始试算','main-button',()=>go('simulate')));c.append(box);return}
 let max=Math.max(1,...picks.map(x=>Math.abs(calculate(x.plan).margin)));for(const v of picks){let r=calculate(v.plan),card=E('article','compare-card'),head=E('div','rec-head');head.append(E('strong','',name(v.plan)),E('b','',money(r.margin)));card.append(head,E('span','rec-meta',(v.plan.period==='monthly'?'每月':'一次性')+'余地'));let bar=E('div','compare-block'+(r.margin<0?' negative':'')),fill=E('span');fill.style.width=100*Math.abs(r.margin)/max+'%';bar.append(fill);card.append(bar,E('p','question',(usesReserve(v.plan)?'可用预算':'收入')+' '+money(r.income)+' · 支出 '+money(r.expenses)+' · '+(usesReserve(v.plan)?'应急预留':'储蓄目标')+' '+money(v.plan.target)));let a=E('div','small-actions');a.append(button('继续试算','',()=>loadVersion(null,v)),button('移出比较','',()=>{let next=picks.filter(x=>x.id!==v.id);if(saveLocal(K.picks,next)){picks=next;renderCompare()}}));card.append(a);c.append(card)}if(new Set(picks.map(x=>x.plan.period)).size>1)c.prepend(E('p','question','当前包含不同预算周期，请分别理解，不直接比较总额。'))}
function go(view){if(location.hash!=='#'+view)history.pushState(null,'','#'+view);route()}
function route(){let view=location.hash.slice(1);if(!['simulate','memory','compare'].includes(view))view='simulate';for(const v of ['simulate','memory','compare'])q('#'+v).hidden=v!==view;document.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});if(view==='memory')renderMemory();if(view==='compare')renderCompare();window.scrollTo(0,0)}
document.querySelectorAll('.tabbar a,.brand').forEach(a=>a.onclick=e=>{e.preventDefault();go(a.getAttribute('href').slice(1))});window.addEventListener('popstate',route);window.addEventListener('hashchange',route);
function paintGrain(){const c=q('#hero-grain'),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;const dpr=Math.min(devicePixelRatio,2);c.width=w*dpr;c.height=h*dpr;let ctx=c.getContext('2d');ctx.scale(dpr,dpr);let seed=4261;const rand=()=>((seed=seed*16807%2147483647)/2147483647);for(let k=0;k<3600;k++){let x=rand()*w,y=h*(.08+rand()*.82),wave=h*.36+Math.sin(x/w*2.4+1)*h*.27,prob=Math.exp(-Math.abs(y-wave)/(h*.17))*(x/w)**1.3;if(rand()<prob){ctx.fillStyle='rgba(236,213,157,'+(rand()*.27+.03)+')';let s=rand()*.9+.25;ctx.fillRect(x,y,s,s)}}}
new ResizeObserver(paintGrain).observe(q('.hero'));render();route();
