'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const D=require('./driver'),A=require('./actions'),F=require('./formation'),S=require('./supply')
const {select}=require('./formation-navigation')
const s={info:{ships:{4:{api_id:4,api_lv:121,api_ship_id:2}}},const:{$ships:{2:{api_stype:2}}}}
const t={id:4,name:'Ташкент改',type:2,lv:121}
test('列表及确认窗重读混合字母，不能仅凭四个字母、等级或同级重复舰通过',async()=>{
 const widths=[]
 const read=async(_,x,y,w,h,confidence)=>{
  if(x===673||x===499)return '121'
  widths.push(w)
  return confidence<=.4&&w===103?'Τawκe':w===108?'Tawκe':'Tawκ'
 }
 assert.equal(await F.find({},t,0,read,s),145)
 widths.length=0
 assert.equal((await F.readCard(s,t,{},false,read)).ok,true)
 assert.deepEqual(widths,[103,95,100,108])
 for(const [title,lv] of [['Tawκ','121'],['金剛改二丙','121'],['Τawκe','120'],['','121']]){
  assert.equal((await F.readCard(s,t,{},false,async(_,x)=>x===673?lv:title)).ok,false)
 }
 const dup={...s,info:{ships:{...s.info.ships,7:{...s.info.ships[4],api_id:7}}}}
 assert.equal((await F.readCard(dup,t,{},false,read)).ok,false)
})
for(const n of [1,2,3,4])test('补给与编成页签相似时先回港，再选择第'+n+'队',async ctx=>{
 const calls=[]
 let frame={page:'supply',tab:1}
 ctx.mock.method(D,'match',(f,k)=>k==='org'&&['org','supply'].includes(f.page))
 ctx.mock.method(D,'maybe',async(f,x)=>f.page==='supply'?({110:'艦船選択',550:'補給'}[x]||''):f.page==='port'?({147:'編成',257:'改装'}[x]||''):'')
 ctx.mock.method(D,'same',(a,b,x,y)=>a.page===b.page&&!(x===309&&y===124))
 ctx.mock.method(A,'cyan',(f,x)=>x===106+(f.tab-1)*27)
 const io={see:async()=>frame,click:async([x],guard)=>{
  assert.ok(await guard(frame))
  calls.push(x)
  frame=x===42?{page:'port'}:{page:'org',tab:x===176?1:n}
 }}
 await select(io,{n},frame)
 assert.deepEqual(calls,n===1?[42,176]:[42,176,116+(n-1)*27])
 calls.length=0
 await select(io,{n},frame)
 assert.deepEqual(calls,[])
})
test('补给面板改变时禁止点击返回',ctx=>{
 ctx.mock.method(D,'same',(_,b,x)=>x!==546)
 assert.equal(S.sameSupply({},{}),false)
})
