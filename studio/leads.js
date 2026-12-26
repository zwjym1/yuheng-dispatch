import {previous,clearLedger} from './ledger'
// Local lead preparation. Source identity stays attached to filtered platform data.
export function leads({show,button,request,currentOpts,session,sol,esc,note,download,cols,followIds}) {
 const types=['KA深谈','新签陌拜','老客巡检']
 const current=typeof sol==='function'?sol():sol
 let editable=session.source==='import', independent=false
 let rows=current.bds.flatMap(b=>b.stopDetails||b.stops).concat(current.deferred||[]).map((s,i)=>({...s,_key:String(i)}))
 const follow=Array.isArray(followIds)?new Set(followIds):null
 let selected=new Set(rows.filter(r=>(!follow||follow.has(r.id))&&!previous(session.source,r)?.hold).map(r=>r._key)),sequence=rows.length,query='',task='',minimum=0,editKey=null
 const $=s=>document.querySelector('#leadPool '+s)
 const number=v=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))
 function invalid(r){
  if(!String(r.label||'').trim()||String(r.label).trim().length>=80)return '名称需为 1–79 字'
  if(!number(r.lng)||!number(r.lat)||r.lng<116.44||r.lng>116.51||r.lat<39.97||r.lat>40.03)return '坐标不在望京范围'
  if(!types.includes(r.taskType))return '任务类型无效'
  if(!number(r.serviceMin)||!Number.isInteger(+r.serviceMin)||r.serviceMin<5||r.serviceMin>90)return '服务时长需为 5–90 整分钟'
  if(!number(r.potential)||!Number.isInteger(+r.potential)||r.potential<0||r.potential>100)return '潜力需为 0–100 整数'
  return ''
 }
 const fingerprint=r=>String(r.label||'').trim().normalize('NFKC')+'|'+Number(r.lng).toFixed(6)+'|'+Number(r.lat).toFixed(6)
 function issues(){
  const seen=new Set(),out=new Map()
  for(const r of rows){const reason=invalid(r),key=fingerprint(r);out.set(r._key,reason|| (seen.has(key)?'重复门店':''));if(!reason)seen.add(key)}
  return out
 }
 const visible=()=>rows.filter(r=>(!query||String(r.label).toLowerCase().includes(query.toLowerCase()))&&(!task||r.taskType===task)&&+r.potential>=minimum)
 function list(){
  const prior=r=>{const h=previous(session.source,r);return h?'<small class="past">'+esc(h.status)+' · '+esc(h.followDate||h.date)+(h.hold?' · 建议暂缓':h.due?' · 待复访':'')+'</small>':''}
  const errors=issues(),filtered=visible(),valid=rows.filter(r=>!errors.get(r._key))
  for(const r of rows)if(errors.get(r._key))selected.delete(r._key)
  $('[data-lead="summary"]').textContent='已选 '+selected.size+' / '+valid.length+' 家有效线索 · '+(rows.length-valid.length)+' 家待修正'
  $('[data-lead="list"]').innerHTML=filtered.map(r=>'<div class="lead-entry"><label><input type="checkbox" data-pick="'+r._key+'" '+(selected.has(r._key)?'checked ':'')+(errors.get(r._key)?'disabled':'')+'><span><b>'+esc(r.label||'未命名门店')+'</b><small>'+esc(r.taskType)+' · '+esc(r.serviceMin)+' 分钟 · 潜力 '+esc(r.potential)+(errors.get(r._key)?' · <em>'+esc(errors.get(r._key))+'</em>':'')+'</small>'+prior(r)+'</span></label>'+(editable?'<button type="button" data-edit="'+r._key+'">修改</button>':'')+'</div>').join('')||'<p>没有匹配线索，可调整筛选条件。</p>'
  $('[data-lead="list"]').querySelectorAll('[data-pick]').forEach(e=>e.onchange=()=>{e.checked?selected.add(e.dataset.pick):selected.delete(e.dataset.pick);list()})
  $('[data-lead="list"]').querySelectorAll('[data-edit]').forEach(e=>e.onclick=()=>editor(e.dataset.edit))
 }
 function render(){
  const name=independent?'手工名单':({sample:'合成演练',live:'高德门店',import:'自有名单'})[session.source]
  show(follow?'待跟进线索池':'地推线索池',`<div id="leadPool"><style>#leadPool .lead-toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#leadPool .lead-toolbar input{flex:1;min-width:90px}#leadPool small{display:block;font-size:12px;color:#64748b}#leadPool .lead-entry{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:10px 0;border-bottom:1px solid #e8edf3}#leadPool label{display:flex;gap:10px;align-items:center}#leadPool .lead-list{max-height:330px;overflow:auto}#leadPool .lead-entry input{flex:none}#leadPool em{color:#b34a13;font-style:normal}#leadPool .lead-editor{padding:14px;background:#f3f7fd;border-radius:12px;margin:12px 0}#leadPool .lead-editor label{justify-content:space-between;margin:8px 0}#leadPool .lead-editor input{width:64%}#leadPool [data-lead=summary]{font-size:14px;color:#125fc9}</style><div class="risk">${name} · 本机线索预处理</div><p>先核对门店与任务，再选择本轮要拜访的线索。筛选只改变列表，需点击“选择筛选结果”才会替换已选名单。${editable?'可在这里修改名单，未生成计划前只影响本次草稿。':'当前来源仅支持筛选；建立手工名单会从空白开始。'}</p><div class="lead-toolbar"><input data-lead="query" aria-label="搜索门店" placeholder="搜索门店" value="${esc(query)}"><select data-lead="task" aria-label="任务筛选"><option value="">所有任务</option>${types.map(t=>'<option '+(task===t?'selected':'')+'>'+t+'</option>').join('')}</select><select data-lead="minimum" aria-label="最低潜力">${[0,40,60,80].map(v=>'<option value="'+v+'" '+(minimum===v?'selected':'')+'>潜力 ≥ '+v+'</option>').join('')}</select></div><div class="lead-toolbar"><button data-lead="due">到期复访</button><button data-lead="all">全选有效线索</button><button data-lead="filtered">选择筛选结果</button><button data-lead="none">清空选择</button>${editable?'<button data-lead="add">新增门店</button>':'<button data-lead="new">新建手工名单</button>'}</div><p data-lead="summary" role="status"></p><div class="lead-editor" data-lead="editor" hidden></div><div class="lead-list" data-lead="list"></div><p>重复项和无效项自动排除。至少选择 1 家、最多 60 家才能生成计划。任务潜力是输入评分，需结合预约与实际跟进核实。</p><div class="lead-toolbar">${button('source','CSV 导入与模板','secondary')}<button data-lead="export">下载所选 CSV</button></div><button data-lead="generate" class="primary">按所选线索生成计划</button><p>已拒绝、已签约、闭店和未到期线索默认不选，可人工复核。合成和自有名单结批后，本机保存门店标识及最近结果，高德名单只在本页匹配。</p><button data-lead="clear">清空跟进历史</button></div>`)
  $('[data-lead="query"]').oninput=e=>{query=e.target.value;list()}
  $('[data-lead="task"]').onchange=e=>{task=e.target.value;list()}
  $('[data-lead="minimum"]').onchange=e=>{minimum=+e.target.value;list()}
  $('[data-lead="due"]').onclick=()=>{selected=new Set(rows.filter(r=>previous(session.source,r)?.due).map(r=>r._key));list()}
  $('[data-lead="clear"]').onclick=e=>{if(e.target.textContent!=='确认清空全部历史'){e.target.textContent='确认清空全部历史';return}clearLedger();render()}
  $('[data-lead="all"]').onclick=()=>{const errors=issues();selected=new Set(rows.filter(r=>!errors.get(r._key)).map(r=>r._key));list()}
  $('[data-lead="filtered"]').onclick=()=>{const errors=issues();selected=new Set(visible().filter(r=>!errors.get(r._key)).map(r=>r._key));list()}
  $('[data-lead="none"]').onclick=()=>{selected.clear();list()}
  if(editable)$('[data-lead="add"]').onclick=()=>editor(null)
  else $('[data-lead="new"]').onclick=()=>{editable=true;independent=true;rows=[];selected.clear();query='';task='';minimum=0;render();editor(null)}
  $('[data-lead="generate"]').onclick=generate
  $('[data-lead="export"]').onclick=()=>{
   const chosen=rows.filter(r=>selected.has(r._key)&&!issues().get(r._key))
   if(!chosen.length)return note('请先选择有效线索')
   if(!editable&&!independent&&session.source==='live'){$('[data-lead=summary]').textContent='实时高德名单仅在会话中筛选，未导出坐标。';return}
   const cell=v=>'"'+(/^[=+@-]/.test(String(v))?"'":"")+String(v).replaceAll('"','""')+'"'
   download(name+'-所选线索.csv',cols+'\n'+chosen.map(r=>asRow(r).map(cell).join(',')).join('\n'),'text/csv')
  }
  list()
 }
 const asRow=r=>[r.label.trim(),+r.lng,+r.lat,r.taskType,+r.serviceMin,+r.potential]
 function editor(key){
  editKey=key
  const r=rows.find(r=>r._key===key)||{label:'',lng:'',lat:'',taskType:'新签陌拜',serviceMin:15,potential:50}
  const el=$('[data-lead="editor"]');el.hidden=false
  el.innerHTML='<b>'+(key===null?'新增门店':'修改门店')+'</b>'+[['label','门店名称','text'],['lng','高德经度','number'],['lat','高德纬度','number'],['serviceMin','服务分钟','number'],['potential','潜力分','number']].map(([k,t,type])=>'<label>'+t+'<input data-field="'+k+'" type="'+type+'" '+(type==='number'?'step="any"':'maxlength="79"')+' value="'+esc(r[k])+'"></label>').join('')+'<label>任务类型<select data-field="taskType">'+types.map(t=>'<option '+(r.taskType===t?'selected':'')+'>'+t+'</option>').join('')+'</select></label><p data-lead="error" class="amber" role="status"></p><button data-lead="save" class="secondary">保存到线索池</button><button data-lead="cancelEdit">取消</button>'
  $('[data-lead="cancelEdit"]').onclick=()=>{el.hidden=true}
  $('[data-lead="save"]').onclick=()=>{
   const next={...r};el.querySelectorAll('[data-field]').forEach(e=>next[e.dataset.field]=e.value.trim())
   const error=invalid(next)||(rows.some(t=>t._key!==key&&fingerprint(t)===fingerprint(next))?'该门店已在线索池中':'')
   if(error){$('[data-lead="error"]').textContent=error;return}
   next._key=key??String(sequence++);next.id=r.id||'D'+next._key
   if(editKey===null)rows.push(next);else rows=rows.map(t=>t._key===key?next:t)
   selected.add(next._key);el.hidden=true;list()
  }
  el.scrollIntoView({block:'nearest'})
 }
 function generate(){
  const errors=issues(),chosen=rows.filter(r=>selected.has(r._key)&&!errors.get(r._key))
  if(chosen.length<1||chosen.length>60)return note('请选择 1 至 60 家有效线索，目前 '+chosen.length+' 家')
  if(editable)request('plan',{source:'import',opts:currentOpts(),rows:chosen.map(asRow)},'正在按所选线索排班')
  else request('plan',{source:session.source,opts:currentOpts(),selectedIds:chosen.map(r=>r.id)},'正在按所选线索排班')
 }
 render()
}
