'use strict'
const {check}=require('./core')
const D=require('./driver'),refs=require('./expedition.json')
const ez=require('./ezexped')
const {fleetFamilies}=require('./ship-family')
// Flagship level, fleet size, morale, list row centre, area, level sum,
// CL, DD, AV, minimum drum carriers, minimum drums, flagship type, CA.
const routes={
 5:[3,4,1,265,1],
 101:[20,4,1,346,1],102:[35,5,1,346,1],110:[40,6,1,346,2,150,1,2,1],
 112:[50,6,1,346,2,250,1,4,1], // B3 南西諸島離島哨戒作戦
 113:[55,6,1,346,2,300,1,2,0,0,0,0,2], // B4
 114:[60,6,1,346,2,330,1,2,1], // B5 南西諸島捜索撃滅戦
 103:[40,5,1,346,1,200], // A4 南西方面連絡線哨戒
 41:[30,3,1,157,7,100,0,3],
 46:[60,5,1,292,7,300,1,2,0,0,0,0,2],
 4:[3,3,1,238,1],100:[5,4,1,346,1],
 2:[2,4,13,184,1],3:[3,3,22,211,1],6:[4,4,1,292,1],
 9:[3,4,1,157,2,0,1,2,0],11:[6,4,1,211,2,0,0,2,0],12:[4,4,1,238,2,0,0,2,0],
 21:[15,5,1,265,3,30,1,4,0,3,3],
 24:[50,6,1,346,3,200,1,4,0,0,0,3],
 30:[55,4,1,292,4], // 潜水艦派遣作戦
 32:[5,3,1,346,4,0,0,2,0,0,0,21],
 131:[50,5,1,346,4,200,0,3,1,0,0,16], // D1
 36:[30,6,1,238,5,0,1,1,2],
 37:[50,6,1,265,5,200,1,5,0,3,4],
 38:[65,6,1,292,5,240,0,5,0,4,8],
 142:[70,5,1,346,5,320,0,5,0,3,4] // E2 強行鼠輸送作戦
}
function requirements(s,id,ships){
 const [,,,,area,total,cl,dd,av,carriers=0,drums=0,flag,ca=0]=routes[id]
 if(area===1)return ''
 const types=ships.map(z=>s.const.$ships[z.api_ship_id].api_stype)
 const count=k=>types.filter(x=>x===k).length
 if(id===30&&count(13)+count(14)<4)return "需要四艘潜水舰或潜水空母"
 if(id===113&&!types.some(k=>k===13||k===14))return '缺少潜水舰或潜水空母'
 const cans=ships.map(z=>z.api_slot.filter(e=>s.info.equips[e]?.api_slotitem_id===75).length)
 if(ships.reduce((a,z)=>a+z.api_lv,0)<total||count(3)<cl||count(2)+([24,41].includes(id)?count(1):0)<dd||count(16)<av||count(5)<ca||flag&&types[0]!==flag)return '舰种、旗舰或等级合计不符'
 if(cans.filter(Boolean).length<carriers||cans.reduce((a,b)=>a+b,0)<drums)return '运输桶数量或携带舰数不足'
 return ''
}
const fleet=(s,n)=>Object.values(s.info.fleets)[n-1]
function preview(s,input){
 const tasks=[],rows=[],blocks=[],seen=new Set()
 for(const [key,id] of Object.entries(input.expeditions)){
  check(/^[234]$/.test(key)&&Number.isInteger(id)&&routes[id]&&!seen.has(id),'队号或远征重复、无效')
  seen.add(id)
  const n=+key,f=fleet(s,n),ids=f.api_ship.filter(x=>x>0),ships=ids.map(x=>s.info.ships[x])
  const [lv,count,morale]=routes[id],name=s.const.$missions[id].api_name,label=n+'队 → '+id+' '+name
  if(f.api_mission[0]){
   rows.push(n+'队已派 '+f.api_mission[1]+'，跳过');continue
  }
  blocks.push(...fleetFamilies(s).conflicts(ids).map(issue=>label+' '+issue))
  if(Object.values(s.info.fleets).some(g=>g.api_mission[0]&&g.api_mission[1]===id))blocks.push(label+' 已占用')
  if(ships.some(z=>z.api_slot_ex===-1||z.api_slot?.slice(0,z.api_slotnum??s.const.$ships[z.api_ship_id]?.api_slot_num).includes(-1)))blocks.push(label+' 存在空槽，请用远征模式先补槽')
  const problem=requirements(s,id,ships)
  if(problem)blocks.push(label+' '+problem)
  if(ships.length<count||ships[0]?.api_lv<lv||ships.some(v=>{
   return v.api_cond<morale||v.api_nowhp<=v.api_maxhp/4||Object.values(s.info.repairs).some(r=>r.api_ship_id===v.api_id)
  }))blocks.push(label+' 请核对士气、舰数及修理')
  tasks.push({n,id,ids,name,label});rows.push(label)
 }
 check(rows.length,'空远征计划')
 const supply=tasks.length?require('./supply').preview(s,{supply:tasks.map(t=>t.n)}):null
 if(supply?.tasks.length)rows.unshift(...supply.rows)
 if(s.ext)for(const t of tasks){
  try{rows.push(ez.verify(s,t,supply.tasks.some(x=>x.n===t.n)))}
  catch(e){blocks.push(e.message)}
 }
 return {kind:'expeditions',tasks,rows,blocks,input,supply,stamp:JSON.stringify([tasks,blocks,supply?.stamp])}
}
function match(f,k,limit=14){
 const [x,y,w,h,a]=refs[k]
 let sum=0
 for(let j=0;j<a.length;j++)sum+=Math.abs(a[j]-f[(y+Math.floor(j/w))*720+x+j%w])
 return sum<a.length*limit
}
const first=f=>match(f,0)&&[1,2,3].every(k=>match(f,k,22))
function list(f){
 if(first(f))return true
 if(!f.rgb||!match(f,0)||match(f,6))return false
 let light=0
 for(let y=173;y<=267;y+=9)for(let x=154;x<=282;x+=8)if(f[720*y+x]>153)light++
 return light>112
}
const clean=text=>text.replace(/タンカ一護衛任務/g,"タンカー護衛任務").replace(/ボ一キサイト/g,"ボーキサイト").replace(/擊/g,'撃').replace(/南西諸島搜索撃滅戦/g,'南西諸島捜索撃滅戦').replace(/貳/g,'弐').replace(/潛/g,'潜').replace(/（/g,'(').replace(/）/g,')').replace(/\s/g,'')
async function pickRoute(io,s,id){
 const {see,click}=io,[,,,preferred,area]=routes[id]
 let y=preferred
 const name=clean(s.const.$missions[id].api_name)
 const selected=async f=>list(f)&&match(f,4,32)&&clean(await D.maybe(f,514,118,166,21,.65))===name
 let f=await see()
 if(await selected(f))return f
 const row=async b=>{
  if(!list(b))return false
  if(area===1&&id<100)return first(b)
  // Locked monthly routes can leave 46 above its usual sixth row.
  const positions=id===46?[preferred,211,238,265,184]:[preferred]
  for(const pos of positions)for(const w of new Set([Math.min(145,name.length*13+9),145,118])){
   if(clean(await D.maybe(b,152,pos-10,w,20,.55))===name){y=pos;return true}
  }
  return false
 }
 const shifted=async b=>list(b)&&clean(await D.maybe(b,152,336,118,20,.55))==='兵站強化任務'
 if(area===1&&id<100&&!first(f)&&await shifted(f)){
  await click([269,121,12,7],shifted,850)
  f=await see()
 }
 if(!await row(f)&&!(area===1&&id>=100&&first(f))){
  const anchor=f
  await click([[0,121,159,195,267,303,339,231][area],408,10,8],b=>list(b)&&D.same(b,anchor,110,397,208,20,5),850)
  f=await see()
 }
 const scrolls=area===2&&id>=110?id-109:id===142?2:area===1&&id>=100?id-99:id>=100?1:0
 for(let j=0;j<scrolls&&!await row(f);j++){
  const prev=f
  await click([270,373,14,8],b=>list(b)&&D.same(b,prev,154,147,128,18,6),850)
  f=await see()
 }
 check(await row(f),'未找到 '+id+' '+name+'，请核对海域和解锁状态')
 const target=f
 await click([215,y,66,14],b=>list(b)&&D.same(b,target,110,397,208,20,5)&&D.same(b,target,154,y===157?202:147,126,16,8)&&
  (id!==46||D.same(b,target,152,y-10,120,18,5)),590,b=>list(b)&&match(b,4,32))
 f=await see()
 check(await selected(f),'远征名称不符，未派遣 '+name)
 return f
}
const tab=(f,n)=>require('./actions').cyan(f,342+27*(n-2),95,18,16)
function report(s,p){
 return p.tasks.map(({n,id,label})=>{
  const [status,route,end]=fleet(s,n).api_mission
  const ok=status===1&&route===id&&end>Date.now()
  return {level:ok?'ok':'error',text:label+(ok?' · 预计 '+new Date(end).toLocaleTimeString():' 未确认')}
 })
}
async function returnedList(see,wait=ms=>new Promise(r=>setTimeout(r,ms))){
 // The departure banner covers the route names. Require two readable frames.
 let previous=false
 for(let i=0;i<36;i++){
  const f=await see()
  const visible=list(f)&&!match(f,6)
  if(visible&&previous)return f
  previous=visible
  await wait(150)
 }
 throw Error('远征列表未恢复，停止后续派遣')
}
async function run(v,state,p,c,log){
 check(!p.blocks.length&&p.tasks.length,'无可派队伍')
 for(const t of p.tasks)ez.verify(state(),t,p.supply?.tasks.some(x=>x.n===t.n))
 await require('./supply').prepare(v,state,p,c,log,true)
 for(const t of p.tasks){
  const {n,id,name,label}=t
  const io=D.session(v,state,{guard:s=>{
   const test=preview(s,p.input)
   check(!s.sortie.sortieStatus.some(Boolean)&&!test.blocks.length&&!test.supply?.tasks.length&&JSON.stringify(test.tasks[0])===JSON.stringify(t),'补给、队伍或远征状态变化')
  }},c)
  const {see,click}=io
  log(ez.verify(state(),t))
  const selected=f=>list(f)&&match(f,4,32)
  const panel=f=>match(f,6)
  if(t!==p.tasks[0])await returnedList(see)
  const a=await pickRoute(io,state(),id)
  const b=await click([615,401,82,17],f=>selected(f)&&D.same(f,a,514,118,166,21,3),550,panel)
  check(panel(b),'未见队伍选择')
  if(!tab(b,n)){
   await click([351+27*(n-2),103,14,12],f=>panel(f)&&D.same(f,b,186,117,106,22,3),480,f=>panel(f)&&tab(f,n))
  }
  const ready=f=>panel(f)&&tab(f,n)&&match(f,7,36)&&state().ext['poi-plugin-ezexped']._.fleetId===n
  const ref=await see()
  check(ready(ref)&&D.same(ref,b,186,117,106,22,3),'队号、名称或出发按钮不符')
  log(ez.verify(state(),t))
  await click([551,400,84,16],f=>ready(f)&&D.same(f,ref,315,119,144,34,4)&&D.same(f,ref,186,117,106,22,3),1300)
  for(let j=0;j<30&&!fleet(state(),n).api_mission[0];j++)await new Promise(r=>setTimeout(r,150))
  const row=report(state(),{tasks:[t]})[0]
  check(row.level==='ok',row.text);log(row.text)
 }
 c.report=report(state(),p)
 return c.report
}
module.exports={preview,run,report,list,match,tab,returnedList,requirements,pickRoute,routes,clean}
