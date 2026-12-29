'use strict'
const D=require('./driver')
const {norm}=require('./config')
const {check}=require('./core')
const modes={accept:'接取',cancel:'取消',submit:'交付'}
const all=s=>Object.values(s.ext['poi-plugin-quest-info-2']._.questList)
const active=s=>Object.values(s.info.quests.activeQuests).map(x=>x.detail)
function filters(q,op){
 if(op!=='accept')return [148,0]
 const category=q.api_category
 const tab=[2,8,9,10].includes(category)?1:({3:2,4:3,6:4,5:5,7:5})[category]||0
 return [({1:174,2:200,3:226,4:252,5:278})[q.api_type]||122,tab]
}
function preview(s,input){
 const {op,ids}=input.quest
 check(Object.hasOwn(modes,op)&&Array.isArray(ids)&&ids.length&&ids.every(Number.isInteger)&&new Set(ids).size===ids.length,'指定任务操作与编号')
 check(op!=='submit'||ids.length===1,'交付一次仅限一项')
 const tasks=[],rows=[],blocks=[],old=active(s)
 for(const id of ids){
  const q=old.find(t=>t.api_no===id)||all(s).find(t=>t.api_no===id)
  check(q,'请先在任务页读取全部任务 #'+id)
  const done=op==='accept'&&q.api_state>1
  rows.push((done?'✓ 已接':modes[op])+' #'+id+' '+q.api_title)
  if(done)continue
  check(q.api_state===({accept:1,cancel:2,submit:3})[op],'状态不允许 '+id)
  tasks.push({id,name:norm(q.api_title),filter:filters(q,op)})
 }
 if(op==='accept'&&old.length+tasks.length>s.info.quests.activeCapacity)blocks.push('任务位不足，请先单独取消')
 // Keep one category open when several periods are requested together.
 for(const tab of new Set(tasks.map(t=>t.filter[1]).filter(Boolean))){
  const group=tasks.filter(t=>t.filter[1]===tab)
  if(new Set(group.map(t=>t.filter[0])).size>1)for(const t of group)t.filter=[122,tab]
 }
 tasks.sort((a,b)=>a.filter[0]-b.filter[0]||a.filter[1]-b.filter[1]||a.id-b.id)
 return {kind:'quest',op,input,tasks,rows,blocks,allocations:[],stamp:JSON.stringify([op,tasks,old.map(q=>[q.api_no,q.api_state])])}
}
const page=f=>D.match(f,'questTitle')&&!D.match(f,'questHint')
const side=(f,y)=>f[y*720+86]>200
// Only repair missing strokes inside a known Roman numeral. Never guess a
// different numeral when more than one quest shares the same surrounding text.
function romanCandidate(raw,t,rows){
 const x=norm(raw),m=t.name.match(/([A-Za-zぁ-龥]{3,}?)(I{2,3}|VIII|VII|VI|IV|IX|XII|XI)(」?)(?=[^IVX]|$)/)
 if(!m)return false
 const left=t.name.slice(0,m.index+m[1].length),right=t.name.slice(m.index+m[0].length)
 const middle=y=>y.startsWith(left)&&y.endsWith(right)?y.slice(left.length,y.length-right.length).replace(/」$/,''):''
 const token=middle(x).replace(/[l1|]/g,'I')
 if(!token||!/^I{1,3}$/.test(token)||!m[2].startsWith(token)||!/^I+$/.test(m[2]))return false
 const matches=rows.filter(q=>/^[IVX]+$/.test(middle(norm(q.api_title))))
 return matches.length===1&&matches[0].api_no===t.id
}
async function title(f,j,t,rows){
 const y=99+Math.round(61.2*j)
 const read=async (x,w,h)=>norm(await D.maybe(f,x,y-((h-16)>>1),w,h,.55)).replace(/銳/g,'鋭')
 const raw=await read(191,321,16)
 if(raw===t.name||!romanCandidate(raw,t,rows))return raw
 const second=await read(189,310,20)
 if(second===t.name)return second
 if(!romanCandidate(second,t,rows))return raw
 const sorted=rows.filter(q=>filters(q,'accept')[1]===t.filter[1]&&(t.filter[0]===122||filters(q,'accept')[0]===t.filter[0])).sort((a,b)=>a.api_no-b.api_no)
 const k=sorted.findIndex(q=>q.api_no===t.id)
 if(k%5!==j||!t.filter[1])return raw
 for(const d of [-1,1])if(j+d>=0&&j+d<5&&sorted[k+d]){
  const neighbor=await D.maybe(f,191,99+Math.round(61.2*(j+d)),321,16,.65)
  if(norm(neighbor)===norm(sorted[k+d].api_title))return t.name
 }
 return raw
}
function top(f,t){
 let n=0
 for(let y=71;y<85;y++)for(let x=414+(t-1)*57;x<459+(t-1)*57;x++){const k=(y*720+x)*4;if(f.rgb[k]-f.rgb[k+1]>45)n++}
 return n>9
}
async function run(v,state,p,ctl,log){
 const A=require('./actions')
 check(!p.blocks.length&&p.tasks.length,'预演未通过')
 const signature=s=>JSON.stringify(active(s).map(q=>[q.api_no,q.api_state]).sort((a,b)=>a[0]-b[0]))
 let stamp=signature(state()),expected=null
 const {see,click}=D.session(v,state,{guard:s=>check(signature(s)===stamp||signature(s)===expected,'任务状态变化')},ctl)
 const accepting=p.op==='accept',canceling=p.op==='cancel',toggle=accepting||canceling
 let confirmed
 for(const t of p.tasks){
  const [y,tab]=t.filter
  log(modes[p.op]+' #'+t.id+' '+t.name)
  let f=confirmed||await see()
  confirmed=null
  if(D.match(f,'questTitle')&&D.match(f,'questHint')){
   const before=f
   // Dismiss the assistant above the task rows, never on a task toggle.
   await click([603,92,14,4],b=>D.match(b,'questTitle')&&D.match(b,'questHint')&&D.same(b,before,570,70,55,58,6),850)
   f=await see()
  }
  check(page(f),'打开任务页并关闭提示')
  const left=b=>page(b)&&side(b,y)
  if(!side(f,y)){
   if(toggle)f=await click([55,y,48,14],b=>page(b)&&!side(b,y),450,left,false,'quest')
   else{await click([55,y,48,14],b=>page(b)&&!side(b,y),700);f=await see()}
  }
  check(left(f),'周期未切换')
  const current=[1,2,3,4,5].find(i=>top(f,i))
  const valid=b=>left(b)&&(tab?top(b,tab):![1,2,3,4,5].some(i=>top(b,i)))
  if(tab&&!top(f,tab)||!tab&&current){
   const k=tab||current
   const button=[438+(k-1)*57,78,31,11]
   if(toggle)f=await click(button,b=>left(b)&&!valid(b),450,valid,false,'quest')
   else{await click(button,left,700);f=await see()}
  }
  check(valid(f),'类别未切换')
  const seen=new Set()
  let found=false
  for(let n=1;n<=50;n++){
   if(n>1)f=await see()
   check(valid(f),'筛选变化')
   // The running tab can compact after each removal. Recompute its candidate
   // row from live membership, and use the visible title to resolve any drift.
   const rows=canceling?active(state()):all(state())
   for(const j of rowOrder(rows,t,p.op)){
    const dy=Math.round(61.2*j),r=125+dy
    if(toggle&&A.empty(f,r)!==accepting)continue
    const name=accepting?await title(f,j,t,rows):(await D.maybe(f,191,99+dy,321,16,.55)).replace(/銳/g,'鋭')
    if(name!==t.name)continue
    const live=all(state()).find(q=>q.api_no===t.id)
    check(live&&norm(live.api_title)===name&&live.api_state===({accept:1,cancel:2,submit:3})[p.op],'当前筛选任务状态不符')
    const verify=b=>valid(b)&&D.same(b,f,191,99+dy,321,16,2)&&D.same(b,f,643,r-12,50,24,3)&&(p.op==='accept'?A.empty(b,r):!A.empty(b,r))
    if(toggle){
     const before=JSON.parse(stamp)
     expected=JSON.stringify(accepting?[...before,[t.id,2]].sort((a,b)=>a[0]-b[0]):before.filter(([id])=>id!==t.id))
     // The next task may move into the same row with an active badge.
     // Confirm both the exact membership delta and a refreshed row.
     const updated=b=>accepting?!A.empty(b,r):A.empty(b,r)||!D.same(b,f,191,99+dy,321,16,2)
     confirmed=await click([480,r,60,20],b=>signature(state())===stamp&&verify(b),450,
      b=>signature(state())===expected&&valid(b)&&updated(b),false,'quest')
     check(signature(state())===expected,'接取或取消未确认，任务状态变化')
     expected=null
    }else await click([480,r,60,20],verify,1100)
    if(p.op==='submit'){log('已点击达成，请手动核对奖励');return}
    const now=active(state()).find(q=>q.api_no===t.id)
    check(accepting?now?.api_state===2:!now,'接取或取消未确认')
    stamp=signature(state())
    found=true;break
   }
   if(found)break
   const buttons=[]
   for(let k=318;k<=514;k+=49){
    const number=Number(await D.maybe(f,k-11,406,23,22,.55))
    if(Number.isInteger(number)&&number>0)buttons.push({x:k,number,active:A.cyan(f,k-8,409,16,16)})
   }
   const activeButton=buttons.filter(b=>b.active)
   if(activeButton.length!==1)break
   seen.add(activeButton[0].number)
   const want=estimate(rows,t,p.op)
   const dest=buttons.filter(b=>!seen.has(b.number)).sort((a,b)=>Math.abs(a.number-want)-Math.abs(b.number-want))[0]
   if(!dest)break
   const x=dest.x
   await click([x,417,14,11],b=>valid(b)&&D.same(b,f,305,408,225,18,9),700)
  }
  check(found,'未识别 #'+t.id)
 }
 log('已核对'+modes[p.op]+'结果')
}
function position(rows,t,op){
 return rows.filter(q=>{
  if(op!=='accept')return q.api_state>1
  const [y,tab]=t.filter
  const [period,category]=filters(q,op)
  return (y===122||period===y)&&(!tab||category===tab)
 }).sort((a,b)=>a.api_no-b.api_no).findIndex(q=>q.api_no===t.id)
}
function rowOrder(rows,t,op){
 const order=[0,1,2,3,4]
 if(op==='accept'||op==='cancel'){
  const j=position(rows,t,op)%5
  if(j>0)order.unshift(...order.splice(j,1))
 }
 return order
}
function estimate(rows,t,op){
 const index=position(rows,t,op)
 return index<0?1:1+Math.floor(index/5)
}
module.exports={filters,preview,run,top,side,estimate,romanCandidate,title,rowOrder}
