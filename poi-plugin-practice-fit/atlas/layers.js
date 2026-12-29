'use strict'
const {DatabaseSync}=require('node:sqlite')
const path=require('node:path'),fs=require('node:fs')
const goals=require('./goals')
const files=['master.db','port.db','user.db','history.db']
const stringify=JSON.stringify
const digest=x=>require('node:crypto').createHash('sha256').update(stringify(x)).digest('hex')
const has=(dir,file)=>fs.existsSync(path.join(dir,file))
function connect(dir,file,readOnly=true){
 const db=new DatabaseSync(path.join(dir,file),{readOnly})
 db.exec('PRAGMA busy_timeout=2500')
 return db
}
function use(dir,file,fn,ro=true){
 const db=connect(dir,file,ro)
 try{return fn(db)}finally{db.close()}
}
function attach(db,dir,name,file=name+'.db'){
 if(!has(dir,file))throw Error('缺少数据层 '+file)
 db.prepare('ATTACH DATABASE ? AS '+name).run(path.join(dir,file))
}
function read(db,table){
 return Object.fromEntries(db.prepare('SELECT id,payload FROM '+table+' ORDER BY id').all().map(r=>[r.id,JSON.parse(r.payload)]))
}
function put(db,t,rows){
 const old=new Map(db.prepare('SELECT id,payload FROM '+t).all().map(r=>[r.id,r.payload]))
 const insert=db.prepare('INSERT INTO '+t+'(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload')
 for(const [key,value] of Object.entries(rows)){
  if(value===undefined)continue
  const id=/^\d+$/.test(key)?+key:key,json=stringify(value)
  if(old.get(id)!==json)insert.run(id,json)
  old.delete(id)
 }
 if(old.size){
  const del=db.prepare('DELETE FROM '+t+' WHERE id=?')
  for(const id of old.keys())del.run(id)
 }
}
const fields=['copies','count','free','locked','total','maxLevel']
function split(data,includeMaster){
 const {questState,stock,shop,expeditions,updated,account,resources,fleets,...reference}=data.meta
 const port={units:data.units,items:data.items,ship_stock:{},gear_stock:{},state:{questState,stock,account,resources,fleets}}
 const master={ships:{},gear:{},reference}
 for(const [t,to] of [['ships','ship_stock'],['gear','gear_stock']]){
  for(const row of Object.values(data[t])){
   const state={}
   for(const k of fields)if(row[k]!==undefined)state[k]=row[k]
   port[to][row.id]=state
   if(includeMaster){
    const copy={...row}
    for(const k of fields)delete copy[k]
    master[t][row.id]=copy
   }
  }
 }
 if(expeditions){
  if(includeMaster)reference.expeditions=expeditions.map(({fleet,back,...r})=>r)
  port.state.missions=Object.fromEntries(expeditions.map(({id,fleet,back})=>[id,{fleet,back}]))
 }
 if(shop){
  if(includeMaster)reference.shop=shop.map(({owned,capacity,parts,...r})=>({...r,parts:parts.map(({owned,...p})=>p)}))
  port.state.products=Object.fromEntries(shop.map(({id,owned,capacity,parts})=>[id,{owned,capacity,amounts:parts.map(p=>p.owned)}]))
 }
 return {master,port,updated}
}
function merge(reference,state){
 const {missions,products,...other}=state
 const meta={...reference,...other}
 if(meta.expeditions)meta.expeditions=meta.expeditions.map(r=>({...r,...missions?.[r.id]}))
 if(meta.shop)meta.shop=meta.shop.map(r=>{
  const {amounts,...stock}=products?.[r.id]||{}
  return {...r,...stock,parts:r.parts.map((p,i)=>({...p,owned:amounts?.[i]}))}
 })
 return meta
}
function snapshot(db,mode='full'){
 const subset=mode==='inventory'?['shop','expeditions','stock','questState','updated','products','missions']:mode==='quests'?['questCatalog','questState','updated']:mode==='expeditions'?['expeditions','missions','updated']:null
 function meta(table){
  if(!subset)return read(db,table)
  const sql='SELECT id,payload FROM '+table+' WHERE id IN ('+subset.map(()=>'?').join(',')+')'
  return Object.fromEntries(db.prepare(sql).all(...subset).map(r=>[r.id,JSON.parse(r.payload)]))
 }
 const data={meta:merge(meta('reference'),meta('port.state')),families:{},ships:{},gear:{},units:{},items:{}}
 if(subset&&mode!=='inventory')return data
 data.units=read(db,'port.units');data.items=read(db,'port.items')
 for(const [t,to] of [['ships','ship_stock'],['gear','gear_stock']]){
  const counts=read(db,'port.'+to)
  if(mode==='inventory'){data[t]=counts;continue}
  data[t]=read(db,t)
  for(const m of Object.values(data[t])){
   Object.assign(m,counts[m.id])
   if(t==='ships')(data.families[m.family]??=[]).push(m.id)
  }
 }
 return data
}
function load(dir,mode){
 return use(dir,'master.db',db=>{
  attach(db,dir,'port');db.exec('BEGIN')
  return snapshot(db,mode)
 })
}
function event(db,kind,value,at=new Date().toISOString(),prefix=''){
 db.prepare('INSERT INTO '+prefix+'events(at,kind,payload) VALUES(?,?,?)').run(at,kind,stringify(value))
}
function history(dir,{kind,limit=50,before=Number.MAX_SAFE_INTEGER}={}){
 if(!Number.isSafeInteger(limit)||limit<1||limit>500||!Number.isSafeInteger(before))throw Error('历史分页参数无效')
 return use(dir,'history.db',db=>db.prepare('SELECT * FROM events WHERE id<? AND (? IS NULL OR kind=?) ORDER BY id DESC LIMIT ?').all(before,kind??null,kind??null,limit).map(r=>({...r,payload:JSON.parse(r.payload)})))
}
function record(dir,kind,data,account){
 if(account&&has(dir,'port.db')){
  const owner=use(dir,'port.db',db=>db.prepare('SELECT payload FROM state WHERE id=?').get('account'))
  if(owner&&String(JSON.parse(owner.payload))!==String(account))return
 }
 if(!has(dir,'history.db'))return
 return use(dir,'history.db',db=>event(db,kind,data),false)
}
function initialize(db){
 db.exec(`CREATE TABLE IF NOT EXISTS reference(id TEXT PRIMARY KEY,payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ships(id INTEGER PRIMARY KEY,payload TEXT NOT NULL,name TEXT GENERATED ALWAYS AS (json_extract(payload,'$.name')));
 CREATE TABLE IF NOT EXISTS gear(id INTEGER PRIMARY KEY,payload TEXT NOT NULL,name TEXT GENERATED ALWAYS AS (json_extract(payload,'$.name')));
 CREATE TABLE IF NOT EXISTS port.units(id INTEGER PRIMARY KEY,payload TEXT NOT NULL,master INTEGER GENERATED ALWAYS AS (json_extract(payload,'$.master')));
 CREATE TABLE IF NOT EXISTS port.items(id INTEGER PRIMARY KEY,payload TEXT NOT NULL,master INTEGER GENERATED ALWAYS AS (json_extract(payload,'$.master')));
 CREATE TABLE IF NOT EXISTS port.ship_stock(id INTEGER PRIMARY KEY,payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS port.gear_stock(id INTEGER PRIMARY KEY,payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS port.state(id TEXT PRIMARY KEY,payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS port.revisions(id INTEGER PRIMARY KEY,master TEXT,port TEXT);
 CREATE TABLE IF NOT EXISTS history.events(id INTEGER PRIMARY KEY,at TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS history.events_kind ON events(kind,id);`)
}
function save(data,dir,staticKey){
 fs.mkdirSync(dir,{recursive:true})

 const present=files.filter(file=>has(dir,file))
 if(present.length&&present.length!==files.length)throw Error('数据层缺失，未重建或覆盖，请检查 '+files.filter(f=>!has(dir,f)).join(', '))
 for(const file of files)if(!has(dir,file))connect(dir,file,false).close()
 const db=connect(dir,'master.db',false)
 try{
  attach(db,dir,'port');attach(db,dir,'history')
  db.exec('BEGIN IMMEDIATE')
  initialize(db)
  const rev=db.prepare('SELECT * FROM port.revisions WHERE id=1').get()
  const {master,port,updated}=split(data,!staticKey||staticKey!==rev?.master)
  const mk=staticKey||digest(master),pk=digest(port)
  const masterChanged=mk!==rev?.master
  if(masterChanged){
   for(const t of ['ships','gear','reference'])put(db,t,master[t])
   require('./views')(db)
   require('./relations').index(db,data)
  }
  const changed=masterChanged||pk!==rev?.port
  if(changed){
   const old=read(db,'port.state')
   if(old.account&&port.state.account&&old.account!==port.state.account)throw Error('母港账号不匹配，未覆盖当前数据')
   const time=updated||new Date().toISOString()
   if(rev&&stringify(old.resources??old.stock)!==stringify(port.state.resources??port.state.stock))
    event(db,'resources',port.state.resources??port.state.stock??{},time,'history.')
   for(const [id,r] of Object.entries(port.state.questState?.live||{})){
    if(rev&&r.status==='已达成'&&old.questState?.live?.[id]?.status!=='已达成')event(db,'quest_ready',{id:+id},time,'history.')
   }
   for(const [id,r] of Object.entries(port.state.missions||{})){
    if(rev&&r.fleet&&old.missions?.[id]?.back!==r.back)event(db,'departure',{id:+id,...r},time,'history.')
   }
   port.state.updated=time
   for(const [t,rows] of Object.entries(port))put(db,'port.'+t,rows)
   db.prepare('INSERT OR REPLACE INTO port.revisions VALUES(1,?,?)').run(mk,pk)
  }else data.meta.updated=read(db,'port.state').updated
  if(!rev)use(dir,'user.db',u=>{
   goals.schema(u)
   u.exec('CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY,payload TEXT NOT NULL)')
   if(has(dir,'fleet.sqlite')){
    attach(u,dir,'legacy','fleet.sqlite')
    u.exec('BEGIN IMMEDIATE;INSERT OR IGNORE INTO goals SELECT * FROM legacy.goals;INSERT OR IGNORE INTO goal_imports SELECT * FROM legacy.goal_imports;COMMIT')
   }
  },false)
  db.exec('COMMIT')
  return {changed,masterChanged,mk}
 }finally{db.close()}
}
function settings(db,patch){
 if(patch){
  const limits={blur:[0,24],shade:[0,95],zoom:[70,180]}
  const entries=Object.entries(patch)
  for(const [key,v] of entries){
   if(!Object.hasOwn(limits,key)||!Number.isFinite(v)||v<limits[key][0]||v>limits[key][1])throw Error('显示偏好值无效')
  }
  const stmt=db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload WHERE payload<>excluded.payload')
  for(const [k,v] of entries)stmt.run(k,JSON.stringify(v))
 }
 return read(db,'settings')
}
module.exports={settings,save,load,files,use,has,history,record,merge}
