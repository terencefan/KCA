'use strict'
const assert=require('node:assert/strict')
const {preview,report,fromIds}=require('./equipment-lock-plan')
const item=(id,type=47,level=9,locked=0)=>({api_id:id,api_slotitem_id:type,api_level:level,api_locked:locked})
const s={
 info:{
  ships:{42:{api_id:42,api_ship_id:7,api_slot:[22,-1,-1],api_slot_ex:23}},
  equips:{20:item(20),21:item(21),22:item(22,47,2),23:item(23,42,0),24:item(24,47,9,1),25:item(25,180,0)},
  airbase:[{api_plane_info:[{api_slotid:25}]}],
  fleets:[{api_ship:[42],api_mission:[1,100]}],repairs:[{api_ship_id:42}]
 },
 const:{$ships:{7:{api_name:'舰娘'}},$equips:{47:{api_id:47,api_name:'三式水中探信儀'},42:{api_id:42,api_name:'応急修理要員'},180:{api_id:180,api_name:'陸攻'}}},
 sortie:{sortieStatus:[false,false,false,false]}
}
const original=JSON.stringify(s)
const input={equipmentLocks:[
 {id:21,type:47,level:9,owner:0,slot:0},
 {id:22,type:47,level:2,owner:42,slot:1},
 {id:23,type:42,level:0,owner:42,slot:'EX'},
 {id:24,type:47,level:9,owner:0,slot:0}
]}
const plan=preview(s,input)
assert.equal(plan.kind,'equipmentLocks')
assert.deepEqual(plan.blocks,[])
assert.deepEqual(plan.input,input)
assert.deepEqual(plan.tasks.map(t=>t.id),[21,22,23])
assert.equal(plan.tasks[0].name,'三式水中探信儀')
assert.match(plan.rows[2],/增设/)
assert.match(plan.rows[3],/已锁/)
assert.equal(preview(s,plan.input).stamp,plan.stamp)
assert.deepEqual(report(s,plan).map(t=>t.level),['warn','warn','warn','ok'])
assert.deepEqual(fromIds(s,[21,22,23,24]),input)
const detach=preview(s,{...input,detachForLocks:true})
const keep=preview(s,{...input,detachForLocks:false})
assert.equal(detach.input.detachForLocks,true)
assert.equal(keep.input.detachForLocks,false)
assert.notEqual(detach.stamp,keep.stamp)
assert.notEqual(detach.stamp,plan.stamp)
assert.deepEqual(detach.rows.map(x=>x.startsWith('卸下后上锁')),[false,true,true,false])
assert.deepEqual(keep.rows,plan.rows)
for(const value of [1,'true',null,undefined,[]])assert.throws(()=>preview(s,{...input,detachForLocks:value}))
const stored=structuredClone(s)
stored.info.ships[42].api_slot[0]=-1
stored.info.ships[42].api_slot_ex=-1
assert.equal(preview(stored,detach.input).blocks.length,2)
stored.info.equips[22].api_locked=1
stored.info.equips[23].api_locked=1
const after=preview(stored,detach.input)
assert.deepEqual(after.blocks,[])
assert.deepEqual(after.tasks.map(t=>t.id),[21])
assert.deepEqual(report(stored,detach).map(r=>r.level),['warn','ok','ok','ok'])
assert.match(report(stored,detach)[1].text,/仓库/)
assert.equal(preview(stored,input).blocks.length,2)
assert.equal(preview(stored,keep.input).blocks.length,2)
for(const edit of [
 i=>i.ships[42].api_slot[1]=22,
 i=>i.ships[42].api_slot[0]=24,
 i=>i.ships[43]={api_id:43,api_ship_id:7,api_slot:[22],api_slot_ex:-1},
 i=>i.airbase[0].api_plane_info.push({api_slotid:22}),
 i=>i.equips[22].api_level=3
]){
 const x=structuredClone(stored)
 edit(x.info)
 assert.ok(report(x,detach).some(r=>r.level==='error'))
}
for(const ids of [[25],[90],[0],[-1],['21'],[],[20,20]])assert.throws(()=>fromIds(s,ids))
const target=input.equipmentLocks[0]
for(const x of [{id:'21'},{type:null},{slot:'EX'},{owner:42},{level:-1},{level:11},{unlock:true}]){
 assert.throws(()=>preview(s,{equipmentLocks:[{...target,...x}]}))
}
for(const input of [{equipmentLocks:[]},{equipmentLocks:[target,target]},{equipmentLocks:[target],op:'unlock'}]){
 assert.throws(()=>preview(s,input))
}
for(const edit of [
 i=>delete i.equips[21],
 i=>i.equips[21].api_id=20,
 i=>i.equips[21].api_slotitem_id=42,
 i=>i.equips[21].api_level=8,
 i=>delete i.equips[21].api_locked,
 i=>i.equips[21].api_locked=2,
 i=>i.airbase[0].api_plane_info.push({api_slotid:21}),
 i=>i.ships[42].api_slot[1]=21,
 i=>i.ships[42].api_slot[1]=22,
 i=>i.ships[42].api_slot.reverse(),
 i=>i.ships[42].api_slot_ex=-1
]){
 const x=structuredClone(s)
 edit(x.info)
 const p=preview(x,input)
 assert.ok(p.blocks.length)
 assert.notEqual(p.stamp,plan.stamp)
 assert.ok(report(x,plan).some(t=>t.level==='error'))
}
for(const edit of [i=>delete i.airbase,i=>delete i.ships[42].api_slot_ex,i=>delete i.airbase[0].api_plane_info]){
 const x=structuredClone(s)
 edit(x.info)
 assert.throws(()=>preview(x,input))
}
const fresh=structuredClone(s)
fresh.info.equips[20].api_locked=1
assert.notEqual(preview(fresh,input).stamp,plan.stamp)
for(const t of plan.tasks)fresh.info.equips[t.id].api_locked=1
assert.deepEqual(preview(fresh,input).tasks,[])
assert.ok(report(fresh,plan).every(t=>t.level==='ok'))
fresh.sortie.sortieStatus[0]=true
assert.ok(preview(fresh,input).blocks.length)
assert.equal(JSON.stringify(s),original)
console.log('equipment lock preview and verification passed')
{
 const z=JSON.parse(original)
 z.info.fleets[0].api_mission=[0,0]
 z.info.equips[30]=item(30,10,0,1)
 z.const.$equips[10]={api_id:10,api_name:'12.7cm連装高角砲'}
 const a={...fromIds(z,[30]),unlockForQuest:1155}
 assert.throws(()=>preview(z,a))
 z.info.quests={activeQuests:{1155:{detail:{api_state:2}}}}
 assert.throws(()=>preview(z,{...a,detachForLocks:true}))
 assert.throws(()=>preview(z,{...a,unlockForQuest:1154}))
 assert.throws(()=>preview(z,{...a,equipmentLocks:input.equipmentLocks}))
 const p=preview(z,a)
 assert.equal(p.tasks.length,1)
 const guard=require('./equipment-lock').guardFor(()=>z,p)
 assert.throws(()=>guard.begin(24))
 guard.begin(30)
 z.info.equips[30].api_locked=0
 guard.finish(30)
 assert.equal(preview(z,a).tasks.length,0)
 assert.throws(()=>guard.begin(30))
}
{
 const z=JSON.parse(original)
 z.info.quests={activeQuests:{1131:{detail:{api_state:2}},1152:{detail:{api_state:2}}}}
 z.info.equips[31]=item(31,42,0,1)
 z.info.equips[32]=item(32,45,4,1)
 z.info.equips[33]=item(33,45,5,1)
 z.const.$equips[45]={api_id:45,api_name:'三式爆雷投射機'}
 const testPlan=(unlockForQuest,ids)=>preview(z,{...fromIds(z,ids),unlockForQuest})
 assert.equal(testPlan(1131,[31]).tasks.length,1)
 assert.equal(testPlan(1152,[32]).tasks.length,1)
 assert.throws(()=>testPlan(1131,[32]))
 assert.throws(()=>testPlan(1152,[31]))
 assert.throws(()=>testPlan(1152,[33]))
 assert.throws(()=>testPlan(1131,[23]))
}
{
 const z=JSON.parse(original)
 z.info.quests={activeQuests:{1153:{detail:{api_state:2}}}}
 z.const.$equips[45]={api_id:45,api_name:'三式爆雷投射機'}
 ;[4,0,1,5,1].forEach((lv,i)=>{z.info.equips[40+i]=item(40+i,45,lv,1)})
 const prepare=ids=>preview(z,{...fromIds(z,ids),unlockForQuest:1153})
 assert.equal(prepare([40,41,42]).tasks.length,3)
 assert.throws(()=>prepare([43]))
 assert.throws(()=>prepare([42,44]))
 assert.throws(()=>prepare([23]))
}
