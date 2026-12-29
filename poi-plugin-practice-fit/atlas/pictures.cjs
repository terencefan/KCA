'use strict'
// On-demand local mirror of the public kcwiki equipment cards. No game requests.
const {folder,open}=require('./index')
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFile}=require('child_process')
const dir=path.join(folder,'gear')
fs.mkdirSync(dir,{recursive:true})
const queue=Object.keys(open().db.gear).filter(k=>/^\d+$/.test(k)&&!fs.existsSync(path.join(dir,k+'.png')))
const failed=[]
async function worker(){
 while(queue.length){
  const id=queue.shift(),name='Soubi'+id.padStart(3,'0')+'HD.png'
  const prefix=crypto.createHash('md5').update(name).digest('hex')
  const url='https://uploads.kcwiki.cn/commons/'+prefix[0]+'/'+prefix.slice(0,2)+'/'+name
  try{
   const {stdout}=await require('util').promisify(execFile)('curl.exe',['-fsS','--max-time','18',url],{encoding:'buffer',windowsHide:true,maxBuffer:2500000})
   if(!stdout.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))||stdout.subarray(-8,-4).toString()!=='IEND')throw Error('invalid png')
   fs.writeFileSync(path.join(dir,id+'.png'),stdout)
  }catch{failed.push(id)}
  await new Promise(r=>setTimeout(r,220))
 }
}
Promise.all(Array.from({length:4},worker)).then(()=>console.log('缺图',failed.length,failed.join(',')))
