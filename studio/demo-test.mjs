import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const s=createServer((req,res)=>{
const x=req.url.split('/').pop()||'index.html'
if(!['demo.js','work.css','index.html'].includes(x)){res.writeHead(404);res.end();return}
res.setHeader('content-type',({'demo.js':'text/javascript','work.css':'text/css','index.html':'text/html'})[x]+';charset=utf-8');res.end(readFileSync(new URL('../docs/'+x,import.meta.url)))})
await new Promise(ok=>s.listen(0,'127.0.0.1',ok))
const b=await chromium.launch({channel:'chrome'})
try{
const e=[]
for(const width of [1440,390]){
const p=await b.newPage({viewport:{width,height:900}})
p.setDefaultTimeout(8000)
p.on('pageerror',err=>{e.push(err.message);console.log(err.message.slice(0,160))})
await p.goto(process.argv[2]||'http://127.0.0.1:'+s.address().port+'/yuheng-dispatch/')
const click=k=>p.locator('[data-do="'+k+'"]:visible').first().click()
await p.waitForTimeout(1100)
console.log(width,(await p.innerText('body')).slice(0,115))
assert.equal(await p.locator('.node').count(),60)
await click('compare');await click('stress')
await p.waitForSelector('#stressView')
assert.match(await p.innerText('#stressView'),/720/)
await click('close')
await click('watch');await click('triage')
await click('trial');await p.getByText('自行消化',{exact:true}).first().waitFor();console.log('trial OK')
}
assert.deepEqual(e,[])
}finally{await b.close();s.close()}

