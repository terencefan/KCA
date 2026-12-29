'use strict'
const path=require('path')
const fs=require('fs')
const atlas=require('../atlas')
let win
const file=path.join(atlas.folder,'舰队图鉴.html')
const atlasUrl=require('url').pathToFileURL(file).href
const pumps=new WeakMap()
function connectGoals(target){
 let busy=false,again=false
 const wc=target.webContents
 const ready=()=>!target.isDestroyed()&&!wc.isLoading()&&wc.getURL()===atlasUrl
 const run=code=>wc.executeJavaScript('location.href==='+JSON.stringify(atlasUrl)+'&&window.fleetGoalSync?.'+code)
 async function pump(){
  if(busy){again=true;return}
  if(!ready())return
  busy=true
  try{
   const snapshot=await run('read()')
   if(!snapshot?.base||!ready())return
   const {base,local}=snapshot
   const changes=atlas.goalDelta(base,local)
   if(changes.length)atlas.writeGoals(changes)
   const next=atlas.readGoals()
   if(ready()&&(changes.length||JSON.stringify(next)!==JSON.stringify(local)))
    await run('accept('+JSON.stringify(local)+','+JSON.stringify(next)+')')
  }catch(e){console.warn('图鉴目标同步失败',e.message)}
  finally{busy=false;if(again){again=false;void pump()}}
 }
 pumps.set(target,pump)
 wc.on('ipc-message',(_,channel)=>{if(channel==='fleet-atlas-goals')void pump()})
 wc.on('did-finish-load',pump)
 const timer=setInterval(pump,1500)
 target.once('closed',()=>clearInterval(timer))
}
async function practice(panel,state){
 try{
  const target=currentWindow(require('@electron/remote').BrowserWindow)
  if(target)await pumps.get(target)?.()
  const goals=atlas.readTraining()
  const a=atlas.live(state()),all=a.training(goals),candidates=a.practiceCandidates(goals)
  const report=candidates.map(r=>({level:'ok',text:r.name+' @'+r.unit+' Lv.'+r.level+' → '+r.goal+' · 还差 '+r.remaining+' 级 · '+(r.remainingXP==null?'经验待核':r.remainingXP.toLocaleString()+' EXP')}))
  for(const r of all.filter(r=>!r.done&&!candidates.includes(r)&&!candidates.some(c=>c.unit===r.unit))){
   report.push({level:'warn',text:r.name+' @'+r.unit+' · '+(r.remaining?r.reasons.join('、')||'同系已推荐':r.status)})
  }
  if(!panel.gone)panel.setState({report,msg:all.length?'培养目标 '+all.length+' 项 · 可演习 '+candidates.length+' 艘 · 未变更编成':'请在图鉴的「培养与能力」设置目标'})
 }catch(e){if(!panel.gone)panel.setState({msg:'读取培养目标失败 · '+e.message})}
}
function currentWindow(BrowserWindow){
 const url=require('url').pathToFileURL(file).href
 if(!win||win.isDestroyed()||win.webContents.getURL()!==url)
  win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL()===url)
 return win
}
const connected=new WeakSet()
function connectInventory(target,legacy=false){
 if(connected.has(target))return
 connected.add(target)
 connectGoals(target)
 const detach=atlas.onSnapshot(d=>{
  if(target.isDestroyed()||target.webContents.getURL()!==atlasUrl||target.webContents.isLoading())return
  const counts=table=>Object.fromEntries(Object.values(table).map(({id,copies,count,total,maxLevel,free,locked})=>[id,{copies,count,total,maxLevel,free,locked}]))
  const snapshot={questState:d.meta.questState,expeditions:d.meta.expeditions,updated:d.meta.updated,stock:d.meta.stock,shop:d.meta.shop,items:d.items,units:d.units,gear:counts(d.gear),ships:counts(d.ships)}
  if(!legacy)return target.webContents.send('fleet-atlas-stock',snapshot)
  // Existing windows may predate the isolated preload. Send data to the atlas document only.
  target.webContents.executeJavaScript("location.href==="+JSON.stringify(atlasUrl)+"&&window.dispatchEvent(new CustomEvent('atlas-inventory',{detail:"+JSON.stringify(snapshot)+"}))").catch(e=>console.warn('旧图鉴同步失败',e.message))
 })
 target.once('closed',detach)
}
async function refresh(s){
 atlas.sync(s,atlas.folder,true)
 const target=currentWindow(require('@electron/remote').BrowserWindow)
 if(!target)return false
 connectInventory(target,true)
 target.reload()
 return true
}
async function launch(state){
 const {BrowserWindow,screen}=require('@electron/remote')
 const atlas=require('../atlas')
 let offline=false
 try{atlas.sync(state(),atlas.folder)}
 catch(e){if(!fs.existsSync(file))throw e;offline=true}
 currentWindow(BrowserWindow)
 const desktop=path.join(atlas.folder,'app','舰队图鉴.exe')
 if(fs.existsSync(desktop)){
  const error=await require('@electron/remote').shell.openPath(desktop)
  if(!error)return offline
  console.warn('独立图鉴启动失败，使用内置窗口',error)
 }
 if(win&&!win.isDestroyed()){
  connectInventory(win,true)
  if(win.isMinimized())win.restore()
  win.show();win.focus();win.reload()
  return offline
 }
 const {width,height}=screen.getPrimaryDisplay().workAreaSize
 win=new BrowserWindow({
  width:Math.min(1580,width),height:Math.min(1020,height),minWidth:680,minHeight:500,
  title:'舰队图鉴',backgroundColor:'#1b222a',autoHideMenuBar:true,resizable:true,maximizable:true,
  webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,partition:'fleet-atlas',preload:path.join(__dirname,'atlas-preload.js')}
 })
 win.setMenu(null)
 const target=win

 connectInventory(target)
 win.on('closed',()=>{win=null})
 await win.loadFile(file)
 return offline
}
async function open(panel,state){
 try{
  const offline=await launch(state)
  panel.setState({msg:offline?'POI 数据未就绪，已打开上次快照':'已打开独立舰队图鉴 · 窗口内可缩放和全屏'})
 }catch(e){
  panel.setState({msg:'图鉴打开失败 · '+e.message})
 }
}
module.exports={connectInventory,open,launch,refresh,practice}
