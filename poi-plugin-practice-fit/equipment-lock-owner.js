'use strict'
const D=require('./driver')
const {norm}=require('./config')
const {check}=require('./core')
const weaponName=s=>norm(s).replace(/★.*$/,'').replace(/仪/g,'儀').replace(/[聽听]/g,'聴')

// Resolve the owner without moving a ship or transferring its equipment.
function target(s,id){
 const {ships,fleets,repairs}=s.info,a=ships[id],master=s.const.$ships
 const d=master[a?.api_ship_id]
 check(a?.api_id===id&&a.api_locked===1&&d?.api_name&&a.api_lv>0,'舰娘未锁定或资料不全 #'+id)
 const lv=a.api_lv,name=norm(d.api_name),label=name+' Lv.'+lv+' #'+id
 const sameLevel=Object.values(ships).filter(x=>x.api_lv===lv)
 const peers=sameLevel.map(x=>norm(master[x.api_ship_id].api_name))
 check(peers.filter(n=>n===name).length===1,label+' 同名同级，无法核实舰娘')
 check(!Object.values(repairs||{}).some(x=>x?.api_ship_id===id),label+' 正在入渠')
 const teams=Object.values(fleets),selected=teams.filter(f=>f.api_ship.includes(id))
 check(selected.length<=1&&(!selected.length||selected[0].api_mission?.[0]===0),label+' 远征中或编成信息有冲突')
 const fleet=teams.indexOf(selected[0])+1,k=selected[0]?.api_ship.indexOf(id)
 check(fleet<=4&&(!fleet||k>=0&&k<6),label+' 改装舰位不明')
 return {id,name,lv,label,type:d.api_stype,peers,fleet,k}
}
function matches(t,raw){
 const text=norm(raw).replace(/[.·…]+$/,'')
 if(text===t.name)return true
 // The list clips long Latin labels. Require a unique prefix at this level.
 const lower=text.toLowerCase()
 return /^[a-z]{6}/.test(lower)&&t.name.toLowerCase().startsWith(lower)&&t.peers.filter(n=>n.toLowerCase().startsWith(lower)).length===1
}
async function levelAt(f,y,lv,read=D.maybe){
 for(const [x,w] of [[235,33],[231,37],[241,26]]){
  if((await read(f,x,y-9,w,18,.7)).replace(/^Lv\.?/i,'')===String(lv))return true
 }
 return false
}
// The GPU dictionary contains no Cyrillic. Long Latin names can also be
// clipped. Never infer ownership from a level or a class alone. Require the
// predicted row, its level and class, plus evidence from the selected card.
async function foreign(f,t,s,pos,read=D.maybe){
 const cyrillic=/^[А-Яа-яЁё]/.test(t.name)
 if(!pos||(!cyrillic&&!/^[A-Za-z]{6}/.test(t.name)))return false
 const y=132+27*pos.row,kind=({2:'駆逐艦',8:'戦艦',9:'戦艦'})[t.type]
 if(!kind)return false
 const verifiedLv=await levelAt(f,y,t.lv,read)
 if(!verifiedLv&&!cyrillic)return false
 const x=kind==='戦艦'?136:146
 if(await read(f,110,y-10,x-110,18,.7)!==kind&&
   !(await read(f,110,y-10,122,20,.65)).startsWith(kind))return false
 const peers=Object.values(s.info.ships).filter(a=>a.api_lv===t.lv)
 const sameClass=peers.filter(a=>s.const.$ships[a.api_ship_id].api_stype===t.type)
 if(cyrillic&&sameClass.length!==1)return false
 if(!cyrillic){
  const listed=await read(f,x,y-10,238-x,18,.65)
  if(!matches(t,listed))return false
  if(peers.length===1)return true
 }
 // One correctly read slot must distinguish this card from every other
 // ship at this level. Prefer short labels that fit the remodel panel.
 const eq=(a,i)=>s.info.equips[a.api_slot[i]]?.api_slotitem_id
 const ship=s.info.ships[t.id]
 let verified=0
 for(let i=ship.api_slot.length-1;i>=0;i--){
  const type=eq(ship,i),name=s.const.$equips[type]?.api_name
  if(!name||peers.some(a=>a!==ship&&eq(a,i)===type))continue
  const top=[162,190,219,247,275][i]-9
  const raw=await read(f,342,top,132,18,.70)
  if(weaponName(raw)===weaponName(name)||weaponName(await read(f,343,top-1,117,20,.60))===weaponName(name)){
   verified++
   if(verified>=(verifiedLv?1:2))return true
  }
 }
 return false
}
async function confirmCard(f,t,read=D.maybe,s,pos){
 if(await read(f,440,97,37,23,.80)!==String(t.lv)&&
    (await read(f,418,96,59,24,.78)).replace(/^Lv\.?/i,'')!==String(t.lv))return false
 for(const box of [[302,94,117,24],[305,95,111,22]]){
  const text=await read(f,...box,.65)
  if(matches(t,text))return true
  if(text&&t.peers.includes(text))return false
 }
 return !!s&&other(f)&&await foreign(f,t,s,pos,read)
}
const home=f=>D.match(f,'home')&&!D.match(f,'list')
const other=f=>home(f)&&D.selectedFleet(f,5)
const buttons=[151,187,223]
const active=(f,x)=>require('./actions').cyan(f,x-11,393,22,19)
async function page(f){
 check(other(f),'未识别「他」页')
 for(const [idx,x] of buttons.entries()){
  if(!active(f,x))continue
  const raw=await D.maybe(f,x-12,391,24,22,.75)
  if(/^[1-9][0-9]?$/.test(raw))return {n:Number(raw),idx,x}
 }
 throw Error('未识别改装选舰页码')
}
async function turn(io,f,x,current=()=>true){
 const before=await page(f)
 check([125,253,...buttons].includes(x)&&x!==before.x,'选舰翻页按钮无效')
 const valid=b=>current()&&other(b)&&active(b,before.x)&&
  (D.same(b,f,112,124,150,125,3)||D.same(b,f,112,257,150,126,3))&&
  D.same(b,f,302,94,176,25,4)
 const changed=b=>other(b)&&buttons.some(x=>active(b,x))&&!D.same(b,f,112,124,150,259,1)
 const after=await io.click([x,403,13,12],valid,475,changed)
 check((await page(after)).n!==before.n,'选舰页码未变化')
 return after
}
function step(pg,dst){
 const gap=dst-pg.n
 if(!gap)return null
 return buttons[pg.idx+gap]??(gap>0?253:125)
}
async function go(io,f,pos,current=()=>true){
 check(pos.page>0&&pos.page<=pos.pages,'改装目标页无效')
 const seen=new Set()
 while(seen.size<pos.pages){
  const pg=await page(f),x=step(pg,pos.page)
  if(!x)return f
  check(pg.n<=pos.pages&&!seen.has(pg.n),'改装页码异常 '+pg.n+' → '+pos.page)
  seen.add(pg.n)
  f=await turn(io,f,x,current)
 }
 throw Error('未定位改装目标页 '+pos.page)
}
function position(s,id,G=require(require('path').join(window.ROOT,'views/utils/game-selector'))){
 const fleets=Object.values(s.info.fleets)
 const entries=Object.values(s.info.ships).map(ship=>({ship,$ship:s.const.$ships[ship.api_ship_id]}))
 const roster=G.buildRemodelList(entries,fleets).filter(e=>!fleets.some(f=>f.api_ship.includes(e.ship.api_id)))
 const i=roster.findIndex(e=>e.ship.api_id===id)
 check(i>=0&&roster.filter(e=>e.ship.api_id===id).length===1,'改装候选舰不存在或重复 #'+id)
 return {page:Math.floor(i/10)+1,row:i%10,pages:Math.ceil(roster.length/10)}
}
async function selectOther(io,state,t,f,current){
 if(!other(f)){
  check(await D.maybe(f,227,93,26,24,.65)==='他','改装页未识别其他舰娘标签')
  const before=f
  f=await io.click([240,105,15,12],b=>current()&&home(b)&&!other(b)&&D.same(b,before,111,125,143,107,4),550,other)
 }
 const pos=position(state(),t.id)
 f=await go(io,f,pos,current)
 const pg=await page(f),y=132+27*pos.row
 const valid=b=>{
  if(!other(b)||!active(b,pg.x)||!current())return false
  // Hover changes the selected row. Require the other half of the list and
  // page label to remain fixed before selecting a ship for verification.
  return D.same(b,f,139,391,96,22,3)&&D.same(b,f,111,y<250?253:123,153,114,3)
 }
 check(pg.n===pos.page,'改装列表页码不符')
 // A fully modernized ship can show the gold max badge instead of the level.
 // Use the exact row name only to navigate. Always verify the card and level.
 if(!await levelAt(f,y,t.lv)){
  const row=norm(await D.maybe(f,110,y-10,125,20,.55)).replace(/[.·…]+$/,'')
  check(row.endsWith(t.name)||(/^[А-Яа-яЁё]/.test(t.name)&&t.type===2&&row.startsWith('駆逐艦'))||matches(t,await D.maybe(f,145,y-10,91,20,.52))||
   matches(t,await D.maybe(f,135,y-10,101,20,.52)),
   '选舰第 '+pg.n+' 页第 '+(pos.row+1)+' 行不符 '+t.label+' '+row)
 }
 const verify=b=>confirmCard(b,t,D.maybe,state(),pos)
 if(await verify(f))return f
 const result=await io.click([190,y,80,15],valid,535,b=>other(b)&&active(b,pg.x)&&!D.same(b,f,302,94,176,25,1))
 check(current()&&(await page(result)).n===pos.page&&await verify(result),'改装卡舰名或等级未确认 '+t.label)
 return result
}
async function select(io,state,owner,log=()=>{}){
 const t=target(state(),owner)
 const current=()=>{
  const x=target(state(),owner)
  return x.name===t.name&&x.lv===t.lv&&x.fleet===t.fleet&&x.k===t.k
 }
 let f=await io.see()
 log('定位 '+t.label)
 check(home(f),'请从改装页选舰')
 if(t.fleet){
  const deck=b=>home(b)&&D.selectedFleet(b,t.fleet)
  const chosen=b=>deck(b)&&D.selectedShip(b,t.k)
  if(!deck(f))f=await io.click([132+27*(t.fleet-1),105,14,12],b=>home(b)&&current(),550,deck)
  if(!chosen(f))f=await io.click([210,151+t.k*48.6,44,18],b=>deck(b)&&current(),550,chosen)
  check(chosen(f),'未确认舰位 '+t.label)
 }else if(!await confirmCard(f,t))return selectOther(io,state,t,f,current)
 check(current()&&home(f)&&await confirmCard(f,t),'改装卡舰名或等级未确认 '+t.label)
 return f
}
module.exports={target,matches,confirmCard,foreign,select,page,turn,other,position,step,go}
