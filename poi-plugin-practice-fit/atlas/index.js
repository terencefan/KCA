'use strict'
const fs=require('fs'),path=require('path')
const {build}=require('./model'),query=require('./query')
const folder=path.resolve(__dirname,'../../.fleet-atlas')
const tables=['ships','gear','units','items']
const layers=require('./layers'),goals=require('./goals'),links=require('./relations')
const connect=(dir,ro)=>new (require('node:sqlite').DatabaseSync)(path.join(dir,'fleet.sqlite'),{readOnly:ro})
function ready(dir){
 const present=layers.files.filter(f=>layers.has(dir,f))
 if(present.length&&present.length!==layers.files.length)throw Error('数据层缺失，请恢复备份')
 return !!present.length
}
const exists=dir=>ready(dir)||layers.has(dir,'fleet.sqlite')
const user=(dir,fn,ro=true)=>layers.use(dir,ready(dir)?'user.db':'fleet.sqlite',fn,ro)
const readGoals=(dir=folder)=>exists(dir)?user(dir,goals.read):goals.empty()
const writeGoals=(changes,dir=folder)=>user(dir,db=>goals.write(db,changes),false)
const setGoal=(kind,id,value,dir=folder)=>writeGoals([[kind,id,value]],dir)
const importGoals=(legacy,dir=folder)=>user(dir,db=>goals.migrate(db,legacy),false)
const relations=(filter,dir=folder)=>layers.use(dir,ready(dir)?'master.db':'fleet.sqlite',db=>{db.exec('BEGIN');return links.search(db,filter)})
const settings=(patch,dir=folder)=>user(dir,db=>layers.settings(db,patch),!patch)
const history=(filter,dir=folder)=>layers.history(dir,filter)
const expose=(data,dir)=>Object.assign(query(data),{relations:f=>relations(f,dir),history:f=>history(f,dir),readGoals:()=>readGoals(dir),setGoal:(k,id,g)=>setGoal(k,id,g,dir)})
function save(data,dir=folder){return layers.save(data,dir)}
function open(dir=folder,mode='full'){
 if(!ready(dir))return legacyOpen(dir)
 return expose(layers.load(dir,mode),dir)
}
function migrate(dir=folder){
 if(ready(dir))return open(dir)
 const old=legacyOpen(dir)
 save(old.db,dir)
 return open(dir)
}
function legacyOpen(dir=folder){
 const db=connect(dir,true),data={families:{}}
 try{
  db.exec('BEGIN')
  data.meta=JSON.parse(db.prepare('SELECT payload FROM metadata WHERE id=1').get().payload)
  data.meta.questCatalog??=require('./quests.json')
  if(data.meta.version!==1)throw Error('请用舰队助手重新同步图鉴')
  for(const t of tables){
   data[t]={}
   for(const {payload} of db.prepare('SELECT payload FROM '+t+' ORDER BY id').all()){
    const m=JSON.parse(payload)
    data[t][m.id]=m
    if(t==='ships')(data.families[m.family]??=[]).push(m.id)
   }
  }
 }finally{db.close()}
 return expose(data,dir)
}
const icons=require('./equipment-icons')
function readTraining(dir=folder){
 if(exists(dir))return readGoals(dir).training
 const file=path.join(dir,'training-goals.json')
 return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{}
}
function saveTraining(goals,dir=folder){
 const file=path.join(dir,'training-goals.json')
 if(!goals||typeof goals!=='object'||Array.isArray(goals)||Object.keys(goals).length>3000)throw Error('培养目标格式无效')
 const out={}
 for(const [id,g] of Object.entries(goals)){
  if(!/^[1-9]\d{0,9}$/.test(id)||!g)throw Error('舰娘实例无效')
  const key=g.target?'target':'level',n=g[key]
  if(!Number.isInteger(n)||n<1||n>(key==='target'?1500:999))throw Error('培养目标无效')
  out[id]={[key]:n}
 }
 if(exists(dir))return writeGoals([...new Set([...Object.keys(readTraining(dir)),...Object.keys(out)])].map(id=>['training',id,out[id]||null]),dir)
 fs.writeFileSync(file+'.tmp',JSON.stringify(out))
 fs.renameSync(file+'.tmp',file)
}
function exportPage(data,dir=folder){
 const source=n=>fs.readFileSync(path.join(__dirname,n),'utf8')
 const seed=path.join(dir,'development-goals.json')
 const imports=fs.existsSync(seed)?JSON.parse(fs.readFileSync(seed,'utf8')):null
 const {account,...publicMeta}=data.meta
 const payload=JSON.stringify([{...data,meta:publicMeta},icons(),{offline:true,imports,targets:readGoals(dir),training:readTraining(dir)}]).replace(/</g,'\\u003c')
 const wall='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'yuudachi.png')).toString('base64')
 const page='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src \'self\' file: data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'"><title>舰队图鉴 · 本地数据库</title><style>body{margin:0;background:#1b222a}  .atlas .wallLayer,.atlas .wallPreview{background-image:url("'+wall+'")}'+source('atlas.css')+'</style><main id="atlas"></main><script>'+source('training.js')+'\n'+source('fit.js')+'\n'+source('query.js')+'\n'+source('background.js')+'\n'+source('training-view.js')+'\n'+source('view.js')+'\n;mountAtlas(document.querySelector("main"),...'+payload+')</script></html>'
 const dest=path.join(dir,'舰队图鉴.html')
 fs.writeFileSync(dest+'.tmp',page)
 fs.renameSync(dest+'.tmp',dest)
 return dest
}
let unsubscribe,timer,detachEvents
const modelCache={}
const watchers=new Set()
function onSnapshot(fn){watchers.add(fn);return ()=>watchers.delete(fn)}
function sync(s,dir=folder,force=false){
 const cache=dir===folder?modelCache:null
 const data=build(s,undefined,cache)
 const result=layers.save(data,dir,cache?.key)
 if(cache)cache.key=result.mk
 if(force||result.masterChanged||!fs.existsSync(path.join(dir,'舰队图鉴.html')))exportPage(data,dir)
 if(dir===folder&&result.changed){
  for(const fn of watchers)try{fn(data)}catch(e){console.warn('图鉴库存推送失败',e.message)}
 }
 return data
}
function start(store){
 if(unsubscribe)return
 let refs=[]
 function changed(){
  const s=store.getState(),i=s.info
  const next=[s.const?.$shipTypes,s.const?.$equipTypes,s.const?.$equipShip,s.const?.$shipUpgrades,i?.basic?.api_member_id,i?.quests,s.ext?.['poi-plugin-quest-info-2']?._?.questList,s.const?.$missions,s.const?.$ships,s.const?.$equips,i?.ships,i?.equips,i?.fleets,i?.airbase,i?.repairs,i?.resources,i?.useitems,i?.basic?.api_max_chara,i?.basic?.api_fcoin,s.const?.$useitems]
  if(next.every((v,j)=>v===refs[j]))return
  refs=next
  clearTimeout(timer)
  timer=setTimeout(()=>{
   try{
    const current=store.getState()
    if(current.info?.basic?.api_member_id&&!current.sortie?.sortieStatus?.some(Boolean))sync(current)
   }
   catch(e){console.warn('图鉴保留旧快照',e.message)}
  },2400)
 }
 if(typeof window!=='undefined'&&window.addEventListener){
  const receive=e=>{
   try{
    const s=store.getState(),result=require('./events').classify(e.detail,s)
    if(result&&s.info?.basic?.api_member_id)layers.record(folder,...result,s.info.basic.api_member_id)
   }catch(err){console.warn('图鉴历史记录失败',err.message)}
  }
  window.addEventListener('game.response',receive)
  detachEvents=()=>window.removeEventListener('game.response',receive)
 }
 unsubscribe=store.subscribe(changed)
 changed()
}
function stop(){detachEvents?.();detachEvents=null;clearTimeout(timer);unsubscribe?.();unsubscribe=null}
function goalDelta(base,local){
 const changes=[]
 for(const k of goals.kinds){
  const a=base[k],b=local[k]
  for(const id of new Set([...Object.keys(a),...Object.keys(b)]))
   if(!require('util').isDeepStrictEqual(a[id],b[id]))changes.push([k,id,b[id]??null])
 }
 return changes
}
module.exports={settings,history,migrate,legacyOpen,goalDelta,readGoals,writeGoals,setGoal,importGoals,relations,onSnapshot,readTraining,saveTraining,open,save,sync,build,query,exportPage,folder,icons,start,stop,live:s=>expose(build(s),folder)}
