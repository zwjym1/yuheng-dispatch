function nearStop(t){
 if(t.verified||!t.fromGcj||!t.toGcj)return false
 const [x,y]=t.fromGcj,[u,v]=t.toGcj,r=Math.PI/180
 return 12742000*Math.asin(Math.sqrt(Math.sin((v-y)*r/2)**2+Math.cos(y*r)*Math.cos(v*r)*Math.sin((u-x)*r/2)**2))<.5
}
function nearNotice(legs){
 const count=legs.filter(nearStop).length
 return count?'<p class="risk">'+count+' 段门店坐标相距不足 0.5 米。保留两店拜访，通行时间暂估，请核实入口和楼层。</p>':''
}
import {identify} from './ledger'
import {briefing} from './brief'
const brief=()=>briefing({s:sol(),plans:DATA,names,session,titles,button,show,run:run(),esc})
function refreshBrief(){
 const el=$('.brief')
 if(el&&session)el.outerHTML=brief().tile()
}
import {camera} from './camera.js'
import {leads} from './leads.js'
import {execution} from './execution.js'
let showLines=true
const pool=(followIds)=>leads({show,button,request,currentOpts,session,sol,esc,note,download,cols,followIds})
const run=()=>execution({session,sol,names,focus,show,esc,button,download,note,pool,api,source,modal,refreshBrief,reported:()=>[...(signed.get(sol())||[])].map(storeId=>({storeId})),holds:()=>brief().hold})
import {Map,Clock3,AudioLines,Volume2,VolumeX,Info,GitCompareArrows,ChevronRight,ChevronLeft,Check,Plus,Minus,Scan,Play,Pause,Footprints,ArrowUpRight,X,MapPin,Route,Users,Store,Layers,ArrowRight,Download} from 'lucide'
import {Howl} from 'howler'
import {animate} from 'motion'
import {city} from './city'
const $=s=>document.querySelector(s)
const icon=(shape,size=18)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shape.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
const button=(id,body,cls='',title='')=>'<button data-do="'+id+'" class="'+cls+'" '+(title?'title="'+title+'" aria-label="'+title+'"':'')+'>'+body+'</button>'
const colors=['#146bf5','#f06a30','#9b52df','#009c86','#e24984','#6471ce']
const names=['林一','徐然','陈晓','周航','苏晴','程野']
const titles=['街区就近','折中分配','综合权重']
let plan=0,focus=-1,minute=0,timer,sound=false,zoom=1,dx=0,dy=0,drag,flat=false
const sol=()=>DATA[plan],fmt=n=>Math.floor(Math.round(n)/60)+'时'+String(Math.round(n)%60).padStart(2,'0')+'分'
const time=n=>String(9+Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0')
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
const enter=el=>{if(!reduced)animate(el,{opacity:[.55,1],transform:['translateY(5px)','translateY(0)']},{duration:.25})}
function cue(freq){
 let bytes=new Uint8Array(44+3300),d=new DataView(bytes.buffer)
 for(const [i,t] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let j=0;j<t.length;j++)bytes[i+j]=t.charCodeAt(j)
 for(const [i,v] of [[4,3336],[16,16],[24,22050],[28,22050],[40,3300]])d.setUint32(i,v,true)
 for(const [i,v] of [[20,1],[22,1],[32,1],[34,8]])d.setUint16(i,v,true)
 for(let i=0;i<3300;i++)bytes[i+44]=128+Math.sin(i*freq*Math.PI/11025)*Math.exp(-i/570)*Math.min(1,i/70)*57
 return new Howl({src:['data:audio/wav;base64,'+btoa(String.fromCharCode(...bytes))],format:['wav'],volume:.44})
}
let sounds
function ping(confirm=false){if(sound){sounds??=[cue(610),cue(910)];sounds[+confirm].play()}}
function portrait(i){
 const hair=['#282d37','#462e2a','#342728','#1e3140','#613926','#292f32'][i],skin=i%2?'#f2b994':'#ffd0aa'
 return `<svg class="face" viewBox="0 0 44 44" style="background:${colors[i]}25"><circle cx="22" cy="45" r="15" fill="${colors[i]}"/><path d="M18 27v7q4 5 8 0v-7" fill="${skin}"/><rect x="10" y="6" width="24" height="${[18,18,27,17,26,17][i]}" rx="10" fill="${hair}"/><rect x="12" y="11" width="20" height="21" rx="10" fill="${skin}"/><path d="${['M10 19Q8 3 22 6T34 19L29 13 28 17 21 12Z','M10 17Q10 0 27 7L33 5 32 15 20 12Z','M10 20Q7 4 21 5Q36 4 33 22L26 12Q24 17 10 20','M10 18Q9 6 16 6L17 3 20 6Q34 3 34 19L28 13 17 14Z','M10 22Q8 5 20 6Q35 4 34 23L25 12Q23 16 10 22','M10 19L9 10 15 6 29 5 34 13 32 18 27 12 15 13Z'][i]}" fill="${hair}"/><path d="M18 21v1m9-1v1m-7 5q2 2 5 0" fill="none" stroke="#462e25" stroke-width="1.5" stroke-linecap="round"/>${[1,5].includes(i)?'<g stroke="#403938" fill="none"><circle cx="17.5" cy="22" r="3.7"/><circle cx="27" cy="22" r="3.7"/><path d="M21 22h2"/></g>':''}</svg>`
}

import {SlidersHorizontal,MapPinned,Send,Undo2,TriangleAlert,RefreshCw,FileDown,LocateFixed,Navigation,Waypoints,Radio,Shuffle,Cloud,PanelLeft,BriefcaseBusiness,CheckCircle2} from 'lucide'
let DATA=[],session,history=[],leaving=false,proposal,controller,noticeTimer,mapTimer,mapStyle='diagram',mapReady=false,hulls=false,delay,activeTime,dirty=false
const defaults={k:6,maxWorkMin:360,avoidPeak:true,forbidBarrier:true}
const modal=$('dialog'),map=$('#map')
const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const source=()=>({live:'高德门店',sample:'合成演练',import:'自有名单'})[session.source]
const net=b=>b.totalWorkMin.toFixed(1)
const last=b=>b.stops.at(-1)?.endTime||'未安排'
const deadline=b=>b.stops.at(-1)?.endMin>540
const warning=b=>b.reasons?.length>0||deadline(b)||!b.stops.length
const day=()=>Math.max(540,...sol().bds.map(b=>Math.ceil((b.stops.at(-1)?.endMin||0)/60)*60))
const stamp=t=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false})
function note(t){$('#toast').textContent=t;$('#toast').classList.add('visible');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3200)}
function show(title,body){
 if(timer)pause()
 modal.innerHTML='<div class="sub"><h2>'+esc(title)+'</h2>'+button('close',icon(X),'round','关闭')+'</div><article>'+body+'</article>'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0;enter(modal)
}
async function api(url,payload,signal){
 const r=await fetch('/studio-api/'+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal})
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'暂时无法完成计算')
 return data
}
function dataFor(data){
 for(const s of data.plans){
  for(const b of s.bds){
   b.stops=b.stopDetails.map(d=>({...d,...b.timeline.find(t=>t.taskType&&t.storeId===d.id)}))
  }
 }
 return data
}
function activate(data,idx=plan,bd=-1){
 if(session)history.push({session,plan,focus,minute,leaving,dirty})
 if(history.length>8)release(history.shift().session.id)
 session=data;DATA=data.plans;plan=idx;focus=bd;minute=0;leaving=false;dirty=false
}
function redraw(){
 modal.close();header();player();select(focus)
}
function release(id){fetch('/studio-api/release',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id}),keepalive:true}).catch(()=>{})}
window.addEventListener('pagehide',e=>{if(!e.persisted)for(const x of [session,proposal?.data,...history.map(h=>h.session)])if(x)release(x.id)})
async function request(url,payload,title){
 if(controller)return
 const ac=controller=new AbortController()
 show(title,'<div class="busy"></div><p>正在计算，请稍候。取消后保留原计划。</p>'+button('cancel','取消','secondary'))
 try{
 const result=dataFor(await api(url,{id:session?.id,plan,...payload},ac.signal))
 await identify(result)
 if(ac.signal.aborted)return
 if(url==='event'){proposal={data:result,event:payload.event};return preview()}
 if(url==='walk'){
  const wasDirty=dirty,prev=sol().metrics,at=minute
  activate(result,plan,focus);dirty=wasDirty;minute=at;redraw()
  const m=sol().metrics
  show('步行校准结果','<h1>'+m.verifiedSegments+' / '+m.totalSegments+' 段已校准</h1><p>团队步行从 '+prev.totalWalkMin+' 分变为 '+m.totalWalkMin+' 分。顺序保持不变，已更新到店时间、饭点等待和人员负载。'+(m.verifiedSegments<m.totalSegments?'剩余路段保留估算。':'全部路段采用高德规划。')+'</p>'+nearNotice(sol().bds.flatMap(b=>b.segments))+riskText()+button('close','查看计划','primary'))
 }else{
  activate(result,payload.prefer??0);redraw()
  if(payload.openMap)setLayer('3d_white');if(payload.source==='live')note('已载入 '+sol().metrics.totalStores+' 家高德门店 · 步行待校准')
 }
 ping(true)
 }catch(e){
  if(ac.signal.aborted)return
  show('操作未完成','<p>'+esc(e.message)+'</p>'+button(session?'close':'retry',session?'保留原计划':'重试','primary'))
 }finally{if(controller===ac)controller=null}
}
function start(){request('plan',{source:'sample',opts:defaults},'正在生成望京拜访计划')}
function header(){
 $('header').innerHTML=`<strong><svg width="36" height="36" viewBox="0 0 36 36"><rect width="36" height="36" rx="11" fill="#1269f6"/><path d="M7 23L15 9l5 8 9-7-9 17-5-8Z" fill="white"/></svg>域衡智策</strong><nav>${button('leads',icon(Store)+'线索池')}${button('home',icon(Map)+'调度地图',observing?'':'active')}${button('watch',icon(Radio)+'观察台',observing?'active':'')}${button('schedule',icon(Clock3)+'日程')}${button('compare',icon(GitCompareArrows)+'对比')}${button('incident',icon(Shuffle)+'改派')}${button('ops',icon(Radio)+'执行台',run().running?'ops running':'ops')}</nav><div class="actions">${history.length?button('undo',icon(Undo2),'round','撤销上次操作'):''}${button('audio',icon(sound?Volume2:VolumeX),'round',sound?'关闭音效':'开启音效')}${button('report',icon(FileDown)+'<span>决策报告</span>','secondary','决策报告')}</div>`
}
function riskText(s=sol()){
 const flagged=s.bds.filter(warning)
 return '<div class="risk '+(flagged.length||s.deferred.length?'warn':'')+'">'+(flagged.length||s.deferred.length?'需要复核 · '+flagged.length+' 人异常，'+s.deferred.length+' 店延期':'净工时、时窗和班次检查通过')+flagged.map(b=>'<div>'+names[s.bds.indexOf(b)]+' · '+esc([...b.reasons,...(!b.stops.length?['未排任务']:[])].join('，'))+'</div>').join('')+(s.deferred.length?'<div>延期 · '+s.deferred.map(d=>esc(d.label)).join('、')+'</div>':'')+'</div>'
}
function sidebar(){
 if(observing)return monitorView()
 clearInterval(ticker)
 const {metrics:m,bds,inputs:o,deferred}=sol(),b=bds[focus],n=bds.filter(warning).length
 $('aside').innerHTML=b?`<div class="summary">${button('back',icon(ChevronLeft)+'全员路线','link')}<h1>${portrait(focus)}${names[focus]} <small>${b.bdId}</small></h1>服务 ${b.serviceMin} 分 · 步行 ${b.walkMin} 分 · 结束 ${last(b)}<br>${button('checkwalk',icon(Footprints,15)+'校准个人步行路线','link')}</div><div class="list">${b.stops.map((s,j)=>button('stop'+s.id,'<b style="color:'+colors[focus]+'">'+(j+1)+'</b><span>'+esc(s.label)+'<small>'+s.taskType+' · '+s.serviceMin+' 分钟</small></span><time>'+s.startTime+'</time>','stop')).join('')||'<p>暂无拜访任务</p>'}</div><footer>${button('save',icon(Download)+'下载个人行程','primary')}</footer>`:
 `<div class="summary"><div class="kicker">${icon(MapPin,15)} 北京 · 朝阳区${button('source',source()+icon(ChevronRight,13),'source '+session.source)}</div><h1>望京拜访计划${button('settings',icon(SlidersHorizontal),'round','调整排班')}</h1><div class="stats"><div>排入门店<b>${m.covered}<em> / ${m.totalStores}</em></b></div><div>团队步行<b>${Math.round(m.totalWalkMin)}<em> 分</em></b></div><button data-do="risk" title="查看班次余量">工时差 ↗<b>${Math.round(m.workGapMin)}<em> 分</em></b></button></div></div>
 ${brief().tile()}<div class="sub"><b>外勤团队 <small>${bds.length} 人</small></b>${button('risk',icon(n||deferred.length?TriangleAlert:CheckCircle2,15)+(n||deferred.length?n+' 异常 · '+deferred.length+' 延期':(m.verifiedSegments<m.totalSegments?'估算通过':'约束通过')),'link '+(n||deferred.length?'amber':'ok'))}</div>
 <div class="list team" style="grid-template-rows:repeat(${bds.length},minmax(55px,1fr))">${bds.map((d,i)=>button('bd'+i,portrait(i)+'<span><b>'+names[i]+'</b><small>'+d.stops.length+' 家 · '+(d.crossings?'跨岸':d.bank==='N'?'北岸':'南岸')+'</small></span><div class="load '+(warning(d)?'amber':'')+'">'+fmt(d.totalWorkMin)+'<div><i style="width:'+Math.min(100,d.totalWorkMin*100/o.maxWorkMin)+'%;background:'+colors[i]+'"></i></div></div>'+icon(ChevronRight,15),'person')).join('')}</div>
 <footer>${button('settings',icon(SlidersHorizontal)+'调整排班'+icon(ArrowRight),'primary')}</footer>`
 $('.list').scrollTop=0
}
const rawXY=d=>session.source==='sample'?[d.x*1100, d.y<.45?105+(d.y-.14)*775:435+(d.y-.57)*670]:[Math.min(1010,Math.max(80,550+(d.lng-116.4715)*34500)),d.bank==='N'?Math.max(94,284-Math.abs(d.lat-40.0055)*29000):Math.min(592,435+Math.abs(d.lat-40.0055)*12600)]

