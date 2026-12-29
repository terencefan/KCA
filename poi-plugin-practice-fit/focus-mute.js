'use strict'
let controller
function createController({win,store,doc,Observer}) {
  const events=['blur','focus','minimize','restore','hide','show']
  const manual=()=>!!store.getState().config?.poi?.content?.muted
  const locate=()=>doc.querySelector('webview.kancolle-webview')
  let view,owned=false,closed=false,timer,lastManual=manual()
  function release(){
    if(owned && view?.isConnected){
      try{view.setAudioMuted(manual())}catch{/* webview destroyed */}
    }
    owned=false
  }
  function apply(){
    if(closed)return
    const current=locate()
    if(current!==view){
      release()
      view?.removeEventListener('dom-ready',ready)
      view=current
      view?.addEventListener('dom-ready',ready)
    }
    if(!view)return
    try{
      const away=!win.isFocused()||win.isMinimized()||!win.isVisible()
      if(!away){release();return}
      if(!view.isAudioMuted()){
        view.setAudioMuted(true)
        owned=true
      }else if(manual()){
        // If POI later clears its own mute in the background, recheck after React updates.
        owned=true
      }
    }catch{/* The guest may not yet be ready. dom-ready will retry. */}
  }
  function schedule(){
    if(closed)return
    clearTimeout(timer)
    timer=setTimeout(apply,100)
  }
  function ready(){apply();schedule()}
  for(const event of events)win.on(event,ready)
  const unsubscribe=store.subscribe(()=>{
    const value=manual()
    if(value!==lastManual){lastManual=value;ready()}
  })
  const observer=new Observer(()=>{if(locate()!==view)schedule()})
  observer.observe(doc.body,{childList:true,subtree:true})
  ready()
  return {
    refresh:apply,
    status:()=>({attached:!!view,owned,manual:manual()}),
    stop(){
      if(closed)return
      closed=true
      clearTimeout(timer)
      observer.disconnect()
      unsubscribe()
      for(const event of events)win.removeListener(event,ready)
      view?.removeEventListener('dom-ready',ready)
      release()
    }
  }
}
exports.pluginDidLoad=function(){
  if(controller)return
  controller=createController({win:require('@electron/remote').getCurrentWindow(),store:window.store,doc:document,Observer:MutationObserver})
}
exports.pluginWillUnload=function(){
  controller?.stop()
  controller=null
}
exports.focusMuteStatus=()=>controller?.status()
exports.createController=createController
