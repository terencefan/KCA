'use strict'
const guard=require('../sortie-guard')
const labels={
 offline:'未启动',waiting:'等待连接',ready:'已启用',sortie:'出击中',
 danger:'已遮挡进击',unknown:'耐久未核实',released:'本次已解除',demo:'演示中'
}

// Keep the disclosure outside the tab body so changing tabs or showing a
// demo never replaces a draft, invalidates a preview or hides guard status.
module.exports=function guardView({h,panel,button}){
 const {mode='offline',ships=[],message,wide,canDemo}=panel.state.guard||guard.status?.()||{}
 const demo=mode==='demo'
 const alert=ships.length>0||['offline','danger','unknown','released'].includes(mode)
 const tone=alert?'risk':wide||mode==='waiting'?'caution':'normal'
 const showDemo=demo||canDemo&&mode==='ready'
 const toggle=()=>{
  // A real battle can replace the preview between rendering and clicking.
  const current=guard.status()
  if(current.mode===mode&&(demo||mode==='ready'&&current.canDemo))guard.toggleDemo()
 }
 return h('details',{className:'pf-guard pf-guard-'+tone},
  h('summary',null,
   h('span',{'aria-live':alert?'assertive':'polite','aria-atomic':true},
    '大破保护 · '+(labels[mode]||labels.offline),
    ships.length>0&&h('span',{className:'pf-guard-count'},ships.length+' 艘大破'))),
  h('div',{className:'pf-guard-body'},
   message&&h('div',null,message),
   ...ships.map((line,key)=>h('div',{key,className:'pf-guard-ship'},line)),
   wide&&h('small',null,'游戏窗口比例异常，触发保护时将遮挡整个游戏区域。'),
   showDemo&&button(demo?'结束演示':'演示进击遮挡',toggle),
   showDemo&&h('small',null,'演示只显示本地遮挡，不会操作游戏。')))
}
