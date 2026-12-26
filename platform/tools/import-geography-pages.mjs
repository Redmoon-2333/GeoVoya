import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../frontend')
const require = createRequire(path.join(root, 'package.json'))
const sharp = require('sharp')
const [atlasPath, tianmuPath] = process.argv.slice(2)
if (!atlasPath) {
  throw new Error('Usage: node platform/tools/import-geography-pages.mjs <atlas.html> [tianmu.html]')
}

const output = path.join(root, 'public/lessons')
const imagePattern = /data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+/g
const imageUrls = new Map()
const imageMetadata = []

async function save(relative, content) {
  const target = path.resolve(output, relative)
  if (!target.startsWith(output + path.sep)) throw new Error(`Invalid output path: ${relative}`)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, content)
}

function scripts(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1])
}

// Read the JSON boundary without evaluating any supplied JavaScript.
function assignment(source, name) {
  const marker = `${name}=`
  const start = source.indexOf(marker) + marker.length
  if (start < marker.length) throw new Error(`Missing assignment: ${name}`)
  let depth = 0, quoted = false, escaped = false
  for (let index = start; index < source.length; index++) {
    const char = source[index]
    if (quoted) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') quoted = false
    } else if (char === '"') quoted = true
    else if (char === '{' || char === '[') depth++
    else if (char === '}' || char === ']') {
      depth--
      if (!depth) return JSON.parse(source.slice(start, index + 1))
    }
  }
  throw new Error(`Unclosed JSON: ${name}`)
}

// Every patch is matched by an exact string. A missed or ambiguous anchor must fail the import
// instead of silently shipping an unpatched library.
function patch(source, find, replacement, label) {
  const hits = source.split(find).length - 1
  if (hits !== 1) throw new Error(`Patch "${label}": expected 1 match, found ${hits}`)
  return source.replace(find, replacement)
}
function patchPattern(source, pattern, replacement, label) {
  if (!pattern.global) throw new Error(`Patch "${label}": pattern must be global`)
  const hits = [...source.matchAll(pattern)].length
  if (hits !== 1) throw new Error(`Patch "${label}": expected 1 match, found ${hits}`)
  return source.replace(pattern, replacement)
}

// Landmark photos keep their supplied file names so cards can be replaced or added by hand.
function imageTarget(dataUrl, landmarkNames) {
  const original = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
  const digest = createHash('sha256').update(original).digest('hex')
  const landmarkKey = landmarkNames.get(dataUrl)
  const relative = landmarkKey ? landmarkKey.replace(/^assets\//, 'tianmu/') : `images/${digest.slice(0, 20)}.webp`
  return { original, digest, relative }
}

async function extractImages(source, landmarkNames = new Map()) {
  for (const match of source.matchAll(imagePattern)) {
    const dataUrl = match[0]
    if (imageUrls.has(dataUrl)) continue
    const { original, digest, relative } = imageTarget(dataUrl, landmarkNames)
    const converted = await sharp(original).webp({ quality: 90, effort: 5 }).toBuffer()
    await save(relative, converted)
    imageUrls.set(dataUrl, `/lessons/${relative}`)
    imageMetadata.push({
      path: relative,
      ...(landmarkNames.has(dataUrl) ? { landmark: landmarkNames.get(dataUrl) } : {}),
      original_sha256: digest,
      bytes: converted.length,
    })
  }
}

function rewrite(value) {
  if (typeof value === 'string') return value.replace(imagePattern, image => imageUrls.get(image) || image)
  if (Array.isArray(value)) return value.map(rewrite)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewrite(item)]))
  return value
}

