'use strict'
const {plan,norm}=require('./config')
const {session,match,maybe,same}=require('./driver')
const {score,check}=require('./core')
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const active=i=>Object.values(i.quests.activeQuests).map(q=>norm(q.detail.api_title)).sort()
const members=f=>f.api_ship.filter(n=>n>0)
function preview(s,input){
 const a=typeof input==='string'?JSON.parse(input):input
 if(a&&typeof a==='object'&&('equipmentLocks' in a||'detachForLocks' in a)){
  return require('./equipment-lock-plan').preview(s,a)
 }
 if(a?.expeditionMode)return require('./expedition-mode').preview(s,a)
 if(a?.akashi===true)return require('./formation').prepare(s,a)
 if(a?.upgradeStars)return require('./stars').preview(s,a)
 if(a?.quest)return require('./quest').preview(s,a)
 if(a?.expeditions)return require('./expedition').preview(s,a)
 if(a?.supply)return require('./supply').preview(s,a)
 if(a&&Array.isArray(a.sortie))return require('./sortie').preview(s,a)
 if(a&&typeof a==='object'&&'formation' in a)return require('./formation').prepare(s,input)
 if(!a||!('object'===typeof a)||!('quests' in a||'preset' in a))return plan(s,input)
 const i=s.info,rows=[],tasks=[],blocks=[],p={input,rows,tasks,blocks,allocations:[]}
 if('quests' in a){
  check(Object.keys(a).length===1&&Array.isArray(a.quests)&&a.quests.length&&a.quests.every(x=>typeof x==='string'&&norm(x)),'只提供演习任务全名数组')
  const old=active(i),q=i.quests
  check(q.activeNum===old.length&&Number.isInteger(q.activeCapacity),'任务状态未同步')
  for(const name of new Set(a.quests.map(norm))){
   rows.push((old.includes(name)?'✓ 已接 ':'接取 ')+name)
   if(!old.includes(name))tasks.push(name)
  }
  if(tasks.length+old.length>q.activeCapacity)blocks.push('任务栏不足，不会自动取消任务')
  return {...p,kind:'quests',old,stamp:JSON.stringify([a,old,q.activeCapacity])}
 }
 check(Object.keys(a).every(k=>['fleet','preset'].includes(k))&&typeof a.preset==='string'&&norm(a.preset),'请单独提供预设名称和舰队号')
 const n=a.fleet??1,fs=Object.values(i.fleets),f=fs[n-1]
 check(Number.isInteger(n)&&n>=1&&n<=4&&f,'舰队号无效')
 const found=Object.values(i.presets.api_deck).filter(x=>norm(x.api_name)===norm(a.preset))
 check(found.length===1,'预设不存在或重名')
 const preset=found[0],ids=members(preset),no=preset.api_preset_no
 check(ids.length&&new Set(ids).size===ids.length&&Number.isInteger(no)&&no>0,'预设无效')
 blocks.push(...require('./ship-family').fleetFamilies(s).conflicts(ids))
 const types=ids.map(id=>{
  const ship=i.ships[id],d=s.const.$ships[ship.api_ship_id]
  if(!ship.api_locked||Object.values(i.repairs).some(r=>r?.api_ship_id===id)||fs.some(g=>g!==f&&members(g).includes(id)))blocks.push(d.api_name+' #'+id+' 未锁定、入渠或在其他队')
  rows.push(d.api_name+' Lv.'+ship.api_lv+' #'+id)
  return d.api_stype
 })
 if(/演習|演习/.test(norm(a.preset)))check(n===1&&types.some(t=>[8,9,10].includes(t))&&!types.some(t=>[7,11,18].includes(t)),'演习限一队，需战舰且禁空母')
 check(f.api_mission[0]===0,'舰队不可用')
 if(!blocks.length&&!eq(ids,members(f)))tasks.push(no)
 rows.unshift('第'+n+'队展开 '+preset.api_name+'，替换 '+members(f).join(','))
 return {...p,kind:'preset',n,no,ids,name:norm(a.preset),stamp:JSON.stringify([a,no,ids,members(f),blocks])}
}
function cyan(im,x,y,w,h){
 let count=0
 for(let j=y;j<y+h;j++)for(let k=x;k<x+w;k++){
  const i=(j*720+k)*4
  if(im.rgb[i+1]-im.rgb[i]>18&&im.rgb[i+2]-im.rgb[i]>18)count++
 }
 return count>5
}
function empty(im,y){
 for(let j=y-13;j<=y+13;j++)for(let x=643;x<=692;x++)if(im[j*720+x]<180)return false
 return true
}
async function executeAction(v,state,p,ctl,log){
 if(p.kind==='equipmentLocks')return require('./equipment-lock').run(v,state,p,ctl,log)
 if(p.kind==='expeditionMode')return require('./expedition-mode').run(v,state,p,ctl,log)
 if(p.kind==='quest')return require('./quest').run(v,state,p,ctl,log)
 if(p.kind==='expeditions')return require('./expedition').run(v,state,p,ctl,log)
 if(p.kind==='supply')return require('./supply').prepare(v,state,p,ctl,log)
 if(p.kind==='formation')return require('./formation').run(v,state,p,ctl,log)
 let stamp=p.stamp
 const {see,click}=session(v,state,{guard:s=>check(preview(s,p.input).stamp===stamp,'状态已变化，请重新预览')},ctl)
 if(p.kind==='preset'){
  const selected=im=>cyan(im,106+(p.n-1)*27,98,21,19)
  await click([65,347,31,11],im=>match(im,'org')&&!match(im,'preset')&&match(im,'expand')&&selected(im))
  const panel=im=>match(im,'preset')&&selected(im)
  for(let j=5;j<p.no;j+=5){
   const prev=await see()
   await click([266,403,18,13],im=>panel(im)&&match(im,'nextPreset')&&same(im,prev,101,150,139,220))
   check(!same(await see(),prev,101,150,250,220,2),'预设翻页失败')
  }
  const offset=Math.round(((p.no-1)%5)*45.6),y=180+offset
  await click([266,y,19,11],async im=>panel(im)&&score(im,'button',y)>.77&&await maybe(im,101,151+offset,136,16)===p.name,1200)
  check(eq(members(Object.values(state().info.fleets)[p.n-1]),p.ids),'未验证到预设生效，请检查编成')
  return require('./result').finish(state(),p,ctl,log)
 }
 const page=im=>{
  let orange=0
  for(let y=71;y<85;y++)for(let x=471;x<496;x++){
   const k=(y*720+x)*4
   if(im.rgb[k]-im.rgb[k+1]>45)orange++
  }
  return orange>20&&['questTitle','exercise','questAll'].every(k=>match(im,k))&&!match(im,'questHint')
 }
 const pending=new Set(p.tasks)
 let old=p.old
 for(let pg=1;pg<=4&&pending.size;pg++){
  if(pg>1)await click([318+(pg-1)*49,417,13,11],im=>page(im))
  const valid=im=>page(im)&&cyan(im,311+(pg-1)*49,409,14,16)
  for(let j=0;j<5&&pending.size;j++){
   const im=await see(),dy=Math.round(61.2*j),y=125+dy
   check(valid(im),'请打开全 All → 演习第一页并关闭提示')
   if(!empty(im,y))continue
   const name=await maybe(im,191,99+dy,321,16)
   if(!pending.has(name))continue
   log('接取 '+name)
   await click([480,y,70,24],f=>valid(f)&&empty(f,y)&&same(f,im,191,99+dy,321,16,2),1100)
   const next=preview(state(),p.input)
   check(eq(next.old,[...old,name].sort()),'接取结果未确认')
   old=next.old;stamp=next.stamp;pending.delete(name)
  }
 }
 check(!pending.size,'未接取或未识别 '+[...pending].join('、'))
 log('已核对全部指定任务')
}
module.exports={preview,executeAction,cyan,empty}
