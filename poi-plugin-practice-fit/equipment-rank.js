'use strict'
const {inventory,allowed,allowedExtra,sortType}=require('./inventory')
const {route}=require('./equipment-filter')

function matchesList(e,filter){
 const category=e.api_type?.[2]
 const group=category===1&&filter[0]===221?(e.api_type[3]===16?[221]:null):route({category,type:e.api_id})
 return group&&group[0]===filter[0]&&group[1]===filter[1]
}

// Equal models can straddle pages. The estimate only orders page visits.
function estimate(state,t){
 const filter=route(t)
 if(!state||(!t.extra&&!filter))return null
 const {info:i,const:c}=state
 const instance=i.ships[t.id],ship=c.$ships[instance?.api_ship_id],target=c.$equips[t.type]
 if(!ship||!target?.api_id||!i.airbase||(!t.extra&&!target.api_sortno))return null
 if(t.extra&&instance.api_slot_ex!==-1)return null
 const {busy,issues}=inventory(state)
 if(issues.length)return null
 let before=0,count=0,rank=null
 const types=new Map(),targetType=t.extra?sortType(target):t.category
 // 全装備 also displays items the current ship cannot equip.
 if(!t.extra&&filter?.[0]===393&&!t.donor){
  if(!allowed(c,ship,target))return null
  const items=Object.values(i.equips).filter(e=>!busy.has(e.api_id)&&c.$equips[e.api_slotitem_id])
  const key=e=>c.$equips[e.api_slotitem_id]
  items.sort((a,b)=>sortType(key(a))-sortType(key(b))||key(a).api_sortno-key(b).api_sortno||a.api_id-b.api_id)
  const index=items.findIndex(e=>e.api_slotitem_id===t.type&&e.api_level===t.level&&(!t.item||e.api_id===t.item))
  if(index<0)return null
  const page=1+Math.floor(index/10)
  return {page,first:page,last:page,pages:Math.ceil(items.length/10)}
 }
 if(filter?.[0]===393)return null
 for(const item of Object.values(i.equips)){
  const owner=busy.get(item.api_id)
  if(t.donor?!(owner>0&&owner!==t.id):owner!==undefined)continue
  const type=item.api_slotitem_id
  const e=c.$equips[type]
  if(!e?.api_id)continue
  // The expansion picker is unfiltered. Per-item exceptions can require
  // improvement stars, so never cache expansion eligibility just by model.
  if(t.extra){
   if(!allowedExtra(c,ship,e,item))continue
  }else{
   if(!types.has(type))types.set(type,e.api_sortno&&matchesList(e,filter)&&allowed(c,ship,e))
   if(!types.get(type))continue
  }
  if(type===t.type){
   const identity=t.donor?owner===t.donor&&item.api_id===t.item:!t.extra||!t.item||item.api_id===t.item
   if(rank===null&&item.api_level===t.level&&identity)rank=count
   count++
  }else{
   // POI's expansion picker orders by special type, master ID, then
   // instance ID (numeric keys of info.equips). Keep regular hints unchanged.
   const category=t.extra?sortType(e):e.api_type[2]
   const earlier=t.extra?type<t.type:e.api_sortno<target.api_sortno
   if(category<targetType||category===targetType&&earlier)before++
  }
 }
 if(rank===null)return null
 const page=index=>1+Math.floor(index/10)
 return {page:page(before+rank),first:page(before),last:page(before+count-1)}
}

// Prefer the predicted range, then search outwards. Never invent a page button.
function pick(nums,seen,hint){
 const candidates=nums.filter(([,p])=>p>0&&!seen.has(p))
 if(!hint)return candidates[0]
 const score=p=>Math.max(0,hint.first-p,p-hint.last)*1000+Math.abs(p-hint.page)
 return candidates.sort((a,b)=>score(a[1])-score(b[1]))[0]
}
module.exports={estimate,pick}
