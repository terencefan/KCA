'use strict'
const jp=require('./development-jp.json')
function verify(id,ref){
 const master=ref?.develop??null,recipe=!!ref?.development
 const listed=jp.yes.includes(id),excluded=jp.no.includes(id),article=jp.articles.includes(id)
 const evidence=[['舰娘百科装备表',master],['百科开发配方',recipe||null],['日文开发表',listed||null],['日文不可开发表',excluded?false:null],['日文单品页',article||null]]
 const positive=recipe||master===true,negative=master===false||excluded
 const conflict=negative&&(positive||listed||article)
 // The recipe and master tables share a publisher. Never count them as two independent sources.
 const confirmed=(positive&&(listed||article))||(!positive&&!listed&&!article&&master===false&&excluded)
 const develop=confirmed?positive:conflict?null:positive||listed||article?true:negative?false:null
 const status=confirmed?(conflict?'交叉确认 · 存在旧记录':'交叉确认'):conflict?'冲突待核':'缺少独立佐证'
 return {develop,confirmed,conflict,status,evidence:evidence.filter(x=>x[1]!=null),secretary:jp.secretaries[id],
  url:jp.url,article:article?'https://wikiwiki.jp/kancolle/'+encodeURIComponent(ref.name.replaceAll('/','／')):undefined}
}
module.exports=verify
