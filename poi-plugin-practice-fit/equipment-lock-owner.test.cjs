'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const D=require('./driver')
const {target,position,select,confirmCard,matches,step,foreign}=require('./equipment-lock-owner')
function roster(){
 const ships={},$ships={}
 for(let i=1;i<=27;i++){
  ships[i]={api_id:i,api_ship_id:i,api_lv:i+20,api_locked:1}
  $ships[i]={api_name:'舰娘'+i,api_stype:2}
 }
 const fleets=[[22,21],[20],[19],[18,17]].map(api_ship=>({api_ship,api_mission:[0,0,0]}))
 return {info:{ships,fleets,repairs:[]},const:{$ships}}
}
test('改装舰娘的锁定、同名同级、在途与入渠检查',()=>{
 const s=roster()
 assert.equal(target(s,17).fleet,4)
 assert.equal(target(s,17).k,1)
 assert.equal(target(s,27).fleet,0)
 s.info.ships[27].api_locked=0
 assert.throws(()=>target(s,27),/未锁定/)
 s.info.ships[26].api_ship_id=25
 s.info.ships[26].api_lv=s.info.ships[25].api_lv
 assert.throws(()=>target(s,25),/同名同级/)
 s.info.fleets[3].api_mission[0]=1
 assert.throws(()=>target(s,17),/远征/)
 s.info.repairs.push({api_ship_id:16})
 assert.throws(()=>target(s,16),/入渠/)
})
test('按 POI 改装顺序排除已编成舰，只在可见页码内直接选页',()=>{
 const s=roster(),G={buildRemodelList:entries=>entries}
 assert.deepEqual(position(s,27,G),{page:3,row:0,pages:3})
 assert.deepEqual(position(s,23,G),{page:2,row:6,pages:3})
 assert.throws(()=>position(s,20,G))
 assert.equal(step({n:5,idx:1},5),null)
 assert.equal(step({n:5,idx:1},4),151)
 assert.equal(step({n:4,idx:0},6),223)
 assert.equal(step({n:4,idx:0},8),253)
 assert.equal(step({n:5,idx:1},3),125)
})
test('复核要求正确舰名及等级，西文短标签必须能唯一指向目标',async()=>{
 const s=roster()
 s.const.$ships[10].api_name='Samuel B.Roberts改'
 const t=target(s,10)
 assert.equal(matches(t,'Samuel'),true)
 assert.equal(matches(t,'Samue'),false)
 assert.equal(matches({...t,peers:[...t.peers,'SamuelB.Roberts']},'Samuel'),false)
 assert.equal(await confirmCard({},t,async(f,x)=>x===440?'30':'Samuel B.Roberts改'),true)
 assert.equal(await confirmCard({},t,async(f,x)=>x===440?'31':'Samuel B.Roberts改'),false)
 assert.equal(await confirmCard({},t,async(f,x)=>x===440?'30':'别舰'),false)
})
test('从「他」切回编成内舰，不更换编成，重复选择不再点击',async ctx=>{
 const s=roster(),saved=JSON.stringify(s)
 let deck=5,k=0
 const clicks=[]
 ctx.mock.method(D,'match',(_,tag)=>tag==='home')
 ctx.mock.method(D,'selectedFleet',(_,n)=>deck===n)
 ctx.mock.method(D,'selectedShip',(_,n)=>k===n)
 ctx.mock.method(D,'maybe',async(f,x)=>x===440?'41':'舰娘21')
 const io={
  see:async()=>({}),
  async click(rect,valid,delay,arrived){
   assert.ok(await valid({}))
   clicks.push(rect[0])
   if(rect[1]===105)deck=1
   else k=1
   assert.ok(await arrived({}))
   return {}
  }
 }
 await select(io,()=>s,21)
 await select(io,()=>s,21)
 assert.deepEqual(clicks,[132,210])
 assert.equal(JSON.stringify(s),saved)
})
test('不支持的西里尔文字需独立确认行、等级、舰种和能区分同级舰的装备',async()=>{
 const s=roster()
 s.const.$ships[10].api_name='Ташкент改'
 s.const.$ships[11].api_name='金剛改二丙'
 s.const.$ships[11].api_stype=8
 s.info.ships[10].api_lv=s.info.ships[11].api_lv=121
 s.info.ships[10].api_slot=[-1,-1,-1,100]
 s.info.ships[11].api_slot=[-1,-1,-1,110]
 s.info.equips={100:{api_slotitem_id:74},110:{api_slotitem_id:36}}
 s.const.$equips={74:{api_name:'探照灯'}}
 const t=target(s,10)
 const src={'235,177':'Lv121','110,176':'駆逐艦','342,238':'探照灯'}
 const run=(row=2)=>foreign({},t,s,{row},async(f,x,y)=>src[x+','+y]||'')
 assert.equal(await run(),true)
 assert.equal(await run(3),false)
 src['110,176']='軽巡'
 assert.equal(await run(),false)
 src['110,176']='駆逐艦'
 src['342,238']='三式弾'
 assert.equal(await run(),false)
 src['342,238']='探照灯'
 s.info.equips[110].api_slotitem_id=74
 assert.equal(await run(),false)
})
