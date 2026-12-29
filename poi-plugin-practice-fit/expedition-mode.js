'use strict'
const {check}=require('./core')
const {norm}=require('./config')
const {modes,names}=require('./expedition-presets')
const formation=require('./formation'),exp=require('./expedition'),D=require('./driver')
const fill=require('./expedition-fill')
const fleets=s=>Object.values(s.info.fleets)
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const team=(s,n)=>fleets(s)[n-1].api_ship.filter(id=>id>0)
function preview(s,input){
 const key=input.expeditionMode
 check(Object.hasOwn(modes,key)&&[true,false,undefined].includes(input.dispatch),'选择远征模式')
 const mode=modes[key],dispatch=input.dispatch===true
 const tasks=[],rows=[],blocks=[],changes=[],targets=[],skipped=[],routes={},gear=[]
 const fs=fleets(s),projected=fs.map(f=>({...f,api_ship:f.api_ship.slice()}))
 if(s.sortie?.sortieStatus?.some(Boolean))blocks.push('请先结束出击')
 if(s.sortie?.combinedFlag)blocks.push('请先解除联合舰队')
 const all=mode.ships.flat()
 check(new Set(all).size===all.length,'远征方案有重复舰娘')
 for(const [i,ids] of mode.ships.entries()){
  const n=i+2,f=fs[n-1],id=mode.routes[i],m=s.const.$missions[id]
  check(m&&m.api_time<=mode.limit&&m.api_maparea_id===exp.routes[id][4],'航线或时长与预设不符 #'+id)
  const label=n+'队 · '+String(id).padStart(2,'0')+' '+m.api_name+' · '+m.api_time+' 分'
  if(f.api_mission[0]){
   skipped.push(n)
   rows.push(n+'队在途 #'+f.api_mission[1]+'，跳过，返航后再切换')
   continue
  }
  const ships=ids.map(x=>s.info.ships[x])
  const bad=ids.filter((x,j)=>!ships[j]||norm(s.const.$ships[ships[j].api_ship_id].api_name)!==norm(names[x]))
  if(bad.length){blocks.push(label+' · 舰娘实例不符 '+bad.join('、'));continue}
  const target={n,id,ids}
  targets.push(target)
  const slots=ships.map(z=>z.api_slot.map(k=>s.info.equips[k]?.api_slotitem_id||0))
  const count=k=>slots.flat().filter(x=>x===k).length
  const drums=count(75),landing=count(68)+count(193)+(ids.includes(597)?1:0)
  rows.push(label+' · 运输桶 '+drums+' · 大发含内置 '+landing)
  if(landing<4||n===2&&!count(193))rows.push('⚠ 大发加成低于计划，保留现装')
  gear.push(slots)
  if(ships.some(z=>!z.api_locked||z.api_nowhp<=z.api_maxhp/4||Object.values(s.info.repairs).some(r=>r.api_ship_id===z.api_id)))blocks.push(label+' · 有未锁定、入渠或大破舰')
  const plan=formation.prepare(s,{fleet:n,formation:ids,trim:true,practice:false})
  blocks.push(...plan.blocks)
  if(plan.tasks.length){
   changes.push(plan)
   for(const t of plan.tasks){
    tasks.push({n,label:t.label})
    rows.push('  '+t.label+(t.remove?'':t.from>=0?' ↔ '+(t.from+1)+'位':plan.before[t.k]>0?' · 原 #'+plan.before[t.k]:' · 补入'))
   }
  }else rows.push('✓ 舰位一致')
  projected[n-1].api_ship=plan.after
  routes[n]=id
 }
 const fit=fill.plan(s,targets)
 const fillStamp=JSON.stringify([fit.tasks,fit.blocks])
 tasks.push(...fit.tasks)
 blocks.push(...fit.blocks)
 rows.push(...fit.rows)
 if(targets.length){
  const future=fill.projected({...s,info:{...s.info,fleets:projected}},fit.tasks)
  for(const {n,id,ids} of targets){
   const cans=ids.flatMap(x=>future.info.ships[x].api_slot).filter(x=>s.info.equips[x]?.api_slotitem_id===75).length
   if(cans<({21:4,24:2,37:5,38:10})[id])rows.push(n+'队运输桶未达到大成功加成门槛')
  }
  const ready=exp.preview(future,{expeditions:routes})
  rows.push(...ready.rows.filter(x=>x.startsWith('易及远征')))
  if(dispatch){
   blocks.push(...ready.blocks)
   rows.push(...(ready.supply?.rows||[]))
   tasks.push(...ready.tasks)
  }else rows.push(...ready.blocks.map(msg=>'派遣前检查 · '+msg))
 }
 const stamp=JSON.stringify([key,dispatch,targets,skipped,changes.map(p=>p.stamp),gear,fillStamp,blocks,dispatch&&rows])
 return {kind:'expeditionMode',input,mode:key,dispatch,changes,targets,routes,skipped,tasks,rows,blocks,stamp,allocations:[],fit,fillStamp}
}
async function selectDeck(v,state,c,plan){
 const {see,click}=D.session(v,state,{guard:s=>{
  check(!s.sortie.sortieStatus.some(Boolean)&&!s.sortie.combinedFlag&&formation.prepare(s,plan.input).stamp===plan.stamp,'编成计划已改变')
 }},c)
 const f=await see()
 if(formation.canResume(v,plan,f))return
 await require('./formation-navigation').select({see,click},plan,f)
}
function report(s,p){
 const lines=p.targets.map(({n,ids})=>{
  const ok=same(team(s,n),ids),empty=require('./slot-check').inspect(s,n)
  return {level:ok&&!empty.length?'ok':'error',text:n+'队'+(ok?'舰位一致':'舰位不符')+' · '+(empty.join('、')||'无空槽')}
 })
 if(p.dispatch)lines.push(...exp.report(s,{tasks:p.targets.map(t=>({...t,label:t.n+'队 #'+t.id}))}))
 return lines.concat(p.skipped.map(n=>({level:'warn',text:n+'队本轮跳过'})))
}
async function run(v,state,p,c,log){
 check(!p.blocks.length&&p.tasks.length&&preview(state(),p.input).stamp===p.stamp,'模式预演已失效')
 for(const plan of p.changes){
  log('切换第'+plan.n+'队')
  await selectDeck(v,state,c,plan)
  await formation.run(v,state,plan,c,log)
 }
 if(p.fit.tasks.length)await fill.run(v,state,p,c,log)
 const after=preview(state(),p.input)
 check(!after.blocks.length&&!after.changes.length&&!after.fit.tasks.length&&same(after.targets,p.targets)&&same(after.skipped,p.skipped),'队伍状态已改变，停止后续操作')
 check(p.targets.every(t=>!require('./slot-check').inspect(state(),t.n).length),'空槽检查未通过')
 if(p.dispatch){
  const send=exp.preview(state(),{expeditions:p.routes})
  check(!send.blocks.length&&send.tasks.length===p.targets.length,'派遣条件发生变化')
  await exp.run(v,state,send,c,log)
 }
 c.report=report(state(),p)
 check(!c.report.some(x=>x.level==='error'),'模式复核不符')
 log(modes[p.mode].name+' · '+p.targets.length+' 队'+(p.dispatch?'已派遣':'编成已核对')+(p.skipped.length?'，跳过 '+p.skipped.join('、')+' 队':''))
 return c.report
}
module.exports={modes,preview,run,report,selectDeck}
