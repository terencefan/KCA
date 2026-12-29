'use strict'
// Optional local second opinion. Never substitutes for a failed visual match.
const {spawn}=require('child_process')
const path=require('path')
module.exports=function readJapanese(im,mode){
 const canvas=document.createElement('canvas')
 canvas.width=155;canvas.height=21
 const c=canvas.getContext('2d'),pixels=c.createImageData(155,21)
 for(let j=0;j<21;j++)for(let i=0;i<155;i++){
  const y=im[(261+j)*720+565+i]
  pixels.data.set([y,y,y,255],4*(j*155+i))
 }
 c.putImageData(im.crop||pixels,0,0)
 const big=document.createElement('canvas')
 big.width=620;big.height=84
 big.getContext('2d').drawImage(canvas,0,0,620,84)
 if(mode==='gpu')return require('./gpu').recognize(canvas.toDataURL().split(',')[1])
 return new Promise((resolve,reject)=>{
  const proc=spawn('powershell.exe',['-NoProfile','-NonInteractive','-File',path.join(__dirname,'ocr.ps1')],{windowsHide:true})
  let out=''
  const timer=setTimeout(()=>proc.kill(),8000)
  proc.on('error',reject);proc.stdin.on('error',reject)
  proc.stdout.setEncoding('utf8').on('data',x=>out+=x)
  proc.on('close',()=>{
   clearTimeout(timer)
   try{resolve(JSON.parse(out).map(x=>x.text).join('').normalize('NFKC').replace(/\s/g,''))}
   catch{reject(Error('本地日语 OCR 不可用'))}
  })
  proc.stdin.end(big.toDataURL().split(',')[1]+'\n')
 })
}


