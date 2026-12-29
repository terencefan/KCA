exports.actions={transport:({preview})=>preview({quest:{op:'accept',ids:[404,434,438,439,444,447]}})}
exports.view=({h,panel,state,button,grid,card,preview,call,editor,edit,busy})=>{
 const cancel=()=>{
  const ids=Object.values(state().info.quests.activeQuests).map(x=>x.detail)
   .filter(q=>q.api_state===2&&[2,8,9,10].includes(q.api_category)).map(q=>q.api_no)
  if(ids.length)preview({quest:{op:'cancel',ids}})
  else edit({msg:'没有可取消的进行中出击任务'})
 }
 const ids=panel.state.questIds||''
 return [card('按编号操作','先预演',h('input',{type:'text',placeholder:'任务编号，用逗号分隔',value:ids,disabled:busy,onChange:e=>edit({questIds:e.target.value})}),
 grid(...Object.entries({accept:'接取',cancel:'取消',submit:'交付'}).map(([op,label])=>button(label,()=>preview({quest:{op,ids:ids.trim().split(/[,，\s]+/).map(Number)}}),op==='submit'?'danger':'',!ids.trim()))),
 '取消和交付只查进行中。交付限一项，需单独确认。'),
 card('常用任务','批量预演',button('接运输护卫任务',()=>call('quest','transport'),'accent'),button('取消进行中的出击任务',cancel),'保留已达成任务，不领取奖励。'),
 editor('自定义任务','{"quests":["奇跡の駆逐艦"]}','可按完整任务名预演。任务及预设识别使用本地 OCR。')]
}