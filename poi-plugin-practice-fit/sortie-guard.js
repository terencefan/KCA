'use strict'
const {monitor,unknown,portDamage}=require('./guard')
const observers=new Set()
const offline={mode:'offline',message:'保护未启动',ships:[],wide:false,canDemo:false}
let snapshot=offline,instance
function subscribe(fn){
  observers.add(fn)
  return ()=>observers.delete(fn)
}
function publish(next){
  if(snapshot.mode===next.mode&&snapshot.message===next.message&&snapshot.wide===next.wide&&
     snapshot.canDemo===next.canDemo&&snapshot.ships.length===next.ships.length&&
     snapshot.ships.every((x,i)=>x===next.ships[i]))return
  snapshot=next
  for(const fn of observers){
    try{fn(next)}catch(e){console.warn('舰队助手大破保护面板',e)}
  }
}
function start(){
  if(instance)return
  const host=document.createElement('div')
  host.id='poi-fleet-assistant-sortie-guard'
  host.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;display:none'
  const root=host.attachShadow({mode:'closed'})
  root.innerHTML=`
  <style>
  *{box-sizing:border-box;font:14px/1.5 "Microsoft YaHei",sans-serif;color:white}
  [hidden]{display:none!important}
  aside{position:absolute;inset:0 auto 0 0;width:53%;background:#380811ab;border:3px solid #ff7066;
    display:flex;align-items:center;justify-content:center;pointer-events:auto;overflow:auto;overscroll-behavior:contain}
  section{margin:auto;padding:16px;width:min(94%,420px);background:#27171bf5;border-radius:12px}
  strong{font-size:20px;font-weight:bold;color:#ffafa6}
  p{white-space:pre-line;overflow-wrap:anywhere}
  button{min-width: min(100%,220px);cursor:pointer;background:#482e35;border:1px solid #bb868b;border-radius:6px;padding:6px 12px;touch-action:none;user-select:none}
  button:hover{background:#693b40}
  small{position:absolute;left:2px;top:2px;padding:1px 5px;background:#093b3de6;color:#bdfff3;font-size:11px;border-radius:3px}
  </style>
  <small>进击保护 · 待机</small>
  <aside hidden><section role="alert"><strong>进击已遮挡</strong><p></p>
  <div></div><br><button type="button">申请解除保护</button></section></aside>`
  const el=q=>root.querySelector(q)
  const mask=el('aside'),badge=el('small'),button=el('button')
  document.body.appendChild(host)
  let timer,armed=false,since=null,frame,locked=false,wide=false,previous='',demo=false
  let reason='',released=false,present=false,unsubscribe
  const read=()=>window.store?.getState?.()??require('views/create-store').getStore()
  function sync(){
    let s
    try{s=read()}catch{}
    const flags=s?.sortie?.sortieStatus
    const atPort=Array.isArray(flags)&&flags.length===4&&flags.every(x=>x===false||x===0)
    const damage=atPort?portDamage(s):null
    const ships=damage||[]
    let mode,message
    if(!present){mode='waiting';message='等待游戏窗口'}
    else if(demo){mode='demo';message='本地遮挡演示'}
    else if(locked){mode=reason===unknown?'unknown':'danger';message=reason}
    else if(released){mode='released';message='本次保护已解除'}
    else if(flags?.some(Boolean)){mode='sortie';message='出击中，等待本战结算'}
    else if(!damage){mode='waiting';message='等待舰队数据'}
    else{mode='ready';message=ships.length?'编队中有大破舰，请先修理或换舰':'母港待机'}
    if(!locked){
      const warn=released||ships.length>0||mode==='waiting'
      badge.textContent=released?message:ships.length?'大破保护 · '+ships[0]+(ships.length>1?' 等 '+ships.length+' 艘':''):
        '大破保护 · '+(mode==='sortie'?'出击中':mode==='waiting'?'等待数据':'待机')
      badge.style.background=warn?'#9e2828':''
    }
    publish({mode,message,ships,wide,canDemo:present&&atPort&&(mode==='ready'||mode==='demo')})
  }
  function reset(){
    clearTimeout(timer)
    since=null
    armed=false
    button.textContent=demo?'结束演示':'申请解除保护'
  }
  function layout(){
    const rect=document.querySelector('webview.kancolle-webview')?.getBoundingClientRect()
    present=rect?.width>0 && rect.height>0
    const key=present?[rect.left,rect.top,rect.width,rect.height].join(','):'missing'
    if(key===previous) return
    previous=key
    host.style.display=present?'block':'none'
    if(!present){wide=false;reset();sync();return}
    wide=Math.abs(rect.width/rect.height-5/3)>0.035
    Object.assign(host.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'})
    mask.style.width=wide?'100%':'53%'
    el('div').textContent=wide?'窗口比例异常，已全屏遮挡。请先恢复标准布局。':'请核对游戏文字，选择右侧「撤退」。解除后可误点进击，有沉船风险。'
    reset()
    sync()
  }
  function loop(){
    if(host.isConnected===false)document.body.appendChild(host)
    layout()
    frame=requestAnimationFrame(loop)
  }
  function display(text,test=false,override=false){
    reason=text
    demo=test
    released=override
    locked=Boolean(reason)
    reset()
    layout()
    el('strong').textContent=reason===unknown?'血量未核实 · 暂停进击':'进击已遮挡'
    el('p').textContent=reason
    mask.hidden=!locked
    badge.hidden=locked
    sync()
  }
  function toggleDemo(){
    if(demo){display('');return true}
    sync()
    if(locked||!snapshot.canDemo)return false
    display('本地演示 · 模拟大破  5/20\n不会操作游戏。',true)
    return true
  }
  button.onclick=()=>{
    if(demo) return display('')
    if(armed || !locked) return
    armed=true
    button.textContent='确认风险 · 再长按 2 秒后松开'
    timer=setTimeout(reset,9000)
  }
  button.onpointerdown=e=>{
    if(!armed || e.button!==0 || !e.isPrimary) return
    since=performance.now()
    button.setPointerCapture(e.pointerId)
    clearTimeout(timer)
    timer=setTimeout(()=>{button.textContent='松开解除本次保护'},2000)
  }
  button.onpointercancel=reset
  button.onpointerup=e=>{
    if(since===null) return
    const r=button.getBoundingClientRect()
    if(performance.now()-since<2000 || e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom){
      reset()
      return
    }
    display('',false,true)
  }
  const handle=monitor(read,display)
  const receive=e=>handle(e.type,e.detail?.path)
  const test=e=>{
    if(e.ctrlKey && e.shiftKey && e.code==='KeyG' && !e.repeat)toggleDemo()
  }
  const listeners={'game.request':receive,'game.response':receive,'network.error':receive,blur:reset,keydown:test}
  for(const [k,v] of Object.entries(listeners)) window.addEventListener(k,v,true)
  instance={toggleDemo,stop(){
    for(const [k,v] of Object.entries(listeners)) window.removeEventListener(k,v,true)
    unsubscribe?.()
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    host.remove()
    instance=null
    publish(offline)
  }}
  loop()
  if(window.store?.subscribe){
    let prev
    unsubscribe=window.store.subscribe(()=>{
      const s=read()
      const refs=[s.info?.fleets,s.info?.ships,s.info?.repairs,s.sortie?.sortieStatus,s.const?.$ships]
      if(prev&&refs.every((r,i)=>r===prev[i]))return
      prev=refs
      sync()
    })
  }
  try{
    display(read()?.sortie?.sortieStatus?.some(Boolean) ? unknown : '')
  }catch{ display(unknown) }
}
module.exports={pluginDidLoad:start,pluginWillUnload(){instance?.stop()},status:()=>snapshot,
  subscribe,toggleDemo:()=>instance?.toggleDemo()??false}

