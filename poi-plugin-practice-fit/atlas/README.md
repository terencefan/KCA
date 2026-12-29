# 舰队图鉴

## SQLite 目标与装备关系

工作区 .fleet-atlas 下有四个 SQLite 文件，独立应用、舰队助手和新启动的 MCP 服务共用。

| 文件 | 内容 | 写入时机 |
|---|---|---|
| master.db | 舰娘、装备、任务目录、商店与远征定义、装备关系索引 | 基础资料变化时 |
| port.db | 舰娘及装备实例、持有统计、编队、资源、任务进度、远征状态 | 母港变化后按主键比较，仅写差异 |
| user.db | 培养、开发、改修、牧场目标及独立应用的缩放、模糊度和遮光度 | 用户更改时 |
| history.db | 资源快照、远征派出与结算、战斗结果、任务达成与交付 | 从迁移后观察到的事件追加 |

自选背景图仍由 WebView2 的 IndexedDB 保存。离线 HTML 单独在浏览器打开时显示导出时的库存，修改的目标仅保存在该浏览器内。

旧 fleet.sqlite 只作迁移来源。迁移前备份原库，用 atlas.migrate() 导入后核对目标与快照。保留旧库作为回退点，后续修改不会写回旧库。备份新库时应暂停写入并一起保存四个文件。部分文件缺失时先恢复备份，避免混合新旧库存。桌面应用附带的 layers.js、goals.js、client.js 和 bridge.cjs 由 desktop/build.ps1 部署。

查询任务和远征时，可用 atlas.open(undefined,'quests') 或 atlas.open(undefined,'expeditions') 限制数据范围。atlas.history({kind:'expedition',limit:20}) 读取近期结算，用 before 传上一页末项 id。MCP 的 history 工具提供相同选项。任务达成 quest_ready 和交付 quest_claimed 分开记录。历史不补录旧战报。服务进程更新代码后须重新加载。

```js
const atlas=require('./atlas')
const a=atlas.open()
const goals=a.readGoals()
a.practiceCandidates(goals.training)
a.developmentPlan(goals.development)
// a.setGoal('farm', 实例ID, {target:目标舰型ID})  // 传 null 取消
// atlas.writeGoals([['development',装备ID,{count:2,basis:'spare'}],['improvement',装备ID,{count:1,stars:10}]])
a.relations({ship:439,count:2,married:true})
a.relations({gear:4})
a.relations({quest:'B202'})
```

命令行可用 node atlas/cli.cjs goals 或 node atlas/cli.cjs relations gear 4。ship 使用舰娘主数据编号，培养与牧场使用母港实例编号。适重默认未婚单件，modifier 为空表示无确定数值，混装请用 gunFit。改修 inputs 与 usedBy 的 stage 从 0 开始，对应 recipe.cost 的行。加成须核对 conditions 中的组合与限制。

## 培养与能力

在 POI 图鉴中给具体舰娘设置等级或后续改造目标。图鉴即时保存在本地，插件窗口和独立应用同步至 user.db。独立浏览器的编辑留在该浏览器。旧窗口请关闭后重新打开一次。

在插件目录执行 `node atlas/cli.cjs training` 查看目标，`node atlas/cli.cjs practice` 查看演习候选，`node atlas/cli.cjs capabilities 夕立ID` 中将夕立ID替换为舰娘主数据编号。候选只供选舰参考，任务编成限制需另行核对。

舰队助手通过 `atlas.live(state())` 查询，调用 `training(atlas.readTraining())` 或 `practiceCandidates(atlas.readTraining())`。多标签交集可用 `search('ships',{capabilities:['fighter','boat']})`。实装判断仅使用当前形态的母港副本。专属防空与特殊攻击只收录部分组合。

在 POI 的舰队助手点击「图鉴」打开单独窗口。窗口支持最大化、全屏和 70% 至 180% 缩放。也可在文件管理器中直接打开工作区的 `.fleet-atlas/舰队图鉴.html`。保留同目录 banner、card、character_up、gear 四个图片目录。复制时连目录一起带走。快照含个人舰艇和装备库存，请勿公开上传。

## 查询

