'use strict'
const {inventory}=require('./inventory')
const {check}=require('./core')
const positive=n=>Number.isSafeInteger(n)&&n>0
const fields=['id','type','level','owner','slot']

// A lock is a toggle in the game. Never accept a name, a list position or
// the next available copy in place of the exact instance the user approved.
function targets(input){
 const items=input?.equipmentLocks
 check(Array.isArray(items)&&items.length&&Object.keys(input).every(k=>k==='equipmentLocks'||k==='detachForLocks'||k==='unlockForQuest'),'请单独提供非空的装备上锁清单')
 check(!('detachForLocks' in input)||Object.hasOwn(input,'detachForLocks')&&typeof input.detachForLocks==='boolean','卸装选项必须是布尔值')
 const seen=new Set()
 return items.map((x,k)=>{
  check(x&&Object.keys(x).length===fields.length&&fields.every(key=>Object.hasOwn(x,key)),
   '第 '+(k+1)+' 件须提供 id、type、level、owner、slot')
  const {id,type,level,owner,slot}=x
  check(positive(id)&&positive(type)&&Number.isInteger(level)&&level>=0&&level<=10,'第 '+(k+1)+' 件编号、型号或改修值无效')
  check(owner===0?slot===0:positive(owner)&&(slot==='EX'||positive(slot)&&slot<=5),'装备 #'+id+' 归属或槽位无效')
  check(!seen.has(id),'重复指定装备 #'+id)
  seen.add(id)
  return {id,type,level,owner,slot}
 })
}
function fromIds(s,ids){
 check(Array.isArray(ids)&&ids.length&&ids.every(positive),'请提供正整数装备实例编号')
 const {busy,issues}=inventory(s)
 check(!issues.length,issues.join('、'))
 const input={equipmentLocks:ids.map(id=>{
  const e=s.info.equips[id],owner=busy.get(id)??0,ship=s.info.ships[owner]
  check(e?.api_id===id,'库存缺少装备 #'+id)
  check(owner>=0,'装备 #'+id+' 由基地航空队占用')
  const slot=owner===0?0:ship.api_slot_ex===id?'EX':ship.api_slot.indexOf(id)+1
  return {id,type:e.api_slotitem_id,level:e.api_level,owner,slot}
 })}
 const plan=preview(s,input)
 check(!plan.blocks.length,plan.blocks.join('、'))
 return plan.input
}
function review(s,input){
 const items=targets(input),{ships,equips,airbase}=s.info
 const unlock=Object.hasOwn(input,'unlockForQuest')
 const quest=input.unlockForQuest
 const limits=quest===1155?[[10,8],[121,1]]:quest===1131?[[42,1]]:[1152,1153].includes(quest)?[[45,3]]:[]
 if(unlock){
  check(limits.length&&!('detachForLocks' in input)&&s.info.quests?.activeQuests?.[quest]?.detail?.api_state===2,'仅允许进行中的指定任务解锁仓库装备')
  check(items.every(t=>!t.owner&&limits.some(([type])=>type===t.type)&&(quest===1153?[0,1,4].includes(t.level):quest===1152?t.level<=4:!t.level))&&limits.every(([type,n])=>items.filter(t=>t.type===type).length<=n),'超出任务范围')
  if(quest===1153)check([0,1,4].every(l=>items.filter(t=>t.level===l).length<=1),'每种改修等级仅允许一件')
  if(quest===1152)check(items.filter(t=>t.level>0).length<=1&&items.every(t=>!t.level||t.level>=3),'仅首格使用改修装备')
 }
 const detach=input.detachForLocks===true
 check(ships&&Object.keys(ships).length&&Object.values(ships).every(a=>positive(a?.api_id)&&Array.isArray(a.api_slot)&&Number.isInteger(a.api_slot_ex)),'舰娘装备槽数据未就绪')
 check(airbase&&Object.values(airbase).every(b=>Array.isArray(b?.api_plane_info)),'基地航空队数据未就绪')
 const {busy,issues}=inventory(s),blocks=issues.slice(),tasks=[],rows=[],lines=[]
 if(s.sortie?.sortieStatus?.some(Boolean))blocks.push('出击中无法上锁')
 for(const t of items){
  const {id,type,level,owner,slot}=t,e=equips[id],d=s.const.$equips[type]
  const key='装备 #'+id
  if(!e||e.api_id!==id||e.api_slotitem_id!==type||!d?.api_name||d.api_id!==type){
   blocks.push(key+' 不存在或型号不符')
   continue
  }
  if(e.api_level!==level||![0,1].includes(e.api_locked)){
   blocks.push(key+' 改修值不符或锁定状态未知')
   continue
  }
  const actual=busy.get(id)??0,ship=ships[owner]
  if(actual<0){blocks.push(key+' 由基地航空队占用');continue}
  // Only accept a completed detach when the exact approved item is locked in storage.
  const stored=detach&&owner>0&&actual===0&&e.api_locked===1
  if(!stored&&(actual!==owner||owner&&(ship?.api_id!==owner||
   (slot==='EX'?ship.api_slot_ex:ship.api_slot[slot-1])!==id))){
   blocks.push(key+' 归属或槽位已变化')
   continue
  }
  const name=d.api_name
  const location=actual?(s.const.$ships[ship.api_ship_id]?.api_name||'舰娘')+' #'+owner+' '+(slot==='EX'?'增设':'第 '+slot+' 格'):'仓库'
  const label='#'+id+' '+name+(level?' ★'+level:'')+' · '+location
  if(unlock){
   rows.push((e.api_locked?'解锁 ':'已解锁，跳过 ')+label)
   lines.push({level:e.api_locked?'warn':'ok',text:rows.at(-1)})
   if(e.api_locked)tasks.push({...t,name,unlock:true})
   continue
  }
  rows.push((e.api_locked?'✓ 已锁，跳过 ':detach&&owner?'卸下后上锁 ':'上锁 ')+label)
  lines.push(e.api_locked?{level:'ok',text:'已锁 '+label}:{level:'warn',text:'仍未锁 '+label})
  if(!e.api_locked)tasks.push({...t,name})
 }
 if(unlock){
  for(const [type,limit] of limits){
   const n=Object.values(equips).filter(e=>e.api_slotitem_id===type&&!e.api_level&&e.api_locked===0&&!busy.get(e.api_id)).length
   const pending=tasks.filter(t=>t.type===type).length
   if(pending&&pending+n>limit)blocks.push('已有未锁库存，解锁后超过任务所需数量 #'+type)
  }
 }
 // Non-target items also affect row identification and pagination.
 const stock=Object.values(equips).map(e=>[e.api_id,e.api_slotitem_id,e.api_level,e.api_alv,e.api_locked,busy.get(e.api_id)])
 const clean={equipmentLocks:items}
 if(Object.hasOwn(input,'detachForLocks'))clean.detachForLocks=detach
 if(unlock)clean.unlockForQuest=quest
 const stamp=JSON.stringify([clean,stock,blocks])
 const plan={kind:'equipmentLocks',input:clean,stamp,tasks,blocks,rows,allocations:[]}
 return {plan,lines}
}
function preview(s,input){return review(s,input).plan}
function report(s,p){
 const {plan,lines}=review(s,p.input)
 return plan.blocks.map(text=>({level:'error',text})).concat(lines)
}
module.exports={preview,report,fromIds}
