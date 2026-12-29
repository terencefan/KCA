'use strict'
const T=require('./templates.json')
for(const v of Object.values(T))v[4]=Buffer.from(v[4],'base64')
const ids=[24,16415,2018,22010,1956,14782]
const ship=['夕張改','Richelieu改','三隈改','矢矧改','天津風改','天霧改']
const goals=[[261,149,47,45],[246,246,118,36],[50,50,238,216],[50,50,239],[266,266,29],[122,122,106]]
const rules={118:['purple',170],50:['gun',118],239:['plane',170],266:['cannon',118],29:['radar',273],122:['ak',221],106:['air',273]}
function check(ok,msg){if(!ok)throw Error(msg)}
function plan({info:i,const:c}){
 const f=Object.values(i.fleets)[0]
 check(ids.every((id,k)=>f.api_ship[k]===id)&&!f.api_ship.slice(6).some(x=>x>0)&&!f.api_mission[0],'请展开指定六舰演习队并留在第一舰队改装页')
 const busy=new Set(Object.values(i.ships).flatMap(s=>[...s.api_slot,s.api_slot_ex]))
 const free=Object.values(i.equips).filter(e=>!busy.has(e.api_id)).sort((a,b)=>b.api_level-a.api_level||a.api_id-b.api_id)
 const tasks=[],blocks=[],rows=[]
 const label=e=>e?c.$equips[e.api_slotitem_id].api_name+(e.api_level?' ★'+e.api_level:''):'空'
 ids.forEach((id,k)=>{
  const s=i.ships[id]
  check(s.api_locked===1&&c.$ships[s.api_ship_id].api_name===ship[k]&&!Object.values(i.repairs).some(r=>r.api_ship_id===id),'舰形、锁定或入渠状态改变')
  if(!k&&s.api_taisen[0]<100)blocks.push('旗舰未达先制反潜阈值')
  goals[k].forEach((type,j)=>{
   const old=i.equips[s.api_slot[j]],want=c.$equips[type].api_name
   const prefix=ship[k]+' · '+(j+1)+'  '+label(old)
   if(old&&old.api_slotitem_id===type){rows.push('✓ '+prefix);return}
   const n=free.findIndex(e=>e.api_slotitem_id===type)
   if(n<0||!rules[type]||k===2||!k||k===1&&j!==2){
    blocks.push(prefix+' → '+want+(n<0?'（缺少空闲装备）':'（需手动核对）'));return
   }
   const e=free.splice(n,1)[0], [key,filter]=rules[type]
   if(e.api_level!==0&&e.api_level!==4)blocks.push('未校准的星级 '+label(e))
   const task={id,k,j,key,filter,type,level:e.api_level,ref:[-1,0,-1,1,2,3][k],title:prefix+' → '+label(e)}
   tasks.push(task);rows.push(task.title)
  })
 })
 return {tasks,blocks,rows,stamp:JSON.stringify([ids.map(id=>i.ships[id].api_slot),tasks,blocks])}
}
// Normalized correlation is insensitive to small brightness changes.
function score(im,key,cy,hover=false){
 const [x,y,w,h,b]=T[key];let best=-1
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  let a=0,d=0,aa=0,dd=0,ad=0,n=w*h
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=im[(dy+j+(cy==null?y:cy-h/2))*720+x+dx+i],q=b[j*w+i]
   a+=p;d+=q;aa+=p*p;dd+=q*q;ad+=p*q
  }
  const v=(n*ad-a*d)/Math.sqrt(Math.max(1,(n*aa-a*a)*(n*dd-d*d)))
  best=Math.max(best,hover?Math.abs(v):v)
 }
 return best
}
function findRow(im,t){
 const hits=[]
 for(let y=130;y<=373;y+=27){
  if(score(im,t.key,y,true)<.79)continue
  if(['num','stat','end'].some(p=>T[p+t.key]&&score(im,p+t.key,y,true)<.82))continue
  if((score(im,'star',y,true)>.72)!==(t.level===4))continue
  hits.push(y)
 }
 return hits[0]
}
const rand=(a,b)=>a+Math.floor(Math.random()*(b-a+1))
function point(x,y,w,h){
 const off=n=>{let m=Math.min(5,Math.floor(n/3));check(m>=1,'目标过小');return rand(1,m)*(rand(0,1)?1:-1)}
 return {x:Math.round(x/.6)+off(w),y:Math.round(y/.6)+off(h)}
}
// Measured movement segments, not click intervals. Cap extrapolation beyond 490 px.
function travelMs(distance){
 const d=Math.min(490,Math.max(0,distance))
 return Math.round(d<64?90+d*139/64:d<241?229+(d-64)*115/177:344+(d-241)*106/249)
}
function curve(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy),n=Math.max(8,Math.ceil(travelMs(dist)/16))
 const bend=(Math.random()-.5)*Math.min(.15,dist/1500)
 return Array.from({length:n},(_,i)=>{
  let t=(i+1)/n;t=t*t*(3-2*t)
  const k=4*t*(1-t)*bend
  return {x:Math.min(1199,Math.max(0,Math.round(a.x+dx*t-dy*k))),y:Math.min(719,Math.max(0,Math.round(a.y+dy*t+dx*k)))}
 })
}
module.exports={travelMs,plan,check,score,findRow,rand,point,curve,ids,goals}
