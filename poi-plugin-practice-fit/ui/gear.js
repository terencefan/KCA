exports.actions={
 load:({panel},teams)=>panel.loadList(teams),
 check:({panel},n)=>{
  const lines=require('../slot-check').checkDeck(n)
  panel.setState({p:null,expected:null,msg:lines.length?'请核对以下舰位':'第'+n+'队没有空槽',report:lines.map(text=>({text,level:'warn'}))})
 }
}
exports.view=({card,button,grid,preview,call,editor})=>[
 card('装备清单','读取实装',grid(button('第一队',()=>call('gear','load',[1])),button('全部舰队',()=>call('gear','load',[1,2,3,4]))),
 button('第一队同型号高星替换',()=>preview({upgradeStars:true}),'accent')),
 card('出击前检查','空置装备槽',grid(...[1,2,3,4].map(n=>button('第 '+n+' 队',()=>call('gear','check',n)))),'仅读取 POI 装备数据，不会换装或出击。'),
 editor('换装清单','粘贴 JSON，或先读取舰队。null 保持原槽。','出击借装依次指定第一队舰船实例、槽号（从 1 开始）、装备实例。预演会显示来源。','{"sortie":[{"id":3994,"slot":3,"item":35508}]}',true)
]

function lockInput(state,text){
 const raw=text.trim()
 if(raw.startsWith('{')){
  const input=JSON.parse(raw)
  if(Object.keys(input).some(k=>k!=='equipmentLocks'&&k!=='detachForLocks')||!Array.isArray(input.equipmentLocks))throw Error('请单独提供 equipmentLocks 清单')
  return input
 }
 const parts=raw.split(/[,，、;；\s]+/).filter(Boolean)
 if(!parts.length||parts.some(t=>!/^#?[1-9]\d*$/.test(t)))throw Error('请填写装备实例编号，用逗号或换行分隔。')
 return require('../equipment-lock-plan').fromIds(state(),parts.map(t=>Number(t.replace(/^#/,''))))
}
exports.lockView=({panel,state,h,card,button,grid,preview,edit,busy})=>{
 const {lockDraft='',expected,detachForLocks=false}=panel.state
 const prepare=()=>{
  try{
   const input=lockInput(state,lockDraft)
   if('detachForLocks' in input&&input.detachForLocks!==detachForLocks)throw Error('清单中的卸装选项与勾选状态不一致，请核对。')
   if(detachForLocks)input.detachForLocks=true
   preview(input)
  }
  catch(e){edit({msg:e.message,input:''})}
 }
 return [
  card('批量上锁','跳过已锁项',
   '粘贴 POI 装备实例编号，支持 # 前缀、逗号或换行。也可粘贴完整的 equipmentLocks 清单。',
   h('textarea',{'aria-label':'装备实例编号',placeholder:'每件装备一个实例编号，请勿使用图鉴编号',value:lockDraft,disabled:busy,
    onChange:e=>edit({lockDraft:e.target.value,detachForLocks:false,input:''})}),
   h('label',null,h('input',{type:'checkbox',disabled:busy,checked:detachForLocks,
    onChange:e=>edit({detachForLocks:e.target.checked,input:''})}),'允许卸下清单中的装舰装备，上锁后留在仓库'),
   grid(button('预演上锁',prepare,'accent',!lockDraft.trim()),
    button('核对上锁状态',()=>panel.verify(expected),'',expected?.kind!=='equipmentLocks')),
   '请核对型号、星级与持有舰。确认后只给清单中的未锁装备上锁。',true)
 ]
}
