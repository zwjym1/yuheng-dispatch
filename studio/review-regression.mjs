import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {studioServer} from './server.mjs'
import {openWhenReady} from './open-when-ready.mjs'
import {chromium} from 'playwright-core'
import {buildSync} from 'esbuild'
const server=studioServer({allowDotEnv:false,keys:{}})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port
const opts={k:6,maxWorkMin:360,forbidBarrier:true,avoidPeak:true}
async function post(p){const r=await fetch(url+'/studio-api/plan',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(p)});assert.equal(r.status,200);return r.json()}
let browser
try{
 let base=await post({source:'sample',opts})
 const chosen=base.plans[0].bds.flatMap(b=>b.stopDetails).slice(0,4).map(s=>s.id)
 let sub=await post({source:'sample',id:base.id,opts,selectedIds:chosen})
 assert.equal(sub.plans[0].metrics.totalStores,4)
 sub=await post({source:'sample',id:sub.id,opts:{...opts,maxWorkMin:320}})
 assert.equal(sub.plans[0].metrics.totalStores,4)
 const reset=await post({source:'sample',id:sub.id,opts,refresh:true})
 assert.equal(reset.plans[0].metrics.totalStores,60)
 assert.equal(reset.plans[0].snapshotHash,base.plans[0].snapshotHash)
 const partial=await post({source:'sample',opts:{...opts,weights:{barrier:.45}}})
 assert.deepEqual(partial.plans[2].inputs.weights,{work:.45/1.3,potential:.2/1.3,walk:.2/1.3,barrier:.45/1.3})
 const invalid=await post({source:'sample',opts:{...opts,weights:{walk:null,work:'',potential:'invalid',unknown:100}}})
 assert.deepEqual(invalid.plans[2].inputs.weights,base.plans[2].inputs.weights)
 console.log('API passed: subset preserved, explicit reset restores 60, partial weights keep defaults')
 const bundled=buildSync({entryPoints:[new URL('./work.js',import.meta.url).pathname.slice(1)],bundle:true,write:false}).outputFiles[0].text
 browser=await chromium.launch({channel:'chrome',headless:true})
 const page=await browser.newPage()
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.request().url()===url+'/work.js'?r.fulfill({contentType:'text/javascript',body:bundled}):r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url)
 await page.waitForSelector('.node')
 const click=k=>page.locator('[data-do="'+k+'"]:visible').first().click()
 await click('leads');await page.locator('[data-lead="none"]').click()
 const checks=page.locator('input[data-pick]')
 for(let i=0;i<4;i++)await checks.nth(i).check()
 const response=page.waitForResponse(r=>r.url()===url+'/studio-api/plan')
 await page.locator('[data-lead="generate"]').click()
 assert.equal((await(await response).json()).plans[0].metrics.totalStores,4)
 await page.waitForFunction(()=>document.querySelectorAll('.node').length===4)
 await click('source')
 const restored=page.waitForResponse(r=>r.url()===url+'/studio-api/plan')
 await click('sample')
 assert.equal((await(await restored).json()).plans[0].metrics.totalStores,60)
 await page.waitForFunction(()=>document.querySelectorAll('.node').length===60)
 assert.deepEqual(errors,[])
 console.log('Browser passed: lead selection 4 -> restore button -> 60, no page errors')
 let attempts=0,opened=[]
 const ready=await openWhenReady(4197,{attempts:4,pause:async()=>{},fetchImpl:async()=>{attempts++;if(attempts===1)throw Error('not ready');return {ok:true,text:async()=>attempts===2?'other app':'<script src="/work.js"></script>'}},open:u=>opened.push(u)})
 assert(ready);assert.equal(attempts,3);assert.deepEqual(opened,['http://127.0.0.1:4197/'])
 opened=[]
 assert.equal(await openWhenReady(4197,{attempts:2,pause:async()=>{},fetchImpl:async()=>{throw Error('failed')},open:u=>opened.push(u)}),false)
 assert.deepEqual(opened,[])
 for(const f of ['Open_Studio.cmd','Open_Live.cmd'])assert.match(readFileSync(new URL(f,import.meta.url),'utf8'),/start "" \/b node open-when-ready\.mjs/)
 console.log('Launcher passed: waits for correct service and stays closed on failure')
}finally{if(browser)await browser.close();server.close()}
