'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {preview}=require('./engine')
const {verify}=require('./config')

const ex={id:389,extra:true,item:14192},input={sortie:[ex]}
function fixture(){
 const ship=id=>({api_id:id,api_ship_id:id,api_slotnum:4,api_slot:[-1,-1,-1,-1,-1],api_slot_ex:-1,api_locked:1,api_lv:143})
 const gun=id=>({api_id:id,api_slotitem_id:131,api_level:0})
 return {
  info:{ships:{389:ship(389),400:ship(400)},fleets:[{api_ship:[389],api_mission:[0]}],repairs:[],airbase:{},equips:{14192:gun(14192),15077:gun(15077)}},
  sortie:{combinedFlag:0,sortieStatus:[false]},
  const:{$ships:{389:{api_name:'翔鶴改二甲',api_id:389,api_stype:18},400:{api_name:'他艦',api_id:400,api_stype:18}},
   $equips:{131:{api_name:'25mm三連装機銃 集中配備',api_id:131,api_type:[0,0,21]}},
   $shipTypes:{18:{api_equip_type:{21:1}}},$exslotEquips:[21]}
 }
}
test('出击配装可同时指定普通槽和已开空增设，增设在 POI 有效普通槽之后',()=>{
 const s=fixture(),a=s.info.ships[389]
 const p=preview(s,{sortie:[{id:389,slot:4,item:15077},ex]})
 assert.deepEqual(p.blocks,[])
 assert.deepEqual(p.allocations,[[389,3,15077],[389,4,14192]])
 assert.equal(p.tasks[1].extra,true)
 assert.match(p.tasks[1].title,/增设槽/)
 const pair=id=>[s.info.equips[id],s.const.$equips[131]]
 const row=[,,,pair(15077),pair(14192)]
 const view=()=>({ids:[389],slots:[row]})
 a.api_slot[3]=15077
 assert.equal(verify(s,p,view)[0].level,'error')
 a.api_slot_ex=14192
 assert.equal(verify(s,p,view)[0].level,'ok')
 assert.equal(preview(s,p.input).tasks.length,0)
 row[4]=pair(15077)
 assert.match(verify(s,p,view)[1].text,/增设槽/)
 row[4]=pair(14192)
 s.info.ships[400].api_slot[0]=14192
 assert.equal(verify(s,p,view)[0].level,'error')
})
test('仅显式增设槽请求可补空位，不开槽、不覆盖、不接受冲突计划',()=>{
 const s=fixture(),a=s.info.ships[389]
 for(const change of [{slot:1},{extra:'true'},{extra:false},{extra:false,slot:5},{item:0}]){
  assert.throws(()=>preview(s,{sortie:[{...ex,...change}]}))
 }
 assert.throws(()=>preview(s,{sortie:[ex,{...ex,item:15077}]}),/重复/)
 assert.throws(()=>preview(s,{sortie:[ex,{id:389,slot:4,item:14192}]}),/重复/)
 for(const old of [0,undefined,15077]){
  a.api_slot_ex=old
  assert.throws(()=>preview(s,input),/增设槽/)
 }
})
test('增设槽复用舰船安全检查与增设适配限制',()=>{
 const s=fixture()
 for(const mutate of [
  z=>z.info.ships[389].api_locked=0,
  z=>z.info.repairs.push({api_ship_id:389}),
  z=>z.info.fleets[0].api_mission[0]=1,
  z=>z.sortie.sortieStatus[0]=true,
  z=>z.sortie.combinedFlag=1,
  z=>z.const.$shipTypes[18].api_equip_type[21]=0,
  z=>z.const.$exslotEquips=[],
  z=>z.const.$exslotEquipLimits={389:[21]},
  z=>z.info.airbase={1:{api_plane_info:[{api_slotid:14192}]}},
  z=>z.info.ships[400].api_slot_ex=14192,
  z=>delete z.info.equips[14192]
 ]){
  const z=structuredClone(s)
  mutate(z)
  assert.throws(()=>preview(z,input),undefined,String(mutate))
 }
})
test('增设可从待命舰普通槽借装，来源变化时更新预演签名',()=>{
 const s=fixture(),initial=preview(s,input)
 s.info.ships[400].api_slot[0]=14192
 const borrowed=preview(s,input)
 assert.notEqual(initial.stamp,borrowed.stamp)
 assert.equal(borrowed.tasks[0].donor,400)
 s.info.fleets.push({api_ship:[400]})
 assert.throws(()=>preview(s,input),/来源/)
})
