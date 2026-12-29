'use strict'
const {start,search,compatible,weaponText,clippedLabel,uniqueClip}=require('./equipment-search')
const {score,check,findRow,rand,point,curve,travelMs}=require('./core')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function match(im,k){return score(im,k)>.77}
const home=im=>match(im,'home')&&match(im,'first')
function menu(im){
 const [x,y,w,h,b]=require('./templates.json').dropdown
 let errors=0
 for(let j=0;j<h;j+=17){
  let diff=0
  for(let r=j;r<j+17;r++)for(let i=0;i<w;i++)diff+=Math.abs(im[(y+r)*720+x+i]-b[r*w+i])
  if(diff/(17*w)>22)errors++
 }
 return errors<=2
}
const list=im=>match(im,'list')&&match(im,'free')&&!menu(im)
function frame(v){
 const box=v.getBoundingClientRect()
 check(v.isConnected&&v.clientWidth===1200&&v.clientHeight===720&&document.visibilityState==='visible'&&document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)===v,'请保持 1200×720 游戏画面可见且无遮挡')
}
async function capture(v){
 frame(v)
 const shot=await v.capturePage()
 const canvas=document.createElement('canvas')
 canvas.width=720;canvas.height=432
 const ctx=canvas.getContext('2d'),img=new Image()
 img.src=shot.toDataURL()
 await img.decode()
 check(Math.abs(img.width/img.height-5/3)<.005,'游戏尺寸变化')
 ctx.drawImage(img,0,0,720,432)
 const raw=ctx.getImageData(0,0,720,432).data
 const im=new Uint8Array(720*432)
 for(let j=0;j<im.length;j++)im[j]=(raw[j*4]*77+raw[j*4+1]*150+raw[j*4+2]*29)>>8
 im.native=shot;im.ctx=ctx;im.rgb=raw;im.crop=ctx.getImageData(565,261,155,21);return im
}

