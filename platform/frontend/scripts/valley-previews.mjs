// Run with node scripts/valley-previews.mjs after replacing a source texture.
// Only these low mip levels are bundled with the scene. Originals stay untouched.
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = new URL('../public/', import.meta.url)
const base = new URL('../src/assets/valley/', import.meta.url)
await mkdir(new URL('maps/', base), { recursive: true })
async function mip(file, destination, width, quality) {
  const image = sharp(fileURLToPath(new URL(file, source))).resize({width, withoutEnlargement:true})
  await image.webp({quality, alphaQuality:82, effort:5}).toFile(fileURLToPath(new URL(destination+'.webp', base)))
}
await mip('story/valley-light.webp', 'opening', 384, 68)
await mip('story/valley-title.webp', 'ink', 1080, 80)
await mip('story/brand-ivory.webp', 'brand', 230, 79)
for (const key of ['ground','ground-n','bark','bark-n','wood-n','slate-n']) {
  const normal = key.endsWith('-n')
  await mip('cedar-study/'+key+'.jpg','maps/'+key,normal ? 144 : 224, normal ? 80 : 74)
}
for (const key of ['wood','slate','pine','cedar','oak']) {
  await mip('story/atlas-'+key+'.webp','maps/atlas-'+key, key === 'wood' ? 128 : 154, 72)
}
