'use strict'
function atlasTrainingView({el,btn,choices,api,draw,reset,tools,detail,actions,star,xp}){
 const storageKey='fleet-atlas:training:'+location.pathname
 const read=()=>{
  try{return JSON.parse(localStorage.getItem(storageKey)||'null')||actions.training||{}}
  catch{return actions.training||{}}
 }
 let goals=read(),enabled=new Set(),byShip=new Map(),pending=new Set(),pinned=true
 const filter=el('details',null,'capFilter'),summary=el('summary','战斗能力'),options=el('div')
 const pin=btn('培养优先',()=>{pinned=!pinned;sync();reset()},'active')
 pin.title='未达成培养目标在前，组内按表头排序'
 filter.append(summary,options);tools.append(filter,pin)
 const inputs=new Map()
 const sync=()=>{
  summary.textContent=enabled.size?'能力 · '+[...enabled].map(k=>api().capabilityNames[k]).join(' + '):'战斗能力'
  summary.title=summary.textContent
  for(const [k,input] of inputs)input.checked=enabled.has(k)
  pin.className=pinned?'active':''
  pin.setAttribute('aria-pressed',String(pinned))
 }
 const clear=btn('清空',()=>{enabled.clear();sync();reset()})
 options.append(el('small','同时满足所选能力'),clear)
 for(const [key,name] of Object.entries(api().capabilityNames)){
  const label=el('label'),box=el('input')
  inputs.set(key,box);box.type='checkbox';box.value=key
  box.onchange=()=>{if(box.checked)enabled.add(key);else enabled.delete(key);sync();reset()}
  label.append(box,name);options.append(label)
 }
 document.addEventListener('pointerdown',e=>{if(!filter.contains(e.target))filter.open=false})
 filter.onkeydown=e=>{if(e.key==='Escape')filter.open=false}
 window.addEventListener('storage',e=>{if(e.key===storageKey){goals=read();draw()}})
 function state(){return {tags:[...enabled],pinned}}
 function restore(v){
  enabled=new Set((v?.tags||[]).filter(k=>inputs.has(k)));pinned=v?.pinned!==false;sync()
 }
 function show(on){filter.hidden=pin.hidden=!on;if(!on)filter.open=false}
 function prepare(rows,scope,final){
  const a=api(),all=a.training(goals)
  byShip=new Map();pending=new Set()
  const allowed=new Set(a.practiceCandidates(goals).map(r=>r.unit))
  const represented=new Map()
  for(const r of all){
   const choices=rows.filter(m=>m.copies.includes(r.unit)||final&&a.shipStock(m.id).prior.includes(r.unit))
   const best=choices.find(m=>m.id===r.target)||choices.find(m=>m.id===r.master)||
    a.trainingStages(r.unit).map(t=>choices.find(m=>m.id===t.target)).find(Boolean)
   if(best)represented.set(r.unit,best.id)
  }
  for(const m of rows){
   const list=all.filter(r=>represented.get(r.unit)===m.id)
   if(list.length)byShip.set(m.id,list)
   if(list.some(r=>!r.done))pending.add(m.id)
  }
  const result=rows.filter(m=>{
   const list=byShip.get(m.id)
   if(scope==='train')return !!list
   if(scope==='trainPending')return pending.has(m.id)
   if(scope==='trainDone')return list&&!pending.has(m.id)
   if(scope==='practice')return list?.some(r=>allowed.has(r.unit))
   return true
  })
  if(pinned||scope==='practice')result.sort((a,b)=>Number(pending.has(b.id))-Number(pending.has(a.id)))
  return result
 }
 function flag(m){
  if(!pending.has(m.id))return null
  const tag=el('span',null,'trainingStar')
  tag.append(star())
  tag.title=byShip.get(m.id).filter(r=>!r.done).map(r=>r.name+' @'+r.unit+' → '+r.goal+' · '+r.status).join('\n')
  return tag
 }
 function abilities(m,full){
  const a=api(),c=a.capabilities(m.id),line=el('div',null,'line wrap capTags')
  for(const k of c.tags){
   const tag=el('span',a.capabilityNames[k],k==='ready'?'readyTag':'')
   tag.title=c.rules[k];line.append(tag)
  }
  if(c.tags.length)detail.append(line)
  if(!full)return
  detail.append(el('h4','能力与条件 · '+m.name))
  for(const k of c.tags){
   const row=el('div',null,'capRule')
   row.append(el('b',a.capabilityNames[k]),el('span',c.rules[k]));detail.append(row)
  }
  if(c.rules.asw){
   if(c.aswMax)detail.append(el('p','图鉴对潜上限 '+c.aswMax))
   for(const u of c.instances)detail.append(el('p','@'+u.unit+' · 对潜 '+(u.asw??'—')+' · '+(u.ready?'已满足配装条件':u.short!=null?(u.sonar?'已有声呐':'需声呐')+'，面板还差 '+u.short:'请核对装备条件')))
  }
  if(!c.equipmentKnown)detail.append(el('p','装备适配数据未同步，请从舰队助手刷新。'))
  detail.append(el('small','适配按当前形态。实装只核对本形态的持有舰。专属防空与特殊攻击列常见组合，未列出不代表不可用。'))
 }
 function editor(m){
  const a=api(),db=a.db,stock=a.shipStock(m.id)
  const units=[...new Set([...m.copies,...stock.prior])].map(id=>db.units[id])
  const panel=el('div',null,'goalEditor trainPanel')
  panel.append(el('h4','培养目标'))
  if(!units.length){
   panel.append(el('small','暂无当前、前序或互转舰，获得后可按实例设置目标。'));detail.append(panel);return
  }
  const pick=el('select'),mode=el('select'),level=el('input'),on=el('input'),label=el('label',null,'line'),line=el('div',null,'line wrap'),status=el('div',null,'trainingStatus')
  const initial=units.find(u=>byShip.get(m.id)?.some(r=>r.unit===u.id&&!r.done))||units.find(u=>goals[u.id])||units[0]
  choices(pick,units.map(u=>[u.id,db.ships[u.master].name+' Lv.'+u.level+' @'+u.id]))
  pick.value=initial.id;pick.setAttribute('aria-label','培养舰娘实例')
  mode.setAttribute('aria-label','培养目标类型');level.setAttribute('aria-label','目标等级')
  on.type='checkbox';label.append(on,'培养')
  level.type='number';level.min=1;level.max=a.maxTrainingLevel
  line.append(label,mode,level);panel.append(pick,line,status,el('small','按实例自动保存 · 取消勾选移除目标 · 改造目标须实际改造才算完成'))
  function report(){
   status.replaceChildren()
   const r=a.training(goals).find(r=>r.unit===+pick.value)
   if(!r){status.append(el('small','未设置 · 勾选培养或修改目标即可开始追踪'));return}
   const text=r.status+(r.remaining?' · 还差 '+r.remaining+' 级 · '+xp(r.remainingXP)+' EXP':'')
   status.append(el('b',text,r.done?'farmOK':'farmLegend'))
   if(r.materials.length){
    const line=el('div',null,'line wrap')
    for(const x of r.materials)line.append(el('span',x.name+' '+x.need+'/'+(x.have??'?'),x.short==null?'':x.short?'farmWarn':'farmOK'))
    status.append(el('small','累计改造消耗 / 当前库存'),line)
   }
   if(r.blockers.includes('消耗待核'))status.append(el('small','有未核实的改造消耗'))
   if(r.remaining)status.append(el('small',r.practice?'可参加练级演习':r.reasons.join(' · ')))
  }
  function load(){
   const u=db.units[pick.value],g=goals[u.id],stages=a.trainingStages(u.id)
   const items=[['level','指定等级'],...stages.map(t=>[t.target,t.name+' · Lv.'+t.level])]
   if(g?.target&&!stages.some(t=>t.target===g.target)&&db.ships[g.target])items.push([g.target,db.ships[g.target].name+' · 已完成'])
   choices(mode,items)
   mode.value=g?.target||(!g&&stages.length?(stages.find(t=>t.target===m.id)||stages.at(-1)).target:'level')
   level.value=g?.level||Math.min(a.maxTrainingLevel,Math.max(u.level+1,stages.at(-1)?.level||99))
   on.checked=!!g;level.hidden=mode.value!=='level';report()
  }
  function commit(e){
   const id=pick.value,enable=e.target!==on||on.checked
   level.hidden=mode.value!=='level'
   if(enable&&!level.hidden&&(!level.value||!level.checkValidity())){status.textContent='请输入 1 到 '+level.max+' 的整数，原目标保留';return}
   const next={...read()}
   if(enable)next[id]=level.hidden?{target:+mode.value}:{level:+level.value}
   else delete next[id]
   try{localStorage.setItem(storageKey,JSON.stringify(next))}
   catch{status.textContent='无法保存，请检查本地存储';on.checked=!!goals[id];return}
   goals=next;on.checked=enable
   window.fleetGoals?.notify()
   report();draw(true)
   const current=document.querySelector('.shipRoster .here')
   if(current)current.scrollIntoView({block:'nearest'})
  }
  pick.onchange=load;on.onchange=mode.onchange=level.oninput=commit
  load();detail.append(panel)
 }
 sync()
 return {reload:()=>{goals=read()},prepare,state,restore,show,flag,editor,abilities}
}
if(typeof module!=='undefined')module.exports=atlasTrainingView
