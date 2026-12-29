'use strict'
function mountAtlas(root,data,icons={},actions={}){
 const makeQuery=typeof atlasQuery==='function'?atlasQuery:require('./query')
 let api=makeQuery(data),kind='ships',page=0,selected,compare=[],showDiff=false
 const size=60
 const goalKinds=['training','development','improvement','farm']
 const storageName=k=>'fleet-atlas:'+k+':'+location.pathname
 const readMap=k=>JSON.parse(localStorage.getItem(storageName(k))||'null')
 const maps=()=>Object.fromEntries(goalKinds.map(k=>[k,readMap(k)||{}]))
 const baseKey=storageName('sqlite-base')
 if(actions.targets)try{
  if(!localStorage.getItem(baseKey)){
   for(const k of goalKinds)if(!localStorage.getItem(storageName(k)))localStorage.setItem(storageName(k),JSON.stringify(actions.targets[k]||{}))
   localStorage.setItem(baseKey,JSON.stringify(actions.targets))
  }
 }catch{}
 window.fleetGoalSync={
  read:()=>({base:readMap('sqlite-base'),local:maps()}),
  accept(expected,next){
   const current=JSON.stringify(maps())
   if(current!==JSON.stringify(expected))return false
   const changed=current!==JSON.stringify(next)
   if(changed)for(const k of goalKinds)localStorage.setItem(storageName(k),JSON.stringify(next[k]))
   localStorage.setItem(baseKey,JSON.stringify(next))
   if(changed){loadGoals();training.reload();draw()}
   return true
  }
 }
 function el(tag,text,cls){
  const x=document.createElement(tag)
  if(text!=null)x.textContent=text
  if(cls)x.className=cls
  return x
 }
 function btn(label,run,cls){
  const x=el('button',label,cls)
  x.type='button';x.onclick=run
  return x
 }
 function field(tag,label){
  const x=el(tag)
  x.setAttribute('aria-label',label)
  x.onchange=reset
  return x
 }
 function choices(x,entries){
  x.replaceChildren()
  for(const [v,label] of entries){const opt=el('option',label);opt.value=v;x.append(opt)}
 }
 const app=el('div',null,'atlas'),head=el('header'),top=el('div',null,'line'),meta=el('small')
 const ships=btn('舰娘',()=>switchTo('ships')),gear=btn('装备',()=>switchTo('gear'))
 const q=field('input','图鉴搜索'),filter=field('select','持有状态')
 q.type='search';q.placeholder='名称、拼音 / 首字母、假名、图鉴号、#ID、@实例';q.oninput=reset
 let desc=false,order='no'
 function sortHeading(tr,fields){
  const th=el('th')
  for(const [key,label] of fields){
   const active=order===key
   if(active)th.setAttribute('aria-sort',desc?'descending':'ascending')
   th.append(btn(label+(active?(desc?' ↓':' ↑'):''),()=>{
    desc=active?!desc:!['name','no','type','remaining','xp','status','rank','target','targetName'].includes(key)
    order=key;reset();detail.scrollTop=0
   },active?'sortActive':''))
  }
  tr.append(th)
 }
 const tray=el('div',null,'line wrap'),content=el('div',null,'content'),list=el('section'),detail=el('aside')
 const tools=el('div',null,'tools'),summary=el('div',null,'summary')
 let developing=false,devGroup="",devKey="",farming=false,workshop=false,weekday=-1
 const farmTab=btn('牧场',()=>switchTo('ships',null,true))
 const workTab=btn('改修',()=>switchTo('gear',null,false,true))
 const devTab=btn('开发',()=>switchTo('gear',null,false,false,true))
 const questTab=btn('任务',()=>switchTo('quests'))
 let questType='',questMonth=0,questHistory=[]
 const expTab=btn('远征',()=>switchTo('expeditions'))
 let expHours=false,expLimit=0
 const seas=['全部海域','镇守府','南西诸岛','北方','西方','南方','','南西海域']
 const shopTab=btn('道具',()=>switchTo('shop'))
 top.append(el('strong','舰队图鉴'),ships,gear,devTab,workTab,farmTab,shopTab,expTab,questTab)
 const wide=el('div',null,'line zoom')
 let zoom=100
 function scale(n){zoom=Math.max(70,Math.min(180,n));app.style.zoom=zoom+'%';app.style.height=10000/zoom+'vh';percent.textContent=zoom+'%'}
 function setZoom(n){scale(n);window.fleetPrefs?.set({zoom})}
 window.addEventListener('atlas-preferences',e=>{if(Number.isFinite(e.detail.zoom)&&zoom!==e.detail.zoom)scale(e.detail.zoom)})
 const percent=btn('100%',()=>setZoom(100))
 function iconButton(run){
  const button=btn('',run,'atlasIcon')
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const path=document.createElementNS(svg.namespaceURI,'path')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
  svg.append(path);button.append(svg)
  button.setIcon=(label,d)=>{
   button.title=label;button.setAttribute('aria-label',label);path.setAttribute('d',d)
  }
  return button
 }
 const reload=iconButton(()=>location.reload())
 reload.setIcon('刷新图鉴','M20 4v6h-6 M20 10a8.3 8.3 0 1 0-.8 6')
 const fullscreen=iconButton(()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
 function updateFullscreen(){
  if(document.fullscreenElement)fullscreen.setIcon('退出全屏','M9 3v6H3 M15 3v6h6 M3 15h6v6 M21 15h-6v6')
  else fullscreen.setIcon('全屏','M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5')
 }
 updateFullscreen()
 document.addEventListener('fullscreenchange',updateFullscreen)
 wide.append(btn('−',()=>setZoom(zoom-10)),percent,btn('＋',()=>setZoom(zoom+10)),reload,fullscreen)
 let nonDevelopable=false,finalOnly=false,excludeDevelopable=true
 top.append(meta,wide)
 const appearance=typeof atlasBackground==='function'?atlasBackground:require('./background')
 appearance(app,wide,el,btn)
 if(actions.refresh)top.append(btn('同步',()=>{try{update(actions.refresh())}catch(e){meta.textContent=e.message}}))
 if(actions.open)top.append(btn('离线版',actions.open))
 const clear=btn('重置',()=>switchTo(kind,null,farming,workshop,developing))
 tools.append(q,filter,clear)
 let quickTypes=[],backStack=[],section='资料'
 let shipClass=null
 const hasClassMenu=()=>isShip()&&!farming&&quickTypes.length>0
 filter.onchange=()=>{
  if(!isShip()&&filter.value==='develop'){nonDevelopable=false;quickBar()}
  reset()
 }
 const quick=el('div',null,'quick')
 list.addEventListener('scroll',e=>{
  if(e.target.classList.contains('scroll'))e.target.classList.toggle('panned',e.target.scrollLeft>0)
 },true)
 head.append(top,quick,tools,tray)
 content.append(list,detail);app.append(head,summary,content);root.replaceChildren(app)
 const isShip=()=>kind==='ships'
 let offline=!!actions.offline||!actions.refresh
 function reset(){page=0;selected=null;showDiff=false;if(list.querySelector('.scroll'))list.querySelector('.scroll').scrollTop=0;draw()}
 function switchTo(k,id,farm=false,improve=false,dev=false){
  developing=dev;devGroup='';devKey='';devTab.className=dev?'active':''
  if(dev)compare=[]
  workshop=improve;weekday=workshop?7:-1;workTab.className=workshop?'active':''
  // Keep an explicitly linked item visible even on a non-improvement day.
  if(workshop&&id&&!data.gear[id]?.routes?.some(r=>r.days.some(([mask])=>mask[jstDay()]==='1')))weekday=-1
  if(workshop){compare=[];loadGoals()}
  farming=farm
  farmTab.className=farm?'active':''
  q.placeholder=farm?'舰名、赠品、拼音 / 首字母、@实例 ID':'名称、拼音 / 首字母、假名、图鉴号、#ID、@实例'
  if(kind!==k)compare=[]
  training.restore();kind=k;shipClass=null;nonDevelopable=false;excludeDevelopable=true;quickTypes=[];section='资料';if(!id)backStack=[];finalOnly=isShip()&&!farm&&!id
  ships.className=!farm&&isShip()?'active':''
  gear.className=k==='gear'&&!workshop&&!dev?'active':''
  questTab.className=k==='quests'?'active':''
  expTab.className=k==='expeditions'?'active':''
  shopTab.className=k==='shop'?'active':''
  choices(filter,[['','全部持有状态'],['owned',isShip()?'当前持有':'已持有'],['missing',isShip()?'当前未持有':'未持有'],['duplicates',isShip()?'同系重复':'多件'],...isShip()?[['prior','前序或互转持有'],['train','已设培养目标'],['trainPending','培养未达成'],['trainDone','培养已达成'],['practice','演习候选']]:[['free','有闲置'],['locked','有锁定'],['fit','有适重资料'],['bonus','有装备加成'],['develop','可开发'],['conflict','开发记录有分歧'],['singleSource','开发缺少佐证'],['quest','任务可得'],['gift','改造赠送'],['upgrade','可改修']]])
  if(dev){
   q.placeholder='装备、秘书舰、配方，或 #19 + #25 查共同配方'
   choices(filter,[['','全部装备'],['pending','开发未达标'],['goals','已设开发目标'],['done','开发已达标'],['owned','已持有'],['missing','未持有'],['free','有闲置']])
  }
  if(workshop)choices(filter,[['','全部装备'],['pending','目标未达成'],['goals','已设目标'],['done','目标已达成'],['owned','已持有'],['missing','未持有']])
  if(k==='quests'){
   questType='';questMonth=0;questHistory=[]
   q.placeholder='任务名、#编号、代号、海域或奖励'
   choices(filter,['','日常','周常','月常','季常','年常','单次','限时','待核'].map(k=>[k,k||'全部']))
  }
  if(k==='expeditions'){
   q.placeholder='远征编号、名称、奖励，如 37、东京、桶'
   choices(filter,seas.map((s,i)=>[i||'',s]).filter(x=>x[1]))
   expHours=false;expLimit=0
  }
  if(k==='shop'){
   q.placeholder='道具、别名、日元价格或 #道具编号'
   const categories=new Set(api.shop().map(x=>x.type))
   const sorted=new Set(['资源','工厂','兵装资材','改造材料','航空材料','扩张','出击','家具','纪念章','节庆','礼包','限定',...categories])
   choices(filter,[['','全部分类'],...[...sorted].filter(t=>categories.has(t)).map(t=>[t,t])])
  }
  filter.hidden=farm||k==='quests'||k==='expeditions'||k==='shop';order=k==='quests'?'period':farm?'rank':k==='gear'&&!improve&&!dev?'goals':'no'
  if(farm){
   choices(filter,[['','全部副本'],['gift','有赠品'],['ready','等级已满足'],['now','可立即改造'],['short','材料不足'],['unavailable','不可开发赠品'],['material','改修素材'],['locked','已锁定'],['unlocked','未锁定'],['rare','不可开发且持有 ≤1'],['missing','有未持有装备'],['cheap','免特殊材料'],['none','无后续赠品'],['lead','含参照舰']])
  }
  quickBar();desc=false;q.value='';selected=id;page=0;list.replaceChildren();showDiff=false;draw()
 }
 function open(k,id,row){
  if(developing&&devGroup==='joint'||selected&&(developing||workshop||!(kind===k&&id===selected))){
   backStack.push({scroll:list.querySelector(".scroll")?.scrollTop,left:list.querySelector(".scroll")?.scrollLeft,detailY:detail.scrollTop,developing,devGroup,devKey,workshop,weekday,farming,kind,selected,section,q:q.value,filter:filter.value,order:order,desc,page,quickTypes,excludeDevelopable,nonDevelopable,final:finalOnly})
   backStack.at(-1).shipClass=shipClass;backStack.at(-1).training=training.state()
   if(backStack.length>40)backStack.shift()
  }
  if(developing||workshop||farming||kind!==k)switchTo(k,id)
  else if(isShip()&&row?.isConnected&&!showDiff){
   list.querySelector('.entry.here')?.classList.remove('here')
   row.classList.add('here')
   selected=id
   renderDetail(api.get(k,id))
  }
  else{selected=id;showDiff=false;draw()}
  detail.scrollTop=0
  if(app.clientWidth<840)detail.scrollIntoView({block:'start'})
 }
 function chip(label,fn){return btn(label,fn,'chip')}
 function photo(m,folder,cls){
  const im=el('img',null,cls)
  im.alt=m.name;im.loading=cls==='thumb'?'lazy':'eager'
  im.onerror=()=>{im.onerror=null;if(folder==='gear'&&icons[m.icon]){im.src=icons[m.icon];im.title='暂无卡面，显示类别图标'}else im.replaceWith(el('small','暂无图片'))}
  im.src='./'+folder+'/'+m.id+'.png'
  return im
 }
 function picture(m){
  const wrap=el('div',null,'art'),bar=el('div',null,'line')
  let folder=isShip()?'card':'gear'
  function show(f){
   folder=f
   const im=photo(m,f,'portrait')
   im.title='点击放大'
   im.onclick=()=>{
    const dlg=el('dialog'),large=photo(m,folder,'big')
    dlg.append(large,el('small','点击或按 Esc 关闭'))
    dlg.onclick=()=>dlg.close();dlg.onclose=()=>dlg.remove()
    app.append(dlg);dlg.showModal()
   }
   wrap.replaceChildren(im,bar)
  }
  if(isShip())bar.append(chip('卡面',()=>show('card')),chip('立绘',()=>show('character_up')))
  show(folder);return wrap
 }
 function markGear(node,m){
  if(!m||data.gear[m.id]!==m)return node
  const status=m.develop===false?'不可开发':m.develop===true?'可开发':'开发待核'
  node.dataset.development=status
  node.classList.add('gearName')
  node.title=status
  if(m.develop==null)node.dataset.pending='true'
  return node
 }
 // Free-text source notes can mention several rewards. Prefer the longest known name.
 let gearNames,gearPattern
 function equipmentText(tag,value,cls){
  const node=el(tag,null,cls)
  if(!value)return node
  if(!gearNames){
   gearNames=new Map()
   for(const m of Object.values(data.gear))for(const name of [m.name,m.zh]){
    if(!name)continue
    if(gearNames.has(name)&&gearNames.get(name)!==m)gearNames.set(name,null)
    else gearNames.set(name,m)
   }
   const patterns=[...gearNames.keys()].sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'))
   gearPattern=new RegExp('(?<![A-Za-z0-9])(?:'+patterns.join('|')+')(?![A-Za-z0-9])','g')
  }
  let pos=0
  for(const match of String(value).matchAll(gearPattern)){
   const m=gearNames.get(match[0])
   if(!m)continue
   node.append(value.slice(pos,match.index),markGear(el('span',match[0]),m))
   pos=match.index+match[0].length
  }
  node.append(value.slice(pos))
  return node
 }
 function peek(m){
  const b=el('div',null,'identity')
  b.append(photo(m,isShip()?'banner':'gear','thumb'))
  const title=el('div')
  title.append(markGear(el('b',m.name),m),el('small','No.'+m.no+' · '+(isShip()?(api.shipCode(m.typeId)||m.type)+' '+api.className(m):m.type)))
  b.append(title)
  return b
 }
 const fmt=v=>Array.isArray(v)?v.join(' → '):v??'—'
 function withLevel(node,level,master,suffix=''){
  const required=api.finalRemodelLevel(master)
  if(level>=100){
   const gold=el('span',level,'marriedLevel')
   gold.title='婚舰 Lv.'+level
   node.append(gold)
  }else if(level<required){
   const gray=el('span',level,'trainingLevel')
   gray.title='最终改造需 Lv.'+required+'，还差 '+(required-level)+' 级'
   node.append(gray)
  }else node.append(String(level))
  if(suffix)node.append(suffix)
  return node
 }
 function highestLevel(node,m){
  const {highestLevel:level,priorLeader}=api.shipStock(m.id)
  if(!level){node.append('–');return node}
  if(priorLeader)node.append(el('span',level,'trainingLevel'))
  else withLevel(node,level,m.id)
  const num=node.lastElementChild
  node.title=stockHint(m)+(priorLeader?'\n最高等级来自'+(api.shipStock(m.id).mutual.includes(priorLeader)?'互转':'前序')+'舰 @'+priorLeader:num?.title?'\n'+num.title:'')
  if(num)num.title=node.title
  return node
 }
 function stockHint(m){
  const {prior,priorCount,mutual}=api.shipStock(m.id)
  const groups=new Map([[m.id,[...m.copies]]])
  for(const id of prior){
   const master=data.units[id].master
   if(!groups.has(master))groups.set(master,[])
   groups.get(master).push(id)
  }
  const lines=[]
  for(const [master,ids] of groups){
   const levels=ids.map(id=>data.units[id].level).sort((a,b)=>b-a)
   const counts=new Map()
   for(const n of levels)counts.set(n,(counts.get(n)||0)+1)
   const text=[...counts].map(([n,count])=>'Lv.'+n+(count>1?' ×'+count:'')).join('、')
   lines.push((master===m.id?'当前 · ':mutual.includes(ids[0])?'互转 · ':'前序 · ')+data.ships[master].name+' No.'+data.ships[master].no+'　'+ids.length+' 艘　'+(text||'未持有'))
  }
  return ['当前 '+m.count+' 艘 · 前序 '+(priorCount-mutual.length)+' 艘 · 互转 '+mutual.length+' 艘 · 合计 '+(m.count+priorCount)+' 艘',...lines].join('\n')
 }
 function shipCount(node,m){
  const {priorCount}=api.shipStock(m.id)
  node.title=stockHint(m)
  node.setAttribute('aria-label',node.title)
  if(!m.count&&!priorCount)node.append('–')
  else{
   node.append(el('span',m.count,'currentCount'))
   if(priorCount)node.append(el('span','+'+priorCount,'priorCount'))
  }
  return node
 }
 function statCell(tag,key,value,cls=''){
  const cell=el(tag,key==='射程'&&value==='无'?'–':fmt(value),cls)
  if(key==='射程')cell.dataset.range=value
  if(key==='航速')cell.dataset.speed=value
  return cell
 }
 function markRank(cell,m,key){
  if(m&&isShip()){
   const rank=api.shipRank(m,key,finalOnly)
   if(rank){
    cell.dataset.shipRank=rank
    cell.title=([8,9].includes(m.typeId)?'战舰 BB / FBB':m.type)+' · '+key+' 第 '+rank+' 名（同值并列'+(['燃料','弹药'].includes(key)?'，消耗越低越好':'')+'）'
   }
  }
  return cell
 }
 function stats(rows,m){
  const t=el('div',null,'stats')
  for(const [name,value] of rows){const cell=el('div');cell.append(el('small',name),statCell('b',name,value));t.append(markRank(cell,m,name))}
  return t
 }
 function compareView(){
  const ms=compare.map(id=>api.get(kind,id)),table=el('table')
  const row=(key,vs,best)=>{
   const r=el('tr');r.append(el('th',key))
   for(const [i,v] of vs.entries())r.append(markRank(statCell('td',key,v,best!=null&&v===best?'best':''),ms[i],key))
   table.append(r)
  }
  row('项目',ms.map(m=>m.name))
  table.querySelectorAll('td').forEach((cell,i)=>markGear(cell,ms[i]))
  const art=el('tr');art.append(el('th','图鉴'))
  for(const m of ms){const cell=el('td');cell.append(photo(m,isShip()?'card':'gear','comparePic'));art.append(cell)}
  table.append(art)
  if(isShip()){
   const stock=el('tr');stock.append(el('th','持有'))
   for(const m of ms)stock.append(shipCount(el('td'),m))
   table.append(stock)
   const r=el('tr');r.append(el('th','最高Lv'))
   for(const m of ms)r.append(highestLevel(el('td'),m))
   table.append(r)
  }
  for(const key of [...(isShip()?[]:['count']),...new Set(ms.flatMap(m=>Object.keys(m.stats)))]){
   const vs=ms.map(m=>api.value(m,key))
   row(key==='count'?'持有':key,vs,vs.every(Number.isFinite)&&new Set(vs).size>1&&!['燃料','弹药','部署成本'].includes(key)?Math.max(...vs):null)
  }
  detail.append(el('h3','属性对比'),el('small','舰娘区间属性按上限比较，绿色为较大值。'),table)
 }
 function gearLink(id,prefix='',suffix=''){
  return markGear(chip(prefix+(data.gear[id]?.name||'#'+id)+suffix,()=>open('gear',id)),data.gear[id])
 }
 function gearIcon(m){
  if(!icons[m.icon])return el('small',m.type)
  const im=el('img',null,'giftImage')
  im.src=icons[m.icon];im.alt=m.type;im.title=m.type
  return im
 }
 function fitLine(ship,hide=false){
  const row=el('div',null,'links')
  if(!ship.initial)row.append(el('small','当前未收录'))
  else if(!ship.initial.some(Boolean))row.append(el('small',ship.remodel?'无赠品':'无初装'))
  else if(hide&&ship.initial.every(v=>!v||data.gear[v.item]?.develop===true))row.append(el('small','可开发装备已隐藏'))
  else for(const [j,v] of ship.initial.entries()){
   if(hide&&v&&data.gear[v.item]?.develop===true)continue
   if(v){
    const link=gearLink(v.item,'',v.star?' ★'+v.star:'')
    link.classList.remove('chip');link.classList.add('farmGift')
    if(data.gear[v.item])link.prepend(gearIcon(data.gear[v.item]))
    link.prepend((j+1)+' · ')
    row.append(link)
   }
   else row.append(el('small','槽 '+(j+1)+' 空'))
  }
  return row
 }
 function reverseView(m){
  const result=api.reverseFarm(m.id)
  const routes=result.routes
  const units=new Set(routes.map(x=>x.unit))
  detail.append(el('h4','母港反查 · '+units.size+' 艘 / '+routes.length+' 条路线'),
   el('small','持有 '+m.count+' · 闲置 '+m.free+'　只列今后新增该装备的阶段。同一艘的累计收益不能相加。'))
  if(!routes.length)detail.append(el('p','母港没有可继续改造获得此装备的舰娘。'))
  for(const lead of [false,true]){
   const group=routes.filter(x=>x.lead===lead)
   if(!group.length)continue
   detail.append(el('h4',lead?'参照舰与唯一舰 · 请先考虑保留用途':'重复舰 · 优先可立即改造，再比较缺口、特殊材料种类和经验'))
   for(const x of group){
    const box=el('details',null,'reverseRoute'),summary=el('summary')
    summary.append(withLevel(el('b',x.name+' Lv.'),x.level,x.master,' → '+x.targetName+' Lv.'+x.required),
     el('small','@'+x.unit+(x.locked?' · 已锁':' · 未锁')+(x.single?' · 唯一舰':'')+'　剩余 '+xpText(x.remainingXP)+' EXP　新增 '+x.added.map(g=>(g.star?'★'+g.star:'')+'×'+g.count).join('、')+' / 累计 '+x.cumulative),
     el('small',x.canRemodel?'可立即改造':x.blockers.join(' · '),x.canRemodel?'farmOK':''))
    if(x.special.length)summary.append(el('small',x.materials.filter(v=>x.special.includes(v.name)).map(v=>v.name+' ×'+v.need).join(' · ')))
    box.append(summary)
    for(const v of x.materials)box.append(el('small',v.name+'　需要 '+v.need+' / 持有 '+(v.have??'待核')+(v.short?' · 缺 '+v.short:''),v.short?'farmWarn':''))
    box.append(chip('查看改造树',()=>{open('ships',x.master);section='初装与改造';draw()}))
    detail.append(box)
   }
  }
  const stages=new Map(result.donors.map(d=>[d.ship,d]))
  detail.append(el('h4','全部赠送形态 · '+stages.size))
  for(const d of stages.values()){
   const stock=result.donors.filter(x=>x.ship===d.ship)
   detail.append(chip(d.name+' ×'+stock.length,()=>open('ships',d.ship)),el('small',d.before.map(v=>v.name+' Lv.'+v.level).join(' / ')||'前置待核'))
  }
  if(!stages.size)detail.append(el('small','未收录改造赠送。未改初装、开发、任务与改修请看「获取途径」。'))
 }
 function grants(m,output=detail){
  const src=api.sources(m.id)
  output.append(el('h4','获取途径'),el('p',src.develop==null?'开发状态待核对':src.develop?'可开发 · 配方和秘书舰需另核对':'不可开发'))
  const v=src.verification
  if(v){
   const evidence=el('details')
   evidence.append(el('summary','开发核对 · '+v.status))
   for(const [label,yes] of v.evidence)evidence.append(el('small',label+'　'+(yes?'可开发':'不可开发')))
   if(v.conflict)evidence.append(el('p','来源有分歧，明确开发记录与另一站相符时优先采用正向证据。'))
   if(v.secretary)evidence.append(el('p','日文表指定秘书舰 · '+v.secretary))
   evidence.append(el('small','未列出不代表不可开发。日文开发理论值不是推荐配方。'))
   output.append(evidence)
  }
  if(output===detail)output.append(chip('反查牧场路线',()=>{section='反向牧场';draw();detail.scrollTop=0}))
  if(m.first)output.append(equipmentText('small',m.first))
  if(!src.develop&&![src.quests,src.upgrades,src.remodel,src.initial,src.regular,src.history].some(rows=>rows.length))output.append(el('p','暂无已核实的获取途径。'))
  if(src.development)output.append(equipmentText('div',src.development,'reward'))
  for(const [name,rows] of [['任务奖励',src.quests],['改修转入',src.upgrades],['改造赠送',src.remodel],['未改初装',src.initial]]){
   const group=el('details');group.open=rows.length>0&&rows.length<=6
   group.append(el('summary',name+'　'+rows.length))
   if(!rows.length)group.append(el('small','未收录对应记录'))
   for(const x of rows){
    if(x.ship)group.append(chip(x.name+' · 槽'+x.slot+(x.star?' ★'+x.star:'')+' · 持有'+x.owned,()=>open('ships',x.ship)))
    else if(x.item)group.append(gearLink(x.item,'', ' → ★'+x.recipe.start))
    else{
     const line=el('div',null,'reward')
     line.append(el('small',[x.code,x.no?'#'+x.no:'',x.period,x.choice?'选择奖励':'奖励', '×'+x.count,x.star?'★'+x.star:''].filter(Boolean).join(' · ')),equipmentText('span',x.title))
     if(x.origin)line.append(el('small',x.origin+(x.alternate?' · 数量或星级待核，来源表 ×'+x.alternate.count+' ★'+x.alternate.star:'')))
     if(x.note)line.append(equipmentText('small',x.note))
     group.append(line)
    }
   }
   output.append(group)
  }
  for(const [label,rows] of [['百科补充',src.regular],['限定任务、活动与战果记录',src.history]]){
   if(!rows.length)continue
   const box=el('details')
   box.append(el('summary',label+' · '+rows.length))
   for(const x of rows){
    const line=el('div',null,'reward')
    line.append(equipmentText('b',x.way+' ×'+x.count+(x.star!=='0'?' '+x.star:'')),equipmentText('small',x.note))
    box.append(line)
   }
   output.append(box)
  }
  output.append(el('small','舰娘百科 '+data.meta.reference+' · 记录不代表已解锁或仍在发放，未收录不等于无法获得。'))
 }
 function upgrades(m,day=-1){
  detail.append(el('h4','改修树'))
  function branches(node,parent){
   for(const b of node.branches){
    const row=el('div',null,'branch')
    row.append(gearLink(b.child.id,'↳ ',(b.recipe.start?' ★'+b.recipe.start:'')+' ×'+b.child.count))
    if(b.child.cycle)row.append(el('small','可循环更新'))
    else branches(b.child,row)
    parent.append(row)
   }
  }
  for(const [dir,label] of [['from','上游装备'],['next','后续装备']]){
   const tree=api.tree(m.id,dir)
   if(tree.branches.length){
    const box=el('details');box.open=true
    box.append(el('summary',label));branches(tree,box);detail.append(box)
   }
  }
  const week='日一二三四五六',today=new Date(Date.now()+9*3600000).getUTCDay()
  if(!m.routes?.length)detail.append(el('p','当前改修表未收录本装备的配方。'))
  for(const r of m.routes||[]){
   if(day>=0&&!r.days.some(([mask])=>mask[day]==='1'))continue
   const box=el('details');box.open=true
   const heading=el('summary',r.target?'更新至 ':'强化至 ★max')
   if(r.target)heading.append(markGear(el('span',data.gear[r.target].name+(r.start?' ★'+r.start:'')),data.gear[r.target]))
   box.append(heading,el('small','每次 '+r.base))
   for(const [days,ship] of r.days){
    if(day>=0&&days[day]!=='1')continue
    const on=days[today]==='1'
    box.append(el('div',(on?'今日 · ':'')+ship+'　'+Array.from(week,(d,j)=>days[j]==='1'?d:'·').join(' '),on?'today':''))
   }
   box.append(el('small','日本时间 · 开发、螺丝均为普通 / 确实化'))
   r.cost.forEach(([stage,dev,screw,raw],j)=>{
    const line=el('div',null,'reward')
    line.append(el('b',stage+'　开发 '+dev+'　螺丝 '+screw),equipmentText('div',raw))
    for(const [item,n] of r.materials[j]){
     if(data.gear[item])line.append(gearLink(item,'', ' · 闲置 '+data.gear[item].free+' / 需 '+(n??'?')))
    }
    box.append(line)
   })
   if(r.screws!=null)box.append(el('p','★0 → '+(r.target?'更新':'★max')+'　螺丝 '+r.screws+' / '+r.safe+'（按每次成功）'))
   detail.append(box)
  }
  if(m.usedBy?.length){
   const box=el('details')
   box.append(el('summary','用作素材 · '+m.usedBy.length+' 条'))
   for(const r of m.usedBy)box.append(gearLink(r.item,'', ' '+r.stage+' ×'+(r.count??'?')))
   detail.append(box)
  }
  detail.append(el('small','改修表 '+data.meta.recipes+' · 闲置包含锁定件，特殊更新条件以游戏为准。'))
 }
 function quickBar(){
  quick.replaceChildren()
  if(kind==='quests'){
   const rows=api.quests({q:q.value,type:questType,scope:devGroup})
   for(const opt of filter.options){
    const n=opt.value?rows.filter(r=>r.period===opt.value).length:rows.length
    if(!n&&opt.value==='待核'&&!filter.value.includes('待核'))continue
    const b=btn(opt.textContent,()=>{filter.value=opt.value;questMonth=0;reset()},filter.value===opt.value?'active':'')
    b.dataset.code=n;quick.append(b)
   }
   return
  }
  if(kind==='shop'||kind==='expeditions'){
   for(const opt of filter.options){
    const chosen=filter.value===opt.value
    const b=btn(opt.textContent,()=>{filter.value=opt.value;reset()},chosen?'active':'')
    b.dataset.code=kind==='expeditions'?api.expeditions({area:opt.value,q:q.value,minutes:expLimit,scope:devGroup}).length:api.shop({q:q.value,scope:devGroup,type:opt.value}).length
    b.setAttribute('aria-pressed',String(chosen))
    quick.append(b)
   }
   return
  }
  if(farming){
   const bar=el('div',null,'farmFilters')
   const toggle=btn('排除可开发装备',()=>{
    excludeDevelopable=!excludeDevelopable;quickBar();reset()
   },'finalFilter'+(excludeDevelopable?' active':''))
   toggle.setAttribute('aria-pressed',String(excludeDevelopable))
   bar.append(toggle)
   for(const opt of filter.options){
    const chosen=opt.value===filter.value
    const b=btn(opt.textContent,()=>{filter.value=opt.value;quickBar();reset()},chosen?'active':'')
    b.setAttribute('aria-pressed',String(chosen))
    bar.append(b)
   }
   quick.append(bar)
  }
  if(isShip()&&!farming){
   const toggle=btn('只看最终改造形态',()=>{
    finalOnly=!finalOnly;quickBar();reset()
   },'finalFilter'+(finalOnly?' active':''))
   toggle.title='保留无后续改造的舰娘和可互相转换的最终形态。再次点击取消。'
   toggle.setAttribute('aria-pressed',String(finalOnly))
   quick.append(toggle)
  }
  if(!isShip()&&!developing){
   const label=el('label','只看不可开发','nonDevelopable')
   const box=el('input')
   box.type='checkbox';box.checked=nonDevelopable
   box.onchange=()=>{
    nonDevelopable=box.checked
    if(nonDevelopable&&filter.value==='develop')filter.value=''
    reset()
   }
   label.prepend(box);quick.append(label)
  }
  const groups=isShip()?{'全部':[],'海防':[1],'驱逐':[2],'轻巡':[3],'雷巡':[4],'重巡':[5],'航巡':[6],'战舰':[8,9],'航战':[10],'轻母':[7],'正航':[11],'装母':[18],'潜艇':[13,14],'水母':[16],'辅助':[17,19,20,21,22]}:
   {'全部':[],'小炮':[1],'中炮':[2],'大炮':[3],'副炮':[4],'鱼雷':[5,22,32],'舰战':[6,56],'舰爆':[7,57],'舰攻':[8],'舰侦':[9],'水上机':[10,11,41,45],'陆航':[47,48,49,53],'电探':[12,13],'对潜':[14,15,25,26,40],'防空':[21,36],'登陆':[24,37,46,52],'其他':[17,18,19,23,27,28,29,30,31,33,34,35,39,42,43,44,50,51,54]}
  for(const [label,types] of Object.entries(groups)){
   const button=btn(label,()=>{
    quickTypes=types;shipClass=null
    if(hasClassMenu()){order='shipClass';desc=false}
    else if(order==='shipClass'){order='no';desc=false}
    quickBar();reset()
   },quickTypes.join()===types.join()?'active':'')
   if(types.length&&isShip()){
    const code=types.map(api.shipCode).filter(Boolean).join('/')
    button.dataset.code=types.length>2?'AUX':code
    button.title=code+' · '+label
    button.setAttribute('aria-label',label+' '+code)
   }else if(types.length){
    const preferred={1:1,2:2,3:3,4:4,5:5,6:6,7:7,8:8,9:9,10:10,47:37,12:11,14:18,21:15,24:20,17:19}[types[0]]
    const sample=Object.values(data.gear).find(m=>m.typeId===types[0]&&m.icon===preferred)||Object.values(data.gear).find(m=>types.includes(m.typeId))
    if(sample){
     const image=el('img')
     image.alt='';image.src=icons[sample.icon]||'./gear/'+sample.id+'.png'
     image.onerror=()=>image.remove()
     button.prepend(image)
    }
   }
   button.setAttribute('aria-pressed',String(button.className==='active'))
   quick.append(button)
  }
  if(hasClassMenu()){
   const bar=el('div',null,'shipClasses')
   const groups=new Map([[null,'全部舰型']])
   for(const m of api.search('ships',{types:quickTypes,final:finalOnly,sort:'shipClass'}))groups.set(m.classId||0,api.className(m))
   if(!groups.has(shipClass))shipClass=null
   for(const [id,name] of groups){
    const b=btn(name,()=>{
     shipClass=id
     if(id===null){order='shipClass';desc=false}
     quickBar();reset()
    },shipClass===id?'active':'')
    b.setAttribute('aria-pressed',String(shipClass===id))
    bar.append(b)
   }
   quick.append(bar)
  }
 }
 const xpText=n=>n==null?'待核':n.toLocaleString('zh-CN')
 const resourceSymbols={
  燃料:['#80d5a7','M4 2h12v16H4zM3 4h14v2H3zM3 13h14v2H3z'],
  铝土:['#e6a583','M1 15l5-10 8-2 5 11-6 4-9-1z'],
  钢材:['#bed5e5','M2 3h16v4H2zM7 7h6v6H7zM2 13h16v4H2z'],
  弹药:['#ebc982','M2 8l2-6 2 6v9H2zM8 8l2-6 2 6v9H8zM14 8l2-6 2 6v9h-4z'],
  开发资材:['#78d9f3','M10 1l9 7-9 11L1 8zM5 8l5 7 5-7-5-4z'],
  高速建造材:['#f2aa71','M4 10h12v7H4zM7 8Q4 5 9 1Q8 5 11 7Q15 4 13 2Q18 5 14 9H7z'],
  设计图:['#85cfff','M2 2h16v16H2zM4 4v12h12V4zM5 6h7v2H8v5H5zM10 10h5v5h-5z'],
  战斗详报:['#f1d9ac','M3 1h10l4 4v14H3zM6 6v2h8V6zM6 10v2h8v-2zM6 14v2h5v-2z'],
  航空资材:['#89dce2','M9 2q1-3 2 0l1 5 7 3v3l-7-2-1 5 3 1v2l-4-1-4 1v-2l3-1-1-5-7 2v-3l7-3z'],
  弹射器:['#e2c493','M2 15L15 2h-4V0h8v8h-2V4L5 16h13v3H2z'],
  兵装资材:['#b9cfe2','M1 6l9-5 9 5-9 5zM1 8l8 5v6l-8-5zM19 8l-8 5v6l8-5z'],
  炮熕资材:['#f3a288','M1 18v-6l4-4h7l4 4v6zM4 8l9-8 2 2-7 6zM10 8l8-6 2 3-6 5z'],
  螺丝:['#cbd9eb','M5 2h10l5 8-5 8H5l-5-8zM6 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0'],
  海外舰最新技术:['#b9a6ff','M10 0l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM10 7l-3 3 3 3 3-3z']
 }
 function remodelCosts(x){
  const lines=el('div',null,'costLines'),basic=el('div',null,'costBasic'),special=el('div',null,'costSpecial')
  for(const [name,need] of Object.entries(x.cost)){
   if(!(need>0))continue
   const ordinary=['钢材','弹药','开发资材','高速建造材'].includes(name)
   const have=data.meta.stock?.[name],known=Number.isFinite(have)
   const [color,d]=resourceSymbols[name]||resourceSymbols.兵装资材
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
   svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('aria-hidden','true')
   const path=document.createElementNS(svg.namespaceURI,'path')
   path.setAttribute('fill',color);path.setAttribute('fill-rule','evenodd');path.setAttribute('d',d);svg.append(path)
   const token=el('span',null,'costItem')
   const amount=el('b',ordinary?xpText(need):need+'/'+(known?have:'?'))
   if(!ordinary&&known)amount.className=have>=need?'enough':'shortage'
   token.title=name+' · 本次所需 '+need+' · 当前库存 '+(known?have:'待核')
   token.append(svg,el('span',name),amount)
   ;(ordinary?basic:special).append(token)
  }
  if(basic.childElementCount)lines.append(basic)
  if(special.childElementCount)lines.append(special)
  if(!lines.childElementCount||x.costKnown===false)lines.append(el('small','消耗待核'))
  return lines
 }
 function remodelView(m,route=null){
  const tree=el('div',null,'remodelTree')
  const paths=api.remodelTree(m.id)
  const caption=x=>x.name+(paths.flat().some(n=>n.id!==x.id&&data.ships[n.id].name===x.name)?' #'+x.id:'')
  for(const path of paths){
   const branch=el('div',null,'remodelPath')
   tree.append(branch)
   for(const node of path){
    const x=data.ships[node.id],active=x.id===m.id
    const card=btn('',()=>{if(route||!active)open('ships',x.id)},'remodelNode')
    if(active)card.setAttribute('aria-current','true')
    const name=el('span')
    const info=el('small',[api.shipCode(x.typeId),x.type,x.count?'持有 '+x.count+' · 最高 Lv.':'未持有'].filter(Boolean).join(' · '))
    if(x.count)withLevel(info,x.maxLevel,x.id)
    name.append(el('b',caption(x)),info)
    card.append(photo(x,'banner','remodelImage'),name)
    if(active)card.append(el('strong','当前'))
    const stage=el('div',null,'remodelStage')
    const step=route?.steps.find(t=>t.target===x.id)
    if(route?.target===x.id){
     stage.classList.add('farmTarget')
     card.append(el('strong','目标'))
    }
    const gifts=step?el('div',null,'links'):fitLine(x,farming&&excludeDevelopable)
    if(step){
     for(const g of step.incremental)gifts.append(route.gift(g))
     if(!step.incremental.length)gifts.append(el('small',step.unknown?'初装待核':step.items.length?'可开发赠品已隐藏':'无赠品'))
    }
    gifts.prepend(el('small',step?'本阶新增':x.remodel?'改造赠送':'初始装备','stageLabel'))
    stage.append(card,gifts)
    branch.append(stage)
    if(!x.next)continue
    const edge=el('div',null,'remodelEdge')
    edge.append(el('b',(node.returnsTo?'↩ ':'↓ ')+(x.level?'Lv.'+x.level:'等级待核')),remodelCosts(x))
    const nextStep=route?.steps.find(t=>t.from===x.id)
    if(nextStep)edge.append(el('small','本阶还需 '+xpText(nextStep.extraXP)+' EXP · 累计 '+xpText(nextStep.remainingXP)+' EXP'))
    if(node.returnsTo){
     edge.classList.add('reverse')
     edge.append(chip('转回 '+caption(data.ships[x.next]),()=>open('ships',x.next)))
    }
    branch.append(edge)
   }
  }
  detail.append(el('h4','改造树 · '+paths.flat().length+' 个形态'),tree)
  if(paths.some(p=>p.some(n=>n.next)))detail.append(el('small','箭头旁为单次改造的等级与已知消耗，特殊条件以游戏改造窗口为准。'))
 }
 let bonusScope=''
 function shipEffects(m,compact=false){
  const all=api.shipBonusGroups(m.id)
  const count=all.reduce((n,g)=>n+g.count,0)
  const total=key=>all.reduce((n,g)=>n+g[key],0)
  if(!count){if(!compact)detail.append(el('p','当前形态暂无已收录的加成装备。'));return}
  const panel=el('div',null,'shipEffects'),bar=el('div',null,'line wrap')
  panel.append(el('h4','加成装备 · '+count+' 种'),bar);detail.append(panel)
  if(compact){
   for(const g of all){
    const jump=chip(g.title+' '+g.owned+'/'+g.count,()=>{
     section='装备加成';bonusScope='';draw()
     const target=[...detail.querySelectorAll('.bonusGroup')].find(node=>node.dataset.category===g.title)
     if(target)detail.scrollTop+=target.getBoundingClientRect().top*100/zoom-detail.getBoundingClientRect().top*100/zoom-6
    })
    jump.title='持有 '+g.owned+' 种 · 闲置 '+g.free+' 种 · 共 '+g.count+' 种'
    bar.append(jump)
   }
   panel.append(el('small','已持有种类 / 全部种类 · 点击分类查看加成'))
   return
  }
  for(const [k,label] of [['','全部 '+count],['owned','持有 '+total('owned')],['free','闲置 '+total('free')]]){
   const b=btn(label,()=>{bonusScope=k;draw()},bonusScope===k?'active':'')
   b.setAttribute('aria-pressed',String(bonusScope===k));bar.append(b)
  }
  panel.append(el('small','按当前舰娘形态列出。同一框内的装备适用相同规则，仍需满足星级、件数、搭配及槽位条件。'))
  const groups=bonusScope?api.shipBonusGroups(m.id,bonusScope):all
  if(!groups.length)panel.append(el('p','该筛选下没有匹配装备。'))
  for(const g of groups){
   const group=el('details',null,'bonusGroup'),title=el('summary',g.title+' · '+g.count+' 种')
   group.open=true;group.dataset.category=g.title
   title.append(el('small','持有 '+g.owned+' 种　闲置 '+g.free+' 种'));group.append(title)
   for(const set of g.sets){
    const block=el('div',null,'bonusSet')
    for(const x of set.items){
     const gear=data.gear[x.item],row=el('div',null,'bonusItem')
     const link=markGear(btn(x.name,()=>open('gear',x.item),'effectLink'),gear)
     link.prepend(gearIcon(gear))
     link.title='查看装备 · '+x.name+' · '+link.dataset.development
     row.append(link,el('small','持有 '+x.count),el('small','闲置 '+x.free,x.free?'farmOK':''))
     block.append(row)
    }
    for(const rule of set.rules)block.append(effect(rule,false))
    group.append(block)
   }
   panel.append(group)
  }
 }
 const signed=n=>(n>0?'+':'')+Number(Number(n).toFixed(2))
 function effect(x,targets=true){
  const box=el('div',null,'reward effect')
  if(targets){
   const title=el('b',x.include.join('、')||'未限定舰名 · 需核对装备资格')
   if(x.include.length>8){
    const names=el('details');names.append(el('summary','适用范围 · '+x.include.length+' 项'),title);box.append(names)
   }else box.append(title)
   if(x.exclude.length)box.append(el('small','排除 · '+x.exclude.join('、')))
   if(x.unmapped.length)box.append(el('small','排除项待核 · '+x.unmapped.join('、'),'farmWarn'))
  }
  if(x.combo.length)box.append(equipmentText('div','搭配 · '+x.combo.join(' ＋ ')))
  const conditions=[x.stars&&'改修 ★'+x.stars,x.limit>0&&'上限 '+x.limit+' 件',x.shared&&'同组 '+x.shared].filter(Boolean)
  if(conditions.length)box.append(el('small',conditions.join(' · ')))
  function attrs(stats,label){
   const line=el('div',null,'line wrap')
   if(label)line.append(el('small',label))
   for(const [key,v] of Object.entries(stats)){
    if(typeof v==='object')attrs(v,(x.kind==='数量'?key+' 件':'★'+key.replace(/max/g,'MAX')))
    else line.append(el('span',key+' '+(Number.isFinite(+v)?signed(v):v),v>0?'farmOK':v<0?'farmWarn':''))
   }
   if(line.childElementCount)box.append(line)
  }
  attrs(x.stats)
  if(x.total)attrs(x.total,'套装合计')
  if(targets&&x.ships.length){
   const group=el('details')
   const list=x.ships.map(i=>data.ships[i]).filter(Boolean).sort((a,b)=>b.count-a.count)
   group.append(el('summary','对应形态 '+list.length+' · 已持有 '+list.filter(s=>s.count).length))
   for(const s of list)group.append(chip(s.name+(s.count?' ×'+s.count:''),()=>open('ships',s.id)))
   box.append(group)
  }
  return box
 }
 function gearEffects(m){
  const rules=api.bonuses(m.id)
  detail.append(el('h4','装备属性加成 · '+rules.length+' 条'),el('small','按舰娘百科「额外收益」展示。组合、件数、改修档位分列，不能直接相加。舰级与指定改造形态分别匹配。'))
  if(!rules.length)detail.append(el('p','尚未收录该装备的属性加成。'))
  if(!rules.length)return
  const query=el('input'),list=el('div')
  query.type='search';query.className='effectSearch';query.placeholder='筛选适用舰娘、舰级或拼音'
  query.setAttribute('aria-label',query.placeholder)
  function refresh(){
   const term=query.value.trim(),ships=term?new Set(api.search('ships',{q:term}).map(s=>s.id)):null
   list.replaceChildren()
   for(const x of rules){
    if(ships&&!x.ships.some(i=>ships.has(i))&&!x.include.some(n=>n.includes(term)))continue
    list.append(effect(x))
   }
   if(!list.childElementCount)list.append(el('p','无明确匹配，未限定舰名的规则请清空筛选查看。'))
  }
  query.oninput=refresh;detail.append(query,list);refresh()
 }
 function fitView(m){
  const options=el('div',null,'line wrap'),results=el('div')
  const count=field('select','同款装备数量'),married=el('input'),label=el('label','婚舰')
  choices(count,[1,2,3,4].map(n=>[n,n+' 件']))
  married.type='checkbox';label.prepend(married)
  function refresh(){
   const info=api.fit(m.id,{count:+count.value,married:married.checked})
   results.replaceChildren(el('h4',info.category+' · 隐藏命中补正'))
   if(!info.rows.length)results.append(el('p','未收录可靠系数，不能视作零补正。'))
   const explain=r=>r.breakdown?.map(p=>p.group+' '+signed(p.coefficient)+' × √'+p.n).join('　')
   const value=r=>el('b',r.value==null?(r.phase==='夜战'?'不叠加':'待核'):signed(r.value),r.value>0?'farmOK':r.value<0?'farmWarn':'')
   if(info.equipped.length){
    results.append(el('small','母港实装 · 按当前全部大口径主炮和实际婚舰状态计算'))
    for(const r of info.equipped){
     const box=el('div',null,'reward')
     const title=el('div',null,'line wrap')
     title.append(withLevel(chip(data.ships[r.ship].name+' @'+r.unit+' Lv.',()=>open('ships',r.ship)),r.level,r.ship),value(r))
     box.append(title)
     for(const id of r.items)box.append(gearLink(id))
     box.append(el('small',explain(r)),el('small',r.note))
     results.append(box)
    }
   }
   if(info.rows.length)results.append(el('h4','同款模拟 · '+count.value+' 件 · '+(married.checked?'婚舰':'未婚舰')))
   for(const r of info.rows){
    const box=el('div',null,'reward fitRow'),line=el('div',null,'line')
    line.append(el('span',r.phase+' · '+r.group),value(r));box.append(line)
    if(r.ships){
     const ships=r.ships.map(i=>data.ships[i]).sort((a,b)=>b.count-a.count)
     const group=el('details');group.open=ships.length<=5
     group.append(el('summary',ships.slice(0,3).map(x=>x.name).join('、')+(ships.length>3?' 等 '+ships.length+' 个形态':'')))
     for(const s of ships)group.append(chip(s.name+(s.count?' ×'+s.count:''),()=>open('ships',s.id)))
     box.append(el('small',explain(r)),group)
    }
    if(r.note)box.append(el('small',r.note))
    results.append(box)
   }
  }
  detail.append(el('p','同款装备模拟 · 补正独立于面板命中，不代表最终命中率。支援舰队不适用。以下不校验搭载资格。'),options,results)
  options.append(count,label);count.onchange=married.onchange=refresh;refresh()
  detail.append(el('small','参考舰娘百科「适重炮」及日文 Wiki「命中と回避について」。战舰按 2023 年 2 月验证模型，基础和个别炮组分别按系数 × √件数相加。夜战不沿用昼战值，未实测组合标待核。'))
 }
 function renderDetail(m,plan,work){
  detail.replaceChildren()
  if(showDiff&&compare.length>=2)return compareView()
  if(!m){detail.append(el('p','选择一项查看详细资料'));return}
  const title=el('div',null,'line')
  title.append(peek(m),el('small','#'+m.id))
  if(section==='适重'&&![1,2,3,14].includes(m.typeId))section='资料'
  const tabs=el('div',null,'line subnav')
  if(backStack.length)tabs.append(btn('←',()=>{
   const prev=backStack.pop()
   switchTo(prev.kind,prev.selected,prev.farming,prev.workshop,prev.developing);devGroup=prev.devGroup;devKey=prev.devKey;weekday=prev.weekday
   q.value=prev.q;filter.value=prev.filter;order=prev.order;desc=prev.desc;page=prev.page;quickTypes=prev.quickTypes;section=prev.section;finalOnly=prev.final;excludeDevelopable=prev.excludeDevelopable;nonDevelopable=prev.nonDevelopable
   shipClass=prev.shipClass??null;training.restore(prev.training)
   quickBar();draw();detail.scrollTop=prev.detailY||0
   list.querySelector('.scroll')?.scrollTo(prev.left||0,prev.scroll||0)
  }))
  for(const label of isShip()?['资料','培养与能力','初装与改造','装备加成','持有']:['资料','装备加成',...([1,2,3,14].includes(m.typeId)?['适重']:[]),'获取途径','反向牧场','改修树','持有']){
   tabs.append(btn(label,()=>{section=label;draw();detail.scrollTop=0},label===section?'active':''))
  }
  detail.append(tabs,title)
  if(isShip()&&section==='培养与能力'){training.editor(m);training.abilities(m,true);return}
  if(!isShip()){
   if(m.develop)title.append(chip('开发图鉴',()=>switchTo('gear',m.id,false,false,true)))
   if(work)title.append(chip('改修图鉴',()=>switchTo('gear',m.id,false,true)))
   if(section==='资料'&&m.develop&&work)jointGoals(m,plan.progress[m.id],work)
   else if(m.develop&&(section==='资料'||section==='获取途径'))devEditor(m,plan)
   else if(work&&(section==='资料'||section==='改修树'))goalEditor(work)
  }
  if(m.zh&&m.zh!==m.name)detail.append(markGear(el('small',m.zh),m))
  if(section==='反向牧场')return reverseView(m)
  if(section==='装备加成')return isShip()?shipEffects(m):gearEffects(m)
  if(section==='适重'&&!isShip()&&[1,2,3,14].includes(m.typeId))return fitView(m)
  if(section==='获取途径')return grants(m)
  if(section==='改修树')return upgrades(m)
  if(section==='资料'){
  const overview=el('div',null,'overview'),facts=el('div')
  overview.append(picture(m),facts);detail.append(overview)
  if(isShip()){
   const stock=api.shipStock(m.id)
   const info=el('b',api.shipCode(m.typeId)+' · 当前 '+m.count+' 艘 · 前序 '+(stock.priorCount-stock.mutual.length)+' 艘 · 互转 '+stock.mutual.length+' 艘'+(stock.highestLevel?' · 最高 Lv.':''))
   facts.append(stock.highestLevel?highestLevel(info,m):info)
  }
  else facts.append(el('b','改修素材用途 '+new Set((m.usedBy||[]).map(x=>x.item)).size+' 种 · 改修转入 '+(m.from||[]).length+' 条'))
  if(actions.album)facts.append(chip('在 Navy Album 中定位',()=>{try{actions.album(kind,m.id);meta.textContent='已定位，请切到 POI 的 Navy Album 图鉴页查看'}catch(e){meta.textContent=e.message}}))
  if(isShip())facts.append(el('p',(m.reading||'')+' · 搭载槽 '+(m.slots.join(' / ')||'无')+' · 同系 '+m.total+' 艘'))
  else facts.append(el('p','持有 '+m.count+' · 闲置 '+m.free+' · 已锁 '+m.locked+' · 占用 '+(m.count-m.free)))
  facts.append(stats(Object.entries(m.stats).filter(([,v])=>v!=null),m))
  if(!isShip())facts.append(el('p',(m.develop==null?'开发待核对':m.develop?'可开发':'不可开发')+' · 任务 '+(m.quests||[]).length+' · 初装槽位 '+(m.grants||[]).length+' · 改修分支 '+(m.routes||[]).length))
  if(isShip())facts.append(el('small',[m.artist&&'画师 '+m.artist,m.voice&&'声优 '+m.voice].filter(Boolean).join('　')))
  }
  if(isShip()&&section==='资料'){
   shipEffects(m,true)
   training.abilities(m,false)
   training.editor(m)
  }
  if(isShip()&&section!=='持有'){
   remodelView(m)
  }
  if(section==='初装与改造')return
  if(isShip()){
   const {prior,mutual}=api.shipStock(m.id)
   if(prior.length){
    const links=el('div',null,'line wrap')
    for(const id of prior){
     const u=data.units[id]
     links.append(chip((mutual.includes(id)?'互转 · ':'前序 · ')+data.ships[u.master].name+' Lv.'+u.level+' @'+id,()=>open('ships',u.master)))
    }
    detail.append(el('h4','前序与互转持有 · '+prior.length),links)
   }
  }
  detail.append(el('h4',(isShip()?'当前持有 · ':'母港实例 · ')+m.count))
  if(!m.count)detail.append(el('small','当前没有这个'+(isShip()?'形态':'型号')))
  for(const id of m.copies){
   const x=(isShip()?data.units:data.items)[id],block=el('div',null,'copy')
   block.append(el('small','@'+id+' · '+(x.locked?'已锁':'未锁')))
   if(isShip()){
    block.append(withLevel(el('b','Lv.'),x.level,x.master,'　HP '+x.hp+'/'+x.maxHp+'　士气 '+x.morale),el('small',[x.fleet?'第 '+x.fleet+' 队':'未编入',x.mission?'远征中':'',x.repair?'入渠中':''].filter(Boolean).join(' · ')))
    const links=el('div',null,'line wrap')
    for(const [j,k] of [...x.slots,x.extra].entries()){
     if(j===x.slots.length&&!k)continue
     const item=data.items[k],label=(j===x.slots.length?'增设':j+1)+' '
     links.append(item?gearLink(item.master,label,item.stars?' ★'+item.stars:''):el('small',label+'空'))
    }
    block.append(links)
   }else{
    const o=api.owner(id)
    block.append(el('b','★'+x.stars+'　熟练 '+x.skill))
    const loc=o?o.name+' · 槽 '+o.slot:'闲置'
    if(o?.unit){
     const link=chip(o.level?o.name+' Lv.':loc,()=>open('ships',o.master))
     block.append(o.level?withLevel(link,o.level,o.master,' @'+o.unit+' · 槽 '+o.slot):link)
    }else block.append(el('small',loc))
   }
   detail.append(block)
  }
 }
 function drawFarm(){
  tray.replaceChildren()
  const farms=readMap('farm')||{},tracked=x=>!!x.t&&farms[x.r.unit]?.target===x.t.target
  const all=api.farmRoutes({q:q.value,filter:filter.value,excludeDevelopable}),rows=[]
  const label=g=>g.name+(g.star?' ★'+g.star:'')+(g.count>1?' ×'+g.count:'')
  function gift(g,key=selected){
   const m=data.gear[g.item]
   if(!m)return el('span','#'+g.item)
   const name=label({...g,name:m.name})
   const link=btn('',e=>{
    e.preventDefault();e.stopPropagation()
    if(key!==selected)detail.scrollTop=0
    selected=key;open('gear',g.item)
   },'farmGift')
   markGear(link,m)
   const status=link.dataset.development
   link.title=status+' · 查看装备 · '+name
   link.setAttribute('aria-label',name+' · '+status)
   link.append(gearIcon(m))
   link.append(el('span',name))
   return link
  }
  for(const {r,t} of all){
   const m=data.ships[r.master]
   if(quickTypes.length&&!quickTypes.includes(m.typeId))continue
    const gifts=t?.reward||[],rare=gifts.filter(g=>g.develop===false&&g.owned<=1),missing=gifts.filter(g=>!g.owned)
    const special=t?.special.length>0
    const rank=!t?9:(special?4:0)+(rare.length?0:missing.length?1:gifts.some(g=>g.uses&&!g.spare)?2:3)
    rows.push({r,m,t,key:r.unit+'-'+(t?.target||0),rank,status:!t?9:t.canRemodel?0:t.missing.length?4:t.blockers.includes('消耗待核')?5:t.remaining?3:t.blockers.includes('需先改前置')?2:1,xp:t?.remainingXP??null,targetName:t?.name||'',target:t?.level??0,gifts:(t?.incremental||[]).reduce((sum,g)=>sum+g.count,0),level:r.level,name:m.name,remaining:t?.remaining??999,
     reason:!t?'无已知赠品':rare.length?'不可开发 · ≤1':missing.length?'未持有':rank%4===2?'改修素材缺闲置':'已有库存'})
  }
  const k=order
  rows.sort((a,b)=>Number(tracked(b))-Number(tracked(a))||(k==='xp'?Number(a.xp==null)-Number(b.xp==null):0)||(['remaining','status','target','targetName'].includes(k)?Number(!a.t)-Number(!b.t):0)||(typeof a[k]==='string'?a[k].localeCompare(b[k]):a[k]-b[k])*(desc?-1:1)||a.remaining-b.remaining||a.r.unit-b.r.unit)
  // Rank the whole instance by its best matching row, then restore remodel order.
  const groups=new Map()
  for(const x of rows){
   if(!groups.has(x.r.unit))groups.set(x.r.unit,[])
   groups.get(x.r.unit).push(x)
  }
  for(const group of groups.values())group.sort((a,b)=>a.r.steps.indexOf(a.t)-b.r.steps.indexOf(b.t))
  summary.textContent=groups.size+' 艘 · '+rows.filter(x=>x.t).length+' 条路线　按实例分组，组内按改造顺序。升序取组内最小值，降序取最大值。'
  summary.append(el('span','　金色为不可开发装备','farmLegend'))
  const left=list.querySelector('.scroll')?.scrollLeft||0,old=list.querySelector('.scroll')?.scrollTop||0,area=el('div',null,'scroll'),table=el('table',null,'roster farm')
  list.replaceChildren(area);area.append(table)
  const tr=el('tr'),thead=el('thead')
  for(const field of [['name','当前舰'],['targetName','目标形态'],['level','当前等级'],['target','目标等级'],['remaining','还差'],['xp','剩余经验'],['status','改造状态'],['rank','牧场优先级'],['gifts','阶段赠品数']])sortHeading(tr,[field])
  thead.append(tr);table.append(thead)
  const current=rows.find(x=>x.key===selected)||rows[0]
  selected=current?.key
  for(const group of groups.values()){
   const body=el('tbody',null,group.includes(current)?'selectedGroup':'')
   table.append(body)
   for(const [index,x] of group.entries()){
   const {r,t,m}=x,row=el('tr',null,'entry'+(x===current?' here':'')),first=el('td'),pick=btn('',()=>{selected=x.key;draw();detail.scrollTop=0;if(app.clientWidth<840)detail.scrollIntoView()},'pick')
   row.dataset.unit=r.unit
   row.classList.add(index?'continuation':'groupStart')
   row.onclick=e=>{if(!pick.contains(e.target))pick.click()}
   if(!index){
   first.rowSpan=group.length
   first.className='farmUnit'+(current.r.unit===r.unit?' selectedUnit':'')
   const identity=peek(m)
   identity.querySelector('small').textContent='@'+r.unit+(r.lead===r.unit?' · 参照':'')
   const locked=data.units[r.unit].locked
   const lock=el('span',null,'farmLock'+(locked?' locked':''))
   lock.title=locked?'舰娘已锁定':'舰娘未锁定'
   lock.setAttribute('role','img');lock.setAttribute('aria-label',lock.title)
   identity.prepend(lock)
   pick.append(identity);first.append(pick);row.append(first)
   }
   const target=el('td',null,'stageName')
   if(tracked(x))target.append(goalStar())
   target.append(btn(t?.name??'—',e=>{e.stopPropagation();pick.click()},'stagePick'))
   if(t?.special.length)target.append(el('small',t.special.join('、')))
   const rewards=el('td',t?'':'—')
   if(t)for(const g of t.incremental)rewards.append(gift(g,x.key))
   const xp=el('td',t?xpText(t.remainingXP):'—',order==='xp'?'sorted':'')
   const status=el('td',t?'':'—',order==='status'?'sorted':'')
   if(t){
    const reasons=t.canRemodel?['可立即改造']:t.blockers
    status.title=reasons.join(' · ')
    for(const reason of reasons)status.append(el('small',reason,t.canRemodel?'farmOK':reason==='等级不足'?'':'farmWarn'))
   }
   row.append(target)
   if(!index){
    const level=withLevel(el('td',null,order==='level'?'sorted':''),r.level,r.master)
    level.rowSpan=group.length;row.append(level)
   }
   row.append(el('td',t?.level??'—',order==='target'?'sorted':''),el('td',!t?'—':t.remaining?'+'+t.remaining:'已满足',order==='remaining'?'sorted':''),xp,status,el('td',x.reason),rewards)
   body.append(row)
   }
  }
  area.scrollLeft=left;area.scrollTop=old;detail.replaceChildren()
  if(!current){detail.append(el('p','没有匹配的重复舰或赠品。'));return}
  const {m,r,t}=current,lead=data.units[r.lead]
  const info=withLevel(el('p','@'+r.unit+' · Lv.'),r.level,r.master,'　同系 '+r.copies+' 艘 · 参照 '+data.ships[lead.master].name+' Lv.')
  detail.append(peek(m),withLevel(info,lead.level,lead.master,' @'+r.lead))
  if(!t)detail.append(el('p','当前形态之后没有已收录的改造赠品。保留用途需另评估。'))
  if(r.cycle)detail.append(el('small','遇到循环改造即停止，不重复计入。'))
  if(t){
   detail.append(btn(tracked(current)?'取消牧场目标':'设为牧场目标',()=>{
    const next=readMap('farm')||{}
    if(tracked(current))delete next[r.unit]
    else next[r.unit]={target:t.target}
    localStorage.setItem(storageName('farm'),JSON.stringify(next))
    window.fleetGoals?.notify()
    draw()
   }))
   detail.append(el('h4',t.name+' · Lv.'+t.level+'　剩余 '+xpText(t.remainingXP)+' EXP'),
    el('p',t.canRemodel?'可立即改造':t.blockers.join(' · '),t.canRemodel?'farmOK':'farmWarn'))
   const mat=el('table',null,'stockTable'),head=el('tr')
   for(const h of ['累计消耗','需要','库存','缺口'])head.append(el('th',h))
   mat.append(head)
   for(const x of t.materials){
    const line=el('tr')
    line.append(el('td',x.name),el('td',xpText(x.need)),el('td',xpText(x.have)),el('td',x.short===0?'—':xpText(x.short),x.short?'farmWarn':''))
    mat.append(line)
   }
   detail.append(mat,el('small','按当前快照单独核算这条路线。可立即改造只判断下一步的等级、已知材料、入渠和远征状态，特殊条件以游戏为准。'))
  }
  remodelView(m,{steps:t?r.steps.slice(0,r.steps.indexOf(t)+1):[],target:t?.target,gift})
  if(!t)return
  detail.append(el('h4','累计赠品 · 展开查看其他来源'),el('small','闲置含已锁。素材候选仅统计闲置、未锁、无星且无熟练度的装备。任务和历史记录未核验当前可领性。'))
  for(const g of t.reward){
   const box=el('details'),title=el('summary','　持有 '+g.owned+' / 闲置 '+g.free),src=api.sources(g.item)
   title.prepend(gift(g))
   box.append(title,el('p','已锁 '+g.locked+' · 素材候选 '+g.spare+' · 用于 '+g.uses+' 种装备改修'))
   const others=new Set([...src.initial,...src.remodel].filter(x=>!r.steps.slice(0,r.steps.indexOf(t)+1).some(y=>y.target===x.ship)).map(x=>x.name))
   title.append(el('small',[g.develop?'可开发':g.develop===false?'不可开发':'开发待核',others.size+' 种其他舰形态',src.quests.length+' 任务',src.upgrades.length+' 改修转入'].join(' · ')))
   if(others.size)box.append(el('p','其他赠送舰 · '+[...others].slice(0,6).join('、')+(others.size>6?' 等':'')))
   box.append(chip('打开装备图鉴',()=>{open('gear',g.item);section='获取途径';draw()}))
   grants(data.gear[g.item],box)
   detail.append(box)
  }
 }
 const weekNames='日一二三四五六'
 const jstDay=()=>new Date(Date.now()+9*3600000).getUTCDay()
 const activeDay=()=>weekday===7?jstDay():weekday
 const starText=n=>n===10?'★MAX':'★'+n
 const foldedStars=new Set()
 function gearStarRows(body,m,x,cols){
  const plus=e=>'+'+Number(e.value.toFixed(2))
  return x.starCounts.map(g=>{
   const sub=el('tr',null,'starSub gearLevel'),name=el('td'),effects=api.improvementEffects(m.id,g.stars)
   sub.id='star-stock-'+m.id+'-'+g.stars
   name.append(el('b',starText(g.stars)))
   if(g.stars&&!Object.keys(effects).length)name.append(el('span','暂无通用数值'))
   sub.append(name)
   const copies=m.copies.map(id=>data.items[id]).filter(i=>i?.stars===g.stars)
   const counts={count:g.count,free:copies.filter(i=>!i.owner).length,locked:copies.filter(i=>i.locked).length}
   for(const key of cols){
    const effect=effects[key],td=el('td',counts[key]??'')
    if(effect){
     td.className='starGain'
     td.textContent=plus(effect)
     td.title=effect.scope+' · 单件 '+plus(effect)+'，未计舰娘专属加成'
     if(key==='对空')td.append(el('small',effect.scope.startsWith('加权')?'加权':'制空'))
    }
    sub.append(td)
   }
   body.append(sub)
   return sub
  })
 }
 function starSublist(body,row,m,x,target,label,cols){
   if(x.highest>0){
    const levels=cols?gearStarRows(body,m,x,cols):[]
    if(!cols){
    for(const g of x.starCounts){
     const sub=el('tr',null,'starSub')
     sub.id='star-stock-'+m.id+'-'+g.stars
     const b=x.budget?.levels[g.stars]
     sub.append(el('td'),el('td',g.count),el('td',starText(g.stars),'workStar'),el('td'),screwCell(b?.once,'该星级单件下一次'),screwCell(b?.total,'单件 '+starText(g.stars)+' → '+(x.budget?starText(x.budget.end):'目标')),el('td'),el('td'))
     body.append(sub);levels.push(sub)
    }
    }
    const toggle=btn('',e=>{
     e.stopPropagation()
     if(levels[0].hidden)foldedStars.delete(m.id)
     else foldedStars.add(m.id)
     syncStars()
    },'starToggle')
    function syncStars(){
     const hidden=foldedStars.has(m.id)
     for(const sub of levels)sub.hidden=hidden
     if(cols)toggle.textContent=(hidden?'▸ ':'▾ ')+label
     else toggle.replaceChildren(el('span',hidden?'▸':'▾','workArrow'),document.createTextNode(label))
     toggle.setAttribute('aria-expanded',String(!hidden))
    }
    toggle.setAttribute('aria-controls',levels.map(s=>s.id).join(' '))
    toggle.title=m.name+' · 展开或收起星级库存'
    target.replaceChildren(toggle);syncStars()
   }
 }
 const goalKey='fleet-atlas:improvement:'+location.pathname
 let goals={}
 function loadGoals(){
  try{
   const saved=JSON.parse(localStorage.getItem(goalKey)||'{}')
   if(saved&&typeof saved==='object'&&!Array.isArray(saved))goals=saved
  }catch{}
 }
 loadGoals()
 function goalEditor(x){liveGoals(data.gear[x.id],null,x,false)}
 function goalStar(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','goalStar')
  svg.setAttribute('role','img');svg.setAttribute('aria-label','目标未达成')
  const p=document.createElementNS(svg.namespaceURI,'path')
  p.setAttribute('d','M12 1 15.3 8 23 9 17.5 14.5 18.8 22 12 18.4 5.2 22 6.5 14.5 1 9 8.7 8Z')
  svg.append(p);return svg
 }
 function screwCell(pair,hint){
  const cell=el('td',pair?pair.join(' / '):'—','screwCost')
  cell.title=hint+' · 普通 / 确实化，按每次成功计算，不含装备更新'
  return cell
 }
 function secretaryLegend(rows,day){
  const {flagship,assistant,akashi}=api.secretaryContext
  const improving=day!==undefined
  const count=rows.filter(r=>r.secretaryMatch).length
  const who='旗舰 '+(flagship||'未读取')+(improving?' · 二号舰 '+(assistant||'空')+' · '+(day<0?'今天':'周'+weekNames[day]):'')
  const note=improving&&!akashi?'需明石或明石改旗舰':'舰位匹配 '+count+(improving?' 项':' 条')
  const label=el('span',who+'　'+note,'secretaryLegend')
  label.title='按图鉴快照判断，换舰后请刷新。仅核对舰位'+(improving?'及改修日，不检查素体、螺丝或消耗装备':'与配方，不检查资源或开发资材')
  tray.append(label)
 }
 function markSecretary(row,cell,matched,hint){
  if(!matched)return
  row.classList.add('secretaryMatch')
  cell.classList.add('secretaryOK')
  if(!developing)cell.prepend(el('span','✓ ','secretaryTick'))
  cell.title=hint+(cell.title?'\n'+cell.title:'')
 }
 function drawWorkshop(editing){
  tray.replaceChildren()
  const day=activeDay()
  for(const [n,label] of [[-1,'全部星期'],[7,'今天 · 周'+weekNames[jstDay()]],...[1,2,3,4,5,6,0].map(i=>[i,'周'+weekNames[i]])]){
   const b=btn(label,()=>{weekday=n;reset()},weekday===n?'active':'')
   b.setAttribute('aria-pressed',String(n===weekday));tray.append(b)
  }
  const rows=api.improvements({day,goals,q:q.value,types:quickTypes,scope:filter.value,filter:filter.value,sort:order,desc})
   .filter(x=>!nonDevelopable||data.gear[x.id].develop===false)
  const current=rows.find(x=>x.id===selected)||rows[0]
  if(!editing)selected=current?.id
  summary.textContent='日本时间 · '+rows.length+' 种装备 · '+rows.filter(x=>x.pending).length+' 项待完成　螺丝为普通 / 确实化 · 总体按目标剩余，无目标按单件从 ★0 改满'
  summary.append(el('span','　金色装备名表示不可开发','farmLegend'))
  const old=list.querySelector('.scroll'),area=el('div',null,'scroll'),table=el('table',null,'roster workshop')
  secretaryLegend(rows,day)
  const top=old?.scrollTop||0,left=old?.scrollLeft||0
  const tr=el('tr'),head=el('thead'),body=el('tbody')
  sortHeading(tr,[['name','装备'],['no','编号'],['type','类别']])
  for(const pair of [['count','持有'],['highest','最高星级'],['missing','目标进度'],['onceScrews','单次螺丝'],['totalScrews','总体螺丝']])sortHeading(tr,[pair])
  tr.append(el('th','可改修日'),el('th','二番舰'))
  head.append(tr);table.append(head,body)
  for(const x of rows){
   const m=data.gear[x.id],row=el('tr',null,'entry'+(x===current?' here':'')),first=el('td')
   const pick=btn('',()=>{selected=x.id;draw();detail.scrollTop=0;if(app.clientWidth<840)detail.scrollIntoView()},'pick line')
   const flag=el('span',null,'goalFlag')
   if(x.pending){flag.append(goalStar());flag.title='改修目标未达成，还差 '+x.missing+' 件达到 '+starText(x.goal.stars)}
   pick.append(flag,peek(m));first.append(pick)
   row.onclick=e=>{if(!pick.contains(e.target))pick.click()}
   const progress=el('td',x.goal?starText(x.goal.stars):'—')
   if(x.goal)progress.append(el('small',x.achieved+' / '+x.goal.count+(x.pending?'':' ✓'),x.pending?'farmLegend':'farmOK'))
   const days=el('td',null,'weekCells')
   for(const i of [1,2,3,4,5,6,0])days.append(el('span',x.week[i]?weekNames[i]:'·',i===day?'dayFocus':i===jstDay()?'today':''))
   const helpers=el('td',x.helpers.slice(0,2).join('、')+(x.helpers.length>2?' 等 '+x.helpers.length+' 位':''))
   helpers.title=x.helpers.join('、')
   markSecretary(row,helpers,x.secretaryMatch,'舰位匹配 · '+x.matchingHelpers.map(n=>n==='-'?'不限二号舰':n).join('、')+' · 未核对素材')
   const highest=el('td',x.highest==null?'—':starText(x.highest),'workStar')
   const b=x.budget
   const once=!b?'改修路线费用有差异':b.next==null?'无需继续改修':starText(b.next)+' → '+starText(b.next+1)
   const total=!b?'改修路线费用有差异':!b.total?'缺少目标星级费用或超出改修上限':x.goal?
    '优先使用高星库存，还需 '+x.missing+' 件达到 '+starText(b.end)+(b.extra?'，其中缺少的 '+b.extra+' 件按 ★0 估算':''):
    '单件 ★0 → '+starText(b.end)
   row.append(first,el('td',x.count),highest,progress,screwCell(b?.once,once),screwCell(b?.total,total),days,helpers)
   body.append(row)
   starSublist(body,row,m,x,highest,starText(x.highest))
  }
  area.append(table);list.replaceChildren(area);area.scrollTop=top;area.scrollLeft=left
  if(editing)return
  detail.replaceChildren()
  if(!current){area.append(el('p','当前条件下没有匹配的改修项目。'));return}
  const m=data.gear[current.id]
  const header=el('div',null,'line wrap')
  header.append(peek(m),chip('装备图鉴',()=>open('gear',m.id)))
  detail.append(header)
  goalEditor(current)
  detail.append(el('h4',day<0?'全周二番舰':'周'+weekNames[day]+' · 二番舰'),el('p',current.helpers.join('、')))
  upgrades(m,day)
 }
 const devStore='fleet-atlas:development:'+location.pathname
 function readDev(){
  try{const g=JSON.parse((actions.goalStorage||localStorage).getItem(devStore)||'{}');if(g&&typeof g==='object'&&!Array.isArray(g))return g}catch{}
  return {}
 }
 if(!window.fleetDesktop&&actions.imports?.id){
  const key=devStore+':import:'+actions.imports.id
  try{
   const storage=actions.goalStorage||localStorage
   if(!storage.getItem(key)){
    const next=readDev()
    for(const [id,count] of Object.entries(actions.imports.counts)){
     if(!data.gear[id]?.develop||!Number.isInteger(count)||count<1||count>999)continue
     if(!next[id]||next[id].count<count)next[id]={count,basis:'spare',pool:actions.imports.pools?.[id]}
    }
    storage.setItem(devStore,JSON.stringify(next))
    storage.setItem(key,'1')
   }
  }catch{top.append(el('small','开发目标导入失败，请检查本地存储'))}
 }
 window.addEventListener('storage',e=>{
  if(e.key===goalKey)loadGoals()
  if((e.key===goalKey||(!actions.goalStorage&&e.key===devStore))&&app.isConnected&&kind==='gear')draw()
 })
 function jointGoals(m,dev,work){liveGoals(m,dev,work,true)}
 function devEditor(m,plan){liveGoals(m,plan.progress[m.id],null,true)}
 function liveGoals(m,dev,work,showDev){
  const panel=el('div',null,'goalEditor jointGoals')
  function line(isDev,saved,options,value){
   const name=isDev?'开发目标':'改修目标',row=el('div',null,'line wrap'),label=el('label',null,'line')
   const on=el('input'),mode=el('select'),amount=el('input'),status=el('span')
   on.type='checkbox';on.checked=!!saved
   label.append(on,el('b',name))
   choices(mode,options);mode.value=value
   amount.type='number';amount.min=1;amount.max=999;amount.value=saved?.count??1
   mode.setAttribute('aria-label',name+'条件');amount.setAttribute('aria-label',name+'件数')
   status.setAttribute('aria-live','polite')
   const spare=m.copies.filter(id=>{const i=data.items[id];return i&&!i.owner&&!i.locked&&!i.stars}).length
   function progress(){
    const count=Number(amount.value)
    const have=isDev?(on.checked?api.developmentPlan(readDev()).progress[m.id]?.have:mode.value==='owned'?m.count:spare):work.stars.filter(n=>n>=Number(mode.value)).length
    status.textContent=on.checked?(have>=count?'已达成':'还差 '+(count-have)+' 件')+' · '+have+' / '+count:'未设置'
   }
   function commit(e){
    const enabled=e.target!==on||on.checked
    if(enabled&&(!amount.value||!amount.checkValidity())){
     status.textContent='请输入 1 到 999 的整数，原目标保留';return
    }
    const key=isDev?devStore:goalKey
    try{
     const storage=isDev?(actions.goalStorage||localStorage):localStorage
     const next=JSON.parse(storage.getItem(key)||'{}')
     if(!enabled)delete next[m.id]
     else if(isDev)next[m.id]={...next[m.id],count:Number(amount.value),basis:mode.value}
     else next[m.id]={stars:Number(mode.value),count:Number(amount.value)}
     storage.setItem(key,JSON.stringify(next))
     window.fleetGoals?.notify()
     if(!isDev)goals=next
     on.checked=enabled
    }catch{
     if(e.target===on)on.checked=!enabled
     status.textContent='未保存，请检查本地存储';return
    }
    progress()
    draw(true)
    list.querySelector('.here')?.scrollIntoView({block:'nearest'})
   }
   on.onchange=mode.onchange=amount.oninput=commit
   row.append(label,mode,amount,el('span','件'),status)
   panel.append(row)
   progress()
   if(isDev){
    panel.append(el('small','可用 '+spare+' 件 · 全部 '+m.count+' 件 · 可用仅计闲置、未锁、未改修'))
    if(dev&&dev.name!==m.name)panel.append(el('small','开发合计库存 · '+dev.name))
   }
  }
  if(showDev)line(true,dev,[['spare','可用库存'],['owned','全部持有']],dev?.basis||'spare')
  if(work){
   line(false,work.goal,Array.from({length:10},(_,i)=>[i+1,starText(i+1)]),work.goal?.stars??6)
   panel.append(el('small','达到或超过目标星级均计入 · '+(work.starCounts.map(g=>starText(g.stars)+' ×'+g.count).join('　')||'未持有')))
  }
  panel.append(el('small','修改后自动保存，取消勾选即移除目标。'))
  detail.append(panel)
 }
 const joint={current:false,multi:false,hide:true,sort:'rank',desc:false,collapsed:new Set(),focus:''}
 function jointSwitch(show){
  devGroup=show?'joint':'';quickTypes=[];q.value='';filter.value='';devKey='';quickBar();reset()
 }
 function drawJoint(plan){
  const {progress}=plan,fmt=n=>n==null?'—':Math.ceil(n).toLocaleString('zh-CN')
  for(const [k,label] of [['current','仅当前秘书舰'],['multi','至少覆盖两项'],['hide','隐藏已完成']]){
   const box=el('input'),wrap=el('label',null,'line')
   box.type='checkbox';box.checked=joint[k];box.onchange=()=>{joint[k]=box.checked;draw()}
   wrap.append(box,el('span',label));tray.append(wrap)
  }
  const current=api.secretaryContext.flagship||'未读取'
  tray.append(el('span','旗舰 '+current,'secretaryLegend'))
  const rows=plan.plans.filter(p=>(!joint.current||p.current)&&(!joint.multi||p.coverage>=2))
  const best=rows.find(p=>(p.current||p.candidates.length)&&p.unitCost!=null)
  summary.textContent='待完成 '+plan.pending+' 项　缺口 '+plan.missing+' 件　当前旗舰可覆盖 '+plan.currentCoverage+' 项　'+rows.length+' 条方案　'+(best?'推荐方案预计 '+fmt(best.attempts)+' 次开发':'暂无可精算的可用方案')
  const focus=rows.find(p=>p.key===joint.focus)||best||rows[0]
  if(focus&&!joint.focus)joint.focus=focus.key
  const area=el('div',null,'scroll'),table=el('table',null,'roster jointTable'),head=el('thead'),tr=el('tr')
  const fields=[['rank','推荐'],['secretary','秘书舰 / 装备'],[0,'燃料'],[1,'弹药'],[2,'钢材'],[3,'铝土'],['coverage','覆盖'],['have','库存'],['count','目标'],['missing','缺口'],['rate','出货率'],['attempts','预计次数'],['unitCost','每件资源']]
  const hitFields=['have','count','missing','rate']
  const rank=new Map(rows.map((p,i)=>[p,i+1]))
  const value=(p,k)=>k==='rank'?rank.get(p):typeof k==='number'?p.resources[k]:p[k]
  for(const [k,label] of fields){
   const th=el('th'),active=joint.sort===k
   if(k==='unitCost')th.title='方案行按全部目标缺口平均，装备行按单独获取该装备计算。点击按方案均值排序。'
   if(hitFields.includes(k)){
    th.title='按'+label+'排序各方案内的装备'
    th.append(btn(label+(joint.hitSort===k?(joint.hitDesc?' ↓':' ↑'):''),()=>{
     joint.hitDesc=joint.hitSort===k?!joint.hitDesc:true;joint.hitSort=k;draw()
    },joint.hitSort===k?'sortActive':''))
    tr.append(th);continue
   }
   if(typeof k==='number'){
    const [color,d]=resourceSymbols[label],svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('width','14');svg.setAttribute('height','14')
    const path=document.createElementNS(svg.namespaceURI,'path')
    path.setAttribute('fill',color);path.setAttribute('d',d);svg.append(path);svg.style.verticalAlign='middle'
    svg.onclick=()=>th.querySelector('button').click();th.append(svg)
   }
   th.append(btn(label+(active?(joint.desc?' ↓':' ↑'):''),()=>{joint.desc=active?!joint.desc:k==='coverage';joint.sort=k;draw()},active?'sortActive':''))
   tr.append(th)
  }
  head.append(tr);table.append(head)
  const groups=new Map()
  for(const p of rows){
   if(!groups.has(p.recipe))groups.set(p.recipe,[])
   groups.get(p.recipe).push(p)
  }
  const cmp=(a,b)=>{
   const x=value(a,joint.sort),y=value(b,joint.sort)
   return Number(x==null)-Number(y==null)||(typeof x==='string'?x.localeCompare(y,'zh'):x-y)*(joint.desc?-1:1)||rank.get(a)-rank.get(b)
  }
  const link=h=>{
   const b=gearLink(h.id);b.prepend(gearIcon(data.gear[h.id]));b.title=h.name
   return b
  }
  for(const group of [...groups.values()].map(g=>g.sort(cmp)).sort((a,b)=>cmp(a[0],b[0]))){
   const body=el('tbody');table.append(body)
   for(const p of group){
    const expanded=!joint.collapsed.has(p.key),row=el('tr',null,'entry'+(p===focus?' here':''))
    const toggle=()=>{joint.focus=p.key;if(expanded)joint.collapsed.add(p.key);else joint.collapsed.delete(p.key);draw()}
    const cell=el('td'),b=btn((expanded?'▾ ':'▸ ')+(p===best?'★ ': '')+rank.get(p),toggle,p===best?'bestPlan':'')
    b.setAttribute('aria-expanded',String(expanded));cell.append(b)
    row.onclick=e=>{if(!b.contains(e.target))toggle()}
    const who=el('td',p.secretary,'jointWho')
    who.title=p.restriction||p.secretary
    markSecretary(row,who,p.current,'当前旗舰 '+current)
    row.append(cell,who)
    for(const n of p.resources)row.append(el('td',n))
    row.append(el('td',p.coverage+' / '+plan.pending),...hitFields.map(()=>el('td')),el('td',fmt(p.attempts)),el('td',fmt(p.unitCost)))
    row.lastElementChild.title='联合均值 · 补齐本方案所需四资源总量 ÷ 缺口总件数'
    body.append(row)
    if(!expanded)continue
    const k=joint.hitSort,hits=p.hits.slice()
    if(k)hits.sort((a,b)=>Number(a[k]==null)-Number(b[k]==null)||(a[k]-b[k])*(joint.hitDesc?-1:1))
    for(const h of hits){
     const hit=el('tr',null,'jointSub'),name=el('td',null,'jointItem')
     name.colSpan=5;name.append(link(h))
     for(const id of h.outputs)if(id!==h.id)name.append(gearLink(id,'含 '))
     const cost=el('td',fmt(h.unitCost))
     cost.title=h.unitCost==null?'缺少出货率，无法估算':(h.outputs.length>1?'任一替代品':'单件')+' · 单次四资源合计 '+p.cost+' ÷ '+h.rate+'% ≈ '+fmt(h.unitCost)+'，不抵扣其他产物'
     hit.append(el('td'),name,el('td'),el('td',h.have),el('td',h.count),el('td',h.missing,'jointShort'),el('td',h.rate==null?'—':h.rate+'%'),el('td',fmt(h.attempts)),cost)
     body.append(hit)
    }
   }
  }
  const old=list.querySelector('.scroll'),y=old?.scrollTop||0,x=old?.scrollLeft||0
  area.append(table)
  if(!rows.length)area.append(el('p',plan.pending?'当前条件下无匹配方案，请放宽筛选或查看全部配方。':'暂无待完成目标，请在全部配方或装备图鉴设置开发目标。'))
  list.replaceChildren(area);area.scrollTop=y;area.scrollLeft=x
  detail.replaceChildren()
  if(focus){
   const p=focus,box=el('div',null,'goalEditor jointEstimate')
   box.append(el('h4',p.recipe+'　'+p.secretary))
   if(p.restriction)box.append(el('p',p.restriction,'farmLegend'))
   if(p.expected){
    box.append(el('p','补齐本方案 '+p.coverage+' 项预计 '+fmt(p.attempts)+' 次 · 资源合计约 '+fmt(p.totalCost)))
    box.append(stats(['燃料','弹药','钢材','铝土'].map((n,i)=>[n,fmt(p.expected[i])])))
   }else box.append(el('p','出货率不全、目标重叠或计算规模过大，未估算总消耗。'))
   box.append(el('h4','可用秘书舰'))
   const names=p.candidates.slice(0,6).map(c=>c.name+' Lv.'+c.level+(c.fleet?'（'+c.fleet+'队）':''))
   box.append(el('p',names.join('、')||'未找到可用的已锁定舰娘'))
   box.append(el('small','按每件缺口的平均资源量排序，四资源等权。假定固定配方、出货率不变。开发次数不等于开发资材消耗。'))
   detail.append(box)
  }
  detail.append(el('h4','开发目标 · 库存 / 目标'))
  for(const h of Object.values(progress).sort((a,b)=>b.missing-a.missing)){
   if(joint.hide&&!h.missing)continue
   const line=el('div',null,'jointTarget')
   line.append(link(h),el('small',h.basis==='owned'?'持有':'可用'),el('span',h.have+' / '+h.count),el('b',h.missing?'缺 '+h.missing:'✓',h.missing?'jointShort':'farmOK'))
   detail.append(line)
  }
  detail.append(el('small','点击装备调整目标。合并库存范围见装备名称提示。'))
 }
 function shopIcon(p){
  const key=({57:'勋章',58:'设计图',61:'勋章',65:'弹射器',70:'航空资材',71:'航空资材',74:'设计图',75:'炮熕资材',77:'航空资材',78:'战斗详报',91:'工具',92:'兵装资材',94:'兵装资材',100:'海外舰最新技术',101:'航空资材',105:'航空资材',1:'桶',2:'高速建造材',3:'开发资材',4:'螺丝',31:'燃料',32:'弹药',33:'钢材',34:'铝土',50:'盾',51:'盾',52:'工具',53:'锚',54:'碗',55:'戒指',59:'碗',64:'增设',66:'碗',67:'燃料',73:'工具',95:'弹药',102:'航空资材',104:'兵装资材'})[p.item]
  const symbols={
   勋章:['#f5c971','M3 1h5l2 5 2-5h5l-4 7a6 6 0 1 1-6 0zM10 9l1 2 3 1-2 2v3l-2-2-2 2v-3l-2-2 3-1z'],
   桶:['#84ddcd','M2 5h16l-2 13H4zM5 4Q10-3 15 4H13Q10 1 7 4zM9 7v3H6v2h3v3h2v-3h3v-2h-3V7z'],
   盾:[p.item===51?'#ffd879':'#89d0ed','M10 1l8 3v6q-1 6-8 9-7-3-8-9V4zM9 5v4H6v2h3v4h2v-4h3V9h-3V5z'],
   工具:['#e3b787','M2 4l4-3 6 1 4 4-3 3-3-3-2 2-2-2zM9 9l2-2 8 9-3 3z'],
   锚:['#8bbfee','M9 7a3.5 3.5 0 1 1 2 0v2h4v2h-4v5q4-1 5-4l-2-1 5-1v5l-1-1q-3 4-8 5-5-1-8-5l-1 1v-5l5 1-2 1q1 3 5 4v-5H5V9h4zM10 2a1.6 1.6 0 1 0 .01 0'],
   碗:[p.item===59?'#efabbc':'#ffe0a4','M1 9h18q-1 6-6 7v2H7v-2Q2 15 1 9M3 8q0-5 5-4 3-5 6 0 4 0 4 4z'],
   戒指:['#f7d586','M6 3l2-2h4l2 2-4 4zM10 5a7 7 0 1 1-.01 0M10 8a4 4 0 1 0 .01 0'],
   增设:['#96ecbb','M2 2h16v16H2zM9 4v5H4v2h5v5h2v-5h5V9h-5V4z'],
   礼包:['#e5b586','M1 6h8v4H1zm10 0h8v4h-8zM2 11h7v7H2zm9 0h7v7h-7zM10 5Q1 6 5 1q3-1 5 4Q12 0 15 1q4 5-5 4']
  }
  const [color,path]=resourceSymbols[key]||symbols[key]||symbols.礼包
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),shape=document.createElementNS(svg.namespaceURI,'path')
  svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('class','shopIcon');svg.setAttribute('aria-hidden','true')
  shape.setAttribute('d',path);shape.setAttribute('fill',color);shape.setAttribute('fill-rule','evenodd')
  svg.append(shape);return svg
 }
 let groupShop=true
 function atlasTag(text,tone,label){
  const tag=el('span',text,'atlasTag')
  tag.dataset.tone=tone||'neutral';tag.title=label+' · '+text
  return tag
 }
 const questTag=r=>atlasTag(r.type,{'编成':'green','出击':'red','演习':'gold','远征':'cyan','补给入渠':'blue','工厂':'purple','改修':'pink'}[r.type],'任务类型')
 const seaTag=r=>atlasTag(seas[r.area]||'未知海域',({1:'green',2:'cyan',3:'blue',4:'purple',5:'gold',7:'pink'})[r.area],'远征海域')
 function drawQuests(){
  quickBar();tray.replaceChildren()
  const type=el('select');type.title='任务类别'
  choices(type,['','编成','出击','演习','远征','补给入渠','工厂','改修','其他'].map(k=>[k,k||'全部类别']))
  type.value=questType;type.onchange=()=>{questType=type.value;reset()};tray.append(type)
  if(filter.value==='年常'){
   const months=el('div',null,'questMonths')
   months.setAttribute('role','group');months.setAttribute('aria-label','年常更新月份')
   months.append(el('small','更新月份'))
   const counts=Array(13).fill(0)
   for(const r of api.quests({period:'年常',q:q.value,type:questType,scope:devGroup})){
    counts[0]++;if(r.month)counts[r.month]++
   }
   for(let n=0;n<=12;n++){
    const b=btn(n?n+'月':'全年',()=>{questMonth=n;reset()},questMonth===n?'active':'')
    b.dataset.code=counts[n];b.setAttribute('aria-pressed',String(questMonth===n))
    b.disabled=n>0&&!counts[n]&&questMonth!==n
    months.append(b)
   }
   quick.append(months)


  }
  for(const label of ['全部状态','可见','已接','达成']){
   const key=label==='全部状态'?'':label
   tray.append(btn(label,()=>{devGroup=key;reset()},devGroup===key?'active':''))
  }
  const rows=api.quests({q:q.value,period:filter.value,type:questType,scope:devGroup,month:questMonth,sort:order,desc})
  tray.append(el('small',rows.length+' 项'))
  const old=list.querySelector('.scroll'),area=el('div',null,'scroll'),table=el('table',null,'roster questTable'),head=el('thead'),tr=el('tr'),body=el('tbody')
  const current=rows.find(r=>r.id===selected)||rows[0]
  selected=current?.id
  const period=r=>r.period+(r.month?' · '+r.month+'月':'')
  for(const field of [['period','周期'],['id','编号'],['type','类别'],['name','任务'],['status','状态'],['pre','前置'],['post','后续']])sortHeading(tr,[field])
  table.append(head,body);head.append(tr)
  const groupBy=order==='period'
  let last=''
  for(const r of rows){
   if(groupBy&&period(r)!==last){
    last=period(r)
    const line=el('tr',null,'questBand'),cap=el('th',last)
    cap.colSpan=7;line.append(cap);body.append(line)
   }
   const line=el('tr',null,'entry'+(r===current?' here':'')),id=el('td','#'+r.id),title=el('td')
   const choose=()=>{selected=r.id;questHistory=[];draw();detail.scrollTop=0;if(app.clientWidth<840)detail.scrollIntoView()}
   line.onclick=choose
   const pick=btn(r.name,e=>{e.stopPropagation();choose()},'pick')
   pick.title=r.jp||r.name;title.append(pick)
   id.append(el('small',r.code))
   const status=el('td',r.status==='未确认'?'—':r.status)
   status.dataset.state=r.status
   if(r.progress||r.tracked)status.append(el('small',r.progress||(r.discrepancy?'计数待核':'追踪 '+r.tracked),r.discrepancy?'farmWarn':''))
   const category=el('td');category.append(questTag(r))
   line.append(el('td',period(r)),id,category,title,status,el('td',r.known?r.pre.length+r.unknown.length:'?'),el('td',r.post.length))
   body.append(line)
  }
  area.append(table);list.replaceChildren(area);area.scrollTop=old?.scrollTop||0;area.scrollLeft=old?.scrollLeft||0
  detail.replaceChildren()
  if(!current){area.append(el('p','未找到匹配任务，请调整周期、类别或状态。'));return}
  const r=current
  function jump(id){
   questHistory.push({q:q.value,period:filter.value,questMonth,questType,devGroup,selected,top:area.scrollTop,side:detail.scrollTop})
   q.value='#'+id;filter.value='';questType='';questMonth=0;devGroup='';selected=id;draw();detail.scrollTop=0
  }
  if(questHistory.length)detail.append(btn('← 返回上一任务',()=>{
   const v=questHistory.pop();q.value=v.q;filter.value=v.period;questType=v.questType;questMonth=v.questMonth;devGroup=v.devGroup;selected=v.selected;draw()
   list.querySelector('.scroll').scrollTop=v.top;detail.scrollTop=v.side
  }))
  const header=el('div',null,'line')
  header.append(questTag(r),el('small',[period(r),'#'+r.id,r.code,r.status,r.progress].filter(Boolean).join(' · ')))
  detail.append(header,el('h3',r.name))
  if(r.jp)detail.append(el('small',r.jp))
  detail.append(el('p',r.desc))
  if(r.note&&r.note!==r.desc)detail.append(el('p',r.note,'questMemo'))
  if(r.tracked||r.counters?.length){
   detail.append(el('h4','POI 追踪总计 '+(r.tracked||'')))
   if(r.discrepancy)detail.append(el('p','总计与分项计数不一致，请以任务页达成状态为准。','farmWarn'))
   for(const x of r.counters||[])detail.append(el('div',x.name+'　'+x.count+' / '+x.required))
  }
  if(r.resources)detail.append(stats(['燃料','弹药','钢材','铝土'].map((k,i)=>[k,r.resources[i]])))
  if(r.reward)detail.append(el('p',r.reward.replace(/➣/g,'\n• ').trim(),'questMemo'))
  const tree=el('section',null,'questTree')
  function branch(parent,node,key,depth){
   for(const id of node[key]){
    const item=api.quests({q:'#'+id})[0]
    if(!item)continue
    const box=el('div',null,'questBranch'),line=el('div',null,'line'),kids=el('div')
    const go=btn('#'+id+' · '+item.name,()=>jump(id),'questJump')
    go.dataset.state=item.status;go.title=item.status+' · '+item.code
    if(item[key].length||key==='pre'&&item.unknown.length){
     const toggle=btn('▸',()=>{
      if(!kids.childElementCount)branch(kids,item,key,depth+1)
      kids.hidden=!kids.hidden;toggle.textContent=kids.hidden?'▸':'▾'
      toggle.setAttribute('aria-expanded',String(!kids.hidden))
     })
     toggle.title=key==='pre'?'展开上游条件':'展开后续任务';kids.hidden=true
     line.append(toggle)
     if(depth===0&&key==='pre')toggle.click()
    }
    line.append(questTag(item),go,el('small',period(item)+(item.status==='未确认'?'':' · '+item.status)))
    box.append(line,kids);parent.append(box)
   }
   if(key==='pre')for(const code of node.unknown)parent.append(el('small','未匹配前置 '+code))
  }
  for(const [key,label] of [['pre','前置任务'],['post','后续任务']]){
   if(key==='post'){
    const root=el('strong',null,'questRoot')
    root.append(questTag(r),'　当前　#'+r.id+'　'+r.name);tree.append(root)
   }
   tree.append(el('h4',label+' · '+(r[key].length+(key==='pre'?r.unknown.length:0))))
   if(!r[key].length&&!(key==='pre'&&r.unknown.length))tree.append(el('small',key==='pre'&&!r.known?'缺少前置资料':'未收录关联任务'))
   branch(tree,r,key,0)
  }
  detail.append(tree,el('small','来源　POI 任务信息 2 · 依赖为资料记录。状态空白表示当前列表未确认，追踪计数不代表已交付。'))
 }
 function expeditionIcons(parent,r){
  if(r.monthly){
   const icon=el('span',null,'monthlyIcon')
   icon.title='月常远征 · 每月重置';icon.tabIndex=0
   icon.setAttribute('role','img');icon.setAttribute('aria-label',icon.title)
   icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 14h1m4 0h1m4 0h.1M7 17h1m4 0h1"/></svg>'
   parent.append(icon)
  }
  if(r.risk)parent.append(combatIcon(r))
 }
 function combatIcon(r){
  const label='交战型 '+(r.risk===2?'II':'I')+' · 舰娘可能受损'
  const icon=el('span',null,'combatIcon')
  icon.dataset.risk=r.risk;icon.title=label;icon.tabIndex=0
  icon.setAttribute('role','img');icon.setAttribute('aria-label',label)
  icon.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M2 2l4.7 1.1L20 17l-3 3L3.1 6.7zM22 2l-1.1 4.7-5.2 5.1-3-3 4.6-5.7zM8.2 12.4l3 3L7 20l-3-3z"/><path stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M14 20l6-6M4 14l6 6M3 21l3-3M21 21l-3-3"/></svg><i></i>'
  return icon
 }
 function drawExpeditions(){
  quickBar();tray.replaceChildren()
  const limit=el('select')
  choices(limit,[['0','不限时长'],[60,'1 小时内'],[120,'2 小时内'],[180,'3 小时内'],[240,'4 小时内'],[480,'8 小时内'],[600,'10 小时内']])
  limit.value=String(expLimit);limit.title='单程时长上限';limit.onchange=()=>{expLimit=+limit.value;reset()}
  tray.append(limit)
  for(const [key,label] of [['','全部'],['active','在途'],['monthly','月常'],['combat','交战'],['safe','非交战'],['1','修复桶'],['3','开发资材'],['4','螺丝']]){
   tray.append(btn(label,()=>{devGroup=key;reset()},devGroup===key?'active':''))
  }
  tray.append(btn(expHours?'每小时收益':'单趟收益',()=>{expHours=!expHours;draw()},expHours?'active':''))
  const rows=api.expeditions({q:q.value,scope:devGroup,area:filter.value,minutes:expLimit,sort:order,desc,hourly:expHours})
  // Stable sort keeps the selected column order within each sea.
  rows.sort((a,b)=>a.area-b.area)
  const counts=new Map()
  for(const r of rows)counts.set(r.area,(counts.get(r.area)||0)+1)
  const current=rows.find(x=>x.id===selected)||rows[0]
  selected=current?.id
  const scroll=list.querySelector('.scroll'),area=el('div',null,'scroll'),table=el('table',null,'roster expTable'),head=el('thead'),tr=el('tr')
  const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
  const resources=['燃料','弹药','钢材','铝土']
  for(const pair of [['no','编号'],['name','远征'],['minutes','时长'],['flag','旗舰'],['ships','舰数'],['drums','桶'],['fuel','燃料'],['ammo','弹药'],['steel','钢材'],['bauxite','铝土'],['sum',expHours?'合计/h':'合计']])sortHeading(tr,[pair])
  head.append(tr);table.append(head)
  let body,lastArea
  for(const r of rows){
   if(r.area!==lastArea){
    lastArea=r.area
    body=el('tbody');body.dataset.area=r.area
    const band=el('tr',null,'expBand'),cap=el('th')
    cap.colSpan=tr.cells.length;cap.scope='rowgroup'
    cap.append(seaTag(r),el('small',counts.get(r.area)+' 条航线'))
    band.append(cap);body.append(band);table.append(body)
   }
   const row=el('tr',null,'entry'+(r===current?' here':'')),name=el('td')
   const choose=()=>{selected=r.id;detail.scrollTop=0;draw();if(app.clientWidth<840)detail.scrollIntoView()}
   row.onclick=choose
   const pick=btn(r.name,e=>{e.stopPropagation();choose()},'pick')
   pick.title=r.jp
   const heading=el('div',null,'expName')
   heading.append(pick);expeditionIcons(heading,r);name.append(heading)
   if(r.fleet)name.append(el('small','第 '+r.fleet+' 队','farmOK'))

   row.append(el('td',r.no),name,el('td',clock(r.minutes)))
   for(const k of ['flag','ships','drums','fuel','ammo','steel','bauxite','sum'])row.append(el('td',r[k]||'–',k==='sum'?'shopPrice':''))
   body.append(row)
  }
  area.append(table);list.replaceChildren(area);area.scrollTop=scroll?.scrollTop||0;area.scrollLeft=scroll?.scrollLeft||0
  detail.replaceChildren()
  const r=current
  if(!r){area.append(el('p','没有匹配的远征，请调整筛选条件。'));return}
  const header=el('div',null,'line')
  header.append(seaTag(r),el('small',r.jp+' · '+clock(r.minutes)))
  detail.append(header,el('h3',r.no+'　'+r.name))
  if(r.fleet)detail.append(el('p','第 '+r.fleet+' 队 · '+new Date(r.back).toLocaleString('zh-CN')+' 预计返航','farmOK'))
  expeditionIcons(header,r)
  const comp=o=>Object.entries(o).map(([k,n])=>({DDorDE:'(DD/DE)',CVLike:'航母系',SSLike:'潜艇系'}[k]||k)+' ×'+n).join(' + ')
  const rule=e=>({FSLevel:'旗舰 Lv.'+e.level,ShipCount:e.count+' 艘',LevelSum:'合计 Lv.'+e.level,FSType:'旗舰 '+e.estype,DrumCarrierCount:e.count+' 艘携桶',DrumCount:'运输桶 ×'+e.count,Morale:'士气 ≥ '+e.morale,TotalFirepower:'火力 '+e.firepower,TotalLos:'索敌 '+e.los,TotalAntiAir:'对空 '+e.antiAir,TotalAsw:'对潜 '+e.asw,GSRateNorm:'常规判定',AllSparkled:'全员闪',GSRateFlag:'旗舰相关判定',GSHigherLevel:'高等级有利',GSRateDrum:'运输桶加成判定'}[e.type]||e.type)
  detail.append(el('h4','最低编成条件'),el('p',r.requirements.filter(e=>!e.compo&&!e.compos).map(rule).join('　·　')))
  for(const e of r.requirements)for(const c of e.compos||(e.compo?[e.compo]:[]))detail.append(el('p',(e.compos?'任选　':'')+comp(c),'farmOK'))
  detail.append(el('h4','基础资源 · '+(expHours?'每小时':'单趟')),stats(resources.map((k,i)=>[k,[r.fuel,r.ammo,r.steel,r.bauxite][i]])),
   el('p','单趟消耗　燃料 '+Math.round(r.fuelUse*100)+'%　弹药 '+Math.round(r.ammoUse*100)+'%'),
   el('small','普通成功毛收益，未扣补给，不含大发及大成功加成。'))
  if(r.bonus.length)detail.append(el('h4','可能获得'),el('p',r.bonus.map(b=>b.name+' ×'+b.n).join('　·　')))
  detail.append(el('h4','大成功参考'),el('p',r.great.map(rule).join(' · ')||'暂无资料'),el('small','来源　POI 主数据 · 易及远征。收录航线不代表当前已解锁。'))
 }
 function drawShop(){
  quickBar()
  tray.replaceChildren()
  for(const [key,text] of [['','全部道具'],['owned','已持有'],['priced','商店商品'],['unpriced','无单独售价']]){
   const b=btn(text,()=>{devGroup=key;reset()},devGroup===key?'active':'')
   b.setAttribute('aria-pressed',String(devGroup===key));tray.append(b)
  }
  const toggle=btn('按分类分组',()=>{groupShop=!groupShop;drawShop()},groupShop?'active':'')
  toggle.setAttribute('aria-pressed',String(groupShop));tray.append(toggle)
  const rows=api.shop({q:q.value,type:filter.value,scope:devGroup,sort:order,desc})
  const counts=new Map()
  if(groupShop){
   const types=Array.from(filter.options,o=>o.value)
   for(const p of rows)counts.set(p.type,(counts.get(p.type)||0)+1)
   rows.sort((a,b)=>types.indexOf(a.type)-types.indexOf(b.type))
  }
  const current=rows.find(p=>p.id===selected)||rows[0]
  selected=current?.id
  const yen=n=>n==null?'—':'¥'+n.toLocaleString('zh-CN',{maximumFractionDigits:2})
  const num=n=>n==null?'—':n.toLocaleString('zh-CN')
  summary.textContent='道具图鉴 · '+rows.length+' 项　日元价格为商店整包售价 · — 表示无单独报价或不适用'
  const old=list.querySelector('.scroll'),top=old?.scrollTop||0,left=old?.scrollLeft||0
  const area=el('div',null,'scroll'),table=el('table',null,'roster shopTable'),head=el('thead'),tr=el('tr'),body=el('tbody')
  for(const pair of [['name','商品'],['type','分类'],['qty','每包数量'],['yen','日元价格'],['unitYen','折合单价'],['owned','母港库存']]){
   if(!groupShop||pair[0]!=='type')sortHeading(tr,[pair])
  }
  head.append(tr);table.append(head,body)
  let previousType
  for(const p of rows){
   if(groupShop&&p.type!==previousType){
    const heading=el('tr',null,'shopGroup'),label=el('th',p.type)
    label.colSpan=tr.cells.length
    label.append(el('small',counts.get(p.type)+' 项'))
    heading.append(label);body.append(heading);previousType=p.type
   }
   const row=el('tr',null,'entry'+(p===current?' here':'')),first=el('td'),pick=btn('',()=>{selected=p.id;draw();detail.scrollTop=0;if(app.clientWidth<840)detail.scrollIntoView()},'pick line')
   pick.append(shopIcon(p),el('b',p.name+([81,82,83,84].includes(p.item)?' #'+p.item:'')));pick.title=p.jp+(p.item?' #'+p.item:'');first.append(pick)
   row.onclick=e=>{if(!pick.contains(e.target))pick.click()}
   row.append(first)
   if(!groupShop)row.append(el('td',p.type))
   row.append(el('td',p.item?num(p.qty):'1 组'),el('td',yen(p.yen),'shopPrice'),el('td',yen(p.unitYen)),el('td',num(p.owned)))
   body.append(row)
  }
  area.append(table);list.replaceChildren(area);area.scrollTop=top;area.scrollLeft=left
  detail.replaceChildren()
  if(!current){area.append(el('p','未找到道具，试试「兵装资材」「螺丝」或日文名称。'));return}
  const p=current,bar=el('div',null,'line shopTitle')
  bar.append(shopIcon(p),el('strong',p.name),el('b',yen(p.yen),'shopPrice'))
  detail.append(bar,el('small',p.jp+(p.item?'　#'+p.item:'')),el('p',p.note))
  if(p.yen==null){
   detail.append(stats([['母港库存',num(p.owned)],['分类',p.type],['单独售价','—']]))
   detail.append(el('p','未收录单独售价，不参与日元换算。','shopNote'))
  }else{
  if(p.capacity)detail.append(el('p','当前母港容量　'+p.capacity+' 艘'))
  const parts=el('table',null,'shopParts'),title=el('tr')
  for(const h of ['每包内容','数量','当前库存'])title.append(el('th',h))
  parts.append(title)
  for(const part of p.parts){
   const r=el('tr'),item=el('td');item.title=part.jp;item.append(shopIcon({item:part.id}),el('span',part.name))
   r.append(item,el('td',num(part.qty)),el('td',num(part.owned)));parts.append(r)
  }
  detail.append(parts)
  const panel=el('div',null,'goalEditor shopCalc'),label=el('label',p.item?'折算数量':'礼包组数','line'),amount=field('input','换算数量'),value=el('p'),buy=el('small')
  amount.type='number';amount.min=1;amount.max=999999;amount.value=1
  function calc(){
   const n=amount.valueAsNumber
   if(!amount.checkValidity()||!Number.isInteger(n)){value.textContent='请输入 1 至 999999 的整数';buy.textContent='';return}
   const packs=Math.ceil(n/p.qty)
   value.textContent=(p.item?'按单价折算　':'合计　')+yen(p.yen*n/p.qty)
   buy.textContent=p.item?'整包购买需 '+packs+' 包，共 '+yen(packs*p.yen)+'，可得 '+num(packs*p.qty)+' 份。':'包含多种物品，仅计算整组售价。'
  }
  amount.oninput=calc;calc();label.append(amount);panel.append(label,value,buy);detail.append(panel)
  }
  const other=api.shop().filter(x=>x.id!==p.id&&p.parts.some(a=>x.parts.some(b=>a.id===b.id)))
  if(other.length){
   detail.append(el('h4','相关道具与礼包'))
   for(const x of other)detail.append(chip(x.name+(x.yen==null?'':' · '+yen(x.yen)),()=>{devGroup='';filter.value='';q.value='';selected=x.id;draw();list.querySelector('.here')?.scrollIntoView({block:'nearest'})}))
  }
  const src=el('a','舰C攻略 Wiki · 商店价目表')
  src.href='https://wikiwiki.jp/kancolle/アイテム#ItemShop';src.target='_blank';src.rel='noopener noreferrer'
  detail.append(el('p','库存含已装备的同名道具。价格按 DMM 点数面值折算，实际在售内容以游戏为准。','shopNote'),src)
 }
 function drawDevelopment(editing){
  tray.replaceChildren()
  const isJoint=devGroup==='joint'
  tray.append(btn('全部配方',()=>jointSwitch(false),isJoint?'':'active'),btn('联合开发',()=>jointSwitch(true),isJoint?'active':''))
  if(isJoint)return drawJoint(api.developmentPlan(readDev()))
  for(const group of ['','空母系','水雷系','炮战系','潜水','陆军']){
   const b=btn(group||'全部秘书舰',()=>{devGroup=group;reset()},group===devGroup?'active':'')
   b.setAttribute('aria-pressed',String(group===devGroup));tray.append(b)
  }
  const plan=api.developmentPlan(readDev()),progress=plan.progress
  const all=api.developments(),rows=api.developments({q:q.value,types:quickTypes,filter:filter.value,secretary:devGroup,sort:order,desc})
   .filter(x=>filter.value==='pending'?progress[x.id]?.missing:filter.value==='done'?progress[x.id]?.missing===0:filter.value==='goals'?progress[x.id]:true)
   .sort((a,b)=>Number(!!progress[b.id]?.missing)-Number(!!progress[a.id]?.missing))
  const current=rows.find(x=>x.id===selected&&x.raw===devKey)||rows.find(x=>x.id===selected)||rows[0]
  if(!editing){selected=current?.id;devKey=current?.raw}
  secretaryLegend(rows)
  tray.append(el('small','用 + 连接装备查共同配方，如 #19 + #25'))
  summary.textContent='开发目标未达标 '+plan.pending+' 项　'+new Set(rows.map(x=>x.id)).size+' 种装备 · '+rows.length+' 条记录　燃料 / 弹药 / 钢材 / 铝土　可用库存仅计闲置、未锁、未改修'
  const old=list.querySelector('.scroll'),area=el('div',null,'scroll'),table=el('table',null,'roster devTable')
  const top=old?.scrollTop||0,left=old?.scrollLeft||0
  const tr=el('tr'),head=el('thead')
  sortHeading(tr,[['name','装备'],['no','编号']])
  for(const pair of [['secretary','秘书舰'],['fuel','燃料'],['ammo','弹药'],['steel','钢材'],['bauxite','铝土'],['rate','出货率'],['count','持有'],['spare','可用']])sortHeading(tr,[pair])
  head.append(tr);table.append(head)
  const choose=x=>{selected=x.id;devKey=x.raw;draw();detail.scrollTop=0;if(app.clientWidth<840)detail.scrollIntoView()}
  const groups=new Map()
  for(const x of rows){
   if(!groups.has(x.id))groups.set(x.id,[])
   groups.get(x.id).push(x)
  }
  for(const group of groups.values()){
   const x=group[0],m=data.gear[x.id],body=el('tbody'),first=el('td')
   table.append(body)
   if(current?.id===x.id)body.classList.add('selectedGroup')
   first.rowSpan=group.length
   const pick=btn('',()=>choose(x),'pick line')
   const goal=progress[x.id]
   if(goal?.missing)pick.append(goalStar())
   pick.append(gearIcon(m),el('b',m.name))
   if(goal)pick.append(el('small',goal.missing?'缺 '+goal.missing:'✓',goal.missing?'farmLegend':'farmOK'))
   first.append(pick)
   for(const recipe of group){
    const row=el('tr',null,'entry'+(recipe===current?' here':''))
    if(recipe===x)row.append(first)
    const who=el('td',recipe.secretary,'devSecretary')
    markSecretary(row,who,recipe.secretaryMatch,api.secretaryContext.flagship+' · 符合本行秘书舰条件')
    row.append(who)
    for(const key of ['fuel','ammo','steel','bauxite'])row.append(el('td',recipe[key]??'—','devResource'))
    row.append(el('td',recipe.rate==null?'—':recipe.rate+'%'))
    if(recipe===x)for(const n of [x.count,x.spare]){
     const cell=el('td',n);cell.rowSpan=group.length;row.append(cell)
    }
    row.onclick=e=>{if(!pick.contains(e.target))choose(recipe)}
    body.append(row)
   }
  }
  area.append(table);list.replaceChildren(area);area.scrollTop=top;area.scrollLeft=left
  const anchor=editing?detail.querySelector('.jointGoals'):null
  const offset=anchor?.getBoundingClientRect().top
  if(editing)detail.querySelector('.devPlans')?.remove()
  else detail.replaceChildren()
  if(plan.pending){
   const panel=btn('联合开发　'+plan.pending+' 项待完成　›',()=>jointSwitch(true),'devRecipe devPlans')
   detail.prepend(panel)
  }
  if(editing){
   if(anchor)detail.scrollTop+=(anchor.getBoundingClientRect().top-offset)*100/zoom
   return
  }
  if(!current){area.append(el('p','没有匹配的开发记录，请调整分类或搜索条件。'));return}
  const m=data.gear[current.id],bar=el('div',null,'line wrap')
  bar.append(peek(m),chip('装备图鉴',()=>open('gear',m.id)))
  detail.append(bar);devEditor(m,plan);detail.append(el('h4','秘书舰 · '+current.secretary))
  if(current.restriction)detail.append(el('p','指定条件 · '+current.restriction,'farmLegend'))
  if(current.resources.length)detail.append(stats(['燃料','弹药','钢材','铝土'].map((n,i)=>[n,current.resources[i]])))
  detail.append(el('p',current.note||'未标注出货率'),el('small','舰娘百科配方 · '+m.verification.status+'（可开发性）'))
  detail.append(el('h4','同秘书舰与配方 · 其他收录装备'))
  if(!current.others.length)detail.append(el('small','暂无其他匹配记录。'))
  for(const id of current.others){
   const g=data.gear[id],b=chip('',()=>{devGroup='';quickTypes=[];filter.value='';q.value='';quickBar();choose(all.find(x=>x.id===id&&x.recipe===current.recipe&&x.secretary===current.secretary&&x.restriction===current.restriction))})
   b.append(gearIcon(g),el('span',g.name+' · 持有 '+g.count));detail.append(b)
  }
  detail.append(el('h4','本装备全部配方'))
  for(const x of all.filter(x=>x.id===m.id)){
   const b=btn(x.raw||'配方待核',()=>{devGroup='';q.value='';choose(x)},'devRecipe'+(x.raw===devKey?' active':''))
   detail.append(b)
  }
  detail.append(el('small','仅匹配资料中相同的秘书舰条件和资源组合。未收录的产物仍可能出现。失败率不代表目标出货率。'))
 }
 const training=(typeof atlasTrainingView==='function'?atlasTrainingView:require('./training-view'))({el,btn,choices,api:()=>api,draw,reset,tools,detail,actions,star:goalStar,xp:xpText})
 function draw(editing=false){
  app.classList.toggle('jointMode',developing&&devGroup==='joint')
  training.show(isShip()&&!farming)
  if(kind==='quests')return drawQuests()
  if(kind==='expeditions')return drawExpeditions()
  if(kind==='shop')return drawShop()
  if(developing)return drawDevelopment(editing)
  if(workshop)return drawWorkshop(editing)
  if(farming)return drawFarm()
  let rows=api.search(kind,{capabilities:isShip()?training.state().tags:[],q:q.value,types:quickTypes,classId:hasClassMenu()?shipClass:null,filter:filter.value,sort:order==='goals'?'no':order,desc,final:isShip()&&finalOnly}).filter(m=>!nonDevelopable||m.develop===false)
  if(isShip())rows=training.prepare(rows,filter.value,finalOnly)
  const plan=isShip()?null:api.developmentPlan(readDev())
  const works=new Map(isShip()?[]:api.improvements({goals}).map(x=>[x.id,x]))
  if(plan&&order==='goals'){
   const rank=({id})=>{
    const dev=plan.progress[id],work=works.get(id)
    return dev?.missing||work?.pending?0:dev||work?.goal?1:2
   }
   rows.sort((a,b)=>rank(a)-rank(b))
   const at=selected==null?-1:rows.findIndex(m=>m.id===selected)
   if(at>=0)page=Math.floor(at/size)
  }
  const pages=isShip()?1:Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,pages-1)
  const part=isShip()?rows:rows.slice(page*size,(page+1)*size)
  const total=rows.reduce((n,m)=>n+m.count,0)
  summary.textContent=isShip()?(finalOnly?'最终形态 · ':'')+rows.length+' 项 · 当前 '+total+' 艘 · 前序或互转 '+new Set(rows.flatMap(m=>api.shipStock(m.id).prior)).size+' 艘（去重）　属性为上限 · 夜战为火力＋雷装':rows.length+' 项 · 持有 '+total+' 件　闲置含已锁装备'
  if(isShip()){
   summary.append('　同舰种 ',markLegend(1),markLegend(2),' · 同值并列，油弹越低越好')
  }else summary.append(el('span','　金色装备名为不可开发　★ 开发未达成','farmLegend'),el('span','　★ 改修未达成','workLegend'))
  function markLegend(rank){const tag=el('span','Top '+rank);tag.dataset.shipRank=rank;return tag}
  tray.replaceChildren()
  if(compare.length){
   for(const k of compare)tray.append(markGear(chip(api.get(kind,k).name+' ×',()=>{compare=compare.filter(x=>x!==k);showDiff=false;draw()}),api.get(kind,k)))
   if(compare.length>1)tray.append(btn(showDiff?'返回详情':'对比',()=>{showDiff=!showDiff;draw();detail.scrollTop=0},'active'))
  }
  const scroll=list.querySelector('.scroll')
  const previous=scroll?[scroll.scrollTop,scroll.scrollLeft]:[0,0]
  list.replaceChildren()
  const area=el('div',null,'scroll')
  if(plan){
   const prev=btn('上一页',()=>{page--;selected=null;area.scrollTop=0;draw()}),next=btn('下一页',()=>{page++;selected=null;area.scrollTop=0;draw()})
   prev.disabled=!page;next.disabled=page+1===pages
   const pager=el('div',null,'line pager')
   pager.append(el('small','星级行显示单件改修增幅，悬停查看用途'),prev,el('small',(page+1)+' / '+pages),next)
   pager.firstChild.title='空白表示无对应补正或暂无可靠数值。战斗补正不直接加入装备面板。'
   const priority=btn('目标优先',()=>{order='goals';desc=false;reset()},order==='goals'?'active':'')
   priority.title='未达成目标 → 已达成目标 → 未设目标，组内按编号排列'
   pager.prepend(priority)
   list.append(pager)
  }
  list.append(area)
  if(!part.length)area.append(el('p','未找到匹配项，请更换关键词或清空条件。'))
  const current=selected||part[0]?.id;selected=current
  const table=el('table',null,isShip()?'roster shipRoster':'roster gearStock'),thead=el('thead'),tr=el('tr'),tbody=el('tbody')
  const cols=isShip()?['shipCount','highestLevel','火力','雷装','夜战','对空','对潜','耐久','回避','索敌','装甲','搭载','航速','射程','运','燃料','弹药']:['count','free','locked','火力','雷装','夜战','爆装','对空','对潜','索敌','命中','回避','装甲','射程','航程']
  const labels={count:'持有',shipCount:'持有',highestLevel:'最高Lv',free:'闲置',locked:'已锁',name:isShip()?'舰娘':'装备'}
  sortHeading(tr,[['name',labels.name],['no','编号'],['type','类别']])
  for(const k of cols){
   sortHeading(tr,[[k,labels[k]||k]])
   if(k==='highestLevel')tr.lastElementChild.title='当前、前序与互转舰的最高等级，其他形态显示灰色'
   if(k==='shipCount')tr.lastElementChild.title='白色为当前，灰色 + 数量为前序或互转 · 按合计排序'
   if(!isShip()&&k==='夜战')tr.lastElementChild.title='主行按火力＋雷装排序，仅作面板参考。星级行显示单件通常夜战改修补正，不含夜间航空攻击。'
  }
  thead.append(tr);table.append(thead,tbody);area.append(table)
  let lastClass
  for(const m of part){
   if(hasClassMenu()&&order==='shipClass'&&lastClass!==api.className(m)){
    lastClass=api.className(m)
    const group=el('tr',null,'classHeading'),heading=el('td',lastClass)
    heading.colSpan=1+cols.length
    group.append(heading);tbody.append(group)
   }
   const row=el('tr',null,'entry'+(current===m.id?' here':'')),first=el('td'),line=el('div',null,'line')
   row.onclick=()=>open(kind,m.id,row)
   const checked=compare.includes(m.id)
   const add=btn(checked?'✓':'＋',e=>{e.stopPropagation();compare=checked?compare.filter(k=>k!==m.id):[...compare,m.id];showDiff=false;draw()},checked?'active':'')
   add.disabled=!checked&&compare.length>=3;add.title='加入或移出对比，最多三项';add.setAttribute('aria-label',add.title+m.name)
   const pick=btn('',e=>{e.stopPropagation();open(kind,m.id,row)},'pick')
   if(!isShip()){
    const flag=el('span',null,'goalFlag'),goal=plan.progress[m.id],work=works.get(m.id)
    if(goal?.missing){
     flag.append(goalStar())
     pick.title='开发目标未达成 · '+(goal.basis==='owned'?'持有':'可用')+' '+goal.have+' / '+goal.count+'，还差 '+goal.missing+' 件'
    }
    const second=el('span',null,'goalFlag workFlag')
    if(work?.pending){
     const star=goalStar()
     star.setAttribute('aria-label','改修目标未达成')
     second.append(star)
     pick.title+=(pick.title?'\n':'')+'改修目标 '+starText(work.goal.stars)+' · 还差 '+work.missing+' 件'
    }
    pick.append(flag,second)
   }
   if(isShip()){
    const flag=training.flag(m)
    if(flag)pick.append(flag)
   }
   pick.append(peek(m));line.append(add,pick);first.append(line);row.append(first)
   for(const k of cols){
    const value=api.value(m,k)
    const cls=order===k?'sorted':''
    if(k==='shipCount')row.append(shipCount(el('td',null,cls),m))
    else if(k==='highestLevel')row.append(highestLevel(el('td',null,cls),m))
    else row.append(markRank(statCell('td',k,value===0?'–':value,cls),m,k))
   }
   tbody.append(row)
   if(!isShip())starSublist(tbody,row,m,api.starStock(m.id),row.cells[1+cols.indexOf('count')],m.count,cols)
  }
  area.scrollTop=previous[0];area.scrollLeft=previous[1]
  if(!editing)renderDetail(api.get(kind,current),plan,works.get(current))
 }
 function update(d,isOffline=false){
  offline=isOffline||!actions.refresh
  data=d;gearNames=null;api=makeQuery(d)
  const items=Object.values(d.items),used=items.filter(x=>![23,43,44].includes(d.gear[x.master].typeId)).length
  meta.textContent=(window.fleetDesktop?'本地数据库':window.fleetInventory?'母港同步':offline?'离线快照':'母港')+' · '+new Date(d.meta.updated).toLocaleString('zh-CN')+'　'+Object.keys(d.units).length+' 艘 · 装备 '+used+' + 消耗品 '+(items.length-used)
  compare=compare.filter(k=>d[kind]?.[k])
  if(kind!=='shop'&&kind!=='quests'&&kind!=='expeditions'&&!farming&&!d[kind][selected])selected=null
  draw()
 }
 switchTo(kind);update(data,offline)
 function receiveInventory(snapshot){
  if(!app.isConnected||!snapshot?.items||!snapshot?.units)return
  const apply=()=>{
   if(!app.isConnected||snapshot.updated<=data.meta.updated)return
   const next={...data,units:snapshot.units,items:snapshot.items,meta:{...data.meta,questState:snapshot.questState||data.meta.questState,expeditions:snapshot.expeditions||data.meta.expeditions,updated:snapshot.updated,stock:snapshot.stock,shop:snapshot.shop||data.meta.shop}}
   for(const key of ['gear','ships']){
    next[key]={...data[key]}
    for(const [id,changes] of Object.entries(snapshot[key]))if(data[key][id])next[key][id]={...data[key][id],...changes}
   }
   update(next,true)
  }
  if(document.activeElement?.closest('.jointGoals,.trainPanel'))document.activeElement.addEventListener('blur',apply,{once:true})
  else apply()
 }
 if(window.fleetInventory)window.fleetInventory.subscribe(receiveInventory)
 else if(location.protocol==='file:')window.addEventListener('atlas-inventory',e=>receiveInventory(e.detail))
 const viewKey='fleet-atlas:view:'+location.pathname
 window.addEventListener('pagehide',()=>{
  if(!app.isConnected)return
  const area=list.querySelector('.scroll')
  try{sessionStorage.setItem(viewKey,JSON.stringify({
   kind,selected,farming,workshop,developing,devGroup,devKey,weekday,section,zoom,page,questType,questMonth,
   training:training.state(),order,desc,quickTypes,shipClass,finalOnly,excludeDevelopable,nonDevelopable,q:q.value,filter:filter.value,
   folded:[...foldedStars],scroll:area?.scrollTop,left:area?.scrollLeft,detailY:detail.scrollTop
  }))}catch{}
 })
 try{
  const v=JSON.parse(sessionStorage.getItem(viewKey)||'null')
  sessionStorage.removeItem(viewKey)
  if(v&&['ships','gear','shop','expeditions','quests'].includes(v.kind)){
   scale(v.zoom)
   switchTo(v.kind,v.selected,v.farming,v.workshop,v.developing)
   questType=v.questType||'';questMonth=v.questMonth||0
   training.restore(v.training);devGroup=kind==='quests'&&v.devGroup==='周期'?'':v.devGroup;devKey=v.devKey;weekday=workshop?7:v.weekday;section=v.section;page=v.page
   order=isShip()&&!farming&&['count','priorCount'].includes(v.order)?'shipCount':v.order==='ddClass'?'shipClass':v.order==='maxLevel'?'highestLevel':v.order;desc=v.desc;quickTypes=v.quickTypes;shipClass=v.shipClass??v.ddClass??null;finalOnly=v.finalOnly
   excludeDevelopable=v.excludeDevelopable;nonDevelopable=v.nonDevelopable
   q.value=v.q;filter.value=v.filter
   for(const id of v.folded)foldedStars.add(id)
   quickBar();update(data,offline)
   list.querySelector('.scroll')?.scrollTo(v.left||0,v.scroll||0)
   detail.scrollTop=v.detailY||0
  }
 }catch{switchTo('ships')}
 return update
}
if(typeof module!=='undefined')module.exports=mountAtlas
