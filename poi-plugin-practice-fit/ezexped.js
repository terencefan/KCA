'use strict'
const path=require('path')
const {check}=require('./core')
const plugin='poi-plugin-ezexped'
const names={FSLevel:'旗舰等级',ShipCount:'舰数',Morale:'士气',FleetCompo:'舰种',AnyFleetCompo:'舰种组合',TotalLevel:'合计等级',DrumCount:'运输桶',DrumCarrierCount:'携桶舰数'}
function selectors(){
 const file=path.resolve(__dirname,'..',plugin,'selectors','exped-reqs.es')
 const installed=process.env.APPDATA&&path.join(process.env.APPDATA,'poi','plugins','node_modules',plugin,'selectors','exped-reqs.es')
 const api=require.cache[file]?.exports||(installed&&require.cache[installed]?.exports)
 check(typeof api?.mkEReqResultObjectSelectorForFleet==='function','易及远征检查模块未加载')
 return api
}
function inspect(s,{n,id,ids},api){
 const ext=s.ext?.[plugin],data=ext?._
 check(data?.ready===true,'易及远征未就绪')
 const fleet=Object.values(s.info.fleets)[n-1]
 check(fleet?.api_id===n&&!fleet.api_mission[0]&&JSON.stringify(fleet.api_ship.filter(k=>k>0))===JSON.stringify(ids),'队号、舰位或远征状态变化')
 // Never dispatch a Redux action or trust the expedition last viewed in the panel.
 const view={...s,ext:{...s.ext,[plugin]:{...ext,_:{...data,selectedExpeds:{...data.selectedExpeds,[n]:id}}}}}
 const result=(api||selectors()).mkEReqResultObjectSelectorForFleet(n)(view)
 check(result?.id===id&&Array.isArray(result.norm)&&result.norm.length>0,'易及远征航线不符或缺少规则')
 const pass=r=>r?.result?.sat===true
 const failed=result.norm.filter(r=>!pass(r)).map(r=>names[r?.ereq?.type]||r?.ereq?.type||'未知条件')
 check(!failed.length,'常规条件未通过 · '+failed.join('、'))
 check(typeof result.resupply?.result?.sat==='boolean','补给状态未知')
 return {full:pass(result.resupply),bonus:!!result.gs?.length&&result.gs.every(pass),dlc:pass(result.dlc)}
}
function verify(s,t,canSupply=false,api){
 const label='易及远征 · '+t.n+'队 #'+t.id+' · '
 try{
  const r=inspect(s,t,api)
  check(r.full||canSupply,'补给未通过')
  return label+'常规通过 · '+(r.full?'补给通过':'待补给后复核')+' · 大成功条件'+(r.bonus?'满足':'未全满足')+' · 大发'+(r.dlc?'通过':'可优化')
 }catch(e){throw Error(label+e.message)}
}
module.exports={inspect,verify}
