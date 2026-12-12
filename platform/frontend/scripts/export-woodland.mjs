// Regenerate the optional interchange set from the finished runtime assets.
// Run from platform/frontend. No server or editor needs to be open.
import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

if(!process.argv[2])throw Error('Pass a destination directory for the six GLBs')
const out=resolve(process.argv[2])
const root=fileURLToPath(new URL('../',import.meta.url))
await mkdir(out,{recursive:true})
const server=await createServer({
  root,configFile:false,logLevel:'error',cacheDir:'node_modules/.vite-woodland-export',
  server:{host:'127.0.0.1',port:0,hmr:false},
  optimizeDeps:{include:['three','three/addons/exporters/GLTFExporter.js',
    'three/addons/loaders/GLTFLoader.js','three/addons/geometries/RoundedBoxGeometry.js',
    'three/addons/utils/BufferGeometryUtils.js','three/addons/libs/mikktspace.module.js']},
})
let browser
try {
  await server.listen()
  const base=server.resolvedUrls.local[0]
  browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||undefined,headless:true})
  const page=await browser.newPage()
  page.on('pageerror',error=>console.error(error.message))
  page.on('console',event=>{if(['warning','error'].includes(event.type()))console.warn(event.text().slice(0,240))})
  await page.route('**/export-woodland',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'}))
  await page.goto(new URL('export-woodland',base).href)
  const names=await page.evaluate(async()=>(await import('/scripts/woodland-models.ts')).names)
  const manifest={units:'m',up:'Y',models:[]}
  for(const id of names){
    const [download,result]=await Promise.all([
      page.waitForEvent('download',{timeout:120000}),
      page.evaluate(async key=>(await import('/scripts/woodland-models.ts')).saveCollection(key),id),
    ])
    await download.saveAs(join(out,id+'.glb'))
    console.log(id,result.triangles,'triangles',result.bytes,'bytes')
    manifest.models.push(result)
    // Reclaim source textures, canvases, blob URLs and the read-back scene.
    await page.reload()
  }
  await writeFile(join(out,'models.json'),JSON.stringify(manifest,null,2)+'\n')
  await copyFile(join(root,'public/woodland/credits.txt'),join(out,'credits.txt'))
  await copyFile(join(root,'public/cedar-study/credits.txt'),join(out,'cedar-study-credits.txt'))
} finally {
  await browser?.close()
  await server.close()
}
