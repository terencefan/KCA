'use strict'
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const path=require('node:path')
const calls=[]
const guard=require('./sortie-guard')
const service=key=>({
 pluginDidLoad(){calls.push('start '+key)},
 pluginWillUnload(){calls.push('stop '+key)}
})
const stub={
 './sortie-guard':service('guard'),
 './remodel-alert':{pluginDidLoad(){throw Error('unavailable')}},
 './focus-mute':service('mute'),
 '@electron/remote':{app:{getPath:()=>'/profile'}},
 path,fs:{existsSync:file=>file.includes('poi-plugin-sortie-guard')}
}
const mod={exports:{}}
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'services.js'),'utf8'),{
 module:mod,require:name=>stub[name],console:{warn:()=>calls.push('warning')}
})
mod.exports.start()
mod.exports.stop()
assert.deepEqual(calls,['start guard','warning','start mute','stop guard','stop mute'])
assert.equal(guard.status().mode,'offline')
assert.equal(guard.toggleDemo(),false)
// Check the same named exports used by POI's dynamic import, not just require().
const Module=require('node:module')
;(async()=>{
 const load=Module._load
 try{
  Module._load=function(name,...args){
   if(name==='react')return {Component:class {}}
   return load.call(this,name,...args)
  }
  const ns=await import('./index.js')
  for(const key of ['reactClass','pluginDidLoad','pluginWillUnload'])assert.equal(typeof ns[key],'function')
  console.log('Guard startup priority, isolation and POI lifecycle exports passed')
 }finally{Module._load=load}
})().catch(e=>{console.error(e);process.exitCode=1})
