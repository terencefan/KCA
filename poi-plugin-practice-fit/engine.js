'use strict'
const A=require('./actions')
const D=require('./driver')
const {check}=require('./core')
async function navigate(v,state,p,ctl,log){
 const io=D.session(v,state,{guard:s=>check(A.preview(s,p.input).stamp===p.stamp,'计划需更新')},ctl)
 const {click,see}=io
 const {org,select}=require('./formation-navigation')
 let f=await see()
 if(p.kind==='formation'&&require('./formation').canResume(v,p,f))return
 if(p.kind==='formation'&&p.n===1&&p.input?.akashi)
  f=await require('./repair-navigation').dismiss(io,f,log)
 if(p.kind==='formation')return select(io,p,f,log)
 if(p.sortie&&D.match(f,'home')&&D.selectedFleet(f,1)&&
   [0,1,2,3,4,5].some(k=>D.selectedShip(f,k))){
  // Both screens share the fleet header. The remodel card and a selected
  // ship distinguish a ready loadout screen from the formation screen.
  return
 }else if(p.sortie&&org(f)){
  log('切换到改装')
  await click([20,234,21,19],org,900)
  check(D.match(await see(),'home'),'未进入改装')
 }else if(p.sortie&&!D.match(f,'home')){
  const port=async b=>await D.maybe(b,147,122,63,34,.45)==='編成'&&await D.maybe(b,257,189,61,44,.45)==='改装'
  check(await port(f),'请打开改装页')
  log('母港进入改装')
  await click([286,207,35,23],b=>D.same(f,b,147,122,63,34,4)&&D.same(f,b,75,308,206,51,5),1250)
  check(D.match(await see(),'home'),'改装页未就绪')
 }
}
async function execute(v,state,p,ctl,log){
 check(!p.blocks.length&&p.tasks.length&&A.preview(state(),p.input).stamp===p.stamp,'计划为空、受阻或失效')
 if(p.kind==='formation'||p.sortie)await navigate(v,state,p,ctl,log)
 return (p.kind?A.executeAction:D.execute)(v,state,p,ctl,log)
}
module.exports={preview:A.preview,execute,navigate,atlas:require('./atlas')}


