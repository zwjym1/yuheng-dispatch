import {randomUUID} from 'node:crypto'
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const STATES=['前往','到店','洽谈','受阻','已完成','离岗']
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function field(member,token){
 const rows=member.stops.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.startTime+' '+d.label)+'</option>').join('')
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>外勤签报 · ${esc(member.name)}</title><style>*{box-sizing:border-box}body{margin:0;background:#f1f5fb;color:#162844;font:15px/1.6 system-ui;max-width:500px;padding:24px 20px;margin:auto}header{color:#176bed;font-weight:700}h1{font-size:30px;line-height:1.3}.hero{padding:23px;border-radius:24px;background:linear-gradient(140deg,#1148a4,#187cf6);color:white;box-shadow:0 8px 24px #155ac129}.hero p{margin-bottom:0;opacity:.85}label{display:block;margin:24px 0 8px;font-weight:650}select,button{font:inherit;width:100%;padding:14px;border:1px solid #d6dfec;border-radius:13px;background:white;color:#172d4c}button{background:#176bed;color:white;border:0;margin:25px 0 6px;cursor:pointer;font-weight:650}small{color:#657690}#result{min-height:60px;padding:14px 0;color:#096c56}.help{background:#e5ebf4;border-radius:16px;padding:16px;color:#53667e;font-size:13px}</style><header>↗ 域衡智策 · 现场签报</header><h1>${esc(member.name)}<br>让团队知道你的进度</h1><div class="hero"><b>现场信息直达主管观察台</b><p>主动更新状态，帮助主管及时安排支援。</p></div><form><label for="store">当前门店</label><select id="store">${rows}</select><label for="status">现场状态</label><select id="status">${STATES.map(s=>'<option>'+s+'</option>').join('')}</select><button>发送现场签报</button></form><div id="result" role="status">尚未发送</div><div class="help">本页仅主动上报所选门店与状态，不采集 GPS。签报时间由服务记录。需要连接主管使用的同一服务。链接包含个人签报权限，请勿转发。</div><script>const token=${JSON.stringify(token)};document.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=document.querySelector('button'),out=document.querySelector('#result');b.disabled=true;out.textContent='正在发送…';try{const r=await fetch('/pulse/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,storeId:document.querySelector('#store').value,status:document.querySelector('#status').value})});const d=await r.json();if(!r.ok)throw Error(d.error);out.textContent='已送达 · '+new Date(d.at).toLocaleTimeString('zh-CN',{hour12:false})+' · '+d.status}catch(e){out.textContent=e.message||'发送失败，请检查连接'}finally{b.disabled=false}};</script></html>`
}
export function createPulse({now=Date.now,ttl=12*60*60*1000}={}){
 const batches=new Map(),tokens=new Map()
 function prune(){for(const [batch,b]of batches)if(now()-b.at>ttl){for(const m of b.members.values())tokens.delete(m.token);batches.delete(batch)}}
 const timer=setInterval(prune,60000).unref()
 const handler=async(req,res)=>{
  prune()
  const url=new URL(req.url,'http://localhost')
  const send=(body,status=200,type='application/json')=>{res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'"});res.end(type==='application/json'?JSON.stringify(body):body)}
  const check=(yes,msg)=>{if(!yes)throw Error(msg)}
  try{
   if(req.method==='GET'&&url.pathname==='/pulse/field'){
    const token=url.searchParams.get('token'),entry=tokens.get(token)
    check(entry,'链接已失效，请向主管重新领取')
    return send(field(entry.member,token),200,'text/html')
   }
   check(req.method==='POST'&&req.headers['content-type']?.startsWith('application/json'),'请求格式无效')
   check(!req.headers.origin||['http://','https://'].some(p=>req.headers.origin===p+req.headers.host),'请求来源无效')
   let raw='';req.setEncoding('utf8');for await(const c of req){raw+=c;check(raw.length<50000,'请求过大')}
   const p=JSON.parse(raw)
   if(url.pathname==='/pulse/create'){
    check(UUID.test(p.batch)&&Number.isInteger(p.idx)&&p.idx>=0&&p.idx<6,'批次或人员无效')
    check(typeof p.name==='string'&&p.name.length>0&&p.name.length<=40&&Array.isArray(p.stops)&&p.stops.length>0&&p.stops.length<=60,'请提供人员与有效任务')
    check(p.stops.every(s=>typeof s.id==='string'&&/^[a-zA-Z0-9_.:-]{1,80}$/.test(s.id)&&typeof s.label==='string'&&s.label.length>0&&s.label.length<120)&&new Set(p.stops.map(s=>s.id)).size===p.stops.length,'任务列表无效')
    let b=batches.get(p.batch)
    if(!b){check(batches.size<64,'当前批次过多，请稍后再试');b={at:now(),members:new Map()};batches.set(p.batch,b)}
    const previous=b.members.get(p.idx);if(previous)tokens.delete(previous.token)
    const token=randomUUID(),member={name:p.name,token,idx:p.idx,stops:p.stops.map(s=>({id:s.id,label:s.label,startTime:String(s.startTime||'待定').slice(0,8)})),latest:previous?.latest||null}
    b.members.set(p.idx,member);tokens.set(token,{member,batch:p.batch})
    return send({url:'/pulse/field?token='+token,expiresAt:b.at+ttl})
   }
   if(url.pathname==='/pulse/read'){
    check(UUID.test(p.batch),'批次无效')
    const b=batches.get(p.batch)
    return send(b?Array.from(b.members.values()).filter(m=>m.latest).map(m=>({...m.latest})):[])
   }
   if(url.pathname==='/pulse/report'){
    const entry=tokens.get(p.token);check(entry,'链接已失效，请向主管重新领取')
    check(entry.member.stops.some(s=>s.id===p.storeId)&&STATES.includes(p.status),'请选择有效门店和状态')
    entry.member.latest={idx:entry.member.idx,storeId:p.storeId,status:p.status,at:now()}
    return send(entry.member.latest)
   }
   return send({error:'接口不存在'},404)
  }catch(e){return send({error:/^[\u3400-\u9fff]/.test(e.message)?e.message:'请求数据无效'},400)}
 }
 handler.close=()=>clearInterval(timer)
 return handler
}