let positions={}
const xy=d=>positions[d.id]
function routes(){
 const small=innerWidth<=800
 const all=sol().bds.flatMap(b=>b.stops)
 positions=Object.fromEntries(all.map(d=>[d.id,rawXY(d)]))
 for(let n=0;n<10;n++)for(const [j,d] of all.entries())for(const e of all.slice(j+1)){
  const a=xy(d),b=xy(e),x=b[0]-a[0],y=b[1]-a[1],r=Math.hypot(x,y)||1
  const shift=Math.max(0,((small?29:22)-r)/2/r)
  a[0]-=x*shift;a[1]-=y*shift;b[0]+=x*shift;b[1]+=y*shift
 }
 const labelScale=small?1.54:1
 const used=[]
 function tag(i,b){
  const [x,y]=xy(b.stops[0])
  const dirs=[[0,-38],[-63,0],[-59,0],[0,-40],[0,-39],[0,-36]]
  for(const [vx,vy] of [dirs[i],[0,-40],[-64,0],[64,0],[0,40],[-42,-37],[48,-38],[51,35],[-50,35]]){
    const tx=x+vx*labelScale,ty=y+vy*labelScale
    if(ty<64||ty>612||tx<65||tx>1035)continue
    if(all.some(d=>Math.abs(xy(d)[0]-tx)<54*labelScale&&Math.abs(xy(d)[1]-ty)<29*labelScale))continue
    if(used.some(([u,v])=>Math.abs(u-tx)<88*labelScale&&Math.abs(v-ty)<36*labelScale))continue
    used.push([tx,ty]);return tx+' '+ty
  }
  return x+' '+(y-42)
 }

 const items=sol().bds.map((b,i)=>({b,i})).sort((a,b)=>Number(a.i===focus)-Number(b.i===focus))
 $('#paths').innerHTML=items.map(({b,i})=>{
  if(!b.stops.length)return '<g id="dot'+i+'"></g>';const color=colors[i],active=focus===i,dim=focus>=0&&!active
  const line=b.stops.map(d=>xy(d).join(',')).join(' ')
  return `<g opacity="${dim?.13:1}" style="color:${color}"><g visibility="${active||focus<0&&(showLines||observing)?'visible':'hidden'}" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline stroke="white" stroke-width="9" points="${line}"/><polyline class="trail" stroke="currentColor" stroke-width="5" points="${line}"/></g>${b.stops.map((d,j)=>`<g class="node" data-do="stop${d.id}" transform="translate(${xy(d)})"><title>${esc(d.label)} · ${d.startTime}</title><circle r="14" fill="transparent"/><circle class="point" r="${active?13:small?11:8}" fill="currentColor" stroke="white" stroke-width="3"/>${active?'<text fill="white" text-anchor="middle" y="4" font-weight="bold" font-size="11">'+(j+1)+'</text>':''}</g>`).join('')}${dim?'':`<g data-do="bd${i}" class="label" transform="translate(${tag(i,b)}) scale(${labelScale})"><rect x="-41" y="-16" width="82" height="32" rx="16" fill="currentColor" stroke="white" stroke-width="2"/><text fill="white" text-anchor="middle" y="5" font-size="14" font-weight="600">${names[i]} · ${b.stops.length}</text></g>`}<g id="dot${i}"></g></g>`
 }).join('')
 tools();syncMap();
 if(focus>=0&&!observing)$('#tools').insertAdjacentHTML('beforeend','<button id="next"></button>')
 document.querySelectorAll('#paths [data-do]').forEach(el=>{
   el.setAttribute('role','button')
   el.setAttribute('tabindex','0')
   el.setAttribute('aria-label',el.textContent)
   el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.dispatchEvent(new MouseEvent('click',{bubbles:true}))}}
 })
 if(!reduced)document.querySelectorAll('.trail').forEach(p=>{let n=p.getTotalLength();p.animate([{strokeDasharray:n,strokeDashoffset:n},{strokeDasharray:n,strokeDashoffset:0}],{duration:520,easing:'ease-out'})})
 update()
}
function pause(){cancelAnimationFrame(timer);timer=null;if($('[data-do=play]'))$('[data-do=play]').innerHTML=icon(Play)}
function transform(){$('#world').setAttribute('transform','translate('+(550+dx)+' '+(370+dy)+') scale('+zoom+') translate(-550 -370)')}
function fit(){dx=dy=0;zoom=1;transform()}
function select(i){pause();fit();focus=i;sidebar();routes();enter($('aside'));if(innerWidth<=800)scrollTo(0,0)}


