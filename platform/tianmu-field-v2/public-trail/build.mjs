import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFile, writeFile, mkdir, readdir, lstat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { illustrate } from './illustrate.mjs'

const base=dirname(fileURLToPath(import.meta.url))
const top=resolve(base,'..')
const sha=b=>createHash('sha256').update(b).digest('hex')
const source='https://commons.wikimedia.org/wiki/File:%E6%AD%BB%E5%8E%BB%E7%9A%84%E5%A4%A7%E6%A0%91%E7%8E%8B_-_King_of_Cryptomeria(Dead)_-_2010.04_-_panoramio.jpg'

// Keep the trail chapter static: no public directory, no .env or classroom imports.
export async function buildTrail(out){
  await mkdir(out)
  const bundles=await build({root:base,configFile:false,envDir:false,base:'./',publicDir:false,plugins:[vue()],build:{copyPublicDir:false,outDir:out,emptyOutDir:false,sourcemap:false}})
  const sourceAllow=/^(atlas(Coordinates|Landmarks|Terrain|World)|trail(Bird|Objects|Photo|Playfield|PropsDetail|Stage|TerrainFX))\.ts$/
  for(const bundle of [bundles].flat())for(const chunk of bundle.output)if(chunk.modules)
    for(const module of Object.keys(chunk.modules)){
      const id=module.replaceAll('\\','/')
      if(id.startsWith(top.replaceAll('\\','/')+'/src/') && !sourceAllow.test(id.split('/').at(-1)) && !id.endsWith('/trail-game.css'))throw Error('unexpected project source: '+id)
    }
  await mkdir(join(out,'art'));await mkdir(join(out,'story'))
  const art=await readFile(join(top,'public/lessons/tianmu/landmarks/dashuwang-2010.webp'))
  if(sha(art)!=='7da57973b157ed21bf3695237bdf2903afc873e0b6fa7602b40373f90c5a9648')throw Error('history photo mismatch')
  await writeFile(join(out,'art/king-2010.webp'),art)
  for(const f of ['tianmu-dawn',...['cedar','oak','pine','ginkgo','floor','wood','slate'].map(k=>'atlas-'+k)]){
    await writeFile(join(out,'story',f+'.webp'),await readFile(join(top,'public/story',f+'.webp')))
  }
  await illustrate(join(out,'art'))
  let text=['十三站山行 · 消失的树荫','独立教学模拟。地形、路线、人物和标本均为体验设计，不作真实坐标、山路指引或现状调查。','浏览器单独存档，不关联课堂和个人账户，不发送作业。','',
  'art/king-2010.webp：rheins，2010-04-24，死去的大树王。历史照片仅转换 WebP 和缩放展示。','CC BY 3.0 https://creativecommons.org/licenses/by/3.0/',source,
  '标题和场景背景及树木外形（story/tianmu-dawn 与 atlas-cedar、oak、pine、ginkgo）：本项目使用 OpenAI ImageGen 生成。','art/floor、detail、canopy：本章程序化插图，展示林下地表、纵向裂隙和林冠空隙，并非实拍。','近景形态示意为程序化几何，树冠及叶片为观察放大，远景美术不可用于判种。物种资料参考：','https://www.iplant.cn/z/frps/71595 （毛竹）','https://www.iplant.cn/fsz/info/Ginkgo%20biloba （银杏）','https://plants.ces.ncsu.edu/plants/cryptomeria-japonica/ （柳杉）','atlas-floor、slate、wood 来自既有 Poly Haven 材质的派生 WebP。CC0：https://polyhaven.com/license',
  'https://polyhaven.com/a/forrest_ground_01','https://polyhaven.com/a/rock_boulder_cracked','https://polyhaven.com/a/wood_table_001',''].join('\n')
  for(const pkg of ['vue','vue-router','three','lucide-vue-next'])text+='\n'+pkg+'\n'+await readFile(join(top,'node_modules',pkg,'LICENSE'),'utf8')
  await writeFile(join(out,'credits.txt'),text)
  const manifest=[]
  for(const p of (await readdir(out,{recursive:true})).sort()){
    const f=join(out,p),stat=await lstat(f)
    if(stat.isDirectory())continue
    if(!stat.isFile())throw Error('not a file')
    const b=await readFile(f),file=p.replaceAll('\\','/')
    if(!/^(?:index\.html|credits\.txt|assets\/[\w-]+\.(?:js|css)|(?:art|story)\/[\w-]+\.webp)$/.test(file))throw Error('extra file: '+file)
    if(!file.endsWith('.webp') && /\/api\/|localhost|127\.0\.0\.1|geovoya:(?!public-trail-v1)|\/media\/|\/lessons\/|\/cedar-study\/|workbench|\/inquiry|\/outcomes|\.env\b/.test(String(b)))throw Error('unexpected dependency: '+file)
    manifest.push({file,bytes:b.length,sha256:sha(b)})
  }
  return manifest
}
