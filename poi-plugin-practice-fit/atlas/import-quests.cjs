'use strict'
// Rebuild the portable catalog from POI Quest Info 2's bundled data, without loading plugin code.
const fs=require('node:fs'),path=require('node:path')
const dir=process.argv[2]||path.join(process.env.APPDATA,'poi/plugins/node_modules/poi-plugin-quest-info-2')
const map=JSON.parse(fs.readFileSync(path.join(dir,'dist/index.js.map'),'utf8'))
function read(name){
 const i=map.sources.findIndex(x=>x.endsWith('/build/'+name+'.json'))
 if(i<0)throw Error('缺少 '+name)
 return JSON.parse(map.sourcesContent[i])
}
const sc=read('kcanotifyGamedata/quests-scn'),jp=read('kcanotifyGamedata/quests-jp'),wiki=read('kcQuestsData/quests-scn')
const categories=read('questCategory'),links=read('prePostQuest'),codes=read('questCodeMap')
const labels={dailyQuest:'日常',weeklyQuest:'周常',monthlyQuest:'月常',quarterlyQuest:'季常',yearlyQuest:'年常',singleQuest:'单次'}
const types={A:'编成',B:'出击',C:'演习',D:'远征',E:'补给入渠',F:'工厂',G:'改修'}
const rows={}
for(const [key,ids] of Object.entries(categories))for(const id of ids){
 const x=sc[id],w=wiki[id]||{},code=w.code||x.code
 const month=labels[key]==='年常'?Number((x.name+' '+(w.memo2||'')).match(/(1[012]|[1-9])\s*月/)?.[1])||null:null
 const pre=links[id]?.pre??w.pre
 const type=types[x.code.replace(/^(W|L\d+|S)/,'')[0]]||'其他'
 rows[id]={id,code,period:/^L\d/.test(x.code)?'限时':labels[key],month,type,
  name:x.name.replace(/^\([日周月季年]任[^)]*\)\s*/,''),jp:jp[id]?.name,desc:x.desc||w.desc,note:w.memo2||'',
  reward:x.rewards||w.rewards,resources:x.resources?.[0],known:Array.isArray(pre),pre:[],post:[],unknown:[]}
}
for(const row of Object.values(rows)){
 const raw=links[row.id]?.pre??wiki[row.id]?.pre??[]
 for(const code of new Set(raw)){
  const id=codes[code]
  if(rows[id]&&id!==row.id){row.pre.push(id);rows[id].post.push(row.id)}
  else row.unknown.push(code)
 }
}
const list=Object.values(rows)
if(!list.length||!rows[201]||!rows[411])throw Error('任务库不完整')
fs.writeFileSync(path.join(__dirname,'quests.json'),'[\n'+list.map(x=>JSON.stringify(x)).join(',\n')+'\n]')
console.log(list.length,list.reduce((n,r)=>n+r.pre.length,0),list.filter(x=>x.period==='年常'&&!x.month).map(x=>x.id),list.filter(x=>x.type==='其他').map(x=>x.code))
