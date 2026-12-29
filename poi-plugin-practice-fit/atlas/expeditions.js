'use strict'
// POI $missions and EZ Exped expedReqs / exped-extra-info, 2026-12-29.
const names={"1":"练习航海","2":"长距离练习航海","3":"警备任务","4":"对潜警戒任务","5":"海上护卫任务","6":"防空射击演习","7":"观舰式预演","8":"观舰式","9":"油轮护卫任务","10":"强行侦察任务","11":"铝土运输任务","12":"资源运输任务","13":"鼠运输作战","14":"包围陆战队撤收作战","15":"诱饵机动部队支援作战","16":"舰队决战援护作战","17":"敌地侦察作战","18":"航空机运输作战","19":"北号作战","20":"潜艇哨戒任务","21":"北方鼠运输作战","22":"舰队演习","23":"航空战舰运用演习","24":"北方航路海上护卫","25":"通商破坏作战","26":"敌母港空袭作战","27":"潜艇通商破坏作战","28":"西方海域封锁作战","29":"潜艇派遣演习","30":"潜艇派遣作战","31":"与海外舰接触","32":"远洋练习航海","33":"前卫支援任务","34":"舰队决战支援任务","35":"MO作战","36":"水上机基地建设","37":"东京急行","38":"东京急行（贰）","39":"远洋潜艇作战","40":"水上机前线运输","41":"文莱泊地近海哨戒","42":"米船团护卫（一号）","43":"米船团护卫（二号）","44":"航空装备运输任务","45":"铝土船团护卫","46":"南西海域战斗哨戒","100":"兵站强化任务","101":"海峡警备行动","102":"长时间对潜警戒","103":"南西方面联络线哨戒","104":"小笠原近海哨戒线","105":"小笠原近海战斗哨戒","110":"南西方面航空侦察作战","111":"敌泊地强袭反击作战","112":"南西诸岛离岛哨戒作战","113":"南西诸岛离岛防卫作战","114":"南西诸岛搜索歼灭战","115":"精锐水雷战队夜袭","131":"西方海域侦察作战","132":"西方潜艇作战","133":"与欧洲方面友军接触","141":"拉包尔方面舰队进出","142":"强行鼠运输作战"}
const rewards={1:'高速修复材',2:'高速建造材',3:'开发资材',4:'改修资材',10:'小家具箱',11:'中家具箱',12:'大家具箱',59:'伊良湖'}
module.exports=s=>require('./expeditions.json').map(r=>{
 const m=s.const?.$missions?.[r.id]
 const active=Object.values(s.info?.fleets||{}).find(f=>f.api_mission?.[0]&&f.api_mission[1]===r.id)
 const [fuel,ammo,steel,bauxite]=r.resources
 const bonus=[m?.api_win_item1||r.first,m?.api_win_item2||r.second].filter(([id])=>id).map(([id,n])=>({id,n,name:rewards[id]||'#'+id}))
 return {...r,bonus,name:names[r.id],jp:m?.api_name||r.jp,minutes:m?.api_time||r.minutes,
  fuel,ammo,steel,bauxite,fleet:active?.api_id||0,back:active?.api_mission[2]||0,
  flag:r.requirements.find(e=>e.type==='FSLevel')?.level||0,total:r.requirements.find(e=>e.type==='LevelSum')?.level||0,
  drums:r.requirements.find(e=>e.type==='DrumCount')?.count||0}
})
