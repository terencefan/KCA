'use strict'
// The same functions run inside the offline HTML and POI.
function atlasQuery(db){
 const pairs='艦舰 雲云 鶴鹤 龍龙 鳳凤 馬马 戦战 戰战 砲炮 連连 装装 練练 風风 雪雪 鳥鸟 攻攻 艤舾 駆驱 逐逐 潜潜 軽轻 機机 銃枪 高高 号号 號号 電电 探探 弾弹 徹彻 沢泽 桜樱 綾绫 波波 霧雾 島岛 艦舰 濃浓 榛榛 鈴铃 魚鱼 艇艇 黒黑 後后 響响 飛飞 載载 巻卷 頭头 輸输 転转 運运 長长 門门 鳴鸣 陽阳 陰阴 浜滨 霊灵 隊队 対对 偵侦 艦舰 緒绪 極极 種种 改改 噴喷 進进 強强 護护 衛卫 間间 鳳凤 鳥鸟 養养 亀龟 輝辉 斉齐 砕碎 満满 給给 発发 備备 製制 図图 員员 応应 伝传 缶罐 輪轮 隼隼 鷹鹰 龍龙 鯨鲸 矢矢 確确 鉄铁 変变 遠远 照照 鷲鹫 栄荣 燈灯'.split(' ')
 const chars=new Map(pairs.map(p=>[p[0],p[1]]))
 const norm=str=>Array.from(String(str||'').normalize('NFKC').toLowerCase().replace(/[\s/·・()_-]/g,''),ch=>chars.get(ch)||ch).join('').replace(/六三四/g,'634')
 const tags={1:'DE 海防',2:'DD 驱逐',3:'CL 轻巡',4:'CLT 雷巡',5:'CA 重巡',6:'CAV 航巡',7:'CVL 轻母 轻空母',8:'FBB 高战',9:'BB 战舰',10:'BBV 航战',11:'CV 正航 空母',13:'SS 潜艇',14:'SSV 潜母',16:'AV 水母',18:'CVB 装母',21:'CT 练巡',17:'LHA 扬陆舰',19:'AR 工作舰',20:'AS 潜水母舰',22:'AO 补给舰'}
 const aliases={Richelieu:'黎塞留',Nelson:'纳尔逊',Jervis:'杰维斯',Johnston:'约翰斯顿',Warspite:'厌战','Prinz Eugen':'欧根','Commandant Teste':'特斯特长官',Gambier:'甘比尔',Garibaldi:'加里波第','大発動艇':'大发', 'ドラム缶':'运输桶', '応急修理要員':'损管', '大鳳':'大凤'}
 const mechanics=(typeof atlasFit==='function'?atlasFit:require('./fit'))(db)
 function bonuses(item,ship){
  const rules=db.gear[item]?.bonuses||[]
  return ship==null?rules:rules.filter(rule=>rule.ships.includes(+ship)&&!rule.unmapped.length)
 }
 function shipBonuses(ship){
  return Object.values(db.gear).flatMap(m=>{
   const rules=bonuses(m.id,ship)
   return rules.length?[{item:m.id,name:m.name,count:m.count,free:m.free,rules}]:[]
  })
 }
 const bonusTypes=[
  ['主炮',[1,2,3]],['副炮',[4]],['鱼雷与甲标的',[5,22,32]],['舰载机',[6,7,8,9,56]],
  ['水侦',[10]],['水爆与水战',[11,45]],['电探',[12,13]],['对潜',[14,15,25,26,40]],
  ['对空',[21,36]],['强化弹',[18,19]],['登陆艇',[24]],['夜战照明',[29,42]],
  ['动力与装甲',[17,27,28]],['人员与司令部',[34,35,39]],['其他',[]]
 ]
 function shipBonusGroups(ship,scope=''){
  const rows=shipBonuses(ship).filter(x=>scope==='owned'?x.count:scope==='free'?x.free:true)
  const groups=new Map()
  for(const x of rows){
   const title=bonusTypes.find(([,types])=>types.includes(db.gear[x.item].typeId))?.[0]||'其他'
   if(!groups.has(title))groups.set(title,{title,count:0,owned:0,free:0,sets:new Map()})
   const g=groups.get(title)
   g.count++;g.owned+=Number(x.count>0);g.free+=Number(x.free>0)
   // Once the ship is fixed, only identical effects with identical activation conditions can share a block.
   const key=JSON.stringify(x.rules.map(({kind,stats,combo,limit,stars,shared,total})=>[kind,stats,combo,limit>0?limit:null,stars,shared,total]))
   if(!g.sets.has(key))g.sets.set(key,{rules:x.rules,items:[]})
   g.sets.get(key).items.push({item:x.item,name:x.name,count:x.count,free:x.free})
  }
  const preferred=(a,b)=>Number(b.free>0)-Number(a.free>0)||b.count-a.count||a.item-b.item
  return bonusTypes.flatMap(([title])=>{
   const g=groups.get(title)
   if(!g)return []
   const sets=[...g.sets.values()]
   for(const set of sets)set.items.sort(preferred)
   return [{...g,sets:sets.sort((a,b)=>preferred(a.items[0],b.items[0]))}]
  })
 }
 const train=(typeof atlasTraining==='function'?atlasTraining:require('./training'))(db,farms)
 const index={}
 // POI api_ctype, with names cross-checked against the local shipclass.lua.
 const shipClasses=new Map([
  [74,'占守型'],[77,'择捉型'],[85,'日振型'],[94,'御藏型'],[117,'鹈来型'],[104,'丁型'],[133,'挪威级'],[137,'吞武里级'],
  [66,'神风型'],[28,'睦月型'],[12,'吹雪型'],[1,'绫波型'],[5,'晓型'],[10,'初春型'],[23,'白露型'],[18,'朝潮型'],
  [30,'阳炎型'],[38,'夕云型'],[54,'秋月型'],[22,'岛风型'],[101,'松型'],[48,'1934型'],[61,'Maestrale级'],
  [81,'塔什干级'],[82,'J级'],[87,'John C. Butler级'],[91,'Fletcher级'],[129,'Mogador级'],[139,'Aigle级'],[140,'Visby级'],
  [21,'天龙型'],[4,'球磨型'],[20,'长良型'],[16,'川内型'],[34,'夕张型'],[41,'阿贺野型'],[52,'大淀型'],
  [89,'哥特兰级'],[92,'阿布鲁齐公爵级'],[96,'珀斯级'],[98,'德·鲁伊特级'],[99,'亚特兰大级'],[106,'圣路易斯级'],
  [108,'城级'],[110,'布鲁克林级'],[128,'拉·加利索尼埃级'],[131,'基洛夫级'],
  [7,'古鹰型'],[13,'青叶型'],[29,'妙高型'],[8,'高雄型'],[9,'最上型'],[31,'利根型'],
  [55,'希佩尔海军上将级'],[64,'扎拉级'],[95,'北安普敦级'],[121,'新奥尔良级'],[138,'阿尔及利亚级'],
  [6,'金刚型'],[26,'扶桑型'],[2,'伊势型'],[19,'长门型'],[37,'大和型'],
  [47,'俾斯麦级'],[58,'维托里奥·维内托级'],[65,'衣阿华级'],[67,'伊丽莎白女王级'],[73,'甘古特级'],
  [79,'黎塞留级'],[88,'纳尔逊级'],[93,'科罗拉多级'],[102,'南达科他级'],[107,'北卡罗来纳级'],
  [113,'加富尔伯爵级'],[125,'内华达级'],[134,'勇敢级'],
  [27,'凤翔型'],[32,'龙骧型'],[11,'祥凤型'],[24,'飞鹰型'],[15,'千岁型'],[51,'龙凤型'],[75,'春日丸级'],[76,'大鹰型'],
  [14,'赤城型'],[3,'加贺型'],[17,'苍龙型'],[25,'飞龙型'],[33,'翔鹤型'],[43,'大凤型'],[53,'云龙型'],
  [63,'齐柏林伯爵级'],[68,'天鹰级'],[69,'列克星敦级'],[78,'皇家方舟级'],[83,'卡萨布兰卡级'],[84,'埃塞克斯级'],
  [105,'约克城级'],[112,'光辉级'],[116,'独立级'],[118,'突击者级'],[135,'光荣级'],[141,'贝阿恩级'],
  [35,'海大VI型'],[40,'巡潜III型'],[71,'巡潜甲型改二'],[39,'巡潜乙型'],[127,'巡潜乙型改一'],[36,'巡潜乙型改二'],
  [103,'巡潜丙型'],[44,'潜特型'],[109,'潜高型'],[46,'三式潜航运输艇'],[57,'U艇IXC型'],[86,'吕号'],
  [80,'马可尼级'],[114,'猫鲨级'],[122,'鲑鱼级'],[124,'马塞洛级'],
  [59,'秋津洲型'],[62,'瑞穗型'],[90,'日进型'],[70,'塔斯特司令官级'],[72,'神威型'],
  [45,'特种船丙型'],[97,'神州丸型'],[119,'特种船M丙型'],[120,'第百一号型'],[49,'明石型'],[123,'改敷岛型'],
  [50,'大鲸型'],[100,'迅鲸型'],[126,'改冰川丸型'],[56,'香取型'],[60,'改风早型'],[111,'宗谷型'],
  [115,'特2TL型'],[130,'大泊型'],[132,'特1TL型'],[136,'野埼型']
 ])
 const className=m=>shipClasses.get(m?.classId)||(m?.classId?'舰型 #'+m.classId:'未分类')
 const classOrder=[...shipClasses.keys()]
 const classRank=m=>classOrder.includes(m.classId)?classOrder.indexOf(m.classId):classOrder.length+(m.classId||0)
 const pinyin=db.meta?.pinyin||(typeof module!=='undefined'?require('./pinyin.json'):{})
 const plain=t=>norm(t).normalize('NFD').replace(/u\u0308/g,'v').replace(/[\u0300-\u036f']/g,'')
 for(const kind of ['ships','gear'])index[kind]=Object.values(db[kind]).map(m=>{
  const short=kind==='ships'?tags[m.typeId]||'':''
  const alias=Object.keys(aliases).filter(a=>m.name.includes(a)).map(a=>aliases[a]).join(' ')
  const readings=[m.zh||m.name,...alias.split(' ')].flatMap(name=>pinyin[name]||[]).map(norm)
  return [m,norm([m.name,m.zh,m.reading,m.type,short,alias,kind==='ships'?className(m):''].join(' ')),short.split(' ')[0].toLowerCase(),readings]
 })
 function get(kind,id){return db[kind]?.[id]}
 // A return to the origin makes every other visited form mutually convertible.
 const previous=new Map(),convertible=new Set()
 for(const origin of Object.values(db.ships)){
  if(!origin.copies?.length)continue
  const seen=new Set()
  let next=origin.next
  while(db.ships[next]&&!seen.has(next)){
   seen.add(next)
   next=db.ships[next].next
  }
  if(seen.delete(origin.id))convertible.add(origin.id)
  for(const id of seen){
   if(!previous.has(id))previous.set(id,[])
   previous.get(id).push(...origin.copies)
  }
 }
 for(const ids of previous.values())ids.sort((a,b)=>db.units[b].level-db.units[a].level||a-b)
 function shipStock(id){
  const m=db.ships[id],prior=previous.get(id)||[]
  const best=db.units?.[prior[0]],current=m.maxLevel||0
  const mutual=prior.filter(k=>convertible.has(db.units[k].master))
  return {prior,mutual,priorCount:prior.length,highestLevel:Math.max(current,best?.level||0),
   priorLeader:best?.level>current?best.id:null}
 }
 function value(m,k){
  if(k==='shipCount')return m.count+shipStock(m.id).priorCount
  if(k==='priorCount'||k==='highestLevel')return shipStock(m.id)[k]
  if(k==='夜战')return (value(m,'火力')||0)+(value(m,'雷装')||0)
  const v=m.stats[k]??m[k]
  return Array.isArray(v)?v[1]:v
 }
 function search(kind,{q='',type,types,classId,capabilities=[],filter,sort='no',desc=false,final=false}={}){
  const terms=q.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const phonetic=new Map(terms.map(t=>[t,plain(t)]))
  const rows=index[kind].filter(([m,text,tag,readings])=>{
   if(type&&m.type!==type)return false
   if(capabilities.length&&(kind!=='ships'||!capabilities.every(k=>train.capabilities(m.id).tags.includes(k))))return false
   if(types?.length&&!types.includes(m.typeId))return false
   if(classId!=null&&(kind!=='ships'||(m.classId||0)!==classId))return false
   if(filter==='prior'&&!previous.has(m.id))return false
   if(filter==='bonus'&&!m.bonuses?.length||filter==='fit'&&!mechanics.hasFit(m.id))return false
   if(filter==='conflict'&&!m.verification?.conflict||filter==='singleSource'&&m.verification?.confirmed) return false
   if(filter==='develop'&&!m.develop||filter==='quest'&&!m.quests?.length||filter==='upgrade'&&!m.routes?.length||filter==='gift'&&!m.grants?.some(x=>x.remodel))return false
   if(final&&kind==='ships'&&m.next){
    let id=m.next
    const seen=new Set()
    while(id&&id!==m.id&&!seen.has(id)){seen.add(id);id=db.ships[id]?.next}
    if(id!==m.id)return false
   }
   if(filter==='owned'&&!m.count||filter==='missing'&&m.count||filter==='duplicates'&&(m.total??m.count)<2||filter==='free'&&!m.free||filter==='locked'&&!m.locked)return false
   return terms.every(t=>t.startsWith('#')?m.id===Number(t.slice(1)):t.startsWith('@')?m.copies.includes(Number(t.slice(1))):/^\d+$/.test(t)&&m.no===Number(t)?true:kind==='ships'&&/^[a-z]{2,3}$/.test(t)&&Object.values(tags).some(x=>x.split(' ')[0].toLowerCase()===t)?tag===t:text.includes(norm(t))||(phonetic.get(t).length>=2&&readings.some(r=>r.includes(phonetic.get(t)))))
  }).map(x=>x[0])
  return rows.sort((a,b)=>{
   if(sort==='shipClass'||sort==='ddClass')return classRank(a)-classRank(b)||a.no-b.no||a.id-b.id
   const rank=sort==='航速'?['陆基','低速','高速','高速+','最速']:sort==='射程'?['无','短','中','长','超长','超长+']:null
   const x=rank?rank.indexOf(value(a,sort)):value(a,sort),y=rank?rank.indexOf(value(b,sort)):value(b,sort)
   if(x==null||y==null)return Number(x==null)-Number(y==null)
   return (desc?-1:1)*(typeof x==='number'?x-y:String(x).localeCompare(String(y)))||a.id-b.id
  })
 }
 function finalRemodelLevel(id){
  const path=[],seen=new Map()
  let m=db.ships[id]
  while(m?.next&&db.ships[m.next]){
   if(seen.has(m.id)){
    path.length=seen.get(m.id)
    break
   }
   seen.set(m.id,path.length)
   path.push(Number(m.level)||0)
   m=db.ships[m.next]
  }
  return Math.max(0,...path)
 }
 const shipRanks=new Map()
 const rankGroup=ship=>ship.typeId===8?9:ship.typeId
 function shipRank(m,key,final=true){
  if(!['火力','雷装','夜战','对空','对潜','耐久','回避','索敌','装甲','搭载','运','燃料','弹药'].includes(key))return 0
  if(!shipRanks.has(final)){
   const groups=new Map()
   for(const ship of search('ships',{final})){
    const groupId=rankGroup(ship)
    if(!groups.has(groupId))groups.set(groupId,{ships:new Set(),top:new Map()})
    groups.get(groupId).ships.add(ship)
   }
   shipRanks.set(final,groups)
  }
  const group=shipRanks.get(final).get(rankGroup(m))
  if(!group?.ships.has(m))return 0
  if(!group.top.has(key)){
   const low=key==='燃料'||key==='弹药'
   const scores=new Set([...group.ships].map(s=>value(s,key)).filter(n=>Number.isFinite(n)&&n>0))
   group.top.set(key,[...scores].sort((a,b)=>low?a-b:b-a).slice(0,2))
  }
  return group.top.get(key).indexOf(value(m,key))+1
 }
 function owner(id){
  const o=db.items[id]?.owner
  if(!o)return null
  if(o.base)return {...o,name:'基地航空队 '+o.base}
  const u=db.units[o.unit]
  return {...o,master:u.master,name:db.ships[u.master].name,level:u.level,fleet:u.fleet}
 }
 function detail(kind,id){
  const m=get(kind,id)
  if(!m)return null
  return {...m,...(kind==='ships'?shipStock(id):{}),instances:m.copies.map(k=>kind==='ships'?db.units[k]:{...db.items[k],owner:owner(k)}),chain:kind==='ships'?db.families[m.family].map(k=>db.ships[k]):undefined}
 }
 function initial(id){
  return db.ships[id]?.initial?.map((v,j)=>v?{...v,slot:j+1,name:db.gear[v.item]?.name}:null)??null
 }
 function sources(id){
  const m=db.gear[id]
  if(!m)return null
  const byShip=x=>({...x,name:db.ships[x.ship]?.name,owned:db.ships[x.ship]?.count})
  return {verification:m.verification,develop:m.develop,development:m.development,regular:m.regular||[],history:m.history||[],quests:m.quests||[],initial:(m.grants||[]).filter(x=>!x.remodel).map(byShip),
   remodel:(m.grants||[]).filter(x=>x.remodel).map(byShip),upgrades:(m.from||[]).map(x=>({...x,name:db.gear[x.item].name,recipe:db.gear[x.item].routes[x.branch]}))}
 }
 function tree(id,direction='next',depth=12,seen=[]){
  const m=db.gear[id]
  if(!m)return null
  const node={id:m.id,name:m.name,count:m.count,branches:[]}
  if(seen.includes(m.id))return {...node,cycle:true}
  if(depth<=0)return node
  const back=direction==='from'
  const edges=back?m.from||[]:(m.routes||[]).map((r,branch)=>({item:r.target,branch})).filter(x=>x.item)
  for(const {item,branch} of edges){
   const recipe=(back?db.gear[item]:m).routes[branch]
   const child=tree(item,direction,depth-1,[...seen,m.id])
   if(child)node.branches.push({branch,recipe,child})
  }
  return node
 }
 // Walk only forward from the actual instance. Never count its current loadout again.
 function farms({unit,q='',includeLead=false,includeSingle=false}={}){
  const rows=[]
  const matches=kind=>new Set(search(kind,{q}).map(m=>m.id))
  const ships=q?matches('ships'):null,gear=q?matches('gear'):null
  for(const family of Object.values(db.families)){
   const copies=family.flatMap(id=>db.ships[id].copies.map(k=>db.units[k])).sort((a,b)=>b.level-a.level||a.id-b.id)
   if(!copies.length||copies.length<2&&!includeSingle)continue
   for(const u of copies){
    if(unit&&u.id!==Number(unit)||!includeLead&&!unit&&u===copies[0])continue
    const base=db.ships[u.master],seen=new Set([base.id]),steps=[],total={},gifts=new Map()
    let m=base,level=0,known=true,priorXP=0
    while(m.next&&db.ships[m.next]&&!seen.has(m.next)){
     const n=db.ships[m.next],cost={}
     seen.add(n.id)
     for(const [key,num] of Object.entries(m.cost||{}))if(num>0){
      cost[key]=num;total[key]=(total[key]||0)+num
     }
     level=Math.max(level,m.level||0)
     const items=(n.initial||[]).filter(Boolean)
     for(const x of items){
      const g=db.gear[x.item],key=x.item+'-'+(x.star||0)
      if(!g)continue
      if(!gifts.has(key)){
       const spare=g.copies.filter(i=>{const a=db.items[i];return a&&!a.owner&&!a.locked&&!a.stars&&!a.skill}).length
       gifts.set(key,{item:g.id,name:g.name,star:x.star||0,count:0,owned:g.count,free:g.free,locked:g.locked,spare,develop:g.develop,uses:new Set((g.usedBy||[]).map(y=>y.item)).size})
      }
      gifts.get(key).count++
     }
     const reward=[...gifts.values()].map(x=>({...x}))
     known=known&&m.costKnown===true&&m.level>0
     const required=db.meta.xp?.[level]
     const remainingXP=u.level>=level?0:Number.isFinite(required)&&Number.isFinite(u.exp)&&required>u.exp?required-u.exp:null
     const extraXP=remainingXP==null||priorXP==null?null:remainingXP-priorXP
     priorXP=remainingXP
     const materials=Object.entries(total).map(([name,need])=>{
      const have=db.meta.stock?.[name]??null
      return {name,need,have,short:have==null?null:Math.max(0,need-have)}
     })
     const missing=materials.filter(x=>x.short>0)
     const blockers=[]
     if(u.level<level)blockers.push('等级不足')
     if(missing.length)blockers.push('材料不足')
     if(!known||materials.some(x=>x.have==null))blockers.push('消耗待核')
     if(u.repair)blockers.push('入渠中')
     if(u.mission)blockers.push('远征中')
     if(steps.length)blockers.push('需先改前置')
     const incremental=reward.map(g=>({...g,count:items.filter(x=>x.item===g.item&&(x.star||0)===g.star).length})).filter(g=>g.count)
     steps.push({from:m.id,remainingXP,extraXP,materials,missing,blockers,canRemodel:!blockers.length,incremental,target:n.id,name:n.name,level,remaining:Math.max(0,level-u.level),cost,total:{...total},items,reward,unknown:!n.initial,
      special:Object.keys(total).filter(k=>!['钢材','弹药','开发资材','高速建造材'].includes(k))})
     m=n
    }
    const direct=q.trim().startsWith('@')
    if(direct&&q.trim()!=='@'+u.id)continue
    if(q&&!direct&&!ships.has(base.id)){
     let matched=false
     for(const t of steps){
      matched=matched||ships.has(t.target)||t.items.some(x=>gear.has(x.item))
      t.matches=matched
     }
     if(!matched)continue
    }
    rows.push({unit:u.id,locked:u.locked,exp:u.exp,tree:remodelTree(u.master),master:u.master,name:base.name,level:u.level,lead:copies[0].id,copies:copies.length,cycle:seen.has(m.next),steps})
   }
  }
  return rows
 }
 function remodelTree(id){
  const m=db.ships[id]
  if(!m)return []
  const family=db.families[m.family].map(i=>db.ships[i])
  const targets=new Set(family.map(x=>x.next)),seen=new Set(),paths=[]
  // Start with unconverted ships. A closed cycle such as Soya has no root.
  for(const start of [...family.filter(x=>!targets.has(x.id)),...family]){
   if(seen.has(start.id))continue
   const path=[]
   for(let x=start;x&&!seen.has(x.id)&&x.family===m.family;x=db.ships[x.next]){
    seen.add(x.id)
    path.push({id:x.id,next:x.next,level:x.level,cost:x.cost,returnsTo:seen.has(x.next)?x.next:null})
   }
   paths.push(path)
  }
  return paths
 }
 function farmRoutes({filter='',excludeDevelopable=false,...options}={}){
  const results=[]
  for(const r of farms({...options,includeLead:options.includeLead||filter==='lead'})){
   if(excludeDevelopable)for(const step of r.steps){
    step.reward=step.reward.filter(g=>g.develop!==true)
    step.incremental=step.incremental.filter(g=>g.develop!==true)
   }
   const targets=r.steps.filter(t=>t.items.length)
   for(const t of targets.length?targets:[null]){
    if(t?.matches===false||excludeDevelopable&&filter!=='none'&&!t?.incremental.length)continue
    const gifts=t?.reward||[]
    if(!({'':true,lead:true,gift:!!t,ready:t?.remaining===0,now:t?.canRemodel,short:t?.missing.length,
     locked:r.locked,unlocked:!r.locked,material:gifts.some(g=>g.uses),unavailable:gifts.some(g=>g.develop===false),
     rare:gifts.some(g=>g.develop===false&&g.owned<=1),missing:gifts.some(g=>!g.owned),
     cheap:t&&!t.special.length&&!t.blockers.includes('消耗待核'),none:!t})[filter])continue
    results.push({r,t})
   }
  }
  return results
 }
 // Match only the step which delivers the item, never every later cumulative reward.
 function reverseFarm(id,{includeLead=true,minStar=0}={}){
  const m=db.gear[id]
  if(!m)return null
  const routes=[]
  for(const r of farms({includeLead,includeSingle:includeLead})){
   for(const t of r.steps){
    const added=t.incremental.filter(g=>g.item===m.id&&g.star>=minStar)
    if(!added.length)continue
    const u=db.units[r.unit]
    routes.push({unit:r.unit,master:r.master,name:r.name,level:r.level,locked:r.locked,lead:r.unit===r.lead,single:r.copies===1,
     fleet:u.fleet,mission:u.mission,repair:u.repair,target:t.target,targetName:t.name,required:t.level,
     remainingXP:t.remainingXP,remaining:t.remaining,extraXP:t.extraXP,added:added.map(g=>({star:g.star,count:g.count})),
     quantity:added.reduce((a,g)=>a+g.count,0),cumulative:t.reward.filter(g=>g.item===m.id&&g.star>=minStar).reduce((a,g)=>a+g.count,0),
     materials:t.materials,missing:t.missing,special:t.special,canRemodel:t.canRemodel,blockers:t.blockers})
   }
  }
  routes.sort((a,b)=>Number(a.lead)-Number(b.lead)||Number(b.canRemodel)-Number(a.canRemodel)||
   Number(!!a.missing.length)-Number(!!b.missing.length)||a.special.length-b.special.length||
   (a.remainingXP??Infinity)-(b.remainingXP??Infinity)||a.unit-b.unit)
  const donors=(m.grants||[]).filter(x=>x.remodel&&x.star>=minStar).map(g=>({ ...g,name:db.ships[g.ship].name,
   before:Object.values(db.ships).filter(s=>s.next===g.ship).map(s=>({id:s.id,name:s.name,level:s.level,cost:s.cost}))}))
  return {id:m.id,name:m.name,count:m.count,free:m.free,verification:m.verification,donors,routes}
 }
 // Per-copy combat terms, before fleet multipliers and rounding.
 // https://wikiwiki.jp/kancolle/改修工廠
 function improvementEffects(id,n){
  const m=db.gear[id],out={}
  if(!m||!Number.isInteger(n)||n<1||n>10)return out
  const t=m.typeId,r=Math.sqrt(n),a=m.stats||{}
  const add=(key,value,scope)=>{out[key]={value,scope}}
  const gun=(v,night=v)=>{add('火力',v,'昼间炮击');add('夜战',night,'通常夜战攻击力')}
  if([1,2,3].includes(t))gun(t===3||m.name.includes('SHS改良弾')?1.5*r:r,r)
  if([18,19,24,29,36,46].includes(t))gun(r)
  if(t===32){add('雷装',.2*n,'雷击战攻击力');add('夜战',.2*n,'通常夜战攻击力')}
  if(t===4){
   if([11,134].includes(id))gun(r)
   else if([10,66,220,275].includes(id)||m.name==='10cm連装高角砲群 集中配備')gun(.2*n)
   else if(['15.5cm三連装副砲','15.5cm三連装副砲改','15.2cm三連装砲'].includes(m.name))gun(.3*n)
  }
  if([1,2,3,4,19,29,36].includes(t))add('命中',r,'昼炮命中补正估算，未计疲劳')
  if(t===5||t===21)add('雷装',1.2*r,'雷击战攻击力')
  if(t===5||t===22)add('夜战',r,'通常夜战攻击力')
  if(t===21)add('火力',r,'昼间炮击')
  if(t===14||t===40||t===15){
   if(t!==15||/投射機|迫撃砲/.test(m.name))add('火力',.75*r,'昼间炮击')
   add('对潜',r,'对潜攻击力，不计入先制对潜门槛')
  }
  if([6,45,48].includes(t))add('对空',.2*n,'制空计算用对空')
  const fighterBomber=t===7&&/爆戦|零式艦戦(62|63|64)型/.test(m.name)
  if(fighterBomber)add('对空',.25*n,'爆战制空计算用对空')
  else if([7,8,11].includes(t)){
   add(t===8?'雷装':'爆装',.2*n,'航空战攻击计算')
   if(t!==11)add('火力',.2*n,'空母炮击战攻击力')
  }
  if([9,10,11,41].includes(t))add('索敌',(t===11?1.15:1.2)*r,'分歧索敌，未乘机种系数')
  if([12,13].includes(t)){
   add('索敌',(t===12?1.25:1.4)*r,'分歧索敌，未乘电探系数')
   add('命中',(a.命中>=3?1.7:1)*r,'昼炮命中补正估算，未计疲劳')
  }
  if(m.icon===16||t===36)add('对空',(a.对空>=8&&t!==36?3:2)*r,'加权对空，非制空')
  if(t===27||t===28)add('装甲',(t===27 ? .2 : .3)*n,'装甲补正')
  return out
 }
 function starStock(id){
  const stars=db.gear[id].copies.map(k=>db.items[k]?.stars??0).sort((a,b)=>b-a)
  const starCounts=[]
  for(const n of stars){
   const last=starCounts[starCounts.length-1]
   if(last?.stars===n)last.count++
   else starCounts.push({stars:n,count:1})
  }
  return {stars,starCounts,highest:stars[0]??null}
 }
 const atPosition=n=>{
  const unit=Object.values(db.units||{}).find(u=>u.fleet===1&&u.position===n)
  const ship=db.ships[unit?.master]
  return ship?{...ship,unit:unit.id,available:!unit.repair&&!unit.mission}:null
 }
 const flagship=atPosition(1),assistant=atPosition(2)
 const akashi=!!flagship?.available&&/^明石(改)?$/.test(flagship.name)
 function developmentMatch(row,m=flagship){
  if(!m||m.available===false)return false
  const {name:n,typeId:t}=m
  if(row.restriction)return row.restriction.includes('Abruzzi')?/Abruzzi|Garibaldi/.test(n):norm(n.replace(/改$/,''))===norm(row.restriction)
  const category=[5,8,9,19].includes(t)?'炮战系':[6,7,10,11,16,18].includes(t)?'空母系':
   [1,2,3,4,21,22].includes(t)&&m.id!==699?'水雷系':[13,14,20].includes(t)?'潜水系':''
  const special={
   '秋月级':m.classId===54,'意大利战舰':/^(Italia|Roma|Littorio)/.test(n),'金刚级':/^(金剛|比叡|榛名|霧島)/.test(n),
   '海防舰':t===1,'潜水舰':[13,14].includes(t),'潜水母舰':t===20,'德国驱逐':/^Z[13](?!\d)/.test(n),
   '陆军水上舰':/^(あきつ丸|神州丸|山汐丸|熊野丸)/.test(n)||m.id===699,
   '秋津丸':/^あきつ丸/.test(n),'宗谷':m.id===699,'大和型':/^(大和|武蔵)/.test(n)&&n!=='大和改二重',
   'Zara级等':/^(Zara|Pola)/.test(n),'伊势改':/^伊勢改/.test(n),'日向改以上':/^日向改/.test(n),
   '皇家方舟':/^Ark Royal/.test(n),'列克星敦':/^Lexington/.test(n),'比睿改二':/^比叡改二/.test(n),
   '黎塞留':/^Richelieu/.test(n),'让巴尔':/^Jean Bart/.test(n),'纳尔逊':/^Nelson/.test(n),
   '意大利轻巡':/Abruzzi|Garibaldi/.test(n),'法国轻巡':/^Gloire/.test(n),'内华达':/^Nevada/.test(n),
   '北安普顿':/^Northampton/.test(n),'休斯顿':/^Houston/.test(n),'明尼阿波利斯':/^Minneapolis/.test(n),'塔斯卡卢萨':/^Tuscaloosa/.test(n)
  }
  return row.secretary.replace(/（[^）]*）/g,'').split(/[、/]/).some(token=>{
   if(Object.hasOwn(special,token))return special[token]
   if(token===category&&category)return true
   return [n,m.zh].some(name=>name&&(norm(name)===norm(token)||norm(name.replace(/改(二|三)?$/,''))===norm(token)))
  })
 }
 function helperMatch(label){
  if(!akashi)return false
  if(label==='-')return true
  if(!assistant?.available)return false
  const name=norm(assistant.name)
  if(assistant.name==='宗谷'&&label.includes('特務艦'))return assistant.id===699
  return label.split('、').some(part=>{
   const base=norm(part.split(/[（(]/)[0])
   return base&&(base===name||base+'改'===name&&!part.includes('改以降は不可'))
  })
 }
 const secretaryContext={flagship:flagship?.name,assistant:assistant?.name,akashi}
 function screwBudget(routes,stars,goal,missing,day){
  const plans=routes.filter(r=>day<0||r.days.some(([mask])=>mask[day]==='1')).map(r=>{
   const cap=r.cost?.[0]?.[0]?.includes('～★4')?4:10
   const steps=Array(cap).fill(null)
   for(const [stage,,raw] of r.cost||[]){
    const from=stage.startsWith('初期')?0:Number(stage.slice(1))
    if(!Number.isInteger(from)||from>=cap)continue
    const pair=String(raw).replace(/%%.*?%%/g,'').replace(/^、/,'').match(/^(\d+)\/(\d+)$/)
    steps.fill(pair?[+pair[1],+pair[2]]:null,from)
   }
   const end=goal?.stars??cap
   const starts=stars.filter(n=>n<end)
   const next=goal&&!missing?null:starts[0]??(goal||!stars.length?0:null)
   const pieces=goal?starts.slice(0,missing):[0],extra=goal?missing-pieces.length:0
   const sum=from=>{
    if(from>=end)return [0,0]
    if(end>cap||steps.slice(from,end).includes(null))return null
    return steps.slice(from,end).reduce(([a,b],[x,y])=>[a+x,b+y],[0,0])
   }
   const total=[0,0]
   let known=true
   for(const n of new Set(pieces.concat(extra?[0]:[]))){
    const count=pieces.filter(x=>x===n).length+(n===0?extra:0),pair=sum(n)
    if(!pair){known=false;break}
    for(let i=0;i<2;i++)total[i]+=pair[i]*count
   }
   return {next,end,extra,once:next==null?null:steps[next]??null,total:known?total:null,
    levels:Object.fromEntries([...new Set(stars)].map(n=>[n,{once:n<end?steps[n]:null,total:sum(n)}]))}
  })
  const unique=[...new Map(plans.map(p=>[JSON.stringify(p),p])).values()]
  if(unique.length<2)return unique[0]
  const merge=parts=>{
   const result={}
   for(const k of ['once','total']){
    const pairs=parts.map(p=>p[k])
    result[k]=pairs.every(Boolean)?[0,1].map(i=>{
     const values=pairs.map(pair=>pair[i])
     return Math.min(...values)===Math.max(...values)?values[0]:Math.min(...values)+'–'+Math.max(...values)
    }):null
   }
   return result
  }
  return {...plans[0],...merge(unique),levels:Object.fromEntries([...new Set(stars)].map(n=>[n,merge(unique.map(p=>p.levels[n]))]))}
 }
 function improvements({day=-1,goals={},scope='',sort='no',desc=false,...filters}={}){
  if(!Number.isInteger(day)||day< -1||day>6)throw RangeError('星期应为 0（日）到 6（六），-1 表示全部')
  const rows=[]
  for(const m of search('gear',filters)){
   if(!m.routes?.length)continue
   const days=m.routes.flatMap(r=>r.days)
   const helpers=[...new Set(days.filter(([mask])=>day<0||mask[day]==='1').map(([,ship])=>ship))]
   if(day>=0&&!helpers.length)continue
   const g=goals[m.id]
   const goal=g&&Number.isInteger(g.stars)&&g.stars>=1&&g.stars<=10&&Number.isSafeInteger(g.count)&&g.count>0?g:null
   const {stars,starCounts,highest}=starStock(m.id)
   const achieved=goal?stars.filter(n=>n>=goal.stars).length:0
   const missing=goal?Math.max(0,goal.count-achieved):0
   if(scope==='pending'&&!missing||scope==='goals'&&!goal||scope==='done'&&(!goal||missing))continue
   const budget=screwBudget(m.routes,stars,goal,missing,day)
   const matchDay=day<0?new Date(Date.now()+32400000).getUTCDay():day
   const matchingHelpers=[...new Set(days.filter(([mask,name])=>mask[matchDay]==='1'&&helperMatch(name)).map(d=>d[1]))]
   rows.push({id:m.id,name:m.name,no:m.no,type:m.type,count:m.count,highest,stars,starCounts,goal,achieved,missing,
    secretaryMatch:matchingHelpers.length>0,matchingHelpers,budget,onceScrews:budget?.once?parseInt(budget.once[0],10):null,totalScrews:budget?.total?parseInt(budget.total[0],10):null,
    pending:missing>0,helpers,week:Array.from({length:7},(_,i)=>days.some(([mask])=>mask[i]==='1'))})
  }
  return rows.sort((a,b)=>Number(b.pending)-Number(a.pending)||Number(a[sort]==null)-Number(b[sort]==null)||
   (typeof a[sort]==='string'?a[sort].localeCompare(b[sort]):a[sort]-b[sort])*(desc?-1:1)||a.no-b.no)
 }
 let devCache
 function developments({secretary='',recipe='',q='',sort='no',desc=false,targets=[],...filters}={}){
  if(!devCache){
   devCache=[]
   for(const m of search('gear',{filter:'develop'})){
    const spare=m.copies.filter(id=>{const i=db.items[id];return i&&!i.owner&&!i.locked&&!i.stars}).length
    for(const raw of (m.development||'').split(' · ')){
     const parts=raw.match(/^(.*?)(\d+\/\d+\/\d+\/\d+)(.*)$/)
     const key=parts?.[2]||'',resources=key?key.split('/').map(Number):[]
     const note=parts?.[3]||(!parts?raw:'')
     const rate=note.match(/^（出货率\s*([\d.]+)%）$/)
     devCache.push({id:m.id,name:m.name,no:m.no,type:m.type,count:m.count,spare,
      secretary:parts?.[1].trim()||m.verification?.secretary||'未注明',restriction:m.verification?.secretary||'',
      recipe:key,resources,fuel:resources[0],ammo:resources[1],steel:resources[2],bauxite:resources[3],note,rate:rate?Number(rate[1]):null,raw})
    }
   }
  }
  const ids=new Set(search('gear',filters).map(m=>m.id))
  const names=q.split(/[+＋]/).map(x=>x.trim()).filter(Boolean)
  const bundles=names.length>1?names.map(name=>new Set(search('gear',{q:name}).map(m=>m.id))):[]
  if(bundles.length)q=''
  const terms=q.trim().split(/\s+/).filter(Boolean).map(t=>[norm(t),new Set(search('gear',{q:t}).map(m=>m.id))])
  const groups=new Map()
  for(const r of devCache){
   const tag=r.secretary+'|'+r.restriction+'|'+r.recipe
   if(!groups.has(tag))groups.set(tag,[])
   groups.get(tag).push(r)
  }
  const rows=[]
  for(const group of groups.values()){
   const first=group[0]
   const peers=first.recipe&&first.secretary!=='未注明'?group:[]
   if(!bundles.every(set=>peers.some(r=>set.has(r.id))))continue
   if(targets.length&&!targets.every(id=>peers.some(r=>r.id===id)))continue
   for(const r of group){
    if(!ids.has(r.id)||recipe&&r.recipe!==recipe||secretary&&!norm(r.secretary+' '+r.restriction).includes(norm(secretary)))continue
    if(!terms.every(([t,set])=>set.has(r.id)||norm(r.secretary+' '+r.restriction+' '+r.recipe).includes(t)))continue
    rows.push({...r,secretaryMatch:developmentMatch(r),others:[...new Set(peers.map(x=>x.id))].filter(id=>id!==r.id)})
   }
  }
  return rows.sort((a,b)=>Number(a[sort]==null)-Number(b[sort]==null)||
   (typeof a[sort]==='string'?a[sort].localeCompare(b[sort],'zh',{numeric:true}):a[sort]-b[sort])*(desc?-1:1)||a.no-b.no)
 }
 // One draw gives at most one item. Solve E(s) after moving self-loops to the left.
 function expectedDraws(hits){
  if(!hits.length||hits.some(h=>!(h.rate>0))||hits.reduce((n,h)=>n+h.rate,0)>100.000001)return null
  if(hits.length===1)return 100*hits[0].missing/hits[0].rate
  const size=hits.reduce((n,h)=>n*(h.missing+1),1)
  if(size>60000)return null
  const dp=new Float64Array(size)
  for(let i=1;i<size;i++){
   let stride=1,sum=100,rate=0
   for(const h of hits){
    if(Math.floor(i/stride)%(h.missing+1)){rate+=h.rate;sum+=h.rate*dp[i-stride]}
    stride*=h.missing+1
   }
   dp[i]=sum/rate
  }
  return dp[size-1]
 }
 function developmentPlan(goals={}){
  const progress={},groups=new Map(),wanted=new Map(),candidates=new Map()
  const rows=developments(),byId=new Map(rows.map(r=>[r.id,r]))
  for(const r of byId.values()){
   const goal=goals[r.id],count=goal?.count
   if(!Number.isInteger(count)||count<1||count>999)continue
   const basis=goal.basis==='owned'?'owned':'spare'
   const members=[...new Set([r.id,...(Array.isArray(goal.pool)?goal.pool:[])])].map(id=>byId.get(id)).filter(Boolean)
   const have=members.reduce((n,m)=>n+(basis==='owned'?m.count:m.spare),0)
   const x=progress[r.id]={id:r.id,name:members.map(m=>m.name).join(' / '),basis,count,have,missing:Math.max(0,count-have)}
   if(x.missing)for(const m of members){
    if(!wanted.has(m.id))wanted.set(m.id,[])
    wanted.get(m.id).push(x)
   }
  }
  for(const r of rows){
   if(!r.recipe||r.secretary==='未注明'||!wanted.has(r.id))continue
   const key=JSON.stringify([r.secretary,r.restriction,r.recipe])
   if(!groups.has(key))groups.set(key,{key,secretary:r.secretary,restriction:r.restriction,recipe:r.recipe,resources:r.resources,cost:r.resources.reduce((a,b)=>a+b,0),current:r.secretaryMatch,hits:[]})
   for(const x of wanted.get(r.id)){
    const hits=groups.get(key).hits
    let hit=hits.find(h=>h.id===x.id)
    if(!hit){hit={...x,rate:0,raw:r.raw,outputs:[]};hits.push(hit)}
    if(hit.outputs.includes(r.id))continue
    hit.outputs.push(r.id)
    hit.rate=hit.rate==null||!r.rate?null:+(hit.rate+r.rate).toFixed(4)
   }
  }
  const plans=[...groups.values()],available=new Set()
  for(const p of plans){
   const key=JSON.stringify([p.secretary,p.restriction])
   if(!candidates.has(key))candidates.set(key,Object.values(db.units).filter(u=>{
    const m=db.ships[u.master]
    return m&&!u.repair&&!u.mission&&u.locked&&u.hp>0&&developmentMatch(p,m)
   }).sort((a,b)=>Number(b.id===flagship?.unit)-Number(a.id===flagship?.unit)||Number(b.fleet===1)-Number(a.fleet===1)||Number(!!a.fleet)-Number(!!b.fleet)||b.level-a.level)
    .map(u=>({unit:u.id,name:db.ships[u.master].name,level:u.level,fleet:u.fleet})))
   p.candidates=candidates.get(key)
   p.coverage=p.hits.length
   const ids=p.hits.flatMap(h=>h.outputs)
   const overlap=new Set(ids).size!==ids.length
   for(const h of p.hits){
    h.attempts=h.rate?100*h.missing/h.rate:null
    h.unitCost=h.rate?100*p.cost/h.rate:null
    if(p.current)available.add(h.id)
   }
   p.knownRate=!overlap&&p.hits.every(h=>h.rate>0)?Number(p.hits.reduce((n,h)=>n+h.rate,0).toFixed(4)):null
   p.attempts=overlap?null:expectedDraws(p.hits)
   p.expected=p.attempts==null?null:p.resources.map(n=>Math.ceil(n*p.attempts))
   p.totalCost=p.attempts==null?null:p.cost*p.attempts
   p.unitCost=p.totalCost==null?null:p.totalCost/p.hits.reduce((n,h)=>n+h.missing,0)
  }
  plans.sort((a,b)=>Number(!a.current&&!a.candidates.length)-Number(!b.current&&!b.candidates.length)||
   Number(a.unitCost==null)-Number(b.unitCost==null)||(a.unitCost-b.unitCost)||b.coverage-a.coverage||Number(b.current)-Number(a.current)||a.cost-b.cost)
  const values=Object.values(progress)
  return {progress,plans,pending:values.filter(x=>x.missing).length,missing:values.reduce((n,x)=>n+x.missing,0),currentCoverage:available.size}
 }
 function shop({q='',type='',scope='',sort='no',desc=false}={}){
  const words=q.trim().split(/\s+/).map(norm)
  return (db.meta.shop||[]).filter(p=>{
   if(type&&type!==p.type)return false
   if(scope==='priced'&&p.yen==null||scope==='unpriced'&&p.yen!=null||scope==='owned'&&!(p.owned>0))return false
   if(/^#\d+$/.test(q.trim()))return p.item===Number(q.trim().slice(1))
   const text=norm([p.name,p.jp,p.alias,p.note,p.type,p.yen,...p.parts.flatMap(x=>[x.name,x.jp])].join(' '))
   return words.every(w=>text.includes(w))
  }).sort((a,b)=>Number(a[sort]==null)-Number(b[sort]==null)||
   (typeof a[sort]==='string'?a[sort].localeCompare(b[sort],'zh'):a[sort]-b[sort])*(desc?-1:1)||a.no-b.no)
 }
 let questIndex
 function questMap(){
  if(!questIndex){
   const st=db.meta?.questState||{}
   questIndex=new Map([...(db.meta?.questCatalog||[]),...(st.extra||[])].map(r=>[r.id,{...r,status:'未确认',...st.live?.[r.id]}]))
  }
  return questIndex
 }
 function quests({q='',period='',type='',scope='',month=0,sort='period',desc=false}={}){
  const text=String(q).trim(),id=text.match(/^#?(\d+)$/),key=norm(text)
  const periods=['日常','周常','月常','季常','年常','单次','限时','待核']
  const order=x=>periods.indexOf(x.period)*20+(x.month||0)
  return [...questMap().values()].filter(x=>{
   if(period&&period!==x.period||type&&type!==x.type||month&&x.month!==+month)return false
   if(scope==='周期'&&!periods.slice(0,5).includes(x.period)||scope==='已接'&&!['进行中','已达成'].includes(x.status)||scope==='可见'&&x.status==='未确认'||scope==='达成'&&x.status!=='已达成')return false
   if(!text)return true
   if(id)return x.id===+id[1]
   if(/^[A-Za-z]+\d+$/.test(text))return x.code.toLowerCase()===text.toLowerCase()
   if(/^\d+-\d+$/.test(text))return (x.desc+' '+x.note).match(/\d+-\d+/g)?.includes(text)
   return [x.code,x.name,x.jp,x.desc,x.note,x.reward].some(y=>norm(y).includes(key))
  }).sort((a,b)=>{
   const d=sort==='period'?order(a)-order(b):sort==='id'?a.id-b.id:sort==='pre'||sort==='post'?a[sort].length-b[sort].length:String(a[sort]||'').localeCompare(String(b[sort]||''),'zh',{numeric:true})
   return (desc?-d:d)||a.id-b.id
  })
 }
 function questTree(id,direction='pre',depth=3){
  if(!['pre','post'].includes(direction)||!Number.isInteger(depth)||depth<0||depth>10)throw Error('依赖树方向或深度无效')
  const index=questMap(),seen=new Set()
  function visit(k,left,path){
   const r=index.get(k)
   if(!r)return {id:k,missing:true}
   const node={id:k,code:r.code,name:r.name,status:r.status,period:r.period,more:r[direction].length}
   if(path.includes(k))return {...node,cycle:true}
   if(!left)return node
   if(seen.has(k))return {...node,shared:true}
   seen.add(k)
   if(direction==='pre')Object.assign(node,{unknown:r.unknown,known:r.known})
   return {...node,children:r[direction].map(x=>visit(x,left-1,path.concat(k)))}
  }
  return visit(+id,depth,[])
 }
 function expeditions({q='',area,minutes=0,scope='',sort='no',desc=false,hourly=false}={}){
  const key=norm(q).replace(/^#/,'')
  return (db.meta.expeditions||[]).filter(r=>{
   if(area&&r.area!==+area||minutes&&r.minutes>minutes)return false
   if(scope==='active'&&!r.fleet||scope==='monthly'&&!r.monthly||scope==='combat'&&!r.risk||scope==='safe'&&r.risk)return false
   if(+scope&&!r.bonus.some(b=>b.id===+scope))return false
   return !key||(/^\d+$/.test(key)?r.id===+key:[r.no,r.name,r.jp,...r.bonus.map(b=>b.name),r.bonus.some(b=>b.id===1)?'桶':'' ].some(x=>norm(x).includes(key)))
  }).map(r=>{
   const values=r.resources.map(n=>hourly?Math.round(n*600/r.minutes)/10:n)
   const [fuel,ammo,steel,bauxite]=values
   return {...r,fuel,ammo,steel,bauxite,sum:Math.round(values.reduce((x,y)=>x+y,0)*10)/10}
  }).sort((a,b)=>{
   const cmp=sort==='no'?a.area-b.area||a.id-b.id:sort==='name'?a.name.localeCompare(b.name,'zh'):a[sort]-b[sort]
   return (desc?-cmp:cmp)||a.id-b.id
  })
 }
 return {quests,questTree,expeditions,shop,secretaryContext,helperMatch,developmentMatch,...train,shipStock,className,finalRemodelLevel,shipRank,developmentPlan,developments,improvements,starStock,improvementEffects,...mechanics,bonuses,shipBonuses,shipBonusGroups,reverseFarm,farmRoutes,remodelTree,shipCode:id=>tags[id]?.split(" ")[0]||"",db,farms,search,detail,owner,get,value,initial,sources,tree}
}
if(typeof module!=='undefined')module.exports=atlasQuery
