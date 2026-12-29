'use strict'
const assert=require('node:assert/strict')
const {inspect,monitor,unknown,portDamage}=require('./guard')
const s={sortie:{sortieStatus:[true,false,false,false],combinedFlag:0,escapedPos:[]},
  info:{fleets:[{api_ship:[11,12,-1,-1,-1,-1]},{api_ship:[13,-1,-1,-1,-1,-1]}],
    ships:{11:{api_maxhp:20},12:{api_maxhp:40},13:{api_maxhp:20}}}}
const r={valid:true,deckShipId:[11,12],deckHp:[6,11]}
assert.equal(inspect(s,r),'')
r.deckHp[0]=5
assert.match(inspect(s,r),/1号.*5\/20/)
r.deckHp[1]=1
assert.match(inspect(s,r),/2号/)
s.sortie.escapedPos=[0,1]
assert.equal(inspect(s,r),'')
s.sortie.escapedPos=[]
r.deckHp=[7,40]
s.sortie.combinedFlag=1
assert.equal(inspect(s,r),unknown)
s.sortie.sortieStatus[1]=true
assert.equal(inspect(s,r),unknown)
r.deckHp.push(4)
r.deckShipId.push(13)
assert.match(inspect(s,r),/第2舰队/)
s.sortie.escapedPos=[6]
assert.equal(inspect(s,r),'')
s.sortie.escapedPos=[]
for(const n of [null,NaN,21,-1,undefined]){
  r.deckHp[2]=n
  assert.equal(inspect(s,r),unknown)
}
r.deckHp[2]=4
let message
const go=monitor(()=>s,x=>message=x)
const result='/kcsapi/api_req_combined_battle/battleresult'
const req=()=>go('game.request',result)
const res=path=>go('game.response',path)
res('/kcsapi/api_req_map/start')
res('/kcsapi/api_req_practice/battle_result')
assert.equal(message,'')
s.battle={result:{},_status:{battle:{},result:r}}
req()
assert.ok(message)
s.battle.result={...r}
res(result)
assert.match(message,/第2舰队/)
s.sortie.escapedPos=[6]
res('/kcsapi/api_req_combined_battle/goback_port')
assert.equal(message,'')
req()
res(result)
assert.equal(message,unknown)
// A healthy phase must never flash the mask, even with copied arrays.
s.sortie.currentNode=7
const healthy={deckShipId:[11,12,13],deckHp:[6,11,6]}
s.battle._status={battle:{},result:healthy,time:42,currentCell:7}
req()
assert.equal(message,'')
s.battle.result={valid:true,deckShipId:[11,12,13],deckHp:[6,11,6],time:42,mapCell:7}
res(result)
assert.equal(message,'')
req()
res(result)
assert.equal(message,unknown)
s.battle._status.result={...healthy,deckHp:[6,10,6]}
req()
assert.match(message,/10\/40/)
s.battle._status.currentCell=6
req()
assert.equal(message,unknown)
res('/kcsapi/api_req_map/next')
assert.equal(message,'')
go('network.error')
assert.equal(message,unknown)
res('/kcsapi/api_port/port')
assert.equal(message,'')
res(result)
assert.equal(message,unknown)
console.log('Fleet and result checks passed')
const vm=require('node:vm')
const ui={},events={}
let clock=0,frame,removed=false
const box={left:0,top:150,width:1200,height:720}
const host={style:{},remove(){removed=true},attachShadow(){return {querySelector:q=>ui[q]??={style:{},setPointerCapture(){},getBoundingClientRect:()=>({left:0,right:200,top:0,bottom:70})}}}}
const ctx={module:{},require:k=>k==='./guard'?require(k):{getStore:()=>s},
  document:{createElement:()=>host,body:{appendChild(){}},querySelector:()=>({getBoundingClientRect:()=>box})},
  performance:{now:()=>clock},setTimeout,clearTimeout,requestAnimationFrame:f=>{frame=f;return 1},cancelAnimationFrame(){},
  window:{addEventListener:(k,v)=>events[k]=v,removeEventListener:k=>delete events[k]}}
