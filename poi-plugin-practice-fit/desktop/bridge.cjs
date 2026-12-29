'use strict'
// Private stdio channel owned by the desktop process. No listener or game commands.
const layers=require(require('node:fs').existsSync(__dirname+'/layers.js')?'./layers':'../atlas/layers')
const store=require(require('node:fs').existsSync(__dirname+'/goals.js')?'./goals':'../atlas/goals')
const fs=require("node:fs"),path=require("node:path")
function sync(message,folder=path.dirname(__dirname)){
 const {base,local,updated}=message
 if(!local||!base)throw Error('未读到图鉴目标')
 const file=path.join(folder,'port.db')
 const changes=[]
 for(const kind of store.kinds){
  const a=base[kind],b=local[kind]
  for(const id of new Set([...Object.keys(a),...Object.keys(b)])){
   if(!require('node:util').isDeepStrictEqual(a[id],b[id]))changes.push([kind,id,b[id]??null])
  }
 }
 if(!fs.existsSync(file))throw Error('暂未找到母港数据库')
 const result=layers.use(folder,'user.db',db=>{
  if(changes.length)store.write(db,changes)
  return {goals:store.read(db),settings:layers.settings(db,message.preferences)}
 },changes.length===0&&!message.preferences)
 const version=String(fs.statSync(file).mtimeMs)
 result.version=version
 if(version!==updated){
  const d=layers.load(folder,'inventory')
  const {updated:time,stock,shop,questState,expeditions}=d.meta
  result.inventory={updated:time,stock,shop,questState,expeditions,items:d.items,units:d.units,ships:d.ships,gear:d.gear}
 }
 return result
}
if(require.main===module){
 require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
  try{
   const msg=JSON.parse(line)
   if(line.length>2000000)throw Error('目标数据过大')
   console.log(JSON.stringify(sync(msg)))
  }catch(e){console.log(JSON.stringify({error:e.message}))}
 })
}
module.exports=sync
