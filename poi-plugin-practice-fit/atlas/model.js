'use strict'
const {familyId}=require('../ship-family')
const bonuses=require('./bonus.json')
const verify=require('./verify')
const reference=require('./reference.json')
const values=o=>Object.values(o||{})
function extras(){
 try{
  const path=require('path'),fs=require('fs')
  const folder=path.join(process.env.APPDATA,'poi/plugins/node_modules/poi-plugin-navy-album')
  const read=name=>JSON.parse(fs.readFileSync(path.join(folder,name),'utf8'))
  return {version:read('package.json').version,costs:read('assets/remodel-info-useitem.json')}
 }catch{return {costs:[]}}
}
function experience(){
 try{
  const file=require('path').join(process.env.APPDATA,'poi/plugins/node_modules/poi-plugin-leveling/assets/exp_1_99.json')
  const levels=Object.fromEntries(require(file).map(([lv,,xp])=>[lv,xp]))
  try{for(const [lv,,xp] of require(file.replace('exp_1_99','exp_100_max')))levels[lv]=levels[99]+xp}catch{}
  return levels
 }catch{return {}}
}
function stock(i){
 const r=i.resources||[],out={燃料:r[0],铝土:r[3],高速修复材:r[5],弹药:r[1],钢材:r[2],高速建造材:r[4],开发资材:r[6],螺丝:r[7]}
 const owned=values(i.useitems)
 if(owned.length)for(const [key,id] of Object.entries({设计图:58,弹射器:65,炮熕资材:75,航空资材:77,战斗详报:78,兵装资材:94,海外舰最新技术:100}))
  out[key]=owned.find(v=>v.api_id===id)?.api_count??0
 return out
}
function build(s,album,cache){
 const c=s.const,i=s.info
 if(!c?.$ships||!c.$equips||!i?.airbase||!values(i.ships).length||!values(i.equips).length)throw Error('等待 POI 母港数据')
 const ships={},gear={},units={},items={},owners=new Map(),families={}
 const refs=[c.$ships,c.$equips,c.$shipTypes,c.$equipTypes,c.$equipShip,c.$shipUpgrades,c.$missions,c.$useitems]
 if(cache?.refs?.every((x,j)=>x===refs[j])){
  for(const [id,m] of Object.entries(cache.ships))ships[id]={...m,copies:[]}
  for(const [id,m] of Object.entries(cache.gear))gear[id]={...m,copies:[]}
  Object.assign(families,cache.families);album=cache.album
 }else{
 album??=extras()
 const costs=new Map(album.costs.map(x=>[x.mstIdBefore,x]))
 const upgrades=new Map(values(c.$shipUpgrades).map(m=>[m.api_current_ship_id+'-'+m.api_id,m]))
 const types=(group,id)=>group?.[id]?.api_name||'其他'
 for(const m of values(c.$ships)){
  const id=m.api_id
  if(!(id>0&&id<=1500))continue
  const next=Number(m.api_aftershipid)||0,family=familyId(c.$ships,id)
  const chain=families[family]??=[]
  chain.push(id)
  const up=upgrades.get(id+'-'+next),extra=costs.get(id)
  const cost=next?{钢材:m.api_afterfuel,弹药:m.api_afterbull,设计图:up?.api_drawing_count,弹射器:up?.api_catapult_count,战斗详报:up?.api_report_count,航空资材:up?.api_aviation_mat_count,兵装资材:up?.api_arms_mat_count,海外舰最新技术:up?.api_tech_count,开发资材:extra?.devMatCost,高速建造材:extra?.instantBuildCost,炮熕资材:extra?.gunMatCost,螺丝:extra?.screwCost}:{}
  ships[id]={id,no:m.api_sortno,name:m.api_name,reading:m.api_yomi,type:types(c.$shipTypes,m.api_stype),typeId:m.api_stype,family,next,level:m.api_afterlv,cost,costKnown:!!extra&&m.api_afterfuel!=null&&m.api_afterbull!=null,
   stats:{耐久:m.api_taik,装甲:m.api_souk,火力:m.api_houg,雷装:m.api_raig,对空:m.api_tyku,运:m.api_luck,航速:({0:'陆基',5:'低速',10:'高速',15:'高速+',20:'最速'})[m.api_soku],射程:range(m),燃料:m.api_fuel_max,弹药:m.api_bull_max,搭载:m.api_maxeq?.slice(0,m.api_slot_num).reduce((a,b)=>a+b,0)},
   classId:Number(m.api_ctype)||0,slots:m.api_maxeq?.slice(0,m.api_slot_num)||[],copies:[]}
 }
 for(const m of values(c.$equips)){
  const id=m.api_id
  if(!(id>0&&id<=1500))continue
  gear[id]={id,no:m.api_sortno,name:m.api_name,type:types(c.$equipTypes,m.api_type[2]),typeId:m.api_type[2],icon:m.api_type[3],
   stats:{火力:m.api_houg,雷装:m.api_raig,爆装:m.api_baku,对空:m.api_tyku,对潜:m.api_tais,索敌:m.api_saku,装甲:m.api_souk,
    ...([48,56].includes(m.api_type[2])?{对爆:m.api_houm,迎击:m.api_houk}:{命中:m.api_houm,回避:m.api_houk}),
    射程:range(m),航程:m.api_distance,部署成本:m.api_cost},copies:[]}
 }
 const {allowed}=require('../inventory')
 const probes=values(c.$equips).filter(e=>e?.api_type&&([11,22,45].includes(e.api_type[2])||[35,47,68,75,126,166,167].includes(e.api_id)))
 for(const m of values(ships)){
  const master=c.$ships[m.id]
  if(c.$equipShip?.[m.id]?.api_equip_type||c.$shipTypes?.[m.typeId]?.api_equip_type)
   m.compatible=probes.filter(e=>allowed(c,master,e)).map(e=>e.api_id)
 }
 for(const m of values(gear)){
  const ref=reference.gear[m.id]
  const verification=verify(m.id,ref)
  Object.assign(m,{bonuses:bonuses[m.id]||[],verification,zh:ref?.zh,first:ref?.first,history:ref?.history||[],regular:ref?.regular||[],development:ref?.development,develop:verification.develop,quests:ref?.quests||[],routes:ref?.routes||[],grants:[],from:[],usedBy:[]})
 }
 for(const m of values(gear))for(const [branch,r] of m.routes.entries()){
  if(gear[r.target])gear[r.target].from.push({item:m.id,branch})
  r.materials.forEach((parts,i)=>{for(const [id,n] of parts)if(gear[id]&&id!==m.id)gear[id].usedBy.push({item:m.id,branch,stage:r.cost[i][0],count:n})})
 }
 for(const m of values(ships)){
  const ref=reference.ships[m.id]
  if(!ref||ref.slots.length!==m.slots.length)continue
  Object.assign(m,{zh:ref.zh,artist:ref.artist,voice:ref.voice,initial:ref.slots,remodel:ref.remodel})
  Object.assign(m.stats,ref.stats)
  ref.slots.forEach((slot,j)=>{
   if(slot&&gear[slot.item])gear[slot.item].grants.push({ship:m.id,slot:j+1,star:slot.star,remodel:m.remodel})
  })
 }
 if(cache)Object.assign(cache,{refs,album,ships,gear,families,key:null})
 }
 const fleet=new Map(),repair=new Set(values(i.repairs).map(r=>r.api_ship_id))
 for(const f of values(i.fleets))for(const [index,id] of f.api_ship.entries())if(id>0)fleet.set(id,{fleet:f.api_id,position:index+1,mission:f.api_mission?.[1]||0})
 function book(id,owner){
  if(!(id>0))return
  if(owners.has(id))throw Error('装备归属冲突 #'+id)
  owners.set(id,owner)
 }
 for(const a of values(i.ships)){
  const id=a.api_id,m=ships[a.api_ship_id]
  if(!m)throw Error('舰娘主数据不全 #'+a.api_ship_id)
  const slots=a.api_slot.slice(0,a.api_slotnum??m.slots.length)
  slots.forEach((k,j)=>book(k,{unit:id,slot:j+1}))
  book(a.api_slot_ex,{unit:id,slot:'增设'})
  units[id]={id,master:m.id,level:a.api_lv,exp:a.api_exp?.[0],hp:a.api_nowhp,maxHp:a.api_maxhp,morale:a.api_cond,locked:!!a.api_locked,slots,extra:a.api_slot_ex,repair:repair.has(id),...fleet.get(id)}
  units[id].asw=a.api_taisen?.[0]??null
  m.copies.push(id)
 }
 for(const b of values(i.airbase))for(const [j,a] of (b.api_plane_info||[]).entries())book(a.api_slotid,{base:[b.api_area_id,b.api_rid].join('-'),slot:j+1})
 for(const a of values(i.equips)){
  const id=a.api_id,m=gear[a.api_slotitem_id]
  if(!m)throw Error('装备主数据不全 #'+a.api_slotitem_id)
  items[id]={id,master:m.id,locked:!!a.api_locked,stars:a.api_level||0,skill:a.api_alv||0,owner:owners.get(id)||null}
  m.copies.push(id)
 }
 for(const id of owners.keys())if(!items[id])throw Error('等待装备同步 #'+id)
 for(const m of values(ships)){
  m.count=m.copies.length
  m.total=families[m.family].reduce((n,k)=>n+ships[k].copies.length,0)
  m.maxLevel=Math.max(0,...m.copies.map(k=>units[k].level))
 }
 for(const m of values(gear)){
  m.count=m.copies.length
  m.free=m.copies.filter(k=>!items[k].owner).length
  m.locked=m.copies.filter(k=>items[k].locked).length
 }
 return {ships,gear,units,items,families,meta:{version:1,account:i.basic?.api_member_id==null?undefined:String(i.basic.api_member_id),resources:i.resources,fleets:values(i.fleets).map(f=>({id:f.api_id,ships:f.api_ship,mission:f.api_mission})),questCatalog:require('./quests.json'),questState:require('./quest-state')(s),expeditions:require('./expeditions')(s),shop:require('./shop')(s,gear),pinyin:require("./pinyin.json"),stock:stock(i),xp:experience(),album:album.version,reference:reference.date,recipes:reference.wiki,updated:new Date().toISOString()}}
}
function range(m){return ['无','短','中','长','超长','超长+'][m.api_leng]}
module.exports={build}
