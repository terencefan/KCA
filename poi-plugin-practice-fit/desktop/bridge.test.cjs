const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const atlas=require('../atlas'),sync=require('./bridge.cjs')
test('独立图鉴与助手共享目标，只提交本地改动并接收库存更新',()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-desktop-'))
 const snapshot={ships:{},gear:{},units:{},items:{},meta:{version:1,updated:'start'}}
 try{
  atlas.save(snapshot,folder)
  const base=atlas.readGoals(folder),local=structuredClone(base)
  local.development[42]={count:4,basis:'owned'}
  atlas.setGoal('training',6,{level:78},folder)
  const a=sync({base,local},folder)
  assert.deepEqual(a.goals,atlas.readGoals(folder))
  assert.equal(a.goals.training[6].level,78)
  assert.equal(a.goals.development[42].count,4)
  assert.equal(a.inventory.updated,'start')
  assert.equal(sync({base:a.goals,local:a.goals,updated:a.version},folder).inventory,undefined)
  snapshot.meta.stock={fuel:500}
  snapshot.meta.updated='new'
  atlas.save(snapshot,folder)
  const b=sync({base:a.goals,local:{...a.goals,development:{}}},folder)
  assert.equal(b.inventory.updated,'new')
  assert.deepEqual(atlas.readGoals(folder).development,{})
  assert.equal(b.goals.training[6].level,78)
 }finally{for(const file of require('../atlas/layers').files)fs.rmSync(path.join(folder,file),{force:true});fs.rmdirSync(folder)}
})
