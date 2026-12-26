import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
export async function openWhenReady(port,{fetchImpl=fetch,pause=wait,attempts=40,open=url=>spawn('cmd.exe',['/d','/c','start','',url],{windowsHide:true,detached:true,stdio:'ignore'}).unref()}={}){
 if(!Number.isInteger(Number(port))||Number(port)<1||Number(port)>65535)throw Error('Invalid port')
 const url='http://127.0.0.1:'+port+'/'
 for(let i=0;i<attempts;i++){
  try{
   const r=await fetchImpl(url,{signal:AbortSignal.timeout(750)})
   if(r.ok&&(await r.text()).includes('/work.js')){open(url);return true}
  }catch{}
  await pause(250)
 }
 return false
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!await openWhenReady(Number(process.argv[2])))console.error('服务启动较慢，请稍后手动打开 http://127.0.0.1:'+process.argv[2]+'/')
}
