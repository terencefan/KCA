'use strict'
const kinds=['training','development','improvement','farm']
const empty=()=>Object.fromEntries(kinds.map(k=>[k,{}]))
function schema(db){
 db.exec(`CREATE TABLE IF NOT EXISTS goals(
 kind TEXT NOT NULL CHECK(kind IN ('training','development','improvement','farm')),
 subject INTEGER NOT NULL CHECK(subject>0),payload TEXT NOT NULL CHECK(json_valid(payload)),
 updated_at TEXT NOT NULL,PRIMARY KEY(kind,subject));
 CREATE TABLE IF NOT EXISTS goal_imports(source TEXT PRIMARY KEY, imported_at TEXT NOT NULL)`)
}
function read(db){
 const out=empty()
 if(db.prepare("SELECT 1 FROM sqlite_master WHERE name='goals'").get())
  for(const g of db.prepare('SELECT * FROM goals').all())out[g.kind][g.subject]=JSON.parse(g.payload)
 return out
}
function number(n,max=999){
 if(!Number.isInteger(n)||n<1||n>max)throw Error('目标数值无效')
 return n
}
function validate(kind,id,g){
 if(!kinds.includes(kind)||!/^\d{1,10}$/.test(String(id))||Number(id)<1||String(+id)!==String(id))throw Error('目标类型或编号无效')
 if(g===null)return null
 if(!g||typeof g!=='object'||Array.isArray(g))throw Error('目标格式无效')
 if(kind==='training'||kind==='farm'){
  if(g.target!=null)return {target:number(g.target,1500)}
  if(kind==='training')return {level:number(g.level,999)}
  throw Error('牧场需要目标形态')
 }
 const count=number(g.count)
 if(kind==='improvement')return {stars:number(g.stars,10),count}
 const out={count,basis:g.basis==='owned'?'owned':'spare'}
 if(g.pool!=null){
  if(!Array.isArray(g.pool)||g.pool.length>100)throw Error('替代装备范围无效')
  out.pool=[...new Set(g.pool.map(v=>number(v,10000)))]
 }
 return out
}
function write(db,changes,source){
 if(!Array.isArray(changes)||changes.length>12000)throw Error('目标变更过多')
 db.exec('BEGIN IMMEDIATE')
 try{
  schema(db)
  if(source&&db.prepare('SELECT 1 FROM goal_imports WHERE source=?').get(source)){
   db.exec('COMMIT');return false
  }
  const upsert=db.prepare('INSERT INTO goals VALUES(?,?,?,?) ON CONFLICT(kind,subject) DO '+(source?'NOTHING':'UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at'))
  const del=db.prepare('DELETE FROM goals WHERE kind=? AND subject=?')
  const now=new Date().toISOString()
  for(const [kind,id,g] of changes){
   const value=validate(kind,id,g)
   if(value===null){if(!source)del.run(kind,+id)}
   else upsert.run(kind,+id,JSON.stringify(value),now)
  }
  if(source)db.prepare('INSERT INTO goal_imports VALUES(?,?)').run(source,now)
  db.exec('COMMIT');return true
 }catch(e){db.exec('ROLLBACK');throw e}
}
function migrate(db,legacy){
 const changes=kinds.flatMap(kind=>Object.entries(legacy[kind]||{}).map(([id,g])=>[kind,id,g]))
 return write(db,changes,'poi-local-v1')
}
module.exports={schema,read,empty,validate,write,migrate,kinds}
