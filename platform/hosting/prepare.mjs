import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { checkWeatherPublic } from '../tools/check-weather-public.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const checkout = resolve(process.argv[2] || '')
const manifestPath = resolve(checkout, '.openai/hosting.json')
if (!process.argv[2] || !existsSync(manifestPath)) throw new Error('Pass the existing Site checkout containing its hosting manifest.')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const frontend = resolve(root, 'frontend/dist')
checkWeatherPublic(frontend)
const indexHtml = readFileSync(resolve(frontend, 'index.html'), 'utf8')
const loginHtml = readFileSync(resolve(frontend, 'login/index.html'), 'utf8')
// Only explicit, non-secret course constants are exported from Python source.
const python = process.env.GEOVR_BUILD_PYTHON || 'python'
const course = JSON.parse(execFileSync(python, ['-c', 'import ast,json,pathlib; root=pathlib.Path("backend/app"); result={};\nfor file,name in [("guide.py","SYSTEM_PROMPT"),("catalog.py","KNOWLEDGE_CARDS")]:\n tree=ast.parse((root/file).read_text(encoding="utf-8-sig")); value=next(n.value for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id==name for t in n.targets)); result[name]=ast.literal_eval(value)\nprint(json.dumps(result,ensure_ascii=True))'], { cwd: root, encoding: 'utf8' }))
course.KNOWLEDGE_CARDS.push(...JSON.parse(readFileSync(resolve(root, 'backend/app/fieldbook.json'), 'utf8')))
// Keep the three teaching sheets out of public static storage. Share the
// repeated images and fonts across sheets, and assemble only the requested one.
function courseMapSource() {
  if (!process.argv.includes('--course-maps')) return 'const courseMaps = {}'
  const blobs = new Map()
  const entries = ['reserve', 'tea', 'comparison'].map(name => {
    const html = readFileSync(resolve(root, 'frontend/.runtime/course-maps', name + '.html'), 'utf8')
    if (!html.includes('local-atlas-size') || html.includes('仅限本机')) throw new Error('Invalid course map: ' + name)
    const parts = html.split(/(data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+)/g).map((part, index) => {
      if (index % 2 === 0) return JSON.stringify(part)
      if (!blobs.has(part)) blobs.set(part, 'mapAsset' + blobs.size)
      return blobs.get(part)
    })
    return name + ': () => [' + parts.join(',') + '].join("")'
  })
  const assets = Array.from(blobs, ([value, key]) => 'const ' + key + ' = ' + JSON.stringify(value) + ';')
  return [...assets, 'const courseMaps = {' + entries.join(',') + '};'].join('\n')
}
const mapSource = courseMapSource()
const output = resolve(checkout, 'dist')
if (!output.startsWith(`${checkout}\\`) && !output.startsWith(`${checkout}/`)) throw new Error('Invalid output path')
// Replace only this checkout's generated dist, after verifying its absolute path.
rmSync(output, { force: true, recursive: true })
mkdirSync(resolve(output, 'server'), { recursive: true })
cpSync(frontend, resolve(output, 'client'), { recursive: true })
const constants = `const systemPrompt = ${JSON.stringify(course.SYSTEM_PROMPT)};\nconst knowledgeCards = ${JSON.stringify(course.KNOWLEDGE_CARDS)};\nconst indexHtml = ${JSON.stringify(indexHtml)};\nconst loginHtml = ${JSON.stringify(loginHtml)};\n`
const worker = readFileSync(resolve(root, 'hosting/worker.mjs'), 'utf8').replace("import { systemPrompt, knowledgeCards, indexHtml, loginHtml } from './course-data.mjs'", () => constants)
writeFileSync(resolve(output, 'server/index.js'), worker.replace('const courseMaps = {}', () => mapSource))
cpSync(resolve(root, 'hosting/accounts.mjs'), resolve(output, 'server/accounts.mjs'))
cpSync(resolve(root, 'hosting/course-access.mjs'), resolve(output, 'server/course-access.mjs'))
cpSync(resolve(root, 'hosting/drizzle'), resolve(output, 'drizzle'), { recursive: true })
cpSync(resolve(root, 'hosting/drizzle'), resolve(checkout, 'drizzle'), { recursive: true })
writeFileSync(resolve(output, 'server/wrangler.json'), JSON.stringify({ name: 'geovoya-field-trial', main: 'index.js', compatibility_date: '2026-06-01', assets: { directory: '../client', binding: 'ASSETS', not_found_handling: 'single-page-application', run_worker_first: true } }, null, 2))
delete manifest.static
if (manifest.d1 && manifest.d1 !== 'DB') throw new Error('Preserve existing D1 data and configure the course account binding DB before publishing.')
manifest.d1 = 'DB'
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
mkdirSync(resolve(output, '.openai'), { recursive: true })
writeFileSync(resolve(output, '.openai/hosting.json'), JSON.stringify(manifest, null, 2) + '\n')
const files = dir => readdirSync(dir, { withFileTypes: true }).reduce((n, item) => n + (item.isDirectory() ? files(resolve(dir, item.name)) : 1), 0)
console.log(JSON.stringify({ project_id: manifest.project_id, files: files(output), output }))
