import {cloudBrief,cloudReady} from './cloud-brief.mjs'
import {runLiveMcpBridge} from '../scripts/amap_judge_live_bridge.mjs'
import {stress,failed} from './stress.mjs'
import {createPulse} from './pulse-server.mjs'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {resolveRuntimeKeys,renderMapFrameHtml,fetchLiveWangjingPois} from '../scripts/amap_judge_live_bridge.mjs'
import {parseDispatchCommand} from '../scripts/gt_nl_dispatch.mjs'
import {riverLatAtLng} from '../scripts/gt_or_engine.mjs'
import {routeBatch} from '../scripts/gt_studio_routes.mjs'
import {retime} from '../scripts/gt_studio_timeline.mjs'
import {candidates} from './candidates.mjs'
const read=f=>readFileSync(new URL(f,import.meta.url))
const staticFiles={'/':['index.html','text/html'],'/work.js':['dist/work.js','text/javascript'],'/work.css':['work.css','text/css'],'/NOTICE.txt':['NOTICE.txt','text/plain']}
const check=(yes,msg)=>{if(!yes)throw Error(msg)}
function imported(rows){
 check(Array.isArray(rows)&&rows.length>=1&&rows.length<=60,'请导入 1 至 60 家门店')
 const seen=new Set()
 return rows.map((r,i)=>{
  const [name,x,y,type,t,p]=r, label=String(name||'').trim(), lng=Number(x),lat=Number(y),serviceMin=Number(t),potential=Number(p)
  const fail='第 '+(i+2)+' 行'
  check(label&&label.length<80&&lng>=116.44&&lng<=116.51&&lat>=39.97&&lat<=40.03,fail+' 请检查名称或望京范围内的高德坐标')
  check(['KA深谈','新签陌拜','老客巡检'].includes(type)&&Number.isInteger(serviceMin)&&serviceMin>=5&&serviceMin<=90&&p!==''&&Number.isInteger(potential)&&potential>=0&&potential<=100,fail+' 请检查任务类型、分钟或潜力分')
  const key=label+'|'+lng+'|'+lat
  check(!seen.has(key),fail+' 门店重复');seen.add(key)
  return {id:'U'+(i+1),label,lng,lat,x:(lng-116.4585)/.0265,y:(40.011-lat)/.0175,bank:lat>riverLatAtLng(lng)?'N':'S',tier:type==='KA深谈'?'DEEP':'TOUCH',taskType:type,serviceMin,potential,isRealPoi:true,imported:true}
 })
}
function options(o,source,stores){
 const k=Number(o.k),maxWorkMin=Number(o.maxWorkMin)
 check(Number.isInteger(k)&&k>=2&&k<=6&&Number.isInteger(maxWorkMin)&&maxWorkMin>=60&&maxWorkMin<=480,'人数 2–6，净工时上限 60–480 分钟')
 const out={k,maxWorkMin,forbidBarrier:o.forbidBarrier!==false,avoidPeak:o.avoidPeak!==false,scenario:source==='sample'?'wangjing_60_real':source==='live'?'wangjing_live_poi':'imported'}
 if(stores)Object.assign(out,{smallBatch:true,k:Math.min(k,stores.length),customStores:stores,customLabel:source==='live'?'高德周边餐饮 · 任务为模拟':'自有名单',dataSourceTag:source==='live'?'AMAP_LIVE_POI_V5_EPHEMERAL':'USER_LIST'})
 if(o.weights)out.weights=Object.fromEntries(['walk','work','potential','barrier']
  .filter(k=>typeof o.weights[k]==='number'||typeof o.weights[k]==='string'&&o.weights[k].trim()!=='')
  .filter(k=>Number.isFinite(Number(o.weights[k])))
  .map(k=>[k,Math.max(0,Math.min(100,Number(o.weights[k])))]))
 return out
}
export function studioServer({allowDotEnv=true,keys=resolveRuntimeKeys({allowDotEnv}),loadPois=fetchLiveWangjingPois,walk=routeBatch}={}){
 const pulse=createPulse()
 const sessions=new Map()
 const sweep=setInterval(()=>{for(const [id,s] of sessions)if(Date.now()-s.ts>30*60_000)sessions.delete(id)},60000).unref()
 const server=createServer(async(req,res)=>{
  const send=(body,type='application/json',status=200)=>{
   res.writeHead(status,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Type':type+'; charset=utf-8',...(req.url==='/map-frame'?{'Content-Security-Policy':"frame-ancestors 'self'"}:{'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' data: blob:; connect-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"})})
   res.end(type==='application/json'?JSON.stringify(body):body)
  }
  try{
   const url=req.url
   if(url.startsWith('/pulse'))return pulse(req,res)
   if(req.method==='GET'){
    if(url==='/favicon.ico'){res.writeHead(204);return res.end()}
    if(Object.hasOwn(staticFiles,url)){const [file,mime]=staticFiles[url];return send(read(file),mime)}
    if(url==='/map-frame')return send(renderMapFrameHtml(keys),'text/html')
    return send({},'application/json',404)
   }
   check(req.method==='POST'&&req.headers['content-type']?.startsWith('application/json')&&(!req.headers.origin||req.headers.origin==='http://'+req.headers.host),'请求来源无效')
   let raw='';req.setEncoding('utf8')
   for await(const chunk of req){raw+=chunk;check(raw.length<100000,'名单过大')}
   const p=JSON.parse(raw)
   if(url==='/studio-api/parse')return send(parseDispatchCommand(String(p.text||'').replace(/不避饭点/g,'忽略饭点').slice(0,160)))
   if(url==='/studio-api/brief'){
    const model=process.env.STUDIO_LOCAL_MODEL
    check(model||cloudReady(),'未配置模型，已保留规则建议')
    const summary=Object.fromEntries(['总任务','已反馈','已推进','待跟进','闭店','超时人数','受阻人数','未签报','延期','最小余量'].filter(k=>Number.isFinite(p[k])).map(k=>[k,Math.min(540,Math.max(-540,Number(p[k])||0))]))
    try{
     if(cloudReady())return send(await cloudBrief(summary))
     const r=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(20000),body:JSON.stringify({model,stream:false,prompt:'根据下列地推数据，用100字以内中文写一条主管简报和两项行动建议，不编造事实，不声称已执行。'+JSON.stringify(summary)})})
     const d=await r.json();if(!d.response)throw Error()
     return send({text:String(d.response).slice(0,600)})
    }catch{throw Error('模型未就绪，保留规则建议')}
   }
   const old=sessions.get(p.id)
   if(url==='/studio-api/keep'){if(old)old.ts=Date.now();return send({active:!!old})}
   if(url==='/studio-api/release'){sessions.delete(p.id);return send({released:true})}
   const commit=s=>{
    while(sessions.size>=24)sessions.delete(sessions.keys().next().value)
    const id=randomUUID()
    sessions.set(id,{...s,testing:false,ts:Date.now()})
    const {source,polylines,plans,fetchedAt}=s
    send({id,source,polylines,plans,fetchedAt,available:{ai:cloudReady()||!!process.env.STUDIO_LOCAL_MODEL,cloud:cloudReady(),js:!!keys.jsKey,rest:!!keys.webKey}})
   }
   if(url==='/studio-api/plan'){
    const source=p.source||'sample'
    check(['sample','live','import'].includes(source),'未知场景')
    let stores=null,fetchedAt=null
    if(source!=='sample'&&source===old?.source&&!p.refresh&&!p.rows){stores=old.stores;fetchedAt=old.fetchedAt}
    else if(source==='live'){
     check(p.refresh&&keys.webKey,'实时数据已过期或未配置 Web 服务，请重新加载')
     const result=await loadPois({allowDotEnv,targetCount:36})
     check(result.ready&&result.stores.length>=12,'未取得足够的高德门店，原计划已保留。请检查服务权限、配额和网络。')
     stores=result.stores;fetchedAt=Date.now()
    }else if(source==='import')stores=imported(p.rows)
    if(p.selectedIds){
     check(old && old.source===source && Array.isArray(p.selectedIds),'请从当前名单勾选门店')
     const pool=old.pool||old.plans[0].bds.flatMap(b=>b.stopDetails).concat(old.plans[0].deferred)
     stores=pool.filter(d=>p.selectedIds.includes(d.id))
     check(stores.length>=1 && stores.length===p.selectedIds.length,'请至少选择 1 家有效门店')
    }else if(old?.source===source&&!p.refresh&&!p.rows&&old.stores)stores=old.stores
    const opts=options(p.opts,source,stores)
    if(source==='sample'&&stores)Object.assign(opts,{customLabel:'合成演练',dataSourceTag:'SYNTHETIC_SUBSET'})
    const polylines={}
    const plans=candidates(opts).map(s=>retime(s,polylines))
    return commit({source,stores,plans,polylines,fetchedAt,pool:plans[0].bds.flatMap(b=>b.stopDetails)})
   }
   check(old,'当前会话已过期，请刷新或重新导入')
   const s=old.plans[p.plan]
   check(Number.isInteger(p.plan)&&s,'方案不存在')
   old.ts=Date.now()
   if(url==='/studio-api/bridge'){
    check(keys.webKey&&p.confirm===true,'请先确认使用高德服务')
    const r=await runLiveMcpBridge({mode:'live',allowDotEnv})
    check(r.mode==='LIVE_MCP_REST'&&r.trace.length===3&&r.trace.every(t=>['OK','REST_POLYLINE_VERIFIED'].includes(t.status)),'接口未完整返回，未使用历史回放。请稍后重试')
    const {distanceM,durationMin,origin,destination,crossingCount}=r.bridgeRoute
    const direct=Math.round(Math.hypot((origin[0]-destination[0])*111320*Math.cos(origin[1]*Math.PI/180),(origin[1]-destination[1])*111320))
    check(distanceM>0&&durationMin>0&&direct>0,'未取得有效步行结果')
    return send({direct,distanceM,durationMin,crossingCount,trace:r.trace.map(t=>({tool:t.tool,latencyMs:t.latencyMs}))})
   }
   if(url==='/studio-api/stress'){
    check(!old.plans.some(x=>x.events?.some(e=>e.type!=='move')||['leave','delay'].includes(x.event?.type)),'请在延误或离岗前比较初始计划')
    check(!old.testing,'当前排班正在推演，请稍后重试')
    old.testing=true
    try{
     const result=await stress(old,()=>res.destroyed)
     if(result)send(result)
     return
    }finally{delete old.testing}
   }
   if(url==='/studio-api/walk'||p.event?.type==='move')check(!['leave','delay'].includes(s.event?.type),'发生事件后仅可继续延误或离岗，请在演练前校准或调店')
   if(url==='/studio-api/walk'){
    check(keys.webKey,'未配置高德 Web 服务')
    const segments=s.bds.filter((_,i)=>p.bdIdx===-1||p.bdIdx===i).flatMap(b=>b.segments).filter(t=>!old.polylines[t.from+'->'+t.to])
    check(segments.length>0,'没有需要校准的路段')
    const ac=new AbortController()
    res.once('close',()=>{if(!res.writableFinished)ac.abort()})
    const result=await walk({segments},{webKey:keys.webKey,signal:ac.signal})
    if(ac.signal.aborted)return
    check(Object.keys(result.polylines).length||!result.failures?.every(f=>f.reason==='INVALID_SEGMENT'),'未取得可用路段，保留估算。请核实门店坐标、入口和楼层。')
    check(Object.keys(result.polylines).length,'未取得有效步行路线，保留估算。请检查路线范围、服务权限或配额。')
    const polylines={...old.polylines,...result.polylines}
    return commit({...old,polylines,plans:old.plans.map(t=>['delay','leave'].includes(t.event?.type)?t:retime(t,polylines))})
   }
   if(url==='/studio-api/trial'){
    check(p.event?.type==='delay','仅支持延时试算')
    return send([false,true].map(relief=>{
      const t=retime(s,old.polylines,{...p.event,relief})
      return {metrics:t.metrics,changes:t.changes,failed:failed(t.metrics,t.inputs)}
    }))
   }
   if(url==='/studio-api/event'){
    check(['leave','move','delay'].includes(p.event?.type),'事件无效')
    const preview=retime(s,old.polylines,p.event)
    const plans=old.plans.slice();plans[p.plan]=preview
    return commit({...old,plans})
   }
   return send({},'application/json',404)
  }catch(e){if(!res.destroyed)send({error:/^[\u3400-\u9fff]/.test(e.message)?e.message:'无法完成计算，请检查输入或服务状态'},'application/json',400)}
 })
 server.on('close',()=>{pulse.close();clearInterval(sweep)})
 return server
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.argv[2]||4197)
 studioServer().listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
}