// Keep map credits beside the map. The full illustration and text credits live in NOTICE.md.
function studentAtlasDocument(html) {
  const credit = 'RESOLVE Ecoregions 2017 / Dinerstein 等 · CC BY 4.0'
  const page = patchPattern(html, /<div class="sources">[^<]*<\/div>/g,
    '<div class="sources">地球影像 · NASA Blue Marble</div>', 'keep the globe imagery credit')
  return page
    .replace('星球植被图鉴·地理校核版', '星球植被图鉴')
    .replace('视觉表达与地理事实分层<br>植物位置为典型地点，不代表自然带面积', '植物标记表示典型分布地点')
    .replace('全球生态区直接呈现在页面左侧；点击下方图例筛选，比较三维地球上的空间差异。', '点选图例，比较不同生态区的分布。')
    .replace('正在获取全球生态区数据；14类图例已显示…', '正在加载生态区地图…')
    .replace(/<p class="refSource">[^<]*<\/p>/, '<p class="refSource">生态区划分反映潜在的生态地理格局，简化边界与现有植被覆盖可能不同。<br>' + credit + '</p>')
    .replace('生物群系类型 · 多选叠加高亮', '生物群系类型')
    .replace('图例与真实地图空间边界分离，可同时选择多个类别叠加高亮。', '可同时选中多个类别。')
    .replace(/<span class="sourceInline">[^<]*<\/span><small>[^<]*<\/small>/, '<span class="sourceInline">' + credit + '</span>')
}

function studentAtlasScript(script) {
  const cards = patchPattern(script, /<div class="kbFooter">.*?<\/div>/g, '', 'move the knowledge card credits to NOTICE.md')
  const offline = '暂时查不到气候数据，请检查网络后重试。'
  return cards
    .replace(/, wiki='https:\/\/zh\.wikipedia\.org\/wiki\/[^']+';/, ';')
    .replace(/const source=item\.section\?wiki[^;\r\n]+;\r?\n/, '')
    .replace(/已有球面景观(?:（概念示意）)?|地球图鉴对应/g, '典型景观')
    .replace("在线实测数据暂不可用（'+e.message+'）；当前地球色面仍为教学示意，未伪装为实测。", offline)
    .replace('无法联网加载真实数值；色面仍是教学示意。', offline)
    .replace('NASA POWER真实查询：气温', 'NASA POWER · 气温')
    .replace('首次读取GIS数据需要联网。', '首次加载地图需要联网。')
    .replace('RESOLVE 2017 全球生态区真实多边形分布图', '全球生态区分布图')
    .replace('正在读取 RESOLVE 2017 全球真实生态区边界…', '正在加载生态区地图…')
    .replace("未能读取真实GIS：'+e.message+'。请联网后点击“重新读取”。此处不会显示假地图。", '地图加载失败，请检查网络后点击“重新读取”。')
    .replace("已加载 '+features.length+' 个真实生态区要素；点击图例可多选叠加高亮。", "共 '+features.length+' 个生态区，可同时选择多个类别。")
    .replace('已加载 ${features.length} 个生态区要素；当前显示全部类别。点击图例可多选叠加高亮。', '共 ${features.length} 个生态区，当前显示全部类别。')
}

