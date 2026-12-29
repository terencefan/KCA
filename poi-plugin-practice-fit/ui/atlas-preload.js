'use strict'
// The isolated atlas can only send goal notifications, never game commands.
const {contextBridge,ipcRenderer}=require('electron')
if(location.protocol==='file:'&&decodeURIComponent(location.pathname).endsWith('/舰队图鉴.html')){
 contextBridge.exposeInMainWorld('fleetInventory',{subscribe:callback=>{
  if(typeof callback==='function')ipcRenderer.on('fleet-atlas-stock',(_event,snapshot)=>callback(snapshot))
 }})
 contextBridge.exposeInMainWorld('fleetGoals',{notify:()=>{
  ipcRenderer.send('fleet-atlas-goals')
 }})
}
