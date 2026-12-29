const assert=require('node:assert/strict')
const {verify}=require('./ezexped')
const data={ready:true,selectedExpeds:Object.freeze({2:2})}
const fleet={api_id:2,api_mission:[0],api_ship:[111,222,-1]}
const s={ext:{'poi-plugin-ezexped':{_:data}},info:{fleets:[{},fleet]}}
const t={n:2,id:9,ids:[111,222]}
const req=sat=>({result:{sat},ereq:{type:'ShipCount'}})
const result={id:9,norm:[req(true)],resupply:req(true),gs:[req(false)],dlc:req(false)}
const api={mkEReqResultObjectSelectorForFleet:n=>view=>{
 assert.equal(n,2)
 assert.equal(view.ext['poi-plugin-ezexped']._.selectedExpeds[n],9)
 return result
}}
const check=()=>verify(s,t,false,api)
assert.match(check(),/常规通过/)
assert.equal(data.selectedExpeds[2],2)
result.resupply=req(false)
assert.throws(check,/补给未通过/)
assert.match(verify(s,t,true,api),/待补给/)
result.resupply=req(true)
result.norm=[req(false)]
assert.throws(check,/舰数/)
result.norm=[req(true)]
result.id=2
assert.throws(check,/航线不符/)
result.id=9
fleet.api_ship.reverse()
assert.throws(check,/舰位/)
data.ready=false
assert.throws(check,/未就绪/)
console.log('EZ Exped route override, stale state, optional bonuses and supply gates passed')
