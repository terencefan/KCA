'use strict'
function atlasBackground(app,wide,el,btn){
 const defaults={blur:2,shade:85},prefs={...defaults}
 const modal=el('dialog',null,'wallSettings'),preview=el('div',null,'wallPreview')
 const file=el('input'),note=el('small'),bar=el('div',null,'line wrap')
 file.type='file';file.accept='image/jpeg,image/png,image/webp,image/avif';file.hidden=true
 const layer=el('div',null,'wallLayer')
 layer.setAttribute('aria-hidden','true')
 app.prepend(layer)
 const sliders={}
 function apply(){
  app.style.setProperty('--fog',prefs.blur+'px')
  app.style.setProperty('--shade',prefs.shade+'%')
  for(const node of [layer,preview])node.style.backgroundImage=prefs.image?'url("'+prefs.image+'")':''
  note.textContent=prefs.image?'自选背景 · 仅保存在当前浏览器本地':'夕立改二 · 晴日港湾　1672 × 941 PNG'
  for(const [key,{input,out}] of Object.entries(sliders)){
   input.value=prefs[key]
   out.textContent=input.value+(key==='blur'?' px':'%')
  }
 }
 const storage=new Promise((resolve,reject)=>{
  const request=indexedDB.open('fleet-atlas-appearance',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('settings')
  request.onsuccess=()=>resolve(request.result)
  request.onerror=reject
 })
 let remote={}
 window.addEventListener('atlas-preferences',e=>{
  for(const key of ['blur','shade'])if(Number.isFinite(e.detail[key]))remote[key]=e.detail[key]
  if(!modal.open&&(remote.blur!==undefined||remote.shade!==undefined)&&Object.keys(remote).some(k=>prefs[k]!==remote[k])){
   Object.assign(prefs,remote);apply()
  }
 })
 async function persist(){
  window.fleetPrefs?.set({blur:prefs.blur,shade:prefs.shade})
  try{
   const db=await storage
   await new Promise((ok,fail)=>{
    const tx=db.transaction('settings','readwrite')
    tx.oncomplete=ok;tx.onabort=fail
    tx.objectStore('settings').put({...prefs,version:3},'wall')
   })
  }catch{note.textContent='当前背景已生效，但本地存储不可用，重开后可能丢失。'}
 }
 let edited=false,revision=0
 async function restore(){
  try{
   const db=await storage
   const read=db.transaction('settings').objectStore('settings').get('wall')
   read.onsuccess=()=>{
    const saved=read.result
    if(!saved||edited)return
    if(/^data:image\/(jpeg|png|webp|avif);base64,[a-z0-9+/=]+$/i.test(saved.image))prefs.image=saved.image
    for(const key of Object.keys(defaults))if(Number.isFinite(saved[key])&&!(key==='shade'&&!saved.image&&[64,76].includes(saved.shade)&&saved.blur===2&&(saved.version||0)<3))prefs[key]=saved[key]
    Object.assign(prefs,remote);apply()
   }
  }catch{}
 }
 modal.append(el('h3','背景与毛玻璃'),preview,note,file)
 for(const [key,name,max] of [['blur','模糊度',24],['shade','遮光度',95]]){
  const label=el('label',name),input=el('input'),out=el('output')
  input.type='range';input.min=0;input.max=max;input.setAttribute('aria-label',name)
  input.oninput=()=>{edited=true;prefs[key]=Number(input.value);apply()}
  input.onchange=persist
  sliders[key]={input,out};label.append(input,out);modal.append(label)
 }
 file.onchange=async()=>{
  const f=file.files[0];file.value=''
  if(!f)return
  const ticket=++revision
  try{
   if(!/^image\/(jpeg|png|webp|avif)$/.test(f.type))throw Error()
   const src=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(f)
   })
   const img=new Image();img.src=src;await img.decode()
   if(ticket!==revision)return
   edited=true;prefs.image=src;apply();await persist()
  }catch{note.textContent='无法打开这张图片，请选择 JPG、PNG、WebP 或 AVIF。'}
 }
 bar.append(btn('选择图片',()=>file.click(),'active'),btn('恢复默认',()=>{
  edited=true;revision++;delete prefs.image;Object.assign(prefs,defaults);apply();persist()
 }),btn('完成',()=>modal.close()))
 modal.append(bar);app.append(modal)
 wide.prepend(btn('背景',()=>modal.showModal()))
 apply();restore()
}
if(typeof module!=='undefined')module.exports=atlasBackground
