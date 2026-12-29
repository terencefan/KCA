'use strict'
// Fixed equipment stays on its ship. Only the last two positions vary.
const second=[597,9991,12,39],third=[137,2,69,24461],fourth=[37,10817,13,93,132,233]
const extended=[...third,13847,10559]
const modes={
 online:{name:'在线补铝',limit:60,routes:[2,3,6],ships:[second,third,fourth]},
 away:{name:'临时出门',limit:240,routes:[38,21,37],ships:[[...second,176,2080],extended,fourth]},
 work:{name:'上班',limit:600,routes:[36,24,37],ships:[[...second,16255,14824],extended,fourth]}
}
const names={597:'鬼怒改二',9991:'神風改',12:'長月改',39:'弥生改',176:'菊月改',2080:'卯月改',16255:'神威改',14824:'Commandant Teste',
 137:'天龍改二',2:'睦月改二',69:'如月改二',24461:'宗谷',13847:'神風改',10559:'春風改',
 37:'龍田改二',10817:'水無月改',13:'皐月改二',93:'文月改二',132:'望月改',233:'三日月改'}
module.exports={modes,names}
