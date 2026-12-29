'use strict'
const assert=require('node:assert/strict')
const {route,selectFilter}=require('./equipment-filter')
const t={category:21,type:37}
assert.deepEqual(route(t),[221,612])
assert.deepEqual(route({category:5}),[239,529])
assert.deepEqual(route({category:22}),[239,570])
assert.equal(route({category:999}),null)
assert.deepEqual(route({category:11}),[170,612])
assert.deepEqual(route({category:45}),[170,654])
assert.deepEqual(route({category:46}),[290,570])
assert.deepEqual(route({category:37}),[393])
async function test(){
 const steps=[],sub={ [221*720+468]:100 }
 const io={see:async()=>sub,hover:async(x,y,guard)=>{assert.ok(guard(sub));steps.push([x,y])},
 click:async([x,y],guard)=>{assert.ok(guard(sub));steps.push([x,y])}}
 const run=()=>selectFilter(io,t,()=>true,()=>true,()=>true)
 await run()
 assert.deepEqual(steps,[[487,101],[487,221],[612,221],[612,221]])
 steps.length=0
 io.see=async()=>({})
 await assert.rejects(run(),/未展开/)
 assert.equal(steps.length,3)
 console.log('equipment filters passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
