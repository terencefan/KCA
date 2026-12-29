'use strict'
const {ids,goals}=require('./core')
const names=['夕張','Richelieu','三隈','矢矧','天津風','天霧']
function readFleet(state){
 const selectors=require(require('path').join(window.ROOT,'views','utils','selectors'))
 return {ids:selectors.fleetShipsIdSelectorFactory(0)(state),slots:selectors.fleetShipsEquipDataSelectorFactory(0)(state)}
}
function audit(state,source=readFleet,expected=null){
 const rows=[]
 const add=(level,text)=>rows.push({level,text})
 const check=(test,label,error)=>add(test?'ok':'error',test?label:error)
 const i=state.info,f=Object.values(i.fleets)[0]
 if(!f||ids.some((id,k)=>f.api_ship[k]!==id)||f.api_ship.slice(6).some(x=>x>0)){
  add('error','第一舰队与演习方案不符，请重新预览')
  return rows
 }
 const preset=Object.values(i.presets?.api_deck||{}).filter(p=>p.api_name==='演習')
 if(preset.length!==1||!Array.isArray(preset[0].api_ship))add('unknown','未找到唯一的「演習」预设')
 else{
  const diff=ids.flatMap((id,k)=>preset[0].api_ship[k]===id?[]:[k+1])
  if(preset[0].api_ship[6]>0)diff.push(7)
  add(diff.length?'warn':'ok',diff.length?'「演習」预设与现役第 '+diff.join('、')+' 位不同，未覆盖':'「演習」预设顺序一致')
 }
 const g=state.ext?.['poi-plugin-leveling']?._?.goals
 if(!state.plugins?.some(p=>p.packageName==='poi-plugin-leveling'&&p.enabled)||!g?.goalTable||!g.admiralId||String(g.admiralId)!==String(i.basic?.api_member_id))
  add('unknown','舰步如飞未启用、未同步或账号不符')
 else{
  const notes=[],issues=[]
  for(const k of [0,2,3,4,5]){
   const id=ids[k],entry=g.goalTable[id],lv=i.ships[id]?.api_lv
   if(entry?.rosterId!==id||!(entry.goalLevel>0)||!Number.isFinite(lv)){issues.push(names[k]+' 目标缺失');continue}
   notes.push(names[k]+' '+lv+'/'+entry.goalLevel)
   if(lv>=entry.goalLevel)issues.push(names[k]+' 已达标')
  }
  add(issues.length?'warn':'ok','舰步如飞 · '+[...notes,...issues].join('，'))
 }
 let view
 try{view=source(state)}catch{add('unknown','POI 舰队视图不可用，未核实装备');return rows}
 if(!Array.isArray(view?.slots)||!Array.isArray(view.ids)||view.slots.length<6){add('unknown','POI 舰队视图未就绪');return rows}
 if(ids.some((id,k)=>view.ids[k]!==id)){add('error','POI 舰队视图的舰位不一致');return rows}
 const uses=new Map()
 for(const s of Object.values(i.ships))for(const x of [...s.api_slot,s.api_slot_ex])if(x>0)uses.set(x,(uses.get(x)||0)+1)
 let verified=0
 const problems=[]
 for(let k=0;k<ids.length;k++){
  const s=i.ships[ids[k]]
  for(let j=0;j<goals[k].length;j++){
   const instance=s.api_slot[j],eq=i.equips[instance],pair=view.slots[k]?.[j],other=pair?.[0],master=pair?.[1]
   const tag=names[k]+' 第'+(j+1)+'槽'
   const wanted=expected?.[k]?.[j]
   if(!eq||eq.api_slotitem_id!==goals[k][j])problems.push(tag+' 配装未到位')
   else if(uses.get(instance)!==1||eq.api_id!==instance||other?.api_id!==instance||master?.api_id!==eq.api_slotitem_id||other.api_level!==eq.api_level)problems.push(tag+' 实例、星级或占用不一致')
   else if(wanted&&(eq.api_level!==wanted.level||(wanted.id&&wanted.id!==instance)))problems.push(tag+' 与确认时的星级或保留实例不符')
   else verified++
  }
 }
 add(problems.length?'error':'ok','POI 舰队视图 · '+verified+'/21 槽一致，核对型号、实例、占用和星级')
 for(const p of problems)add('error',p)
 const asw=i.ships[24].api_taisen?.[0]
 const sonar=view.slots[0]?.some(e=>e?.[1]?.api_type?.[2]===14)
 check(asw>=100&&sonar,'旗舰对潜 '+asw+'，已带声呐','旗舰先制反潜条件未核实')
 const type=(k,j)=>view.slots[k]?.[j]?.[1]?.api_type?.[2]
 const loaded=(k,j,t)=>type(k,j)===t&&i.ships[ids[k]].api_onslot?.[j]>0
 check([1,2].every(k=>[0,1].every(j=>type(k,j)===(k===1?3:2))&&loaded(k,2,10))&&type(1,3)===19&&loaded(2,3,45),
 '主力双主炮、水侦、穿甲弹及水战已核实，制空仍取决于对手','主力炮组、穿甲弹或飞机搭载不符')
 return rows
}
function baseline(state,p){
 return ids.map((id,k)=>goals[k].map((_,j)=>{
  const task=p.tasks.find(t=>t.k===k&&t.j===j)
  if(task)return {level:task.level}
  const old=state.info.ships[id].api_slot[j]
  return {id:old,level:state.info.equips[old]?.api_level}
 }))
}
module.exports={audit,baseline}