- 输入翔鹤、瑞云634、もがみ、BB 等。空格组合条件，#506 是主数据编号，@12214 是母港实例编号。简体和别名采用有限的映射表。
- 点击表头排序。「仅最终形态」保留无后续改造的形态和可逆改造环中的各形态。「未持有」按当前形态判断，「同系重复」按助手的同名舰判定计算。
- ＋ 加入对比，最多三项。舰娘表按属性上限排序，夜战列是火力、雷装上限之和，未计装备、特效及伤害上限。表格中的油弹是最大储量。
- 右侧可在卡面和立绘之间切换，单击图片放大，Esc 关闭。实例中的装备、持有舰和改造链条目均可跳转。
- 23、43、44 类单列为消耗品。闲置只代表未在舰艇或基地航空队装备，包含锁定件。不得据此直接废弃。

## 同步与调用

POI 载入后同步母港，出击期间暂停库存更新。普通库存变化不重写 HTML，独立应用通过本地进程读取数据库。首次生成、基础资料更新或显式导出时生成 HTML。每个工作区对应一个母港，发现账号不匹配时拒绝覆盖。

```js
const atlas = require('./poi-plugin-practice-fit/engine').atlas
const a = atlas.open() // 直接读取 SQLite。POI 内实时读用 atlas.live(window.store.getState())
a.search('ships', {q:'最上', filter:'duplicates', sort:'火力', desc:true})
a.search('gear', {q:'瑞云634', filter:'owned'})
a.detail('ships',506) // 形态、改造链、持有实例
a.owner(9317) // 装备实例的舰位或基地，未占用返回 null
a.initial(80) // 长门初装，保留顺序与空槽。使用舰娘主数据 ID
a.sources(237) // 开发、任务、初装、改造、改修和限定记录
a.tree(237,'from') // 反查上游。使用 next 查后续，第三参数限制层数
a.search('ships',{types:[7,11,18],final:true}) // 所有空母的最终形态，含可逆转换
```

工作区命令行使用 Node 24 的 node:sqlite。

```powershell
node poi-plugin-practice-fit/atlas/cli.cjs ships 最上
node poi-plugin-practice-fit/atlas/cli.cjs gear 瑞云634 owned
node poi-plugin-practice-fit/atlas/cli.cjs initial 80
node poi-plugin-practice-fit/atlas/cli.cjs sources 237
node poi-plugin-practice-fit/atlas/cli.cjs tree 25 next
node --test poi-plugin-practice-fit/*.test.cjs
```

SQLite 的 ships、gear 保存图鉴条目，units、items 保存实例。id 为主键，master 关联对应图鉴。完整字段位于 payload JSON，metadata 为版本及同步时间。通过事务写入，数据不齐或归属冲突时保留上次成功快照。游戏操作前请重新核对实时 POI 状态。

## 数据与图片来源

舰娘的「初装与改造」显示当前形态及下一次改造所赠装备。切换改造链可查看各形态，空槽不会推测成赠品。装备「获取途径」分列初装、改造、开发、任务、上游配方和历史活动，任务记录不表示当前可接。改修表中的螺丝合计按单条分支从零星开始、每次成功计算，未累加上游。日期按日本时间。SQLite 还提供 initial_equipment、equipment_sources 和 improvement_routes 三个视图。

### 资料更新