// Preserve bibliography numbering without repeating source labels beside figures or enlarged photos.
function studentTianmuScript(script) {
  let result = patchPattern(script,
    /function figureNote\(id\)\{const c=C\.assets\[id\].*?(?=const empty=\(\)=>'';function item)/g,
    `
// 图表文献仍参与本页参考文献编号，不在图下重复列出。
function collect(citation){
 if(citation)uniq(citation.source_ids).forEach(number);
 return '';
}
function figure(id){return collect(C.assets[id])}
function chart(c){return collect(C.charts[c?.chart_id])}
`, 'register figure and chart references in the bibliography')
  result = patch(result, 'refs,prose,figureNote,figure,chart', 'refs,prose,figure,chart', 'remove the unused figure note method')
  result = patch(result, '.innerHTML=R.figureNote(id);', ".innerHTML='';", 'omit the duplicate figure note when zooming')
  result = patch(result, '正文上标与图下来源对应页面末尾的参考文献。', '在页末查阅参考文献。', 'point the tour to the bibliography')

  // Retain original captions and author metadata in data.json and NOTICE.md.
  result = patchPattern(result, /const link=\(url,label\)=>[^\r\n]+/g,
    `const observationCaptions={
 'cedar-00.webp':'柳杉干基部与外露根系',
 'cedar-12.webp':'柳杉树干纵向裂隙与凹洞',
 'cedar-16.webp':'柳杉树干长条状剥落',
 'cedar-17.webp':'仰看柳杉枯立木，现场标牌记载了风折现象',
 'dashuwang-2010.webp':'老大树王 · 2010 年 4 月'
};`, 'use observation captions for landmarks')
  result = patch(result, 'esc(pic.alt||x.title)', 'esc(observationCaptions[pic.file_name]||pic.alt||x.title)', 'landmark photo alt text')
  result = patch(result, "esc(pic.caption||'')", "esc(observationCaptions[pic.file_name]||pic.caption||'')", 'landmark photo caption')
  return patchPattern(result, /<p class="tm-photo-credit">.*?<\/p><p class="tm-site-sources">.*?<\/p>/g, '', 'move photo credits to the course catalog')
}

async function importAtlas(atlas) {
  const atlasScripts = scripts(atlas)
  if (!atlasScripts[0]?.includes('three.js') || !atlasScripts[2]?.includes('function modeSet')) {
    throw new Error('Unexpected atlas script structure')
  }
  await save('vegetation-atlas/three.js', atlasScripts[0])
  const globe = atlasScripts[2]
    .replace("$('probe').hidden=m==='nature';", "$('probe').hidden=!['temp','rain'].includes(m);")
    .replace('camera.aspect=w/h;camera.updateProjectionMatrix();', 'camera.aspect=w/h;camera.zoom=Math.min(1,w/760);camera.updateProjectionMatrix();')
  const interactions = atlasScripts.slice(3).join('\n;\n')
    .replace('function unlock(){', 'function unlock(showTour=true){')
    .replace('if(window.startFreeTour)window.startFreeTour()', 'if(showTour&&window.startFreeTour)window.startFreeTour()')
    .replace("==='yes'){unlock()}else start()", "==='yes'){unlock(false)}else start()")
    .replace("function start(){document.body.classList.add('guided');", "function start(){G('guideToggle').hidden=false;document.body.classList.add('guided');")
    .replace(/btn\.style\.cssText='position:fixed;[^']*';btn\.onclick/, 'btn.onclick')
    .replace('document.body.appendChild(btn)}', "document.querySelector('.headerActions').appendChild(btn)}")
  await save('vegetation-atlas/atlas.js', studentAtlasScript(rewrite([globe, interactions].join('\n;\n'))))
  const atlasAssets = rewrite(assignment(atlasScripts[1], 'const ASSETS'))
  const atlasStyles = rewrite([...atlas.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n'))
  await save('vegetation-atlas/atlas.css', atlasStyles)
  let scriptIndex = 0
  const atlasDocument = rewrite(atlas
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<(div|span) class="(?:eyebrow|refEyebrow|guideEyebrow)">[^<]*<\/\1>/g, '')
    .replace('<span>RESOLVE ECOREGIONS · 2017</span>', '')
    .replace('<span>WEST TIANMU × THE LIVING EARTH</span>', '')
    .replace('EXPLORE / FIELD GUIDE ', '功能导览 ')
    .replace('</head>', '<link rel="stylesheet" href="./atlas.css"><link rel="stylesheet" href="./embedded.css"></head>')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, () => [
      '<script src="./three.js"></script>',
      `<script>const ASSETS=${JSON.stringify(atlasAssets)};</script>`,
    ][scriptIndex++] ?? '')
    .replace('</body>', '<script src="./atlas.js"></script><script src="./host.js"></script></body>'))
  await save('vegetation-atlas/index.html', studentAtlasDocument(atlasDocument))
}

const atlas = await readFile(atlasPath, 'utf8')
const atlasSource = { file: path.basename(atlasPath), sha256: createHash('sha256').update(atlas).digest('hex') }
if (!tianmuPath) {
  const manifest = JSON.parse(await readFile(path.join(output, 'sources.json'), 'utf8'))
  await extractImages(atlas)
  await importAtlas(atlas)
  manifest.sources[0] = atlasSource
  const imagesByPath = new Map(manifest.images.map(image => [image.path, image]))
  for (const image of imageMetadata) imagesByPath.set(image.path, image)
  manifest.images = [...imagesByPath.values()]
  await save('sources.json', JSON.stringify(manifest, null, 2) + '\n')
  process.exit(0)
}

const tianmu = await readFile(tianmuPath, 'utf8')

const tianmuScripts = scripts(tianmu)
if (tianmuScripts.length !== 13) throw new Error(`Unexpected Tianmu script structure: ${tianmuScripts.length} scripts, expected 13`)
const dataScript = tianmuScripts[0], libraryScript = tianmuScripts[tianmuScripts.length - 1]
if (!libraryScript.includes('global.TianmuStudy=library')) throw new Error('Unexpected Tianmu library script')
const rawData = assignment(dataScript, 'window.TIANMU_DATA')
const rawDiagrams = assignment(dataScript, 'window.TIANMU_DIAGRAMS')
const rawAssets = assignment(dataScript, 'window.TIANMU_OFFLINE_ASSETS')
const version = rawData.version
if (!libraryScript.includes(`const VERSION='${version}'`)) throw new Error(`Library version does not match data version ${version}`)
if (!Array.isArray(rawData.pages) || !rawData.pages.length) throw new Error('Tianmu data has no pages')

// Course wording and card changes supplied by the project team. Applied to the parsed data before
// any image is extracted, so added photos go through the same WebP, path and manifest pipeline.
const overridesPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'tianmu-overrides.json')
const overrides = JSON.parse(await readFile(overridesPath, 'utf8'))
const repoRoot = path.resolve(root, '../..')
const userPhoto = Object.values(rawData.landmarks.photos).find(photo => photo.caption?.startsWith('柳杉干基部'))
if (!userPhoto) throw new Error('Overrides: cannot find a user-collected photo to copy attribution from')
const userAttribution = {
  author: userPhoto.author, credit: userPhoto.credit, license: userPhoto.license,
  license_url: userPhoto.license_url, source: userPhoto.source, source_url: userPhoto.source_url,
}