map.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,dx,dy}}
map.onpointermove=e=>{
 if(!drag||!e.buttons)return
 const x=e.clientX-drag.x,y=e.clientY-drag.y
 if(Math.hypot(x,y)<5&&!drag.moved)return
 drag.moved=true;map.setPointerCapture(e.pointerId)
 const scale=map.getScreenCTM().a
 dx=Math.max(-500*zoom,Math.min(500*zoom,drag.dx+x/scale));dy=Math.max(-330*zoom,Math.min(330*zoom,drag.dy+y/scale));transform()
}
map.onpointerup=map.onpointercancel=()=>setTimeout(()=>drag=null,0)
const frame=()=>$('#mapHost iframe')
const post=(type,p={})=>{if(mapReady)frame()?.contentWindow.postMessage({type,...p},location.origin)}
function tools(){
 const m=sol().metrics
 $('#tools').innerHTML='<div class="switch">'+button(focus<0?'compare':'back',icon(focus<0?Layers:ChevronLeft,16)+(focus<0?titles[plan]+(dirty?' · 已调':''):'返回全员'))+button('layers',icon(MapPinned,16)+(mapReady?mapStyle==='satellite'?'卫星':flat?'高德 2D':'高德 3D':frame()?'加载中':'高德地图'),'blue')+'</div><div class="zoom">'+button('plus',icon(Plus),'','放大')+button('minus',icon(Minus),'','缩小')+button('fit',icon(Scan),'','复位')+'</div><div class="mark">'+(mapReady?'高德地图 · 虚线为估算或接驳':'自绘示意 · 连线表示访问顺序')+'</div>'+button('checkwalk',icon(Footprints,16)+'<span>步行校准 </span>'+m.verifiedSegments+'/'+m.totalSegments+icon(ChevronRight,14),'verify')
 camera({post,mapReady,mapStyle,frame,flat})
}

function syncMap(){
 if(!mapReady)return
 post('RENDER_SOLUTION',{solution:{bds:sol().bds.map(b=>({stopDetails:b.stopDetails.map(({lng,lat,tier,id})=>({lng,lat,tier,id})),segments:b.segments}))},polylines:Object.fromEntries(sol().bds.flatMap(b=>b.segments.filter(t=>t.verified).map(t=>{const k=t.from+'->'+t.to;return [k,session.polylines[k]]}))),focusBd:focus,showLines:showLines||observing,showHulls:hulls,fit:true,viewMode:focus<0?'overview':'single'})
}
function setLayer(style){
 modal.close()
 mapStyle=style;flat=style==='standard'
 if(style==='diagram'){
  clearTimeout(mapTimer);mapReady=false;$('#mapHost').replaceChildren();tools();return
 }
 if(!frame()){
  const el=document.createElement('iframe')
  el.src='/map-frame';el.title='高德立体地图'
  $('#mapHost').append(el)
  mapTimer=setTimeout(()=>{if(!mapReady){setLayer('diagram');note('地图加载超时，保留当前方案并切换街区示意')}},12000)
 }else if(mapReady){
  post('SET_MAP_STYLE',{style});post('SET_MAP_MODE',{mode:flat?'2D':'3D'});syncMap();update()
 }
 tools()
}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||!frame()||e.source!==frame().contentWindow)return
 const {type,detail}=e.data||{}
 if(type==='AMAP_MAP_READY'&&!mapReady){
  mapReady=true;clearTimeout(mapTimer);frame().classList.add('loaded')
  post('SET_MAP_STYLE',{style:mapStyle});post('SET_MAP_MODE',{mode:flat?'2D':'3D'})
  syncMap();tools();update()
 }
 if(type==='AMAP_MAP_ERROR'){setLayer('diagram');note('高德地图暂不可用，已保留当前计划')}
 if(type==='BD_CLICK'&&sol().bds[detail?.bdIdx])select(detail.bdIdx)
 if(type==='STORE_CLICK'&&sol().bds[detail?.bdIdx]?.stops.some(s=>s.id===detail.storeId))store(detail.storeId)
})
function layers(){
 show('地图与数据',`<div class="layers">${[['diagram','示意图'],['3d_white','立体建筑'],['standard','平面地图'],['satellite','卫星影像']].map(([v,t])=>button('layer:'+v,'<i></i>'+t,'tile '+v+(mapStyle===v?' chosen':''))).join('')}</div><p>${session.available.js?'选择高德图层将联网加载 JS API 2.0，可能使用地图服务配额。':'高德 JS 密钥未配置，当前可用街区示意图。'}</p><label class="line">总览叠加全部拜访顺序<input type="checkbox" id="lines" ${showLines?'checked':''}></label><label class="line">显示高德责任区轮廓<input type="checkbox" id="hulls" ${hulls?'checked':''}></label><p>轮廓由任务点生成，不代表真实行政边界。切换底图会保留当前门店和方案。</p><hr>${session.available.js&&session.available.rest?button('explore',icon(MapPinned)+'载入高德门店与立体地图','primary')+'<p>将联网加载底图并查询两岸餐饮，最多 2 次周边查询，可能使用服务配额。步行路线由你单独校准。</p>':''}${session.available.rest?button('bridge',icon(Route)+'北小河实测 · 2 次 MCP + 1 次步行请求','row'):''}${button('source',icon(Store)+'门店数据 · '+source()+icon(ChevronRight),'row')}${button('checkwalk',icon(Footprints)+'高德步行路线校准'+icon(ChevronRight),'row')}`)
 $('#lines').onchange=e=>{showLines=e.target.checked;routes()}
 $('#hulls').onchange=e=>{hulls=e.target.checked;syncMap()}
}
function sources(){
 const stores=sol().bds.flatMap(b=>b.stops).concat(sol().deferred)
 show('门店数据',`<div class="risk">当前 · ${source()} · ${stores.length} 家${session.fetchedAt?' · '+stamp(session.fetchedAt)+' 获取 · '+stores.filter(d=>d.hasEntranceCoord).length+' 个入口坐标':''}</div>
 ${button('sample',icon(Layers)+'望京演练 · 60 家合成门店'+icon(ChevronRight),'row')}
 ${button('live',icon(RefreshCw)+(session.source==='live'?'刷新':'加载')+'高德周边餐饮'+icon(ChevronRight),'row')}
 <p>${session.available.rest?'将查询北小河两岸两个区域，最多 2 次高德周边搜索，可能消耗配额。优先入口坐标，其次门店中心。':'未配置高德 Web 服务。'}商户位置来自高德，任务、时长和潜力由模型赋值，不代表实际营业或意愿。</p>
 <hr><h3>导入自有名单</h3><p>UTF-8 CSV，1–60 家望京门店，使用 GCJ-02 坐标。请仅导入获准使用的数据。名单在本机内存处理，校准路线或导航时会向高德发送相应坐标。</p>${button('template',icon(Download,15)+'下载示例模板','link')}<input id="csv" type="file" accept=".csv"><p id="fileError" class="amber"></p><small>更换数据会生成新计划，可从顶栏撤销。刷新页面不保留名单。</small>`)
 $('#csv').onchange=async e=>{
  try{
   const file=e.target.files[0];if(!file)return
   if(file.size>80000)throw Error('文件过大')
   const rows=(await file.text()).trim().split(/\r?\n/).map(line=>line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(v=>v.trim().replace(/^"|"$/g,'').replaceAll('""','"')))
   if(rows.shift().join(',')!==cols||rows.some(r=>r.length!==6))throw Error('文件格式有误，请保持模板列名及顺序')
   request('plan',{source:'import',opts:currentOpts(),rows},'正在核对名单')
  }catch(e){$('#fileError').textContent=e.message}
 }
}
function checkwalk(){
 if(['delay','leave'].includes(sol().event?.type))return note('事件方案已冻结，请撤销后先校准再演练')
 const legs=sol().bds.filter((b,i)=>focus<0||i===focus).flatMap(b=>b.segments)
 const pending=legs.filter(t=>!t.verified&&!nearStop(t)).length
 show('步行路线校准',`<div class="risk">${focus<0?'全员':names[focus]} · ${legs.filter(t=>t.verified).length} / ${legs.length} 段已校准</div>${nearNotice(legs)}<p>按当前顺序将相邻门店坐标发送至高德步行规划，最多发起 ${pending} 次请求，可能消耗配额。已校准的路段会复用，失败路段继续标为估算。</p><p>实线表示返回的路径，虚线表示估算或入口接驳。规划时长用于重排日程，未计首末通勤。${session.source==='sample'?'当前为合成坐标，路线查询不会把模拟门店变成真实门店。':''}</p>${pending&&session.available.rest?button('walk',icon(Footprints)+'开始校准 '+pending+' 段','primary'):pending?'尚未配置高德 Web 服务。':'当前范围无需继续校准。'}<div class="legs">${legs.map(d=>'<div class="line"><span>'+d.from+' → '+d.to+'</span><span>'+(d.verified?'高德 · '+d.distanceM+' 米':nearStop(d)?'同址待核实':'估算')+' · '+d.walkMin+' 分</span></div>').join('')}</div>`)
}
function player(){
 delete $('#player').dataset.count
 const max=day()
 $('#player').innerHTML=button('play',icon(Play),'round','播放或暂停')+'<div class="clock"><b id="time"></b><small id="progress"></small></div><div class="track"><input id="scrub" type="range" aria-label="回放时间" min="0" max="'+max+'" value="'+minute+'"><div>'+[0,1,2,3].map(i=>'<span>'+time(Math.round(max*i/3))+'</span>').join('')+'</div></div>'+button('speed',speed===3?'自适应':speed===1?'慢速':'快速','replay')+button('skipwalk',icon(Footprints,16),'round','跳到下一段步行')
 $('#scrub').oninput=e=>{pause();minute=+e.target.value;update()}
}
function mix(path,r){
 const dist=path.slice(1).map(([x,y],i)=>Math.hypot((x-path[i][0])*.766,y-path[i][1]))
 let s=r*dist.reduce((n,t)=>n+t,0)
 for(const [i,d] of dist.entries()){
  if(s<=d&&d)return path[i].map((v,j)=>v+(path[i+1][j]-v)*s/d)
  s-=d
 }
 return path.at(-1)
}
const coord=s=>[s.lng,s.lat]
function update(){
 if(!session)return
 if($('#time'))$('#time').textContent=time(minute)
 if($('#scrub'))$('#scrub').value=minute
 let count=0,total=0,list=[]
 sol().bds.forEach((b,i)=>{
  if(focus<0||i===focus){count+=b.stops.filter(s=>s.endMin<=minute).length;total+=b.stops.length}
  const dot=$('#dot'+i)
  const row=document.querySelectorAll('.team .person small')[i]
  if(row){
   const done=b.stops.filter(d=>d.endMin<=minute).length
   const now=b.timeline.find(t=>t.startMin<=minute&&t.endMin>minute)
   row.textContent=minute?done+'/'+b.stops.length+' · '+(done===b.stops.length?'结束':now?.taskType|| (now?.kind==='WALK'?'步行':'等待')):b.stops.length+' 家 · '+(b.crossings?'跨岸':b.bank==='N'?'北岸':'南岸')
  }
  const report=liveMode?at(i):null
  if(liveMode&&!report||!b.stops.length||(!liveMode&&(!minute||minute>=b.finishMin))){dot.innerHTML='';return}
  const t=b.timeline.find(s=>s.startMin<=minute&&s.endMin>minute)
  const j=b.stops.findIndex(s=>s.id===t?.storeId)
  const st=b.stops.filter(s=>s.startMin<=minute).at(-1)||b.stops[0]
  let pos=xy(st),geo=coord(st)
  if(t?.kind==='WALK'&&j>0){
   const r=(minute-t.startMin)/(t.endMin-t.startMin),next=b.stops[j]
   pos=xy(next).map((v,k)=>pos[k]+(v-pos[k])*r)
   const path=t.verified?session.polylines[st.id+'->'+next.id]?.coords||[]:[]
   geo=mix([geo,...path,coord(next)],r)
  }
  if(t?.kind==='PEAK_PAUSE'){const next=b.stops.find(d=>d.startMin>=t.endMin);if(next){geo=coord(next);pos=xy(next)}}
  if(report){
   const d=b.stops.find(x=>x.id===report.storeId)
   if(!d)return
   pos=xy(d);geo=coord(d)
  }
  const state=report?.status||t?.taskType||(t?.kind==='WALK'?'步行':'等待')
  if(focus<0||focus===i)list.push({bdIdx:i,bdId:names[i],pos:geo,statusText:state,alert:issue(report)})
  if(!dot.firstChild)dot.innerHTML='<g pointer-events="none"><circle r="24" fill="currentColor" opacity=".22"/><circle r="13" fill="currentColor" stroke="white" stroke-width="3"/><text y="4" fill="white" text-anchor="middle" font-size="12" font-weight="700">'+names[i][0]+'</text></g>'
  dot.firstChild.setAttribute('transform','translate('+pos+')')
  dot.style.color=issue(report)?'#cb3344':colors[i]
 })
 if(focus>=0){
  const next=sol().bds[focus].stops.find(d=>d.endMin>minute&&!run().done(d.id))
  document.querySelectorAll('.stop').forEach(row=>row.classList.toggle('next',row.dataset.do==='stop'+next?.id))
  const shortcut=$('#next')
  if(shortcut){
   shortcut.textContent=next?(next.startMin<=minute?'拜访中 · ':'下一站 · ')+next.label+'  '+next.startTime:'行程结束'
   shortcut.disabled=!next; shortcut.dataset.do=next?'stop'+next.id:''
  }
 }
 if(observing&&(!timer||performance.now()-lastRender>200)){lastRender=performance.now();watchUpdate()}
 post('UPDATE_MONITOR',{positions:list})
 if($('#progress'))$('#progress').textContent=count+' / '+total+' 家'
}

