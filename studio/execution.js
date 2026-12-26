import {fileCard} from './field-card'
import {remember,validDate} from './ledger'
const states=['已推进','约下次','负责人不在','拒绝','闭店','已签约']
const follow=['约下次','负责人不在']
const $=s=>document.querySelector(s)
const clicks=(id,fn)=>{const el=$('#'+id);if(el)el.onclick=fn}
const btn=(id,label,c='secondary')=>'<button class="'+c+'" id="'+id+'">'+label+'</button>'
let job=null,watch
const date=()=>new Date().toLocaleString('zh-CN',{hour12:false})
export function execution({session,sol,names,focus,show,esc,button,download,note,pool,api,source,modal,refreshBrief,holds,reported=()=>[]}){
 const s=sol(), rows=s.bds.flatMap((b,i)=>b.stops.map(d=>({...d,i})))
 const lookup=id=>rows.find(d=>d.id===id)
 function locked(cmd){
  if(!job||!(/^(plan\d|undo|solve|live|sample|explore|source|leads|walk|move:|settings)/.test(cmd)))return false
  show('执行批次已锁定','<p>已有任务单可能在外勤手中。请先核对回执并在执行台结批，再调整名单或切换计划。</p>'+button('ops','查看执行批次','primary'));return true
 }
 function stats(){
  const vals=Object.values(job?.records||{}).map(r=>r.status)
  return {总任务:rows.length,已反馈:vals.length,已推进:vals.filter(v=>['已签约','已推进'].includes(v)).length,待跟进:vals.filter(v=>follow.includes(v)).length,闭店:vals.filter(v=>v==='闭店').length,超时人数:s.metrics.rejectedBdCount}
 }
 function text(){
  const a=stats()
  return '已反馈 '+a.已反馈+'/'+a.总任务+' 家，推进或签约 '+a.已推进+' 家，待复访 '+a.待跟进+' 家，闭店 '+a.闭店+' 家。'
 }
 function report(){return job?'<h3>执行回报 · '+job.batch+'</h3><p>'+text()+'</p>':''}
 function advice(){
  const a=stats(),msg=[]
  if(a.闭店)msg.push('闭店线索先核验营业状态，已从复访队列排除。')
  if(a.待跟进)msg.push('复访前先确认负责人到店时间。可在结批后将这些店转入下一轮。')
  if(s.metrics.lateCount||a.超时人数||s.deferred.length)msg.push('存在超限或延期，优先处理高潜力预约，发布前检查排班。')
  const now=new Date(),minute=now.getHours()*60+now.getMinutes()-540
  const late=job&&rows.filter(d=>!job.records[d.id]&&d.endMin+15<minute&&d.endMin>job.start)
  if(late?.length)msg.push(late.length+' 家超过计划结束 15 分钟仍未反馈，请核实进度，暂不判定迟到。')
  if(!msg.length)msg.push(a.已反馈===rows.length?'本批已收齐，可导出复盘。':'暂无已上报异常。优先核对下一站的营业及预约情况。')
  return msg.join(' ')
 }
 function begin(){
  const d=new Date()
  job={batch:s.snapshotHash+'-'+crypto.randomUUID().slice(0,8),origin:source(),start:d.getHours()*60+d.getMinutes()-540,records:{},created:date(),hash:s.snapshotHash}
  $('.ops').classList.add('running')
 }
 function feedback(id){
  const d=lookup(id);if(!d)return
  show('登记拜访结果','<h3>'+esc(d.label)+'</h3><p>'+names[d.i]+' · '+d.taskType+' · '+d.startTime+'</p>'+(job?'':'<p>首次保存将创建本机执行批次并锁定当前计划。</p>')+'<label class="line">现场结果<select id="outcome"><option value="">请选择</option>'+states.map(v=>'<option '+(job?.records[id]?.status===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label class="line">复访日期<input id="followDate" type="date" value="'+(job?.records[id]?.followDate||'')+'"></label><p>复访日期仅用于约下次和负责人不在。</p>'+btn('record','保存并更新简报','primary'))
  clicks('record',()=>{
   const status=$('#outcome').value;if(!status)return $('#outcome').focus()
   if(!job)begin()
   job.records[id]={status,followDate:follow.includes(status)?$('#followDate').value:'',at:date(),via:'手动'}
   board(d.i)
  })
 }
 function archive(){
  download('复盘-'+job.batch+'.json',JSON.stringify({...job,stats:stats(),advice:advice(),assignments:rows.map(d=>({id:d.id,owner:names[d.i]}))},null,2),'application/json')
 }
 function finish(){
  const followIds=rows.filter(d=>follow.includes(job.records[d.id]?.status)||!job.records[d.id]).map(d=>d.id).concat(s.deferred.map(d=>d.id))
  show('结批与复访','<p>'+text()+'</p><p>未反馈、延期与待复访共 '+followIds.length+' 家。结批将导出复盘并解锁计划，原批次不能再接收回执。</p>'+btn('finish','保存复盘并结批','primary')+(followIds.length?btn('follow','保存并带入下一轮线索池','row'):'')+btn('return','返回执行台','row'))
  const end=()=>{archive();const ok=remember(session.source,rows,job);job=null;refreshBrief();if(!ok)note('浏览器存储不可用，仅在本页保留记录');$('.ops').classList.remove('running');modal.close()}
  clicks('finish',end);clicks('follow',()=>{end();pool(followIds)});clicks('return',()=>board())
 }
 function board(idx=focus>=0?focus:0){
  refreshBrief();clearInterval(watch)
  const b=s.bds[idx]
  show('外勤执行台','<div class="risk"><b id="progressText">'+text()+'</b><br><small>规则建议 · 反馈后更新</small><div id="advice">'+advice()+'</div></div>'+
   (session.available.ai?btn('localAI',session.available.cloud?'生成云端 AI 简报 · 仅汇总数字':'生成本机 AI 简报','link')+'<p id="aiText"></p>':'')+
   (!job?'<p>确认当前 '+source()+' 计划后生成批次，锁定任务归属。现场结果需手动登记或导入外勤回执。</p>'+btn('begin','创建执行批次','primary')+btn('resume','恢复已保存的同方案进度','row')+'<input type="file" id="restore" hidden accept=".json">':
   '<small>'+job.batch+' · '+job.created+'</small><div class="line">'+btn('card','下载任务单')+btn('copy','复制群消息')+btn('receipt','导入回执')+button('incident','临时离岗 · 试算改派','link')+'</div><input type="file" id="response" hidden accept=".json"><p id="statusLine">可手动转发到钉钉、企微、微信或飞书。任务单需在浏览器打开，下载 JSON 回执后发回。未自动发送。</p>')+
   '<label class="line">外勤人员<select id="member">'+s.bds.map((d,i)=>'<option value="'+i+'" '+(idx===i?'selected':'')+'>'+names[i]+' · '+d.stops.length+' 家</option>').join('')+'</select></label><div class="legs">'+b.stops.map(d=>btn('visit'+d.id,d.startTime+'　'+esc(d.label)+'<small>'+esc(job?.records[d.id]?.status||'登记')+'</small>','row')).join('')+'</div>'+(job?'<div class="line">'+btn('backup','保存进度')+btn('end','结批与复访','primary')+'</div><small>仅当前页面保留进度，关闭前请保存。回执只校验批次与归属，不验证本人身份。</small>':''))
  $('#member').onchange=e=>board(+e.target.value)
  watch=setInterval(()=>{if(!modal.open||!$('#advice'))return clearInterval(watch);$('#advice').textContent=advice()},30000)
  clicks('begin',()=>{
   const blocked=holds()
   if(blocked.length||s.metrics.rejectedBdCount||s.metrics.lateCount||s.metrics.peakViolations||s.deferred.length){
    show('发布前复核','<div class="risk warn">'+blocked.length+' 家建议暂缓 · '+s.metrics.rejectedBdCount+' 人超时 · '+s.metrics.lateCount+' 人晚于 18:00 · '+s.metrics.peakViolations+' 次饭点冲突 · '+s.deferred.length+' 家延期</div>'+blocked.map(d=>'<p>'+esc(d.label)+' · '+esc(d.h.status)+'</p>').join('')+button('leads','返回线索池核对','primary')+btn('confirmJob','已核对，仍按当前计划创建','row'))
    clicks('confirmJob',()=>{begin();board(idx)})
   }else{begin();board(idx)}
  })
  clicks('localAI',async()=>{const out=$('#aiText');out.textContent='正在生成建议…';try{out.textContent=(await api('brief',stats())).text}catch(e){out.textContent=e.message}})
  for(const d of b.stops)clicks('visit'+d.id,()=>feedback(d.id))
  clicks('backup',archive);clicks('end',finish)
  clicks('card',()=>download('任务单-'+names[idx]+'.html',fileCard(job,names[idx],b.stops,esc),'text/html'))
  clicks('copy',async()=>{
   const msg=job.origin+' · '+names[idx]+' · '+job.batch+'\n'+b.stops.map(d=>d.startTime+' '+d.label+' '+d.taskType).join('\n')+'\n请用任务单登记结果并返回回执。'
   try{await navigator.clipboard.writeText(msg);$('#statusLine').textContent='已复制个人任务，尚未发送。'}catch{$('#statusLine').textContent=msg}
  })
  clicks('receipt',()=>$('#response').click());clicks('resume',()=>$('#restore').click())
  const input=$('#response')||$('#restore')
  input.onchange=async()=>{
   try{
    const file=input.files[0];if(!file||file.size>100000)throw Error()
    const data=JSON.parse(await file.text())
    if(job){
     if(data.batch!==job.batch||data.person!==names[idx]||!Array.isArray(data.results)||!data.results.length||new Set(data.results.map(r=>r.id)).size!==data.results.length||data.results.some(r=>!b.stops.some(d=>d.id===r.id)||!states.includes(r.status)||!validDate(r.followDate)))throw Error()
     const incoming=data.results.map(r=>({id:r.id,status:r.status,followDate:follow.includes(r.status)?r.followDate||'':''}))
     const conflicts=incoming.filter(r=>job.records[r.id]&&(job.records[r.id].status!==r.status||(job.records[r.id].followDate||'')!==r.followDate))
     const batch=job.batch
     const apply=()=>{
      if(!job||job.batch!==batch)return note('批次已变化，请重新导入回执')
      for(const r of incoming){
       const old=job.records[r.id]
       if(old&&old.status===r.status&&(old.followDate||'')===r.followDate)continue
       const history=old?[...(old.history||[]),{status:old.status,followDate:old.followDate||'',at:old.at,via:old.via}]:[]
       job.records[r.id]={status:r.status,followDate:r.followDate,at:date(),via:'回执',...(history.length?{history}:{})}
      }
      board(idx)
     }
     if(conflicts.length){
      show('回执与已有结果不同','<p>请核对后选择是否用本次回执更新。原记录会保留在复盘文件中。</p>'+conflicts.map(r=>{const old=job.records[r.id];return '<p><b>'+esc(lookup(r.id).label)+'</b><br>已有 '+esc(old.status)+' · '+esc(old.followDate||'无复访日期')+'<br>本次 '+esc(r.status)+' · '+esc(r.followDate||'无复访日期')+'</p>'}).join('')+btn('confirmReceipt','确认更新并保留修改记录','primary')+btn('cancelReceipt','保留已有结果','row'))
      clicks('confirmReceipt',apply);clicks('cancelReceipt',()=>board(idx));return
     }
     apply();return
    }else{
     if(data.hash!==s.snapshotHash||data.origin!==source()||!new RegExp('^'+s.snapshotHash+'-[0-9a-f]{8}$').test(data.batch)||!Number.isFinite(data.start)||Object.entries(data.records).some(([id,r])=>!lookup(id)||!states.includes(r.status)||!validDate(r.followDate)))throw Error()
     begin();Object.assign(job,{batch:data.batch,records:data.records,start:data.start,created:esc(data.created)})
    }
    board(idx)
   }catch{input.value='';$('#advice').textContent='文件未导入。请检查批次、人员、计划及是否与已有反馈冲突。'}
  }
 }
 function revise(t){
  const completed=new Set([...Object.keys(job?.records||{}),...reported().map(r=>r.storeId)])
  const assignments=plan=>new Map(plan.bds.flatMap((b,i)=>b.stops.map(d=>[d.id,{owner:i,start:d.startMin,end:d.endMin,task:d.taskType}])))
  const before=assignments(s),after=assignments(t)
  const changed=[...completed].some(id=>{
   const a=before.get(id),b=after.get(id)
   return a&&(!b||a.owner!==b.owner||a.start!==b.start||a.end!==b.end||a.task!==b.task)
  })
  if(changed){
   show('已有现场反馈','<p>调整会改写已有结果或现场签报门店的时间或负责人。请使用最后一条已反馈拜访之后的时间重新试算。</p>'+button('close','返回','primary'))
   return false
  }
  if(job){job.hash=t.snapshotHash;job.batch=t.snapshotHash+'-'+crypto.randomUUID().slice(0,8)}
  return true
 }
 return {stats,advice,board,feedback,locked,report,revise,running:!!job,done:id=>!!job?.records[id]}
}
window.addEventListener('beforeunload',e=>{if(job){e.preventDefault();e.returnValue=true}})

