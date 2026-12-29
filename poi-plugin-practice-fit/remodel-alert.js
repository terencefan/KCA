'use strict'
const prefix='poi-plugin-practice-fit.remodel.v1.'
const materials={drawing:'改装设计图',report:'战斗详报',catapult:'试制甲板弹射器',aviation_mat:'新型航空兵装资材',arms_mat:'新型兵装资材',tech:'海外舰最新技术'}
function describe(ship,master,c){
 const next=Number(master.api_aftershipid)
 const upgrade=Object.values(c.$shipUpgrades||{}).find(u=>u?.api_current_ship_id===ship.api_ship_id&&u.api_id===next)
 const items=[]
 for(const [key,label] of Object.entries(materials)){
  const count=upgrade?.['api_'+key+'_count']
  if(count>0)items.push(label+'×'+count)
 }
 return master.api_name+' #'+ship.api_id+' Lv.'+ship.api_lv+' → '+c.$ships[next].api_name+
  '（Lv.'+master.api_afterlv+'）'+(items.length?' · '+items.join('、'):'')
}
function read(storage,id){
 const raw=storage.getItem(prefix+id)
 if(!raw)return null
 const data=JSON.parse(raw)
 if(!Array.isArray(data.seen)||!Array.isArray(data.history))throw Error('改造提醒记录无效')
 return data
}
function watch(store,storage,notify){
 let account,lastShips,lastMaster,data,seen
 function update(){
  const {info,const:c}=store.getState()
  const id=info?.basic?.api_member_id,ships=info?.ships
  if(!(id>0)||!ships||!c?.$ships||!Object.keys(ships).length)return
  if(id===account&&ships===lastShips&&c.$ships===lastMaster)return
  if(id!==account){
   data=read(storage,id)
   seen=new Set(data?.seen)
   account=id
  }
  const added=[],messages=[]
  for(const ship of Object.values(ships)){
   const m=c.$ships[ship?.api_ship_id]
   if(!m||!(ship.api_id>0)||!(ship.api_lv>0))return
   const next=Number(m.api_aftershipid)
   if(!(next>0&&m.api_afterlv>0&&ship.api_lv>=m.api_afterlv))continue
   if(!c.$ships[next])return
   const key=[ship.api_id,ship.api_ship_id,next].join('/')
   if(seen.has(key))continue
   added.push(key)
   if(data)messages.push(describe(ship,m,c))
  }
  if(!data||added.length){
   const time=new Date().toLocaleString()
   const history=messages.map(text=>time+' · '+text).concat(data?.history||[]).slice(0,20)
   const record={seen:[...seen,...added],history}
   storage.setItem(prefix+id,JSON.stringify(record))
   data=record
   for(const key of added)seen.add(key)
  }
  lastShips=ships
  lastMaster=c.$ships
  if(messages.length)notify('达到改造等级\n'+messages.join('\n'))
 }
 const safe=()=>{try{update()}catch(err){console.warn('舰队助手改造提醒',err)}}
 safe()
 return store.subscribe(safe)
}
let unsubscribe
function pluginDidLoad(){
 if(!unsubscribe)unsubscribe=watch(window.store,window.localStorage,text=>window.notify(text,{type:'others'}))
}
function pluginWillUnload(){unsubscribe?.();unsubscribe=null}
function history(){
 if(typeof window==='undefined')return []
 const id=window.store.getState().info?.basic?.api_member_id
 return read(window.localStorage,id)?.history||[]
}
module.exports={watch,describe,history,pluginDidLoad,pluginWillUnload}