const currentOpts=()=>{const {k,maxWorkMin,forbidBarrier,avoidPeak,weights}=sol().inputs;return {k:Math.max(2,k),maxWorkMin,forbidBarrier,avoidPeak,weights}}
let pref,weights
function settings(){
 const o=currentOpts()
 pref=plan;weights=o.weights
 show('调整排班',`<div class="line"><b>${source()} · ${sol().metrics.totalStores} 家</b>${button('source','切换名单'+icon(ChevronRight,14),'link')}</div>
 <div class="inputline"><input id="cmd" maxlength="160" placeholder="例如 6 人、禁止跨河、上限 320 分钟">${button('parse','解析','secondary')}</div><p id="trace">仅识别人数、时长、跨河、饭点与策略关键词，解析后请核对。</p>
 <label class="line">外勤人数<select id="k">${[2,3,4,5,6].map(i=>'<option '+(o.k===i?'selected':'')+'>'+i+'</option>').join('')}</select></label>
 <label class="line">净工时上限 · 分钟<input type="number" min="60" max="480" id="cap" value="${o.maxWorkMin}"></label>
 <label class="line">禁止跨河<input id="bank" type="checkbox" ${o.forbidBarrier?'checked':''}></label>
 <label class="line">避开午晚饭点<input id="peak" type="checkbox" ${o.avoidPeak?'checked':''}></label>
 <label class="line">优先预览<select id="pref">${titles.map((t,i)=>'<option value="'+i+'" '+(plan===i?'selected':'')+'>'+t+'</option>').join('')}</select></label>
 <p>09:00 出发，18:00 后结束会预警。净工时只计服务和步行。人数不超过门店数。重新排班会重置手动调整和路线校准，可撤销。</p>${button('solve',icon(RefreshCw)+'重新生成三种方案','primary')}`)
 $('#cmd').onkeydown=e=>{if(e.key==='Enter')parse()}
}
async function parse(){
 const cmd=$('#cmd').value.trim()
 if(!cmd)return
 try{
  if(/请假|离岗/.test(cmd))return incident()
  const t=await api('parse',{text:cmd});if(!$('#trace'))return
  const p=t.action==='reset'?defaults:t.patch
  if(p.k)$('#k').value=p.k
  if(p.maxWorkMin)$('#cap').value=p.maxWorkMin
  if(p.forbidBarrier!=null)$('#bank').checked=p.forbidBarrier
  if(p.avoidPeak!=null)$('#peak').checked=p.avoidPeak
  if(t.action==='reset'){weights=null;$('#pref').value=0}
  if(p.weights?.walk){weights=p.weights;$('#pref').value=p.weights.walk>.5?0:2}
  $('#trace').textContent=t.action==='apply_top_flip'?'调店请从门店详情预览。':([...t.matchedRules,...t.unmappedTokens].join(' · ')||'没有识别到可调整的参数')+'。仅表单中的设置会生效。'
 }catch{note('暂时无法解析')}
}
const quality=s=>s.metrics.verifiedSegments+'/'+s.metrics.totalSegments
function reviewCoverage(){
 if(session.source==='sample'||DATA.some(s=>s.events?.some(e=>e.type!=='move')))return ''
 const gaps=DATA.map((s,i)=>{
  const legs=s.bds.flatMap(b=>b.segments).filter(t=>!t.verified)
  const manual=legs.filter(nearStop).length
  return {i,manual,pending:legs.length-manual}
 }).filter(x=>x.manual||x.pending)
 if(!gaps.length)return ''
 const next=gaps.find(x=>x.pending)
 return '<p>路线核对 · '+gaps.map(x=>titles[x.i]+' '+[x.pending?'待校准 '+x.pending+' 段':'',x.manual?'同址待核 '+x.manual+' 段':''].filter(Boolean).join('，')).join('；')+'。</p>'+
 (next&&session.available.rest?button('coverage'+next.i,'核对「'+titles[next.i]+'」的路线','secondary'):next?'请配置高德 Web 服务后再校准。':'仅剩同址门店，请核实入口和楼层，避免重复请求。')
}
function compare(){
 const rows=[['排入门店','covered'],['校准路段',quality],['步行 / 分','totalWalkMin'],['最长 / 分','maxWorkMin'],['工时差 / 分','workGapMin'],['工时 CV','workCvPct','%'],['潜力 CV','potentialCvPct','%'],['每人陌拜',s=>Math.min(...s.bds.map(b=>b.newCount))+'–'+Math.max(...s.bds.map(b=>b.newCount))],['饭点冲突','peakViolations'],['超时人数','rejectedBdCount'],['晚于 18:00','lateCount']]
 const qualified=DATA.filter(s=>s.metrics.meetsTarget15Pct)
 const pick=qualified.sort((a,b)=>a.metrics.totalWalkMin-b.metrics.totalWalkMin)[0]
 const mixed=DATA.some(s=>s.metrics.verifiedSegments)&&!DATA.every(s=>s.metrics.verifiedSegments===s.metrics.totalSegments)
 const changed=DATA.some(s=>s.event||s.deferred.length)
 const why=changed?'含人工调整或离岗演练，请优先核对任务归属和延期。':mixed?'还有未核实的路段，暂不按步行时长推荐方案。':session.source!=='sample'&&DATA.some(s=>s.metrics.totalSegments>s.metrics.verifiedSegments)?'步行时长均为估算，请先校准再比较。':pick?'若工时 CV 需控制在 15% 以内，满足约束且预计步行最少的是「'+titles[DATA.indexOf(pick)]+'」。':'暂无方案同时满足当前限制和 15% 工时 CV 参考线。建议检查工时上限和人员配置。'
 show('方案对比',(DATA.some(s=>s.events?.some(e=>e.type!=='move'))?(eventLog(sol())||'<p>请撤销其他方案中的运营事件再进行压力测试。</p>'):button('stress',icon(TriangleAlert)+'出发前压力测试','primary'))+'<div class="risk">'+why+'</div>'+reviewCoverage()+'<table><tr><th>团队指标</th>'+titles.map((t,i)=>'<th class="'+(i===plan?'on':'')+'">'+t+(DATA[i].event?'*':'')+'</th>').join('')+'</tr>'+rows.map(([name,key,u=''])=>'<tr><td>'+name+'</td>'+DATA.map((s,i)=>'<td class="'+(i===plan?'on':'')+'">'+(typeof key==='function'?key(s):s.metrics[key])+u+'</td>').join('')+'</tr>').join('')+'<tr><td>地图</td>'+titles.map((_,i)=>'<td>'+button('plan'+i,i===plan?'当前':'切换',i===plan?'':'link')+'</td>').join('')+'</tr></table><p>工时 CV 越小，成员间工作量越接近。* 表示已调整。潜力为评分，不能直接预测收入。街区与折中优先同岸，综合权重可按设置跨岸。同岸也可能受小区出入口限制，跨河也可能有近桥。请以步行校准结果核对耗时。</p>')
}
function schedule(){
 const max=day()
 show('团队拜访日程','<p>色块代表拜访，浅橙为饭点窗口。点选一行查看逐站时间。</p><div class="gantt"><div class="ruler">'+[0,1,2,3].map(i=>'<span>'+time(Math.round(max*i/3))+'</span>').join('')+'</div>'+sol().bds.map((b,i)=>button('bd'+i,names[i]+'<div style="background:#f3f5fa">'+sol().peakWindows.map(w=>'<i style="background:#ffe5c3;left:'+w.startMin*100/max+'%;width:'+(Math.min(max,w.endMin)-w.startMin)*100/max+'%"></i>').join('')+b.stops.map(d=>'<i title="'+esc(d.label)+' '+d.startTime+'" style="background:'+(d.conflict?'#d82036':colors[i])+';left:'+d.startMin*100/max+'%;width:'+d.serviceMin*100/max+'%"></i>').join('')+'</div>')).join('')+'</div>'+riskText()+button('incident',icon(Shuffle)+'离岗改派演练','primary'))
}
function store(id){
 const i=sol().bds.findIndex(b=>b.stops.some(s=>s.id===id)),b=sol().bds[i],j=b.stops.findIndex(s=>s.id===id),d=b.stops[j],leg=b.segments[j-1]
 const others=sol().bds.map((b,k)=>k!==i&&(!sol().inputs.forbidBarrier||b.bank===d.bank)?'<option value="'+k+'">'+names[k]+' · '+net(b)+' 分</option>':'').join('')
 show(d.label,`<p>${id} · ${names[i]} 的第 ${j+1} 站 · ${d.taskType}</p><h1>${d.startTime} – ${d.endTime}</h1><p>拜访 ${d.serviceMin} 分钟 · 潜力 ${d.potential} 分 · ${d.isRealPoi?d.imported?'导入坐标':d.hasEntranceCoord?'入口坐标':'门店中心':'合成坐标'}</p><p>${leg?'从 '+esc(b.stops[j-1].label)+' 步行 '+leg.walkMin+' 分钟 · '+(leg.verified?'高德规划 '+leg.distanceM+' 米':'距离估算'):'第一站，未计出发地到店的时间。'}</p>${button('feedback:'+id,icon(CheckCircle2)+'登记拜访结果','primary')}<div class="line">${button('bd'+i,icon(Route)+'个人路线','secondary')}${mapReady?button('locate:'+id,'地图定位','link'):''}${d.isRealPoi?'<a href="'+esc(d.navUrl)+'" target="_blank" rel="noreferrer">高德导航 ↗</a>':''}</div>${others&&b.stops.length>1&&sol().event?.type!=='leave'?'<h3>调整负责人</h3><div class="line"><select id="toBd">'+others+'</select>'+button('move:'+id,'预览调店','secondary')+'</div>':'<p>当前没有可调整的同组任务或接手人。</p>'}`)
}
function incident(){
 if(sol().events?.some(e=>e.type!=='move'))return triage()
 const when=minute>0?Math.min(540,Math.floor(minute)):315
 show('离岗改派演练',`<p>锁定已开始的拜访，其他人的已排日程不变。未开始的任务优先追加到同岸人员末站之后，超时或赶不上的门店会延期。</p>
 <label class="line">离岗成员<select id="who">${sol().bds.map((b,i)=>'<option value="'+i+'" '+(i===(focus>=0?focus:1)?'selected':'')+'>'+names[i]+' · '+b.stops.length+' 家</option>').join('')}</select></label>
 <label class="line">发生时间<input id="when" type="time" min="09:00" max="18:00" value="${time(when)}"></label><p>演练采用计划进度。不会发送消息或变更企业工单。</p>${button('try','查看改派影响','primary')}`)
}
function preview(){
 const t=proposal.data.plans[plan],a=sol()
 const changes=t.changes.map(c=>'<div class="line"><span>'+esc(a.bds[c.fromBd].stops.find(d=>d.id===c.storeId)?.label)+'</span><b>'+names[c.fromBd]+' → '+(names[c.toBd]||'延期')+'</b></div>').join('')
 show('调整预览','<p>团队步行 '+a.metrics.totalWalkMin+' → '+t.metrics.totalWalkMin+' 分 · 最长工时 '+a.metrics.maxWorkMin+' → '+t.metrics.maxWorkMin+' 分</p>'+riskText(t)+'<div class="legs">'+changes+'</div>'+(changes||t.event?.type==='delay'?'<p>新路段未校准时采用距离估算。应用仅更新本机计划。执行中的批次会生成新编号，原回执失效，请重新分发。</p>'+button('apply','应用到当前计划','primary'):'该时刻已无未开始的拜访。'))
}
const cols='门店,经度,纬度,任务类型,服务分钟,潜力分'
function download(name,text,type='text/plain'){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:type+';charset=utf-8'}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)
}
const desc=()=>source()+' · '+titles[plan]+' · #'+sol().snapshotHash
function report(){
 const s=sol(),m=s.metrics
 const rows=s.bds.map((b,i)=>'<tr><td>'+names[i]+'</td><td>'+b.stops.length+'</td><td>'+b.newCount+'</td><td>'+b.serviceMin+'</td><td>'+b.walkMin+'</td><td>'+net(b)+'</td><td>'+last(b)+'</td></tr>').join('')
 const content=run().report()+'<p>'+desc()+'</p><h3>一 · 方案范围</h3><p>'+m.covered+' / '+m.totalStores+' 家 · '+m.k+' 人 · 09:00–18:00 · 净工时上限 '+s.inputs.maxWorkMin+' 分</p><h3>二 · 工作量</h3><table><tr><th>人员</th><th>门店</th><th>陌拜</th><th>服务</th><th>步行</th><th>净工时</th><th>结束</th></tr>'+rows+'</table><h3>三 · 均衡与效率</h3><p>步行 '+m.totalWalkMin+' 分 · 工时差 '+m.workGapMin+' 分 · 工时 CV '+m.workCvPct+'% · 潜力 CV '+m.potentialCvPct+'%</p><h3>四 · 约束</h3><p>'+(s.inputs.forbidBarrier?'禁止':'允许')+'跨岸 · '+m.totalCrossings+' 次跨岸 · '+(s.inputs.avoidPeak?'避开':'允许')+'饭点 · 冲突 '+m.peakViolations+' 次</p>'+riskText()+'<h3>五 · 调整</h3><p>'+(s.event?.type==='delay'?time(s.event.minute)+' '+names[s.event.bdIdx]+' 延长 '+s.event.extra+' 分钟 · ':s.event?.type==='leave'?time(s.event.minute)+' '+names[s.event.bdIdx]+' 离岗 · ':'')+(s.changes.map(c=>c.storeId+' '+names[c.fromBd]+' → '+(names[c.toBd]||'延期')).join('，')||'当前为排班快照')+'</p><h3>六 · 路网来源</h3><p>高德 REST V5 步行已校准 '+quality(s)+' 段，其余为距离估算。'+(session.fetchedAt?'高德门店获取时间 '+new Date(session.fetchedAt).toLocaleString()+'，任务与潜力为模拟。':source())+' 分岸由参考轴判定，不能保证路径每一点都未跨河。</p><h3>七 · 口径</h3><p>净工时为服务加步行，未计等待、首末通勤和机动时间。排入量并非实际到店量。人员为演示别名，未接入实时定位。</p>'
 show('调度决策报告',button('export',icon(Download)+'下载本机 HTML 报告','primary')+content)
 $('[data-do=export]').onclick=()=>download('望京调度-'+s.snapshotHash+'.html','<!doctype html><meta charset="utf-8"><title>域衡智策</title><style>body{font:15px/1.65 system-ui;max-width:850px;margin:40px auto;padding:18px;color:#18324b}td,th{padding:7px;border-bottom:1px solid #ddd}table{width:100%;text-align:left}.warn{color:#b85215}h3{color:#1660be}</style><h1>域衡智策 · 调度决策报告</h1>'+content,'text/html')
}

