const h=require('react').createElement
const css=require('fs').readFileSync(require('path').join(__dirname,'panel.css'),'utf8')
const gear=require('./gear')
const guardView=require('./guard')
const modules={fleet:require('./fleet'),gear,locks:gear.lockView,quest:require('./quest'),expedition:require('./expedition'),settings:require('./settings')}
modules.atlas=require('./atlas')
const labels={fleet:'编成',gear:'换装',locks:'上锁',quest:'任务',expedition:'远征',atlas:'图鉴',settings:'设置'}
const hints={fleet:'选择编成操作，先预演再确认。',gear:'读取舰队或粘贴装备清单。',locks:'按装备实例编号预演，只上锁，跳过已锁项。',quest:'选择任务操作后核对编号。',expedition:'选择模式查看舰位和装备变更。',settings:'设置仅影响后续操作。'}
const confirm=p=>p.kind==='quest'?({accept:'确认接取',cancel:'确认取消任务',submit:'确认交付本项任务'})[p.op]:
 p.kind==='expeditionMode'?(p.dispatch?'切换、补给并派遣':'切换并补槽'):
 ({equipmentLocks:'确认上锁',expeditions:'补给并派遣',supply:'确认补给',quests:'确认接取',formation:'确认编成',preset:'确认展开'})[p.kind]||'确认换装'
const box=(cls,...args)=>h('div',{className:cls},...args)
const grid=(...items)=>box('pf-grid',...items)
function card(title,tag,...items){
 const wide=items.at(-1)===true
 if(wide)items.pop()
 return box('pf-card'+(wide?' pf-wide':''),box('pf-row',h('strong',null,title),h('span',{className:'pf-tag'},tag)),
 ...items.map(x=>typeof x==='string'?h('small',null,x):x))
}
module.exports=function render(panel,state,stop,pref){
 const {busy,p,input='',report,msg,tab='fleet'}=panel.state
 const button=(title,onClick,cls='',disabled=false)=>h('button',{className:cls,type:'button',onClick,disabled:!!busy||disabled},title)
 const preview=obj=>panel.setState({input:JSON.stringify(obj),p:null,report:null,expected:null},()=>panel.preview())
 const edit=changes=>panel.setState({p:null,report:null,expected:null,msg:hints[tab],...changes})
 const call=(to,action,...args)=>{
  if(busy)return
  if(to==='atlas')return modules.atlas.open(panel,state)
  const invoke=()=>{if(action)modules[to].actions[action](ctx,...args)}
  if(to===tab)return invoke()
  const drafts={...panel.state.drafts,[tab]:input}
  panel.setState({tab:to,drafts,input:drafts[to]||'',p:null,expected:null,report:null,msg:hints[to]},invoke)
 }
 const editor=(title,placeholder,help,example,open=false)=>h('details',{className:'pf-card pf-wide',key:tab,open:open||undefined},
  h('summary',null,title+' · JSON'),h('small',null,help),example&&h('code',null,example),
  h('textarea',{'aria-label':title,disabled:busy,placeholder,value:input,onChange:e=>edit({input:e.target.value})}),
  grid(button('重新预演',()=>panel.preview(),'accent',!input.trim()),button('交叉验算',()=>panel.verify(),'',!input.trim())))
 const ctx={panel,state,stop,pref,h,p,busy,call,button,grid,card,editor,edit,preview}
 const mod=modules[tab],mode=p?.kind==='expeditionMode'
 const text=msg==='请在第一舰队改装页预览。支持第 1–4 队。'||!msg?hints[tab]:msg
 const status=busy?'执行中':p?.blocks.length?'受阻':p?.tasks.length?'待确认':p?'无变更':report?'已核对':'就绪'
 const plan=p&&box('pf-card pf-wide',box('pf-row',h('strong',null,'操作预演'),h('span',{className:'pf-tag'},'变更 '+p.tasks.length+' 项')),
 mode&&box('pf-row',h('small',null,'舰位 '+p.changes.reduce((a,c)=>a+c.tasks.length,0)+' · 补槽 '+p.fit.tasks.length),
 h('label',null,h('input',{type:'checkbox',disabled:busy,checked:p.dispatch,onChange:e=>preview({expeditionMode:p.mode,dispatch:e.target.checked})}),'切换后补给并派遣')),
 !p.kind&&h('small',null,(p.sortie?'出击装备实例 · ':'闲置库存预留 · ')+p.allocations.map(a=>'#'+a[2]).join(' ')),
 ...p.blocks.map(x=>box('pf-line warn',x)),...p.rows.map(x=>box('pf-line',x)))
 return h('section',{className:'pf-shell'},h('style',null,css),
 box('pf-header',box('pf-row',h('h4',null,'舰队助手'),box('pf-row',h('span',{className:'pf-tag'},status),
 h('button',{type:'button',disabled:!!busy||!!panel.state.refreshing,title:'重载助手界面，更新母港快照和已打开的图鉴，不刷新游戏',
 onClick:()=>require('./refresh').refresh(panel,state)},panel.state.refreshing?'刷新中…':'刷新'))),
 guardView(ctx),
 h('nav',{'aria-label':'舰队助手功能'},...Object.keys(labels).map(k=>h('button',{key:k,disabled:busy,'aria-pressed':tab===k,onClick:()=>call(k)},labels[k])))),
 h('div',{className:'pf-body',key:tab},...(mod.view||mod)(ctx),plan,
 report?.length>0&&box('pf-card pf-wide',h('strong',null,'核对结果'),...report.map(r=>box('pf-line '+r.level,({ok:'通过',warn:'提醒',error:'不符',unknown:'未验'}[r.level]||'提示')+' · '+r.text)))),
 box('pf-footer',h('div',{role:'status'},text),box('pf-actions',
 busy?h('button',{onClick:stop,className:'danger'},'停止 · Esc'):
 p&&grid(button('交叉验算',()=>panel.verify()),button(confirm(p),()=>panel.run(),p.op==='submit'||p.op==='cancel'?'danger':'primary',!!p.blocks.length||!p.tasks.length)))))
}