function findCard(id) {
  const card = rawData.landmarks.cards.find(item => item.id === id)
  if (!card) throw new Error(`Overrides: unknown landmark card "${id}"`)
  return card
}
function photoKey(photo) {
  if (!photo.file) return photo.path
  return photo.file.startsWith('assets/') ? photo.file : `assets/landmarks/${photo.file}`
}
// A local file becomes a new landmark asset whose data URL is rewritten by extractImages.
function addLocalPhoto(photo, id) {
  if (!photo.source) throw new Error(`Overrides: photo for "${id}" has no local source file`)
  return { ...photo, __source: path.resolve(repoRoot, photo.source) }
}

for (const [id, change] of Object.entries(overrides.landmark_cards)) {
  const card = findCard(id)
  for (const removed of change.remove_photos ?? []) {
    const index = card.photos.findIndex(photo => photoKey(photo) === removed)
    if (index < 0) throw new Error(`Overrides: card "${id}" has no photo ${removed}`)
    card.photos.splice(index, 1)
  }
  for (const added of change.add_photos ?? []) {
    const photo = addLocalPhoto({ ...added }, id)
    const position = photo.position ?? card.photos.length
    if (position < 0 || position > card.photos.length) throw new Error(`Overrides: bad position ${position} for "${id}"`)
    card.photos.splice(position, 0, photo)
  }
  for (const [key, caption] of Object.entries(change.photo_captions ?? {})) {
    const photo = card.photos.find(item => photoKey(item) === key)
    if (!photo) throw new Error(`Overrides: card "${id}" has no photo ${key} to caption`)
    // Captions live on the card's own photo entry; the shared landmarks.photos note is left alone.
    photo.caption = caption
    photo.alt = photo.alt || caption
  }
}

