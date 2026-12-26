import {previous} from './ledger'
export function briefing({s,plans,names,session,titles,button,show,run,esc}){
 const rows=s.bds.flatMap((b,i)=>b.stopDetails.map(d=>({...d,i})))
 const past=rows.map(d=>({...d,h:previous(session.source,d)})).filter(d=>d.h)
 const hold=past.filter(d=>d.h.hold),due=past.filter(d=>d.h.due)
 const margins=s.bds.map(b=>Math.min(s.inputs.maxWorkMin-b.totalWorkMin,540-b.finishMin))
 const tight=Math.min(...margins),i=margins.indexOf(tight)
 const m=s.metrics,remaining=m.totalSegments-m.verifiedSegments
 const issues=s.bds.filter(b=>b.reasons.length).length
 const stats=run.stats()
 const title=run.running?'执行进度':hold.length?'重复拜访提醒':issues||s.deferred.length?'排班风险':'出发前检查'
 const msg=run.running?stats.已反馈+' / '+rows.length+' 家已反馈':hold.length?hold.length+' 家建议暂缓':issues||s.deferred.length?issues+' 人异常 · '+s.deferred.length+' 家延期':names[i]+' 机动余量 '+tight.toFixed(1)+' 分'
 const bar=Math.round(100*stats.已反馈/Math.max(1,rows.length))
 function tile(){
  return '<button data-do="brief" class="brief"><span class="signal"><i></i>'+title+'</span><strong>'+msg+'</strong><span class="hint">'+(run.running?'推进 '+stats.已推进+' 家 · 待复访 '+stats.待跟进+' 家':remaining?'还有 '+remaining+' 段步行待校准':'查看约束与任务分布')+'　↗</span><span class="sky">'+s.bds.map((b,j)=>'<i style="height:'+Math.min(100,Math.max(9,b.totalWorkMin*100/s.inputs.maxWorkMin))+'%;opacity:'+(j===i?1:.47)+'"></i>').join('')+'</span></button>'
 }
 function open(){
  const canCompare=plans.every(t=>!t.event&&t.metrics.verifiedSegments===m.verifiedSegments)&&(!m.verifiedSegments||!remaining)
  const best=canCompare&&plans.filter(t=>t.metrics.meetsTarget15Pct).sort((a,b)=>a.metrics.totalWalkMin-b.metrics.totalWalkMin)[0]
  const delta=best?best.metrics.totalWalkMin-m.totalWalkMin:0
  const choice=best&&best!==s&&!run.running?'<h3>如果把工时离散度限制在 15%</h3><p>「'+titles[plans.indexOf(best)]+'」满足限制，团队步行'+(delta>=0?'增加':'减少')+Math.abs(delta).toFixed(1)+' 分钟，工时差由 '+m.workGapMin+' 变为 '+best.metrics.workGapMin+' 分钟。</p>'+button('plan'+plans.indexOf(best),'查看该方案','secondary'):''
  const peak=s.bds[i]
  show(title,'<div class="risk '+(issues||hold.length||s.deferred.length?'warn':'')+'"><b>'+msg+'</b><br>'+(run.running?run.advice():'按净工时和 18:00 两项限制计算，未计首末通勤。')+'</div>'+
   (run.running?'<div class="response"><i style="width:'+bar+'%"></i></div>'+button('ops','查看现场回报','primary'):'')+
   '<h3>需要优先处理</h3>'+
   (hold.length?button('leads','复核 '+hold.length+' 家暂缓拜访的门店','row'):'')+
   (s.deferred.length?button('risk','确认 '+s.deferred.length+' 家延期任务','row'):'')+
   button('bd'+i,names[i]+' · '+peak.stopDetails.length+' 家 · 最后一站 '+(peak.stopDetails.length?peak.stops.at(-1).endTime:'未安排')+' ↗','row')+
   (remaining?button('checkwalk',remaining+' 段仍为估算，查看步行校准 ↗','row'):'')+
   button('risk','查看额外预留 30 分钟的影响 ↗','row')+choice+
   '<h3>跨批次跟进</h3><p>'+due.length+' 家到期或待确认，'+hold.length+' 家建议暂缓。'+(session.source==='live'?'高德名单仅在当前页面匹配。':'按同来源、同店名与同坐标匹配最近一次结批结果。')+'</p>'+
   past.slice(0,8).map(d=>'<div class="line">'+esc(d.label)+'<small>'+esc(d.h.status)+' '+esc(d.h.followDate||d.h.date)+'</small></div>').join('')+
   (!run.running?button('leads','核对线索池','secondary'):'')+'<p><small>规则分析 · 随计划及反馈更新</small></p>')
 }
 return {tile,open,hold}
}
