'use strict'
const unknown = '无法核实本战血量，请撤退'
// Mother-port HP is useful before departure, but can be stale during a battle.
// Do not feed this list back into the battle-result mask.
function portDamage(state) {
  const info=state?.info
  if(!info?.fleets?.[0]?.api_ship?.some(id=>id>0))return null
  const repairing=new Set(Object.values(info.repairs||{}).map(r=>r?.api_ship_id))
  const lines=[]
  for(const [n,fleet] of Object.values(info.fleets).entries()){
    if(!Array.isArray(fleet?.api_ship))return null
    for(const [j,id] of fleet.api_ship.entries()){
      if(id===-1)continue
      const ship=info.ships?.[id],now=ship?.api_nowhp,max=ship?.api_maxhp
      if(!Number.isInteger(now)||!Number.isInteger(max)||max<=0||now<0||now>max)return null
      if(now*4>max)continue
      const name=state.const?.$ships?.[ship.api_ship_id]?.api_name||'舰娘 #'+id
      lines.push('第'+(n+1)+'舰队 · '+(j+1)+'号 '+name+' '+now+'/'+max+(repairing.has(id)?' · 入渠中':''))
    }
  }
  return lines
}
function inspect(state, result) {
  const {sortie,info} = state
  const {deckShipId:ids,deckHp:hp} = result || {}
  const flags = sortie?.sortieStatus
  if (!result?.valid || !Array.isArray(ids) || !Array.isArray(hp) || ids.length !== hp.length ||
      !Array.isArray(flags) || flags.length !== 4 || !flags.some(Boolean) ||
      !Array.isArray(sortie.escapedPos)) return unknown
  const combined = flags[0] && sortie.combinedFlag > 0
  if (flags.filter(Boolean).length !== (combined ? 2 : 1) || (combined && !flags[1])) return unknown
  const seen = new Set(), danger = []
  for (let i=0;i<4;i++) {
    if (!flags[i]) continue
    const fleet = info?.fleets?.[i]?.api_ship
    if (!Array.isArray(fleet) || !(fleet[0]>0)) return unknown
    for (const [j,id] of fleet.entries()) {
      if (id === -1) continue
      if (!Number.isInteger(id) || id<=0 || seen.has(id)) return unknown
      seen.add(id)
      const pos = (combined && i===1 ? 6 : 0)+j
      if (sortie.escapedPos.includes(pos)) continue
      const ship = info.ships?.[id], max=ship?.api_maxhp
      const k=ids.indexOf(id), now=hp[k]
      if (k<0 || ids.lastIndexOf(id)!==k || !Number.isFinite(now) || now<0 ||
          !Number.isInteger(max) || max<=0 || now>max) return unknown
      if (now*4<=max) {
        const name=state.const?.$ships?.[ship.api_ship_id]?.api_name || '舰娘'
        danger.push('第'+(i+1)+'舰队 · '+(j+1)+'号 '+name+' '+now+'/'+max)
      }
    }
  }
  if (ids.some(id=>id>0 && !seen.has(id))) return unknown
  return danger.join('　')
}
function monitor(read,display) {
  let prior,phase,last,atSea=false,stamp,cell
  const equal=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i])
  const resultPath=/^\/kcsapi\/api_req_(sortie|combined_battle)\/battleresult$/
  function event(type,path) {
    try {
      if (type==='network.error') {
        if(atSea) display(unknown)
        return
      }
      if(type==='game.request') {
        if(resultPath.test(path)) {
          const s=read(),battle=s.battle
          prior=battle.result
          const status=battle._status
          stamp=status?.time
          cell=status?.currentCell
          phase=status?.battle && status.result
          const current=phase&&stamp>0&&cell!=null&&cell===s.sortie.currentNode
          // POI sets valid on the final result only. Use the current battle
          // for the provisional check, never the preceding node's result.
          display(current?inspect(s,{...phase,valid:true}):unknown)
        }
        return
      }
      if(path==='/kcsapi/api_port/port' || /^\/kcsapi\/api_req_map\/(start|next)$/.test(path)) {
        atSea=path!=='/kcsapi/api_port/port'
        prior=phase=last=null
        display('')
      } else if(resultPath.test(path)) {
        atSea=true
        const s=read(), r=s.battle?.result
        const sameBattle=stamp>0&&r?.time===stamp&&cell!=null&&r.mapCell===cell
        const linked=r&&phase&&r.deckHp===phase.deckHp&&r.deckShipId===phase.deckShipId
        last=phase&&r&&r!==prior&&(linked||sameBattle&&equal(r.deckHp,phase.deckHp)&&equal(r.deckShipId,phase.deckShipId))?r:null
        phase=null
        display(inspect(s,last))
      } else if(last && /^\/kcsapi\/api_req_(sortie|combined_battle)\/goback_port$/.test(path)) {
        display(inspect(read(),last))
      }
    } catch { display(unknown) }
  }
  return event
}
module.exports={inspect,monitor,unknown,portDamage}
