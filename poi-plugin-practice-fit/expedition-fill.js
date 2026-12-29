'use strict'
const {check}=require('./core')
const {norm}=require('./config')
const {inventory,allowed}=require('./inventory')
const D=require('./driver')
const order=[75,68,37,38,39,49,1,2]
function plan(s,targets){
 const inv=inventory(s),blocks=inv.issues.slice(),tasks=[],rows=[]
 const pool=inv.available.filter(e=>order.includes(e.api_slotitem_id)&&(!e.api_locked||e.api_slotitem_id===68)&&!e.api_level&&!e.api_alv)
  .sort((a,b)=>order.indexOf(a.api_slotitem_id)-order.indexOf(b.api_slotitem_id)||a.api_id-b.api_id)
 for(const {n,ids} of targets){
  let boats=ids.reduce((sum,id)=>{
   const z=s.info.ships[id]
   return sum+Number(s.const.$ships[z.api_ship_id].api_name==='鬼怒改二')+
    z.api_slot.filter(j=>[68,193].includes(s.info.equips[j]?.api_slotitem_id)).length
  },0)
  for(const [k,id] of ids.entries()){
   const z=s.info.ships[id],ship=s.const.$ships[z.api_ship_id],count=z.api_slotnum??ship.api_slot_num
   check(n>=2&&n<=4&&Number.isInteger(count)&&count<=5&&count>0,'远征装备槽数据不完整')
   for(let j=0;j<=count;j++){
    const extra=j===count,old=extra?z.api_slot_ex:z.api_slot[j]
    if(old!==-1)continue
    const label=n+'队 '+ship.api_name+' '+(extra?'已开增设槽':'槽'+(j+1))
    const at=pool.findIndex(e=>{
     if(e.api_slotitem_id===68&&boats>=4)return false
     const d=s.const.$equips[e.api_slotitem_id]
     return allowed(s.const,ship,d)&&(!extra||d.api_type[2]===21&&s.const.$exslotEquips.includes(21))
    })
    if(at<0){blocks.push(label+' 缺少合适的闲置运输桶或普通装备');continue}
    const [e]=pool.splice(at,1),type=e.api_slotitem_id,d=s.const.$equips[type]
    if(type===68)boats++
    const title=label+' ← '+d.api_name+' #'+e.api_id
    rows.push(title)
    tasks.push({fleet:n,k,id,j,extra,old,item:e.api_id,type,level:0,category:d.api_type[2],name:norm(d.api_name),title,donor:0})
   }
  }
 }
 return {tasks,rows,blocks}
}
function projected(s,tasks){
 const ships={...s.info.ships}
 for(const t of tasks){
  const z=ships[t.id]={...ships[t.id],api_slot:ships[t.id].api_slot.slice()}
  if(t.extra)z.api_slot_ex=t.item
  else z.api_slot[t.j]=t.item
 }
 return {...s,info:{...s.info,ships}}
}
function refresh(s,input){
 check(!s.sortie.sortieStatus.some(Boolean)&&!s.sortie.combinedFlag,'出击或联合舰队中')
 for(const {n,ids} of input.targets){
  const f=Object.values(s.info.fleets)[n-1]
  check(!f.api_mission[0]&&JSON.stringify(f.api_ship.filter(x=>x>0))===JSON.stringify(ids),'远征队状态变化')
 }
 const p=plan(s,input.targets)
 return {...p,input,fill:true,stamp:JSON.stringify([p.tasks,p.blocks])}
}
function verify(s,p){
 const {busy,issues}=inventory(s)
 check(!issues.length,'装备归属数据不一致')
 for(const t of p.tasks){
  const z=s.info.ships[t.id],e=s.info.equips[t.item]
  check((t.extra?z.api_slot_ex:z.api_slot[t.j])===t.item&&busy.get(t.item)===t.id&&e.api_slotitem_id===t.type&&!e.api_level,'补槽核对失败 '+t.title)
 }
 const left=refresh(s,p.input)
 check(!left.tasks.length&&!left.blocks.length,'仍有未补齐的装备槽')
}
// Only an already unlocked slot (api_slot_ex === -1) can reach this function.
// Locate the dark empty circular socket on the lower part of the ship card.
function extraRect(f){
 let best=null
 for(let y=287;y<=353;y+=2)for(let x=535;x<=684;x+=2){
  let dark=0,rim=0,dev=0
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12
   const sample=r=>f[Math.round(y+r*Math.sin(a))*720+Math.round(x+r*Math.cos(a))]
   const v=sample(9)
   if(v<95)dark++
   if(Math.max(sample(14),sample(15),sample(16))>v+46)rim++
   dev+=Math.abs(v-sample(5))
  }
  if(dark>=21&&rim>=18&&dev<510&&(!best||rim*50-dev>best.score))best={x,y,score:rim*50-dev}
 }
 check(best,'未识别已开增设槽，停止补槽')
 return [best.x,best.y,12,12]
}
async function run(v,state,p,c,log){
 const input={targets:p.targets},fit=refresh(state(),input)
 check(!fit.blocks.length&&fit.stamp===p.fillStamp,'装备库存变化，请重新预演')
 if(!fit.tasks.length)return
 const {see,click}=D.session(v,state,{guard:s=>check(refresh(s,input).stamp===fit.stamp,'补槽计划变化')},c)
 let f=await see()
 if(!D.match(f,'home')){
  if(D.match(f,'org'))await click([20,234,21,19],b=>D.match(b,'org')&&!D.match(b,'pickTitle')&&!D.match(b,'preset'),1250)
  else{
   check(await require('./supply').port(f),'请从母港或改装页补槽')
   await click([286,207,35,23],b=>D.same(f,b,147,122,63,34,4)&&D.same(f,b,75,308,206,51,5),1450)
  }
  check(D.match(await see(),'home'),'未进入改装页')
 }
 await require('./sortie').run(v,state,fit,c,log,refresh)
 log('远征补槽已核实 · '+fit.tasks.length+' 件')
}
module.exports={plan,projected,refresh,verify,extraRect,run}
