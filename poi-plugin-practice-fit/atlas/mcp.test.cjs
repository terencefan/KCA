const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const atlas=require('./index')
const path=require('node:path')
test('MCP stdio 母港快照集成测试',{timeout:30000,skip:!['port.db','fleet.sqlite'].some(f=>require('fs').existsSync(path.join(atlas.folder,f)))},async t=>{
 const a=atlas.open(),start=performance.now()
 const child=spawn('node',[path.join(__dirname,'mcp.cjs')],{stdio:['pipe','pipe','inherit']})
 t.after(()=>child.kill())
 const lines=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]()
 let id=0
 async function rpc(method,params,notify=false){
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params,...notify?{}:{id:++id}})+'\n')
  if(notify)return
  const msg=JSON.parse((await lines.next()).value)
  assert.equal(msg.id,id)
  assert.equal(msg.error,undefined)
  return msg.result
 }
 const init=await rpc('initialize',{protocolVersion:'2025-06-18',clientInfo:{name:'atlas-test',version:'1'},capabilities:{}})
 assert.equal(init.protocolVersion,'2025-06-18')
 await rpc('notifications/initialized',{},true)
 const list=await rpc('tools/list',{})
 console.log('startup ms',Math.round(performance.now()-start),list.tools.map(x=>x.name))
 const stats={}
 async function call(name,args,measure=false){
  const begin=performance.now()
  const result=await rpc('tools/call',{name,arguments:args})
  assert.ok(!result.isError,result.content[0].text.slice(0,90))
  const value=JSON.parse(result.content[0].text)
  if(measure)(stats[name]??=[]).push(performance.now()-begin)
  return value
 }
 for(let i=0;i<10;i++){
  const s=await call('search',{kind:'ships',q:'厌战'},true)
  assert.deepEqual(s.rows.map(x=>x.id),a.search('ships',{q:'厌战'}).map(x=>x.id))
  const g=await call('detail',{kind:'gear',id:190},true)
  assert.equal(g.item.count,a.db.gear[190].count)
  const r=await call('relations',{by:'ship',id:439},true)
  assert.equal(r.bonuses.total,a.shipBonuses(439).reduce((n,x)=>n+x.rules.length,0))
  const goals=await call('goals',{},true)
  assert.deepEqual(goals,atlas.readGoals())
  if(!i)console.log(s.rows.map(x=>[x.name,x.count]),g.item.name,g.item.count,r.bonuses.total,new Set(r.bonuses.rows.map(x=>x.gear_id)).size,Object.values(goals).map(x=>Object.keys(x).length))
 }
 for(const [k,v] of Object.entries(stats))console.log(k,'mean/max ms',Math.round(v.reduce((a,b)=>a+b)/v.length*10)/10,Math.round(Math.max(...v)*10)/10)
 const second=await call('relations',{by:'ship',id:439,offset:20})
 assert.deepEqual(second.fit.rows.map(x=>x.gear_id),a.relations({ship:439}).fit.slice(20,40).map(x=>x.gear_id))
 const bad=await rpc('tools/call',{name:'relations',arguments:{by:'ship',id:439,count:5}})
 assert.equal(bad.isError,true)
 assert.deepEqual(await rpc('ping',{}),{})
 child.stdin.end()
})
