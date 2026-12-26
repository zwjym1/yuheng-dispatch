// Only opaque identifiers and categorical outcomes are retained after closing a batch.
const key='gt:ledger-v1'
const volatile=new Map()
let records={}
try{records=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
const today=()=>{
 const d=new Date()
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export function validDate(value){
 if(!value)return true
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value))return false
 const d=new Date(value+'T00:00:00Z')
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value
}
const identity=(source,d)=>[source,d.label.trim().normalize('NFKC'),d.lng.toFixed(6),d.lat.toFixed(6)].join('|')
export async function identify(data){
 if(data.source==='live')return
 const ids=new Map()
 await Promise.all(data.plans[0].bds.flatMap(b=>b.stopDetails).concat(data.plans[0].deferred).map(async d=>{
  const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity(data.source,d)))
  ids.set(d.id,Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join(''))
 }))
 for(const s of data.plans)for(const d of s.bds.flatMap(b=>b.stopDetails.concat(b.stops)).concat(s.deferred))d.historyKey=ids.get(d.id)
}
export function remember(source,rows,job){
 for(const d of rows){
  const r=job.records[d.id]
  if(!r)continue
  const record={status:r.status,followDate:r.followDate||'',date:today(),owner:d.i,updated:Date.now()}
  if(source==='live')volatile.set(identity(source,d),record)
  else if(d.historyKey) records[d.historyKey]=record
 }
 if(source!=='live'){
  records=Object.fromEntries(Object.entries(records).sort((a,b)=>b[1].updated-a[1].updated).slice(0,1500))
  try{localStorage.setItem(key,JSON.stringify(records))}catch{return false}
 }
 return true
}
export function previous(source,d){
 const r=source==='live'?volatile.get(identity(source,d)):records[d.historyKey]
 if(!r||!validDate(r.followDate))return
 const revisit=['约下次','负责人不在'].includes(r.status)
 return {...r,due:revisit&&(!r.followDate||r.followDate<=today()),hold:['拒绝','闭店','已签约'].includes(r.status)||Boolean(revisit&&r.followDate&&r.followDate>today())}
}
export function clearLedger(){records={};volatile.clear();try{localStorage.removeItem(key)}catch{}}