function dismiss(){
 controller?.abort();controller=null
 if(proposal){release(proposal.data.id);proposal=null}
 modal.close()
}
modal.oncancel=e=>{e.preventDefault();dismiss()}
modal.onclick=e=>{if(e.target!==modal)return;const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()}
document.addEventListener('click',e=>{
 const cmd=e.target.closest('[data-do]')?.dataset.do
 if(!cmd||drag?.moved)return
 if(session&&run().locked(cmd))return
 if(cmd==='audio'){sound=!sound;header();note(sound?'音效已开启':'音效已关闭')}
 ping(['apply','save','export'].includes(cmd))
 const action={
 brief:()=>brief().open(),leads:()=>pool(),ops:()=>run().board(),close:dismiss,cancel:dismiss,retry:start,bridge:bridgeProof,stress:openStress,settings,parse,schedule,compare,layers,source:sources,incident,report,checkwalk,
 undo:()=>{
  if(!history.length)return note('暂无可撤销操作')
  release(session.id)
  const h=history.pop();session=h.session;plan=h.plan;focus=h.focus;DATA=session.plans;minute=h.minute;dirty=h.dirty;redraw();note('已恢复上一步')
 },
 risk:capacity,
 watch:()=>setWatch(true),simulate:()=>setWatch(true),actual:()=>setWatch(true,true),triage,trial:()=>trial(false),leaveNow:()=>trial(true),refreshPulse:poll,
 speed:()=>{speed=speed===3?1:speed===1?8:3;$('[data-do=speed]').textContent=speed===1?'慢速':speed===3?'自适应':'快速'},
 skipwalk:()=>{
  const times=sol().bds.flatMap((b,i)=>focus>=0&&focus!==i?[]:b.timeline.filter(t=>t.kind==='WALK'&&t.endMin>t.startMin).map(t=>t.startMin)).sort((a,b)=>a-b)
  if(!times.length)return note('当前没有步行路段')
  minute=(times.find(t=>t>minute+.01)??times[0])+.001;update();if(!timer)play()
 },
 home:()=>setWatch(false),back:()=>select(-1),
 explore:()=>request('plan',{source:'live',refresh:true,openMap:true,opts:currentOpts()},'正在载入高德门店'),
 live:()=>request('plan',{source:'live',refresh:true,opts:currentOpts()},'正在查询高德门店'),
 sample:()=>request('plan',{source:'sample',opts:defaults,refresh:true},'正在恢复合成演练'),
 solve:()=>request('plan',{source:session.source,prefer:+$('#pref').value,opts:{k:+$('#k').value,maxWorkMin:+$('#cap').value,forbidBarrier:$('#bank').checked,avoidPeak:$('#peak').checked,weights}},'正在重新排班'),
 walk:()=>request('walk',{bdIdx:focus},'正在校准步行路线'),
 try:()=>{
  const [h,m]=$('#when').value.split(':').map(Number)
  if(!$('#when').value||!$('#when').checkValidity())return note('请选择 09:00 至 18:00')
  request('event',{event:{type:'leave',bdIdx:+$('#who').value,minute:h*60+m-540}},'核对可接手人员')
 },
 apply:()=>{const {data,event}=proposal;if(!run().revise(data.plans[plan])){release(data.id);proposal=null;return}proposal=null;signed.set(data.plans[plan],new Set(signed.get(sol())));activate(data);dirty=true;minute=event.minute||0;redraw();note(run().running?'已更新批次，请重新分发任务单':'计划已更新，可从顶栏撤销')},
 save:()=>{const b=sol().bds[focus];download(names[focus]+'-拜访计划.txt',desc()+' · '+names[focus]+'\n'+b.timeline.map(t=>t.startTime+'–'+t.endTime+'  '+(t.taskType||'')+' '+t.label+(t.kind==='WALK'?(t.verified?' · 高德规划':' · 估算'):'')).join('\n'))},
 template:()=>download('望京名单模板.csv',cols+'\n'+Array.from({length:12},(_,i)=>['示例店'+(i+1),(116.463+i%6*.003).toFixed(5),i<6?40.008:40.002,['KA深谈','新签陌拜','老客巡检'][i%3],i%3?15:35,65+i].join(',')).join('\n'),'text/csv'),
 play,
 fit:()=>{fit();syncMap()}
 }
 if(action[cmd])return action[cmd]()
 const [key,id]=cmd.split(':')
 if(key==='field')return launch(+id)
 if(key==='track'){const resume=timer;select(focus===+id?-1:+id);if(resume)play();return}
 if(key==='layer'){if(id!=='diagram'&&!session.available.js)return note('未配置高德 JS 密钥');setLayer(id)}
 if(key==='feedback')return run().feedback(id)
 if(key==='move')request('event',{event:{type:'move',storeId:id,toBd:+$('#toBd').value}},'核对调店影响')
 if(key==='locate'){modal.close();post('LOCATE',{pos:coord(sol().bds.flatMap(b=>b.stops).find(d=>d.id===id))})}
 if(cmd.startsWith('bd')){modal.close();select(+cmd.slice(2))}
 if(cmd.startsWith('stop'))store(cmd.slice(4))
 if(/^coverage[0-2]$/.test(cmd)){plan=Number(cmd.slice(-1));dirty=!!sol().event;minute=0;focus=-1;redraw();checkwalk();return}
 if(cmd.startsWith('plan')){plan=+cmd.slice(4);dirty=!!sol().event;minute=0;focus=-1;redraw();note('正在预览 · '+titles[plan])}
 if(['plus','minus'].includes(cmd)){if(mapReady)return post('ZOOM',{delta:cmd==='plus'?1:-1});zoom=Math.min(3,Math.max(.75,zoom*(cmd==='plus'?1.22:1/1.22)));transform()}
})
matchMedia('(max-width:800px)').onchange=()=>{if(session){fit();routes()}}
import {openField,readPulse} from './pulse-client.js'
let observing=false,liveMode=false,speed=3,notes=[],feedId='',lastSync=0,polling=false,offline=false,advisor='',adviceKey='',busyKey='',ticker,prevAlert='',nextFrame=0
const batches=new WeakMap(),signed=new WeakMap()
function batch(){
 if(!batches.has(sol()))batches.set(sol(),crypto.randomUUID())
 return batches.get(sol())
}
const realMinute=()=>{const d=new Date();return Math.max(0,Math.min(540,(d.getHours()-9)*60+d.getMinutes()))}
const issue=p=>p&&/受阻|异常|求助|闭店|延误|请假|离岗/.test(p.status)
const at=i=>notes.find(p=>p.idx===i)
const nowTask=b=>b.timeline.find(t=>t.startMin<=minute&&t.endMin>minute)
const activeNow=b=>b.stops.filter(d=>d.startMin<=minute).at(-1)||b.stops[0]
const walkTime=()=>Math.min(...sol().bds.flatMap(b=>b.timeline.filter(t=>t.kind==='WALK').map(t=>t.startMin)),day())
function setWatch(on,live=false){
 pause();if(liveMode&&!live)minute=0;observing=on;liveMode=on&&live;focus=-1
 lastRender=-1000;if(!on)minute=0
 else if(live)minute=realMinute()
 else if(!minute)minute=Math.min(35,walkTime())+.01
 redraw()
 if(on&&!live&&!reduced)play()
}
function monitorView(){
 const s=sol()
 if(feedId!==batch()){feedId=batch();notes=[];lastSync=0;offline=false;advisor='';adviceKey='';prevAlert=''}
 $('aside').innerHTML=`<div class="watchTitle"><div class="line"><h2>全员观察台</h2>${button('home',icon(X),'round','退出观察台')}</div><div class="modes">${button('simulate','计划推演',liveMode?'':'selected')}${button('actual','现场签报',liveMode?'selected':'')}</div><small id="connection"></small></div>
 <div id="insight"></div>
 <div class="roster">${s.bds.map((b,i)=>`<div class="watchRow ${focus===i?'watchFocus':''}" style="--bd:${colors[i]}">${button('track:'+i,portrait(i)+'<span><b>'+names[i]+'</b><small id="place'+i+'"></small></span>','track')}<div class="endStatus"><b id="action${i}"></b>${liveMode?button('field:'+i,'外勤端 ↗','link'): '<small id="done'+i+'"></small>'}</div></div>`).join('')}</div>
 <footer class="watchFoot">${button('triage',icon(Waypoints)+'处置建议','primary')}${button('ops','执行台','secondary')}</footer>`
 clearInterval(ticker)
 ticker=setInterval(()=>{if(liveMode)poll()},3000)
 if(liveMode)poll()
}
async function poll(){
 if(polling||!liveMode)return
 const id=batch()
 polling=true
 try{
  const data=await readPulse(id)
  if(!liveMode||id!==batch())return
  notes=data.filter(p=>sol().bds[p.idx]?.stops.some(d=>d.id===p.storeId))
  signed.set(sol(),new Set([...(signed.get(sol())||[]),...notes.map(p=>p.storeId)]))
  lastSync=Date.now();offline=false
 }catch{offline=true}finally{polling=false;if(liveMode&&id===batch()){minute=realMinute();update()}}
}
async function launch(i){
 const b=sol().bds[i]
 if(!b.stops.length)return note('此人没有任务')
 try{await openField(batch(),i,names[i],b.stops.map(({id,label,startTime,taskType})=>({id,label,startTime,taskType})));note('已打开本机签报页，旧链接已失效')}catch{note('签报页打开失败，请检查本机服务与弹窗设置')}
}
function analyze(){
 const s=sol(),m=s.metrics
 const left=s.bds.map(b=>Math.min(540-b.finishMin,s.inputs.maxWorkMin-b.totalWorkMin))
 const i=left.indexOf(Math.min(...left)),gap=left[i]
 const alert=notes.filter(issue).sort((a,b)=>b.at-a.at)[0]
 const stale=notes.filter(p=>Date.now()-p.at>15*60000)
 const risk=s.bds.findIndex(b=>b.reasons.length)
 const first=liveMode&&alert?alert.idx:risk>=0?risk:i
 const title=liveMode&&offline?'签报连接中断':liveMode&&alert?names[first]+' · '+alert.status:
 s.deferred.length?s.deferred.length+' 家需延期处置':risk>=0?names[first]+' · 计划异常':liveMode&&stale.length?stale.length+' 人超过 15 分钟未更新':liveMode&&!notes.length?'等待首条现场签报':gap<30?names[i]+' · 余量仅 '+gap.toFixed(1)+' 分':'暂无明显排班风险'
 const text=liveMode&&offline?'仅保留上次已知情况，恢复连接前请人工核实。':liveMode&&alert?'请核实 '+alert.storeId+' 现场情况，比较等待、分担和延期的影响。':s.deferred.length?'先核对延期门店，再安排下一轮复访。':risk>=0?s.bds[risk].reasons.join('，'):liveMode&&stale.length?'仅表示签报较早，请先联系确认。':liveMode&&!notes.length?'点成员右侧的外勤端，手动上报当前门店与状态。':gap<30?'预留 30 分钟，预计缺 '+(30-gap).toFixed(1)+' 分钟。可先试算接手人。':m.verifiedSegments<m.totalSegments?'继续按计划执行，重点关注未校准路段。':'当前路段均已校准，按计划推进。'
 return {title,text,first,urgent:!!(liveMode&&(offline||alert)||s.deferred.length||risk>=0),gap}
}
function watchUpdate(){
 if(!observing||!$('#insight'))return
 const s=sol(),a=analyze()
 const label=liveMode?(offline?'连接中断':lastSync?'同步 '+stamp(lastSync):'连接中')+' · 手动签报，非 GPS':'按日程模拟 · 非真实定位'
 $('#connection').textContent=label
 const k=[batch(),liveMode,a.title,liveMode?notes.map(p=>p.at).join(','):'',run().stats().已反馈].join('|')
 if(a.urgent&&prevAlert!==a.title){ping(true);note(a.title)}
 prevAlert=a.title
 if(session.available.ai&&adviceKey!==k&&busyKey!==k){
  busyKey=k;advisor=''
  api('brief',{...run().stats(),受阻人数:liveMode?notes.filter(issue).length:0,未签报:liveMode?s.bds.length-notes.length:undefined,延期:s.deferred.length,最小余量:Math.round(a.gap)}).then(r=>{if(busyKey===k)advisor=r.text}).catch(()=>{if(busyKey===k)advisor='模型不可用，保留规则分析。'}).finally(()=>{if(busyKey===k){adviceKey=k;busyKey='';watchUpdate()}})
 }
 const summary='<span class="radar">'+icon(Radio,15)+(session.available.cloud?'云端 AI 选策 · 汇总数据':session.available.ai?'本地 AI + 规则':'规则监测')+'</span><strong>'+esc(a.title)+'</strong><div>'+esc(a.text)+'</div>'+(session.available.ai?'<small>'+esc(advisor||'正在生成建议…')+'</small>':'')
 if($('#insight').dataset.summary!==summary){$('#insight').dataset.summary=summary;$('#insight').innerHTML=summary;$('#insight').classList.toggle('urgent',a.urgent)}
 s.bds.forEach((b,i)=>{
  const p=at(i),task=nowTask(b),d=liveMode?b.stops.find(x=>x.id===p?.storeId):b.stops.find(x=>x.id===task?.storeId)||b.stops.find(x=>x.startMin>=minute)
  const status=liveMode?p?.status||'未签报':minute>=b.finishMin?(b.offDuty&&minute>=b.leaveAtMin?'已离岗':'结束'):task?.taskType||(task?.kind==='WALK'?'步行中':'等待')
  $('#action'+i).textContent=status
  $('#place'+i).textContent=liveMode?(p?stamp(p.at)+' · '+d?.label:'未提供位置'):(d?.label||'日程结束')
  $('#action'+i).className=liveMode&&issue(p)?'amber':''
  if(!liveMode)$('#done'+i).textContent=b.stops.filter(d=>d.endMin<=minute).length+' / '+b.stops.length+' 家'
 })
 if(liveMode&&$('#player').dataset.count!==String(notes.length)){ $('#player').dataset.count=notes.length;$('#player').innerHTML='<b>'+notes.length+' / '+s.bds.length+' 人已签报</b><small>仅显示最后一次上报门店</small>'+button('refreshPulse',icon(RefreshCw),'round','刷新签报')}
}
function triage(){
 const a=analyze(),s=sol(),pick=focus>=0?focus:a.first,idx=s.bds[pick]?.offDuty?s.bds.findIndex(b=>!b.offDuty):pick
 if(idx<0)return show('全员已离岗',eventLog(s)+riskText())
 const reported=liveMode?at(idx):null
 const when=reported?s.bds[idx].stops.find(d=>d.id===reported.storeId)?.startMin:minute
 const others=s.bds.map((b,i)=>({b,i})).filter(({b,i})=>i!==idx&&!b.offDuty&&b.bank===s.bds[idx].bank&&b.stopCount).sort((x,y)=>x.b.totalWorkMin-y.b.totalWorkMin)
 show('处置建议','<div class="risk '+(a.urgent?'warn':'')+'">'+esc(a.title)+'<br>'+esc(a.text)+'</div><p>当前关注 '+names[idx]+' · '+(liveMode?'默认使用上报门店计划到达时刻，请按现场时间核对。':'计划推演，调整需主管确认。')+'</p>'+(others.length?'<p>同岸候选 · '+others.map(({i,b})=>names[i]+' 余 '+Math.floor(Math.min(s.inputs.maxWorkMin-b.totalWorkMin,540-b.finishMin))+' 分').join('，')+'</p>':'<p>没有同岸候选，请优先核实是否可延期。</p>')+
 eventLog(s)+('<label class="line">人员<select id="delayWho">'+s.bds.map((b,i)=>b.offDuty?'':'<option value="'+i+'" '+(i===idx?'selected':'')+'>'+names[i]+'</option>').join('')+'</select></label><label class="line">发生时间<input type="time" id="delayTime" min="'+time(s.events?.at(-1)?.minute||0)+'"  max="18:00" value="'+time(Math.max(s.events?.at(-1)?.minute||0,Math.min(540,when??minute)))+'"></label><label class="line">拜访延长<select id="extra"><option>15</option><option selected>30</option><option>45</option><option>60</option></select> 分钟</label>'+button('trial','比较原计划、延时和同岸分担','primary')+button('leaveNow','改为离岗试算','row'))+button('risk','查看全员班次余量','row'))
}
let trialId=0
async function trial(leave){
 const el=$('#delayTime')
 if(!el.value||!el.checkValidity())return el.reportValidity()
 const [h,m]=el.value.split(':').map(Number)
 const ev={type:leave?'leave':'delay',bdIdx:+$('#delayWho').value,minute:(h-9)*60+m,extra:+$('#extra').value}
 if(leave)return request('event',{event:ev},'正在核对同岸接手能力')
 const ticket=++trialId,id=session.id
 show('正在试算','<div class="busy"></div>')
 try{
 const results=await api('trial',{id,plan,event:ev})
 if(ticket!==trialId||id!==session.id||!modal.open)return
 const t=[sol(),...results]
 const transfer=t[2].changes[0]
 const help=transfer&&t[1].failed&&!t[2].failed
 const advice=!t[1].failed?'建议自行消化。延误后仍满足硬约束，可减少交接。':help?'建议同岸分担。改派后可消除当前硬约束冲突。':'仍有冲突。请核对班次余量，联系门店改约或安排增援。'
 const fields=[['工时 CV (%)','workCvPct'],['团队步行','totalWalkMin'],['最长工时','maxWorkMin'],['超时人数','rejectedBdCount'],['饭点冲突','peakViolations'],['晚于18点','lateCount']]
 show('延时 '+ev.extra+' 分钟的影响','<div class="risk">'+advice+'</div><p>'+names[ev.bdIdx]+' · '+time(ev.minute)+' · 当前或下一场拜访延长。时间以分钟计。</p><table><tr><th>指标</th><th>原计划</th><th>自行消化</th><th>同岸分担</th></tr>'+fields.map(([l,k])=>'<tr><td>'+l+'</td>'+t.map((p,i)=>'<td>'+(i===2&&!transfer?'—':p.metrics[k])+'</td>').join('')+'</tr>').join('')+'</table><p>'+(transfer?transfer.storeId+' 可交给 '+names[transfer.toBd]+'。团队步行变化 '+(t[2].metrics.totalWalkMin-t[1].metrics.totalWalkMin).toFixed(2)+' 分钟，超时 '+t[1].metrics.rejectedBdCount+' → '+t[2].metrics.rejectedBdCount+' 人，晚归 '+t[1].metrics.lateCount+' → '+t[2].metrics.lateCount+' 人。新路段可能采用估算。':'未找到符合约束且有改善的单店接手方案。建议核实能否缩短洽谈或调整预约。')+'</p><div id="trialBtns">'+(transfer?button('relieve','预览同岸分担',help?'primary':'row'):'')+button('keepDelay','预览延时计划',t[1].failed?'row':'primary')+'</div>')
 $('#trialBtns').onclick=e=>{const c=e.target.closest('button')?.dataset.do;if(c)request('event',{event:{...ev,relief:c==='relieve'}},'正在生成预览')}
 }catch(e){if(ticket===trialId&&modal.open)show('无法试算','<p>'+esc(e.message)+'</p>'+button('triage','返回调整','primary'))}
}
function play(){
 if(timer)return pause()
 if(liveMode)return
 if(minute>=day())minute=0
 if(!observing&&!showLines&&focus<0){showLines=true;routes()}
 $('[data-do=play]').innerHTML=icon(Pause)
 let then=performance.now(),until=day()
 function tick(t){
  if(!timer)return
  const dt=Math.min(.08,(t-then)/1000);then=t
  const walking=sol().bds.some((b,i)=>(focus<0||i===focus)&&nowTask(b)?.kind==='WALK')
  minute=Math.min(until,minute+dt*(walking?speed:Math.max(speed,5)))
  if(t>=nextFrame){nextFrame=t+30;update()}
  if(minute>=until){update();pause();return}
  timer=requestAnimationFrame(tick)
 }
 timer=requestAnimationFrame(tick)
}


