const assert=require('node:assert/strict')
const {inspect,listener}=require('./slot-check')
const s={sortie:{combinedFlag:0,sortieStatus:[true,false,false,false]},const:{$ships:{1:{api_name:'丹阳'},2:{api_name:'鬼怒'}}},info:{fleets:[{api_ship:[1,-1]},{api_ship:[2]}],ships:{1:{api_ship_id:1,api_slotnum:3,api_slot:[4,5,6,-1,-1],api_slot_ex:0,api_locked:1},2:{api_ship_id:2,api_slotnum:2,api_slot:[3,-1,-1],api_slot_ex:-1,api_locked:0}}}}
assert.deepEqual(inspect(s,1),[])
assert.deepEqual(inspect(s,2),['第2舰队 1号 鬼怒 空缺 第2格、增设槽'])
assert.deepEqual(inspect(s,2,true),[])
s.sortie.combinedFlag=1
assert.deepEqual(inspect(s,1),inspect(s,2))
const seen=[],emit=listener(()=>s,n=>seen.push(n)),path='/kcsapi/api_req_map/start'
emit({type:'game.response',detail:{path:'/kcsapi/api_get_member/mapinfo'}})
assert.deepEqual(seen,[])
emit({type:'game.request',detail:{path,postBody:{api_deck_id:'2'}}})
emit({type:'game.response',detail:{path,body:{}}})
assert.deepEqual(seen,[2])
emit({type:'game.request',detail:{path}})
emit({type:'game.response',detail:{path,body:{}}})
assert.deepEqual(seen,[2,1])
console.log('slot checks passed')
