module.exports=({h,panel,edit,busy,card,pref})=>{
 const review=panel.state.review!==false
 return [card('换装复核','本地识别',h('label',null,h('input',{type:'checkbox',role:'switch',checked:review,disabled:busy,onChange:e=>{
 const review=e.target.checked;localStorage.setItem(pref,review?'on':'off');edit({review,msg:'复核设置已保存'})
 }}),'启用 OCR 复核'),h('select',{'aria-label':'复核方式',value:panel.state.ocr,disabled:busy||!review,onChange:e=>edit({ocr:e.target.value})},h('option',{value:'gpu'},'PP-OCRv6 · RTX 3080'),h('option',{value:'win'},'Windows 日语 OCR'))),
 card('改造等级提醒','自动','每艘舰每阶段提醒一次。特殊材料以游戏改造页为准。',
 h('details',null,h('summary',null,'最近 20 条提醒'),...require('../remodel-alert').history().map((text,key)=>h('div',{key},text)))),
 card('操作保护','始终启用','预演后需要单独确认。执行中按 Esc 或将鼠标移入游戏可停止。','窗口失焦会暂停，返回后重新核对。')]
}