for (const addition of overrides.new_cards ?? []) {
  const anchor = rawData.landmarks.cards.findIndex(card => card.id === addition.after)
  if (anchor < 0) throw new Error(`Overrides: unknown insert position after "${addition.after}"`)
  if (rawData.landmarks.cards.some(card => card.id === addition.card.id)) throw new Error(`Overrides: card "${addition.card.id}" already exists`)
  const card = { ...addition.card, photos: addition.card.photos.map(photo => addLocalPhoto({ ...photo }, addition.card.id)) }
  rawData.landmarks.cards.splice(anchor + 1, 0, card)
}
rawData.landmarks.cards.forEach((card, index) => { card.index = index })

for (const change of overrides.vegetation ?? []) {
  const entry = rawData.vegetation.find(item => item.vegetation_id === change.vegetation_id)
  if (!entry) throw new Error(`Overrides: unknown vegetation "${change.vegetation_id}"`)
  Object.assign(entry, { species: change.species, appearance: change.appearance })
}

// Page summaries, body sentences and diagram labels are replaced by exact old value, so a changed
// source text fails the import instead of silently keeping the sentence the project team removed.
for (const change of overrides.pages ?? []) {
  const page = rawData.pages.find(item => item.page_id === change.page_id)
  if (!page) throw new Error(`Overrides: unknown page "${change.page_id}"`)
  if (page.summary !== change.summary.from) throw new Error(`Overrides: page "${change.page_id}" summary does not match the expected text`)
  page.summary = change.summary.to
  for (const sentence of change.body ?? []) {
    const matches = page.body.flatMap((paragraph, index) => paragraph.includes(sentence.from) ? [index] : [])
    if (matches.length !== 1) throw new Error(`Overrides: page "${change.page_id}" body sentence found in ${matches.length} paragraphs, expected 1`)
    page.body[matches[0]] = patch(page.body[matches[0]], sentence.from, sentence.to, `page ${change.page_id} body`)
  }
}
for (const change of overrides.diagrams ?? []) {
  if (typeof rawDiagrams[change.diagram_id] !== 'string') throw new Error(`Overrides: unknown diagram "${change.diagram_id}"`)
  rawDiagrams[change.diagram_id] = patch(rawDiagrams[change.diagram_id], change.from, change.to, `diagram ${change.diagram_id}`)
}

// New photos join TIANMU_OFFLINE_ASSETS as data URLs, so the existing extract/rewrite/manifest
// pipeline stores them exactly like the inline photos and reports them in NOTICE.md.
const mimePrefix = `data:image/webp;base64,`
for (const card of rawData.landmarks.cards) {
  for (const photo of card.photos) {
    if (!photo.__source) continue
    const file = photo.file.replace(/^assets\/landmarks\//, '')
    const original = await readFile(photo.__source)
    const digest = createHash('sha256').update(original).digest('hex')
    // Only photos added from local files are capped; inline lesson photos keep their size.
    const source = await sharp(original).metadata()
    const scaled = source.width > 2000 || source.height > 2000
    const converted = await sharp(original)
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 90, effort: 5 })
      .toBuffer()
    if ((await sharp(converted).metadata()).exif) throw new Error(`Overrides: ${file} kept EXIF data`)
    // The manifest and NOTICE must describe what actually happened to this file.
    if (scaled) photo.changes = '缩放至长边不超过 2000 px，转换为 WebP，未裁剪'
    // extractImages picks this URL up after landmarkNames is built and stores it under the
    // supplied file name, so the file, manifest entry and NOTICE line are produced once.
    rawAssets[`assets/landmarks/${file}`] = mimePrefix + converted.toString('base64')
    rawData.landmarks.photos[file.replace(/\.webp$/, '')] = {
      ...userAttribution, file: `assets/landmarks/${file}`, path: `assets/landmarks/${file}`,
      file_name: file, caption: photo.caption, alt: photo.alt, changes: photo.changes,
    }
    photo.file = `assets/landmarks/${file}`
    delete photo.__source
    delete photo.position
    delete photo.source
  }
}

const landmarkNames = new Map()
for (const [key, value] of Object.entries(rawAssets)) {
  if (key.startsWith('assets/landmarks/') && typeof value === 'string' && value.includes(';base64,')) landmarkNames.set(value, key)
}
if (!landmarkNames.size) throw new Error('No inline landmark photos found in TIANMU_OFFLINE_ASSETS')

