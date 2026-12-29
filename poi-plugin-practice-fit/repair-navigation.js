'use strict'
const {check}=require('./core')

// Never submit a card left open by a previous run. Reopen the planned slot.
async function dismiss(io,screen,log){
 const {confirmation,picker}=require('./formation')
 let f=screen
 if(confirmation(f)){
  log('明石维修 · 退出旧确认窗，重新核对舰位')
  await io.click([223,105,10,8],confirmation,800)
  f=await io.see()
  check(!confirmation(f),'旧确认窗未关闭')
 }
 if(picker(f)){
  log('明石维修 · 关闭旧选舰列表')
  await io.click([180,109,14,8],picker,750)
  f=await io.see()
  check(!picker(f)&&!confirmation(f),'旧选舰列表未关闭')
 }
 return f
}

async function returnPort(io,deck,log,read=require('./driver').maybe){
 log('明石维修 · 编成已核对，返回母港')
 await io.click([45,41,18,18],deck,1750)
 for(let i=0;i<4;i++){
  const label=await read(await io.see(),147,122,63,34,.45)
  if(['編成','编成'].includes(label))return
  if(i<3)await new Promise(resolve=>setTimeout(resolve,350))
 }
 throw Error('维修队已编好，未确认回港，请检查母港画面')
}
module.exports={dismiss,returnPort}
