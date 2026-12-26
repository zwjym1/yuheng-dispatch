import {studioServer} from './server.mjs'
const handler=studioServer({keys:{},allowDotEnv:false})
const realFetch=window.fetch.bind(window)
window.fetch=async (url,opts={})=>{
 if(typeof url!=='string'||!url.startsWith('/studio-api/'))return realFetch(url,opts)
 if(!['plan','parse','keep','release','trial','event','stress'].includes(url.slice(12)))
  return Response.json({error:'此功能请在本机完整版本中使用。'},{status:400})
 let response,status
 const req={url,method:'POST',headers:{'content-type':'application/json'},setEncoding(){},async *[Symbol.asyncIterator](){yield opts.body||'{}'}}
 await handler(req,{writeHead(n){status=n},end(text){response=new Response(text,{status,headers:{'Content-Type':'application/json'}})},get destroyed(){return !!opts.signal?.aborted}})
 if(opts.signal?.aborted)throw new DOMException('Aborted','AbortError')
 return response
}
document.addEventListener('click',e=>{
 const cmd=e.target.closest('[data-do]')?.dataset.do
 if(['actual','bridge','explore','live','walk','checkwalk','layer:3d_white','layer:satellite','layer:standard'].includes(cmd)){
 e.stopImmediatePropagation()
 document.querySelector('dialog[open]')?.close()
 document.querySelector('#limits').showModal()
 }
},true)
import('./work.js')
