const assert=require('node:assert/strict')
const {preview}=require('./actions')
const ship=(api_id,item)=>({api_id,api_slot:[item],api_slotnum:1,api_locked:1,api_ship_id:api_id,api_lv:90})
const s={info:{ships:{1:ship(1,-1),2:ship(2,9)},fleets:[{api_ship:[1],api_mission:[0]}],repairs:[],equips:{9:{api_id:9,api_slotitem_id:30,api_level:4}},airbase:{}},const:{$ships:{1:{api_name:'A',api_stype:2},2:{api_name:'B'}},$equips:{30:{api_name:'Radar',api_type:[0,0,12]}},$shipTypes:{2:{api_equip_type:{12:1}}}}}
const t={id:1,slot:1,item:9},p={sortie:[t]}
const {uniqueDonor}=require('./sortie')
const {weaponText,uniquePrefix}=require('./sortie')
assert.equal(weaponText('20.3cm(2号)连装砲'),'20.3cm(2号)連装砲')
assert.notEqual(weaponText('5inch单装砲Mk.30改'),'5inch単装砲Mk.30')
const st={info:{ships:{1:ship(1,-1)}},const:{$ships:{1:{api_name:'Johnston改'}}}}
assert.ok(uniquePrefix(st,1,'Johnston','(Lv.90)'))
assert.ok(!uniquePrefix(st,1,'Johnston','(Lv.91)'))
st.info.ships[2]={...ship(2,-1),api_ship_id:1}
assert.ok(!uniquePrefix(st,1,'Johnston','(Lv.90)'))
const candidate={from:'B',type:30,level:4,donor:2,item:9}
s.info.ships[3]={...ship(3,-1),api_ship_id:2,api_lv:52}
assert.ok(uniqueDonor(s,candidate))
s.info.equips[10]={api_id:10,api_slotitem_id:30,api_level:4}
s.info.ships[3].api_slot=[10]
assert.ok(!uniqueDonor(s,candidate))
delete s.info.ships[3]
delete s.info.equips[10]
s.info.repairs=[{api_ship_id:1}]
assert.throws(()=>preview(s,p),/入渠/)
s.info.repairs=[{api_ship_id:2}]
assert.equal(preview(s,p).tasks[0].donor,2)
s.info.repairs=[]
assert.equal(preview(s,p).tasks[0].donor,2)
assert.throws(()=>preview(s,{sortie:[t,t]}))
s.info.fleets.push({api_ship:[2]})
assert.throws(()=>preview(s,p))
s.info.fleets.pop()
s.info.ships[2].api_slot=[-1]
assert.equal(preview(s,p).tasks[0].donor,0)
s.info.ships[1].api_slot=[9]
assert.equal(preview(s,p).tasks.length,0)
console.log('sortie tests passed')
const {smallGunList}=require('./sortie')
assert.ok(smallGunList('12.7cm連装砲C型改'))
assert.ok(smallGunList('10cm連装高角砲+高'))
assert.ok(!smallGunList('22号対水上電探'))
assert.ok(!smallGunList('20.3cm連装砲'))

assert.equal(weaponText('33号对水上電探'),'33号対水上電探')
