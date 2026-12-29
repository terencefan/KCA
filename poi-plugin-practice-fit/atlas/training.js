'use strict'
// Pure queries shared by the offline page and the POI panel.
function atlasTraining(db,farms){
 const names={
  auto:'无条件先制对潜',asw:'先制对潜',ready:'实装可先制对潜',land:'对陆',barge:'大发',tank:'陆战队',boat:'内火艇',
  fighter:'水战',bomber:'水爆',drum:'运输桶',torpedo:'先制雷击',special:'特殊攻击',aa:'专属防空CI',night:'夜战火雷 ≥150',extra:'增设已开'
 }
 // Equipment checks use the current ship form, not a later remodel's whitelist.
 // https://zekamashi.net/kancolle-kouryaku/taisensenseibakurai/
 const auto=new Set(['五十鈴改二','龍田改二','夕張改二丁','Jervis改','Janus改','Javelin改','Samuel B.Roberts改','Samuel B.Roberts Mk.II','Fletcher','Fletcher改','Fletcher改 Mod.2','Fletcher Mk.II','Johnston','Johnston改','Heywood L.E.改','Richard P.Leary改'])
 // Normal-fleet examples only. Never use this as a battle trigger.
 const special=[
  [/^大和改二重?$/,'大和型齐射 · 旗舰，例：二号位武藏改二，梯形阵'],
  [/^武蔵改二$/,'大和型齐射 · 旗舰，二号位大和改二或改二重，梯形阵'],
  [/^(長門|陸奥)改二$/,'长门型齐射 · 旗舰，二号位战舰，梯形阵'],
  [/^(Nelson|Rodney)(改)?$/,'Nelson Touch · 旗舰，三、五号位非空母水面舰，复纵阵'],
  [/^(Colorado|Maryland)改$/,'科罗拉多级齐射 · 旗舰，二、三号位战舰，梯形阵'],
  [/^(Richelieu改|Richelieu Deux|Jean Bart改)$/,'法舰齐射 · 旗舰与二号位为改造后的黎塞留、让巴尔组合，复纵阵'],
  [/^(金剛改二丙|比叡改二丙|榛名改二[乙丙]|霧島改二丙)$/,'金刚型夜战特殊攻击 · 旗舰及指定二号舰，单纵或梯形阵']
 ]
 const cache=new Map()
 function capabilities(id){
  if(cache.has(id))return cache.get(id)
  const m=db.ships[id]
  if(!m)return null
  const rules={},equip=m.compatible||[],has=n=>equip.includes(n),type=n=>equip.some(k=>db.gear[k]?.typeId===n)
  const units=m.copies.map(k=>db.units[k]).filter(Boolean)
  const slots=m.slots||[],max=Math.max(0,...slots),air=' · 搭载 '+slots.join('/')
  const noGear=auto.has(m.name),de=m.typeId===1,normal=[1,2,3,4,21].includes(m.typeId)||m.typeId===22&&has(47)
  const hyuga=m.name==='日向改二'
  const escort=/^(Gambier Bay(改)?|瑞鳳改二乙|龍鳳改二戊?|Langley(改)?|Independence(改| Flight II)?|鳳翔改二戦?)$/.test(m.name)||m.classId===76
  const carrier=m.name==='加賀改二護'||m.classId===76&&m.name.includes('改')
  const limit=de?60:100
  if(noGear)rules.auto='无需声呐或对潜数值门槛'
  if(noGear||normal)rules.asw=noGear?rules.auto:de?'声呐＋面板对潜 ≥60，或面板 ≥75 且装备基础对潜合计 ≥4':'声呐＋面板对潜 ≥100'
  if(escort)rules.asw='面板对潜 ≥65（带声呐 ≥50），另需对潜 ≥7 的舰攻、反潜巡逻机或旋翼机'
  if(carrier)rules.asw='对潜 ≥1 的舰攻或舰爆、反潜巡逻机或旋翼机'
  if(hyuga)rules.asw='S-51J 系×1，或カ号、オ号系列×2'
  const instances=units.map(u=>{
   const items=[...u.slots,u.extra].map(k=>db.gear[db.items[k]?.master]).filter(Boolean)
   const sonar=items.some(g=>[14,40].includes(g.typeId)),gearASW=items.reduce((s,g)=>s+(g.stats.对潜||0),0)
   const air=items.some(g=>[25,26].includes(g.typeId)||[7,8].includes(g.typeId)&&g.stats.对潜>=1)
   const strong=items.some(g=>[25,26].includes(g.typeId)||g.typeId===8&&g.stats.对潜>=7)
   const ready=noGear||normal&&(sonar&&u.asw>=limit||de&&u.asw>=75&&gearASW>=4)||
    carrier&&air||escort&&(strong&&u.asw>=(sonar?50:65)||air&&sonar&&u.asw>=100)||
    hyuga&&(items.some(g=>/^S-51J/.test(g.name))||items.filter(g=>/^[カオ]号観測機/.test(g.name)).length>=2)
   return {unit:u.id,asw:u.asw,sonar,gearASW,ready,short:normal&&!noGear&&Number.isFinite(u.asw)&&!ready?Math.max(0,limit-u.asw):null}
  })
  const ready=instances.filter(x=>x.ready)
  if(ready.length)rules.ready=ready.map(x=>'@'+x.unit+' 对潜 '+(x.asw??'—')).join('、')
  const land=[68,166,167,126,35].filter(has).map(k=>db.gear[k]?.name).filter(Boolean)
  if(land.length)rules.land=land.join('、')
  for(const [key,item] of [['barge',68],['tank',166],['boat',167],['drum',75]])if(has(item))rules[key]='可装备 '+db.gear[item].name
  if(max&&type(45))rules.fighter='可搭载水上战斗机'+air
  if(max&&type(11))rules.bomber='可搭载水上爆击机'+air
  if([13,14].includes(m.typeId))rules.torpedo='潜艇 Lv.10 起可先制雷击'
  else if(type(22))rules.torpedo='需装备甲标的'
  const attack=special.find(([pattern])=>pattern.test(m.name))
  if(attack)rules.special=attack[1]+'。仅列常规舰队示例，仍需核对舰数、损伤与僚舰条件'
  if(m.classId===54)rules.aa='秋月型 · 例：高角炮×2＋电探'
  if(m.classId===91)rules.aa='Fletcher 级 · 例：5inch 単装砲 Mk.30改＋GFCS Mk.37 ×2'
  if(m.classId===99)rules.aa='Atlanta · 例：GFCS Mk.37＋5inch連装両用砲(集中配備) ×2'
  const upper=v=>(Array.isArray(v)?v[1]:v)||0
  const night=upper(m.stats.火力)+upper(m.stats.雷装)
  if(night>=150)rules.night='火力＋雷装上限 '+night+' · 运上限 '+upper(m.stats.运)+'，未计装备'
  if(units.some(u=>u.extra!==0&&u.extra!=null))rules.extra='已开增设的实例 '+units.filter(u=>u.extra!==0&&u.extra!=null).map(u=>'@'+u.id).join('、')
  const result={id,name:m.name,tags:Object.keys(rules),rules,instances,night,aswMax:upper(m.stats.对潜),equipmentKnown:Array.isArray(m.compatible)}
  cache.set(id,result)
  return result
 }
 let routes
 function stages(unit){
  if(!routes)routes=new Map(farms({includeLead:true,includeSingle:true}).map(r=>[r.unit,r.steps]))
  return routes.get(+unit)||[]
 }
 const maxLevel=Math.max(99,...Object.keys(db.meta.xp||{}).map(Number))
 function training(goals={}){
  const rows=[]
  for(const [key,g] of Object.entries(goals)){
   const u=db.units[key]
   if(!u||!g)continue
   const m=db.ships[u.master],target=g.target&&db.ships[g.target]
   const step=target?stages(u.id).find(t=>t.target===target.id):null
   if(g.target&&(!target||target.family!==m.family))continue
   const level=target?(step?.level||0):g.level
   if(!target&&(!Number.isInteger(level)||level<1||level>maxLevel))continue
   const done=target?!step:u.level>=level,remaining=Math.max(0,level-u.level)
   const xp=db.meta.xp?.[level],remainingXP=!remaining?0:Number.isFinite(xp)&&Number.isFinite(u.exp)?Math.max(0,xp-u.exp):null
   const status=done?'已达成':u.level===99&&level>99?'需先婚舰':remaining?'练级中':step?.missing.length?'材料不足':'待改造'
   const reasons=[]
   if(!u.locked)reasons.push('未锁')
   if(u.repair)reasons.push('入渠')
   if(u.fleet>1||u.mission)reasons.push('其他舰队')
   if(u.hp*4<=u.maxHp)reasons.push('大破')
   if([7,11,18].includes(m.typeId))reasons.push('日常演习排除航母')
   if(u.level===99&&level>99)reasons.push('未婚上限')
   rows.push({unit:u.id,master:u.master,family:m.family,name:m.name,level:u.level,target:target?.id,goalLevel:level,
    goal:target?target.name:'Lv.'+level,remaining,remainingXP,done,status,materials:step?.materials||[],blockers:step?.blockers||[],
    practice:remaining>0&&!reasons.length,reasons})
  }
  return rows.sort((a,b)=>Number(a.done)-Number(b.done)||Number(b.practice)-Number(a.practice)||(a.remainingXP??Infinity)-(b.remainingXP??Infinity)||a.unit-b.unit)
 }
 function practiceCandidates(goals){
  const used=new Set()
  return training(goals).filter(r=>{
   if(!r.practice||used.has(r.family))return false
   used.add(r.family);return true
  })
 }
 return {capabilities,capabilityNames:names,training,trainingStages:stages,practiceCandidates,maxTrainingLevel:maxLevel}
}
if(typeof module!=='undefined')module.exports=atlasTraining