await extractImages(atlas)
await extractImages(tianmu, landmarkNames)
// extractImages only reads the source HTML, so photos added from local files are stored here.
for (const [key, dataUrl] of Object.entries(rawAssets)) {
  if (!imageUrls.has(dataUrl)) {
    const converted = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
    const relative = key.replace(/^assets\//, 'tianmu/')
    await save(relative, converted)
    imageUrls.set(dataUrl, `/lessons/${relative}`)
    imageMetadata.push({ path: relative, landmark: key, original_sha256: createHash('sha256').update(converted).digest('hex'), bytes: converted.length })
  }
}

const data = rewrite(rawData)
const diagrams = rewrite(rawDiagrams)
const assets = rewrite(rawAssets)
await save('tianmu/data.json', JSON.stringify(data))
await save('tianmu/diagrams.json', JSON.stringify(diagrams))
await save('tianmu/assets.json', JSON.stringify(assets))

await importAtlas(atlas)

const styles = [...tianmu.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(match => match[1])
if (styles[0].trim() !== 'html,body{margin:0;padding:0}') throw new Error('Unexpected leading Tianmu style block')
await save('tianmu/study.css', styles.slice(1).join('\n').replace(/[ \t]+$/gm, ''))

let library = tianmuScripts.slice(1).join('\n;\n')
library = patch(
  library,
  "function driverTour(root,{key='tianmu-operation-tour-v8'}={})",
  "function driverTour(root,{key='tianmu-operation-tour-v8',embedded}={})",
  'distinguish the embedded course tour from the standalone tour',
)
library = patch(
  library,
  "const local=root.querySelector('.tm-local-lab');const rows=local?",
  "const local=!embedded&&root.querySelector('.tm-local-lab');const rows=local?",
  'keep the course tour on its main route on the local environment page',
)
library = patch(
  library,
  "['.tm-samples,.tm-digital-controls,.tm-lab-controls,.tm-picture-viewer','3. 操作图表与插图','点击海拔或季节突出相应图形；可放大图表、播放动画或调整插图视角。']",
  "['.tm-samples,.tm-digital-controls,.tm-lab-controls,.tm-picture-viewer,.tm-local-controls','3. 操作图表与插图','按资料类型选择研究样点、调整插图视角，或播放和拖动演示过程。']",
  'include the local environment controls in the course tour',
)
library = patch(
  library,
  'data-local-help>操作指引</button>',
  'data-local-help>场景操作指引</button>',
  'distinguish the scene guide from the course tour',
)
library = patch(library, '<span>READ & THINK</span>', '', 'remove the English reading notes label')
library = patch(
  library,
  "String(options.profileKey||'local')});requestAnimationFrame(()=>tour?.maybeStart());",
  "String(options.profileKey||'local'),embedded:options.embedded});requestAnimationFrame(()=>tour?.maybeStart());",
  'pass the embedding mode to the course tour',
)
library = patch(
  library,
  `<button type="button" class="tm-text-button" data-action="sources">参考文献 ↗</button>`,
  '',
  'remove the duplicate bibliography button beside chart focus',
)
library = patch(
  library,
  `['[data-action="sources"]','6. 查看参考文献'`,
  `['.tm-bibliography h3','6. 查看参考文献'`,
  'highlight the references at the end of the lesson',
)
library = patch(
  library,
  `['[data-action="sources"]','查看出处与原文','点击“出处与时间”可展开参考文献、资料时间和原文链接。每张图下方也保留了来源。']`,
  `['.tm-bibliography h3','查看参考文献','在页面末尾查看参考文献。']`,
  'point the fallback tour to the reference list',
)
library = patch(library, "case 'sources':case 'bibliography':", "case 'bibliography':", 'keep the bibliography toolbar action')
library = patch(
  library,
  '${global.TianmuAnnotations.html(bodyHTML(p))}',
  `\${p.page_id==='EX02'?\`<figure class="tm-figure">
    <a class="tm-image-button" href="\${esc(url('forest-succession.png'))}" target="_blank" rel="noopener" aria-label="查看群落演替示意图原图">
      <img src="\${esc(url('forest-succession.png'))}" alt="六幅示意图对照裸地、草本群落、灌丛、先锋林与稳定群落" width="1536" height="1024" loading="lazy">
    </a>
    <figcaption class="tm-figure-caption">群落演替示意。演替描述群落随时间发生的变化，海拔梯度反映不同地点之间的差异。</figcaption>
  </figure>\`:''}\${global.TianmuAnnotations.html(bodyHTML(p))}`,
  'place the supplied forest succession image before the EX02 reading',
)
// Keep original documents local; the lesson keeps citations and chart comparisons but not the reader.
library = patchPattern(
  library,
  /<div class="tm-original-reading">[\s\S]*?<\/div>/g,
  '',
  'drop original-reader links',
)
library = patch(
  library,
  'requestAnimationFrame(()=>tour?.maybeStart());',
  'requestAnimationFrame(()=>{if(options.autoTour!==false&&!signal.aborted)tour?.maybeStart()});',
  'allow the host to disable the automatic tour',
)
library = patch(
  library,
  'const visited=unique([...loaded.visited,...state.visited]);',
  'if(signal.aborted)return api;const visited=unique([...loaded.visited,...state.visited]);',
  'skip restored state after destroy',
)
library = patch(
  library,
  "await persist();post('tianmu:ready'",
  "if(signal.aborted)return api;await persist();post('tianmu:ready'",
  'skip ready persistence after destroy',
)
library = patch(
  library,
  "persist().then(stored=>{if(stored)announce(options.storageAdapter?'观察已保存。':'观察已记录在当前浏览器。')});q('[data-dialog=note]').close();render();break;}",
  "persist().then(stored=>{if(stored){q('[data-dialog=note]').close();render();announce(options.storageAdapter?'观察已保存。':'观察已记录在当前浏览器。')}});break;}",
  'keep the observation dialog open when persistence fails',
)
// The VE05 "群落外貌" line is hard-coded in the library, not read from data, so it is patched here.
library = patch(
  library,
  "'出现包括黄山松在内的针叶树，与落叶阔叶树共同分布。'",
  `'${rawData.vegetation.find(item => item.vegetation_id === 'course_upper_mixed').appearance}'`,
  'use the upper-belt community description from the vegetation data',
)
// The mountain sketch pins the six original stops by name and position; the new summit stop is added
// next to the 仙人顶 label so the numbered marker list keeps matching data.landmarks.cards.
library = patch(
  library,
  "['禅源寺','约325—350 m',26,84],['三里亭','约640 m',44,66],['七里亭','约960 m',57,45],['大树王','约1010 m',64,41],['开山老殿','约1020—1100 m',69,36],['古道柳杉','沿古道观察',35,76]]",
  "['禅源寺','约325—350 m',26,84],['三里亭','约640 m',44,66],['七里亭','约960 m',57,45],['大树王','约1010 m',64,41],['开山老殿','约1020—1100 m',69,36],['仙人顶','1506 m',93,13],['古道柳杉','沿古道观察',35,76]]",
  'add the summit stop to the mountain sketch',
)
await save('tianmu/study.js', studentTianmuScript(library))

const pageIndex = data.pages.map(page => ({
  id: page.page_id, title: page.title, group: data.ui_navigation.groups.find(group => group.page_ids.includes(page.page_id)).label,
}))
await writeFile(path.join(root, 'src/course/geography-pages.json'), JSON.stringify(pageIndex, null, 2) + '\n')

const landmarkPhotos = Object.entries(data.landmarks.photos).map(([id, photo]) => ({
  id,
  asset: photo.path,
  caption: photo.caption,
  author: photo.author,
  license: photo.license || null,
  source: photo.source || null,
  changes: photo.changes,
}))
const landmarkManifest = landmarkPhotos.map(photo => {
  const image = imageMetadata.find(item => item.landmark === photo.asset)
  if (!image) throw new Error(`Landmark photo not extracted: ${photo.asset}`)
  return { ...photo, path: image.path, bytes: image.bytes }
})

const manifest = {
  imported_on: '2026-11-05',
  sources: [
    atlasSource,
    { file: path.basename(tianmuPath), sha256: createHash('sha256').update(tianmu).digest('hex') },
  ],
  tianmu_version: data.version,
  pages: data.pages.length,
  datasets: data.datasets.length,
  charts: data.charts.length,
  images: imageMetadata,
  landmarks: { cards: data.landmarks.cards.map(card => ({ id: card.id, title: card.title, photos: card.photos.map(photo => photo.file) })), photos: landmarkManifest },
  original_readers_included: false,
  changes: [
    'Extract inline images as deduplicated WebP files without cropping or resizing.',
    'Store landmark-card photos under tianmu/landmarks/ with their supplied file names so cards can be replaced or added.',
    'Show the climate query only in climate modes so route controls remain clickable.',
    'Fit the globe to narrow workspace widths without clipping either side.',
    'Load Tianmu through its existing mount/destroy API and scoped CSS.',
    'Allow the host to disable the automatic operation tour.',
    'Skip asynchronous state rendering when the mounted lesson has been destroyed.',
    'Keep the observation editor open if browser persistence fails.',
    'Retain citations and source figures; exclude full original-document readers.',
  ],
}
await save('sources.json', JSON.stringify(manifest, null, 2) + '\n')

const landmarkLines = landmarkManifest.map(photo => {
  const credit = [photo.author, photo.license].filter(Boolean).join(' · ')
  const source = photo.source ? `；${photo.source}` : ''
  return `- \`${photo.path}\`（${photo.caption}）：${credit || '来源未注明'}${source}。修改：${photo.changes}。`
})
await save('NOTICE.md', `# Geography lesson sources

Imported on 2026-11-05 from the two HTML lessons supplied by the project team.
Source hashes and transformations are recorded in sources.json.

The vegetation atlas includes Three.js r160, copyright Three.js Authors, MIT.
The Tianmu lesson includes Driver.js, copyright Kamran Ahmed, MIT.
The bundled Three.js notice is retained. Both license texts are in LICENSES.txt.
Teaching images, AI illustrations, figures and dataset citations retain the
provenance supplied in the lessons; importing them does not establish independent
scientific verification or grant a new license. Confirm teaching media rights
before public deployment. Original reference-document readers are excluded.
The optional NASA POWER query and external vegetation reference map require a
network connection; the core lessons use local files.

## 星球植被图鉴

- 地球影像采用 NASA Blue Marble 衍生素材，植物插画采用所提供案例中的原创 AI 素材。
- 植被知识卡片据[维基百科《植被》](https://zh.wikipedia.org/wiki/植被)相关章节重新整理、简化，并增加课堂探究问题，沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。
- 生态区地图采用 RESOLVE Ecoregions 2017 / Dinerstein 等的数据，边界已简化，许可为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

## 森林样方调查

植物照片的作者、许可和来源见 [photos.json](forest-quadrat/assets/photos.json)，各物种形态资料来源见 [atlas.json](forest-quadrat/assets/atlas.json)。部分照片限非商业使用。课程资料库提供“下载素材清单”。

## 古道地点卡照片

以下照片随课程的古道地点卡发布，作者与许可见以下清单及[地点卡数据](tianmu/data.json)。通用林木与林道照片只作沿线环境观察，不作为大树王、三里亭或开山老殿的单株或定位证据；用户采集照片不另行授予第三方许可。

${landmarkLines.join('\n')}

${data.landmarks.source_notes.map(note => `- ${note}`).join('\n')}
`)

console.log(JSON.stringify({
  version: data.version,
  pages: data.pages.length,
  datasets: data.datasets.length,
  charts: data.charts.length,
  images: imageMetadata.length,
  image_bytes: imageMetadata.reduce((sum, image) => sum + image.bytes, 0),
  landmark_cards: data.landmarks.cards.length,
  landmark_photos: landmarkManifest.length,
}, null, 2))
