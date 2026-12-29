'use strict'
const {spawn}=require('child_process')
const path=require('path')
let worker
function close(){
 const old=worker
 worker=null
 if(old&&!old.killed)old.kill()
}
function warm(){
 if(!worker){
  const root=require('./local.json').root
  worker=spawn(path.join(root,'.ocr-env','Scripts','python.exe'),['-I',path.join(root,'.loadout','recognize.py')],{windowsHide:true,stdio:['pipe','pipe','ignore']})
  worker.once('error',()=>{})
 }
}
function recognize(data,threshold=.90){
 warm()
 const p=worker
 return new Promise((resolve,reject)=>{
  let result=''
  const timer=setTimeout(fail,15000)
  function clean(){
   clearTimeout(timer);p.removeListener('error',fail);p.stdin.removeListener('error',fail)
   p.removeListener('close',fail);p.stdout.removeListener('data',onData)
  }
  function fail(){clean();if(p===worker)close();reject(Error('本地 GPU OCR 未就绪，已停止'))}
  function onData(buf){
   result+=buf
   if(!result.includes('\n'))return
   try{
    const [name,confidence]=JSON.parse(result)
    clean()
    if(!(confidence>=threshold))return reject(Error('识别置信度不足：'+name))
    resolve(name.normalize('NFKC').replace(/裝/g,'装').replace(/戰/g,'戦').replace(/\s/g,''))
   }catch{fail()}
  }
  p.once('error',fail);p.stdin.once('error',fail);p.once('close',fail)
  p.stdout.on('data',onData);p.stdin.write(data+'\n')
 })
}
module.exports={recognize,close,warm}



