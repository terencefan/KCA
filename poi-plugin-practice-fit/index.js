'use strict'
const React=require('react')
const h=React.createElement
const {plan,verify,snapshot}=require('./config')
const {fleetView}=require('./inventory')
const engine=require('./engine')
const actions=require('./actions')
const {audit}=require('./audit')
const state=()=>window.store.getState()
const pref='poi-plugin-practice-fit.review.v1'
let active
function stop(e){
 if(!active)return
 active.reason??=e?.type==='mouseenter'?'鼠标进入游戏':e?.type==='pointerdown'?'游戏内点击':e?.key==='Escape'?'Esc':e?.type==='click'?'点击停止':'面板关闭'
 active.stop=true
}
class Fit extends React.Component {
 constructor(props){super(props);this.state={review:localStorage.getItem(pref)!=='off',ocr:'gpu',msg:'请在第一舰队改装页预览。支持第 1–4 队。'}}
 componentDidMount(){
  this.gone=false
  this.unsubscribeGuard=services.guard.subscribe(guard=>this.setState({guard}))
  this.setState({guard:services.guard.status()})
 }
 componentWillUnmount(){this.unsubscribeGuard?.();this.gone=true;stop()}
 verify(expected=null){
  let report
  try{
   const st=state(),p=expected||actions.preview(st,this.state.input)
   if(p.kind==='equipmentLocks')return this.setState({report:require('./equipment-lock-plan').report(st,p),msg:'装备锁定状态核对',p:null})
   if(p.kind==='expeditionMode')return this.setState({report:require('./expedition-mode').report(st,p),msg:'远征模式核对',p:null})
   if(p.kind==='supply')return this.setState({report:actions.preview(st,p.input).rows.map(text=>({text,level:text.includes('缺油')?'warn':'ok'})),msg:'补给状态',p:null})
   if(p.kind==='expeditions')return this.setState({report:require('./expedition').report(st,p),msg:'远征状态',p:null})
   if(p.kind==='quest'||p.kind==='quests')throw Error('请通过任务预演核对接取状态')
   if(p.kind)return this.setState({report:require('./result').auditResult(st,p),msg:'编成核对结果',p:null})
   report=verify(st,p,fleetView)
   if(Object.values(st.info.fleets)[0].api_ship[0]===24&&p.entries.some(x=>x.fleet===1)&&require('./core').ids.every((id,k)=>Object.values(st.info.fleets)[0].api_ship[k]===id))report.push(...audit(st).filter(x=>!x.text.startsWith('POI')))
  }catch(e){report=[{level:'unknown',text:e.message}]}
  const severity=['error','unknown','warn'].find(k=>report.some(r=>r.level===k))
  const msg={error:'交叉验算发现不符',unknown:'部分数据无法验证',warn:'装备核对通过，另有提醒'}[severity]||'交叉验算通过'
  this.setState({report,msg,p:null})
 }
 loadList(teams){
  try{this.setState({input:JSON.stringify(snapshot(state(),teams),null,2),p:null,report:null,msg:'已读取实装，编辑清单后执行 Dry run。'})}
  catch(e){this.setState({msg:e.message})}
 }
 preview(){
  try{
   const p=actions.preview(state(),this.state.input)
   if(p.kind==='equipmentLocks'){
    if(!p.input.detachForLocks&&p.tasks.some(t=>t.owner))
     p.blocks.push('清单包含舰上装备。只处理仓库时请移除这些编号，允许卸下时请勾选后重新预演。')
    if(p.input.detachForLocks)for(const owner of new Set(p.tasks.filter(t=>t.owner).map(t=>t.owner))){
     try{require('./equipment-lock-owner').target(state(),owner)}catch(e){p.blocks.push(e.message)}
    }
    const msg=p.blocks.length?'请处理预演中的异常后再试。':!p.tasks.length?'清单装备均已上锁。':
     '第一舰队改装页选中有可用普通槽的已锁舰娘，或打开普通装备选择页。'
    return this.setState({p,expected:p,report:null,msg})
   }
   this.setState({p,expected:p,report:null,msg:p.kind==='expeditionMode'?(p.tasks.length?'从母港启动，按下方差异执行。':'没有需要执行的操作。'):p.kind==='quest'?'请打开任务页并关闭提示。插件自动筛选和翻页。':p.kind==='expeditions'?'母港启动，自动补给后连续派遣。':p.kind==='supply'?'从母港或补给页启动，仅补给缺油弹的队伍。':p.kind==='quests'?'请打开任务全 All → 演习第一页，关闭提示。':p.kind?'请打开编成页，选中目标舰队。':'Dry run 完成。请核对库存、舰位与差异。'})
  }catch(e){this.setState({p:null,expected:null,report:null,msg:e.message})}
 }
 async run(){
  if(active)return
  const v=document.querySelector('webview'),p=this.state.p
  if(!v||document.querySelectorAll('webview').length!==1)return this.setState({msg:'请在 POI 主窗口打开面板'})
  const win=require('@electron/remote').getCurrentWindow()
  const ctl=active={stop:false,ocr:this.state.review===false?false:this.state.ocr}
  const log=msg=>{if(!ctl.paused&&!ctl.stop)ctl.step=msg;if(!this.gone)this.setState({msg})}
  const cancel=e=>{if(e.key==='Escape'||e.type==='pointerdown'&&e.target===v)stop(e)}
  document.addEventListener('keydown',cancel,true)
  document.addEventListener('pointerdown',cancel,true)
  v.addEventListener('mouseenter',stop)

  ctl.epoch=0
  ctl.foreground=()=>win.isFocused()&&document.visibilityState==='visible'
  let timer
  const pause=()=>{
   clearTimeout(timer)
   ctl.paused=true
   ctl.epoch++
   ctl.released=null
   log('已暂停 · 返回 POI 后自动重新核对，按 Esc 停止')
  }
  const resume=()=>{
   clearTimeout(timer)
   timer=setTimeout(()=>{
    if(active===ctl&&ctl.foreground()&&!ctl.stop){
     ctl.paused=false
     log('已返回 POI，正在重新核对')
    }
   },350)
  }
  const visibility=()=>ctl.foreground()?resume():pause()
  win.on('blur',pause)
  win.on('focus',resume)
  document.addEventListener('visibilitychange',visibility)
  if(!ctl.foreground())pause()
  this.setState({busy:true,report:null})
  try{if(actions.preview(state(),this.state.input).stamp!==p.stamp)throw Error("预览已失效，请重新验算");const run=engine.execute
   await run(v,state,p,ctl,log)
   if(!this.gone&&ctl.report)this.setState({report:ctl.report})}
  catch(e){
   const reason=ctl.reason||(e.message==='已停止'?'操作中断':e.message)
   const msg=['已停止',ctl.step,reason].filter(Boolean).join(' · ')
   if(!this.gone)this.setState({msg,report:ctl.report||null})
  }
  finally{
   document.removeEventListener('keydown',cancel,true)
   document.removeEventListener('pointerdown',cancel,true)
   v.removeEventListener('mouseenter',stop)
   clearTimeout(timer)
   win.removeListener('blur',pause)
   win.removeListener('focus',resume)
   document.removeEventListener('visibilitychange',visibility)
   require('./gpu').close();active=null
   if(!this.gone)this.setState({busy:false,p:null})
  }
 }
 render(){return require('./ui/panel')(this,state,stop,pref)}
}
const services=require('./services')
// POI imports this CommonJS entry through import(). Export every hook by
// name so the manager can see the unload hook as well as the load hook.
exports.reactClass=Fit
exports.atlas=require('./atlas')
exports.pluginDidLoad=function(){
 services.start()
 try{exports.atlas.start(window.store)}catch(e){console.warn('图鉴启动失败',e.message)}
}
exports.pluginWillUnload=function(){stop();services.stop();exports.atlas.stop()}



