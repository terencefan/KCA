const {test}=require('node:test')
const assert=require('node:assert/strict')
const {refresh}=require('./ui/refresh')
function mock(){
 const panel={state:{input:'draft',tab:'gear'},setState(p){Object.assign(this.state,p)}}
 const port={info:{basic:{api_member_id:1}}},calls=[]
 return {panel,port,calls,run:()=>refresh(panel,()=>port,()=>calls.push('ui'),s=>{assert.equal(s,port);calls.push('atlas');return true})}
}
test('刷新保留输入与页签，执行中不刷新',async()=>{
 const {panel,calls,run}=mock()
 panel.state.busy=true;await run();assert.deepEqual(calls,[])
 panel.state.busy=false;await run()
 assert.deepEqual(calls,['ui','atlas'])
 assert.equal(panel.state.input,'draft')
 assert.equal(panel.state.tab,'gear')
 assert.equal(panel.state.refreshing,false)
})
test('出击期间和未登录时不覆盖母港快照',async()=>{
 const {port,calls,run}=mock()
 port.sortie={sortieStatus:[true]};await run()
 delete port.sortie;delete port.info.basic;await run()
 assert.deepEqual(calls,['ui','ui'])
})
test('重载失败后恢复可刷新状态',async()=>{
 const {panel,port}=mock()
 await refresh(panel,()=>port,()=>{throw Error('载入失败')},()=>{})
 assert.equal(panel.state.refreshing,false)
 assert.match(panel.state.msg,/载入失败/)
})
