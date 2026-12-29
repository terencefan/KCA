'use strict'
// Persist only confirmed results and numeric IDs. Never store the network envelope.
function classify({path='',body,postBody={}}={},s={}){
 if(!body||body.api_result!=null&&body.api_result!==1)return
 const b=body.api_data??body
 if(/\/api_req_(?:sortie|combined_battle|practice)\/battleresult$/.test(path)&&b.api_win_rank){
  return ['battle',{rank:b.api_win_rank,practice:path.includes('practice'),map:s.sortie?.sortieMapId,node:s.sortie?.currentNode?.api_no,
   ships:Object.values(s.info?.fleets||{})[Math.max(0,s.sortie?.sortieStatus?.findIndex(Boolean)??0)]?.api_ship?.filter(x=>x>0),drop:b.api_get_ship?.api_ship_id}]
 }
 if(path.endsWith('/api_req_mission/result')&&b.api_clear_result!=null)
  return ['expedition',{fleet:Number(postBody.api_deck_id)||undefined,name:b.api_quest_name,result:b.api_clear_result,resources:b.api_get_material,
   rewards:[b.api_get_item1,b.api_get_item2].filter(Boolean).map(x=>({id:x.api_useitem_id,count:x.api_useitem_count}))}]
 const id=Number(postBody.api_quest_id??b.api_quest_id)
 if(path.endsWith('/api_req_quest/clearitemget')&&id>0)return ['quest_claimed',{id}]
}
module.exports={classify}
