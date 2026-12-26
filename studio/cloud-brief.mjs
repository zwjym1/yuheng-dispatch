const domain='.maas.aliyuncs.com'
export function cloudReady(){
 try{
 const url=new URL(process.env.O4_LLM_BASE_URL)
 return process.env.STUDIO_CLOUD_BRIEF==='1'&&url.protocol==='https:'&&url.hostname.endsWith(domain)&&!!process.env.O4_LLM_API_KEY&&!!process.env.O4_LLM_MODEL
 }catch{return false}
}
export function actions(s){
 const a=[]
 if(s.受阻人数>0)a.push('先联系受阻的同事，确认还能等多久，再决定是否改约。')
 if(s.超时人数>0)a.push('有班次超出工时上限，先比较自行消化与同岸分担的代价。')
 if(s.延期>0)a.push('把延期门店单独列出来，先联系店长约下一次。')
 if(s.最小余量<30)a.push('先看余量最少的班次，给下一场洽谈留出缓冲。')
 if(a.length)return [...a,'先核对现场进度，再决定是否调整下一站。']
 if(s.待跟进>0)a.push('先确认待跟进门店的复访日期，避免漏约。')
 if(s.未签报>0)a.push('先核实未签报人员的进度，别把未签报当成缺勤。')
 if(s.已反馈===0)a.push('先核对首站店长是否方便接待，等首条反馈再调整。')
 if(s.已反馈>0)a.push('对照已收回执检查下一站安排，避免重复拜访。')
 return [...a,'按原分工推进，出发前再确认下一家店的接待时段。']
}
export async function cloudBrief(summary){
 if(!cloudReady())throw Error('云端简报未启用')
 const opts=actions(summary)
 const response=await fetch(process.env.O4_LLM_BASE_URL.replace(/\/$/,'')+'/chat/completions',{
 method:'POST',headers:{Authorization:'Bearer '+process.env.O4_LLM_API_KEY,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(24000),
 body:JSON.stringify({model:process.env.O4_LLM_MODEL,max_tokens:128,enable_thinking:false,messages:[{role:'system',content:'你是餐饮地推主管。根据汇总数字选出当前最值得执行的一条建议，优先受阻、超时与延期。只输出选项序号，从1开始。'},{role:'user',content:JSON.stringify({summary,options:opts.map((v,i)=>[i+1,v])})}]})
 })
 if(!response.ok)throw Error('云端请求失败 '+response.status)
 const text=(await response.json()).choices?.[0]?.message?.content?.trim()
 if(!/^[1-9]$/.test(text||'')||!opts[Number(text)-1])throw Error('模型未返回有效建议')
 return {text:opts[Number(text)-1]}
}
