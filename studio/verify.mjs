import assert from 'node:assert/strict'
import {studioServer} from './server.mjs'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const server=studioServer({keys:{},allowDotEnv:false})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port
try{
 for(const path of ['/','/work.js','/work.css','/NOTICE.txt'])assert.equal((await fetch(url+path)).status,200)
 const post=async (path,p)=>{
  const res=await fetch(url+'/studio-api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(p)})
  assert.equal(res.status,200)
  return res.json()
 }
 for(const k of [4,5,6]){
  const {plans,id}=await post('plan',{source:'sample',opts:{k,maxWorkMin:360}})
  assert.equal(plans.length,3)
  for(const s of plans){
   const ids=s.bds.flatMap(b=>b.stopDetails).concat(s.deferred).map(t=>t.id)
   assert.equal(ids.length,60);assert.equal(new Set(ids).size,60)
  }
  const rows=await post('stress',{id,plan:0})
  assert.equal(rows.length,3)
  const counts={tested:0,skipped:0,conflicts:0}
  for(const p of rows)for(const x of p.durations){
   assert.equal(x.total,x.safe+x.saved+x.remaining)
   assert.equal(x.total+x.skipped,60)
   counts.tested+=x.total;counts.skipped+=x.skipped;counts.conflicts+=x.remaining
  }
  console.log(k,counts)
 }
}finally{server.close()}
execFileSync(process.execPath,['award-review.mjs'],{cwd:new URL('.',import.meta.url)})
assert.equal(createHash('sha256').update(readFileSync(new URL('award-review.json',import.meta.url))).digest('hex'),'00ced054fc0f5ea7c5dade93cf047a4cc11ca736591904be684af7a527c27c91')
console.log('Offline verification passed')
