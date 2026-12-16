import { mkdir, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { build } from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const entry='outdoor-studio.html'

// Share the valley's verified maps, models and HDR environment in the staging
// directory. Never copy public/ wholesale or replace either chapter's files.
export async function buildStudio(dist) {
  const result=await build({
    root,configFile:false,envDir:false,base:'./',publicDir:false,
    plugins:[vue(),{
      name:'only-studio-sources',
      generateBundle(_,bundle){
        for(const chunk of Object.values(bundle)){
          if(chunk.type!=='chunk')continue
          for(const id of Object.keys(chunk.modules)){
            if(id.startsWith('\0'))continue
            const path=id.replaceAll('\\','/').split('?')[0]
            if(path.includes('/node_modules/'))continue
            const key=relative(root,path).replaceAll('\\','/')
            if(key!==entry && key!=='sites/bark.ts' &&
              !/^src\/(outdoor-studio\/|course\/(?:valley|field|atlasBird)|rendering\/(?:woodland|outdoor|presets)\/|assets\/valley\/maps\/)/.test(key))
              throw Error('Unexpected studio module: '+key)
          }
        }
      },
    }],
    build:{
      write:false,assetsDir:'studio-assets',copyPublicDir:false,sourcemap:false,
      rollupOptions:{input:join(root,entry)},
    },
  })
  await mkdir(join(dist,'studio-assets'))
  for(const output of result.output){
    if(output.fileName!==entry && !/^studio-assets\/[\w.-]+\.(js|css)$/.test(output.fileName))
      throw Error('Unexpected studio output: '+output.fileName)
    await writeFile(join(dist,output.fileName),output.type==='asset'?output.source:output.code,{flag:'wx'})
  }
}
