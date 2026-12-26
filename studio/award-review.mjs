import { candidates } from './candidates.mjs'
import { retime } from '../scripts/gt_studio_timeline.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const opts={scenario:'wangjing_60_real',k:6,forbidBarrier:true,avoidPeak:true,maxWorkMin:360}
const durations=[15,30,45,60]
const results=candidates(opts).map((plan,index)=>{
 const s=retime(plan),ids=p=>p.bds.flatMap(b=>b.stopDetails).concat(p.deferred).map(d=>d.id).sort()
 const original=ids(s)
 assert.equal(new Set(original).size,60)
 function failed(p){
  assert.deepEqual(ids(p),original)
  const m=p.metrics
  return Boolean(m.rejectedBdCount||m.lateCount||m.peakViolations||m.totalCrossings||m.deferredCount||m.emptyBdCount)
 }
 const row={index,baseFailed:failed(s),walk:s.metrics.totalWalkMin,cv:s.metrics.workCvPct,cases:0,failedBefore:0,rescued:0,stillFailed:0,newFailures:0,changedWhileFeasible:0,walkAndCvWorse:0,leaveDeferred:[]}
 for(const [bdIdx,b] of s.bds.entries()){
  for(const t of b.timeline.filter(t=>t.taskType))for(const extra of durations){
   const event={type:'delay',bdIdx,minute:t.startMin+0.01,extra}
   const a=retime(s,{}, {...event,relief:false}),z=retime(s,{}, {...event,relief:true})
   const before=failed(a),after=failed(z)
   row.cases++
   if(before){row.failedBefore++;if(!after)row.rescued++;else row.stillFailed++}
   else {if(after)row.newFailures++;if(z.changes.length)row.changedWhileFeasible++
    if(z.metrics.totalWalkMin>a.metrics.totalWalkMin && z.metrics.workCvPct>a.metrics.workCvPct)row.walkAndCvWorse++}
  }
  const l=retime(s,{}, {type:'leave',bdIdx,minute:315})
  assert.deepEqual(ids(l),original)
  row.leaveDeferred.push(l.deferred.length)
 }
 assert.equal(row.cases,240)
 return row
})
console.table(results)
writeFileSync(new URL('./award-review.json',import.meta.url),JSON.stringify({synthetic:true,opts,durations,results},null,2))

