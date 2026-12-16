// Regenerate the eleven valley startup maps that are independent of the
// woodland pack. The standalone chapters do not use the old cover art.
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import sharp from 'sharp'
import { compareCandidate, createCandidate } from './asset-candidate.mjs'

const source = fileURLToPath(new URL('../public/', import.meta.url))
const { folder, maps } = await createCandidate('valley-previews')
async function preview(input, name, width, quality) {
  await sharp(input).resize({ width, withoutEnlargement: true })
    .webp({ quality, alphaQuality: 82, effort: 5 }).toFile(join(maps, name + '.webp'))
}
for (const name of ['ground', 'ground-n', 'bark', 'bark-n', 'wood-n', 'slate-n']) {
  const normal = name.endsWith('-n')
  const input = name === 'wood-n'
    ? fileURLToPath(new URL('./inputs/wood-n.jpg', import.meta.url))
    : join(source, 'cedar-study', name + '.jpg')
  await preview(input, name, normal ? 144 : 224, normal ? 80 : 74)
}
for (const name of ['wood', 'slate', 'pine', 'cedar', 'oak']) {
  const stem = 'atlas-' + name
  await preview(join(source, 'story', stem + '.webp'), stem, name === 'wood' ? 128 : 154, 72)
}
await compareCandidate(folder, 11)
