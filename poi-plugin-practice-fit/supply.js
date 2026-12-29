'use strict'
const D=require('./driver')
const {check}=require('./core')
const {norm}=require('./config')
const fleet=(s,n)=>Object.values(s.info.fleets)[n-1]
function preview(s,input){
 const tasks=[],rows=[],blocks=[],seen=new Set()
 check(Array.isArray(input.supply)&&input.supply.length,'请选择补给舰队')
 for(const n of input.supply){
  check(Number.isInteger(n)&&n>=1&&n<=4&&!seen.has(n),'补给队号无效或重复')
  seen.add(n)
  const f=fleet(s,n),ids=f.api_ship.filter(id=>id>0)
  if(f.api_mission[0]||!ids.length){rows.push(n+'队在途或为空，跳过');continue}
  let fuel=0,ammo=0
  for(const id of ids){
   const z=s.info.ships[id],d=s.const.$ships[z.api_ship_id]
   fuel+=d.api_fuel_max-z.api_fuel
   ammo+=d.api_bull_max-z.api_bull
  }
  check(Number.isFinite(fuel+ammo)&&fuel>=0&&ammo>=0,'补给数据未就绪')
  if(!fuel&&!ammo){rows.push(n+'队燃弹已满');continue}
  const name=norm(s.const.$ships[s.info.ships[ids[0]].api_ship_id].api_name)
  tasks.push({n,ids,fuel,ammo,name})
  rows.push(n+'队全补给 · '+name+' · 缺油 '+fuel+' 弹 '+ammo)
 }
 return {kind:'supply',input,tasks,rows,blocks,allocations:[],stamp:JSON.stringify(tasks)}
}
const read=(f,x,y,w,h)=>D.maybe(f,x,y,w,h,.45)
const choice=async f=>(await read(f,98,63,150,21)).includes('出撃選択')
const supply=async f=>(await read(f,110,63,70,21)).includes('艦船選択')&&
 (await read(f,550,63,139,22)).includes('補給')
const port=async f=>/^(編成|编成)/.test(await read(f,147,122,63,34))&&
 /改装/.test(await read(f,257,189,61,44))
// The first ship portrait and sparkle effects animate. Compare the fixed headers and supply panel only.
function sameSupply(b,ref){
 return D.same(b,ref,106,63,170,20,5)&&D.same(b,ref,550,63,139,22,4)&&D.same(b,ref,546,130,139,140,5)
}
async function leaveSupply({click,see},ref){
 await click([42,40,25,23],b=>sameSupply(b,ref),1600)
 for(let i=0;i<4;i++){
  const f=await see()
  if(await port(f))return f
  if(i<3)await new Promise(r=>setTimeout(r,250))
 }
 throw Error('已尝试退出补给页，未确认母港，停止编成或派遣')
}
async function prepare(v,state,p,c,log,dispatch=false){
 const exp=require('./expedition'),plan=dispatch?p.supply:p
 let expected=plan.stamp,pending=null
 const guard=s=>{
  check(!s.sortie.sortieStatus.some(Boolean),'出击中')
  const stamp=preview(s,plan.input).stamp
  check(stamp===expected||stamp===pending,'补给计划已变化')
  if(dispatch){
   const next=exp.preview(s,p.input)
   check(!next.blocks.length&&JSON.stringify(next.tasks)===JSON.stringify(p.tasks),'远征计划已变化')
  }
 }
 const {click,see}=D.session(v,state,{guard},c)
 let f=await see()
 if(dispatch&&!plan.tasks.length&&exp.list(f))return
 async function home(){
  if(await port(f))return
  if(await supply(f)){f=await leaveSupply({click,see},f);choicePage=false;return}
  if(choicePage||exp.list(f)||D.match(f,'home')||D.match(f,'org')){
   const a=f
   await click([42,40,25,23],b=>D.same(b,a,106,63,170,20,5)&&D.same(b,a,309,124,145,50,6),1600)
  }else if(D.match(f,'questTitle')&&!D.match(f,'questHint')){
   await click([52,410,45,16],b=>D.match(b,'questTitle')&&D.same(b,f,113,96,410,275,4),1550)
  }else throw Error('请回到母港或补给页')
  f=await see()
  choicePage=false
  check(await port(f),'未确认母港')
 }
 let choicePage=await choice(f)
 if(plan.tasks.length){
  if(!await supply(f)){
   await home()
   await click([65,207,30,22],async b=>/^(編成|编成)/.test(await read(b,147,122,63,34))&&D.same(f,b,75,308,206,51,5),1550)
   f=await see()
  }
  check(await supply(f),'未确认补给页')
  const header=f
  const onPage=b=>D.same(b,header,110,63,70,21,4)&&D.same(b,header,550,63,139,22,4)
  const tab=(b,n)=>require('./actions').cyan(b,122+27*(n-1),98,19,19)
  for(const [j,t] of plan.tasks.entries()){
   const {n,name}=t
   log('全补给 · '+n+'队 '+name)
   if(!tab(f,n)){
    await click([132+27*(n-1),107,11,10],b=>onPage(b)&&!tab(b,n),440,b=>onPage(b)&&tab(b,n))
    f=await see()
   }
   const ref=f
   const title=norm(await read(ref,275,135,78,20)),s=state(),flag=s.info.ships[fleet(s,n).api_ship[0]]
   const clipped=name==='最上改二特'&&title==='最上改二'&&
    Object.values(s.info.ships).filter(h=>h.api_lv===flag.api_lv&&s.const.$ships[h.api_ship_id].api_name.startsWith(title)).length===1&&
    await D.maybe(ref,365,135,38,20,.5)===String(flag.api_lv)
   check(onPage(ref)&&tab(ref,n)&&(title===name||clipped),'补给旗舰不符 · '+title+' / '+name)
   const valid=async b=>onPage(b)&&tab(b,n)&&(D.same(b,ref,275,135,78,20,4)||norm(await read(b,275,135,78,20))===name||clipped&&norm(await read(b,275,135,78,20))===title&&await D.maybe(b,365,135,38,20,.5)===String(flag.api_lv))
   pending=JSON.stringify(plan.tasks.slice(j+1))
   await click([107,108,9,9],async b=>await valid(b)&&preview(state(),plan.input).stamp===expected,430,
    async b=>await valid(b)&&preview(state(),plan.input).stamp===pending)
   expected=pending
   pending=null
   for(let k=0;k<20&&preview(state(),plan.input).stamp!==expected;k++)await new Promise(r=>setTimeout(r,150))
   guard(state())
   const live=fleet(state(),n)
   check(!live.api_mission[0]&&JSON.stringify(live.api_ship.filter(id=>id>0))===JSON.stringify(t.ids),'补给后队伍变化')
   f=await see()
   check(await valid(f),'补给后舰队未确认')
   log(n+'队燃弹已满')
  }
 }
 if(!dispatch)return
 if(!choicePage){
  await home()
  log('从母港进入远征')
  await click([175,236,28,20],async b=>/^(編成|编成)/.test(await read(b,147,122,63,34))&&D.same(f,b,75,308,206,51,5),1500)
  f=await see()
 }
 check(await choice(f),'未确认出击选择页')
 await click([598,254,42,29],b=>D.same(b,f,113,65,49,16,4)&&D.same(b,f,544,343,135,43,6),1500)
 check(exp.list(await see()),'未确认镇守府远征第一页')
}
module.exports={sameSupply,leaveSupply,preview,prepare,supply,choice,port}
