const assert=require('node:assert/strict')
const {returnedList,report,clean,routes,requirements}=require('./expedition')
const refs=require('./expedition.json')
const list=new Uint8Array(720*432)
for(const [x,y,w,h,a] of Object.values(refs).slice(0,4))
 for(let i=0;i<a.length;i++)list[(y+Math.floor(i/w))*720+x+i%w]=a[i]
const banner=list.slice()
banner.fill(0,720*150,720*320)
async function test(){
 assert.equal(clean('長時間対潛警戒'), '長時間対潜警戒')
 assert.notEqual(clean('対潛警戒任務'), '長時間対潜警戒')
 assert.deepEqual(routes[102].slice(0,5),[35,5,1,346,1])
 assert.deepEqual(routes[103],[40,5,1,346,1,200])
 assert.equal(routes[41][4],7)
 const unlock={const:{$ships:{}},info:{equips:{}}}
 const group=(...types)=>types.map(api_stype=>{
  unlock.const.$ships[api_stype]={api_stype}
  return {api_ship_id:api_stype,api_lv:80,api_slot:[]}
 })
 assert.equal(requirements(unlock,30,group(13,14,13,14)),'')
 assert.ok(requirements(unlock,30,group(13,14,13,2)))
 assert.equal(requirements(unlock,32,group(21,2,2)),'')
 assert.equal(requirements(unlock,113,group(5,5,2,2,3,14)),'')
 assert.ok(requirements(unlock,113,group(5,5,2,2,3,16)))
 assert.deepEqual(routes[112].slice(0,6),[50,6,1,346,2,250])
 assert.equal(requirements(unlock,112,group(2,2,2,2,3,16)),'')
 assert.ok(requirements(unlock,112,group(2,2,2,3,3,16)))
 assert.ok(requirements(unlock,112,group(2,2,2,2,3,3)))
 assert.ok(requirements(unlock,32,group(2,21,2)))
 assert.equal(requirements(unlock,131,group(16,2,2,2,3)),'')
 assert.ok(requirements(unlock,131,group(3,2,2,2,16)))
 assert.equal(requirements(unlock,46,group(5,5,3,2,2)),'')
 assert.ok(requirements(unlock,46,group(6,5,3,2,2)))
 assert.ok(requirements(unlock,46,group(5,5,3,1,2)))
 const world7={const:{$ships:{1:{api_stype:1},2:{api_stype:2},3:{api_stype:3}}}}
 const ships=[2,2,1].map(api_ship_id=>({api_ship_id,api_lv:40,api_slot:[]}))
 assert.equal(requirements(world7,41,ships),'')
 ships[2].api_ship_id=3
 assert.ok(requirements(world7,41,ships))
 const south={const:{$ships:{2:{api_stype:2},3:{api_stype:3}}},info:{equips:{1:{api_slotitem_id:75}}}}
 const e2=[3,2,2,2,2,2].map((api_ship_id,i)=>({api_ship_id,api_lv:75,api_slot:i===1?[1,1]:i===2||i===3?[1]:[]}))
 assert.deepEqual(routes[142].slice(0,5),[70,5,1,346,5])
 assert.equal(requirements(south,142,e2),'')
 assert.match(requirements(south,142,e2.slice(0,5)),/舰种/)
 e2[3].api_slot=[]
 assert.match(requirements(south,142,e2),/运输桶/)
 e2[2].api_slot=[1,1]
 assert.match(requirements(south,142,e2),/携带舰数/)
 const sequence=[banner,list,banner,list,list]
 const wait=async()=>{}
 assert.equal(await returnedList(()=>sequence.shift(),wait),list)
 assert.equal(sequence.length,0)
 await assert.rejects(returnedList(()=>banner,wait),/列表未恢复/)
 const s={info:{fleets:[{}, {api_mission:[1,2,Date.now()+60000]}]}}
 for(const id of [2,3])assert.equal(report(s,{tasks:[{n:2,id}]})[0].level,id===2?'ok':'error')
 console.log('expedition tests passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
