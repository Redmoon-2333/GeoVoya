import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const scratch = join(root, 'test-results')
const digest = async file => createHash('sha256').update(await readFile(file)).digest('hex')

// Keep every attempt separate. Neither script modifies the approved assets or baselines.
export async function createCandidate(label) {
  await mkdir(scratch, { recursive: true })
  if (!(await lstat(scratch)).isDirectory()) throw Error('Expected a local test-results directory')
  const folder = await mkdtemp(join(scratch, label + '-'))
  const maps = join(folder, 'src/assets/valley/maps')
  await mkdir(maps, { recursive: true })
  console.log('Candidate directory:', folder)
  return { folder, maps }
}

export async function compareCandidate(folder, expectedCount) {
  const baseline = JSON.parse(await readFile(join(root, 'sites/public-assets.sha256.json'), 'utf8'))
  const results = []
  for (const name of (await readdir(folder, { recursive: true })).sort()) {
    const file = name.replaceAll('\\', '/')
    const candidate = join(folder, file)
    const info = await lstat(candidate)
    if (info.isDirectory()) continue
    if (!info.isFile() || !Object.hasOwn(baseline, file)) throw Error('Unexpected output ' + file)
    const sha256 = await digest(candidate)
    const current = await digest(join(root, file))
    const approved = baseline[file]
    const match = sha256 === approved && current === approved
    results.push({ file, sha256, current, approved, match })
    if (!match) console.warn('Review required:', file)
  }
  const summary = join(folder, 'comparison.json')
  await writeFile(summary, JSON.stringify(results, null, 2) + '\n', { flag: 'wx' })
  const matched = results.filter(item => item.match).length
  console.log('Exact matches:', matched, 'of', expectedCount, '—', summary)
  if (results.length !== expectedCount || matched !== expectedCount) process.exitCode = 1
}
