'use strict'
// Community estimates, not final hit probabilities. Keep unverified cells null.
// https://wikiwiki.jp/kancolle/命中と回避について#BBfit
// https://zh.kcwiki.cn/wiki/适重炮
function atlasFit(db){
 const categories={
  '35.6cm 系':[7,103,104,289,328,329,502,503,530,76,114],
  '38cm 四联':[245,246,468],'381mm 系':[133,137],
  '41cm 系':[8,105,236,290,318,298,299,300,330,331,332,381,385,390],
  'Mk.7 系':[161,183],'试制 46cm':[117],'46cm':[9,276],'51cm 系':[128,281,465]
 }
 const labels=Object.keys(categories)
 const bb=new Map(labels.flatMap((s,i)=>categories[s].map(id=>[id,i])))
 const base=[
  [4,null,-2,-5,-5,-7,-10,-10],
  [2,0,2,2,null,-3,-7,0],
  [0,0,0,0,0,0,0,0],
  [4,0,2,2,null,-3,-7,null],
  [4,null,2,2,null,-5,-8,-8]
 ]
 const names=['高速战舰','战舰 · 初始耐久≤92','战舰 · 初始耐久≥93','航空战舰','大和改二重']
 const adjust=(n,married,exception=false)=>married&&(n<0||exception)?n*0.6:n
 function battleship(s,ids,married){
  const hp=s.stats?.耐久?.[0]
  const group=s.id===916?4:s.typeId===10?3:s.typeId===8?0:hp>=93?2:hp>0?1:null
  const parts=new Map(),notes=new Set()
  function add(group,coefficient,exception=false){
   if(coefficient===null){notes.add(group+' 系数待核');return}
   const part=parts.get(group)||{group,coefficient:adjust(coefficient,married,exception),n:0}
   part.n++;parts.set(group,part)
  }
  for(const id of ids){
   const col=bb.get(id)
   if(group==null||col==null){notes.add((db.gear[id]?.name||'#'+id)+' 未收录');continue}
   if([289,236,298,299,300,332,276,468,502,503,530].includes(id)||group===0&&col===6)notes.add('含待复核系数或炮组')
   if(col===7&&![916,131,136,143,148,546,911,541,573,275,276].includes(s.id)){
    notes.add('51cm 搭载资格或补正待核');continue
   }
   const common=group===4&&col>=6?'46/51cm':labels[col]
   add('基础 · '+common,base[group][col],col===2)
   if(col===0&&/^(金剛|比叡|榛名|霧島)/.test(s.name))add('金刚型',3)
   if(col===2&&/^(Bismarck|Italia|Roma|Littorio)/.test(s.name))add('德意舰指定补正',3,true)
   if(col===3&&/^(長門|陸奥)/.test(s.name)){
    if(s.id===541)add(id===8?'长门改二 · 41cm连装':'长门改二 · 其他41cm',id===8?4:3)
    else add('长门型',2)
   }
   if(col===7&&/^(長門|陸奥)/.test(s.name))add('长门型',-5)
   if(col===3&&/^(Гангут|Октябрьская|Conte di Cavour改|Conte di Cavour nuovo|Richelieu|Jean Bart)/.test(s.name))notes.add('个别补正待核')
   if(col===4&&/^Iowa/.test(s.name))notes.add('Iowa 个别系数存在分歧')
   if((col===5||col===6)&&/^(大和|武蔵)/.test(s.name))add('大和型 · '+labels[col]+(id===276?'改':''),id===276?7:3)
  }
  const breakdown=[...parts.values()].map(p=>({...p,value:p.coefficient*Math.sqrt(p.n)}))
  const unknown=[...notes].some(v=>!v.startsWith('含待'))
  return {group:names[group],value:unknown?null:breakdown.reduce((n,p)=>n+p.value,0),breakdown,note:[...notes].join(' · ')}
 }
 function gunFit(ship,items,{married=false,phase='day',support=false}={}){
  const s=db.ships[ship]
  if(!s||!Array.isArray(items)||!items.length)return null
  const ids=items.map(Number)
  if(ids.some(id=>!db.gear[id]))return null
  const result={ship:s.id,items:ids,married,phase}
  if(support)return {...result,value:0,note:'支援舰队不适用'}
  if(phase!=='day')return {...result,value:null,note:'战舰夜战不套用昼战公式'}
  if(![8,9,10].includes(s.typeId))return null
  return {...result,...battleship(s,ids,married)}
 }
 function unitFit(unit){
  const u=db.units[unit]
  if(!u)return null
  const ids=[...u.slots,u.extra].map(i=>db.items[i]?.master).filter(id=>db.gear[id]?.typeId===3)
  const fit=gunFit(u.master,ids,{married:u.level>=100})
  return fit?{...fit,unit:u.id,level:u.level}:null
 }
 function fit(id,{count=1,married=false}={}){
  id=Number(id)
  const g=db.gear[id]
  if(!g||!Number.isInteger(count)||count<1||count>4)return null
  const rows=[],equipped=[]
  const add=(group,value,note='',phase='昼战')=>rows.push({group,value,note,phase})
  if(bb.has(id)){
   const groups=new Map()
   for(const s of Object.values(db.ships)){
    if(![8,9,10].includes(s.typeId))continue
    if(bb.get(id)===7&&!/^(大和|武蔵|長門|陸奥)/.test(s.name))continue
    const r=gunFit(s.id,Array(count).fill(id),{married})
    const key=JSON.stringify([r.group,r.value,r.breakdown,r.note])
    if(!groups.has(key))groups.set(key,{...r,phase:'昼战',ships:[]})
    groups.get(key).ships.push(s.id)
    for(const unit of s.copies){
     const actual=unitFit(unit)
     if(actual?.items.includes(id))equipped.push(actual)
    }
   }
   rows.push(...groups.values())
  }
  const pair=(name,a,b,note='')=>add(name,count===2?(married?b:a):null,count===2?note:'仅收录双炮实测')
  if([4,119,310,65,139,407,303,360,361,359].includes(id)){
   const agano=[65,139,407,303,360,361,359].includes(id)
   pair(agano?'一般轻巡 · 除阿贺野型':'轻巡',0,2)
   if(agano)add('阿贺野型',[null,married?7:5,married?8:6][count]??null)
  }
  if([5,235].includes(id)){pair('一般轻巡 · 除大淀',-5,-1,'暂定');pair('大淀',-2,-1.2)}
  if([386,387,399,340,341].includes(id))pair('轻巡',-6,-3.6)
  if([362,363].includes(id)){pair('一般轻巡 · 除 Atlanta',-6,-3.6);pair('Atlanta',0,3)}
  if([6,90,50,123,162].includes(id)){
   add('一般轻巡 · 除阿贺野型、大淀',count<=2?adjust(-3*count,married):null)
   pair('阿贺野型',-8,-6);pair('大淀',-10,-6)
  }
  if([356,357].includes(id))pair('轻巡',-22,-17.6)
  if([4,119,310,518,65,139,407].includes(id))add('水上机母舰',-6*count,'同组推定')
  if([6,90,50,356,357].includes(id))add('水上机母舰',-10*count-8,'同组推定')
  if([6,90,50,520].includes(id))add('重巡、航巡及三隈改二特',null,'约 +10%～15%，多门不叠加','夜战')
  for(const [ids,group,c] of [[[282],'塔什干、Верный',5],[[284,308,313],'Fletcher 型、Samuel B.Roberts',4],[[280],'J 级',3],[[260,261,262],'J 级 · 声呐',3],[[293],'睦月型',5]]){
   if(ids.includes(id))add(group,c*Math.sqrt(count),'推定'+(id===284&&count===2?'，Fletcher 实测可能更高':''))
  }
  return {id,name:g.name,count,married,category:labels[bb.get(id)]||g.type,rows,equipped}
 }
 const hasFit=id=>bb.has(+id)||[4,119,310,518,65,139,407,303,360,361,359,5,235,386,387,399,340,341,362,363,6,90,50,123,162,356,357,520,282,284,308,313,280,260,261,262,293].includes(+id)
 return {fit,gunFit,unitFit,hasFit}
}
if(typeof module!=='undefined')module.exports=atlasFit
