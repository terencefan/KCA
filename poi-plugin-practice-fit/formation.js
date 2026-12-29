'use strict'
const {norm}=require('./config')
const {check}=require('./core')
const {fleetFamilies}=require('./ship-family')
const {match,session,maybe,same,ready}=require('./driver')
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function planChanges(s,before,after,pending,repair,trim,families){
 const sim=before.slice(),tasks=[]
 const holder=t=>sim.findIndex(id=>id>0&&families.key(id)===families.key(t.id))
 const at=(t,k)=>({...t,k,label:t.label.replace(/^\d+位/,String(k+1)+'位')})
 const record=t=>{
  const issues=families.conflicts(sim)
  check(!issues.length,issues[0])
  tasks.push({...t,expected:sim.slice()})
 }
 while(!equal(sim,after)){
  const open=pending.filter(t=>sim[t.k]!==t.id)
  const vacant=open.find(t=>!(sim[t.k]>0))
  let t
  // Fill the first empty slot with the incoming ship at the end of its
  // swap chain, unless a different copy is still serving in this fleet.
  if(!repair&&vacant){
   let next=vacant
   while(sim.includes(next.id)){
    next=open.find(x=>x.k===sim.indexOf(next.id))
    check(next,'空位换舰链不完整')
   }
   if(holder(next)<0)t=at(next,vacant.k)
  }
  if(!t){
   const ready=open.filter(x=>{
    const k=holder(x)
    if(!(sim[x.k]>0))return x===vacant&&k<0
    return k<0||k===x.k||sim[k]===x.id
   })
   // Keep repair order whenever possible. Other plans prefer swaps.
   t=repair?ready[0]:ready.find(x=>sim.includes(x.id))||ready[0]
  }
  if(!t&&trim){
   const k=sim.findLastIndex(id=>id>0),id=sim[k]
   if(k>0&&after[k]===-1&&!after.includes(id)){
    sim[k]=-1
    record({remove:true,k,id,label:(k+1)+'位 移出 '+s.const.$ships[s.info.ships[id].api_ship_id].api_name+' #'+id})
    continue
   }
  }
  if(!t){
   // A1,B1 -> B2,A2: replace B1 in place first, then swap B2 forward.
   // Never borrow an unrequested ship or touch a retained slot.
   const incoming=open.find(x=>!sim.includes(x.id)&&holder(x)>=0)
   check(incoming,'无法安全消除同名舰冲突')
   const k=holder(incoming)
   check(sim[k]!==after[k]&&!after.includes(sim[k]),'不能覆盖保留舰位')
   t=at(incoming,k)
  }
  const from=sim.indexOf(t.id)
  if(from>=0){
   check(sim[t.k]>0,'先填充空位再换位')
   sim[from]=sim[t.k]
  }
  sim[t.k]=t.id
  record({...t,repair,from})
 }
 return tasks
}
function prepare(s,input){
 const raw=typeof input==='string'?JSON.parse(input):input
 const repair=raw.akashi===true&&Object.keys(raw).length===1
 const a=repair?require('./akashi').select(s):raw
 check(repair||Object.keys(a).every(k=>['formation','fleet','practice','trim'].includes(k)),'编成和配装请分开预演')
 const n=a.fleet??1,i=s.info,fs=Object.values(i.fleets),f=fs[n-1]
 check(Number.isInteger(n)&&n>=1&&n<=4&&f&&f.api_mission[0]===0,'舰队不可用')
 const before=f.api_ship.slice(),after=before.slice(),pending=[],rows=[],blocks=[]
 check(Array.isArray(a.formation)&&a.formation.length>0&&a.formation.length<=6,'提供 1–6 位舰船实例 ID，null 保持')
 const master=x=>s.const.$ships[x.api_ship_id]
 a.formation.forEach((id,k)=>{
  if(id===null)return
  check(Number.isInteger(id)&&id>0&&i.ships[id],'无效舰船实例')
  const ship=i.ships[id],d=master(ship),name=norm(d.api_name),lv=ship.api_lv
  const label=(k+1)+'位 '+name+' Lv.'+lv+' #'+id
  rows.push((id===before[k]?'✓ ':'替换 #'+before[k]+' → ')+label)
  if(id===before[k])return
  if(!ship.api_locked||ship.api_nowhp<=ship.api_maxhp/4||Object.values(i.repairs).some(r=>r?.api_ship_id===id))blocks.push(label+' 未锁定、重伤或入渠')
  if(fs.some(g=>g!==f&&g.api_ship.includes(id)))blocks.push(label+' 在其他舰队，不能直接调入')
  if(Object.values(i.ships).some(x=>x!==ship&&x.api_lv===lv&&norm(master(x).api_name)===name))blocks.push(label+' 同名同级，无法区分')
  if(k>0&&!(after[k-1]>0))blocks.push('不能跳过空位')
  after[k]=id
  const head=name.match(/^(?:[A-Za-z]\.[A-Za-z]{6,}|[A-Za-z]{6})/)?.[0]
  const prefix=head&&Object.values(i.ships).filter(z=>z.api_lv===lv&&norm(master(z).api_name).startsWith(head)).length===1?head:''
  // 改装航空巡洋艦 occupies a wider class column. The last glyph can
  // be clipped in the picker. The confirmation card still needs the full name.
  const short=d.api_stype===6&&name.endsWith('改二特')?name.slice(0,-1):''
  const clipped=short&&Object.values(i.ships).filter(z=>z.api_lv===lv&&norm(master(z).api_name).startsWith(short)).length===1?short:''
  pending.push({id,k,lv,name,label,type:d.api_stype,prefix,clipped})
 })
 if(a.trim){
  check((repair||n>1)&&a.formation.every(id=>id>0),'缩编仅限明确指定成员的远征队或维修队')
  after.fill(-1,a.formation.length)
 }
 const ids=after.filter(x=>x>0)
 check(new Set(ids).size===ids.length,'重复舰船')
 check(a.practice===undefined||typeof a.practice==='boolean'||a.practice==='task','practice 必须为布尔值或 task')
 if(a.practice==='task')check(n===1,'演习任务仅使用第一队')
 else if(a.practice??/演習|演习/.test(f.api_name)){
  const types=ids.map(id=>master(i.ships[id]).api_stype)
  check(n===1&&types.some(t=>[8,9,10].includes(t))&&!types.some(t=>[7,11,18].includes(t)),'演习须第一队、有战舰、无空母')
 }
 const families=fleetFamilies(s)
 blocks.push(...families.conflicts(after))
 const tasks=blocks.length?[]:planChanges(s,before,after,pending,repair,a.trim,families)
 for(const t of tasks)if(t.remove)rows.push(t.label)
 const displacedCopy=t=>t.from<0&&before.some((id,k)=>
  id>0&&k!==t.k&&id!==t.id&&families.key(id)===families.key(t.id))
 if(tasks.some(displacedCopy))
  rows.push('换舰顺序 · '+tasks.map(t=>(t.k+1)+'位'+(t.remove?'移出':'换入')+' #'+t.id).join(' → '))
 rows.unshift('第'+n+'舰队 · 仅替换指定舰位，不覆盖预设')
 if(repair)rows.unshift(...a.summary)
 return {kind:'formation',input,n,before,after,tasks,rows,blocks,allocations:[],stamp:JSON.stringify([n,before,after,tasks,blocks,repair?a.fingerprint:null])}
}
const picker=im=>match(im,'pickTitle')&&match(im,'pickHeader')&&!match(im,'pickConfirm')
const confirmation=im=>match(im,'pickConfirm')&&match(im,'pickSubmit')
const tabs=[[380,[8,9,10,12]],[419,[7,11,18]],[458,[5,6]],[497,[3,4,21]],[535,[2]],[573,[1]],[612,[13,14]],[650,[16,17,19,20,22]]]
function selectedTab(im,x){
 let total=0
 for(let j=93;j<=94;j++)for(let i=x-14;i<x+14;i++)total+=im[j*720+i]
 return total/56>209
}
function predict(s,t,types,byType){
 const master=a=>s.const.$ships[a.api_ship_id]
 const rank=a=>byType?master(a).api_sort_id:-a.api_lv
 const ships=Object.values(s.info.ships).filter(a=>types.includes(master(a).api_stype))
 if(!ships.every(a=>Number.isFinite(rank(a))))return null
 // Equal levels use the ship catalogue order before the instance ID.
 ships.sort((a,b)=>rank(a)-rank(b)||master(a).api_sort_id-master(b).api_sort_id||a.api_id-b.api_id)
 const idx=ships.findIndex(a=>a.api_id===t.id)
 if(idx<0)return null
 return {page:1+Math.floor(idx/10),row:idx%10,pages:Math.ceil(ships.length/10)}
}
const rowY=j=>Math.round(145+25.8*j)
const shipOCR=text=>text?.replace(/^lowa(改)?$/,'Iowa$1')
function uniqueLevel(s,t,types){
 const matches=Object.values(s.info.ships).filter(h=>h.api_lv===t.lv&&types.includes(s.const.$ships[h.api_ship_id]?.api_stype))
 return matches.length===1&&matches[0].api_id===t.id
}
function titleMatches(s,t,title,level){
 if(String(t.lv)!==level||!title)return false
 if(shipOCR(title)===t.name||t.prefix&&title.startsWith(t.prefix))return true
 // Cyrillic text is clipped on the card. Require the observed glyphs and a unique DD level.
 return t.type===2&&t.name==='Ташкент改'&&/^[ΤТT][аa][шw][κкk][еe](?:[нh][тt]?)?(?:改)?$/iu.test(title)&&
  uniqueLevel(s,t,[2])
}
// Retry only a blank or clipped mixed-alphabet Tashkent title. Four letters alone never authorize confirmation.
function retryTashkent(s,t,text){
 return t.name==='Ташкент改'&&t.type===2&&uniqueLevel(s,t,[2])&&(!text||/^[ΤТT][аa][шw][κкk]$/iu.test(text))
}
async function readCard(s,t,frame,five=false,read=maybe){
 const level=five?await read(frame,684,88,26,21,.55):await read(frame,673,96,32,23)
 const y=five?87:99
 let title=await read(frame,546,y,103,22,.58)
 if(level===String(t.lv)&&retryTashkent(s,t,title)){
  for(const width of [95,100,108,112,120]){
   const candidate=await read(frame,546,y,width,22,.38)
   if(titleMatches(s,t,candidate,level)){title=candidate;break}
   if(!retryTashkent(s,t,candidate))break
  }
 }
 return {title,level,ok:titleMatches(s,t,title,level)}
}
const pendingPicker=new WeakMap()
function canResume(v,p,im){
 const last=pendingPicker.get(v)
 return !!last&&last.stamp===p.stamp&&last.id===p.tasks[0]?.id&&Date.now()-last.at<120000&&picker(im)&&
  same(im,last.im,105,96,200,25,4)&&same(im,last.im,104,141,185,208,5)
}
async function find(im,t,hint,read=maybe,state){
 const rows=Array.from({length:10},(_,i)=>i)
 if(Number.isInteger(hint))rows.unshift(...rows.splice(hint,1))
 for(const j of rows){
  const y=rowY(j)
  if(await read(im,499,y-8,30,16,.8)!==String(t.lv)&&
     !(t.lv<10&&await read(im,499,y-8,30,16,.48)===String(t.lv)))continue
  if(t.type===4&&await read(im,354,y-9,140,17,.75)==='重雷装巡洋艦'+t.name)return y
  if(t.clipped&&await read(im,355,y-9,138,17,.75)==='改装航空巡洋艦'+t.clipped)return y
  // Class prefixes have different widths for DD, CA and CAV.
  for(const x of new Set([[8,9].includes(t.type)?380:t.type===10?424:t.type===6?413:t.type===5?402:390,390,402,413])){
   const text=await read(im,x,y-9,493-x,17,.8)
   if(shipOCR(text)===t.name||t.prefix&&text.startsWith(t.prefix))return y
   if(state&&x===390&&t.name==='Ташкент改'){
    if(titleMatches(state,t,text,String(t.lv)))return y
    if(retryTashkent(state,t,text)){
     const alt=await read(im,x,y-9,103,17,.4)
     if(titleMatches(state,t,alt,String(t.lv)))return y
    }
   }
  }
 }
}
function levelBounds(range,page,top,bottom,lv){
 if(!(top>=bottom&&bottom>0&&top<=200))return range
 const [lo,hi]=range
 if(lv>top&&page>lo)return [lo,Math.min(hi,page-1)]
 if(lv<bottom&&page<hi)return [Math.max(lo,page+1),hi]
 return range
}
function choosePage(buttons,seen,want,nearest=false){
 const current=buttons.find(b=>b.active)?.page
 const options=buttons.filter(b=>!b.active&&!seen.has(b.page))
 if(nearest&&want)return options.sort((a,b)=>Math.abs(a.page-want)-Math.abs(b.page-want))[0]
 if(want&&!seen.has(want)){
  const closer=options.filter(b=>Math.abs(want-b.page)<Math.abs(want-current))
  if(closer.length)return closer.sort((a,b)=>Math.abs(want-a.page)-Math.abs(want-b.page))[0]
 }
 return options.sort((a,b)=>a.page-b.page)[0]
}
const clockPixels=require('./repair-clock.json')
function repairClock(im){
 let sum=0
 for(let j=0;j<clockPixels.length;j++)sum+=Math.abs(im[(110+Math.floor(j/20))*720+692+j%20]-clockPixels[j])
 return sum/clockPixels.length<20
}
const mask=im=>tabs.reduce((bits,[x],i)=>bits|(selectedTab(im,x)?1<<i:0),0)
// The arrow selects all from a partial selection, then clears all.
function filterStep(bits,flagship){
 if(!flagship)return bits===255?null:[679,98,255]
 if(bits===128)return null
 if(!bits)return [650,101,128]
 return [679,98,bits===255?0:255]
}
async function repairFilter(im,flagship,click){
 for(let i=0;i<3;i++){
  const before=mask(im),step=filterStep(before,flagship)
  if(!step)break
  const [x,y,after]=step
  im=await click([x,y,6,5],f=>picker(f)&&mask(f)===before,470,f=>picker(f)&&mask(f)===after,false,'repair')
 }
 check(!filterStep(mask(im),flagship),'维修选舰分类未生效')
 // The auxiliary list is short. Keep its current sort and verify each
 // candidate by name and level, even across an equal-level page boundary.
 if(flagship)return im
 const sorted=repairClock
 const bits=mask(im)
 for(let j=0;j<6&&!sorted(im);j++){
  const prev=im
  im=await click([697,119,8,6],b=>picker(b)&&mask(b)===bits&&!sorted(b),460,
   b=>picker(b)&&mask(b)===bits&&!same(b,prev,692,110,20,18,12),false,'repair')
 }
 check(sorted(im),'未识别修理时间倒序')
 return im
}
function classStep(bits,type){
 const i=tabs.findIndex(([,types])=>types.includes(type))
 if(i<0)return bits===255?null:[679,98,255]
 const want=1<<i
 if(bits===want)return null
 if(!bits)return [tabs[i][0],101,want]
 const diff=bits^want
 if((diff&(diff-1))===0)return [tabs[Math.log2(diff)][0],101,want]
 return [679,98,bits===255?0:255]
}
function direction(top,bottom){
 return top>0&&bottom>0&&top<=200&&bottom<=200?Math.sign(top-bottom):0
}
async function levelFilter(im,type,click){
 for(let j=0;j<3;j++){
  const bits=mask(im),step=classStep(bits,type)
  if(!step)break
  const [x,y,next]=step
  im=await click([x,y,6,5],b=>picker(b)&&mask(b)===bits,470,b=>picker(b)&&mask(b)===next,false,'repair')
 }
 const bits=mask(im),valid=b=>picker(b)&&mask(b)===bits
 check(!classStep(bits,type),'舰种筛选未确认')
 const level=async b=>/^Lv\.?$/i.test(await maybe(b,685,110,32,19,.45))
 for(let j=0;j<6&&!await level(im);j++){
  const prev=im
  im=await click([697,119,8,6],b=>valid(b)&&same(b,prev,692,110,20,18,12),470,
   b=>valid(b)&&!same(b,prev,692,110,20,18,12),false,'repair')
 }
 check(await level(im),'未确认等级排序')
 const order=async b=>direction(Number(await maybe(b,499,137,30,16,.8)),Number(await maybe(b,499,rowY(9)-8,30,16,.8)))
 if(await order(im)<0){
  im=await click([681,119,6,5],async b=>valid(b)&&await level(b)&&await order(b)<0,500,
   async b=>valid(b)&&await level(b)&&await order(b)>0,false,'repair')
 }
 return im
}
function repairPages(s){
 const damaged=Object.values(s.info.ships).filter(a=>!(a.api_nowhp>=a.api_maxhp))
 return Math.max(1,Math.ceil(damaged.length/10))
}
async function locateShip(s,t,io,levelRetry=false){
 const {click,see}=io
 let im=await see()
 check(picker(im),'未识别选舰列表')
 const tab=tabs.find(([,types])=>types.includes(t.type))
 const scope=()=>tabs.filter(([x])=>selectedTab(im,x)).flatMap(([,types])=>types)
 const hint=()=>predict(s,t,scope().length?scope():[...new Set(Object.values(s.info.ships).map(a=>s.const.$ships[a.api_ship_id].api_stype))],match(im,'pickSort'))
 const patients=t.repair&&t.k>0&&!levelRetry
 const flagship=t.repair&&t.k===0&&!levelRetry
 if(patients||flagship)im=await repairFilter(im,flagship,click)
 else im=await levelFilter(im,t.type,click)
 const byLevel=levelRetry||!t.repair||(!patients&&/^Lv\.?$/i.test(await maybe(im,685,110,32,19,.45)))
 let edges
 // Read only the boundary rows when jumping over a page outside the target level.
 const scan=async hintRow=>{
  if(byLevel&&!patients){
   const top=Number(await maybe(im,499,137,30,16,.8))
   const bottom=Number(await maybe(im,499,rowY(9)-8,30,16,.8))
   edges={im,top,bottom}
   if(top>=bottom&&bottom>0&&top<=200&&(t.lv>top||t.lv<bottom))return
  }
  const hit=await find(im,t,hintRow,maybe,s)
  if(hit)return hit
  // The row only opens a card. Never commit on level alone.
  if(!patients&&byLevel&&tab&&selectedTab(im,tab[0])&&scope().length===tab[1].length&&uniqueLevel(s,t,tab[1])){
   for(let j=0;j<10;j++){
    const y=rowY(j)
    if(await maybe(im,499,y-8,30,16,.8)===String(t.lv)){
     io.log?.(t.label+' · 唯一等级候选，待确认窗复核舰名')
     return y
    }
   }
  }
 }
 const expected=flagship&&(byLevel||match(im,'pickSort'))?hint():null
 let y=await scan(patients?undefined:hint()?.row)
 if(y)return {im,y}
 if(!patients&&tab&&(scope().length||t.type===19)&&!selectedTab(im,tab[0])){
  im=await click([tab[0],101,21,11],f=>picker(f)&&!selectedTab(f,tab[0]),450,f=>picker(f)&&selectedTab(f,tab[0]))
  check(picker(im)&&selectedTab(im,tab[0]),'舰种筛选未生效')
  y=await scan(hint()?.row)
  if(y)return {im,y}
 }
 const target=patients?{page:1}:flagship?expected:(byLevel?predict(s,t,scope().length?scope():[...new Set(Object.values(s.info.ships).map(a=>s.const.$ships[a.api_ship_id].api_stype))],false):hint())
 const {cyan}=require('./actions')
 const seen=new Set()
 let fallback=false
 const limit=patients?repairPages(s):Math.ceil(Object.keys(s.info.ships).length/10)
 let bounds=[1,limit]
 let jumped=false
 for(let step=0;step<limit*2;step++){
  const buttons=[]
  for(let x=456;x<=584;x+=32){
   const text=await maybe(im,x-13,397,26,18,.75)
   if(/^[1-9][0-9]*$/.test(text))buttons.push({page:Number(text),x,active:cyan(im,x-9,398,18,16)})
  }
  if(buttons.length<2)break
  const active=buttons.filter(b=>b.active)
  check(active.length===1,'页码未稳定')
  const current=active[0].page
  if(edges?.im===im)bounds=levelBounds(bounds,current,edges.top,edges.bottom,t.lv)
  seen.add(current)
  const reverse=byLevel&&t.lv===1
  const first=target&&target.page<=3&&current>5&&!reverse
  if(!jumped&&(byLevel||patients)&&target&&buttons.length===5&&
     (first||current<target.pages&&(reverse||target.page>5&&target.pages-target.page<target.page-current))){
   jumped=true
   const before=im
   im=await click([first?394:650,406,19,11],f=>picker(f)&&samePageRows(f,before)&&cyan(f,active[0].x-9,398,18,16),550,
     f=>picker(f)&&!same(f,before,355,134,174,255,1),false,true)
   y=await scan(target.row)
   if(y)return {im,y}
   continue
  }
  const allowed=buttons.filter(b=>b.active||b.page>=bounds[0]&&b.page<=bounds[1])
  const want=Math.max(bounds[0],Math.min(bounds[1],target?.page||current))
  const dest=reverse?allowed.filter(b=>b.page<current&&!seen.has(b.page)).pop():choosePage(allowed,seen,byLevel||flagship?want:fallback?null:target?.page,flagship)
  if(!dest)break
  if(dest.page===target?.page)fallback=true
  const prev=im,x=dest.x
  // Page text changes colour on hover. Verify the active page and the adjacent labels.
  im=await click([x,406,14,12],f=>picker(f)&&samePageRows(f,prev)&&cyan(f,active[0].x-9,398,18,16)&&
   buttons.filter(b=>b.x!==x&&same(f,prev,b.x-10,398,20,16,5)).length>=Math.max(1,buttons.length-2),425,
   f=>picker(f)&&!same(f,prev,355,134,174,255,1),false,true)
  y=await scan(target?.row)
  if(y)return {im,y}
 }
 if(patients||flagship){
  io.log?.(t.label+' · 改按舰种和等级倒排查找')
  return locateShip(s,t,io,true)
 }
 throw Error('当前筛选未找到 '+t.label)
}
function samePageRows(f,prev){
 // Hover scrolls long names. Only pagination may tolerate one moving name.
 let moving=0
 return Array.from({length:10},(_,j)=>rowY(j)).every(y=>
  sameRow(f,prev,y)||(++moving===1&&same(f,prev,534,y-8,94,16,3)))
}
function sameRow(f,im,y){
 if(same(f,im,390,y-9,138,17,3))return true
 // Hover inverts the text. Require both independent text regions to correlate.
 function similar(x,w){
  let a=0,b=0,aa=0,bb=0,ab=0
  const n=w*16
  for(let r=y-8;r<y+8;r++)for(let i=x;i<x+w;i++){
   const u=f[r*720+i],v=im[r*720+i]
   a+=u;b+=v;aa+=u*u;bb+=v*v;ab+=u*v
  }
  return Math.abs(n*ab-a*b)/Math.sqrt(Math.max(1,(n*aa-a*a)*(n*bb-b*b)))>.82
 }
 return similar(390,103)&&similar(499,30)
}
async function run(v,state,p,ctl,log){
 const {cyan}=require('./actions')
 check(!p.blocks.length&&p.tasks.length,'编成预演未通过或无变化')
 let stamp=p.stamp
 const io=session(v,state,{guard:s=>check(prepare(s,p.input).stamp===stamp,'舰队变化，重新预览')},ctl)
 const {click,see}=io
 const deck=im=>match(im,'org')&&cyan(im,106+(p.n-1)*27,98,21,19)&&!match(im,'pickTitle')&&!match(im,'preset')
 const start=performance.now()
 require('./gpu').warm()
 for(const t of p.tasks){
  log(t.label+(t.from>=0?' · 与 '+(t.from+1)+' 位互换':''))
  const initial=await see()
  const resume=t===p.tasks[0]&&(canResume(v,p,initial)||ctl.resumePicker===t.id&&picker(initial))
  if(!resume)
   await click([367+308*(t.k%2),193+100*Math.floor(t.k/2),32,12],im=>deck(im)&&match(im,'pickSlot'+t.k),500,picker)
  if(t.remove){
   const remove=async b=>picker(b)&&/^(はずす|外す)$/.test(await maybe(b,676,396,43,22,.55))
   await click([697,406,19,10],remove,850)
  }else{
  let located
  try{located=await locateShip(state(),t,{click,see,log})}
  catch(e){
   const frame=await see()
   if(picker(frame))pendingPicker.set(v,{stamp,id:t.id,at:Date.now(),im:frame})
   throw Error(t.label+' · 选舰失败 · '+e.message+' · 已完成 '+p.tasks.indexOf(t)+' 项，重新预演后只处理剩余舰位')
  }
  pendingPicker.delete(v)
  const {im,y}=located
  const ref=await click([414,y,46,12],f=>picker(f)&&sameRow(f,im,y),500,confirmation)
  const five=state().info.ships[t.id].api_slotnum===5
  const {title,level,ok}=await readCard(state(),t,ref,five)
  check(confirmation(ref)&&ok,t.label+' · 确认窗识别为「'+(title||'未读出')+'」Lv.'+(level||'?')+'，未确认换舰')
  await click([624,400,50,16],async f=>{
   const normal=confirmation(f)
   if(normal&&same(f,ref,546,five?87:96,159,26,3))return true
   if(!normal&&(!match(f,'pickConfirm')||!same(f,ref,593,392,62,16,55)))return false
   // A scrolling title can change on hover. Require the same equipment panel and re-read both identity fields.
   if(!same(f,ref,535,185,165,109,6))return false
   return (await readCard(state(),t,f,five)).ok
  },700)
  }
  // Do not issue another click while waiting for POI to reconcile the change.
  for(let attempt=0;attempt<20;attempt++){
   await ready(ctl)
   const next=prepare(state(),p.input)
   if(equal(next.before,t.expected)&&!next.blocks.length&&equal(next.after,p.after)){
    check(equal(next.tasks,p.tasks.slice(p.tasks.indexOf(t)+1)),'剩余换舰步骤变化，请重新预演')
    stamp=next.stamp
    break
   }
   check(next.stamp===stamp&&attempt<19,'编成结果不符或超时')
   await new Promise(r=>setTimeout(r,100))
  }
  for(let attempt=0;!deck(await see());attempt++){
   check(attempt<10,'编成已变化，请核对页面')
   await new Promise(r=>setTimeout(r,80))
  }
 }
 const result=require('./result').finish(state(),p,ctl,log)
 if(p.input?.akashi)await require('./repair-navigation').returnPort(io,deck,log)
 log(result[0].text+' · '+p.tasks.length+' 次变更 · '+((performance.now()-start)/1000).toFixed(1)+' 秒'+(p.input?.akashi?' · 已回母港':''))
 return result
}
module.exports={readCard,canResume,titleMatches,classStep,direction,levelBounds,choosePage,sameRow,samePageRows,prepare,run,find,picker,confirmation,predict,selectedTab,locateShip,filterStep,repairPages}

