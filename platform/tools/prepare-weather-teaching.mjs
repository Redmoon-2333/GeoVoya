// Regenerate the public teaching aggregates from the private geography handoff.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = process.argv[2]
if (!source) throw new Error('Pass the private mountain_v43_preview.html source file.')
const html = readFileSync(resolve(source), 'utf8')
const match = html.match(/\bconst DATA\s*=\s*(\{[^;]+\});/)
if (!match) throw new Error('The handoff contains no supported observation series.')
const raw = JSON.parse(match[1])
const start = Date.UTC(2026, 7, 21)
const sites = [300, 600, 900, 1200, 1500]
const days = 96, perDay = 48, perBin = 6
const round = (n, digits) => Number(n.toFixed(digits))
const average = values => values.reduce((sum, value) => sum + value, 0) / values.length
const isoDate = d => new Date(start + d * 86400000).toISOString().slice(0, 10)
const measurements = (rows, fields, digits) => Array.from({ length: fields },
  (_, i) => round(average(rows.map(row => row[i])), digits))
function dayBins(rows) {
  return Array.from({ length: perDay / perBin }, (_, i) => rows.slice(i * perBin, (i + 1) * perBin))
}

const stations = {}
const records = {}
function consider(key, value, day, height) {
  if (!records[key] || value > records[key].value) records[key] = {value, day, height}
}
for (const height of sites) {
  const rows = raw[height]
  if (rows?.length !== days * perDay || !rows.every(row =>
    Array.isArray(row) && row.length === 5 && row.every(Number.isFinite))) {
    throw new Error('Incomplete five-metric observation series at ' + height + ' m.')
  }
  const daily = [], groups = new Map()
  for (let day = 0; day < days; day++) {
    const entries = rows.slice(day * perDay, (day + 1) * perDay)
    daily.push(measurements(entries, 5, 2))
    const month = isoDate(day).slice(0, 7)
    if (!groups.has(month)) groups.set(month, Array.from({length: 8}, () => []))
    dayBins(entries).forEach((bin, index) => groups.get(month)[index].push(...bin))
    const temperatures = entries.map(row => row[0])
    const minimum = Math.min(...temperatures)
    consider('range', Math.max(...temperatures) - minimum, day, height)
    consider('humid', entries.filter(row => row[1] >= 95).length, day, height)
    consider('cold', -minimum, day, height)
  }
  const profiles = Object.fromEntries([...groups].map(([month, bins]) =>
    [month, bins.map(bin => measurements(bin, 2, 1))]))
  const dailyTemperatures = Array.from({length: days}, (_, d) => average(rows.slice(d * perDay, (d + 1) * perDay).map(r => r[0])))
  stations[height] = {
    daily, profiles,
    temperature: round(average(dailyTemperatures), 2),
    minimum: round(Math.min(...rows.map(r => r[0])), 2),
    gdd10: round(dailyTemperatures.reduce((sum, t) => sum + Math.max(0, t - 10), 0), 2),
    humidity: round(average(rows.map(row => row[1])), 2),
    coldHours: Array.from({length: 21}, (_, i) => rows.filter(row => row[0] < i - 5).length / 2)
  }
}
const presets = Object.fromEntries(Object.entries(records).map(([key, {day, height}]) => {
  const date = isoDate(day)
  for (const h of sites) {
    const entries = raw[h].slice(day * perDay, (day + 1) * perDay)
    stations[h].profiles[date] = dayBins(entries).map(bin => measurements(bin, 2, 1))
  }
  return [key, { date, height }]
}))
const output = fileURLToPath(new URL('../frontend/public/lessons/mountain-weather/teaching-data.js', import.meta.url))
writeFileSync(output, 'const weatherTeaching = ' + JSON.stringify({stations, presets}) + ';\n')
console.log('Generated five stations of daily means, three-hour profiles and threshold durations.')
