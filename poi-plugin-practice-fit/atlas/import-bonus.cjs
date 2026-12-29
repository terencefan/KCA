'use strict'
// Parse literal data tables only, never run downloaded Lua.
const fs=require('fs'),path=require('path')
const ref=require('./reference.json'),dir=require('./index').folder
const read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/\r/g,'')
function literal(src){
 const tokens=src.match(/"(?:\\.|[^"\\])*"|--[^\n]*|-?\d+(?:\.\d+)?|[{}[\]=]|[a-zA-Z]+/g).filter(t=>!t.startsWith('--'))
 let i=0
 function take(){
  const x=tokens[i++]
  if(x==='{'){
   const obj={},arr=[]
   while(i<tokens.length&&tokens[i]!=='}'){
    if(tokens[i]==='['){
     i++;const key=take()
     if(tokens[i++]!==']'||tokens[i++]!=='='||key==='__proto__')throw Error('Bad field '+key)
     obj[key]=take()
    }else arr.push(take())
   }
   if(tokens[i++]!=='}'||arr.length&&Object.keys(obj).length)throw Error('Bad table')
   return arr.length?arr:obj
  }
  if(x.startsWith('"'))return x.slice(1,-1)
  if(Number.isFinite(+x))return +x
  throw Error('Unexpected token '+x)
 }
 return take()
}
const classes=literal(read('shipclass.lua').split('shipclassDataTb = ')[1])
const norm=s=>s.normalize('NFKC').replace(/\s/g,'').toLowerCase()
const names=new Map()
for(const [id,x] of Object.entries(ref.ships))for(const n of [x.zh,x.name].filter(Boolean)){
 const key=norm(n)
 if(!names.has(key))names.set(key,new Set())
 names.get(key).add(+id)
}
const types={'轻型航母':7,'轻空母':7,'正规航母':11,'装甲航母':18,'潜艇':13,'航空潜艇':14,'海防舰':1,'驱逐舰':2,'练习巡洋舰':21,'水上机母舰':16,'轻巡洋舰':3,'重雷装巡洋舰':4,'重巡洋舰':5,'航空巡洋舰':6,'航空战列舰':10,'战列舰':9,'战列巡洋舰':8,'维修舰':19,'潜艇补给舰':20}
const master=require('./index').open().db.ships
const unresolved=new Set(),bonus={}
function resolve(list){
 return [...new Set(list.flatMap(name=>{
  const key=norm(name),group=classes[name.slice(0,-1)]
  if(/[级型]$/.test(name)&&Array.isArray(group))return group.filter(i=>ref.ships[i])
  if(types[name])return Object.values(master).filter(m=>m.typeId===types[name]).map(m=>m.id)
  const ids=names.get(key)
  if(ids?.size===1)return [...ids]
  unresolved.add(name);return []
 }))]
}
for(const record of read('装备.lua').split(/^\t\["[^"]+"\] = \{/m).slice(1)){
 const id=+record.match(/\["ID"\] = (\d+)/)?.[1]
 if(!ref.gear[id])continue
 for(const match of record.matchAll(/^\t{2,4}\["额外收益\d*"\] = \{/gm)){
  const x=literal(record.slice(match.index+match[0].length-1))
  if(!x.收益类型)continue
  const arr=k=>Array.isArray(x[k])?x[k]:[]
  const include=arr('适用舰娘'),exclude=arr('非适用舰娘')
  const denied=resolve(exclude),unmapped=exclude.filter(n=>unresolved.has(n))
  const ships=(include.length&&!include.includes("全舰娘")?resolve(include):[]).filter(i=>!denied.includes(i))
  const rule={include,exclude,ships,denied,unmapped,kind:x.收益类型,stats:x.收益属性,combo:arr('装备组合'),stars:x.改修等级,limit:x.最大数量,shared:x.同组,total:x.累计套装加成}
  ;(bonus[id]??=[]).push(rule)
 }
}
console.log(Object.keys(bonus).length,Object.values(bonus).flat().length,unresolved.size,[...unresolved].slice(0,35))
if(Object.values(bonus).flat().length<1450)throw Error('Incomplete')
fs.writeFileSync(path.join(__dirname,'bonus.json'),JSON.stringify(bonus))
