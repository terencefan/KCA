'use strict'
// The guard belongs to this plugin, even when its panel has never been opened.
const guard=require('./sortie-guard')
const owned=new Map()
function start(){
 guard.pluginDidLoad()
 for(const key of ['remodel-alert','focus-mute']){
  if(owned.has(key))continue
  try{
   if(key==='focus-mute'){
    const old=require('path').join(require('@electron/remote').app.getPath('userData'),'plugins-extra','node_modules','poi-plugin-focus-mute','index.js')
    if(require('fs').existsSync(old))continue
   }
   const mod=require('./'+key)
   mod.pluginDidLoad()
   owned.set(key,mod)
  }catch(e){console.warn('舰队助手服务启动失败',key,e)}
 }
}
function stop(){
 guard.pluginWillUnload()
 for(const [key,mod] of owned){
  try{mod.pluginWillUnload()}catch(e){console.warn('舰队助手服务卸载失败',key,e)}
 }
 owned.clear()
}
module.exports={start,stop,guard}
