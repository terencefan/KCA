'use strict'
const catalog=require('./quests.json')
const known=new Set(catalog.map(x=>x.id))
module.exports=function questState(s){
 const info=s.info?.quests||{},live={},extra=[]
 const active=info.activeQuests||{}
 const board=Object.values(s.ext?.['poi-plugin-quest-info-2']?._?.questList||{})
 for(const q of [...board,...Object.values(active).map(x=>x.detail)]){
  if(!q?.api_no)continue
  const id=q.api_no
  const status=q.api_state===3?'已达成':active[id]?'进行中':q.api_state===1?'列表可见':'未确认'
  live[id]={status,progress:['','50%','80%'][q.api_progress_flag]||''}
  if(!known.has(id)&&!extra.some(x=>x.id===id))extra.push({id,code:'',name:q.api_title||'#'+id,
   period:({2:'日常',3:'周常',4:'月常'})[q.api_label_type]||'待核',
   type:({1:'编成',2:'出击',3:'演习',4:'远征',5:'补给入渠',6:'工厂',7:'改修',8:'出击',9:'出击',10:'出击'})[q.api_category]||(/廃棄/.test(q.api_detail||'')?'工厂':'其他'),
   desc:(q.api_detail||'').replace(/<br\s*\/?>/gi,' '),resources:q.api_get_material,known:false,pre:[],post:[],unknown:[]})
 }
 for(const [id,r] of Object.entries(info.records||{})){
  const counters=Object.values(r).filter(x=>Number.isFinite(x?.count)&&x.required>0).map(x=>({name:x.description||'',count:x.count,required:x.required}))
  if(!counters.length&&!(r.required>0))continue
  const row=live[id]??={status:'未确认'}
  row.counters=counters
  if(r.required>0&&Number.isFinite(r.count))row.tracked=r.count+'/'+r.required
  else if(counters.length===1)row.tracked=counters[0].count+'/'+counters[0].required
  if(counters.length===1&&r.required===counters[0].required&&Number.isFinite(r.count)&&r.count!==counters[0].count)row.discrepancy=true
 }
 return {live,extra}
}
