async function post(path,data){
 const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const value=await r.json()
 if(!r.ok)throw Error(value.error||'签报服务暂不可用')
 return value
}
export async function openField(batch,idx,name,stops){
 const tab=window.open('about:blank','_blank')
 if(!tab)throw Error('请允许弹窗')
 if(tab){tab.opener=null;tab.document.title='正在准备外勤签报';tab.document.body.textContent='正在生成个人签报链接…'}
 try{
  const data=await post('/pulse/create',{batch,idx,name,stops})
  const url=new URL(data.url,location.origin).href
  if(tab)tab.location.replace(url)
  return url
 }catch(error){if(tab)tab.close();throw error}
}
export async function readPulse(batch){return post('/pulse/read',{batch})}
