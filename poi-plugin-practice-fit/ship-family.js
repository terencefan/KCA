'use strict'
const {check}=require('./core')

// A remodel can change both name and class. Branches merging into a
// reversible conversion share the minimum ID of the cycle, not of the path.
function familyId(master,shipId){
 const path=[]
 let id=Number(shipId)
 check(Number.isInteger(id)&&id>0,'缺少舰种主数据编号')
 while(true){
  const start=path.indexOf(id)
  if(start>=0)return Math.min(...path.slice(start))
  path.push(id)
  const next=Number(master[id]?.api_aftershipid)
  if(!(next>0))return id
  id=next
 }
}

// Resolve instance IDs only for this preview. Other fleets may use sisters
// from the same remodel chain, but not the very same instance.
function fleetFamilies(s){
 const master=s.const.$ships,ships=s.info.ships,keys=new Map()
 function key(id){
  if(!keys.has(id))keys.set(id,familyId(master,ships[id].api_ship_id))
  return keys.get(id)
 }
 function conflicts(ids){
  const seen=new Map(),issues=[]
  const label=k=>(k+1)+'位 '+master[ships[ids[k]].api_ship_id].api_name+' #'+ids[k]
  ids.forEach((id,k)=>{
   if(!(id>0))return
   const family=key(id)
   if(seen.has(family))issues.push('同名舰冲突 · '+label(seen.get(family))+' 与 '+label(k)+' 属于同一改造链')
   else seen.set(family,k)
  })
  return issues
 }
 return {key,conflicts}
}
module.exports={familyId,fleetFamilies}
