'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('path'),fs=require('fs')
const atlas=require('./atlas')
test('任务周期、双向依赖、缓存缺失与进行中状态',()=>{
 const d=atlas.build(fixture())
 d.meta.questState=require('./atlas/quest-state')({info:{quests:{activeQuests:{938:{detail:{api_no:938,api_state:2}}}}}})
 const a=atlas.query(d)
 assert.equal(a.quests({scope:'周期'}).length,143)
 assert.equal(a.quests({period:'年常',month:9}).find(r=>r.id===440).code,'Dy6')
 assert.equal(a.quests({q:'4-5',scope:'已接'})[0].id,938)
 assert.equal(a.quests({q:'Bd1'})[0].status,'未确认')
 assert.equal(a.questTree(411).children[0].id,410)
 const live=require('./atlas/quest-state')({info:{quests:{records:{411:{count:1,required:7,mission_success:{count:2,required:7}}}}}}).live
 assert.equal(live[411].discrepancy,true)
 assert.ok(a.questTree(410,'post').children.some(x=>x.id===411))
 const rows=new Map(a.quests().map(x=>[x.id,x]))
 for(const r of rows.values())for(const id of r.pre)assert.ok(rows.get(id).post.includes(r.id))
 assert.ok(a.questTree(226).children.some(x=>x.id===218))
 assert.throws(()=>a.questTree(201,'bad'))
})
test('远征图鉴按时长、风险、奖励与在途状态查询，小时换算不改基础值',()=>{
 const d=atlas.build(fixture())
 d.meta.expeditions=require('./atlas/expeditions')({info:{fleets:[{api_id:3,api_mission:[1,37,1234]}]}})
 const a=atlas.query(d)
 assert.equal(new Set(a.expeditions().map(r=>r.no)).size,63)
 assert.deepEqual(a.expeditions({scope:'active'}).map(r=>[r.no,r.fleet,r.back]),[['37',3,1234]])
 assert.equal(a.expeditions({q:'东京',minutes:170})[0].id,37)
 assert.equal(a.expeditions({q:'A5',scope:'combat'})[0].monthly,1)
 assert.equal(a.expeditions({q:'02',scope:'1',hourly:true})[0].ammo,200)
 assert.equal(a.expeditions({q:'02'})[0].ammo,100)
 assert.equal(a.expeditions({q:'37',minutes:120}).length,0)
})
test('目标事务、一次迁移与装备双向索引独立于库存刷新',()=>{
 const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'atlas-sql-'))
 try{
  const d=atlas.build(fixture()),g=d.gear[42]
  g.bonuses=[{kind:'通用',stats:{火力:2},ships:[1],unmapped:[]}]
  g.routes=[{target:45,materials:[[[43,2]]]}]
  g.quests=[{no:1015,code:'B202'}]
  atlas.save(d,dir)
  const legacy={training:{1:{level:80}},development:{42:{count:2,basis:'spare',pool:[14]}},farm:{1:{target:2}},improvement:{42:{count:1,stars:10}}}
  atlas.importGoals(legacy,dir)
  assert.deepEqual(atlas.readGoals(dir),legacy)
  atlas.setGoal('farm',1,null,dir)
  assert.equal(atlas.importGoals(legacy,dir),false)
  assert.throws(()=>atlas.writeGoals([['training',1,null],['farm',1,{target:-1}]],dir))
  atlas.save(d,dir)
  const a=atlas.open(dir)
  assert.deepEqual(atlas.goalDelta(legacy,a.readGoals()),[['farm','1',null]])
  assert.equal(a.relations({ship:1}).bonuses[0].stats.火力,2)
  assert.equal(a.relations({gear:45}).from[0].gear_id,42)
  assert.equal(a.relations({gear:43}).usedBy[0].qty,2)
  assert.equal(a.relations({quest:'B202'}).sources[0].gear_id,42)
 }finally{for(const file of require('./atlas/layers').files)fs.rmSync(path.join(dir,file),{force:true});fs.rmdirSync(dir)}
})
test('舰娘加成按用途分组，同效果共享说明，不合并不同搭配或数量条件',()=>{
 const d=atlas.build(fixture()),rule={kind:'通用',stats:{火力:2},ships:[1],combo:[],unmapped:[]}
 for(const [id,extra] of [[42,{}],[43,{limit:-1}],[44,{limit:1}],[45,{combo:['电探']}],[46,{}]]){
  d.gear[id]={...d.gear[42],id,typeId:id===46?13:3,count:id===42?2:0,free:id===42?1:0,bonuses:[{...rule,...extra}]}
 }
 const a=atlas.query(d),groups=a.shipBonusGroups(1)
 assert.deepEqual(groups.map(g=>g.title),['主炮','电探'])
 assert.deepEqual(groups[0].sets.map(set=>set.items.length),[2,1,1])
 assert.equal(a.shipBonusGroups(1,'free')[0].count,1)
 assert.equal(a.shipBonusGroups(2).length,0)
})
test('非卖道具按主数据动态收录，未定价与零库存分开处理',()=>{
 const s=fixture()
 s.const.$useitems={94:{api_id:94,api_name:'新型兵装資材'},110:{api_id:110,api_name:'追加道具'},4:{api_id:4,api_name:'改修資材'}}
 s.info.useitems=[{api_id:94,api_count:10}]
 const a=atlas.live(s)
 assert.equal(a.shop({q:'兵装资材',scope:'owned'})[0].owned,10)
 assert.equal(a.shop({q:'#94'})[0].yen,null)
 assert.equal(a.shop({scope:'unpriced'}).length,2)
 assert.equal(a.shop({q:'#110'})[0].owned,0)
 assert.equal(a.shop({q:'#4'}).length,1)
 assert.equal(a.shop({q:'#94',scope:'priced'}).length,0)
})
test('道具价目表区分整包、单价、装备与道具库存',()=>{
 const s=fixture()
 s.info.resources=[200,200,200,200,0,0,0,93]
 s.info.useitems={54:{api_id:54,api_count:38}}
 const a=atlas.live(s)
 const screw=a.shop({q:'螺丝'})[0]
 assert.deepEqual([screw.yen,screw.qty,screw.unitYen,screw.owned],[700,10,70,93])
 assert.equal(a.shop({q:'间宫'}).find(p=>p.item===54).owned,38)
 assert.equal(a.shop({q:'应急修理要员'})[0].owned,3)
 assert.ok(a.shop({type:'礼包'}).every(p=>p.unitYen===null&&p.owned===null))
 assert.equal(a.shop({sort:'yen',desc:true})[0].yen,1000)
})
test('舰位高亮按第一队顺序、开发分支、改修日和明确的二号舰形态判断',()=>{
 const s=fixture()
 s.info.fleets=[{api_id:1,api_ship:[8,7,-1]}]
 Object.assign(s.const.$ships[3],{api_name:'明石改',api_stype:19})
 Object.assign(s.const.$ships[1],{api_name:'翔鶴改二甲',api_stype:18})
 const db=atlas.build(s)
 Object.assign(db.gear[42],{develop:true,development:'炮战系 10/10/10/10 · 空母系 20/20/20/20',
  routes:[{days:[['0100000','翔鶴改二（翔鶴改二甲は不可）'],['0010000','翔鶴改二甲'],['0001000','-']]}]})
 const a=atlas.query(db)
 assert.deepEqual(a.developments().filter(x=>x.secretaryMatch).map(x=>x.secretary),['炮战系'])
 assert.equal(a.improvements({day:1})[0].secretaryMatch,false)
 assert.equal(a.improvements({day:2})[0].secretaryMatch,true)
 assert.equal(a.improvements({day:3})[0].secretaryMatch,true)
 db.units[8].position=2;db.units[7].position=1
 const b=atlas.query(db)
 assert.equal(b.improvements({day:3})[0].secretaryMatch,false)
 assert.deepEqual(b.developments().filter(x=>x.secretaryMatch).map(x=>x.secretary),['空母系'])
})
test('螺丝预算按阶段和多件库存计费，不计更新，按星期区分路线',()=>{
 const db=atlas.build(fixture()),m=db.gear[42]
 m.routes=[{days:[['1100000','A']],cost:[['初期','','1/2'],['★6','','3/4'],['★9','','5/6'],['★max','','20/30']]}]
 db.items[21].stars=10;db.items[22].stars=6
 const a=atlas.query(db),get=(g,day=-1)=>a.improvements({goals:{42:g},day})[0].budget
 assert.deepEqual(get().total,[20,30])
 assert.deepEqual(get().once,[3,4])
 assert.deepEqual(get().levels[6].total,[14,18])
 assert.deepEqual(get({stars:7,count:4}).total,[21,36])
 assert.deepEqual(get({stars:6,count:2}).total,[0,0])
 m.routes.push({days:[['0010000','B']],cost:[['初期','','2/3']]})
 assert.deepEqual(get().once,['2–3','3–4'])
 assert.deepEqual(get(null,2).once,[2,3])
})
test('培养按实例跟踪，演习按同系去重并跳过入渠、远征',()=>{
 const db=atlas.build(fixture())
 db.meta.xp={80:400000}
 for(const u of Object.values(db.units))Object.assign(u,{locked:true,hp:20,maxHp:20,exp:300000})
 const a=atlas.query(db),goals={7:{level:80},8:{level:80}}
 assert.equal(a.training(goals)[0].remainingXP,100000)
 assert.deepEqual(a.practiceCandidates(goals).map(x=>x.unit),[7])
 db.units[7].repair=true
 assert.deepEqual(a.practiceCandidates(goals).map(x=>x.unit),[8])
 db.units[8].mission=true
 assert.equal(a.practiceCandidates(goals).length,0)
 assert.equal(a.training({7:{target:2}})[0].done,false)
 assert.equal(a.training({8:{target:3}})[0].done,true)
})
test('先制对潜区分舰型、声呐与面板，支持多条件筛选',()=>{
 const db=atlas.build(fixture())
 db.ships[1].typeId=2
 db.gear[42].typeId=14
 db.units[7].asw=99
 assert.ok(!atlas.query(db).capabilities(1).tags.includes('ready'))
 db.units[7].asw=100
 assert.deepEqual(atlas.query(db).search('ships',{capabilities:['asw','ready']}).map(m=>m.id),[1])
 db.units[7].slots=[]
 assert.ok(!atlas.query(db).capabilities(1).tags.includes('ready'))
})
test('无效培养目标不覆盖已保存的目标',()=>{
 const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'atlas-training-'))
 try{
  atlas.saveTraining({7:{target:2}},dir)
  assert.throws(()=>atlas.saveTraining({7:{level:-1}},dir))
  assert.deepEqual(atlas.readTraining(dir),{7:{target:2}})
 }finally{fs.unlinkSync(path.join(dir,'training-goals.json'));fs.rmdirSync(dir)}
})
test('单件改修补正区分战斗阶段和机种',()=>{
 const db=atlas.build(fixture())
 const calc=atlas.query(db).improvementEffects
 function effects(typeId,n=9,name='测试'){
  db.gear[999]={typeId,name,stats:{命中:3}}
  return calc(999,n)
 }
 assert.equal(effects(3).火力.value,4.5)
 assert.equal(effects(3).夜战.value,3)
 assert.equal(effects(5).雷装.value,1.2*3)
 assert.equal(effects(12).索敌.value,3.75)
 assert.equal(effects(7,10,'零戦62型(爆戦/岩井隊)').对空.value,2.5)
 assert.equal(effects(14).对潜.value,3)
 assert.deepEqual(effects(3,0),{})
})
function fixture(){
 const ship=(id,name,next)=>({api_id:id,api_sortno:id,api_name:name,api_stype:6,api_slot_num:1,api_maxeq:[2],api_aftershipid:String(next)})
 const unit=(id,m,k)=>({api_id:id,api_ship_id:m,api_slot:[k],api_lv:70,api_slot_ex:0})
 const item=id=>({api_id:id,api_slotitem_id:42,api_locked:id===21?1:0})
 return {const:{$ships:{1:ship(1,'翔鶴',2),2:ship(2,'翔鶴改',3),3:ship(3,'翔鶴改二',2),1501:ship(1501,'敌',0)},
 $shipTypes:{6:{api_name:'航巡'}},$equips:{42:{api_id:42,api_name:'瑞雲(六三四空/熟練)',api_type:[0,0,11,1]}},
 $shipUpgrades:[{api_current_ship_id:1,api_id:2,api_drawing_count:2},{api_current_ship_id:3,api_id:2,api_drawing_count:1}]},
 info:{ships:{7:unit(7,1,21),8:unit(8,3,-1)},equips:{21:item(21),22:item(22),23:item(23)},airbase:[{api_area_id:6,api_rid:1,api_plane_info:[{api_slotid:22}]}]}}
}
test('跨舰种改造按形态归类，合并舰种可按同一舰型筛选',()=>{
 const s=fixture()
 for(const id of [1,2,3])Object.assign(s.const.$ships[id],{api_stype:id===1?5:6,api_ctype:9})
 const a=atlas.live(s)
 assert.equal(a.className(a.db.ships[2]),'最上型')
 assert.equal(a.search('ships',{types:[5],classId:9,final:true}).length,0)
 assert.deepEqual(a.search('ships',{types:[5,6],q:'最上型',sort:'shipClass'}).map(m=>m.id),[1,2,3])
 assert.deepEqual(a.search('ships',{types:[6],classId:9,final:true}).map(m=>m.id),[2,3])
})
test('驱逐舰型按 POI 编号分组，支持检索与最终形态筛选',()=>{
 const s=fixture()
 for(const id of [1,2,3])Object.assign(s.const.$ships[id],{api_stype:2,api_ctype:id===3?12:23})
 const a=atlas.live(s)
 assert.deepEqual(a.search('ships',{types:[2],sort:'ddClass'}).map(m=>m.id),[3,1,2])
 assert.deepEqual(a.search('ships',{types:[2],classId:23,final:true}).map(m=>m.id),[2])
 assert.deepEqual(a.search('ships',{q:'吹雪型'}).map(m=>m.id),[3])
})
test('三形态互转可达且不重复统计自身',()=>{
 const db=atlas.build(fixture())
 db.ships[3].next=1
 const a=atlas.query(db)
 assert.deepEqual(a.shipStock(1).mutual,[8])
 assert.deepEqual(a.shipStock(2).mutual,[7,8])
 assert.deepEqual(a.shipStock(3).prior,[7])
})
test('前序持有沿改造方向统计，区分互转，同级优先当前舰',()=>{
 const db=atlas.build(fixture()),a=atlas.query(db)
 assert.deepEqual(a.shipStock(1).prior,[])
 assert.deepEqual(a.shipStock(2).prior,[7,8])
 assert.deepEqual(a.shipStock(2).mutual,[8])
 assert.deepEqual(a.shipStock(3).mutual,[])
 assert.equal(a.shipStock(2).priorLeader,7)
 assert.equal(a.shipStock(3).priorLeader,null)
 db.units[7].level=101
 assert.equal(a.shipStock(3).priorLeader,7)
 assert.equal(a.value(db.ships[3],'highestLevel'),101)
 assert.equal(a.search('ships',{filter:'prior'}).length,2)
 assert.equal(a.detail('ships',2).count,0)
})
test('最终改造等级取路径最高门槛，排除可逆转换',()=>{
 const db=atlas.build(fixture()),s=db.ships
 s[1].level=25;s[2].level=80;s[3].level=90
 const a=atlas.query(db)
 assert.equal(a.finalRemodelLevel(1),25)
 assert.equal(a.finalRemodelLevel(2),0)
 s[3].next=null
 assert.equal(a.finalRemodelLevel(1),80)
 assert.equal(a.finalRemodelLevel(3),0)
})
test('高速战舰与普通战舰合并排名，航战独立',()=>{
 const db=atlas.build(fixture()),s=db.ships
 for(const [id,typeId,火力,燃料] of [[1,8,144,30],[2,9,145,40],[3,10,152,20]]){
  Object.assign(s[id],{typeId,next:null,stats:{火力,燃料}})
 }
 const a=atlas.query(db)
 for(const final of [true,false]){
  assert.deepEqual([1,2,3].map(id=>a.shipRank(s[id],'火力',final)),[2,1,1])
  assert.deepEqual([1,2,3].map(id=>a.shipRank(s[id],'燃料',final)),[1,2,1])
 }
})
test('同舰种按上限并列排名，油弹升序，独立于搜索与形态切换',()=>{
 const db=atlas.build(fixture()),s=db.ships
 for(const id of [1,2,3])Object.assign(s[id].stats,{火力:[2,id===3?70:80],燃料:id*10,雷装:0})
 s[4]={...s[1],id:4,next:null,typeId:2,stats:{火力:99}}
 const a=atlas.query(db)
 assert.deepEqual([1,2,3,4].map(i=>a.shipRank(s[i],'火力',false)),[1,1,2,1])
 assert.equal(a.shipRank(s[1],'火力'),0)
 assert.equal(a.shipRank(a.search('ships',{q:'#3'})[0],'火力'),2)
 assert.equal(a.shipRank(s[2],'燃料'),1)
 assert.equal(a.shipRank(s[3],'燃料',false),0)
 assert.equal(a.shipRank(s[2],'雷装'),0)
})
test('改造环、同系持有、分支费用、敌舰过滤',()=>{
 const a=atlas.live(fixture())
 assert.equal(a.search('ships',{q:'翔鹤',filter:'duplicates'}).length,3)
 assert.equal(a.detail('ships',1).total,2)
 assert.equal(a.detail('ships',1).cost.设计图,2)
 assert.equal(a.detail('ships',3).cost.设计图,1)
 assert.equal(a.search('ships',{filter:'missing'}).length,1)
 assert.deepEqual(a.search('ships',{final:true}).map(m=>m.id),[2,3])
})
test('库存、基地和交叉检索',()=>{
 const a=atlas.live(fixture())
 assert.equal(a.search('gear',{q:'瑞云634 熟练'})[0].free,1)
 assert.equal(a.search('gear',{q:'@21'})[0].locked,1)
 assert.equal(a.owner(21).unit,7)
 assert.equal(a.owner(22).base,'6-1')
 assert.equal(a.owner(23),null)
 assert.equal(a.search('ships',{q:'#2'})[0].name,'翔鶴改')
})
test('快照支持离线重开、覆盖更新和冲突回退',t=>{
 const tmp=fs.mkdtempSync(path.join(require('os').tmpdir(),'atlas-'))
 t.after(()=>{for(const file of [...require('./atlas/layers').files,'舰队图鉴.html'])fs.rmSync(path.join(tmp,file),{force:true});fs.rmdirSync(tmp)})
 const s=fixture()
 s.const.$ships[1].api_name='</script><script>alert(1)</script>'
 atlas.sync(s,tmp)
 assert.equal(atlas.open(tmp).owner(21).unit,7)
 assert.ok(!fs.readFileSync(path.join(tmp,'舰队图鉴.html'),'utf8').includes('<script>alert'))
 s.info.ships[8].api_slot=[21]
 assert.throws(()=>atlas.sync(s,tmp),/冲突/)
 assert.equal(atlas.open(tmp).owner(21).unit,7)
 const before=fs.statSync(path.join(tmp,'舰队图鉴.html')).mtimeMs
 s.info.ships[7].api_slot=[-1]
 atlas.sync(s,tmp)
 assert.equal(atlas.open(tmp).owner(21).unit,8)
 assert.equal(fs.statSync(path.join(tmp,'舰队图鉴.html')).mtimeMs,before)
})
test('公开资料双向检索、改修分支和标题栏分类',()=>{
 const base=fixture(),ref=require('./atlas/reference.json')
 base.info.ships[8].api_ship_id=80
 const ships=Object.fromEntries(Object.entries(ref.ships).map(([id,m])=>[id,{api_id:+id,api_name:m.name,api_stype:+id===80?9:2,api_slot_num:m.slots.length,api_maxeq:m.slots.map(()=>0)}]))
 const gear=Object.fromEntries(Object.entries(ref.gear).map(([id,m])=>[id,{api_id:+id,api_name:m.name,api_type:[0,0,11,1]}]))
 const a=atlas.live({...base,const:{...base.const,$ships:ships,$equips:gear}})
 assert.equal(a.initial(80)[0].name,'41cm連装砲')
 assert.equal(a.initial(80)[3],null)
 assert.ok(a.initial(478).some(x=>x?.star>0))
 assert.equal(a.search('ships',{types:[9]})[0].name,'長門')
 assert.ok(a.sources(80).remodel.some(x=>x.ship===411&&x.slot===4))
 assert.ok(a.sources(237).quests.some(x=>x.code==='F58'))
 assert.ok(a.sources(237).history.some(x=>x.way.includes('圣诞')))
 assert.ok(a.sources(1).development.includes('10/20/30/10'))
 assert.equal(a.tree(237,'from').branches[0].child.id,81)
 assert.ok(a.tree(25).branches.length>=3)
 for(const m of Object.values(a.db.gear))for(const [index,b] of m.routes.entries()){
  if(b.target)assert.ok(a.db.gear[b.target].from.some(x=>x.item===m.id&&x.branch===index))
 }
})
test('牧场按实例计算，累计费用和同星赠品，循环不重领',()=>{
 const d=atlas.build(fixture())
 d.units[7].level=10
 Object.assign(d.ships[1],{level:20,cost:{钢材:100,设计图:1}})
 Object.assign(d.ships[2],{level:50,cost:{钢材:220},initial:[{item:42,star:3}]})
 d.ships[3].initial=[{item:42,star:3},{item:42,star:0}]
 const a=atlas.query(d)
 assert.equal(a.farms().length,1)
 const [r]=a.farms({q:'瑞云'})
 assert.equal(r.unit,7)
 assert.equal(r.cycle,true)
 assert.deepEqual(r.steps.map(t=>t.remaining),[10,40])
 assert.deepEqual(r.steps[1].total,{钢材:320,设计图:1})
 assert.deepEqual(r.steps[1].reward.map(x=>[x.star,x.count,x.spare]),[[3,2,1],[0,1,1]])
 assert.equal(r.steps[0].reward[0].count,1)
 assert.equal(a.farms({unit:8})[0].steps.length,1)
 assert.equal(a.farms({q:'@8'}).length,0)
})
test('改造树从起点排列，闭环只显示一次并保留回转费用',()=>{
 const a=atlas.live(fixture())
 const path=a.remodelTree(3).flat()
 assert.deepEqual(path.map(n=>n.id),[1,2,3])
 assert.equal(path[2].returnsTo,2)
 assert.equal(path[2].cost.设计图,1)
 a.db.ships[3].next=1
 assert.equal(a.remodelTree(2).flat().at(-1).returnsTo,1)
})
test('离线装备符号为自包含 SVG，舰战与舰爆分色',()=>{
 const icons=atlas.icons()
 assert.notEqual(icons[6],icons[7])
 for(const uri of Object.values(icons)){
  assert.match(uri,/^data:image\/svg\+xml;base64,/)
  assert.match(Buffer.from(uri.split(',')[1],'base64').toString(),/viewBox="0 0 16 16"/)
 }
})
test('牧场经验、增量、库存缺口与即时条件共用查询',()=>{
 const d=atlas.build(fixture()),a=atlas.query(d)
 d.meta.xp={20:19000,30:43500}
 d.meta.stock={钢材:120,设计图:0}
 Object.assign(d.units[7],{level:10,exp:4777})
 for(const [id,level] of [[1,20],[2,30]])Object.assign(d.ships[id],{level,costKnown:true,cost:{钢材:100,设计图:id-1}})
 for(const id of [2,3])d.ships[id].initial=[{item:42,star:2}]
 const [x,y]=a.farms()[0].steps
 assert.deepEqual([x.remainingXP,y.remainingXP,y.extraXP],[14223,38723,24500])
 assert.deepEqual([y.incremental[0].count,y.reward[0].count],[1,2])
 assert.deepEqual(y.missing.map(v=>v.short),[80,1])
 assert.equal(a.farmRoutes({filter:'short'}).length,1)
 d.units[7].level=40
 assert.equal(a.farmRoutes({filter:'ready'}).length,2)
 assert.equal(a.farmRoutes({filter:'now'}).length,1)
 Object.assign(d.meta.stock,{钢材:240,设计图:1})
 assert.equal(a.farmRoutes({filter:'now'}).length,1)
 for(const attr of ['mission','repair']){
  d.units[7][attr]=1
  assert.equal(a.farmRoutes({filter:'now'}).length,0)
  d.units[7][attr]=0
 }
 d.ships[1].costKnown=false
 assert.equal(a.farmRoutes({filter:'now'}).length,0)
})
test('开发核对不把缺项当否定，明确配方与日文开发表可解决冲突',()=>{
 const verify=require('./atlas/verify')
 assert.equal(verify(9999,{}).develop,null)
 assert.equal(verify(9999,{develop:false,development:'test'}).develop,null)
 for(const id of [340,536]){
  const v=verify(id,{develop:false,development:'test'})
  assert.ok(v.develop&&v.confirmed&&v.conflict)
 }
 assert.equal(verify(127,{develop:false}).develop,false)
})
test('反向牧场只计算未来实际赠送阶段，支持星级与参照舰过滤',()=>{
 const d=atlas.build(fixture()),a=atlas.query(d)
 d.units[7].level=5
 d.ships[2].initial=[{item:42,star:2},{item:42,star:0}]
 d.ships[3].initial=[]
 const routes=a.reverseFarm(42,{includeLead:false}).routes
 assert.deepEqual(routes.map(x=>[x.unit,x.target,x.quantity]),[[7,2,2]])
 assert.equal(a.reverseFarm(42,{minStar:2}).routes[0].quantity,1)
 assert.equal(a.reverseFarm(42,{minStar:3}).routes.length,0)
 d.ships[3].initial=[{item:42,star:0}]
 assert.equal(a.reverseFarm(42,{includeLead:false}).routes.find(x=>x.target===3).cumulative,3)
 delete d.units[8];d.ships[3].copies=[]
 assert.equal(a.reverseFarm(42).routes[0].single,true)
 assert.equal(a.reverseFarm(42,{includeLead:false}).routes.length,0)
})
test('中文全拼、首字母及假名共用图鉴检索',()=>{
 const d=atlas.build(fixture())
 Object.assign(d.ships[1],{zh:'夕立改二',reading:'ゆうだち',name:'夕立改二'})
 d.gear[42].zh='12cm30连装喷进炮'
 const a=atlas.query(d)
 for(const q of ['XiLi','xl','xī lì','ゆうだち'])assert.ok(a.search('ships',{q}).some(m=>m.id===1))
 for(const q of ['penjinpao','pjp'])assert.equal(a.search('gear',{q})[0].id,42)
})
test('适重区分基础组与个别组、婚舰、支援与未知组合',()=>{
 const s=(id,name,typeId=8)=>({id,name,typeId,copies:[]})
 const ships={149:s(149,'金剛改二'),916:s(916,'大和改二重',10),654:s(654,'Washington')}
 const gear=Object.fromEntries([7,9,76,114,276,50,507,407].map(id=>[id,{id,typeId:3}]))
 const a=require('./atlas/fit')({ships,gear})
 const check=(actual,expected)=>assert.ok(Math.abs(actual-expected)<0.0001)
 check(a.gunFit(149,[9,9,7]).value,7-10*Math.sqrt(2))
 check(a.gunFit(149,[9,9,7],{married:true}).value,7-6*Math.sqrt(2))
 check(a.gunFit(654,[76,114]).value,4*Math.sqrt(2))
 check(a.gunFit(916,[276,9]).value,10-8*Math.sqrt(2))
 assert.equal(a.gunFit(149,[507]).value,null)
 assert.equal(a.gunFit(149,[9],{phase:'night'}).value,null)
 assert.equal(a.gunFit(149,[9],{support:true}).value,0)
 assert.equal(a.fit(407,{count:2,married:true}).rows.find(r=>r.group==='阿贺野型').value,8)
 assert.equal(a.fit(50,{count:3}).rows.find(r=>r.phase==='夜战').value,null)
})
test('装备加成只匹配指定形态，保留不同套装条件',()=>{
 const db=atlas.build(fixture())
 const b=require('./atlas/bonus.json')
 db.gear[281]={...db.gear[42],id:281,bonuses:b[281]}
 const a=atlas.query(db)
 assert.equal(a.bonuses(281,911).length,3)
 assert.equal(a.bonuses(281,911).filter(r=>r.combo.length).length,2)
 assert.ok(a.bonuses(281,136).every(r=>r.combo.length))
 assert.equal(a.bonuses(281,149).length,0)
 assert.ok(a.shipBonuses(911).some(r=>r.item===281))
})
test('改修星期精确到二番舰，未完成目标优先，按实际星级计件',()=>{
 const d=atlas.build(fixture())
 const m=d.gear[42]
 m.no=42
 m.routes=[{days:[['1000001','A'],['0110000','B']]}]
 d.gear[41]={...m,id:41,no:1,copies:[],count:0}
 d.items[21].stars=10;d.items[22].stars=5
 const a=atlas.query(d)
 const goals={42:{stars:6,count:2}}
 const row=a.improvements({day:1,goals})[0]
 assert.deepEqual(row.starCounts,[{stars:10,count:1},{stars:5,count:1},{stars:0,count:1}])
 assert.deepEqual(a.starStock(42).starCounts,row.starCounts)
 assert.deepEqual(a.starStock(41).starCounts,[])
 d.items[22].stars=10
 assert.deepEqual(a.improvements({day:1,goals}).find(x=>x.id===42).starCounts,[{stars:10,count:2},{stars:0,count:1}])
 d.items[22].stars=5
 assert.equal(row.id,42)
 assert.deepEqual(row.helpers,['B'])
 assert.equal(row.achieved,1)
 assert.equal(row.missing,1)
 assert.equal(row.pending,true)
 assert.equal(a.improvements({day:3,goals}).length,0)
 d.items[22].stars=6
 assert.equal(a.improvements({day:0,goals,scope:'pending'}).length,0)
 assert.deepEqual(a.improvements({day:0,goals,scope:'done'})[0].helpers,['A'])
 assert.equal(a.improvements({day:0,goals})[0].id,41)
})
test('开发图鉴同配方、秘书舰、失败率和可用库存',()=>{
 const d=atlas.build(fixture())
 const g=d.gear[42]
 Object.assign(g,{develop:true,development:'空母系 10/10/10/20（出货率 4%） · 水雷系 10/10/10/20（失败率 25%）',verification:{}})
 d.gear[43]={...g,id:43,name:'测试',development:'空母系 10/10/10/20'}
 const a=atlas.query(d)
 const r=a.developments({targets:[42,43]})
 assert.equal(r.length,2)
 assert.deepEqual(r.find(x=>x.id===42).others,[43])
 const [b]=a.developments({secretary:'水雷系'})
 assert.equal(b.rate,null)
 assert.equal(b.spare,g.copies.filter(id=>!d.items[id].locked&&!d.items[id].owner&&!d.items[id].stars).length)
 assert.equal(a.developments({q:'空母系 10/10/10/20'}).length,2)
})
test('联合开发考虑互斥产物、目标池、实时库存和不可用秘书舰',()=>{
 const d=atlas.build(fixture()),g=d.gear[42]
 Object.assign(g,{develop:true,development:'空母系 10/10/10/20（出货率 50%）',verification:{}})
 d.gear[43]={...g,id:43,name:'测试',copies:[],count:0}
 d.units[7].locked=true;d.units[7].fleet=1;d.units[7].position=1;d.units[7].hp=20
 d.units[8].locked=true;d.units[8].repair=true;d.units[8].hp=20
 const goals={42:{count:4,basis:'owned'},43:{count:1}}
 const p=atlas.query(d).developmentPlan(goals)
 assert.equal(p.currentCoverage,2)
 assert.equal(p.plans[0].attempts,3)
 assert.equal(p.plans[0].unitCost,75)
 assert.deepEqual(p.plans[0].hits.map(h=>h.unitCost),[100,100])
 assert.deepEqual(p.plans[0].expected,[30,30,30,60])
 assert.deepEqual(p.plans[0].candidates.map(x=>x.unit),[7])
 assert.equal(atlas.query(d).developmentPlan({42:{...goals[42],pool:[43]}}).plans[0].attempts,1)
 d.gear[43].count=1;d.gear[43].copies=[24];d.items[24]={master:43}
 const next=atlas.query(d).developmentPlan(goals)
 assert.equal(next.pending,1)
 assert.equal(next.plans[0].attempts,2)
})
test('联合开发按缺口、相同秘书舰和配方排序，不把失败率算作出货率',()=>{
 const d=atlas.build(fixture()),g=d.gear[42]
 Object.assign(g,{develop:true,development:'空母系 10/10/10/20（出货率 4%） · 水雷系 10/10/10/20（失败率 25%）',verification:{}})
 d.gear[43]={...g,id:43,name:'测试',copies:[],count:0,development:'空母系 10/10/10/20'}
 const a=atlas.query(d)
 const plan=a.developmentPlan({42:{count:99},43:{count:2}})
 assert.equal(plan.pending,2)
 assert.equal(plan.plans[0].coverage,2)
 assert.equal(plan.plans[0].secretary,'空母系')
 assert.equal(plan.plans[1].knownRate,null)
 assert.equal(a.developmentPlan({42:{count:1,basis:'owned'}}).pending,0)
 assert.equal(a.developmentPlan().plans.length,0)
})
