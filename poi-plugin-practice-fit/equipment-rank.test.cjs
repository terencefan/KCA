'use strict'
const assert=require('node:assert/strict')
const {estimate}=require('./equipment-rank')
const {allowedExtra}=require('./inventory')
const {search}=require('./equipment-search')
const t={id:1,type:131,category:21,level:0}
function state(count){
 const info={equips:{},ships:{1:{api_id:1,api_ship_id:1,api_slot:[]},2:{api_id:2,api_slot:[]}},airbase:{}}
 const c={$ships:{1:{api_id:1,api_stype:2}},$shipTypes:{2:{api_equip_type:{21:1,5:1}}},$equips:{}}
 for(const id of [131,39,5])c.$equips[id]={api_id:id,api_sortno:id,api_type:[0,0,id===5?5:21]}
 for(let id=1;id<=count+2;id++)info.equips[id]={api_id:id,api_level:0,api_slotitem_id:id<=count?39:id===count+1?131:5}
 return {info,const:c}
}
const s=state(32)
{
 const all=state(852)
 all.const.$shipTypes[2].api_equip_type={37:1}
 all.const.$equips[348]={api_id:348,api_sortno:348,api_type:[15,26,37]}
 for(let id=853;id<=980;id++)all.info.equips[id]={api_id:id,api_level:0,api_slotitem_id:348}
 const rocket={id:1,type:348,category:37,item:853,level:0}
 assert.deepEqual(estimate(all,rocket),{page:86,first:86,last:86,pages:98})
 all.info.ships[2].api_slot=[853]
 assert.equal(estimate(all,rocket),null)
}
assert.equal(estimate(s,t).page,4)
s.info.ships[2].api_slot=[1,2]
s.info.ships[1].api_slot_ex=3
s.info.airbase.a={api_plane_info:[{api_slotid:4}]}
assert.equal(estimate(s,t).page,3)
s.info.ships[2].api_slot.push(33)
assert.equal(estimate(s,t),null)
assert.equal(estimate(s,{...t,donor:2,item:33}).page,1)
assert.equal(estimate(s,{...t,extra:true}),null)
assert.equal(estimate(s,{...t,donor:2,item:33,level:4}),null)
// Expansion screen, 22 pages: 3 rockets + 4 FlaKs + 3 pom-poms on p14;
// 2 pom-poms + 5 concentrated guns + 1 UP + 2 repair crews on p15.
function extraState(){
 const s=state(0),c=s.const,i=s.info
 i.ships[1].api_slot_ex=-1
 c.$ships[1].api_ctype=9
 c.$exslotEquips=[21,23,28,36,43]
 c.$exslotEquipShips={33:{api_ctypes:{9:1},api_req_level:4}}
 c.$shipTypes[2].api_equip_type={1:1,17:1,21:1,23:1,28:1,36:1,43:1}
 i.equips={}
 let id=0
 function add(type,category,count,level=0){
  c.$equips[type]={api_id:type,api_type:[0,0,category,0],api_sortno:500-type}
  for(let n=0;n<count;n++){
   id++
   i.equips[id]={api_id:id,api_level:level,api_slotitem_id:type}
  }
 }
 add(1,1,30) // ordinary equipment
 add(33,17,20,3)
 add(33,17,2,4) // ship class + improvement exception
 for(const [type,count] of [[38,2],[39,72],[40,19],[49,28],[51,10],[84,4],[92,5],[131,5],[301,1]])add(type,21,count)
 add(42,23,7);add(43,23,17);add(73,28,6);add(136,28,5)
 add(120,36,3);add(121,36,1);add(145,43,25);add(150,43,6);add(241,43,1)
 return s
}
const extra={...t,extra:true},ex=extraState()
const expectExtra=(type,first,last=first)=>{
 const category=ex.const.$equips[type].api_type[2]
 assert.deepEqual(estimate(ex,{...extra,type,category}),{page:first,first,last})
}
expectExtra(51,13,14);expectExtra(84,14);expectExtra(92,14,15)
expectExtra(131,15);expectExtra(301,15);expectExtra(42,15,16);expectExtra(241,22)
const lastPom=Object.values(ex.info.equips).filter(e=>e.api_slotitem_id===92).at(-1).api_id
const pom={...extra,type:92,item:lastPom}
assert.deepEqual(estimate(ex,pom),{page:15,first:14,last:15})
ex.info.ships[2].api_slot=[lastPom]
assert.equal(estimate(ex,pom),null)
assert.equal(estimate(ex,{...pom,donor:2}).page,1)
ex.info.ships[1].api_slot_ex=0
assert.equal(estimate(ex,extra),null)
ex.info.ships[1].api_slot_ex=-1
ex.const.$exslotEquipLimits={1:[21]}
assert.equal(estimate(ex,extra),null)
const c=ex.const,ship=c.$ships[1],gun=c.$equips[131],item={api_slotitem_id:131,api_level:4}
for(const rule of [{api_ship_ids:{1:1}},{api_ctypes:{9:1}},{api_stypes:{2:1}},{api_stypes:{99:1}}]){
 c.$exslotEquipShips[131]={...rule,api_req_level:4}
 assert.equal(allowedExtra(c,ship,gun,item),true)
 assert.equal(allowedExtra(c,ship,gun,{...item,api_level:3}),false)
}
delete c.$shipTypes[2].api_equip_type[21]
assert.equal(allowedExtra(c,ship,gun,item),false)
async function simulate(predicted,actual,total=17,task=t,from=1,readPages=[]){
 const frame=page=>{
  const start=Math.max(1,Math.min(page-2,total-4)),rgb=new Uint8Array(720*432*4)
  const x=444+(page-start)*32
  for(let i=0;i<8;i++)rgb.fill(230,(402*720+x+i)*4+1,(402*720+x+i)*4+3)
  return {page,start,rgb}
 }
 const path=[]
 let im=frame(from)
 const sub={[221*720+468]:100}
 const io={hover:async()=>{},see:async()=>sub,click:async([x,y],valid,delay,arrived)=>{
  if(y!==406){assert.ok(!task.extra,'expansion list has no filter menu');return im}
  assert.ok(valid(im))
  im=frame(x===382?1:im.start+(x-444)/32)
  path.push(im.page)
  assert.ok(await arrived(im))
  return im
 }}
 const ops={state:()=>task.extra?extraState():state(10*(predicted-1)),listing:()=>true,menu:()=>true,same:()=>true,
 locate:f=>{readPages.push(f.page);return f.page===actual?157:undefined},maybe:async(f,x)=>String(f.start+(x-431)/32)}
 const r=await search(io,task,im,ops)
 assert.equal(r.im.page,actual)
 return path
}
;(async()=>{
 assert.deepEqual(await simulate(5,5),[5])
 assert.deepEqual(await simulate(15,15),[5,7,9,11,13,15])
 const reads=[]
 assert.deepEqual(await simulate(15,15,22,extra,1,reads),[5,7,9,11,13,15])
 assert.deepEqual(reads,[1,15],'read only the starting and target inventories on a correct estimate')
 assert.deepEqual(await simulate(15,15,22,extra,15),[])
 assert.deepEqual(await simulate(15,15,22,extra,22),[18,16,15])
 for(const from of [1,9,15,22])for(let actual=1;actual<=22;actual++)await simulate(15,actual,22,extra,from)
 for(const predicted of [1,4,9,15,22])for(let actual=1;actual<=17;actual++)await simulate(predicted,actual)
 console.log('rank and 85 page recovery cases passed')
})().catch(e=>{console.error(e);process.exitCode=1})
