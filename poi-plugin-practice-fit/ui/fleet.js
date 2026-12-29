module.exports=({card,button,grid,preview,call,editor,panel,state})=>[
 card('泊地维修','第一舰队',
  grid(button('明石维修队',()=>preview({akashi:true}),'accent'),button('检查第一队空槽',()=>call('gear','check',1))),
  '按入渠时间从长到短选择轻伤或小破舰，人数随明石的维修设施调整。执行时自动关闭旧选舰窗口，核对编成后回母港。'),
 card('培养目标','演习',
  grid(button('演习候选',()=>require('./atlas').practice(panel,state),'accent'),button('舰娘图鉴',()=>call('atlas'))),
  '按剩余经验从少到多推荐，排除入渠、其他舰队、未锁、大破及航母。同系只取一艘，不自动换舰。'),
 card('舰队清单','读取实装',
  grid(button('读取第一队',()=>call('gear','load',[1])),button('读取全部舰队',()=>call('gear','load',[1,2,3,4]))),
  '将当前舰队和装备送到换装页编辑。'),
 editor('编成与预设','{"fleet":1,"preset":"演習"}','编成使用实例 ID，null 保持原位。队内交换需列出双方目标位。', '{"fleet":1,"practice":true,"formation":[null,null,327,240,324,299]}')
]
