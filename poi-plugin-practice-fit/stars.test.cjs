const assert=require('node:assert/strict')
const {upgrades}=require('./stars')
const ships={1:{api_ship_id:1,api_slot:[11,12],api_slotnum:2,api_locked:1},2:{api_ship_id:2,api_slot:[21,22],api_lv:30}}
const equips={}
for(const id of [11,12,21,22])equips[id]={api_id:id,api_slotitem_id:267,api_level:id>20?1:0}
const s={info:{ships,equips,repairs:[],fleets:[{api_ship:[1]}]},const:{$ships:{1:{api_name:'島風',api_stype:2},2:{api_name:'長波'}},$shipTypes:{2:{api_equip_type:{1:1}}},$equips:{267:{api_type:[0,0,1]}}}}
const run=()=>upgrades(s,[1],[],{busy:new Map([[11,1],[12,1],[21,2],[22,2]])})
assert.deepEqual(run().map(x=>x.item),[21,22])
s.info.repairs=[{api_ship_id:2}]
assert.equal(run().length,2)
s.info.repairs=[{api_ship_id:1}]
assert.equal(run().length,0)
s.info.repairs=[]
s.info.fleets.push({api_ship:[2]})
assert.equal(run().length,0)
s.info.fleets.pop()
equips[11].api_alv=7
assert.equal(run().length,1)
equips[12].api_level=1
assert.equal(run().length,0)
console.log('star checks passed')
