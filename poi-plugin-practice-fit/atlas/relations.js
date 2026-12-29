'use strict'
const fitFactory=require('./fit')
function matches(g,s){
 const c=s.classId,t=s.typeId
 if(g.includes('轻巡'))return t===3&&!(g.includes('阿贺野')&&c===41||g.includes('大淀')&&c===52||g.includes('Atlanta')&&c===99)
 if(g==='水上机母舰')return t===16
 if(g.startsWith('重巡'))return [5,6].includes(t)||s.name==='三隈改二特'
 if(g.startsWith('塔什干'))return /^(Ташкент|Верный)/.test(s.name)
 if(g.startsWith('Fletcher'))return c===91||/^Samuel B/.test(s.name)
 return c===({'阿贺野型':41,'大淀':52,Atlanta:99,'睦月型':28,'J 级':82,'J 级 · 声呐':82})[g]&&c!=null
}
function index(db,data){
 const ships=Object.values(data.ships).map(s=>({...s,copies:[]}))
 const gear=Object.values(data.gear)
 const signature=require('crypto').createHash('sha256').update(JSON.stringify([fitFactory.toString(),matches.toString(),
 ships.map(s=>[s.id,s.name,s.classId,s.typeId,s.stats]),gear.map(g=>[g.id,g.bonuses,g.routes,g.grants,g.quests,g.from,g.history,g.regular,g.develop,g.development])])).digest('hex')
 db.exec(`CREATE TABLE IF NOT EXISTS relation_version(hash TEXT);
 CREATE TABLE IF NOT EXISTS bonus_rules(gear_id INTEGER,rule_no INTEGER,kind TEXT,stats TEXT,conditions TEXT,PRIMARY KEY(gear_id,rule_no));
 CREATE TABLE IF NOT EXISTS bonus_ships(gear_id INTEGER,rule_no INTEGER,ship_id INTEGER,PRIMARY KEY(gear_id,rule_no,ship_id));
 CREATE INDEX IF NOT EXISTS bonus_reverse ON bonus_ships(ship_id);
 CREATE TABLE IF NOT EXISTS fit_rules(id INTEGER PRIMARY KEY,gear_id INTEGER,gun_count INTEGER,married INTEGER,group_name TEXT,phase TEXT,modifier REAL,note TEXT);
 CREATE INDEX IF NOT EXISTS fit_gear ON fit_rules(gear_id,gun_count,married);
 CREATE TABLE IF NOT EXISTS fit_ships(rule_id INTEGER,ship_id INTEGER,PRIMARY KEY(rule_id,ship_id));
 CREATE INDEX IF NOT EXISTS fit_reverse ON fit_ships(ship_id);
 CREATE TABLE IF NOT EXISTS gear_sources(gear_id INTEGER,kind TEXT,ship_id INTEGER,quest_id INTEGER,code TEXT,source_gear INTEGER,detail TEXT);
 CREATE INDEX IF NOT EXISTS src_item ON gear_sources(gear_id);
 CREATE INDEX IF NOT EXISTS src_ship ON gear_sources(ship_id);
 CREATE INDEX IF NOT EXISTS src_quest ON gear_sources(quest_id);
 CREATE INDEX IF NOT EXISTS src_from ON gear_sources(source_gear);
 CREATE TABLE IF NOT EXISTS upgrade_edges(gear_id INTEGER,branch INTEGER,target_id INTEGER,recipe TEXT,PRIMARY KEY(gear_id,branch));
 CREATE INDEX IF NOT EXISTS edge_reverse ON upgrade_edges(target_id);
 CREATE TABLE IF NOT EXISTS upgrade_inputs(gear_id INTEGER,branch INTEGER,stage INTEGER,item_id INTEGER,qty INTEGER);
 CREATE INDEX IF NOT EXISTS input_reverse ON upgrade_inputs(item_id);
 CREATE INDEX IF NOT EXISTS input_gear ON upgrade_inputs(gear_id);`)
 if(db.prepare('SELECT hash FROM relation_version').get()?.hash===signature)return
 db.exec(`DELETE FROM relation_version;DELETE FROM bonus_rules;DELETE FROM bonus_ships;DELETE FROM fit_rules;DELETE FROM fit_ships;
 DELETE FROM gear_sources;DELETE FROM upgrade_edges;DELETE FROM upgrade_inputs;
 INSERT INTO upgrade_edges SELECT * FROM improvement_routes;
 INSERT INTO upgrade_inputs SELECT e.gear_id,e.branch,s.key,m.value->>0,m.value->>1 FROM upgrade_edges e,json_each(e.recipe,'$.materials') s,json_each(s.value) m WHERE m.type='array';
 INSERT INTO gear_sources SELECT gear_id,kind,d->>'ship',d->>'no',d->>'code',d->>'item',d FROM
 (SELECT gear_id,kind,CASE WHEN json_valid(source) THEN source ELSE json_quote(source) END d FROM equipment_sources);`)
 const insert=(t,n)=>db.prepare('INSERT INTO '+t+' VALUES('+Array(n).fill('?').join(',')+')')
 const rule=insert('bonus_rules',5),bonus=insert('bonus_ships',3),fit=insert('fit_rules',8),link=insert('fit_ships',2)
 const api=fitFactory({...data,ships:Object.fromEntries(ships.map(s=>[s.id,s]))})
 for(const g of gear){
  for(const [i,r] of (g.bonuses||[]).entries()){
   rule.run(g.id,i,r.kind||'',JSON.stringify(r.stats||{}),JSON.stringify(r))
   if(!r.unmapped?.length)for(const id of new Set(r.ships||[]))bonus.run(g.id,i,id)
  }
  if(!api.hasFit(g.id))continue
  for(const married of [false,true])for(let n=1;n<=4;n++){
   for(const r of api.fit(g.id,{count:n,married}).rows){
    const id=fit.run(null,g.id,n,+married,r.group,r.phase,r.value??null,r.note||'').lastInsertRowid
    for(const ship of r.ships||ships.filter(s=>matches(r.group,s)).map(s=>s.id))link.run(id,ship)
   }
  }
 }
 insert('relation_version',1).run(signature)
}
function search(db,{gear,ship,quest,count=1,married=false}){
 if([gear,ship,quest].filter(x=>x!=null).length!==1||![1,2,3,4].includes(count))throw Error('指定一种查询编号，数量为 1～4')
 const rows=(sql,...args)=>db.prepare(sql).all(...args).map(r=>{
  for(const k of ['recipe','detail','stats','conditions'])if(r[k]!=null)r[k]=JSON.parse(r[k])
  return r
 })
 if(quest!=null)return {sources:rows('SELECT * FROM gear_sources WHERE quest_id=? OR code=?',quest,String(quest))}
 const id=+(gear??ship),by=gear!=null?'gear_id':'ship_id'
 return {
  bonuses:rows('SELECT * FROM bonus_rules LEFT JOIN bonus_ships USING(gear_id,rule_no) WHERE '+by+'=?',id),
  fit:rows('SELECT f.*,s.ship_id FROM fit_rules f LEFT JOIN fit_ships s ON f.id=s.rule_id WHERE '+by+'=? AND gun_count=? AND married=?',id,count,+!!married),
  sources:rows('SELECT * FROM gear_sources WHERE '+by+'=?',id),
  ...(gear==null?{}:{
   routes:rows('SELECT * FROM upgrade_edges WHERE gear_id=?',id),
   from:rows('SELECT * FROM upgrade_edges WHERE target_id=?',id),
   inputs:rows('SELECT * FROM upgrade_inputs WHERE gear_id=?',id),
   usedBy:rows('SELECT * FROM upgrade_inputs WHERE item_id=?',id)
  })
 }
}
module.exports={index,search}
