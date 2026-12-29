'use strict'
const D=require('./driver')
const {check}=require('./core')
const {inventory}=require('./inventory')
const {blue}=require('./sortie')
const {preview,report}=require('./equipment-lock-plan')
const {selectFilter}=require('./equipment-filter')
const listing=f=>D.match(f,'list')&&!D.menu(f)&&!D.match(f,'confirm')
const free=f=>listing(f)&&blue(f)
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
function guardFor(state,p){
 const z=state()
 check(p.kind==='equipmentLocks'&&!p.blocks.length&&p.tasks.length&&preview(z,p.input).stamp===p.stamp,'请重新预演装备上锁')
 const goal=Object.hasOwn(p.input,"unlockForQuest")?0:1
 const base=Object.fromEntries(Object.entries(z.info.equips).map(([id,item])=>[id,{...item}]))
 const ids=Object.keys(base),done=new Set()
 const slots=s=>JSON.stringify(Object.values(s.info.ships).map(x=>[x.api_id,x.api_ship_id,x.api_slot,x.api_slot_ex]))
 const owners=slots(z),bases=JSON.stringify(Object.values(z.info.airbase).map(b=>b.api_plane_info.map(a=>a.api_slotid)))
 let pending=0
 function guard(s){
  check(!s.sortie?.sortieStatus?.some(Boolean)&&s.info.fleets[0].api_mission[0]===0,'第一舰队状态变化')
  check(slots(s)===owners&&bases===JSON.stringify(Object.values(s.info.airbase).map(b=>b.api_plane_info.map(a=>a.api_slotid))),'装备归属变化')
  if(!goal)check(s.info.quests?.activeQuests?.[p.input.unlockForQuest]?.detail?.api_state===2,"任务状态变化")
  const now=s.info.equips
  check(ids.length===Object.keys(now).length,'装备数量变化')
  for(const id of ids){
   const e=now[id],b=base[id]
   check(e&&e.api_id===b.api_id&&e.api_slotitem_id===b.api_slotitem_id&&e.api_level===b.api_level&&e.api_alv===b.api_alv,'装备变化 #'+id)
   const expected=done.has(e.api_id)?goal:b.api_locked
   check(e.api_locked===expected||e.api_id===pending&&e.api_locked===goal,'其他装备锁变化 #'+id)
  }
 }
 const begin=id=>{
  guard(state())
  check(!pending&&p.tasks.some(t=>t.id===id)&&!done.has(id)&&state().info.equips[id].api_locked===1-goal,'不允许切换该装备锁 #'+id)
  pending=id
 }
 const finish=id=>{
  guard(state())
  check(pending===id&&state().info.equips[id].api_locked===goal,'未收到锁状态确认 #'+id)
  done.add(id);pending=0
 }
 return {guard,begin,finish}
}
async function openList(io,state){
 let f=await io.see()
 if(listing(f))return f
 if(D.match(f,'questTitle')&&!D.match(f,'questHint'))f=await backToPort(io)
 if(!D.match(f,'home')){
  check(await D.maybe(f,147,122,63,34,.45)==='編成'&&await D.maybe(f,257,189,61,44,.45)==='改装','请从母港或第一舰队改装页开始')
  await io.click([286,207,35,23],b=>D.same(f,b,147,122,63,34,4)&&D.same(f,b,75,308,206,51,5),1250)
  f=await io.see()
 }
 if(!D.selectedFleet(f,1)&&D.match(f,'home')&&!D.match(f,'list')){
  const ref=f
  f=await io.click([132,105,14,11],b=>D.match(b,'home')&&!D.match(b,'list')&&D.same(ref,b,110,119,150,195,5),540,b=>D.match(b,'home')&&D.selectedFleet(b,1))
 }
 const k=[0,1,2,3,4,5].find(j=>D.selectedShip(f,j))
 const ship=state().info.ships[state().info.fleets[0].api_ship[k]]
 const selected=b=>D.match(b,'home')&&D.selectedFleet(b,1)&&D.selectedShip(b,k)
 check(ship?.api_locked&&selected(f),'请在第一舰队改装页选择已锁定舰娘')
 return io.click([405,162,70,14],b=>selected(b)&&D.same(b,f,305,95,100,22),550,listing)
}
async function backToPort(io){
 const f=await io.see()
 const valid=b=>D.match(b,'questTitle')&&!D.match(b,'questHint')&&D.same(f,b,113,96,410,275,4)
 check(valid(f),'未识别任务列表')
 await io.click([52,410,45,16],valid,1450)
 return io.see()
}
async function mode(io,f,set){
 check(listing(f),'未识别装备选择页')
 if(blue(f)!==set)return f
 return io.click([674,101,48,11],b=>listing(b)&&blue(b)===set&&D.same(f,b,112,94,152,142,4),530,b=>listing(b)&&blue(b)!==set)
}
async function all(io,f){
 const side=b=>blue(b)===blue(f)&&D.same(b,f,112,94,152,142,4)
 if(/全装備/.test(await D.maybe(f,433,91,124,20,.5)))return f
 return selectFilter(io,{category:37},b=>listing(b)&&side(b),b=>D.match(b,'list')&&D.menu(b)&&side(b),D.same)
}
const buttons=[444,476,508,540,572]
const active=(f,x)=>require('./actions').cyan(f,x-9,398,18,16)
async function page(f){
 const x=buttons.find(a=>active(f,a))
 check(x,'未识别页签')
 for(const [dx,w] of [[-13,26],[-11,23],[-12,25]]){
  const n=await D.maybe(f,x+dx,397,w,19,.54)
  if(/^[1-9]\d{0,2}$/.test(n))return {x,n:+n}
 }
 throw Error('未识别当前装备页')
}
async function go(io,f,dest,max){
 check(dest>=1&&dest<=max&&listing(f),'无效装备页')
 const set=!blue(f),side=b=>listing(b)&&blue(b)!==set&&D.same(b,f,110,93,150,115,4)
 for(let j=0;j<36;j++){
  const {x,n}=await page(f)
  if(n===dest)return f
  const gap=dest-n,here=f
  const opt=buttons.map((x2,i)=>[x2,n+i-buttons.indexOf(x)])
  opt.push([382,1],[635,max],[414,Math.max(1,n-5)],[604,Math.min(n+5,max)])
  const [a,expected]=opt.filter(([b,k])=>k>0&&k<=max&&k!==n).sort((l,r)=>Math.abs(l[1]-dest)-Math.abs(r[1]-dest))[0]
  check(Math.abs(expected-dest)<Math.abs(gap),'无法继续跳页')
  const valid=b=>side(b)&&active(b,x)&&D.same(b,here,433,398,151,16,5)&&D.same(b,here,325,121,33,261,5)
  f=await io.click([a,406,14,12],valid,410,b=>side(b)&&buttons.some(t=>active(b,t))&&(!active(b,x)||!D.same(b,here,433,398,151,16,1)||!D.same(b,here,325,121,155,261,2)))
  const after=await page(f)
  check(after.n!==n,'页码未变化')
  check(Math.abs(after.n-dest)<Math.abs(gap)||after.n===expected,'装备跳页异常 '+n+'→'+after.n+' 预期 '+expected)
 }
 throw Error('装备页码超出范围')
}
function lists(s,ship){
 const G=require(require('path').join(window.ROOT,'views/utils/game-selector'))
 const {busy,issues}=inventory(s)
 check(!issues.length,'装备库存有冲突')
 const entries=Object.values(s.info.equips).filter(e=>busy.get(e.api_id)!==-1).map(e=>({equip:e,$equip:s.const.$equips[e.api_slotitem_id],equippedOn:busy.get(e.api_id)}))
 return G.buildEquipLists(entries,{category:G.ALL_EQUIPS_CATEGORY,forShipMemId:ship},s.const)
}
async function closeList(io){
 let f=await io.see()
 if(!listing(f))return f
 return io.click([142,107,30,13],b=>listing(b)&&D.same(b,f,109,95,110,21,4),550,b=>!listing(b)&&D.match(b,'home'))
}
// Match the shackle separately from the common lower half. A blank edge,
// closed lock or selection dialog must never be interpreted as an open lock.
const icons=require('./equipment-lock-icons.json').map(v=>Buffer.from(v,'base64'))
function scores(f,y){
 return icons.map(icon=>{
  let best=-1
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   let a=0,b=0,c=0,d=0,e=0,m=0
   for(let j=1;j<14;j++)for(let i=1;i<19;i++){
    const u=f[(y-10+j+dy)*720+698+dx+i],v=icon[j*20+i]
    a+=u;b+=v;c+=u*u;d+=v*v;e+=u*v;m++
   }
   const cor=(e*m-a*b)/Math.sqrt((c*m-a*a)*(d*m-b*b))
   if(cor>best)best=cor
  }
  return best
 })
}
function isOpen(f,y){
 const [gray,b,color]=scores(f,y),a=Math.max(gray,color)
 return a>.72&&a-b>.09
}
const clean=s=>require('./equipment-search').weaponText(s||'').replace(/\s/g,'').replace(/儀|仪/g,'儀')
async function verifyLabel(f,t,y){
 const name=clean(t.name)
 const reads=[]
 for(const [x,w,h] of [[355,121,20],[356,129,20],[355,117,18],[356,119,22]]){
  const text=clean(await D.maybe(f,x,y-h/2,w,h,.55))
  if(text===name)break
  reads.push(text)
 }
 check(reads.length<4,'装备名称不符 '+name+' · '+reads.join('/'))
 if(t.level){
  const s=await D.maybe(f,486,y-9,30,17,.55)
  check(s.replace(/\D/g,'')===String(t.level)||t.level===10&&/max/i.test(s),'改修值不符 #'+t.id+' '+s)
 }
}
function position(data,t){
 const offset=data.findIndex(e=>e.equip.api_id===t.id)
 check(offset>=0&&data[offset].equip.api_slotitem_id===t.type&&data[offset].equip.api_level===t.level,'无法定位 #'+t.id)
 return {page:1+Math.floor(offset/10),row:offset%10}
}
async function lockRow(io,state,guard,f,t,pos,knownPage){
 const before=t.unlock?1:0
 const matches=(b,y)=>{
  if(!before)return isOpen(b,y)
  const [gray,locked,color]=scores(b,y)
  return locked>.72&&locked-Math.max(gray,color)>.09
 }
 const pg=knownPage||await page(f),y=130+27*pos.row
 check(free(f)&&pg.n===pos.page&&state().info.equips[t.id]?.api_locked===before,'装备或页面不符')
 await verifyLabel(f,t,y)
 const stable=b=>free(b)&&active(b,pg.x)&&D.same(b,f,432,397,153,19,3)&&D.same(b,f,436,93,76,15,3)&&D.same(b,f,108,96,145,148,4)
 await io.hover(707,y,stable,'lock-row')
 const a=await io.see()
 check(stable(a)&&matches(a,y),'未识别预期锁图标 #'+t.id+' '+scores(a,y).map(x=>x.toFixed(2)))
 const valid=async b=>{
  if(!stable(b)||state().info.equips[t.id].api_locked!==before)return false
  if(!matches(b,y)||!D.same(b,a,334,y-10,180,20,5)){
   await wait(140)
   b=await io.see()
   check(stable(b)&&matches(b,y),'悬停锁标变化 '+scores(b,y).map(x=>x.toFixed(2)))
   await verifyLabel(b,t,y)
  }
  return state().info.equips[t.id].api_locked===before
 }
 guard.begin(t.id)
 const z=await io.click([707,y,12,13],valid,430,b=>free(b)&&state().info.equips[t.id]?.api_locked===1-before,false,'lock-row')
 guard.finish(t.id)
 return z
}
async function stock(v,state,p,ctl,log){
 const guard=guardFor(state,p),io=D.session(v,state,guard,ctl)
 const data=lists(state()).unset
 const tasks=p.tasks.filter(t=>!t.owner).map(t=>({t,pos:position(data,t)}))
  .sort((a,b)=>b.pos.page-a.pos.page||a.pos.row-b.pos.row)
 if(!tasks.length)return
 let f=await all(io,await mode(io,await openList(io,state),false))
 check(free(f)&&/全装備/.test(await D.maybe(f,433,91,124,20,.43)),'请切换到仓库全装备')
 let last
 for(const {t,pos} of tasks){
  log((t.unlock?'解锁 #':'上锁 #')+t.id+' '+t.name+' · 第 '+pos.page+' 页第 '+(pos.row+1)+' 行')
  if(last?.pg.n!==pos.page||!active(f,last.pg.x)||!D.same(f,last.f,432,397,153,19,2)){
   f=await go(io,f,pos.page,Math.ceil(data.length/10))
   last={f,pg:await page(f)}
  }
  f=await lockRow(io,state,guard,f,t,pos,last.pg)
  log('已核对锁状态 # '+t.id+' '+t.name)
 }
 if(Object.hasOwn(p.input,"unlockForQuest"))await closeList(io)
}
// Identify the individual teal × by its two diagonals. The left-hand
// "remove all" shortcut must never be used, even for an otherwise empty ship.
function removeTarget(f,x,y){
 let near=0,diag=0
 for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
  const k=((y+j)*720+x+i)*4
  if(f.rgb[k+1]-f.rgb[k]>42&&f.rgb[k+2]-f.rgb[k]>35){
   near++
   if(Math.abs(Math.abs(j)-Math.abs(i))<2)diag++
  }
 }
 return diag>=9&&near<=80&&diag>near*.55
}
function removed(before,after,t){
 if(t.slot==='EX')return after.api_slot_ex===-1&&String(after.api_slot)===String(before.api_slot)
 if(before.api_slot_ex!==after.api_slot_ex)return false
 const old=before.api_slot.slice()
 old[t.slot-1]=-1
 return !after.api_slot.includes(t.id)&&String(old.filter(x=>x>0))===String(after.api_slot.filter(x=>x>0))
}
function orderOwners(s,tasks,getPosition){
 const at=t=>{
  if(s.info.fleets.some(f=>f.api_ship.includes(t.owner)))return 1e4
  const pos=getPosition(s,t.owner)
  return pos.page*10+pos.row
 }
 return tasks.filter(t=>t.owner).map(t=>({...t,order:at(t)})).sort((a,b)=>a.order-b.order||a.owner-b.owner||(b.slot==='EX'?6:b.slot)-(a.slot==='EX'?6:a.slot))
}
async function detach(v,state,p,ctl,log){
 const O=require('./equipment-lock-owner')
 check(p.input.detachForLocks===true,'装舰装备需要确认卸下')
 const borrow=p.borrow1153===true
 const ordered=orderOwners(state(),p.tasks,O.position)
 for(const t of ordered)O.target(state(),t.owner)
 const start=state()
 let pending=0
 const finished=new Set()
 const saved=new Map(Object.values(start.info.ships).map(x=>[x.api_id,[x.api_slot.slice(),x.api_slot_ex]]))
 const guard=s=>{
  check(!s.sortie?.sortieStatus?.some(Boolean),'出击状态已变')
  if(borrow)check(s.info.quests.activeQuests[1153]?.detail.api_state===2,"任务状态变化")
  for(const a of Object.values(s.info.ships)){
   if(a.api_id===pending)continue
   const orig=saved.get(a.api_id)
   check(orig&&a.api_slot_ex===orig[1]&&String(a.api_slot)===String(orig[0]),'非目标装备有变化 #'+a.api_id)
  }
  for(const x of ordered){
   const b=s.info.equips[x.id]
   check(b?.api_locked===(borrow?1:0)&&b.api_slotitem_id===x.type&&b.api_level===x.level,'目标装备已变化 #'+x.id)
  }
 }
 const io=D.session(v,state,{guard},ctl)
 let first=await io.see()
 if(listing(first))await closeList(io)
 else if(!D.match(first,'home')){await openList(io,state);await closeList(io)}
 for(const t of ordered){
  const f=await O.select(io,state,t.owner,log)
  const a=state().info.ships[t.owner]
  const at=s=>t.slot==='EX'?s.api_slot_ex:s.api_slot[t.slot-1]
  check(at(a)===t.id,'原槽与装备编号不符 #'+t.id)
  const [x,y]=t.slot==='EX'?extraRemove(f):[494,[162,190,219,247,275][t.slot-1]]
  check(removeTarget(f,x,y),'未识别装备卸下标志 '+t.name+' #'+t.id+' '+x+','+y)
  const valid=b=>D.match(b,'home')&&!D.match(b,'list')&&D.same(b,f,301,94,176,25,3)&&
   D.same(b,f,338,149,141,133,4)&&at(state().info.ships[t.owner])===t.id&&
   !state().info.fleets.some(q=>q.api_mission[0]&&q.api_ship.includes(t.owner))
  log((borrow?'任务借装 #':'卸下后上锁 #')+t.id+' '+t.name)
  pending=t.owner
  await io.click([x,y,7,7],valid,550,b=>D.match(b,'home')&&removed(a,state().info.ships[t.owner],t))
  const z=state().info.ships[t.owner]
  check(removed(a,z,t)&&!inventory(state()).busy.has(t.id),'卸下结果未确认 #'+t.id)
  saved.set(t.owner,[z.api_slot.slice(),z.api_slot_ex])
  pending=0
  finished.add(t.id)
  log('已卸至仓库 #'+t.id)
 }
 return finished
}
function extraRemove(f){
 const candidates=[]
 for(let y=278;y<369;y++)for(let x=540;x<707;x++){
  if(!removeTarget(f,x,y))continue
  let mask=0,disk=0
  for(let d=-4;d<=4;d++){
   for(const u of [x+d,x-d]){
    const i=((y+d)*720+u)*4
    if(f.rgb[i+1]-f.rgb[i]>42&&f.rgb[i+2]-f.rgb[i]>35)mask++
   }
   for(let u=-8;u<=8;u++)if(f[(y+d)*720+x-22+u]<103)disk++
  }
  if(mask>=15&&disk>91)candidates.push([x,y])
 }
 check(candidates.length&&candidates.length<22&&candidates.every(([x,y])=>Math.hypot(x-candidates[0][0],y-candidates[0][1])<=5),'未确认增设装备卸下标志')
 const center=i=>Math.round(candidates.reduce((n,a)=>n+a[i],0)/candidates.length)
 return [center(0),center(1)]
}
async function run(v,state,p,ctl,log){
 try{
  const fresh=preview(state(),p.input)
  check(!fresh.blocks.length&&fresh.stamp===p.stamp,'请刷新预演')
  p=fresh
  if(p.tasks.some(t=>t.owner)){
   const detached=await detach(v,state,p,ctl,log)
   const q=preview(state(),{equipmentLocks:p.tasks.map(({id,type,level,owner,slot})=>detached.has(id)?
    {id,type,level,owner:0,slot:0}:{id,type,level,owner,slot})})
   check(!q.blocks.length&&q.tasks.every(t=>!t.owner)&&q.tasks.length===p.tasks.length,'卸下后的装备预演不符')
   await stock(v,state,q,ctl,log)
  }else await stock(v,state,p,ctl,log)
  const next=preview(state(),p.input)
  check(!next.blocks.length&&!next.tasks.length,'还有 '+next.tasks.length+' 件装舰装备待处理')
  log('清单锁状态已核对 · '+p.input.equipmentLocks.length+' 件')
 }finally{ctl.report=report(state(),p)}
}
async function borrow1153(v,state,ids,ctl,log){
 const s=state()
 const input=require('./equipment-lock-plan').fromIds(s,ids)
 const tasks=input.equipmentLocks.map(t=>({...t,name:s.const.$equips[t.type].api_name}))
 check(s.info.quests.activeQuests[1153]?.detail.api_state===2&&tasks.length<=2&&new Set(tasks.map(t=>t.level)).size===tasks.length&&tasks.every(t=>t.type===45&&[0,4].includes(t.level)&&t.owner&&t.slot!=='EX'&&s.info.equips[t.id].api_locked===1),'任务借装条件不符')
 return detach(v,state,{tasks,input:{detachForLocks:true},borrow1153:true},ctl,log)
}
module.exports={borrow1153,run,guardFor,isOpen,position,removeTarget,removed,orderOwners,extraRemove}
