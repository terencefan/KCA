const assert=require('node:assert/strict')
const {modes,names}=require('./expedition-presets')
const {preview}=require('./engine')
const fill=require('./expedition-fill')
const E=require('./expedition')
const seats=ids=>({api_ship:ids.concat(Array(6-ids.length).fill(-1)),api_mission:[0,0,0]})
const fleets=[seats([]),seats([597,9991,16411,16365]),seats([137,13847,24461,2,69]),seats(modes.online.ships[2])]
const s={info:{fleets,ships:{},repairs:[],equips:{},airbase:{}},sortie:{combinedFlag:0,sortieStatus:[false]},const:{$ships:{},$missions:{},$equips:{},$exslotEquips:[21],$shipTypes:{}}}
let next=1
function item(type){
 const id=next++
 s.info.equips[id]={api_id:id,api_slotitem_id:type,api_locked:0,api_level:0}
 return id
}
for(const [type,k] of [[75,30],[37,21],[68,24],[193,24],[3,1]])s.const.$equips[type]={api_id:type,api_name:'item'+type,api_type:[0,0,k]}
for(const [key,name] of Object.entries({...names,16411:'大東改',16365:'日振改'})){
 const id=+key,type=[597,137,37].includes(id)?3:[16255,14824].includes(id)?16:id===24461?22:2
 s.const.$ships[id]={api_id:id,api_name:name,api_stype:type,api_fuel_max:15,api_bull_max:15}
 s.const.$shipTypes[type]={api_equip_type:{30:1,21:1}}
 const gear=id===597?[193,68,68]:[2,69,13,93].includes(id)?[68,68,75]:type===2?[75,75,3]:[]
 s.info.ships[id]={api_id:id,api_ship_id:id,api_lv:id===13847?52:90,api_locked:1,api_cond:49,api_slotnum:3,api_slot:[...gear.map(item),...Array(5-gear.length).fill(-1)],api_slot_ex:id===597?-1:0,api_nowhp:20,api_maxhp:20,api_fuel:15,api_bull:15}
}
for(let n=0;n<3;n++)item(75)
for(let n=0;n<24;n++)item(37)
for(const [id,r] of Object.entries(E.routes))s.const.$missions[id]={api_name:'m'+id,api_time:30,api_maparea_id:r[4]}
const plan=(x,key,dispatch=false)=>preview(x,{expeditionMode:key,dispatch})
function apply(x,p){
 const f=structuredClone(x)
 for(const change of p.changes){
  const fleet=f.info.fleets[change.n-1]
  for(const task of change.tasks){
   const updated=require('./formation').prepare(f,change.input)
   assert.deepEqual(updated.tasks[0].expected,task.expected)
   fleet.api_ship=task.expected
  }
 }
 assert.equal(fill.refresh(f,{targets:p.targets}).stamp,p.fillStamp)
 const out=fill.projected(f,p.fit.tasks)
 fill.verify(out,{...p.fit,input:{targets:p.targets}})
 return out
}
const saved=JSON.stringify(s)
{
 const copy=structuredClone(s)
 copy.const.$shipTypes[2].api_equip_type[24]=1
 copy.info.ships[2].api_slot[2]=-1
 for(const e of Object.values(copy.info.equips))if(e.api_slotitem_id===75)e.api_locked=1
 for(const id of [900,901])copy.info.equips[id]={api_id:id,api_slotitem_id:68,api_locked:1,api_level:0}
 const target=[{n:3,ids:[2,69]}]
 assert.equal(fill.plan(copy,target).tasks[0].type,37)
 copy.info.ships[2].api_slot[1]=-1
 assert.deepEqual(fill.plan(copy,target).tasks.map(t=>t.type),[68,37])
}
for(const a of Object.keys(modes)){
 const p=plan(s,a,true)
 assert.deepEqual(p.blocks,[])
 assert.equal(p.fit.tasks.filter(t=>t.type===75).length,3)
 assert.equal(p.fit.tasks.filter(t=>t.extra).length,1)
 assert.equal(p.fit.tasks.find(t=>t.extra).type,37)
 assert.equal(new Set(p.fit.tasks.map(x=>x.item)).size,p.fit.tasks.length)
 const x=apply(s,p)
 assert.equal(plan(x,a).tasks.length,0)
 for(const b of Object.keys(modes)){
  const q=plan(x,b,true)
  assert.deepEqual(q.blocks,[])
  assert.equal(q.changes.reduce((n,c)=>n+c.tasks.length,0),a===b?0:[a,b].includes('online')?4:2)
  assert.equal(q.changes.some(c=>c.n===4),false)
  const y=apply(x,q)
  assert.equal(plan(y,b).tasks.length,0)
  assert.deepEqual(y.info.fleets[0],s.info.fleets[0])
 }
}
assert.equal(JSON.stringify(s),saved)
assert.deepEqual(modes.online.routes,[2,3,6])
assert.deepEqual(modes.away.routes,[38,21,37])
assert.deepEqual(modes.work.routes,[36,24,37])
// Different copies may sail in different fleets. Two members of one
// remodel chain in the same target must block preparation and dispatch.
const conflict=structuredClone(s)
conflict.const.$ships[9991].api_aftershipid='12'
const rejected=plan(conflict,'online',true)
assert.match(rejected.blocks.join(' '),/同名舰冲突.*9991.*12/)
conflict.info.fleets[1]=seats(modes.online.ships[0])
assert.match(E.preview(conflict,{expeditions:{2:2}}).blocks.join(' '),/同名舰冲突/)
const busy=structuredClone(s)
busy.info.fleets[1].api_mission=[1,2,Date.now()+1800000]
const skip=plan(busy,'work',true)
assert.deepEqual(skip.skipped,[2])
assert(!skip.fit.tasks.some(t=>t.fleet===2))
const low=structuredClone(s)
for(const e of Object.values(low.info.equips))e.api_locked=1
assert.ok(plan(low,'work').blocks.length)
const bad=structuredClone(s)
bad.info.ships[37].api_lv=1
assert.ok(plan(bad,'away',true).blocks.length)
bad.info.ships[37].api_lv=99
bad.info.ships[9991].api_slot=bad.info.ships[9991].api_slot.map(()=>item(3))
assert.ok(E.requirements(bad,38,modes.away.ships[0].map(id=>bad.info.ships[id]))==='')
assert.throws(()=>fill.extraRect(new Uint8Array(720*432)))
console.log('9 transitions, exact IDs, fill, priority, busy, validation, idempotence passed')
