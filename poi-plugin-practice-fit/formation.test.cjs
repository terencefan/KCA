const assert=require('node:assert/strict')
const {preview}=require('./actions')
const {currentOrFilter,list}=require('./driver')
const {picker,confirmation}=require('./formation')
require('node:test')('雷巡按完整舰种与舰名识别',async()=>{
 const t={type:4,lv:98,name:'木曾改二'}
 const read=(im,x,y)=>x===499&&y===137?'98':x===354&&y===136?'重雷装巡洋艦木曾改二':''
 const locate=require('./formation').find
 assert.equal(await locate(null,t,0,read),145)
 assert.equal(await locate(null,{...t,name:'北上改二'},0,read),undefined)
})
require('node:test')('改装航巡的列表名截断时核对舰种和等级，候选仍保留完整舰名',async()=>{
 const {find}=require('./formation')
 const t={name:'最上改二特',type:6,lv:93,clipped:'最上改二'}
 const read=label=>async(f,x,y)=>x===499&&y===163?'93':x===355&&y===162?label:''
 assert.equal(await find(null,t,1,read('改装航空巡洋艦最上改二')),171)
 assert.equal(await find(null,t,1,read('航空巡洋艦最上改二')),undefined)
 assert.equal(await find(null,{...t,lv:92},1,read('改装航空巡洋艦最上改二')),undefined)
 assert.equal(await find(null,{...t,clipped:''},1,read('改装航空巡洋艦最上改二')),undefined)
})
const ships={},$ships={}
for(let id=1;id<=9;id++){
 ships[id]={api_ship_id:id,api_lv:50,api_locked:1,api_nowhp:30,api_maxhp:30}
 $ships[id]={api_name:'Ship'+id,api_stype:id===2?9:id===8?11:2}
}
const s={info:{ships,fleets:[{api_name:'演習',api_mission:[0],api_ship:[1,2,3,4,5,6]},{api_name:'2',api_mission:[0],api_ship:[9]}],repairs:{}},const:{$ships}}
const plan=id=>preview(s,{formation:[null,null,id]})
assert.equal(plan(3).tasks.length,0)
assert.deepEqual(plan(7).after,[1,2,7,4,5,6])
assert.equal(plan(7).blocks.length,0)
assert(plan(9).blocks.length)
assert.throws(()=>plan(8))
assert.throws(()=>preview(s,{formation:[null,7]}))
assert.throws(()=>preview(s,{formation:[null,null,7,7]}))
assert.throws(()=>preview(s,{formation:[7],ships:[]}))
ships[10]={...ships[7]}
assert(plan(7).blocks.length)
delete ships[10]
s.info.fleets[0].api_ship[5]=-1
assert.deepEqual(preview(s,{formation:[7,null,null,null,null,1]}).tasks.map(t=>t.expected),
 [[1,2,3,4,5,7],[7,2,3,4,5,1]])
s.info.fleets[0].api_ship[5]=6
const read=k=>require('fs').readFileSync('.loadout/'+k+'.raw')
assert(picker(read('ddsort'))&&!picker(read('ddconfirm')))
assert(confirmation(read('ddconfirm'))&&!confirmation(read('organize')))
;(async()=>{
 let clicks=0
 const test=(k,key,level)=>currentOrFilter(read(k),{key,level,filter:273},list,()=>true,async()=>clicks++)
 assert.equal(await test('radar','radar',0),157)
 assert.equal(await test('ak','ak',4),184)
 assert.equal(clicks,0)
 assert(!await test('r1','air',4))
 assert.equal(clicks,2)
 await assert.rejects(test('filters','air',4))
 console.log('formation, current-page hit, filter fallback and overlay checks passed')
})().catch(e=>{console.error(e);process.exitCode=1})
const {finish}=require('./result')
const ctl={}
const fleet=()=>({ids:[1,2,3,4,5,6]})
const silent=()=>{}
assert.equal(finish(s,plan(3),ctl,silent,fleet)[0].level,'ok')
assert.throws(()=>finish(s,plan(7),ctl,silent,fleet),/交叉验算未通过/)
assert.equal(ctl.report[0].level,'error')
assert.throws(()=>finish(s,plan(3),ctl,silent,()=>{throw Error('offline')}))
assert.equal(ctl.report[0].level,'unknown')
const {predict,find,selectedTab,sameRow}=require('./formation')
const swap=preview(s,{formation:[3,2,1]})
assert.equal(swap.tasks.length,1)
assert.equal(swap.tasks[0].from,2)
assert.deepEqual(swap.tasks[0].expected,[3,2,1,4,5,6])
assert.equal(preview(s,{formation:[3,2,4,1]}).tasks.length,2)
const mix=preview(s,{formation:[3,2,7]})
assert.deepEqual(mix.tasks.map(t=>t.expected),[[3,2,1,4,5,6],[3,2,7,4,5,6]])
assert.equal(preview(s,{formation:[7,2,1]}).tasks[0].id,1)
assert.throws(()=>preview(s,{formation:[3]}))
const page=read('ddsort')
assert(selectedTab(page,535)&&!selectedTab(page,458))
assert(sameRow(page,page,248))
assert(!sameRow(page,read('ships'),248))
const mock={info:{ships:{}},const:{$ships:{}}}
for(let id=1;id<=40;id++){
 mock.info.ships[id]={api_id:id,api_ship_id:id,api_lv:id}
 mock.const.$ships[id]={api_sort_id:id,api_stype:2}
}
assert.deepEqual(predict(mock,{id:35},[2],true),{page:4,row:4,pages:4})
assert.equal(predict(mock,{id:35},[2],false).page,1)
assert.equal(predict(mock,{id:35},[6],true),null)
;(async()=>{
 const gpu=require('./gpu'),samples=require('../.loadout/sort-ocr.json')
 let calls=0
 const start=performance.now()
 const readCrop=async(im,x,y,w,h,limit)=>{
  calls++
  return gpu.recognize(samples['ddsort:'+x+':'+y],limit)
 }
 const target={lv:95,name:'潮改二',type:2}
 assert.equal(await find(page,target,4,readCrop),248)
 const cold=performance.now()
 for(let i=0;i<10;i++)assert.equal(await find(page,target,4,readCrop),248)
 assert.equal(calls,22)
 console.log('DD page 4 row 5: two OCR calls, cold ms',Math.round(cold-start),'warm avg ms',Math.round((performance.now()-cold)/10))
 gpu.close()
})().catch(e=>{console.error(e);require('./gpu').close();process.exitCode=1})
const {choosePage}=require('./formation')
const buttons=[1,2,3,4,5].map(page=>({page,active:page===1}))
assert.equal(choosePage(buttons,new Set([1]),4).page,4)
assert.equal(choosePage(buttons,new Set([1]),10).page,5)
assert.equal(choosePage(buttons,new Set([1,2,4]),4).page,3)
{
 const {levelBounds}=require('./formation')
 const a=levelBounds([1,30],7,99,90,85)
 const b=levelBounds(a,9,82,78,85)
 require('node:assert/strict').deepEqual(b,[8,8])
 require('node:assert/strict').deepEqual(levelBounds(a,8,90,85,85),a)
}
