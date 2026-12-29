const assert=require('node:assert/strict')
const {travelMs}=require('./core')
const {session,remainingWait}=require('./driver')
assert.deepEqual([64,241,490,1200].map(travelMs),[229,344,450,450])
assert.equal(remainingWait(310,180),130)
assert.equal(remainingWait(130,300),0)
global.Image=class {width=1200;height=720;async decode(){}}
const raw=new Uint8Array(720*432*4)
global.document={visibilityState:'visible',elementFromPoint:()=>v,createElement:()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:raw})})})}
const v={isConnected:true,clientWidth:1200,clientHeight:720,getBoundingClientRect:()=>({left:0,top:0,width:1200,height:720}),capturePage:async()=>({toDataURL:()=>''})}
async function test(mode){
 let events=[],changed=false
 const ctl={epoch:0,foreground:()=>!ctl.paused}
 v.sendInputEvent=e=>{
  assert(!ctl.paused)
  events.push(e)
  if(events.length===1){
   ctl.epoch++
   ctl.paused=true
   setTimeout(()=>{changed=mode==='changed';ctl.stop=mode==='stop';ctl.paused=false},90)
  }
 }
 const {click}=session(v,()=>({}),{guard(){}},ctl)
 const result=click([420,210,60,15],()=>!changed,400)
 if(mode==='ok'){
  await result
  const both=events.filter(e=>e.type!=='mouseMove')
  assert.deepEqual(both.map(e=>e.type),['mouseDown','mouseUp'])
  assert.equal(both[0].x,both[1].x)
  assert.equal(both[0].y,both[1].y)
 }else{
  await assert.rejects(result,mode==='stop'?/已停止/:/目标已变化/)
  assert.equal(events.length,1)
 }
}
;(async()=>{for(const mode of ['changed','stop','ok'])await test(mode);console.log('focus, timing, resume and cancellation passed')})().catch(e=>{console.error(e);process.exitCode=1})