const {plan,norm}=require('./config')
function selectedFleet(im,n){
 let cyan=0
 for(let y=95;y<114;y++)for(let x=122+27*(n-1);x<143+27*(n-1);x++){
  const i=(720*y+x)*4,a=im.rgb
  if(a[i+1]>a[i]+36&&a[i+2]>a[i]+30)cyan++
 }
 return cyan>12
}
function selectedShip(im,k){
 const y0=Math.round(133+k*48.6)
 for(let y=y0-2;y<=y0+2;y++){
  let red=0
  for(let x=125;x<256;x++){
   const i=(720*y+x)*4,a=im.rgb
   if(a[i]>145&&a[i]>a[i+1]+55&&a[i+2]<110)red++
  }
  if(red>70)return true
 }
 return false
}
function same(a,b,x,y,w,h,tol=8){
 let diff=0
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)diff+=Math.abs(a[j*720+i]-b[j*720+i])
 return diff<w*h*tol
}
async function read(im,x,y,w,h,threshold=.9){
 if(im.native){
  const scale=im.native.getSize().width/720
  const area={x:Math.round(x*scale),y:Math.round(y*scale),width:Math.round(w*scale),height:Math.round(h*scale)}
  return require('./gpu').recognize(im.native.crop(area).toPNG().toString('base64'),threshold)
 }
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 c.getContext('2d').drawImage(im.ctx.canvas,x,y,w,h,0,0,w,h)
 return require('./gpu').recognize(c.toDataURL().split(',')[1],threshold)
}
async function maybe(...args){
 try{return await read(...args)}catch(e){if(e.message.startsWith('识别置信度'))return '';throw e}
}
const hints={118:'purple',50:'gun',239:'plane',266:'cannon',29:'radar',122:'ak',106:'air'}
async function locate(im,t,state){
 if(t.key&&[0,4].includes(t.level)){
  const y=findRow(im,t)
  return y
 }
 for(let y=130;y<=373;y+=27){
  const name=weaponText(await maybe(im,356,y-10,119,20,.78))
  if(clippedLabel(t.name,name)){
   if(!uniqueClip(state?.(),t,name))continue
  }else if(!compatible(t.name,name)||name.length<2||!(name===t.name||name.length>=8&&t.name.startsWith(name)&&!t.knownNames.has(name)))continue
  const star=await maybe(im,488,y-8,29,16,.65)
  const digits=star.match(/[0-9]+/)
  const rank=/max/i.test(star)?10:digits?Number(digits[0]):star?NaN:0
  if(!rank){
   let ink=0
   for(let j=y-7;j<y+7;j++)for(let x=489;x<515;x++)if(im[j*720+x]<185)ink++
   if(ink>8)continue
  }
  if(t.level===rank)return y
 }
}
function inventoryOps(listing,side){
 return {listing,menu:im=>match(im,'list')&&menu(im)&&side(im),same,locate,maybe}
}
async function currentOrFilter(anchor,t,listing,side,click,io={click}){
 return (await start(io,t,anchor,inventoryOps(listing,side))).y
}
function remainingWait(budget,elapsed){return Math.max(0,budget-Math.max(0,elapsed))}
async function ready(control){
 while(!control.stop&&(control.paused||control.foreground?.()===false))await sleep(100)
 check(!control.stop,'已停止')
}
function session(v,state,preview,control){
 let cursor=control.cursor||{x:600,y:360},stamp=preview.stamp
 function guard(){
  check(!control.stop,'已停止')
  if(preview.guard)preview.guard(state());else check(plan(state(),preview.input).stamp===stamp,'舰队或装备有变化，请重新预览')
  frame(v)
 }
 async function see(){
  for(;;){
   await ready(control)
   const epoch=control.epoch
   guard()
   const im=await capture(v)
   if(control.paused||epoch!==control.epoch)continue
   guard()
   return im
  }
 }
 async function click(rect,valid,delay=650,arrived,gearChange=false,pageTurn=false){
  const [x,y,w,h]=rect
  const fastPage=pageTurn===true&&y===406&&(w===14||w===19)&&!!arrived
  const lockRow=pageTurn==='lock-row'&&x===707&&w===12&&h===13&&y>=130&&y<=373&&(y-130)%27===0&&!!arrived
  const questNav=pageTurn==='quest'&&!!arrived&&delay<=650&&
   ((x===480&&w===60&&h===20)||(x===55&&w===48&&h===14)||(y===78&&w===31&&h===11))
  const repairNav=pageTurn==='repair'&&!!arrived&&
   ((x===697&&y===119)||(x===679&&y===98)||(x===650&&y===101))
  if(!fastPage)check(await valid(await see()),'画面与目标不符')
  const quick=delay<=650
  // Only overlap transition time after a successfully checked navigation.
  const elapsed=quick&&control.released!=null?performance.now()-control.released:0
  await sleep(remainingWait(fastPage?55:questNav?rand(300,450):repairNav?rand(130,205):quick?rand(130,310):rand(300,gearChange?375:650),elapsed))
  const dest=point(x,y,w,h)
  const b=v.getBoundingClientRect()
  const clear=()=>document.elementFromPoint(b.left+dest.x*b.width/1200,b.top+dest.y*b.height/720)===v
  check(clear(),'目标被遮挡')
  for(;;){
   await ready(control)
   const epoch=control.epoch
   const current=()=>!control.stop&&!control.paused&&epoch===control.epoch
   check(await valid(await see())&&clear(),'恢复后目标已变化')
   const path=curve(cursor,dest),start=performance.now()
   const duration=travelMs(Math.hypot(dest.x-cursor.x,dest.y-cursor.y))*(fastPage ? 0.45 : repairNav||questNav||lockRow ? 0.55 : 1)
   for(const [i,p] of path.entries()){
    await sleep(Math.max(0,start+duration*(i+1)/path.length-performance.now()))
    if(!current())break
    v.sendInputEvent({type:'mouseMove',...p});cursor=p;control.cursor=p
   }
   if(!current())continue
   await sleep(fastPage?10:quick?35:75)
   check(await valid(await see())&&clear(),'移动后无法复核目标 '+x+','+y)
   if(!current()||control.foreground?.()===false)continue
   guard()
   break
  }
  const e={...dest,button:'left',clickCount:1}
  v.sendInputEvent({...e,type:'mouseDown'})
  try{await sleep(fastPage?30:rand(40,90))}finally{v.sendInputEvent({...e,type:'mouseUp'})}
  control.released=quick?performance.now():null
  if(!quick)await sleep(delay)
  else{
   const responsive=repairNav||questNav||lockRow
   await sleep(fastPage?45:responsive?65:Math.max(130,delay-275))
   let last=await see()
   const paging=y===406&&w===14
   for(let step=0;step<(fastPage?96:lockRow?100:responsive?50:arrived?(paging?35:18):9);step++){
    await sleep(fastPage?25:responsive?45:paging?65:125)
    const next=await see()
    if(same(last,next,315,91,370,319,1.6)&&(!arrived||await arrived(next)))return next
    last=next
   }
   throw Error('切换后画面未稳定')
  }
 }

 async function hover(x,y,valid,kind){
  check(valid(await see()),'菜单未展开')
  guard()
  cursor=control.cursor={x:Math.round(x/.6),y:Math.round(y/.6)}
  v.sendInputEvent({type:'mouseMove',...cursor})
  await sleep(kind==='lock-row'&&x===707&&y>=130&&y<=373&&(y-130)%27===0?rand(70,105):350)
 }
 return {click,see,guard,hover,advance:p=>stamp=p.stamp}
}
async function execute(v,state,preview,control,log){
 if(preview.sortie)return require('./sortie').run(v,state,preview,control,log)
 check(!preview.blocks.length&&preview.tasks.length,'预览不可执行')
 const io=session(v,state,preview,control),{see,click,advance}=io
 for(const task of preview.tasks){
  const key=hints[task.type]
  const t={...task,key,category:state().const.$equips[task.type].api_type[2],knownNames:new Set(Object.values(state().const.$equips).filter(Boolean).map(e=>norm(e.api_name))),name:norm(state().const.$equips[task.type].api_name)}
  log(t.title)
  const fleet=f=>match(f,'home')&&selectedFleet(f,t.fleet)
  const selected=f=>fleet(f)&&selectedShip(f,t.k)
  let start=await see()
  if(!fleet(start)){
   await click([132+27*(t.fleet-1),105,14,12],f=>match(f,'home'))
   start=await see()
  }
  if(!selected(start)){
   await click([210,151+t.k*48.6,44,18],fleet)
   start=await see()
  }
  check(selected(start),'未识别舰位')
  await click([405,[162,190,219,247,275][t.j],75,15],f=>selected(f)&&same(f,start,305,95,100,22))
  const anchor=await see()
  const side=f=>same(f,anchor,111,95,104,23)
  const listing=f=>list(f)&&side(f)
  // Inspect the visible free inventory first, including a retained page.
  const {im,y}=await search(io,t,anchor,{...inventoryOps(listing,side),state,log})
  let done=false
  await click([418,y,74,15],f=>listing(f)&&(same(f,im,356,y-9,160,18,4)||(t.key&&findRow(f,t)===y)||same(f,im,333,y-9,20,18,3)&&same(f,im,435,397,150,18,2)))
  const before=await see()
  const confirmed=f=>match(f,'confirm')&&match(f,'change')&&(!t.key||score(f,'ok'+t.key)>.87)&&same(f,before,565,262,154,18,3)&&same(f,before,114,95,96,20,3)
  check(confirmed(before),'确认窗装备不匹配')
  let text
  if(control.ocr!==false||!t.key){
   if(control.ocr==='win')text=await require('./ocr')(before,'win')
   else{
    const scale=before.native.getSize().width/1200
    const cut=before.native.crop({x:Math.round(944*scale),y:Math.round(435*scale),width:Math.round(256*scale),height:Math.round(35*scale)})
    text=await require('./gpu').recognize(cut.toPNG().toString('base64'))
   }
   check(weaponText(text)===t.name,'OCR 不一致，已停在确认页：'+text)
  }
  await click([630,394,54,18],confirmed,1050,undefined,true)
  for(let n=0;n<12;n++){
   const st=state(),eq=st.info.equips[st.info.ships[t.id].api_slot[t.j]]
   if(eq&&eq.api_slotitem_id===t.type&&eq.api_level===t.level){
    const fresh=plan(st,preview.input)
    check(!fresh.blocks.length&&JSON.stringify(fresh.tasks)===JSON.stringify(preview.tasks.slice(preview.tasks.indexOf(task)+1)),'其余槽位发生变化')
    advance(fresh)
    check(selected(await see()),'已换装，请核对当前页面')
    done=true;break
   }
   await sleep(250)
  }
  check(done,'未核实换装结果，不重试')
 }
 return require('./result').finish(state(),preview,control,log)
}
module.exports={currentOrFilter,locate,remainingWait,ready,menu,execute,home,list,capture,match,session,read,maybe,same,selectedFleet,selectedShip}
