'use strict'
const {verify}=require('./config')
const {fleetView}=require('./inventory')
function auditResult(s,p,view=fleetView){
 if(!p.kind)return verify(s,p,view)
 const ids=p.kind==='formation'?p.after:p.ids
 const actual=view(s,p.n-1).ids,raw=Object.values(s.info.fleets)[p.n-1].api_ship
 const rows=[]
 for(let k=0;k<Math.max(ids.length,actual.length,raw.length);k++){
  const expected=ids[k]>0?ids[k]:0
  if((actual[k]>0?actual[k]:0)!==expected||(raw[k]>0?raw[k]:0)!==expected)
   rows.push({level:'error',text:p.n+'队 '+(k+1)+'位 · 预期 '+expected+'，POI 视图 '+actual[k]+'，编成数据 '+raw[k]})
 }
 rows.unshift({level:rows.length?'error':'ok',text:'POI 舰队视图 · 第'+p.n+'队 '+(rows.length?'编成不符':ids.filter(id=>id>0).length+' 艘舰位一致')})
 return rows
}
function finish(s,p,ctl,log,view=fleetView){
 let report
 try{report=auditResult(s,p,view)}
 catch(e){report=[{level:'unknown',text:'舰队视图读取失败 · '+e.message}]}
 ctl.report=report
 if(!report.length||report.some(r=>r.level!=='ok'))throw Error('交叉验算未通过 · '+report.map(r=>r.text).join(' / '))
 log('交叉验算通过 · '+report[0].text)
 return report
}
module.exports={finish,auditResult}
