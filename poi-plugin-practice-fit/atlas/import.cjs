'use strict'
// Read selected literal fields only. Never execute external Lua or templates.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process')
const {open,folder}=require('./index')
const {catalog,cost}=require('../../poi-wiki/recipes')
const db=open().db
function read(title,file){
 const url='https://zh.kcwiki.cn/wiki/'+encodeURIComponent(title)+'?action=raw'
 const data=process.argv.includes('--cached')?fs.readFileSync(path.join(folder,file),'utf8'):execFileSync('curl.exe',['-fsSL','--max-time','45',url],{maxBuffer:16000000,encoding:'utf8',windowsHide:true})
 return data.replace(/\r/g,'')
}
const text=(x,key)=>x.split('["'+key+'"] = ')[1]?.split('\n')[0].replace(/,$/,'').replace(/^"|"$/g,'')
const records=x=>x.split(/^(?:\t|    )\["[^"]+"\] = \{/m).slice(1).map(line=>[Number(text(line,'ID')),line])
const ships={},gear={}
for(const [id,line] of records(read('模块:舰娘数据','舰娘数据.lua'))){
 const raw=line.match(/初期装备"\] = \{([\s\S]*?)\n\t\t\t\}/)?.[1]??''
 const slots=[]
 for(const [v] of raw.matchAll(/\{[^{}]*\}|-?\d+/g)){
  if(v.startsWith('{')){
   const item=Number(v.match(/["']id["']\]\s*=\s*(\d+)/)?.[1])
   const star=Number(v.match(/["']star["']\]\s*=\s*(\d+)/)?.[1])
   if(!item||!Number.isInteger(star))throw Error('无法识别星级 '+id)
   slots.push({item,star})
  }else slots.push(+v>0?{item:+v,star:0}:null)
 }
 const stats={}
 for(const key of ['回避','对潜','索敌']){
  const a=line.split('["'+key+'"] = {')[1]?.split('}')[0].match(/-?\d+/g)?.map(Number)
  if(a?.length===2)stats[key]=a
 }
 const m=db.ships[id]
 if(!m)continue
 if(slots.length!==m.slots.length||slots.some(k=>k&&!db.gear[k.item]))throw Error('槽位差异 '+id+' '+m.name)
 ships[id]={name:text(line,'日文名'),zh:text(line,'中文名'),stats,slots,remodel:text(line,'改造前')!=='-1',artist:text(line,'画师'),voice:text(line,'声优')}
}
for(const [id,line] of records(read('模块:舰娘装备数据改','装备.lua'))){
 if(db.gear[id])gear[id]={name:text(line,'日文名'),zh:text(line,'中文名'),develop:({'1':true,'0':false})[text(line,'开发')]??null,quests:[],routes:[]}
}
const tasks=read('任务','任务.txt').replace(/<!--(?!\s*\d+\s*-->)[\s\S]*?-->/g,'')
let num=0
for(const block of tasks.split(/\{\{任务表\s*\|/).slice(1)){
 const no=Number(block.slice(0,140).match(/<!--\s*(\d+)\s*-->/)?.[1])||undefined
 const code=block.match(/编号\s*=\s*([A-Za-z0-9-]+)/)?.[1]
 for(const a of block.split('{{装备获取途径/来源').slice(1)){
  const id=Number(a.match(/\|装备\s*=\s*(\d+)/)?.[1])
  const src=a.match(/任务#([^|]+)\|([^\]]+)\]\]/)
  if(!gear[id]||!src)continue
  const line=a.split('|备注=')[0]
  const quest={origin:'任务表',code:src[1],no:code===src[1]?no:undefined,title:src[2],period:line.match(/\|周期=([^|]+)/)?.[1],count:Number(line.match(/\|数量=(\d+)/)?.[1])||1,star:Number(line.match(/\|改修=(?:★\+?)?(\d+)/)?.[1])||0,choice:/选/.test(line.split('|说明=')[1]||'')}
  gear[id].quests.push(quest);num++
 }
}
// Separate regular sources from event and ranking history. The wiki uses
// literal one-line records; ignore generated summary totals and never eval Lua.
const clean=s=>s.replace(/<br\s*\/?>/gi,' · ').replace(/<[^>]*>|'{2,}/g,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g,'$1').replace(/\{\{([^|}]+)(?:\|[^}]*)?\}\}/g,'$1').trim()
let coverage=0
for(const part of ['001-199','200-399','400-599']){
 const source=read('模块:装备获取途径/data/'+part,part+'.lua')
 for(const [,key,body] of source.matchAll(/^\s*\[(\d+)\] = \{([\s\S]*?)^\t\},/gm)){
  const m=gear[+key]
  if(!m)continue
  coverage++
  m.first=body.match(/first = "([^"]+)"/)?.[1]
  m.history=[];m.regular=[]
  for(const row of body.split('\n').filter(x=>x.includes('{ way = '))){
   const a=Object.fromEntries(Array.from(row.matchAll(/(\w+) = ("(?:[^"\\]|\\.)*"|\d+)/g),x=>[x[1],x[2].replace(/^"|"$/g,'')]))
   if(!a.way||a.way.includes('[[#'))continue
   const entry={way:clean(a.way),note:clean(a.note||''),count:+a.qty||1,star:a.star||'0',type:a.type,period:a.period}
   const code=a.code||a.way.match(/任务#([^|]+)/)?.[1]
   if(a.type==='战果'||a.type==='活动'||a.period==='期间限定'){m.history.push(entry);continue}
   if(code){
    const q=m.quests.find(x=>x.code===code)
    if(q){
     q.note=entry.note;q.origin='任务表＋来源表'
     const star=Number(entry.star.replace(/\D/g,''))||0
     if((a.qty&&entry.count!==q.count)||(a.star&&star!==q.star))q.alternate={count:entry.count,star}
     continue
    }
    if(!/^(?:[A-G](?:y|m|q|w|d)?\d+)$/i.test(code)){m.history.push({...entry,code});continue}
    m.quests.push({origin:"来源表",code,title:entry.way,period:a.period||entry.way.match(/年常|季常|月常|周常|日常/)?.[0],choice:/选/.test(entry.note),count:entry.count,star:Number(entry.star.replace(/\D/g,''))||0,note:entry.note})
   }else if(a.way==='开发')m.development=entry.note
   else m.regular.push(entry)
  }
 }
}
if(coverage<580)throw Error('来源表不完整')
console.log('来源表',coverage,'历史记录',Object.values(gear).flatMap(m=>m.history||[]).length)
const wiki=require('../../poi-wiki/wiki.json')
const book=catalog(wiki.items,require('../../poi-wiki/master.json'))
for(const r of book.rows){
 if(!gear[r.id]||r.to&&!gear[r.to])throw Error('未知装备编号 '+r.id)
 const sum=cost([r],0,r.to?11:10)
 gear[r.id].routes.push({...r.g,target:r.to,start:r.start,screws:sum.螺丝,safe:sum.螺丝确保,
  materials:r.stages.map(st=>st.parts.filter(([k])=>typeof k==='number'))})
}
const canonical=name=>name.normalize('NFKC').replace(/\s/g,'').replace(/é/g,'e').replace(/对空电探/g,'対空電探')
for(const [key,rows] of Object.entries({ships,gear})){
 const mismatch=Object.keys(rows).filter(id=>{
  const w=rows[id].name,p=db[key][id].name
  if(key==='ships'&&p==='宗谷'&&['宗谷灯台補給','宗谷南極観測','宗谷特務艦'].includes(w))return false
  return canonical(w)!==canonical(p)
 })
 console.log(key,Object.keys(rows).length,'名称差异',mismatch.length,mismatch.slice(0,12).map(id=>[id,rows[id].name,db[key][id].name]))
 if(mismatch.length)throw Error('主数据名称冲突，保留旧版')
 if(Object.keys(rows).length<Object.keys(db[key]).length)throw Error('主数据未覆盖，保留旧版')
}
if(num<500||book.rows.length<380||Object.values(gear).flatMap(m=>m.history||[]).length<2400)throw Error('缺少来源或改修分支')
console.log('任务来源',num,'改修分支',book.rows.length)
const output=path.join(__dirname,'reference.json')
fs.writeFileSync(output+'.tmp',JSON.stringify({date:process.argv.includes('--cached')?require('./reference.json').date:new Date().toISOString().slice(0,10),wiki:wiki.date,ships,gear}))
fs.renameSync(output+'.tmp',output)
