import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
mkdirSync('../docs',{recursive:true})
const shims={
 http:'export const createServer=handler=>Object.assign(handler,{on(){}})',
 crypto:"import {sha256} from 'js-sha256';export const createHash=()=>({update:x=>({digest:()=>sha256(x)})}),randomUUID=()=>crypto.randomUUID()",
 fs:"import a from '../data/wangjing_60_real.json';import b from '../data/wangjing_18_stress.json';export const existsSync=()=>false,readFileSync=f=>JSON.stringify(f.includes('60_real')?a:b)",
 path:'export default {join:(...args)=>args.join("/"),resolve:()=>".",dirname:()=>"."}',
 url:'export const fileURLToPath=()=>""',
 'timers/promises':'export const setImmediate=()=>new Promise(ok=>setTimeout(ok,0))'
}
await build({entryPoints:['demo.js'],bundle:true,minify:true,outfile:'../docs/demo.js',define:{'process.env':'{}','process.argv':'[]','import.meta.url':'"https://localhost/"'},plugins:[{name:'local-only',setup(b){
 b.onResolve({filter:/^node:/},x=>({path:x.path.slice(5),namespace:'local'}))
 b.onLoad({filter:/.*/,namespace:'local'},x=>({contents:shims[x.path],resolveDir:resolve('.')}))
 b.onLoad({filter:/server\.mjs$/},x=>({contents:readFileSync(x.path,'utf8').replaceAll('.unref()','')}))
}}]})
const html=readFileSync('index.html','utf8').replace('/work.css','./work.css').replace('<script src="/work.js"></script>','<dialog id="limits"><h2>当前为备用演练版</h2><p>这里运行合成门店的排班和改派算法。体验立体地图、搜店与外勤签报，请打开高德在线版。新窗口不会带入当前计划。</p><p><a href="https://yuheng-dispatch.pages.dev/" target="_blank" rel="noopener">打开高德在线版 ↗</a></p><form method="dialog"><button>继续演练</button></form></dialog><script src="./demo.js"></script>').replace('<body>','<body><div class="demoInfo">备用演练　<a href="https://yuheng-dispatch.pages.dev/" target="_blank" rel="noopener">高德在线版 ↗</a></div>')
writeFileSync('../docs/index.html',html)
writeFileSync('../docs/work.css',readFileSync('work.css','utf8')+'\n.demoInfo{position:fixed;bottom:6px;right:10px;z-index:15;font-size:11px;background:#fffffff5;color:#34516f;border-radius:10px;padding:4px 10px;box-shadow:0 2px 10px #00305419}.demoInfo a,#limits a{color:#125fcd}#limits{padding:24px}#limits button{padding:10px 18px;background:#0657de;color:white;border-radius:14px}.demoInfo:has(~dialog[open]){display:none}@media(max-width:700px){.demoInfo{top:0;bottom:auto;right:0;font-size:10px;padding:1px 4px;pointer-events:none;opacity:.92}.demoInfo a{display:none}}')
writeFileSync('../docs/NOTICE.txt',readFileSync('NOTICE.txt'))

