'use strict'
const assert=require('node:assert/strict')
const {isOpen,orderOwners,removed,guardFor,position,removeTarget,extraRemove}=require('./equipment-lock')
const {preview}=require('./equipment-lock-plan')
const icons=require('./equipment-lock-icons.json')
const f=new Uint8Array(720*432),y=157
assert(!isOpen(f,y))
for(const [idx,template] of icons.entries()){
 const b=Buffer.from(template,'base64')
 for(let j=0;j<21;j++)f.set(b.slice(j*20,j*20+20),(y-10+j)*720+698)
 assert.equal(isOpen(f,y),idx!==1)
}
const a={api_slot:[34,35,36,-1,-1],api_slot_ex:22}
assert.equal(removed(a,{...a,api_slot:[34,36,-1,-1,-1]},{slot:2,id:35}),true)
assert.equal(removed(a,{...a,api_slot:[35,36,-1,-1,-1]},{slot:2,id:35}),false)
assert.equal(removed(a,{...a,api_slot_ex:-1},{slot:'EX',id:22}),true)
assert.equal(removed(a,{...a,api_slot_ex:-1,api_slot:[34,36,-1,-1,-1]},{slot:'EX',id:22}),false)
const items=[31,32,33,34,35,36].map(api_id=>({api_id,api_level:0,api_locked:api_id===33?1:0,api_slotitem_id:86}))
const s={info:{equips:Object.fromEntries(items.map(e=>[e.api_id,e])),ships:{7:{...a,api_slot_ex:0,api_id:7,api_ship_id:6}},
 airbase:[],fleets:[{api_mission:[0],api_ship:[]}]},const:{$ships:{6:{api_name:'明石改'}},$equips:{86:{api_id:86,api_name:'艦艇修理施設'}}}}
const input={equipmentLocks:[31,32,33].map(id=>({id,type:86,level:0,owner:0,slot:0}))}
const p=preview(s,input)
let current=structuredClone(s)
const g=guardFor(()=>current,p)
assert.throws(()=>g.begin(33))
assert.throws(()=>g.begin(36))
g.begin(31)
assert.throws(()=>g.finish(31))
current.info.equips[32].api_locked=1
assert.throws(()=>g.guard(current))
current.info.equips[32].api_locked=0
current.info.equips[31].api_locked=1
g.finish(31)
assert.throws(()=>g.begin(31))
assert.throws(()=>guardFor(()=>current,p))
assert.deepEqual(position(items.map(equip=>({equip})),input.equipmentLocks[1]),{page:1,row:1})
assert.deepEqual(orderOwners(s,[1,2,'EX'].map(slot=>({slot,owner:7})),()=>({page:1,row:1})).map(t=>t.slot),['EX',2,1])
f.rgb=new Uint8Array(720*432*4)
assert.equal(removeTarget(f,494,162),false)
for(let j=-4;j<=4;j++)for(const x of [494+j,494-j])f.rgb.set([1,140,140,255],((162+j)*720+x)*4)
assert.equal(removeTarget(f,494,162),true)
assert.throws(()=>extraRemove(f))
for(let j=-4;j<=4;j++)for(const x of [701+j,701-j])f.rgb.set([1,140,140,255],((288+j)*720+x)*4)
assert.deepEqual(extraRemove(f),[701,288])
console.log('equipment lock guard, icon, removal and ordering tests passed')
