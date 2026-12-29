'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const {preview}=require('./engine')

const deck=(...ids)=>({api_ship:ids.concat(Array(6-ids.length).fill(-1)),api_mission:[0]})
function fixture(...ids){
 const ships={},$ships={}
 function add(id,master,name,type,lv,after=0,minutes=0){
  $ships[master]={api_name:name,api_stype:type,api_aftershipid:String(after)}
  ships[id]={api_id:id,api_ship_id:master,api_lv:lv,api_locked:1,api_slot:[],
   api_nowhp:minutes?80:100,api_maxhp:100,api_ndock_time:minutes*60000}
 }
 add(1,187,'明石改',19,40)
 add(2,78,'金剛改',8,75)
 add(3,145,'時雨改二',2,98)
 add(4,177,'Prinz Eugen改',5,80)
 add(5,177,'Prinz Eugen改',5,128)
 add(6,421,'秋津洲',16,30)
 add(7,131,'大和',9,52,136)
 add(8,136,'大和改',9,95)
 add(9,631,'U-511改',13,66,436)
 add(10,436,'呂500',13,91)
 add(16865,288,'翔鶴改',11,82,461,361)
 add(389,466,'翔鶴改二甲',18,143,461,147)
 $ships[461]={api_name:'翔鶴改二',api_aftershipid:'466'}
 return {info:{ships,equips:{},repairs:[],fleets:[deck(...ids),deck()]},const:{$ships}}
}

function blocked(s,input,reason=/同名舰冲突/){
 const p=preview(s,input)
 assert.match(p.blocks.join(' '),reason)
 assert.deepEqual(p.tasks,[])
}
function replay(s,input,target){
 const fleet=s.info.fleets[(input.fleet??1)-1],p=preview(s,input)
 assert.deepEqual(p.blocks,[])
 assert.deepEqual(p.after,deck(...target).api_ship)
 for(const t of p.tasks){
  const fresh=preview(s,input)
  assert.deepEqual(fresh.blocks,[])
  assert.deepEqual(fresh.after,p.after)
  assert.deepEqual(fresh.tasks[0],t)
  const next=fleet.api_ship.slice()
  if(t.remove){
   assert.equal(t.k,next.findLastIndex(id=>id>0))
   assert.equal(next[t.k],t.id)
   next[t.k]=-1
  }else{
   assert.equal(t.from,next.indexOf(t.id))
   if(t.from>=0)next[t.from]=next[t.k]
   next[t.k]=t.id
  }
  for(const [a,b] of [[16865,389],[4,5],[7,8],[9,10]])
   assert.ok(!next.includes(a)||!next.includes(b),'临时重复 '+next)
  assert.deepEqual(next,t.expected)
  fleet.api_ship=next
 }
 assert.deepEqual(fleet.api_ship,p.after)
 assert.deepEqual(preview(s,input).tasks,[])
 return p.tasks
}

test('明石先移走末位翔鹤改二甲，再编入维修时间更长的翔鹤改',()=>{
 const s=fixture(1,3,389)
 const tasks=replay(s,{akashi:true},[1,16865])
 assert.equal(tasks[0].id,389)
 assert.ok(tasks[0].remove)
})
test('明石满编时由其他伤舰替换六号位副本，再换二号位',()=>{
 const s=fixture(1,9,2,3,4,389)
 for(const id of [2,3,4,6]){
  s.info.ships[1].api_slot.push(id)
  s.info.equips[id]={api_slotitem_id:86}
  Object.assign(s.info.ships[id],{api_nowhp:80,api_ndock_time:(10-id)*60000})
 }
 const tasks=replay(s,{akashi:true},[1,16865,2,3,4,6])
 assert.deepEqual(tasks.map(t=>t.k),[5,1])
})
test('出击保留 null 舰位，先解除可逆改造冲突再填空位',()=>{
 const s=fixture(2,389)
 const tasks=replay(s,{practice:false,formation:[null,3,16865]},[2,3,16865])
 assert.ok(tasks.every(t=>t.expected[0]===2))
})
test('演习两对副本互换目标位，闭环中每步均可执行',()=>{
 const tasks=replay(fixture(7,4),{practice:true,formation:[5,8]},[5,8])
 assert.ok(tasks.some(t=>t.from>=0))
})
test('远征缩编先处理队尾，其他舰队可保留同一改造链的不同实例',()=>{
 const s=fixture(7)
 s.info.fleets[1]=deck(3,6,4)
 replay(s,{fleet:2,practice:false,formation:[5,8],trim:true},[5,8])
 assert.deepEqual(s.info.fleets[0],deck(7))
})
test('出击、演习任务和预设拒绝最终阵容中的可逆改造、异名改造及同名副本',()=>{
 const s=fixture(389,2)
 blocked(s,{formation:[null,16865],practice:false},/389.*16865/)
 blocked(s,{formation:[9,10],practice:'task'})
 blocked(s,{formation:[2,4,5],practice:true})
 s.info.presets={api_deck:[{...deck(2,7,8),api_name:'演習',api_preset_no:1}]}
 blocked(s,{preset:'演習'})
})
test('目标阵容没有冲突时仍保留同名同级识别保护',()=>{
 const s=fixture(2)
 s.info.ships[5].api_lv=s.info.ships[4].api_lv
 blocked(s,{formation:[4]},/同名同级/)
})
