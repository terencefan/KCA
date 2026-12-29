// Registered only in the local atlas document.
(()=>{
 if(window!==window.top||location.protocol!=='file:')return
 window.fleetDesktop=true
 let consume,version='',busy=false,queued=false,previous
 let preferences={},sent
 window.fleetPrefs={
  set(patch){Object.assign(preferences,patch);queueMicrotask(request)}
 }
 function request(){
  if(busy){queued=true;return}
  if(!window.fleetGoalSync)return
  previous=window.fleetGoalSync.read()
  busy=true
  sent=preferences;preferences={}
  window.chrome.webview.postMessage({...previous,updated:version,preferences:Object.keys(sent).length?sent:undefined})
 }
 function warn(msg){
  let bar=document.getElementById('atlasSyncError')
  if(!msg){bar?.remove();return}
  if(!bar){
   bar=document.createElement('div');bar.id='atlasSyncError'
   bar.style.cssText='position:fixed;bottom:15px;left:20px;background:#782f32;color:white;padding:10px 16px;z-index:99999;border-radius:7px'
   document.body.append(bar)
  }
  bar.textContent='图鉴同步失败，正在重试 · '+msg
 }
 window.fleetInventory={subscribe:fn=>{consume=fn}}
 window.fleetGoals={notify:()=>queueMicrotask(request)}
 window.chrome.webview.addEventListener('message',({data})=>{
  if(data==='refresh'){version='';request();return}
  if(!busy)return
  try{
   if(data.error){preferences={...sent,...preferences};warn(data.error);return}
   window.dispatchEvent(new CustomEvent('atlas-preferences',{detail:{...data.settings,...preferences}}))
   const {local,base}=previous
   if(JSON.stringify(data.goals)!==JSON.stringify(local)||JSON.stringify(base)!==JSON.stringify(local)){
    if(!window.fleetGoalSync.accept(local,data.goals))queued=true
   }
   if(data.inventory){consume?.(data.inventory);version=data.version}
   warn()
  }catch(e){warn(e.message)}
  finally{busy=false;if(queued){queued=false;request()}}
 })
 window.addEventListener('DOMContentLoaded',()=>{request();setInterval(request,1800)})
})()
