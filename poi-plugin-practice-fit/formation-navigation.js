'use strict'
const D=require('./driver')
const {check}=require('./core')
const supply=require('./supply')
const remodel=f=>D.match(f,'home')&&!D.match(f,'list')&&D.selectedFleet(f,1)&&[0,1,2,3,4,5].some(k=>D.selectedShip(f,k))
const org=f=>D.match(f,'org')&&!D.match(f,'pickTitle')&&!D.match(f,'preset')&&!remodel(f)
async function select(io,plan,f,log=()=>{}){
 const {click,see}=io
 const n=plan.n
 check(Number.isInteger(n)&&n>=1&&n<=4,'编成队号无效')
 // Supply has the same fleet tabs as organization, so test its own headers first.
 if(await supply.supply(f)){
  log('从补给页返回母港，再进入编成')
  f=await supply.leaveSupply(io,f)
 }else if(!org(f)){
  if(remodel(f)){
   log('从第一舰队改装页切换编成')
   const before=f
   await click([20,137,20,17],b=>remodel(b)&&D.same(b,before,305,95,100,22,4),900)
   f=await see()
   check(org(f),'未进入编成页')
  }else if(D.match(f,'questTitle')){
   const before=f
   await click([52,410,45,16],b=>D.match(b,'questTitle')&&!D.match(b,'questHint')&&D.same(b,before,113,96,410,275,4),1450)
   f=await see()
  }else if(n>1&&(require('./expedition').list(f)||D.match(f,'home')&&!D.match(f,'pickTitle')&&!D.match(f,'preset'))){
   const before=f
   await click([42,40,25,23],b=>D.same(b,before,106,63,170,20,5)&&D.same(b,before,309,124,145,50,6),1600)
   f=await see()
  }
 }
 if(!org(f)){
  check(await supply.port(f),'未确认母港，请打开母港或编成页')
  const before=f
  await click([176,125,38,25],b=>D.same(before,b,147,122,63,34,4)&&D.same(before,b,75,308,206,51,5),1500)
  f=await see()
 }
 check(org(f),'未进入编成页')
 const active=b=>org(b)&&require('./actions').cyan(b,106+(n-1)*27,98,21,19)
 if(!active(f)){
  await click([116+(n-1)*27,107,12,10],org,600,active)
  check(active(await see()),'队号未切换')
 }
}
module.exports={select,org,remodel}
