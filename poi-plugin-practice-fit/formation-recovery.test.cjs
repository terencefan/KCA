const {test}=require('node:test')
const assert=require('node:assert/strict')
const {titleMatches}=require('./formation')
test('塔什干确认窗兼容混合字母，拒绝同级驱逐冲突和错误等级',()=>{
 const t={name:'Ташкент改',id:16640,type:2,lv:121}
 const ships={16640:{api_id:16640,api_lv:121,api_ship_id:1},148:{api_id:148,api_lv:121,api_ship_id:2}}
 const s={info:{ships},const:{$ships:{1:{api_stype:2},2:{api_stype:9}}}}
 assert.equal(titleMatches(s,t,'Τawκe','121'),true)
 assert.equal(titleMatches(s,t,'Τawκe','122'),false)
 assert.equal(titleMatches(s,t,'','121'),false)
 assert.equal(titleMatches(s,t,'金剛改二丙','121'),false)
 ships[9]={api_id:9,api_lv:121,api_ship_id:1}
 assert.equal(titleMatches(s,t,'Τawκe','121'),false)
})
