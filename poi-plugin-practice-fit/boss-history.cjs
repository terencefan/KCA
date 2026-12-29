'use strict'
// Read only. A victory is evidence of a battle result, not quest credit.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
function history(dir,map,since=0){
 const read=name=>zlib.gunzipSync(fs.readFileSync(path.join(dir,name))).toString()
 const rows=[]
 for(const line of read('index11.csv.gz').split(/\r?\n/)){
  const [id,time,area,,kind,rank]=line.split(',')
  if(area!==map||!kind?.includes('(boss)')||!/^\d+$/.test(id)||!(Number(time)>=since))continue
  try{
   const battle=JSON.parse(read(id+'.json.gz'))
   const result=battle.packet.find(p=>p.api_win_rank)
   if(!result||result.api_win_rank!==rank)throw Error('胜级不一致')
   rows.push({id,time:new Date(+time).toLocaleString(),rank,night:battle.packet.some(p=>p.poi_path?.includes('midnight')),ships:battle.fleet.main.map(a=>a.api_id)})
  }catch(e){rows.push({id,error:e.message})}
 }
 return rows
}
if(require.main===module){
 const [map,since='0']=process.argv.slice(2)
 if(!/^\d+-\d+$/.test(map)||!/^\d+$/.test(since))throw Error('请提供海域及可选起始毫秒时间戳')
 console.log(JSON.stringify(history(path.join(process.env.APPDATA,'poi','battle-detail'),map,+since)))
}
module.exports={history}
