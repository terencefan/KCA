'use strict'
const {estimate,pick}=require('./equipment-rank')
const {check}=require('./core')
const {route,selectFilter}=require('./equipment-filter')
const weaponText=text=>text.normalize('NFKC').replace(/彈/g,'弾').replace(/单装/g,'単装').replace(/连装/g,'連装').replace(/对/g,'対')
 .replace(/([(\/])熱練(?=\)|$)/g,'$1熟練')
function compatible(name,text){
 if(!name||!text)return false
 if(name===text)return true
 for(const marker of ['集中','後期','改二','熟練','八九式']){
  if(text.includes(marker)&&!name.includes(marker))return false
  if(name.includes(marker)&&!text.includes(marker)&&!name.startsWith(text))return false
 }
 if(['集中','後期'].some(k=>name.includes(k)&&!text.includes(k)))return false
 return !(text.startsWith(name)&&/^[（(]|^改/.test(text.slice(name.length)))
}
// A cropped row is only a candidate. Never use this for the confirmation
// window, which must still show the complete equipment name.
function clippedLabel(name,text){
 if(!text||text===name)return false
 if(name.endsWith('集中配備'))return ['集','集中','集中配'].some(s=>text===name.slice(0,-4)+s)
 if(!name.endsWith('熟練)')||text.length<7)return false
 const prefix=text.endsWith(')')?text.slice(0,-1):text
 if(!name.startsWith(prefix))return false
 return !text.endsWith(')')||name===prefix+'/熟練)'
}
// Restrict list-only matches to a single model in the relevant stock.
// For transfers the subsequent owner and level checks are still required.
function uniqueClip(s,t,text){
 if(!s||!clippedLabel(t.name,text))return false
 const prefix=text.replace(/\)$/,'')
 const items=t.donor?s.info.ships[t.donor]?.api_slot.map(id=>s.info.equips[id]).filter(Boolean):
  require('./inventory').inventory(s).available
 if(!items)return false
 const matches=items.filter(e=>{
  const d=s.const.$equips[e.api_slotitem_id]
  return d&&weaponText(d.api_name.replace(/\s/g,'')).startsWith(prefix)
 })
 return matches.some(e=>e.api_id===t.item)&&matches.every(e=>e.api_slotitem_id===t.type)
}
const filters=new WeakMap()
// The game still draws white digits for pages past the end of the list.
// Reject only very light, inactive numbers. OCR can read those digits too.
function disabledNumber(im,x){
 if(im.length!==720*432)return false
 let white=0
 for(let y=400;y<=412;y++)for(let i=x-8;i<=x+8;i++){
  const v=im[y*720+i]
  if(v<185)return false
  if(v>=248)white++
 }
 return white>=3
}
async function start(io,t,anchor,{listing,menu,same,locate,state,force}){
 check(listing(anchor),'当前装备列表不可用')
 const y=force?undefined:await locate(anchor,t,state)
 if(y||!route(t)||t.extra)return {im:anchor,y}
 // The session changes between slots, but the state reader belongs to the run.
 const key=state||io,prev=filters.get(key),group=route(t).join(',')
 if(!force&&state&&prev?.group===group&&same(anchor,prev.im,436,93,112,16,1))
  return {im:anchor,reused:true}
 filters.delete(key)
 const im=await selectFilter(io,t,listing,menu,same)
 if(state)filters.set(key,{group,im})
 return {im}
}
async function search(io,t,anchor,ops){
 const {listing,same,locate,maybe}=ops,{click}=io
 const first=await start(io,t,anchor,ops)
 if(first.y)return first
 let im=first.im
 let hint=estimate(ops.state?.(),t)
 const seen=new Set(),scanned=new Set()
 const expected=hint?.page
 let triedEnd=false
 let fallback=false
 for(let n=0;n<100;n++){
  // click returns the stable destination frame. Reuse it for OCR.
  check(listing(im),'装备类别异常')
  const number=Number(im.checkedPage?.value)
  const transit=hint&&number&&(number<hint.first||number>hint.last)
  const already=n===0&&im===anchor&&!ops.force||scanned.has(number)
  if(!already&&!transit){
   const y=await locate(im,t,ops.state)
   if(y){
    if(expected)ops.log?.(t.name+' · 估页 '+expected+' · 命中 '+(number||'筛选首页')+' · 第'+((y-130)/27+1)+'行')
    return {im,y}
   }
  }
  if(t.category===1&&n>0&&/魚雷|機銃|電探|爆雷|水中聴音|ソナー/.test(await maybe(im,356,120,125,20,.55))){
   if(first.reused)return search(io,t,im,{...ops,force:true})
   throw Error('已离开小口径主炮列表，请核实型号 '+t.name)
  }
  const nums=[],buttons=[444,476,508,540,572]
  const current=buttons.find(x=>require('./actions').cyan(im,x-9,398,18,16))
  const next=current+32
  for(const x of [...new Set([current,next,...buttons])]){
   if(!buttons.includes(x)||x!==current&&disabledNumber(im,x))continue
   let val=im.checkedPage?.x===x?im.checkedPage.value:await maybe(im,x-13,397,26,19,.62)
   if(/^\d+$/.test(val))nums.push([x,+val,require('./actions').cyan(im,x-9,398,18,16)])
   if(!hint&&x===next&&nums.length===2&&nums[0][2]&&nums[1][1]===nums[0][1]+1&&!seen.has(nums[1][1]))break
  }
  const active=nums.find(x=>x[2])?.[1]
  if(!active&&first.reused)return search(io,t,im,{...ops,force:true})
  check(active>0,'未识别装备页码 '+t.title)
  if(!triedEnd&&hint?.pages>5&&hint.pages-expected+2<expected-active&&nums.length===5){
   triedEnd=true
   const prev=im,last=hint.pages
   im=await click([634,406,18,13],f=>listing(f)&&same(f,prev,435,397,152,18,6)&&same(f,prev,323,121,30,263,4),580,
    async f=>listing(f)&&require('./actions').cyan(f,563,398,18,16)&&await maybe(f,559,397,26,19,.62)===String(last))
   im.checkedPage={x:572,value:String(last)}
   continue
  }
  const previous=seen.has(active)
  seen.add(active)
  if(!transit)scanned.add(active)
  let dest=pick(nums,seen,hint)
  // Don't read ten names on every jump toward a distant page. When the
  // estimate misses, search the remaining pages, including skipped ones.
  if(transit&&(!dest||Math.abs(dest[1]-expected)>=Math.abs(active-expected))){
   const y=await locate(im,t,ops.state)
   if(y)return {im,y}
   scanned.add(active)
  }
  const skipped=scanned.size<Math.max(...seen)
  const reset=(!hint&&n===0&&active>1)||(hint&&!dest&&!fallback&&(skipped||active<Math.max(...seen)))
  if(reset){
   fallback=true
   hint=null
   if(active>1){
    const prev=im
    im=await click([382,406,18,14],f=>listing(f)&&same(f,prev,435,397,150,18,3)&&same(f,prev,113,96,147,131,3),500,
     async f=>listing(f)&&require('./actions').cyan(f,435,398,18,16)&&await maybe(f,431,397,26,19,.62)==='1')
    im.checkedPage={x:444,value:'1'}
    continue
   }
  }
  if(fallback)dest=nums.find(x=>x[1]===active+1)
  if(first.reused&&(!dest||previous&&!fallback))return search(io,t,im,{...ops,force:true})
  check(dest&&(!previous||fallback),'当前筛选未找到 '+t.title+' · 已查 '+scanned.size+' 页')
  const prev=im,x=dest[0]
  const ax=nums.find(z=>z[2])[0]
  im=await click([x,406,14,12],f=>listing(f)&&same(f,prev,323,121,30,263,4)&&
   require('./actions').cyan(f,ax-9,398,18,16)&&same(f,prev,113,96,147,131,3)&&
   [444,476,508,540,572].filter(z=>z!==x&&same(f,prev,z-10,398,20,16,8)).length>=3,405,
   async f=>{
    if(!listing(f))return false
    // Consecutive pages can contain identical aircraft. Verify the active number.
    for(const z of [444,476,508,540,572]){
     if(require('./actions').cyan(f,z-9,398,18,16)&&
        await maybe(f,z-13,397,26,19,.62)===String(dest[1])){
      f.checkedPage={x:z,value:String(dest[1])}
      return true
     }
    }
    return false
   },false,true)
 }
 throw Error('未找到装备')
}
module.exports={start,search,compatible,weaponText,clippedLabel,uniqueClip,disabledNumber}
