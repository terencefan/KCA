'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const L=require('./layers'),a=require('./index'),{classify}=require('./events')
test('母港更新不写入基础库；历史、目标和偏好可独立查询',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-layer-'))
 t.after(()=>{for(const f of L.files)fs.rmSync(path.join(dir,f),{force:true});fs.rmdirSync(dir)})
 const row={id:1,name:'Test',count:1,copies:[10],total:1,maxLevel:9,family:1}
 const d={ships:{1:row},gear:{},units:{10:{id:10,master:1,level:9}},items:{},meta:{version:1,account:7,stock:{steel:1},updated:'a',expeditions:[{id:2,fleet:0,back:0}],shop:[{id:1,owned:10,parts:[{id:1,owned:10}]}]}}
 a.save(d,dir)
 a.setGoal('training',10,{level:70},dir)
 a.settings({zoom:120},dir)
 const bytes=f=>fs.readFileSync(path.join(dir,f))
 const master=bytes('master.db'),user=bytes('user.db')
 L.use(dir,'master.db',db=>{
  assert.equal(JSON.parse(db.prepare('SELECT payload FROM ships').get().payload).copies,undefined)
  const refs=db.prepare('SELECT payload FROM reference').all()
  assert.ok(!JSON.stringify(refs).match(/owned|fleet|back|steel/))
 })
 d.units[10].level=++row.maxLevel
 d.meta.stock.steel=2;d.meta.updated='b'
 d.meta.expeditions[0].fleet=2;d.meta.expeditions[0].back=500
 assert.equal(a.save(d,dir).masterChanged,false)
 assert.deepEqual(master,bytes('master.db'));assert.deepEqual(user,bytes('user.db'))
 assert.deepEqual(a.history({},dir).map(x=>x.kind),['departure','resources'])
 assert.equal(a.open(dir).db.ships[1].maxLevel,10)
 assert.equal(a.settings(undefined,dir).zoom,120)
 assert.equal(a.save(d,dir).changed,false)
 assert.equal(a.history({},dir).length,2)
 d.meta.account=8;d.ships[1].name='changed'
 assert.throws(()=>a.save(d,dir),/账号/)
 assert.equal(a.open(dir).db.ships[1].name,'Test')
 assert.equal(a.readGoals(dir).training[10].level,70)
})
test('历史事件只取结算字段，失败回包不记录',()=>{
 assert.equal(classify({path:'/api_req_mission/result',body:{api_result:0}}),undefined)
 assert.deepEqual(classify({path:'/kcsapi/api_req_quest/clearitemget',body:{},postBody:{api_quest_id:'411',token:'secret'}}),['quest_claimed',{id:411}])
 assert.equal(classify({path:'/kcsapi/api_req_mission/result',body:{api_clear_result:2,api_get_material:[1,2]}})[1].result,2)
 assert.equal(classify({path:'/kcsapi/api_req_sortie/battleresult',body:{api_win_rank:'S'}})[1].rank,'S')
})
