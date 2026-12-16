import { buildTrail } from '../public-trail/build.mjs'
import { buildStudio } from './build-studio.mjs'
// Run from package root. Build an isolated, static chapter. No
// deployment, authentication, source collection, API or classroom catalog.
import { createHash } from 'node:crypto'
import fs from 'node:fs/promises'
import { resolve,dirname,relative,join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const sites=resolve(root,'sites')
const target=resolve(root,'test-results')
await fs.mkdir(target,{recursive:true})
const project=await fs.mkdtemp(join(target,'cedar-static-'))
const dist=join(project,'dist')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')

const trail=true
const trailRoot=join(project,'trail')
const trailFiles=new Map()
const names=(directory,list)=>list.split(' ').map(name=>directory+'/'+name)
const modules=new Set(),packages=new Set()
const photo='lessons/tianmu/landmarks/dashuwang-2010.webp'
const files=[
  ...names('cedar-study','bark.jpg bark-n.jpg slate.jpg slate-n.jpg ground.jpg ground-n.jpg light.hdr'),
  ...names('woodland','fern.glb moss-bank.glb cedar-rind.webp cedar-rind-arm.webp cedar-rind-n.webp moss.webp duff.webp duff-n.webp weathered-timber.webp weathered-timber-arm.webp weathered-timber-n.webp'),
  ...names('story','atlas-cedar.webp atlas-oak.webp atlas-pine.webp atlas-slate.webp tianmu-dawn.webp'),
  photo,
]
const previews='atlas-cedar atlas-oak atlas-pine atlas-slate atlas-wood bark-n bark cedar-rind-arm cedar-rind-n cedar-rind duff-n duff ground-n ground moss slate-n weathered-timber-arm weathered-timber-n weathered-timber wood-n'.split(' ').map(s=>'src/assets/valley/maps/'+s+'.webp')
const baseline=JSON.parse(await fs.readFile(join(sites,'public-assets.sha256.json'),'utf8'))
const readVerified=async name=>{
  const absolute=resolve(root,name)
  const file=await fs.lstat(absolute)
  if(!file.isFile()||file.isSymbolicLink())throw Error('Not a regular file: '+name)
  const bytes=await fs.readFile(absolute)
  if(sha(bytes)!==baseline[name])throw Error('Check provenance before changing '+name)
  return bytes
}
for(const name of Object.keys(baseline))await readVerified(name)
for(const {file,bytes,sha256} of await buildTrail(trailRoot)){
  if(file.includes('..')||! /^(?:assets\/|story\/|art\/)?[\w.-]+$/.test(file))throw Error('Unsafe trail output')
  const content=await fs.readFile(join(trailRoot,file))
  if(bytes!==content.length||sha(content)!==sha256)throw Error('Unexpected trail output: '+file)
  trailFiles.set('trail/'+file,content)
}
await build({
  define:{__PUBLIC_TRAIL__:String(trail)},
  configFile:false,root:sites,envDir:false,base:'./',publicDir:false,
  plugins:[vue(),{
    name:'only-valley-sources',
    generateBundle(_,outputs){
      for(const chunk of Object.values(outputs)){
        if(chunk.type!=='chunk')continue
        for(const id of Object.keys(chunk.modules)){
          if(id.startsWith('\0'))continue
          const path=id.replaceAll('\\','/').split('?')[0]
          const idx=path.lastIndexOf('/node_modules/')
          if(idx!==-1){
            const name=path.slice(idx+14).split('/')
            const n=name[0].startsWith('@')?2:1
            packages.add(path.slice(0,idx+14)+name.slice(0,n).join('/'))
          }else{
            const key=relative(root,path).replaceAll('\\','/')
            if(!key.startsWith('sites/')&&!/^src\/(course\/(?:valley|field|atlasBird)|rendering\/(?:woodland|outdoor)\/|components\/Valley|pages\/ValleyWalk\.vue|valley-walk\.css)/.test(key)&&!previews.includes(key))throw Error('Unexpected source '+key)
            if(['src/course/valleyHost.ts','src/course/fieldBark.ts'].includes(key))throw Error('Unexpected host')
            modules.add(key)
          }
        }
      }
    },
  }],
  build:{outDir:dist,emptyOutDir:false,copyPublicDir:false,sourcemap:false,
    rollupOptions:{output:{manualChunks(id){if(id.includes('/node_modules/three/'))return 'three'}}}},
})
for(const file of files){
  const bytes=await readVerified('public/'+file)
  await fs.mkdir(dirname(join(dist,file)),{recursive:true})
  await fs.writeFile(join(dist,file),bytes,{flag:'wx'})
}
const attribution=`溪桥旧影 · 天目寻境 | 独立教学样章
浏览器内保存的进度与模拟底片不上传。投递是游戏内行为，并非向他人发送消息。
地形、相邻关系、细部与角色均为教学建模，不是现地测绘或导航依据。
本章不包含课堂账户、在线问答或团队私采原图。

辨树 | 形态与生境参考（独立绘制，没有复制图版或植物照片）
沿线为多林带教学拼接，不是现地逐树定种。银杏萌条、常绿中层、柳杉群落和低坡毛竹是四个观察示例；远景只表现林相，不用于物种判断。枝条追踪只验证本模型的连接，非对历史照片中某一枝条归属的鉴定。
柳杉 https://www.iplant.cn/z/frps/3183
银杏 https://www.iplant.cn/fsz/info/Ginkgo%20biloba
细叶青冈 https://www.iplant.cn/z/frps/3298
毛竹 https://www.iplant.cn/z/frps/71595
天目山柳杉典型林分 https://www.ere.ac.cn/cn/article/pdf/preview/9002.pdf
天目山混交林层次 https://stxb.ijournals.cn/stxb/article/html/stxb202007301989
天目山毛竹林 https://zlxb.zafu.edu.cn/cn/article/doi/10.11833/j.issn.2095-0756.20190472

照片 | 老大树王，2010 年 4 月
作者：rheins，原件 CC BY 3.0。已转换为 WebP，网页按容器缩放显示。
https://commons.wikimedia.org/wiki/File:%E6%AD%BB%E5%8E%BB%E7%9A%84%E5%A4%A7%E6%A0%91%E7%8E%8B_-_King_of_Cryptomeria(Dead)_-_2010.04_-_panoramio.jpg
https://creativecommons.org/licenses/by/3.0/

封面绘景 tianmu-dawn 和远景树形 atlas-cedar、atlas-oak、atlas-pine 为 OpenAI ImageGen 生成的美术素材，不是现场照片。
植被、岩石与环境光 | Poly Haven，CC0 1.0。使用了重打包几何、转换格式和缩小后的贴图。
https://polyhaven.com/license
https://creativecommons.org/publicdomain/zero/1.0/
`+['rock_moss_set_01','fern_02','japanese_cedar_bark','rough_wood','forest_leaves_02','moss_wood','mossy_forest','forrest_ground_01','bark_brown_02','rock_boulder_cracked','wood_table_001'].map(x=>'https://polyhaven.com/a/'+x).join('\n')
// Some wrappers (notably vue) are re-export only. Keep their own licenses
// as well as all the runtime modules that actually entered the chunks.
for(const name of ['vue','three','lucide-vue-next','vite']){
  packages.add((await fs.realpath(join(root,'node_modules',name))).replaceAll('\\','/'))
}
const licenses=[]
for(const folder of [...packages].sort()){
  const meta=JSON.parse(await fs.readFile(join(folder,'package.json'),'utf8'))
  const file=(await fs.readdir(folder)).find(f=>/^licen[sc]e(\.md|\.txt)?$/i.test(f))
  if(!file)throw Error('Missing license: '+meta.name)
  const license=await fs.readFile(join(folder,file),'utf8')
  licenses.push(meta.name+' '+meta.version+'\n'+license.trim())
}
for(const dependency of ['vue','three','lucide-vue-next'])if(!licenses.some(s=>s.startsWith(dependency+' ')))throw Error('Missing '+dependency)
await fs.writeFile(join(dist,'credits.txt'),'\ufeff'+attribution+'\n\n软件组件许可\n\n'+licenses.join('\n\n'))
for(const [file,data] of trailFiles){
  await fs.mkdir(dirname(join(dist,file)),{recursive:true})
  await fs.writeFile(join(dist,file),data,{flag:'wx'})
}
await buildStudio(dist)
const list=[]
for(const file of (await fs.readdir(dist,{recursive:true})).sort()){
  const key=file.replaceAll('\\','/'),path=join(dist,key)
  if((await fs.lstat(path)).isDirectory())continue
  if(!files.includes(key)&&!trailFiles.has(key)&&!['credits.txt','index.html','outdoor-studio.html'].includes(key)&&!/^(?:studio-)?assets\/[\w.-]+\.(?:js|css)$/.test(key))throw Error('Unknown file: '+key)
  const bytes=await fs.readFile(path)
  if(/\.(?:js|css|html|txt|svg)$/.test(key)){
    const bad=bytes.toString().match(/127\.0\.0\.1|localhost|\/api\/|dashuwang-team|field-bark|\.env\.local|private_key|users[\\/]+[a-z0-9-]+[\\/]|(?:valley-title|valley-light|brand-ivory)\.webp|\/media\/forest-/i)
    if(bad)throw Error('Unsafe output in '+key+': '+bad[0])
  }
  list.push({file:key,bytes:bytes.length,sha256:sha(bytes)})
}
const manifest=JSON.stringify(list,null,2)+'\n'
await fs.writeFile(join(project,'manifest.json'),manifest)
await fs.writeFile(join(project,'modules.json'),JSON.stringify([...modules].sort(),null,2))
export { project,dist,list,manifest }
