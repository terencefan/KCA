const {plan,snapshot}=require('./config'),assert=require('node:assert/strict')
const s={info:{fleets:[],ships:{},repairs:[],equips:{},airbase:[{api_plane_info:[{api_slotid:3}]}]},const:{$ships:{1:{api_id:1,api_name:'A',api_stype:2}},$shipTypes:{2:{api_equip_type:{1:1}}},$equips:{5:{api_id:5,api_type:[0,0,1],api_name:'X'},6:{api_id:6,api_type:[0,0,3],api_name:'Y'}}}}
for(let k=1;k<=4;k++){
 s.info.fleets.push({api_ship:[k],api_mission:[0]})
 s.info.ships[k]={api_ship_id:1,api_id:k,api_locked:1,api_slotnum:3,api_slot:[-1,-1,-1],api_slot_ex:k===3?4:-1}
 s.info.equips[k]={api_id:k,api_slotitem_id:5,api_level:k===1?4:0}
}
const r=(fleet,value)=>({fleet,position:1,ship:'A',slots:[value]})
const test=[r(1,'X'),r(2,'X★4')]
const p=plan(s,test)
assert.deepEqual(p.tasks.map(t=>t.level),[0,4])
assert.equal(p.blocks.length,0)
assert.equal(plan(s,[...test,r(4,'X')]).blocks.length,1)
assert(plan(s,[r(1,'Y')]).blocks.length)
assert.throws(()=>plan(s,[r(1,'X'),r(1,'X')]))
s.info.fleets[1].api_mission[0]=1
assert.throws(()=>plan(s,test))
s.info.fleets[1].api_mission[0]=0
s.info.ships[3].api_slot_ex=2
assert.notEqual(plan(s,test).stamp,p.stamp)
console.log('dry run tests passed')
