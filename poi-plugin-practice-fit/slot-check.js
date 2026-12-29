'use strict'
const root='poi.unusedEquipmentSlotCheck.'
const key=Symbol.for('poi.fleetAssistant.slotCheck')
function inspect(s,deck,ignore=false){
 if(!Number.isInteger(deck)||deck<1||deck>4)throw Error('无效舰队编号')
 const decks=deck===1&&s.sortie?.combinedFlag>0?[1,2]:[deck]
 const lines=[]
 for(const n of decks){
  const ids=s.info.fleets[n-1]?.api_ship
  if(!ids?.some(id=>id>0)){lines.push('第'+n+'舰队没有可核对的舰娘');continue}
  for(const [pos,id] of ids.entries()){
   if(id<=0)continue
   const ship=s.info.ships[id],prefix='第'+n+'舰队 '+(pos+1)+'号 '
   if(!ship){lines.push(prefix+'舰娘数据未同步');continue}
   if(ignore&&!ship.api_locked)continue
   const master=s.const.$ships[ship.api_ship_id],missing=[]
   const count=ship.api_slotnum??master?.api_slot_num
   if(!Number.isInteger(count)||!Array.isArray(ship.api_slot)){lines.push(prefix+'装备数据未同步');continue}
   for(let i=0;i<count;i++)if(ship.api_slot[i]===-1)missing.push('第'+(i+1)+'格')
   if(ship.api_slot_ex===-1)missing.push('增设槽')
   if(missing.length)lines.push(prefix+(master?.api_name||'#'+id)+' 空缺 '+missing.join('、'))
  }
 }
 return lines
}
function checkDeck(n){
 return inspect(window.store.getState(),n,config.get(root+'ignoreUnlocked',false))
}
function listener(read,notify){
 let sent=false
 const start='/kcsapi/api_req_map/start'
 return e=>{
  const d=e.detail||{}
  if(d.path==='/kcsapi/api_port/port'){sent=false;return}
  if(d.path!==start)return
  if(e.type==='game.request')sent=false
  if(sent)return
  const s=read()
  let n=Number(d.postBody?.api_deck_id??(e.type==='game.request'?d.body?.api_deck_id:undefined))
  if(!n&&e.type==='game.response'&&d.body){
   const actual=s.sortie.sortieStatus.flatMap((flag,i)=>flag?[i+1]:[])
   if(actual.length===1||s.sortie.combinedFlag>0&&actual.join(',')==='1,2')n=actual[0]
  }
  if(!Number.isInteger(n)||n<1||n>4)return
  sent=true
  notify(n)
 }
}
function pluginDidLoad(){
 if(window[key])return
 const enabled=root+'enable'
 const handle=listener(()=>window.store.getState(),n=>{
  const lines=checkDeck(n)
  if(lines.length)window.toast(lines.join('　'),{type:'warning',title:'出击舰队空装备槽'})
 })
 window.addEventListener('game.request',handle)
 window.addEventListener('game.response',handle)
 window[key]={handle,restore:config.get(enabled,false)}
 if(window[key].restore)config.set(enabled,false)
}
function pluginWillUnload(){
 const instance=window[key]
 if(!instance)return
 window.removeEventListener('game.request',instance.handle)
 window.removeEventListener('game.response',instance.handle)
 if(instance.restore)config.set(root+'enable',true)
 delete window[key]
}
module.exports={inspect,listener,checkDeck,pluginDidLoad,pluginWillUnload}
