'use strict'
const assert=require('node:assert/strict')
const {start,search,compatible}=require('./equipment-search')
const {route}=require('./equipment-filter')
assert.deepEqual(route({category:30}),[290,612])
assert.deepEqual(route({category:24}),[290,529])
assert.equal(compatible('大発動艇','大発動艇(八九式中戦車)'),false)
assert.equal(compatible('25mm三連装機銃 集中配備','25mm三連装機銃'),false)
assert.equal(compatible('12.7cm連装高角砲(後期型)','12.7cm連装砲'),false)
function frame(page){
 const rgb=new Uint8Array(720*432*4)
 for(let i=0;i<8;i++)rgb.fill(230,(402*720+444+32*(page-1)+i)*4+1,(402*720+444+32*(page-1)+i)*4+3)
 return {page,rgb}
}
async function run(){
 let im=frame(4),target=4
 const steps=[],reads=[]
 const ops={listing:f=>!!f.page,same:()=>true,locate:f=>{reads.push(f.page);if(f.page===target)return 157},
 maybe:async(f,x)=>String((x-431)/32+1)}
 const io={click:async([x],valid,delay,arrived)=>{
  assert.ok(valid(im));steps.push(x)
  im=frame(x===382?1:(x-444)/32+1)
  assert.ok(await arrived(im))
  return im
 }}
 assert.equal((await search(io,{category:21},im,ops)).y,157)
 assert.deepEqual(steps,[])
 target=2
 assert.equal((await search(io,{extra:true,category:21},im,ops)).y,157)
 assert.deepEqual(steps,[382,476])
 assert.deepEqual(reads,[4,4,1,2])
 await assert.rejects(search(io,{}, {},ops),/不可用/)
 let clicks=0
 const filterIO={click:async()=>{clicks++;return {header:'guns'}}}
 const filterOps={state:()=>({}),listing:()=>true,locate:()=>null,same:(a,b)=>a.header===b.header}
 const guns={category:1}
 await start(filterIO,guns,{header:'all'},filterOps)
 assert.equal((await start(filterIO,{category:2},{header:'guns'},filterOps)).reused,true)
 assert.equal(clicks,2)
 await start(filterIO,guns,{header:'all'},filterOps)
 assert.equal(clicks,4)
 await start(filterIO,guns,{header:'guns'},{...filterOps,force:true})
 assert.equal(clicks,6)
 console.log('shared inventory search passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
