const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const path=require('node:path')
const dir=path.join(__dirname,'ui')
const entry=path.join(dir,'panel.js')
const load=require('node:module').createRequire(entry)
const h=(tag,props,...children)=>({tag,props,children})
const mod={}
vm.runInNewContext(fs.readFileSync(entry,'utf8'),{
 module:mod,__dirname:dir,require:k=>k==='react'?{createElement:h}:load(k)
})
const calls=[]
const panel={
 state:{input:'fleet draft'},
 setState(changes,cb){Object.assign(this.state,changes);cb?.()},
 preview(){calls.push(JSON.parse(this.state.input))},
 loadList(teams){this.state.input='gear '+teams.join(',')},
 run(){assert.fail('preview must not execute')}
}
const stock={
 info:{ships:{1:{api_id:1,api_ship_id:10,api_slot:[-1],api_slot_ex:72}},airbase:[],equips:{
  71:{api_id:71,api_slotitem_id:3,api_level:9,api_locked:0},
  72:{api_id:72,api_slotitem_id:3,api_level:0,api_locked:1}
 }},
 const:{$ships:{10:{api_name:'A'}},$equips:{3:{api_id:3,api_name:'X'}}}
}
const draw=()=>mod.exports(panel,()=>stock,()=>{})
function nodes(x){
 return x?.tag?[x,...x.children.flatMap(nodes)]:[]
}
const buttons=()=>nodes(draw()).filter(n=>n.tag==='button')
function click(text){
 const b=buttons().find(n=>n.children[0]===text)
 assert.ok(b&&!b.props.disabled,text)
 b.props.onClick()
}
click('读取第一队')
assert.equal(panel.state.tab,'gear')
assert.equal(panel.state.input,'gear 1')
click('编成')
assert.equal(panel.state.input,'fleet draft')
click('远征')
buttons().find(b=>b.children[0]?.tag==='strong').props.onClick()
assert.deepEqual(calls.pop(),{expeditionMode:'online',dispatch:false})
click('查看关联任务')
assert.equal(panel.state.tab,'quest')
assert.equal(calls.pop().quest.op,'accept')
panel.state.p={kind:'quest',op:'accept',tasks:[1],blocks:['满'],rows:[]}
assert.ok(buttons().find(b=>b.children[0]==='确认接取').props.disabled)
click('换装')
assert.equal(panel.state.input,'gear 1')
assert.equal(panel.state.p,null)
click('上锁')
const typeIds=value=>nodes(draw()).find(n=>n.props?.['aria-label']==='装备实例编号').props.onChange({target:{value}})
const disabled=text=>buttons().find(b=>b.children[0]===text)?.props.disabled
const detachOption=()=>nodes(draw()).find(n=>n.props?.type==='checkbox').props
assert.equal(detachOption().checked,false)
assert.ok(disabled('预演上锁'))
typeIds('#71，\n72')
click('预演上锁')
const input=calls.pop()
assert.deepEqual(input,{equipmentLocks:[
 {id:71,type:3,level:9,owner:0,slot:0},
 {id:72,type:3,level:0,owner:1,slot:'EX'}
]})
const engine=require('./engine')
const lockPlan=()=>engine.preview(stock,JSON.stringify(input))
const plan=lockPlan()
assert.equal(plan.kind,'equipmentLocks')
assert.deepEqual(plan.tasks.map(t=>t.id),[71])
panel.state.p=panel.state.expected=plan
assert.equal(disabled('确认上锁'),false)
assert.equal(disabled('核对上锁状态'),false)
panel.verify=p=>assert.equal(p,plan)
click('核对上锁状态')
detachOption().onChange({target:{checked:true}})
assert.equal(panel.state.p,null)
assert.equal(detachOption().checked,true)
click('预演上锁')
const permitted=calls.pop()
assert.deepEqual(permitted,{...input,detachForLocks:true})
const approved=engine.preview(stock,permitted)
assert.notEqual(approved.stamp,plan.stamp)
assert.equal(approved.input.detachForLocks,true)
assert.match(approved.rows[1],/已锁/)
typeIds(JSON.stringify(permitted))
assert.equal(detachOption().checked,false)
const before=calls.length
click('预演上锁')
assert.equal(calls.length,before)
detachOption().onChange({target:{checked:true}})
click('预演上锁')
assert.deepEqual(calls.pop(),permitted)
assert.throws(()=>engine.preview(stock,{supply:true,detachForLocks:true}))
stock.info.equips[71].api_locked=1
panel.state.p=lockPlan()
assert.ok(disabled('确认上锁'))
assert.notEqual(panel.state.p.stamp,plan.stamp)
assert.throws(()=>engine.preview(stock,{...input,supply:true}))
const total=calls.length
for(const raw of ['#71 #71','-1','7.1','1e2','0','999','71abc','{"quest":{}}','{"equipmentLocks":[],"supply":true}']){
 typeIds(raw)
 assert.equal(panel.state.p,null)
 assert.ok(disabled('核对上锁状态'))
 click('预演上锁')
 assert.equal(calls.length,total)
}
typeIds(JSON.stringify(input))
click('预演上锁')
assert.deepEqual(calls.pop(),input)
click('换装')
assert.equal(panel.state.input,'gear 1')
click('设置')
const service=require('./sortie-guard')
const prior={status:service.status,toggleDemo:service.toggleDemo}
const textOf=x=>typeof x==='string'?x:x?.children?.map(textOf).join('')||''
const protection=()=>nodes(draw()).find(x=>x.tag==='details'&&x.props?.className?.startsWith('pf-guard '))
try{
 let toggled=0,live={mode:'ready',ships:['第1舰队 · 5号 舰名 10/52 · 入渠中'],canDemo:true}
 service.status=()=>live
 service.toggleDemo=()=>{toggled++;return true}
 const draft=panel.state.input
 panel.state.p=plan
 panel.state.guard=live
 assert.match(textOf(protection()),/大破保护 · 已启用1 艘大破.*10\/52 · 入渠中/)
 click('演示进击遮挡')
 panel.state.guard=live={mode:'demo'}
 const endDemo=buttons().find(x=>x.children[0]==='结束演示')
 endDemo.props.onClick()
 assert.equal(toggled,2)
 live={mode:'danger',message:'第1舰队 · 5号 舰名 10/52',wide:true}
 endDemo.props.onClick()
 assert.equal(toggled,2)
 panel.state.guard=live
 assert.match(textOf(protection()),/已遮挡进击.*10\/52.*窗口比例异常/)
 assert.ok(!nodes(protection()).some(x=>x.tag==='button'))
 assert.equal(panel.state.input,draft)
 assert.equal(panel.state.p,plan)
 delete panel.state.guard
 live={mode:'offline'}
 assert.match(textOf(protection()),/未启动/)
 panel.state.p=null
 panel.state.guard={mode:'ready',canDemo:true}
}finally{Object.assign(service,prior)}
panel.state.busy=true
assert.deepEqual(buttons().filter(x=>!x.props.disabled).map(b=>b.children[0]),['停止 · Esc'])
console.log('UI module calls, draft isolation, preview and stop controls passed')
