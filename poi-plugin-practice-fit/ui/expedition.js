module.exports=({h,p,button,grid,card,preview,call,busy,editor})=>[
 card('远征模式','第二至第四队',grid(...Object.entries(require('../expedition-presets').modes).map(([key,m])=>
  h('button',{key,disabled:busy,'aria-pressed':p?.mode===key,onClick:()=>preview({expeditionMode:key,dispatch:false})},
  h('strong',null,m.name+' · '+m.limit/60+'h'),h('small',null,m.routes.map(x=>String(x).padStart(2,'0')).join(' / '))))),
 '默认只换舰、补空槽。优先闲置运输桶，跳过在途队伍。',null,true),
 card('补给与派遣','单轮预演',button('补给第 2–4 队',()=>preview({supply:[2,3,4]})),button('在线补铝并派遣',()=>preview({expeditionMode:'online',dispatch:true}))),
 card('运输护卫','09 / 12 / 11',button('查看关联任务',()=>call('quest','transport')),button('预演本轮派遣',()=>preview({expeditions:{2:9,3:12,4:11}}))),
 editor('自定义远征','{"expeditions":{"2":9,"3":12,"4":11}}','只在确认时执行一次，不自动续派。')
]