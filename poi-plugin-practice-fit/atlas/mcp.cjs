'use strict'
const atlas=require('./index')
const id={type:'integer',minimum:1},text={type:'string'}
const kind={type:'string',enum:['ships','gear']}
const definitions=[]
const handlers=new Map()
function tool(name,description,properties,required,fn){
 definitions.push({name,description,inputSchema:{type:'object',properties,required,additionalProperties:false},annotations:{readOnlyHint:true}})
 handlers.set(name,args=>{
  if(required.some(k=>args[k]==null))throw Error('缺少参数')
  for(const [k,v] of Object.entries(args)){
   const p=properties[k]
   if(!Object.hasOwn(properties,k)||(p.type==='integer'?(!Number.isSafeInteger(v)||v<p.minimum||v>p.maximum):typeof v!==p.type)||p.enum&&!p.enum.includes(v))throw Error('参数无效 '+k)
  }
  return fn(args)
 })
}
tool('expeditions','按名称或编号、最长分钟数、海域、状态或奖励查询远征，hourly 为每小时毛收益',{q:text,minutes:id,area:id,hourly:{type:'boolean'},scope:{type:'string',enum:['active','combat','safe','monthly','1','3','4']}},[],args=>{
 const a=atlas.open(undefined,"expeditions"),rows=a.expeditions(args)
 return {updated:a.db.meta.updated,rows:rows.map(r=>args.q?r:{no:r.no,name:r.name,minutes:r.minutes,fleet:r.fleet,back:r.back,risk:r.risk,resources:[r.fuel,r.ammo,r.steel,r.bauxite]})}
})
tool('quests','查询任务。q 可填 #编号、代号、海域、名称或奖励。每页 30 项，month 为年常更新月。',{q:text,period:text,type:text,scope:{type:'string',enum:['周期','可见','已接','达成']},month:{...id,maximum:12},offset:{type:'integer',minimum:0}},[],args=>{
 const a=atlas.open(undefined,"quests"),rows=a.quests(args),start=args.offset||0
 return {updated:a.db.meta.updated,total:rows.length,rows:rows.slice(start,start+30).map(r=>rows.length===1?r:{id:r.id,code:r.code,name:r.name,type:r.type,period:r.period,month:r.month,status:r.status,tracked:r.tracked})}
})
tool('quest_tree','查询任务前置 pre 或后续 post 树，未确认状态不等于未完成',{id,direction:{type:'string',enum:['pre','post']},depth:{...id,maximum:6}},['id'],({id,direction,depth})=>atlas.open(undefined,"quests").questTree(id,direction,depth))
let cached,stamp
function catalog(){
 const fs=require('node:fs'),path=require('node:path')
 const fingerprint=()=>['master.db','port.db','fleet.sqlite'].map(file=>{
  const stat=fs.statSync(path.join(atlas.folder,file),{throwIfNoEntry:false,bigint:true})
  return stat?.mtimeNs
 }).join('/')
 const key=fingerprint()
 if(!cached||stamp!==key){
  cached=atlas.open()
  stamp=fingerprint()===key?key:null
 }
 return cached
}
const offset={type:'integer',minimum:0}
tool('search','按名称查舰娘或装备、母港库存，每页 30 条',{kind,q:text,offset},['kind'],({kind,q='',offset=0})=>{
 const a=catalog(),rows=a.search(kind,{q})
 return {updated:a.db.meta.updated,total:rows.length,offset,rows:rows.slice(offset,offset+30).map(({id,name,zh,type,count,free,maxLevel})=>({id,name,zh,type,count,free,maxLevel}))}
})
tool('detail','查询舰娘或装备主数据 ID 对应的图鉴详情与库存',{kind,id},['kind','id'],({kind,id})=>{
 const a=catalog()
 if(!a.db[kind][id])throw Error('未收录该编号')
 return {updated:a.db.meta.updated,item:a.detail(kind,id)}
})
tool('history','按时间倒序读取本机记录，before 为上一页最后一条的 ID',{kind:{type:'string',enum:['battle','departure','expedition','resources','quest_ready','quest_claimed']},limit:{...id,maximum:500},before:id},[],args=>atlas.history(args))
tool('goals','读取培养、开发、改修及牧场目标',{},[],()=>atlas.readGoals())
tool('relations','按舰娘、装备主数据 ID 或任务编号反查加成、适重、来源及改修。每类独立分页，默认未婚单件。',{by:{type:'string',enum:['ship','gear','quest']},id,count:{...id,maximum:4},married:{type:'boolean'},offset},['by','id'],({by,id,count,married,offset=0})=>{
 const r=atlas.relations({[by]:id,count,married})
 return Object.fromEntries(Object.entries(r).map(([k,v])=>[k,{total:v.length,offset,rows:v.slice(offset,offset+20)}]))
})
const send=obj=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...obj})+'\n')
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
 let req
 try{req=JSON.parse(line)}catch{return send({id:null,error:{code:-32700,message:'Parse error'}})}
 if(!req||req.jsonrpc!=='2.0'||typeof req.method!=='string')return send({id:null,error:{code:-32600,message:'Invalid request'}})
 const {id,method,params:p}=req
 if(id===undefined)return
 const reply=result=>send({id,result})
 if(method==='initialize')return reply({protocolVersion:['2024-11-05','2025-03-26','2025-06-18','2025-11-25'].includes(p?.protocolVersion)?p.protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'fleet-atlas',version:'1.0.0'}})
 if(method==='ping')return reply({})
 if(method==='tools/list')return reply({tools:definitions})
 if(method!=='tools/call')return send({id,error:{code:-32601,message:'Method not found'}})
 if(!handlers.has(p?.name))return send({id,error:{code:-32602,message:'Unknown tool'}})
 try{const data=handlers.get(p.name)(p.arguments??{});reply({content:[{type:'text',text:JSON.stringify(data)}]})}
 catch(e){reply({isError:true,content:[{type:'text',text:e.message}]})}
})
