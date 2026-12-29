'use strict'
const [kind,term='',filter='']=process.argv.slice(2)
if(kind==='goals'||kind==='relations'){
 const a=require('./index')
 console.log(JSON.stringify(kind==='goals'?a.readGoals():a.relations({[term]:filter,count:Number(process.argv[5])||1,married:process.argv.includes('--married')}),null,2))
}else if(['training','practice','capabilities'].includes(kind)){
 const atlas=require('./index'),a=atlas.open()
 const result=kind==='capabilities'?a.capabilities(Number(term.replace(/^#/,''))):
  a[kind==='practice'?'practiceCandidates':'training'](atlas.readTraining())
 console.log(JSON.stringify({updated:a.db.meta.updated,result},null,2))
}else if(['fit','gunFit','unitFit','bonuses','shipBonuses'].includes(kind)){
 const a=require('./index').open(),id=Number(term.replace(/^[@#]/,''))
 if(!Number.isInteger(id)||id<1)throw Error('需要主数据 ID，unitFit 使用实例 ID')
 const married=process.argv.includes('--married')
 const result=kind==='gunFit'?a.gunFit(id,filter.split(',').map(Number),{married}):
  kind==='fit'?a.fit(id,{count:filter&&!filter.startsWith('--')?+filter:1,married}):
  kind==='bonuses'?a.bonuses(id,filter?+filter:undefined):a[kind](id)
 console.log(JSON.stringify({updated:a.db.meta.updated,result},null,2))
}else if(kind==='reverse'){
 const a=require('./index').open()
 if(!term)throw Error('请输入装备名称或 #装备ID')
 const matches=/^#?\d+$/.test(term)?[a.db.gear[Number(term.replace('#',''))]].filter(Boolean):a.search('gear',{q:term})
 const results=matches.map(m=>a.reverseFarm(m.id,{includeLead:filter!=='duplicates'}))
 console.log(JSON.stringify({updated:a.db.meta.updated,results},null,2))
}else if(kind==='routes'){
 const a=require('./index').open()
 const options=filter.startsWith('@')?{unit:filter.slice(1)}:{q:filter}
 const rows=a.farmRoutes({...options,filter:term}).map(({r,t})=>({unit:r.unit,name:r.name,level:r.level,locked:r.locked,target:t?.name,levelRequired:t?.level,remainingXP:t?.remainingXP,extraXP:t?.extraXP,canRemodel:t?.canRemodel,blockers:t?.blockers,materials:t?.materials,incremental:t?.incremental,reward:t?.reward}))
 console.log(JSON.stringify({updated:a.db.meta.updated,rows},null,2))
}else if(kind==='farm'){
 const a=require('./index').open()
 const rows=a.farms(term.startsWith('@')?{unit:term.slice(1)}:{q:term})
 const sources=Object.fromEntries(rows.flatMap(r=>r.steps.flatMap(t=>t.items.map(x=>[x.item,a.sources(x.item)]))))
 console.log(JSON.stringify({updated:a.db.meta.updated,rows,sources},null,2))
}else if(['initial','sources','tree'].includes(kind)){
 const a=require('./index').open()
 const id=Number(term.replace(/^#/,''))
 if(!Number.isSafeInteger(id)||id<=0)throw Error('请输入主数据 ID')
 const result=kind==='tree'?a.tree(id,filter||'next'):a[kind](id)
 console.log(JSON.stringify({updated:a.db.meta.updated,result},null,2))
}else if(!['ships','gear'].includes(kind)){
 console.error('node atlas/cli.cjs reverse 装备名或ID [duplicates]\nnode atlas/cli.cjs routes now|ready|short [@实例ID或名称]\nnode atlas/cli.cjs ships|gear|farm 搜索词 [owned|missing|duplicates|free|locked|gift|quest|develop|upgrade]\nnode atlas/cli.cjs initial|sources|tree 主数据ID [next|from]')
 process.exitCode=1
}else{
 const a=require('./index').open()
 const results=a.search(kind,{q:term,filter})
 const rows=results.map(m=>results.length===1?a.detail(kind,m.id):{id:m.id,name:m.name,type:m.type,count:m.count,free:m.free,total:m.total})
 console.log(JSON.stringify({updated:a.db.meta.updated,rows},null,2))
}
