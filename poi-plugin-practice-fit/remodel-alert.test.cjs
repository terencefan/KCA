const assert=require('node:assert/strict')
const {watch}=require('./remodel-alert')
const c={$ships:{1:{api_name:'甲',api_aftershipid:'2',api_afterlv:20},2:{api_name:'甲改',api_aftershipid:'3',api_afterlv:70},3:{api_name:'甲改二',api_aftershipid:'2',api_afterlv:80}},$shipUpgrades:[{api_id:3,api_current_ship_id:2,api_report_count:1,api_drawing_count:2}]}
const storage=new Map()
let s={},listener
const store={getState:()=>s,subscribe:f=>{listener=f;return ()=>listener=null}}
const logs=[]
const start=()=>watch(store,{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},msg=>logs.push(msg))
function emit(lv,stage=1,id=1){
 const ships={}
 for(const [api_id,api_lv] of [[1,90],[2,lv],[3,lv]])ships[api_id]={api_id,api_lv,api_ship_id:api_id===1?1:stage}
 s={const:c,info:{ships,basic:{api_member_id:id}}}
 listener()
}
let stop=start()
emit(19);assert.equal(logs.length,0)
emit(21);emit(22);assert.equal(logs.length,1)
assert.match(logs[0],/#2/);assert.match(logs[0],/#3/);assert.doesNotMatch(logs[0],/#1/)
stop();stop=start();emit(69,2);assert.equal(logs.length,1)
emit(70,2);assert.match(logs[1],/改装设计图×2、战斗详报×1/)
emit(80,3);emit(90,2);assert.equal(logs.length,3)
emit(19,1,2);emit(20,1,2);assert.equal(logs.length,4)
emit(90,2);assert.equal(logs.length,4)
stop();assert.equal(listener,null)
console.log('remodel thresholds, batch, restart, conversions, account separation passed')
