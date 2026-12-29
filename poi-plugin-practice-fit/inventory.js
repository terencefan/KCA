'use strict'
function selectors(){return require(require('path').join(window.ROOT,'views/utils/selectors'))}
function fleetView(s,k){
 const u=selectors()
 return {ids:u.fleetShipsIdSelectorFactory(k)(s),slots:u.fleetShipsEquipDataSelectorFactory(k)(s)}
}
function inventory(state){
 const i=state.info, u=typeof window!=='undefined'?selectors():null
 const equips=u?u.equipsSelector(state):i.equips, ships=u?u.shipsSelector(state):i.ships
 if(!equips||!ships||!i.airbase||!Object.keys(equips).length)throw Error('POI 库存或基地航空队信息未就绪')
 const busy=new Map(), issues=[]
 function book(id,owner){
  if(!(id>0))return
  if(busy.has(id))issues.push('重复占用 #'+id)
  busy.set(id,owner)
 }
 for(const ship of Object.values(ships))for(const id of [...ship.api_slot,ship.api_slot_ex])book(id,ship.api_id)
 for(const b of Object.values(i.airbase))for(const a of b.api_plane_info||[])book(a.api_slotid,-1)
 const available=[]
 for(const e of Object.values(equips)){
  const entry=i.equips[e.api_id]
  if(!entry||entry.api_level!==e.api_level||entry.api_slotitem_id!==e.api_slotitem_id)issues.push('装备数据不同步 #'+e.api_id)
  if(!busy.has(e.api_id))available.push(e)
 }
 available.sort((a,b)=>b.api_level-a.api_level||a.api_id-b.api_id)
 return {available,busy,issues}
}
function allowed(c,d,e){
 const overrides=c.$equipShip?.[d.api_id]?.api_equip_type,t=e.api_type[2]
 if(overrides){
  if(!Object.hasOwn(overrides,t))return false
  const list=overrides[t]
  return list===null||Array.isArray(list)&&list.includes(e.api_id)
 }
 return c.$shipTypes?.[d.api_stype]?.api_equip_type?.[t]===1
}
// Recent POI builds model the picker, including per-item type overrides.
let picker
function gameSelector(){
 if(typeof window==='undefined'||!window.ROOT)return null
 if(picker===undefined){
  try{picker=require(require('path').join(window.ROOT,'views/utils/game-selector'))}
  catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;picker=null}
 }
 return picker
}
function sortType(e){
 return gameSelector()?.equipTypeSp?.(e)??e.api_type[2]
}
function allowedExtra(c,ship,e,item){
 if(!ship||!e||!item||item.api_slotitem_id!==e.api_id)return false
 const api=gameSelector()
 if(api?.canShipEquipExtra)return api.canShipEquipExtra(ship.api_id,item,e,c)
 // Older POI: check the normal slot first, then category and item exceptions.
 if(!allowed(c,ship,e))return false
 const type=e.api_type[2],barred=c.$exslotEquipLimits?.[ship.api_id]??[]
 if(c.$exslotEquips?.includes(type)&&!barred.includes(type))return true
 const rule=c.$exslotEquipShips?.[e.api_id]
 if(!rule||(item.api_level??0)<(rule.api_req_level??0))return false
 const listed=(table,key)=>table!=null&&key!=null&&Object.hasOwn(table,key)
 return listed(rule.api_ship_ids,ship.api_id)||listed(rule.api_ctypes,ship.api_ctype)||
  listed(rule.api_stypes,ship.api_stype)||listed(rule.api_stypes,99)
}
module.exports={inventory,allowed,allowedExtra,sortType,fleetView}
