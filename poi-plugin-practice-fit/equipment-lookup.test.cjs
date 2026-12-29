'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {find}=require('./sortie')
const {compatible,weaponText,uniqueClip,start,search,disabledNumber}=require('./equipment-search')

test('改装卡和编成标题同时命中时，已选中第一队舰娘就不重复进改装',async context=>{
 const driver=require('./driver'),{navigate}=require('./engine')
 const mock=(key,fn)=>context.mock.method(driver,key,fn)
 let selected=true,clicks=0
 mock('session',()=>({see:async()=>({}),click:async()=>{clicks++}}))
 mock('match',(f,key)=>['home','org'].includes(key))
 mock('selectedFleet',(f,n)=>n===1)
 mock('selectedShip',(f,k)=>selected&&k===3)
 const run=()=>navigate(null,null,{sortie:true},{},()=>{})
 await run()
 assert.equal(clicks,0)
 selected=false
 await run()
 assert.equal(clicks,1)
})

function stock(name,donor=0){
 const item={api_id:9,api_slotitem_id:10,api_level:0}
 const ships={1:{api_id:1,api_slot:[],api_ship_id:1},2:{api_id:2,api_slot:donor?[9]:[],api_ship_id:2}}
 const info={ships,airbase:{},equips:{9:item}}
 const c={$ships:{1:{api_name:'翔鶴改二甲'},2:{api_name:'熊野航改二'}},$equips:{10:{api_name:name}}}
 return {s:{info,const:c},t:{id:1,type:10,item:9,level:0,name,donor,from:'熊野航改二',sourceLv:98}}
}
test('彗星末行截断，先验证借出舰与同源型号，普通版、错误舰和歧义不可选',async()=>{
 const {s,t}=stock('彗星二二型(六三四空/熟練)',2)
 const text='彗星二二型(六三四空)'
 let owner='熊野航改二(Lv.98'
 const read=async(f,x,y)=>y!==363?'別装備':x===515?owner:text
 assert.equal(await find({},t,()=>s,read),373)
 owner='熊野航改二(Lv.97)'
 assert.equal(await find({},t,()=>s,read),undefined)
 owner='熊野航改二(Lv.98)'
 s.info.ships[2].api_slot.push(11)
 s.info.equips[11]={api_id:11,api_slotitem_id:12,api_level:0}
 s.const.$equips[12]={api_name:text}
 assert.equal(await find({},t,()=>s,read),undefined)
 assert.equal(compatible(t.name,text),false)
})
test('烈风候选允许短标签，确认全名仅纠正熟练误字，不能省略后缀',async()=>{
 const {s,t}=stock('烈風改二戊型(一航戦/熟練)')
 assert.equal(await find({},t,()=>s,async()=> '烈風改二戊型(一航戦'),130)
 assert.equal(weaponText('烈風改二戊型（一航戦/熱練）'),t.name)
 assert.notEqual(weaponText('烈風改二戊型(一航戦)'),t.name)
 assert.notEqual(weaponText('烈風改二(一航戦/熟練)'),t.name)
 assert.equal(uniqueClip(s,t,'烈風改二'),false)
})
test('F4U-1D 的熟练度竖线误读成 I 时裁掉标记重新读，真实型号后缀不可删除',async()=>{
 const {t}=stock('F4U-1D')
 t.category=7
 let cropped='F4U-1D'
 const read=async(f,x,y,w)=>y!==309?'SBD':w===115?cropped:'F4U-1DI'
 assert.equal(await find({},t,null,read),319)
 cropped='F4U-1DI'
 assert.equal(await find({},t,null,read),undefined)
})
test('集中配备必须看到区分字，不为不同型号重复读十行',async()=>{
 const {s,t}=stock('25mm三連装機銃集中配備')
 const names=['毘式40mm連装機銃','25mm三連装機銃','25mm三連装機銃集']
 let reads=0
 const read=async(f,x,y)=>{reads++;return names[(y-120)/27]||''}
 assert.equal(await find({},t,()=>s,read),184)
 assert.equal(reads,4)
 assert.equal(uniqueClip(s,t,names[1]),false)
})
test('选中相同分类也记住结果，子菜单变化时重新选择',async()=>{
 let calls=0
 const io={click:async()=>{calls++;return {sub:'bomb'}}}
 const ops={state:()=>({}),listing:()=>true,locate:()=>null,
  same:(a,b,x,y,w)=>x+w>=545&&a.sub===b.sub}
 const t={category:6}
 await start(io,t,{sub:'bomb'},ops)
 assert.equal((await start(io,t,{sub:'bomb'},ops)).reused,true)
 await start(io,t,{sub:'other'},ops)
 assert.equal(calls,4)
})
test('白色禁用页码不触发跳页；深色数字可用',async()=>{
 const im=new Uint8Array(720*432).fill(234)
 im.rgb=new Uint8Array(im.length*4)
 for(let i=0;i<8;i++){
  im.rgb.fill(230,(402*720+444+i)*4+1,(402*720+444+i)*4+3)
  for(const x of [476,508,540,572])im[402*720+x+i]=255
 }
 assert.ok(disabledNumber(im,476))
 const ops={listing:()=>true,locate:()=>null,maybe:(f,x)=>String((x-431)/32+1)}
 await assert.rejects(search({click:()=>assert.fail('clicked disabled page')},{extra:true},im,ops),/当前筛选未找到/)
 im[402*720+476]=70
 assert.equal(disabledNumber(im,476),false)
})