let lastRender=0
$('#city').innerHTML=city()
start()


function capacity(){
 const s=sol(),m=s.metrics
 show('班次余量',riskText()+'<div class="line"><b>每人额外预留</b><strong id="reserveValue"></strong></div><input id="reserve" aria-label="预留分钟" type="range" min="0" max="60" step="5" value="30"><div id="capacity"></div><p>灰线是净工时和 18:00 两项限制中更早到达的一项。此处只做余量压力测试，不改变行程或模拟商户可约性。已校准 '+quality(s)+' 段，其他路段只按门店所在岸判断。等待与首末通勤不计净工时。</p>'+button('report','查看完整报告','primary'))
 const render=()=>{
  const n=+$('#reserve').value
  $('#reserveValue').textContent=n+' 分钟'
  const rows=s.bds.map((b,i)=>{
   const free=Math.min(s.inputs.maxWorkMin-b.totalWorkMin,540-b.finishMin)
   const cap=Math.max(1,b.totalWorkMin+free)
   const len=Math.max(cap,b.totalWorkMin+n,1)*1.1
   return {over:free<n,markup:'<div class="meter"><b>'+names[i]+'</b><div><i style="width:'+100*b.totalWorkMin/len+'%;background:'+colors[i]+'"></i><i class="buffer" style="width:'+(100*n/len)+'%"></i><u style="left:'+100*cap/len+'%"></u></div><span class="'+(free<n?'amber':'ok')+'">'+(free<n?'缺 ':'余 ')+Math.abs(free-n).toFixed(1)+' 分</span></div>'}
  })
  $('#capacity').innerHTML='<h3>'+rows.filter(r=>r.over).length+' 人余量不足</h3>'+rows.map(r=>r.markup).join('')
 }
 $('#reserve').oninput=render;render()
}



