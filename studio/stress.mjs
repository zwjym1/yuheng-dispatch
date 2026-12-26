import {retime} from '../scripts/gt_studio_timeline.mjs'
import {setImmediate as yieldTurn} from 'node:timers/promises'

export function failed(m,inputs){
 return !!(m.rejectedBdCount||m.lateCount||m.peakViolations||m.deferredCount||m.emptyBdCount||(inputs.forbidBarrier&&m.totalCrossings))
}
export async function stress({plans,polylines},cancelled=()=>false){
 const rows=[]
 for(const s of plans){
  const durations=[15,30,45,60].map(extra=>({extra,total:0,safe:0,saved:0,remaining:0,skipped:0}))
  for(const [bdIdx,b] of s.bds.entries())for(const t of b.timeline.filter(t=>t.taskType)){
   for(const r of durations){
    if(t.startMin>=540){r.skipped++;continue}
    const event={type:'delay',bdIdx,minute:Math.min(t.startMin+.01,540),extra:r.extra}
    const a=retime(s,polylines,{...event,relief:false})
    r.total++
    if(!failed(a.metrics,s.inputs))r.safe++
    else {
     const z=retime(s,polylines,{...event,relief:true})
     if(!failed(z.metrics,s.inputs))r.saved++
     else r.remaining++
    }
   }
   await yieldTurn()
   if(cancelled())return
  }
  rows.push({durations,baseFailed:failed(s.metrics,s.inputs)})
 }
 return rows
}
