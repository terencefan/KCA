const assert=require('node:assert/strict')
const {preview}=require('./engine')
const q=(api_no,api_type,api_category,api_state)=>({api_no,api_type,api_category,api_state,api_title:'test'+api_no})
const list=[q(966,4,9,1),q(945,5,9,1),q(1014,4,10,1),q(933,4,9,2),q(944,5,9,3)]
const s={ext:{'poi-plugin-quest-info-2':{_:{questList:list}}},info:{quests:{activeQuests:list.slice(3).map(detail=>({detail})),activeCapacity:4}}}
const plan=(op,...ids)=>preview(s,{quest:{op,ids}})
assert.deepEqual(plan('accept',966,1014).tasks.map(t=>t.filter),[[252,1],[252,1]])
assert.equal(plan('accept',933).tasks.length,0)
assert.ok(plan('accept',966,1014,945).blocks.length)
assert.deepEqual(plan('cancel',933).tasks[0].filter,[148,0])
assert.throws(()=>plan('cancel',944))
assert.throws(()=>plan('submit',933))
assert.throws(()=>plan('submit',944,933))
assert.equal(plan('submit',944).tasks.length,1)
assert.deepEqual(plan('accept',966,945).tasks.map(t=>t.filter),[[122,1],[122,1]])
const rows=Array.from({length:6},(_,i)=>q(301+i,1,3,1))
assert.equal(require('./quest').estimate([...list,...rows],{id:306,filter:[122,2]},'accept'),2)
console.log('quest plan tests passed')
const {romanCandidate}=require('./quest')
const t={id:358,name:'「TaffyIII」Thisisadrill!'}
const one=[{api_no:358,api_title:'「TaffyⅢ」 This is a drill!'}]
assert(romanCandidate('「TaffyIThisisadrill!',t,one))
assert(romanCandidate('「TaffyⅢ」Thisisadrill!',t,one))
assert(!romanCandidate('「TaffyIV」Thisisadrill!',t,one))
assert(!romanCandidate('「TaffyIThisisadrill!',t,one.concat({api_no:359,api_title:'「TaffyⅠ」 This is a drill!'})))
const quest=require('./quest'),D=require('./driver')
assert.deepEqual(quest.rowOrder(rows,{id:304,filter:[122,2]},'accept'),[3,0,1,2,4])
assert.deepEqual(quest.rowOrder(rows,{id:999,filter:[122,2]},'accept'),[0,1,2,3,4])
assert.deepEqual(quest.rowOrder(rows,t,'cancel'),[0,1,2,3,4])
// Same-page acceptance must still identify the title if the estimate is wrong.
async function batch(order,stale=false){
 const available=rows.slice(0,5).map(x=>({...x}))
 const state={ext:{'poi-plugin-quest-info-2':{_:{questList:available}}},info:{quests:{activeQuests:[],activeCapacity:5}}}
 const plan=preview(state,{quest:{op:'accept',ids:[303,305]}})
 const frame=new Uint8Array(720*432).fill(255)
 frame.rgb=new Uint8Array(frame.length*4)
 for(let x=471;x<500;x++)frame.rgb[(72*720+x)*4]=255
 let reads=0,captures=0
 const original={session:D.session,match:D.match,maybe:D.maybe}
 try{
  D.match=(_,k)=>k==='questTitle'
  D.maybe=async(_,x,y)=>{reads++;return available[order[Math.round((y-99)/61.2)]].api_title}
  D.session=()=>({
   see:async()=>{captures++;return frame},
   click:async([x,y],valid,delay,arrived,gear,mode)=>{
    assert.equal(mode,'quest')
    assert(valid(frame))
    const detail=available[order[Math.round((y-125)/61.2)]]
    detail.api_state=2
    state.info.quests.activeQuests.push({detail})
    frame[y*720+650]=0
    assert(arrived(frame))
    if(stale)state.info.quests.activeQuests.pop()
    return frame
   }
  })
  await quest.run(null,()=>state,plan,{},()=>{})
  assert.deepEqual(state.info.quests.activeQuests.map(x=>x.detail.api_no),[303,305])
  assert.equal(captures,1)
  return reads
 }finally{Object.assign(D,original)}
}
// The running tab can compact in place or leave a cleared badge until refresh.
async function cancelBatch({order=[403,428,437,438,440,442,503,965],ids=[403,428,437,438,440,442],compact=true,drift=false}={}){
 const rows=order.map(id=>q(id,1,4,2))
 const quests={activeQuests:rows.map(detail=>({detail})),activeCapacity:8}
 const state={ext:{'poi-plugin-quest-info-2':{_:{questList:rows}}},info:{quests}}
 const plan=preview(state,{quest:{op:'cancel',ids}})
 const makeFrame=()=>{
  const f=new Uint8Array(720*432).fill(255)
  f.rgb=new Uint8Array(f.length*4)
  f.visible=rows.filter(x=>!compact||x.api_state>1).slice(0,5)
  f.visible.forEach((row,j)=>{
   const dy=Math.round(j*61.2)
   if(row.api_state===2)f[(125+dy)*720+651]=0
   const start=(99+dy)*720+191
   f.fill(10+order.indexOf(row.api_no)*20,start,start+321)
   for(let y=1;y<16;y++)f.copyWithin(start+720*y,start,start+321)
  })
  return f
 }
 let frame=makeFrame(),captures=0,reads=0
 const clicked=[],original={session:D.session,match:D.match,maybe:D.maybe}
 try{
  D.match=(_,k)=>k==='questTitle'
  D.maybe=async(f,x,y)=>{reads++;return f.visible[Math.round((y-99)/61.2)]?.api_title||''}
  D.session=(_,state,{guard})=>({
   see:async()=>{captures++;return frame},
   click:async([x,y],valid,delay,arrived,gear,mode)=>{
    assert.equal(mode,'quest')
    assert(delay<=650)
    guard(state())
    assert(valid(frame))
    const row=frame.visible[Math.round((y-125)/61.2)]
    assert.equal(row.api_no,ids[clicked.length])
    clicked.push(row.api_no)
    row.api_state=1
    quests.activeQuests=quests.activeQuests.filter(a=>a.detail!==row)
    guard(state())
    assert(!arrived(frame),'old screen must not confirm a cancellation')
    frame=makeFrame()
    assert(arrived(frame))
    if(drift)quests.activeQuests.pop()
    return frame
   }
  })
  await quest.run(null,()=>state,plan,{},()=>{})
  assert.deepEqual(clicked,ids)
  assert.equal(captures,1)
  return reads
 }finally{Object.assign(D,original)}
}
;(async()=>{
 assert.equal(await batch([0,1,2,3,4]),2)
 assert.ok(await batch([2,1,0,4,3])>2)
 await assert.rejects(batch([0,1,2,3,4],true),/未确认/)
 assert.equal(await cancelBatch(),6)
 assert.equal(await cancelBatch({order:[403,428,437],ids:[403,428,437]}),3)
 assert.equal(await cancelBatch({order:[403,428,437],ids:[403,428],compact:false}),2)
 assert.ok(await cancelBatch({order:[965,428,403],ids:[403,428]})>2)
 await assert.rejects(cancelBatch({drift:true}),/任务状态变化/)
 console.log('quest same-page, fallback and stale state checks passed')
})().catch(e=>{console.error(e);process.exitCode=1})