setInterval(()=>{if(session&&run().running)api('keep',{id:session.id}).then(r=>{if(!r.active)note('批次服务已过期，请立即保存进度')}).catch(()=>note('本机服务不可用，请先保存进度'))},300000)


function eventLog(s){
 const log=s.events?.filter(e=>e.type!=='move')
 if(!log?.length)return ''
 return '<div class="eventLog"><b>已处理 '+log.length+' 次 · 按时间继续</b>'+log.map(e=>'<div>'+time(e.minute)+'　'+names[e.bdIdx]+'　'+(e.type==='leave'?'离岗':'延长 '+e.extra+' 分钟')+'</div>').join('')+'</div>'
}
const stressCache=new WeakMap()
async function openStress(){
 if(controller)return
 const ac=controller=new AbortController(),target=session
 show('出发前压力测试','<div class="busy"></div><p>逐站模拟延误，检查工时、饭点和交接能力…</p>'+button('cancel','取消','secondary'))
 try{
  const rows=stressCache.get(target)||await api('stress',{id:target.id,plan},ac.signal)
  if(ac.signal.aborted||session!==target)return
  stressCache.set(target,rows)
  function draw(extra=0){
   const sums=rows.map(({durations})=>Object.fromEntries(['safe','total','saved','remaining','skipped'].map(k=>[k,durations.reduce((n,r)=>n+(!extra||r.extra===extra?r[k]:0),0)])))
   const cards=sums.map(({safe,saved,remaining,total,skipped},i)=>{
    const m=DATA[i].metrics
    return '<div class="scenario"><div><b>'+titles[i]+'</b><span>合规 <strong>'+(safe+saved)+'</strong> / '+total+'</span></div>'+
    '<div class="stressBar">'+[safe,saved,remaining].map(v=>'<i style="width:'+100*v/(total||1)+'%"></i>').join('')+'</div>'+
    '<div><span>自行 '+safe+'　接手 '+saved+'　剩余 '+remaining+'</span><small>步行 '+m.totalWalkMin+' 分</small></div>'+
    (rows[i].baseFailed?'<small>原计划已有冲突，请先核查。</small>':'')+(skipped?'<small>另有 '+skipped+' 次开始时间超出推演范围。</small>':'')+'</div>'
   }).join('')
   const skippedCount=sums.reduce((n,r)=>n+r.skipped,0)
   const baseline=rows.every(r=>r.baseFailed)?'三套原计划均有冲突，先增加人手或减少当天拜访量，再判断延误影响。':rows.some(r=>r.baseFailed)?'部分原计划已有冲突，请先核对排班。':''
   const hint=baseline+(skippedCount?'有 '+skippedCount+' 次因开始时间超出当日范围而跳过，未计入分母。':'')
   show('出发前压力测试','<div id="stressView">'+(hint?'<div class="risk">'+hint+'</div>':'')+'<div class="sTabs">'+[0,15,30,45,60].map(v=>button('duration'+v,v?v+' 分':'全部',extra===v?'sel':'')).join('')+'</div><p>每次只延长一场拜访。先尝试自行消化，有冲突再试同岸单店接手。</p><div class="sLegend"><span>自行合规</span><span>接手后合规</span><span>剩余冲突</span></div>'+cards+'<p>共 '+sums.reduce((n,r)=>n+r.total,0)+' 次独立推演，按当前约束核查工时、18 点结束、饭点、跨河、空组和延期。未校准路段按距离估算。场景等权，不能推断真实发生概率。</p>'+button('compare','返回方案对比','secondary')+'</div>')
   $('.sTabs').onclick=e=>{const c=e.target.closest('button');if(c)draw(Number(c.dataset.do.slice(8)))}
  }
  draw()
 }catch(e){if(!ac.signal.aborted)show('无法推演','<p>'+esc(e.message)+'</p>'+button('compare','返回方案对比','secondary'))}
 finally{if(controller===ac)controller=null}
}
async function bridgeProof(){
 if(controller)return
 const ac=controller=new AbortController()
 show('北小河 · 现场算路','<div class="busy"></div><p>正在通过高德 MCP 查询望京地标与详情，另用固定河岸点对验证实际步行绕行。</p>'+button('cancel','关闭','secondary'))
 try{
  const r=await api('bridge',{id:session.id,plan,confirm:true},ac.signal)
  if(ac.signal.aborted)return
  show('北小河 · 现场算路','<div class="risk">高德实时返回 · '+stamp(Date.now())+' · 未使用回放</div><h1>'+r.direct+' 米 → '+r.distanceM+' 米</h1><p>直线距离与高德步行规划相差 '+(r.distanceM-r.direct)+' 米，步行约 '+r.durationMin+' 分钟。路线与示意河轴相交 '+r.crossingCount+' 次。</p><table><tr><th>本次调用</th><th>耗时</th></tr>'+r.trace.map(t=>'<tr><td>'+esc(t.tool)+'</td><td>'+t.latencyMs+' ms</td></tr>').join('')+'</table><p>MCP 搜索与详情用于核验望京地标。步行单独使用固定两岸点对，不计入团队工时。</p>'+button('layers','返回地图与数据','primary'))
 }catch(e){if(!ac.signal.aborted)show('本次未完成','<p>'+esc(e.message)+'</p>'+button('layers','返回地图与数据','secondary'))}
 finally{if(controller===ac)controller=null}
}