运行 `node poi-plugin-practice-fit/atlas/import.cjs` 读取舰娘百科的[舰娘数据](https://zh.kcwiki.cn/wiki/模块:舰娘数据)、[装备数据](https://zh.kcwiki.cn/wiki/模块:舰娘装备数据改)、[装备获取途径](https://zh.kcwiki.cn/wiki/模块:装备获取途径)与[任务表](https://zh.kcwiki.cn/wiki/任务)。仅解析文本，按 POI 编号关联，保存为本地 reference.json。资料使用请遵循原站许可。原始网页仅用于人工更新，不在打开图鉴时联网。改修表来自项目已有的 poi-wiki/wiki.json 和 recipes.js，更新步骤见 [poi-wiki 说明](../../poi-wiki/README.md)。资料更新后重新加载助手，主数据仍以 POI 为准。改修与获取途径可能存在不同步，未知资料不能当作不可获得。

- [POI](https://github.com/poooi/poi) 的主数据、库存、舰队和基地状态。仅含我方形态。复用舰队助手 ship-family。额外改造费用读取本地 [Navy Album](https://github.com/poooi/plugin-navy-album) 的 remodel-info-useitem.json，版本写入 metadata。特殊条件请在游戏中确认。
- 舰娘图片来自 [noro6/kc-web](https://github.com/noro6/kc-web/tree/HEAD/public/img/ship) 的 banner、card、character_up。按 POI 主数据编号取同名 PNG。装备图来自 [舰娘百科](https://zh.kcwiki.cn/) 的 SoubiNNNHD.png，按图鉴号匹配。图片版权归原权利人，项目只作本机缓存，不随代码发布。
- 布局参考[是谁呼叫舰队](https://fleet.diablohu.com/ships/)。离线页面不请求游戏服务器。图片为静态缓存，不随主数据自动下载。新装备可手动运行 node poi-plugin-practice-fit/atlas/pictures.cjs 补图。

### 重复舰牧场
独立页面点「牧场」。同系最高等级、同级编号最小的实例作参照，可切到「含参照舰」。每行代表从当前实例到一个赠送装备的改造阶段，累计数不能跨行相加。环路在重复形态前终止。「等级已满足」只检查等级。「可立即改造」只列下一步，要求等级达到、已知费用记录完整、材料足够且不在远征或入渠中。特殊条件仍以游戏为准。
默认先排不耗特殊材料的路线（钢材、弹药、开发资材、高速建造材视为普通消耗），组内依次看不可开发且持有不超过一件、未持有、改修素材没有闲置未锁无星无熟练度的副本、其他库存，再按差级。仅评估装备收益，不评估保留原形态或战斗用途。
助手使用 `atlas.live(s).farms({q:'喷进炮'})` 或 `atlas.open().farms({unit:10107})`。按实例指定可查看参照舰。steps 内 cost 是单步，total 和 reward 是累计值，matches 为 false 的早期阶段尚未匹配关键词。用 `sources(g.item)` 查完整来源。命令行 `node atlas/cli.cjs farm @10107` 同时输出来源。

#### 牧场路线查询
用 `const a = engine.atlas.live(s)` 查 POI 当前状态，或用 `engine.atlas.open()` 查离线快照。
- `a.farmRoutes({filter:'now'})` 返回每条赠品路线的实例 r 和目标阶段 t。无赠品时 t 为空。可选 ready（仅等级）、short（材料不足）、cheap、unavailable、material、missing、locked、unlocked、rare、lead、gift、none，也可以加 q 或 unit。
- `a.farms({unit:20889})[0]` 返回实例完整改造树 tree 及从当前形态开始的 steps。每步 extraXP、incremental、cost 表示阶段增量，remainingXP、reward、total 表示累计值。materials 对比库存，missing 列缺口，blockers 列条件，canRemodel 表示下一步检查结果。每条路线独立核算，不预扣其他候选消耗。
- 经验从 poi-plugin-leveling 的 exp_1_99.json 和实例 api_exp[0] 计算。库存来自 POI resources 与 useitems，材料和经验缺失显示待核。
- PowerShell 在插件目录执行 `node atlas/cli.cjs routes short '@20889'`，实例号加引号，避免 PowerShell 展开。

### 反向牧场与来源证据
在装备详情的「反向牧场」查母港路线。助手通过 `engine.atlas.live(s).reverseFarm(51)` 或离线 `engine.atlas.open().reverseFarm(51,{includeLead:false,minStar:0})` 查询。routes 每行是一艘实例未来实际送出该装备的一阶，quantity 和 added 为本阶，cumulative 为从当前形态到该阶的累计数。唯一舰及参照舰默认放在后面，includeLead 为 false 时只查副本。donors 为全部改造赠送槽位。命令行可运行 `node atlas/cli.cjs reverse 喷进炮 duplicates` 或 `node atlas/cli.cjs reverse 51`。
`a.sources(340).verification` 保留开发证据、冲突标志和判定。中文舰娘百科装备表与配方同属一个站点，日文表按编号与规范化名称一致才收录。未收录不推断为不可开发。冲突时仅在两站均有可开发证据时采用可开发，保留分歧标记。理论值不是配方。quests 的 origin 表示任务表与来源表的收录情况，两表同源，不保证当前可领。
日文证据是本地快照，中文导入不会联网更新它。更新 atlas/development-jp.json 时核对 [開発理論値](https://wikiwiki.jp/kancolle/開発理論値) 的开发与不可开发两表，分别保存 yes、no，允许重叠。articles 是另行核实过可开发的日文装备单页 ID。对名称变更、编号冲突保留未核状态。

### 适重与装备属性加成
两套机制分开查询。以下方法均可由 engine.atlas.live(s) 或 engine.atlas.open() 返回的对象调用。
- fit(9,{count:2,married:false}) 同款模拟。rows 为不同舰群的社区估计值，equipped 为母港装备该炮的战舰实装结果。hasFit(id) 表示有部分资料。
- gunFit(916,[9,276],{married:false}) 战舰昼战混装，输入为舰娘形态 ID 和所有大口径主炮的主数据 ID。unitFit(16758) 按实例获取大口径炮和实际等级。breakdown 拆分基础与个别组，value 为空表示无法可靠合计。结果不含装备面板、改修、阵型等命中项，不验证槽位合法性。支援传 support:true。
- bonuses(281,911) 返回指定装备对指定形态的候选条件，省略舰娘 ID 可读全部规则。shipBonuses(911) 反查。组合条件、数量和星级均须另核对，不自动叠加。无明确适用名单、同名冲突或排除条件有歧义时不作精确匹配。舰种级匹配不保证可装备。
- 命令行例子为 node atlas/cli.cjs gunFit 916 9,276 和 node atlas/cli.cjs bonuses 281 911。PowerShell 请将含逗号的参数放在单引号中。
数据来自[适重炮](https://zh.kcwiki.cn/wiki/适重炮)、[日文命中验证](https://wikiwiki.jp/kancolle/命中と回避について#BBfit)、[装备表](https://zh.kcwiki.cn/wiki/模块:舰娘装备数据改)和[舰级表](https://zh.kcwiki.cn/wiki/模块:ShipClass)。fit.js 为人工核对的部分系数。更新 reference.json 及缓存装备.lua、shipclass.lua 后执行 node atlas/import-bonus.cjs 更新规则，随后同步 POI 快照。

### 改修图鉴
「改修」按日本时间显示可用星期和对应二番舰。目标按装备主数据 ID 保存，每型号一条，要求指定星级及以上的实际件数，已锁、装备中和基地里的实例均计入。独立应用将目标同步到 user.db。更新快照后重新核算。列表先按是否未达标分组，再应用表头排序；星期和类别筛选优先。
查询示例 `a.improvements({day:1,goals:{51:{stars:6,count:2}},scope:'pending'})`。day 为 0 至 6（周日至周六），-1 为全周，scope 可选 pending、done 或 goals。单独调用查询时传入目标，接口不会直接读取浏览器存储。

### 开发图鉴
开发页复用舰娘百科开发记录与可开发性校验。输入 #19 + #25 查共同配方，或用装备名、拼音、秘书舰和资源串搜索。可用数只统计闲置、未锁、未改修的装备。秘书舰条件按原文精确分组，未注明的不合并。出货率只提取明确标记的目标出货率。
舰队助手使用 engine.atlas.live(s).developments({targets:[19,25]}) 或 engine.atlas.open().developments({secretary:'空母系',recipe:'10/10/10/20'})。返回匹配组内全部已收录产物，others 为同组其他装备编号。
开发目标在同一图鉴页面的装备资料、获取途径和开发页共用，在 POI 内同步到 SQLite。默认 spare 只统计未锁、未改修且闲置的装备，owned 统计全部持有。刷新快照后按新库存计算，目标为期望库存量。联合推荐按未达标型号覆盖数、完整的已知出货率合计、单次四资源总量排序。秘书舰候选是部分常规舰种的保守示例，排除未锁舰、入渠舰和远征舰。特殊条件请核对配方说明。
助手调用 a.developmentPlan({19:{count:11},25:{count:14,basis:'spare'}})，返回 progress、pending 和 plans。助手可直接传入 a.readGoals().development。

