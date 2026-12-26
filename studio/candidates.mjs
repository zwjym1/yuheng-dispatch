import {solveGeoTerritory,edgeWalkMin} from '../scripts/gt_or_engine.mjs'
function summary(group){
 const left=group.slice().sort((a,b)=>a.x-b.x||a.y-b.y)
 let current=left.shift(),walk=0
 while(left.length){
   const costs=left.map(n=>edgeWalkMin(current,n))
   const min=Math.min(...costs)
   walk+=min
   current=left.splice(costs.indexOf(min),1)[0]
 }
 return {walk,work:walk+group.reduce((n,s)=>n+s.serviceMin,0),value:group.reduce((n,s)=>n+s.potential,0)}
}
const cv=xs=>{
 const mean=xs.reduce((a,b)=>a+b)/xs.length
 return Math.sqrt(xs.reduce((a,b)=>a+(b-mean)**2,0)/xs.length)/mean*100
}
// Try connected east-west bands, then test single moves and mutual exchanges on the same bank.

export function candidates(options){
 const base=solveGeoTerritory(options)
 const stores=base.bds.flatMap(b=>b.stopDetails)
 const counts=['N','S'].map(bank=>stores.filter(d=>d.bank===bank).length)
 const k=base.inputs.k
 const n=counts[0]===0?0:counts[1]===0?k:Math.min(k-1,Math.max(1,Math.round(k*counts[0]/stores.length)))
 function district(w,v){
 const north=n; let groups=[]
 for(const [bank,n] of [['N',north],['S',k-north]]){
  const sorted=stores.filter(d=>d.bank===bank).sort((a,b)=>a.x-b.x)
  for(let i=0;i<n;i++) groups.push(sorted.slice(i*sorted.length/n,(i+1)*sorted.length/n))
 }
 const score=rows=>w*cv(rows.map(r=>r.work))+v*cv(rows.map(r=>r.value))+rows.reduce((a,r)=>a+r.walk+100*Math.max(0,r.work-base.inputs.maxWorkMin),0)
 for(let pass=0;pass<40;pass++){
  const costs=groups.map(summary)
  let best=score(costs),next
  for(const [i,a] of groups.entries())for(const [j,b] of groups.entries()){
    if(i===j||a[0].bank!==b[0].bank||a.length<2)continue
    for(const x of a)for(const y of (i<j?[null,...b]:[null])){
      const g=groups.slice()
      g[i]=a.filter(d=>d!==x)
      if(y)g[i].push(y)
      g[j]=b.filter(d=>d!==y).concat(x)
      const rows=costs.slice()
      rows[i]=summary(g[i]); rows[j]=summary(g[j])
      const cost=score(rows)
      if(cost<best-1e-6){next=g;best=cost}
    }
  }
  if(!next)break
  groups=next
 }
 const swaps=groups.flatMap((g,toBd)=>g.filter(d=>!base.bds[toBd].stops.includes(d.id)).map(d=>({storeId:d.id,toBd})))
 const sol=solveGeoTerritory({...options,swaps})
 
 return sol
}

 return [district(5,2),district(20,4),base]
}
