const assert=require('node:assert/strict')
const D=require('./driver'),A=require('./actions'),E=require('./expedition')
const ships={},fleets=[{api_mission:[0,0]}]
for(const n of [2,3,4]){
 const ids=[1,2,3,4].map(i=>10*n+i)
 fleets.push({api_ship:ids,api_mission:[0,0]})
 for(const id of ids)ships[id]={api_id:id,api_ship_id:id%10,api_fuel:n===2?10:7,api_bull:10,api_lv:45,api_cond:49,api_nowhp:10,api_maxhp:10}
}
const $ships=Object.fromEntries(['A','B','C','D'].map((api_name,k)=>[k+1,{api_name,api_fuel_max:10,api_bull_max:10}]))
const s={info:{ships,fleets,repairs:[]},sortie:{sortieStatus:[false]},const:{$ships,$missions:{2:{api_name:'a'},3:{api_name:'b'},6:{api_name:'c'}}}}
const input={expeditions:{2:2,3:3,4:6}}
const plan=()=>A.preview(s,input)
const p=plan()
assert.deepEqual(p.blocks,[])
assert.deepEqual(p.supply.tasks.map(t=>t.n),[3,4])
assert.equal(p.supply.tasks[0].fuel,12)
fleets[2].api_mission=[1,3]
assert.deepEqual(plan().supply.tasks.map(t=>t.n),[4])
fleets[2].api_mission=[0,0]
let page='port',tab=1,events=[],refill=true
D.match=()=>false
D.same=()=>true
D.maybe=async(f,x)=>({port:{147:'編成',257:'改装'},supply:{110:'艦船選択',550:'燃料弾薬の補給',275:'A'},choice:{98:'出撃選択'}}[page]?.[x]||'')
A.cyan=(b,x)=>x===122+27*(tab-1)
E.list=()=>page==='list'
D.session=(v,state,{guard})=>({see:async()=>{guard(s);return {}},click:async([x],valid)=>{
 guard(s);assert.ok(await valid({}))
 events.push(x)
 if(x===65)page='supply'
 if([186,213].includes(x))tab=1+(x-132)/27
 if(x===107&&refill)for(const id of fleets[tab-1].api_ship)ships[id].api_fuel=10
 if(x===42)page='port'
 if(x===175)page='choice'
 if(x===598)page='list'
}})
async function test(){
 const run=()=>require('./supply').prepare(null,()=>s,p,{},()=>{},true)
 await run()
 assert.deepEqual(events,[65,186,107,213,107,42,175,598])
 assert.equal(plan().supply.tasks.length,0)
 assert.equal(A.preview(s,{supply:[2,3,4]}).tasks.length,0)
 await assert.rejects(run(),/变化/)
 page='port';events=[];refill=false
 for(const n of [3,4])for(const id of fleets[n-1].api_ship)ships[id].api_fuel=7
 await assert.rejects(run(),/补给计划已变化/)
 assert.deepEqual(events,[65,186,107])
 console.log('supply navigation, stale plan, skips, refill and dispatch handoff passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
