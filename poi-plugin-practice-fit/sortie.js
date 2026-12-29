'use strict'
const {search,compatible,weaponText,clippedLabel,uniqueClip}=require('./equipment-search')
const {check}=require('./core')
const {norm}=require('./config')
const {inventory,allowed,allowedExtra}=require('./inventory')
const D=require('./driver')
const {match,same,maybe}=D
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function preview(s,input){
 const {info:i,const:c}=s,fs=Object.values(i.fleets),team=fs[0].api_ship
 check(fs[0].api_mission[0]===0&&input.sortie.length>0,'第一舰队不可用或计划为空')
 const {busy,issues,available}=inventory(s),blocks=issues.slice(),rows=[],tasks=[],entries=[],allocations=[],used=new Set(),slots=new Set()
 for(const {id,slot,item,extra=false} of input.sortie){
  const target=i.ships[id],eq=i.equips[item],k=team.indexOf(id)
  check(k>=0&&target?.api_locked&&Number.isInteger(item)&&item>0&&eq?.api_id===item,'舰位、锁定或装备实例不符')
  const count=target.api_slotnum??c.$ships[target.api_ship_id].api_slot_num
  check(Number.isInteger(count)&&count>=0&&count<=5&&typeof extra==='boolean','槽位数据不符')
  check(extra?slot===undefined:Number.isInteger(slot)&&slot>=1&&slot<=count,'增设槽只写 extra:true，普通槽请指定有效槽号')
  // POI's shipEquipDataSelector appends the extra slot after the effective normal slots.
  const j=extra?count:slot-1,old=extra?target.api_slot_ex:target.api_slot[j]
  if(extra){
   check(!s.sortie?.sortieStatus?.[0]&&!s.sortie?.combinedFlag,'出击或联合舰队中')
   check(old===-1||old===item,'仅支持已开的空增设槽，不开槽或替换已有装备')
  }
  check(!used.has(item)&&!slots.has(id+':'+j),'重复装备或槽位')
  used.add(item);slots.add(id+':'+j)
  const type=eq.api_slotitem_id,level=eq.api_level,d=c.$ships[target.api_ship_id],e=c.$equips[type],ship=d.api_name
  const donor=busy.get(item)||0,src=i.ships[donor],from=src&&c.$ships[src.api_ship_id].api_name
  const desc=ship+(extra?' 增设槽':' 槽'+slot)+' '+e.api_name+'★'+level+' #'+item
  entries.push({fleet:1,k,j,extra,id,ship,keep:item,level,type})
  if(old===item){rows.push('✓ '+desc);continue}
  check(extra?allowedExtra(c,d,e,eq):allowed(c,d,e),'不适配 '+desc)
  if(!donor)check(available.some(q=>q.api_id===item),'空闲库存未确认 '+desc)
  check(!Object.values(i.repairs).some(r=>r.api_ship_id===id),'接收装备的舰船入渠')
  if(donor){
   check(donor>0&&src?.api_slot.includes(item)&&!fs.some(f=>f.api_ship.includes(donor)),'来源在舰队、基地或增设槽')
   check(Object.values(i.ships).filter(x=>x.api_lv===src.api_lv&&c.$ships[x.api_ship_id].api_name===from).length===1||
    level>0&&uniqueDonor(s,{from,type,level,donor,item}),'同名同级来源无法区分')
  }
  const title=desc+(donor?' ← '+from+' Lv.'+src.api_lv+' #'+donor+' 槽'+(src.api_slot.indexOf(item)+1):' ← 空闲')
  rows.push(title);allocations.push([id,j,item])
  tasks.push({id,k,j,extra,item,old,donor,from,sourceLv:src?.api_lv,sourceSlots:src?.api_slot.slice(),name:norm(e.api_name),ship,type,category:e.api_type[2],level,title})
 }
 const better=require('./stars').upgrades(s,team.filter(id=>id>0),input.sortie,{busy,issues})
 for(const t of better){
  const e=i.equips[t.item]
  rows.push('可优化 '+c.$ships[i.ships[t.id].api_ship_id].api_name+' 槽'+t.slot+' '+c.$equips[e.api_slotitem_id].api_name+' ★'+e.api_level+' #'+t.item)
 }
 return {sortie:true,entries,blocks,rows,tasks,allocations,input,stamp:JSON.stringify([team,entries,tasks,blocks])}
}
function blue(f){
 let n=0
 for(let y=95;y<108;y++)for(let x=647;x<705;x++){let j=(y*720+x)*4;if(f.rgb[j+2]>f.rgb[j]+38)n++}
 return n>180
}
const list=f=>match(f,'list')&&!match(f,'confirm')&&!D.menu(f)
function uniqueDonor(s,t){
 const owners=Object.values(s.info.ships).filter(a=>
  norm(s.const.$ships[a.api_ship_id].api_name)===norm(t.from)&&a.api_slot.some(id=>{
   const e=s.info.equips[id]
   return e&&e.api_slotitem_id===t.type&&e.api_level===t.level
  }))
 return owners.length===1&&owners[0].api_id===t.donor&&owners[0].api_slot.includes(t.item)
}
function uniquePrefix(st,id,name,lv){
 const ship=st.info.ships[id],digits=lv.replace(/\D/g,'')
 const matches=Object.values(st.info.ships).filter(a=>a.api_lv===ship.api_lv&&norm(st.const.$ships[a.api_ship_id].api_name).startsWith(name))
 return name.length>=4&&digits===String(ship.api_lv)&&matches.length===1&&matches[0].api_id===id
}
async function find(f,t,state=()=>window.store.getState(),read=maybe){
 for(let y=130;y<=373;y+=27){
  let text=weaponText(await read(f,356,y-10,125,20,.62))
  // Short aircraft labels can pick up the blue proficiency bars at x=475.
  // Require an independent exact reading before treating the suffix as noise.
  if([6,7,8,9].includes(t.category)&&t.name.length<=8&&text.startsWith(t.name)&&
    /^[Il1|Ⅰ]+$/.test(text.slice(t.name.length))){
   text=weaponText(await read(f,356,y-10,115,20,.62))
   if(text!==t.name)continue
  }
  if([1,2,3].includes(t.category)&&text!==t.name&&
     (text.startsWith(t.name)||t.name.startsWith(text))&&
     /^(改(二|三)?|改二甲)$/.test(text.length>t.name.length?text.slice(t.name.length):t.name.slice(text.length))){
   text=weaponText(await read(f,355,y-9,130,18,.60))
   if(text!==t.name)continue
  }
  if(['集中配備','後期型','熟練)'].some(tag=>t.name.includes(tag)&&!text.includes(tag))&&
    !clippedLabel(t.name,text)&&(!text||text.startsWith(t.name.slice(0,4)))){
   text=weaponText(await read(f,356,y-10,130,20,.5))
  }
  if(t.type===328&&text!==t.name)continue
  if(t.type===122&&!/\+|高射/.test(text))continue
  if(t.name==='13号対空電探改'&&!text.includes('改'))continue
  if(/^5inch単装砲/.test(t.name)&&text.startsWith('5inch')){
   text=(await read(f,356,y-10,152,20,.5)||text).replace('单装','単装')
  }
  if(/^5inch単装砲/.test(t.name)&&text.includes('30')&&text.includes('改')!==t.name.includes('改'))continue
  if(t.category===1&&/連装砲[A-D]型/.test(t.name)&&!text.includes(t.name.match(/[A-D]型/)[0]))continue
  if(t.category===10&&t.name.includes('11型')&&!text.includes('11'))continue
  if(clippedLabel(t.name,text)){
   if(!uniqueClip(state(),t,text))continue
  }else{
   if(t.name.endsWith('熟練)')&&!text.includes('熟練'))continue
   if(!compatible(t.name,text))continue
   if(text!==t.name&&!(text.length>=4&&t.name.startsWith(text))&&!(t.name.length>=7&&text.startsWith(t.name.slice(0,7))))continue
  }
  if(t.donor){
   const owner=(await read(f,515,y-10,106,20,.6)).replace(/羽黑/g,'羽黒').replace(/^SaratogaMk\.[Il1]{2}$/,'SaratogaMk.II')
   if(owner==='SaratogaMk.II'&&norm(t.from).startsWith(owner)&&Object.values(state().info.ships).some(a=>
    a.api_id!==t.donor&&norm(state().const.$ships[a.api_ship_id].api_name).startsWith(owner)&&
    a.api_slot.some(k=>state().info.equips[k]?.api_slotitem_id===t.type)))continue
   if(/^[A-Za-z]{6}/.test(owner)&&norm(t.from).startsWith(owner)&&uniqueDonor(state(),t)){
    if(!t.level||(await read(f,486,y-9,30,17,.6)).replace(/[^0-9]/g,'')===String(t.level))return y
    continue
   }
   if(!owner.startsWith(norm(t.from)))continue
   const digits=owner.slice(norm(t.from).length).match(/\d+/)?.[0]
   if(digits&&!String(t.sourceLv).startsWith(digits))continue
   if(digits!==String(t.sourceLv)){
    const s=state()
    const partial=digits&&digits.length>=2&&Object.values(s.info.ships).filter(a=>
     a.api_ship_id===s.info.ships[t.donor].api_ship_id&&String(a.api_lv).startsWith(digits)).length===1
    if(!partial&&!uniqueDonor(s,t))continue
   }
  }
  if(t.level){
   const star=await read(f,486,y-9,30,17,.6)
   if(star.replace(/[^0-9]/g,'')!==String(t.level)&&!(t.level===10&&/max/i.test(star)))continue
  }
  return y
 }
}
function smallGunList(label){
 return /^(?:(?:10|12(?:[.,]7)?|13)cm|(?:120|127|130)mm|5inch|QF4[.,]7inch)/i.test(norm(label))&&/砲|連装|単装|Mk|B-13/.test(label)
}
async function navigate(io,t,log,state,opened){
 const {click,see}=io,borrow=!!t.donor
 let im=opened||await see()
 check(list(im),'未识别装备列表')
 if(blue(im)===borrow){
  const a=im
  im=await click([674,101,48,11],f=>list(f)&&blue(f)===borrow&&same(f,a,112,94,152,142,4),520,f=>list(f)&&blue(f)!==borrow)
 }
 const side=f=>blue(f)!==borrow&&same(f,im,112,94,152,142,4)
 return search(io,t,im,{state,log,listing:f=>list(f)&&side(f),menu:f=>match(f,'list')&&D.menu(f)&&side(f),same,locate:find,maybe})
}
async function run(v,state,p,ctl,log,refresh=preview){
 check(!p.blocks.length&&p.tasks.length,'出击预演未通过或无变化')
 for(const task of p.tasks){
  const current=refresh(state(),p.input),t=current.tasks[0]
  check(!current.blocks.length&&t?.item===task.item&&t.donor===task.donor&&t.old===task.old,'计划已改变')
  const io=D.session(v,state,{guard:z=>check(refresh(z,p.input).stamp===current.stamp,'舰队或来源变化')},ctl)
  const {see,click}=io
  const fleet=f=>match(f,'home')&&D.selectedFleet(f,t.fleet||1),sel=f=>fleet(f)&&D.selectedShip(f,t.k)
  log(t.title)
  let a=await see()
  const resume=task===p.tasks[0]&&ctl.resumeList===t.item&&list(a)&&
   await maybe(a,113,94,90,26,.6)===norm(t.ship)&&await find(a,t,state)
  if(!resume&&t.fleet&&!fleet(a))a=await click([132+27*(t.fleet-1),105,14,12],f=>match(f,'home'),600,fleet)
  if(!resume&&!sel(a))a=await click([210,151+t.k*48.6,44,18],fleet,550,sel)
  check(resume||sel(a),'舰位错误')
  const rect=t.extra?require('./expedition-fill').extraRect(a):[405,[162,190,219,247,275][t.j],75,15]
  const opened=resume?a:await click(rect,f=>sel(f)&&same(f,a,305,95,100,22)&&(!t.extra||state().info.ships[t.id].api_slot_ex===-1),550,list)
  const {im,y}=await navigate(io,t,log,state,opened)
  let b=await click([420,y,68,15],f=>list(f)&&blue(f)!==!!t.donor&&same(f,im,112,94,152,142,3)&&
   (same(f,im,331,y-8,316,16,3)||same(f,im,330,y-8,22,16,5)&&same(f,im,439,397,150,18,3)&&same(f,im,331,y>270?124:284,21,90,4)&&same(f,im,530,y-8,132,16,72)),500,f=>match(f,'confirm')&&match(f,'change'))
  let n=await maybe(b,566,261,154,20,.7)
  n=weaponText(n)
  if(n!==t.name){
   const label=weaponText(await maybe(b,567,262,152,18,.68))
   if(label===t.name||label.replace(/_+$/,'')===t.name&&n.replace(/_+$/,'')===t.name)n=t.name
  }
  // The 20.3 cm turret mast resembles 十 to the right of the name.
  if(t.type===6&&n===t.name+'十'){
   const narrow=weaponText(await maybe(b,566,261,106,20,.7))
   if(narrow===t.name)n=narrow
  }
  if(t.type===348&&n!==t.name){
   const full=weaponText(await maybe(b,567,264,153,16,.4)).replace(/\s/g,'')
   if(full===t.name)n=full
  }
  check(match(b,'confirm')&&match(b,'change')&&n===t.name,'装备预览不符 '+n)
  await click([630,394,54,18],f=>match(f,'confirm')&&match(f,'change')&&same(f,b,565,262,154,18,4),950,undefined,true)
  if(t.donor){
   b=await see()
   const from=await maybe(b,342,139,71,19,.68),to=await maybe(b,342,220,71,19,.68)
   const identity=async (name,id,y)=>{
    name=name.replace(/羽黑/g,'羽黒').replace(/^lowa(改)?$/,'Iowa$1')
    const st=state(),ship=st.info.ships[id],full=norm(st.const.$ships[ship.api_ship_id].api_name)
    if(name===full)return true
    if(full.length<=4&&await maybe(b,341,y-17,55,21,.48)===full)return true
    const lv=await maybe(b,342,y,54,14,.5)
    if(uniquePrefix(st,id,name,lv))return true
    if(!/^[A-Za-z]{6}/.test(full))return false
    const short=await maybe(b,342,y-16,59,19,.5)
    return short.length>=6&&uniquePrefix(st,id,short,lv)
   }
   check(await identity(from,t.donor,155)&&await identity(to,t.id,236),'借装确认不符 '+from+' → '+to)
   await click([282,288,65,14],f=>same(f,b,190,135,332,123,3)&&same(f,b,244,280,75,16,15),1200)
  }
  for(let n=0;n<20;n++){
   const st=state()
   const inv=inventory(st),eq=st.info.equips[t.item]
   if(!inv.issues.length&&st.info.fleets[(t.fleet||1)-1].api_ship[t.k]===t.id&&
      (t.extra?st.info.ships[t.id].api_slot_ex:st.info.ships[t.id].api_slot[t.j])===t.item&&inv.busy.get(t.item)===t.id&&
      eq?.api_slotitem_id===t.type&&eq.api_level===t.level&&
      (!t.donor||!st.info.ships[t.donor].api_slot.includes(t.item)))break
   check(n<19,'换装后实例核对失败');await sleep(150)
  }
  log('已核实 '+t.title)
  await sleep(300)
 }
 if(p.fill)return require('./expedition-fill').verify(state(),p)
 return require('./result').finish(state(),p,ctl,log)
}
module.exports={preview,run,find,blue,navigate,smallGunList,uniqueDonor,weaponText,uniquePrefix}
