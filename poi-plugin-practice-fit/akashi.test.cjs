const assert=require('node:assert/strict')
const {preview}=require('./engine')
const {filterStep,choosePage}=require('./formation')
require('node:test')('维修倒排范围包含入渠、远征及未锁受损舰，排除满血页',()=>{
 const {repairPages}=require('./formation')
 const ships=Array.from({length:310},(_,i)=>({api_id:i+1,api_nowhp:i<10?8:10,api_maxhp:10}))
 const info={ships,repairs:[{api_ship_id:1}],fleets:[{}, {api_ship:[2]}]}
 assert.equal(repairPages({info}),1)
 ships[10].api_nowhp=1
 assert.equal(repairPages({info}),2)
})
{
 const ships={},$ships={}
 for(let id=1;id<=9;id++)ships[id]={api_id:id,api_ship_id:348,api_lv:90-id}
 $ships[348]={api_stype:16,api_sort_id:6052}
 $ships[187]={api_stype:19,api_sort_id:7212}
 ships[2155]={api_id:2155,api_ship_id:187,api_lv:40}
 ships[21949]={api_id:21949,api_ship_id:348,api_lv:40}
 assert.deepEqual(require('./formation').predict({info:{ships},const:{$ships}},{id:2155},[16,19],false),{page:2,row:0,pages:2})
}
const pages=[1,2,3,4,5].map(page=>({page,active:page===4}))
assert.equal(choosePage(pages,new Set([4]),3,true).page,3)
assert.equal(choosePage(pages,new Set([3,4]),3,true).page,2)
for(let start=0;start<256;start++)for(const flagship of [true,false]){
 let bits=start
 for(let j=0;j<3;j++)bits=filterStep(bits,flagship)?.[2]??bits
 assert.equal(bits,flagship?128:255)
 assert.equal(filterStep(bits,flagship),null)
}
const s={info:{ships:{},repairs:[{api_ship_id:9}],equips:{},fleets:[
 {api_mission:[0],api_ship:[5,7,8,6,4,3]},{api_mission:[1],api_ship:[10]}]},const:{$ships:{}},sortie:{}}
for(let i=1;i<=13;i++){
 s.const.$ships[i]={api_name:i===1?'明石改':i===2?'明石':'艦'+i,api_stype:i<3?19:2}
 s.info.ships[i]={api_ship_id:i,api_id:i,api_lv:i,api_locked:i!==12,api_slot:[],api_maxhp:100,
  api_nowhp:i<3||i===8?100:i===11?50:90,api_ndock_time:i*60000}
}
for(let i=1;i<=4;i++){
 s.info.ships[1].api_slot.push(i)
 s.info.equips[i]={api_slotitem_id:86}
}
const plan=()=>preview(s,'{"akashi":true}')
const p=plan()
const test=require('node:test')
const fixture=structuredClone(s)
test('带点英文名只允许同级唯一前缀',()=>{
 const z=structuredClone(fixture)
 z.const.$ships[13].api_name='G.Garibaldi改'
 const task=()=>preview(z,{akashi:true}).tasks.find(t=>t.id===13)
 assert.equal(task().prefix,'G.Garibaldi')
 z.info.ships[8].api_lv=13
 z.const.$ships[8].api_name='G.Garibaldi'
 assert.equal(task().prefix,'')
})
test('单行滚动仅允许翻页，不允许直接选舰',()=>{
 const {samePageRows,sameRow}=require('./formation')
 const a=new Uint8Array(720*432),b=a.slice()
 for(let y=136;y<154;y++)b.fill(255,720*y+390,720*y+492)
 assert.equal(samePageRows(a,b),true)
 assert.equal(sameRow(a,b,145),false)
 for(let y=162;y<180;y++)b.fill(255,720*y+390,720*y+492)
 assert.equal(samePageRows(a,b),false)
})
test('明石恢复旧窗口时只点遮罩，编成验算后才回港',async t=>{
 const F=require('./formation'),nav=require('./repair-navigation')
 t.mock.method(F,'confirmation',f=>f==='card')
 t.mock.method(F,'picker',f=>f==='list')
 for(const start of ['card','list','deck']){
  let f=start
  const clicks=[]
  const io={see:async()=>f,click:async([x],valid)=>{
   assert.ok(valid(f))
   clicks.push(x)
   f=({card:'list',list:'deck',deck:'port'})[f]
  }}
  assert.equal(await nav.dismiss(io,f,()=>{}),'deck')
  await nav.returnPort(io,b=>b==='deck',()=>{},async b=>b==='port'?'編成':'')
  assert.deepEqual(clicks,({card:[223,180,45],list:[180,45],deck:[45]})[start])
 }
 await assert.rejects(nav.dismiss({click:async()=>{},see:async()=>'card'},'card',()=>{}),/未关闭/)
})
assert.deepEqual(p.tasks.map(t=>t.k),[0,1,2,4,5])
const original=s.info.fleets[0].api_ship
for(const start of [[5,7,-1,-1,-1,-1],[1,7,13,6,-1,-1],[1,13,7,6,5,4]]){
 s.info.fleets[0].api_ship=start
 const next=plan()
 assert.deepEqual(next.tasks.map(t=>t.k),next.tasks.map(t=>t.k).sort((a,b)=>a-b))
 assert.deepEqual(next.after,p.after)
}
s.info.fleets[0].api_ship=original
assert.equal(p.tasks[0].id,1)
assert.deepEqual(p.after,[1,13,7,6,5,4])
// #13 and #7 lead into the same conversion cycle. #6 and #5 have the
// same master ID. Keep the longer repairs and use the next eligible ships.
const variants=JSON.parse(JSON.stringify(s))
const master=variants.const.$ships
master[13].api_aftershipid='15'
master[7].api_aftershipid='14'
master[14]={api_aftershipid:'15'}
master[15]={api_aftershipid:'14'}
variants.info.ships[5].api_ship_id=6
assert.deepEqual(preview(variants,{akashi:true}).after,[1,13,6,4,3,-1])
assert.deepEqual(p.blocks,[])
assert.equal(p.kind,'formation')
for(const t of p.tasks){
 assert.deepEqual(plan().tasks[0].expected,t.expected)
 s.info.fleets[0].api_ship=t.expected
}
assert.equal(plan().tasks.length,0)
s.info.ships[1].api_slot=[1]
assert.deepEqual(plan().after,[1,13,7,-1,-1,-1])
s.sortie.combinedFlag=1
assert.throws(plan)
s.sortie.combinedFlag=0
for(const z of Object.values(s.info.ships))z.api_nowhp=100
assert.throws(plan)
console.log('Akashi selection, exclusions, transitions and capacity passed')
{
 const {classStep,direction}=require('./formation')
 for(const [i,type] of [8,7,5,3,2,1,13,19].entries()){
  for(let bits=0;bits<256;bits++){
   let current=bits
   for(let n=0;n<3;n++)current=classStep(current,type)?.[2]??current
   assert.equal(current,1<<i)
   assert.equal(classStep(current,type),null)
  }
 }
 assert.equal(direction(97,30),1)
 assert.equal(direction(30,97),-1)
 assert.equal(direction(97,97),0)
 assert.equal(direction(NaN,97),0)
}
