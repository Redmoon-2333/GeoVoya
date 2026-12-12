import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Install the demo beside a published course. Share byte-identical media and
// refuse to replace a path owned or modified by the other course.
const checkout = resolve(process.argv[2] || '.')
const client = join(checkout, 'dist/client')
const manifest = join(checkout, 'hosting/woodland-files.json')
const build = fileURLToPath(new URL('../frontend/dist/', import.meta.url))
if (!existsSync(join(checkout, '.openai/hosting.json')) || !existsSync(join(client, 'index.html'))) {
  throw new Error('Pass an existing course Site checkout with a built homepage.')
}
if (!existsSync(join(build, 'story/tianmu-dawn.webp')) || !existsSync(join(build, 'index.html'))) {
  throw new Error('Build the woodland frontend before mounting it.')
}
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const previous = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {}
const owned = { ...previous }
const changes = []
function collect(directory, prefix = '') {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const relative = prefix + entry.name
    const source = join(directory, entry.name)
    if (entry.isDirectory()) {
      collect(source, relative + '/')
      continue
    }
    if (!entry.isFile() || relative === 'cedar-study.html') continue
    const key = ['index.html','outdoor-studio.html'].includes(relative) ? 'woodland/' + relative : relative
    const target = join(client, key)
    const bytes = readFileSync(source)
    const hash = digest(bytes)
    if (existsSync(target)) {
      const existing = digest(readFileSync(target))
      if (existing === hash) continue
      if (previous[key] !== existing) throw new Error('Conflicting course asset: ' + key)
    }
    owned[key] = hash
    changes.push({ target, bytes })
  }
}
collect(build)
for (const { target, bytes } of changes) {
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, bytes)
}
mkdirSync(dirname(manifest), { recursive: true })
writeFileSync(manifest, JSON.stringify(owned, null, 2) + '\n')
console.log(`Mounted /woodland/ with ${changes.length} new or updated files.`)
