'use strict'
const {inventory,allowed}=require('./inventory')
const {check}=require('./core')
function upgrades(s,ids,planned=[],inv=inventory(s)){
 const {info:i,const:c}=s,fs=Object.values(i.fleets),team=fs[0].api_ship
 const blocked=new Set(fs.flatMap(f=>f.api_ship))
 const busy=inv.busy,used=new Set(planned.map(t=>t.item)),candidates=[],targets=[]
 const names=new Map()
 for(const a of Object.values(i.ships)){
  const key=c.$ships[a.api_ship_id].api_name+'#'+a.api_lv
  names.set(key,(names.get(key)||0)+1)
 }
 for(const e of Object.values(i.equips)){
  if(!(e.api_level>0)||used.has(e.api_id))continue
  const donor=busy.get(e.api_id),a=i.ships[donor]
  if(donor&&(blocked.has(donor)||!a?.api_slot.includes(e.api_id)||names.get(c.$ships[a.api_ship_id].api_name+'#'+a.api_lv)!==1))continue
  candidates.push(e)
 }
 candidates.sort((a,b)=>b.api_level-a.api_level||Number(busy.has(a.api_id))-Number(busy.has(b.api_id))||a.api_id-b.api_id)
 for(const id of new Set(ids)){
  const a=i.ships[id]
  check(id>0&&team.includes(id)&&a,'目标不在第一舰队')
  if(!a.api_locked||Object.values(i.repairs).some(r=>r.api_ship_id===id))continue
  const d=c.$ships[a.api_ship_id]
  for(let j=0;j<(a.api_slotnum??d.api_slot_num);j++){
   const slot=j+1,old=i.equips[planned.find(t=>t.id===id&&t.slot===slot)?.item??a.api_slot[j]]
   if(old&&allowed(c,d,c.$equips[old.api_slotitem_id]))targets.push({id,slot,old})
  }
 }
 const result=[]
 for(const {id,slot,old} of targets.sort((a,b)=>a.old.api_level-b.old.api_level)){
  const best=candidates.find(e=>!used.has(e.api_id)&&e.api_slotitem_id===old.api_slotitem_id&&e.api_level>old.api_level&&(e.api_alv||0)>=(old.api_alv||0))
  if(best){used.add(best.api_id);result.push({id,slot,item:best.api_id})}
 }
 return result
}
function preview(s,a){
 const ids=a.upgradeStars===true?s.info.fleets[0].api_ship.filter(n=>n>0):a.upgradeStars
 check(Array.isArray(ids)&&ids.length,'请选择要检查的舰娘')
 const inv=inventory(s),sortie=upgrades(s,ids,[],inv)
 if(!sortie.length)return {sortie:true,rows:['无可用的同型号高星替换'],blocks:inv.issues,tasks:[],allocations:[],entries:[],input:a,stamp:'no upgrades'}
 return require('./sortie').preview(s,{sortie})
}
module.exports={upgrades,preview}
