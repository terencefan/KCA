'use strict'
module.exports=db=>db.exec(`
   CREATE VIEW IF NOT EXISTS initial_equipment AS
    SELECT s.id ship_id,s.name ship_name,j.key+1 slot,j.value->>'item' gear_id,
     j.value->>'star' stars,s.payload->>'remodel' remodel
    FROM ships s,json_each(s.payload,'$.initial') j WHERE j.type='object';
   CREATE VIEW IF NOT EXISTS equipment_sources AS
    SELECT g.id gear_id,'quest' kind,j.value source FROM gear g,json_each(g.payload,'$.quests') j
    UNION ALL SELECT g.id,'history',j.value FROM gear g,json_each(g.payload,'$.history') j
    UNION ALL SELECT g.id,'regular',j.value FROM gear g,json_each(g.payload,'$.regular') j
    UNION ALL SELECT g.id,'ship',j.value FROM gear g,json_each(g.payload,'$.grants') j
    UNION ALL SELECT g.id,'upgrade',j.value FROM gear g,json_each(g.payload,'$.from') j
    UNION ALL SELECT id,'development',json_object('recipe',payload->>'development') FROM gear WHERE payload->>'develop'=1;
   CREATE VIEW IF NOT EXISTS improvement_routes AS
    SELECT g.id gear_id,j.key branch,nullif(j.value->>'target',0) target_id,j.value recipe
    FROM gear g,json_each(g.payload,'$.routes') j;
  `)
