'use strict'
const norm=x=>String(x).normalize('NFKC').replace(/\s/g,'')
function need(ok,msg){if(!ok)throw Error(msg)}
function parse(value){
 const a=typeof value==='string'?JSON.parse(value):value
 const rows=Array.isArray(a)?a:a?.ships
 need(Array.isArray(rows)&&rows.length,'请提供非空配装数组')
 return rows
}
function snapshot(s,teams=[1]){
 const i=s.info,c=s.const
 return teams.flatMap(fleet=>Object.values(i.fleets)[fleet-1].api_ship.flatMap((id,k)=>{
  if(id<=0)return []
  const a=i.ships[id],d=c.$ships[a.api_ship_id]
  return [{fleet,position:k+1,id,ship:d.api_name,slots:a.api_slot.slice(0,d.api_slot_num??a.api_slotnum??a.api_slot.length).map(n=>{
   const e=i.equips[n];return e?c.$equips[e.api_slotitem_id].api_name+'★'+e.api_level:null
  })}]
 }))
}
function plan(state,input){
 const data=parse(input),{info:i,const:c}=state
 const {available:free,issues}=require('./inventory').inventory(state)
 const allocations=[]
 const entries=[],blocks=[...issues],rows=[],tasks=[],seen=new Set()
 const label=e=>e?c.$equips[e.api_slotitem_id].api_name+'★'+e.api_level:'空'
 for(const r of data){
  const fleet=r.fleet??1,k=r.position-1
  need(Number.isInteger(fleet)&&fleet>=1&&fleet<=4&&Number.isInteger(k)&&k>=0&&k<6,'舰队 1–4，舰位 1–6')
  const f=Object.values(i.fleets)[fleet-1],id=f?.api_ship[k],s=i.ships[id],d=c.$ships[s?.api_ship_id]
  const title=fleet+'队 '+(k+1)+'位'
  need(s&&d&&!f.api_mission[0]&&s.api_locked===1&&!Object.values(i.repairs).some(q=>q.api_ship_id===id),title+' 不可用、未锁或远征中')
  need((r.id||r.ship)&&(!r.id||id===r.id)&&(!r.ship||norm(r.ship)===norm(d.api_name)),title+' 舰名或实例不符')
  need(!seen.has(id)&&Array.isArray(r.slots),title+' 重复舰或缺少 slots')
  seen.add(id)
  r.slots.forEach((value,j)=>{
   if(value==null)return
   need(j<(s.api_slotnum??d.api_slot_num??s.api_slot.length)&&j<5,title+' 槽位越界')
   const m=typeof value==='string'&&norm(value).match(/^(.+?)(?:★(10|[0-9]))?$/)
   const matches=typeof value==='number'?[c.$equips[value]].filter(Boolean):Object.values(c.$equips).filter(x=>x&&m&&norm(x.api_name)===m[1])
   need(matches.length===1,'装备不存在或重名，请改用图鉴编号：'+value)
   const master=matches[0],type=master.api_id,level=m&&m[2]!==undefined?Number(m[2]):null
   const old=i.equips[s.api_slot[j]],prefix=title+' '+d.api_name+' 槽'+(j+1)+' '+label(old)
   const ok=old?.api_slotitem_id===type&&(level===null||level===old.api_level)
   if(!ok&&!require('./inventory').allowed(c,d,master))blocks.push(prefix+' 不可装备或未确认适配：'+master.api_name)
   const entry={fleet,k,id,j,ship:d.api_name,type,level,keep:ok?old.api_id:null,prefix}
   entries.push(entry)
   if(ok)rows.push('✓ '+prefix)
  })
 }
 need(entries.length,'清单没有指定装备')
 const pending=entries.filter(x=>!x.keep).sort((a,b)=>Number(a.level===null)-Number(b.level===null))
 for(const e of pending){
  const n=free.findIndex(x=>x.api_slotitem_id===e.type&&(e.level===null||x.api_level===e.level))
  if(n<0){blocks.push(e.prefix+' 缺空闲 '+c.$equips[e.type].api_name+(e.level===null?'':'★'+e.level));continue}
  const item=free.splice(n,1)[0]
  e.level=item.api_level;allocations.push([e.id,e.j,item.api_id])
  tasks.push({...e,title:e.prefix+' → '+label(item)})
 }
 tasks.sort((a,b)=>a.fleet-b.fleet||a.k-b.k||a.j-b.j)
 rows.push(...tasks.map(t=>t.title))
 const stamp=JSON.stringify([entries,tasks,blocks,allocations,Array.from(seen,id=>i.ships[id].api_slot)])
 return {input:data,allocations,entries,rows,tasks,blocks,stamp}
}
function verify(s,p,view){
 const rows=[],uses=new Map()
 for(const a of Object.values(s.info.ships))for(const n of [...a.api_slot,a.api_slot_ex])if(n>0)uses.set(n,(uses.get(n)||0)+1)
 const views=new Map()
 for(const x of p.entries){
  const {fleet,k,id,j,extra,keep,level,type}=x
  if(!views.has(fleet))views.set(fleet,view(s,fleet-1))
  const v=views.get(fleet),pair=v.slots[k]?.[j],ship=s.info.ships[id]
  const inst=extra?ship?.api_slot_ex:ship?.api_slot[j],eq=s.info.equips[inst]
  if(v.ids[k]!==id||!eq||eq.api_id!==inst||uses.get(inst)!==1||keep&&keep!==inst||pair?.[0]?.api_id!==inst||pair?.[1]?.api_id!==type||eq.api_slotitem_id!==type||pair[0].api_level!==eq.api_level||level!==null&&eq.api_level!==level)
    rows.push({level:'error',text:fleet+'队 '+x.ship+(extra?' 增设槽':' 槽'+(j+1))+' 实例、型号、星级或归属不符'})
 }
 const n=p.entries.length
 rows.unshift({level:rows.length?'error':'ok',text:'POI 舰队视图 · '+(n-rows.length)+'/'+n+' 槽一致'})
 return rows
}
module.exports={norm,plan,snapshot,verify}

