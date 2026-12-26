// 只从本机已核对的资料包导入。新实景留在课堂服务目录，静态构建不会打包。
import { createRequire } from 'node:module'
import { readFile, mkdir, access, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const platform = fileURLToPath(new URL('../',import.meta.url))
const require = createRequire(new URL('../frontend/package.json',import.meta.url))
const sharp = require('sharp')
const sources = JSON.parse(await readFile(path.join(platform,'frontend/src/course/botany/photos.json'),'utf8'))
const inputs = JSON.parse(await readFile(new URL('./plant-photo-inputs.json',import.meta.url),'utf8'))
const audit = process.argv.includes('--check')
const original = path.join(platform,'frontend/public/media/identification')
const dirs = {
  course: original,
  reference: process.env.GEOVR_PLANT_REFERENCES,
  panorama: process.env.GEOVR_PANORAMA_DIR,
  walk: process.env.GEOVR_TREE_PHOTO_DIR,
}
const classroom = path.join(platform,'.runtime/plant-views')
const published = path.join(original,'study')
const missing = []
const fileHash = bytes => createHash('sha256').update(bytes).digest('hex')
// 普通照片常在转存时改名，按内容匹配，不在清单里保存个人相册的文件名。
const walk = new Map()
if (!audit && dirs.walk) {
  for (const file of await readdir(dirs.walk, {withFileTypes:true})) {
    if (file.isFile() && /\.jpe?g$/i.test(file.name)) walk.set(fileHash(await readFile(path.join(dirs.walk,file.name))),file.name)
  }
}
let count = 0
for (const [id,asset] of Object.entries(sources)) {
  const inputInfo=inputs[id]
  if (!/^[px]\d{2,4}$/.test(id) || !inputInfo?.digest || !asset.license || !asset.creator ||
    (!asset.internal && !asset.source) || (['walk','panorama'].includes(asset.group) && !asset.internal)) {
    throw new Error('资料编号、来源或权限不完整：'+id)
  }
  const privateUse = asset.internal
  const output = path.join(privateUse ? classroom : published,id+'.webp')
  if (audit) {
    try {
      const meta=await sharp(output).metadata()
      if (meta.format!=='webp' || !meta.width || !meta.height) throw new Error(id)
      if (privateUse) {
        const leaked=await access(path.join(published,id+'.webp')).then(()=>true,()=>false)
        if(leaked) throw new Error('课堂影像出现在静态目录：'+id)
      }
      count++
    } catch (err) { console.error(err.message); missing.push(id) }
    continue
  }
  if (!dirs[asset.group]) {
    try { await access(output); continue } catch { missing.push(id); continue }
  }
  const file = asset.group==='walk' ? walk.get(inputInfo.digest)
    : asset.group==='panorama' ? (await readdir(dirs.panorama)).find(name=>name.endsWith(inputInfo.suffix))
    : inputInfo.file
  if (!file || path.basename(file)!==file) { missing.push(id); continue }
  const input = path.join(dirs[asset.group],file)
  let bytes
  try { bytes = await readFile(input) } catch { missing.push(id); continue }
  // 热点与原图一一对应。即使文件名一致，换图后也需要重新校对。
  if (fileHash(bytes) !== inputInfo.digest) throw new Error(id+' 原图有变化，请核对图片与标注')
  await mkdir(path.dirname(output),{recursive:true})
  const panorama = asset.group === 'panorama'
  const edge = panorama ? 4096 : 1600
  await sharp(bytes,{limitInputPixels:250_000_000}).rotate()
    .resize({width:edge,height:edge,fit:'inside',withoutEnlargement:true})
    .webp({quality:panorama?84:90}).toFile(output)
  count++
}
console.log((audit?'已检查 ':'已处理 ')+count+' 份植物影像。')
if (missing.length) {
  console.error('本机还缺少以下资料：'+missing.join('、'))
  process.exitCode=1
}