vm.runInNewContext(require('node:fs').readFileSync(__dirname+'/sortie-guard.js','utf8'),ctx)
const plugin=ctx.module.exports
s.sortie.sortieStatus.fill(false)
assert.equal(portDamage(s),null)
s.info.ships[11]={api_ship_id:101,api_nowhp:6,api_maxhp:20}
s.info.ships[12]={api_ship_id:102,api_nowhp:10,api_maxhp:40}
s.info.ships[13]={api_ship_id:103,api_nowhp:20,api_maxhp:20}
s.const={$ships:{102:{api_name:'测试舰'}}}
s.info.repairs=[{api_ship_id:12}]
assert.deepEqual(portDamage(s),['第1舰队 · 2号 测试舰 10/40 · 入渠中'])
let onChange,unsubscribed=0
ctx.window.store={getState:()=>s,subscribe(fn){onChange=fn;return ()=>{unsubscribed++;onChange=null}}}
const modes=[],detach=plugin.subscribe(status=>modes.push(status.mode))
assert.equal(plugin.status().mode,'offline')
assert.equal(plugin.toggleDemo(),false)
plugin.pluginDidLoad()
plugin.pluginDidLoad()
assert.equal(removed,false)
assert.equal(plugin.status().mode,'ready')
assert.equal(plugin.status().ships.length,1)
assert.match(ui.small.textContent,/测试舰 10\/40/)
s.info.ships={...s.info.ships,12:{...s.info.ships[12],api_nowhp:40}}
onChange()
assert.equal(plugin.status().ships.length,0)
assert.doesNotMatch(ui.small.textContent,/测试舰/)
assert.equal(ui.aside.hidden,true)
events.keydown({ctrlKey:true,shiftKey:true,code:'KeyG'})
assert.equal(ui.aside.hidden,false)
assert.equal(plugin.status().mode,'demo')
ui.button.onclick()
assert.equal(ui.aside.hidden,true)
assert.equal(plugin.toggleDemo(),true)
s.sortie.sortieStatus=[true,true,false,false]
events['game.response']({type:'game.response',detail:{path:'/kcsapi/api_req_map/start'}})
assert.equal(plugin.status().mode,'sortie')
assert.equal(plugin.toggleDemo(),false)
s.battle._status.currentCell=s.sortie.currentNode
events['game.request']({type:'game.request',detail:{path:result}})
assert.equal(plugin.status().mode,'danger')
assert.match(plugin.status().message,/10\/40/)
assert.equal(plugin.toggleDemo(),false)
plugin.pluginDidLoad()
assert.equal(ui.aside.hidden,false)
assert.equal(ui.aside.style.width,'53%')
box.width=800
frame()
assert.equal(ui.aside.style.width,'100%')
assert.equal(plugin.status().wide,true)
const click={button:0,isPrimary:true,clientX:10,clientY:15}
ui.button.onclick()
ui.button.onpointerdown(click)
clock=1500
ui.button.onpointerup(click)
assert.equal(ui.aside.hidden,false)
ui.button.onclick()
ui.button.onpointerdown(click)
clock=3600
ui.button.onpointerup(click)
assert.equal(ui.aside.hidden,true)
assert.equal(plugin.status().mode,'released')
assert.equal(plugin.toggleDemo(),false)
events['network.error']({type:'network.error'})
assert.equal(plugin.status().mode,'unknown')
assert.equal(plugin.toggleDemo(),false)
assert.equal(ui.aside.hidden,false)
plugin.pluginWillUnload()
assert.ok(removed)
assert.equal(Object.keys(events).length,0)
assert.equal(unsubscribed,1)
assert.equal(plugin.status().mode,'offline')
assert.ok(modes.includes('demo')&&modes.includes('danger'))
detach()
const count=modes.length
plugin.pluginDidLoad()
assert.equal(plugin.status().mode,'unknown')
assert.equal(ui.aside.hidden,false)
plugin.pluginWillUnload()
assert.equal(modes.length,count)
assert.equal(unsubscribed,2)
console.log('Mock overlay checks passed')

