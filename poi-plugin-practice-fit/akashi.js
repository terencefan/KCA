'use strict'
const {check}=require('./core')
const {familyId}=require('./ship-family')
function repairRoster(ships,master,limit){
 const used=new Set(),result=[]
 for(const z of ships){
  const family=familyId(master,z.api_ship_id)
  if(used.has(family))continue
  result.push(z)
  used.add(family)
  if(result.length===limit)break
 }
 return result
}
function select(s){
 const {ships,equips,fleets,repairs}=s.info
 const fs=Object.values(fleets)
 check(!s.sortie?.combinedFlag&&!s.sortie?.sortieStatus?.some(Boolean)&&!fs[0].api_mission[0],'出击或联合舰队中，不能调整维修队')
 const skip=new Set([...fs.slice(1).flatMap(f=>f.api_ship),...Object.values(repairs).map(r=>r?.api_ship_id)])
 const pool=Object.values(ships).filter(z=>z.api_locked&&!skip.has(z.api_id)&&z.api_nowhp*2>z.api_maxhp)
 const name=z=>s.const.$ships[z.api_ship_id].api_name
 const akashi=z=>/^明石(改)?$/.test(name(z))
 const facilities=z=>z.api_slot.filter(k=>equips[k]?.api_slotitem_id===86).length
 const lead=pool.filter(akashi).sort((a,b)=>facilities(b)-facilities(a)||b.api_lv-a.api_lv||a.api_id-b.api_id)[0]
 check(lead,'没有可用的已锁定明石')
 const count=facilities(lead)
 const ranked=pool.filter(z=>!akashi(z)&&z.api_nowhp<z.api_maxhp&&z.api_ndock_time>0)
  .sort((a,b)=>b.api_ndock_time-a.api_ndock_time||a.api_id-b.api_id)
 const patients=repairRoster(ranked,s.const.$ships,Math.min(5,1+count))
 check(patients.length,'没有可修舰，保留当前编成')
 const order=[lead,...patients]
 return {formation:order.map(z=>z.api_id),fleet:1,practice:false,trim:true,
  fingerprint:JSON.stringify([count,order.map(z=>[z.api_id,z.api_nowhp,z.api_maxhp,z.api_ndock_time])]),
  summary:['泊地维修 · '+name(lead)+' · 修理设施 '+count+' 件 · 随伴 '+patients.length+' 艘',
   '按入渠时间降序，非泊地修复耗时。空余舰位移出。',...patients.map(z=>{
    const m=Math.ceil(z.api_ndock_time/60000)
    return name(z)+' '+z.api_nowhp+'/'+z.api_maxhp+' · '+Math.floor(m/60)+'时'+m%60+'分'
   })]}
}
module.exports={select}
