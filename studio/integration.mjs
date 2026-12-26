import {chromium} from 'playwright-core'
import {studioServer} from './server.mjs'
import assert from 'node:assert/strict'
const stores=Array.from({length:18},(_,i)=>({id:'L'+i,label:i?'模拟门店'+i:'A&B <测试>',x:.12+i%9*.09,y:i<9?.23:.72,bank:i<9?'N':'S',isRealPoi:true,hasEntranceCoord:i%2===0,lng:116.461+i%9*.002,lat:i<9?40.008:40.001,tier:i%3?'TOUCH':'DEEP',serviceMin:i%3?15:36,potential:63+i}))
let reads=0
const server=studioServer({allowDotEnv:false,keys:{webKey:'mock',jsKey:'mock'},loadPois:async()=>++reads===1?{ready:true,stores}:{ready:false},walk:async({segments})=>({polylines:Object.fromEntries(segments.map(e=>[e.from+'->'+e.to,{durationMin:11,distanceM:730,coords:[e.fromGcj,e.toGcj]}]))})})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage()
 p.setDefaultTimeout(5000)
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await p.route('**/*',r=>{
 if(r.request().url().startsWith(url))return r.continue()
 if(!r.request().url().startsWith('https://webapi.amap.com/maps?'))return r.abort()
 return r.fulfill({contentType:'text/javascript',body:`
 window.calls=[]
 class Overlay{
 constructor(opts){this.opts=opts;calls.push(opts)}
 getPitch(){return 56} getRotation(){return -18} setStyle(){} on(type,cb){if(type==='complete')setTimeout(cb,10)}
 setFitView(){calls.push('fit')} setPitch(n){calls.push('pitch'+n)} setZoomAndCenter(){calls.push('center')} setZoom(){} zoomIn(){} zoomOut(){} getZoom(){return 15}
 setMapStyle(){} setRotation(){} add(){} remove(){} addControl(){}
 }
 window.AMap={Map:Overlay,Buildings:Overlay,TileLayer:{Satellite:Overlay,RoadNet:Overlay},ControlBar:Overlay,Text:Overlay,Marker:Overlay,Polyline:Overlay,CircleMarker:Overlay,Polygon:Overlay}
 `})
 })
 const click=id=>p.locator('[data-do="'+id+'"]').first().click()
 await p.goto(url)
 await click('layers');await click('layer:3d_white')
 await p.waitForSelector('iframe.loaded')
 const frame=p.frames().find(f=>f.url()===url+'/map-frame')
 await frame.waitForFunction(()=>calls.includes('fit'))
 await click('layers');await click('layer:standard');await frame.waitForFunction(()=>calls.includes('pitch0'))
 await click('layers');await click('layer:satellite');await frame.waitForFunction(()=>calls.includes('pitch48'))
 await click('source');await click('live');await p.waitForSelector('.source.live')
 assert.equal(await p.locator('.node').count(),18)
 await click('compare')
 assert.match(await p.innerText('dialog'),/待校准 12 段/)
 await click('coverage0')
 assert.match(await p.innerText('dialog'),/步行路线校准/)
 await click('walk')
 await p.waitForFunction(()=>document.querySelector('dialog h2')?.textContent==='步行校准结果')
 assert.ok((await p.innerText('dialog')).includes('12 / 12'))
 await click('close')
 await click('bd0');await frame.waitForFunction(()=>calls.some(c=>c?.showDir))
 await frame.evaluate(()=>parent.postMessage({type:'STORE_CLICK',detail:{bdIdx:0,storeId:'L0'}},location.origin))
 await p.waitForSelector('dialog a')
 assert.equal(await p.innerText('dialog h2'),'A&B <测试>')
 await click('locate:L0');await frame.waitForFunction(()=>calls.includes('center'))
 await click('home');await click('source');await click('live')
 await p.waitForFunction(()=>document.querySelector('dialog h2')?.textContent==='操作未完成')
 await click('close')
 assert.equal(await p.locator('.node').count(),18)
 assert.ok((await p.innerText('.verify')).includes('12/12'))
 assert.deepEqual(errors,[])
 console.log('Mock JS API, POI, REST, navigation, failure preservation passed')
}finally{await browser.close();server.close()}

