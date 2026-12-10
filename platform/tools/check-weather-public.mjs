import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const lessonPath = 'lessons/mountain-weather/'
const lessonFiles = new Set(['index.html', 'teaching-data.js', 'day-profiles.js', 'archive-charts.js',
  'station-comparison.js', 'station-comparison.css', 'typography.css', 'volume-collection.js'])
const privateFilename = /^(?:clean_data|qc_summary|(?:thermal|moisture|hydrothermal)_[\w-]+)\.(?:csv|zip|xlsx?)$/i
const rawMarkers = [
  /["']300["']\s*:\s*\[\s*\[\s*24\.6623/,
  /station_id,elevation_m,time_CST,source/i,
  /(?:77u\/)?c3RhdGlvbl9pZCxlbGV2YXRpb25fbSx0aW1lX0NTVA/,
  /clean_data\.csv|thermal_monthly\.csv/i,
]

export function checkWeatherPublic(root) {
  let lessonFound = false
  function walk(directory) {
    for (const entry of readdirSync(directory, {withFileTypes: true})) {
      const file = join(directory, entry.name)
      const name = relative(root, file).replaceAll('\\', '/')
      if (entry.isDirectory()) { walk(file); continue }
      const lesson = name.startsWith(lessonPath) ? name.slice(lessonPath.length) : ''
      if (privateFilename.test(entry.name)) throw new Error('Private research file in public assets: ' + name)
      if (lesson) {
        const artwork = /^(?:assets\/[\w-]+\.(?:jpg|webp)|research\/Fig[1-8]\.png)$/.test(lesson)
        if (!entry.isFile() || (!lessonFiles.has(lesson) && !artwork)) throw new Error('Unreviewed weather asset: ' + name)
        if (lesson === 'teaching-data.js') lessonFound = true
      }
      if (!/\.(?:html?|js|mjs|json|css|csv|txt)$/i.test(name)) continue
      const content = readFileSync(file, 'utf8')
      if (rawMarkers.some(marker => marker.test(content)) ||
          (lesson && /;base64,|\bDATA\s*\[|\bconst\s+DATA\s*=/.test(content))) {
        throw new Error('Raw weather observations or embedded attachments in ' + name)
      }
    }
  }
  walk(root)
  if (!lessonFound) throw new Error('Missing weather teaching aggregates in ' + root)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  checkWeatherPublic(resolve(process.argv[2] || 'public'))
  console.log('Weather teaching assets checked.')
}
