'use strict'
// Reload view code only. The execution engine, guard and store subscriptions stay live.
function reloadViews(){
 const ids=['panel','fleet','gear','guard','quest','expedition','settings'].map(k=>require.resolve('./'+k))
 const old=ids.map(id=>require.cache[id])
 try{
  for(const id of ids)delete require.cache[id]
  return require('./panel')
 }catch(e){
  ids.forEach((id,i)=>{if(old[i])require.cache[id]=old[i];else delete require.cache[id]})
  throw e
 }
}
async function refresh(panel,state,reload=reloadViews,sync=require('./atlas').refresh){
 if(panel.state.busy||panel.state.refreshing)return
 panel.setState({refreshing:true,msg:'正在刷新舰队助手和图鉴…'})
 let msg
 try{
  reload()
  const s=state()
  if(!s.info?.basic?.api_member_id||s.sortie?.sortieStatus?.some(Boolean)){
   msg='助手界面已刷新 · 请回母港后刷新图鉴库存'
  }else{
   const opened=await sync(s)
   msg='助手界面和母港快照已刷新'+(opened?' · 图鉴窗口已更新':'')
  }
 }catch(e){msg='刷新未完成 · '+e.message}
 finally{if(!panel.gone)panel.setState({refreshing:false,msg})}
}
module.exports={refresh,reloadViews}
