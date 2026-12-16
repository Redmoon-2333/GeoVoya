// The month profiles pool the observed days by three-hour interval. Selected
// example dates average the six half-hour readings in each interval.
const monthLabels = {
  '2026-08': '8 月（21–31 日）', '2026-09': '9 月', '2026-10': '10 月', '2026-11': '11 月（1–24 日）'
}
const recordLabels = {range: '最大日温差', humid: '高湿记录最多', cold: '最低气温'}
for (const height of H) {
  $('daySite').add(new Option(height + ' m', height))
  $('coldSite').add(new Option(height + ' m', height))
}
for (const [month, label] of Object.entries(monthLabels)) {
  $('dayPeriod').add(new Option(label + ' · 典型日', month))
}
for (const [key, record] of Object.entries(weatherTeaching.presets)) {
  const option = new Option(recordLabels[key] + ' · ' + record.date + ' · ' + record.height + ' m', record.date)
  option.dataset.height = record.height
  $('dayPeriod').add(option)
}
const dayLabels = Array.from({length: 8}, (_, i) => String(i * 3).padStart(2, '0') + ':00')
function drawDay() {
  const height = Number($('daySite').value), bin = Number($('hour').value)
  const metric = Number($('dayMetric').value)
  const profile = weatherTeaching.stations[height].profiles[$('dayPeriod').value]
  const [temperature, humidity] = profile[bin]
  const interval = dayLabels[bin] + '–' + (dayLabels[bin + 1] || '24:00')
  $('dayRead').innerHTML = height + ' m · ' + interval + '<br><b>' + fmt(temperature, 1) + '℃</b>　' + fmt(humidity, 1) + '% RH'
  $('hour').setAttribute('aria-valuetext', interval)
  const isNight = bin < 2 || bin === 7
  $('dayScene').style.background = isNight ? '#344c5b' : (bin === 2 || bin === 6) ? '#e5c9a3' : '#d7e4df'
  $('dayScene').firstElementChild.style.filter = isNight ? 'brightness(.45) saturate(.7)' : 'none'
  chart('dayChart', [{n: metric ? '相对湿度' : '气温', v: profile.map(row => row[metric]), c: metric ? '#8dcbd9' : '#edc77d'}],
    dayLabels, metric ? '%' : '℃', {cursor: bin})
}
$('dayPeriod').onchange = () => {
  const height = $('dayPeriod').selectedOptions[0].dataset.height
  if (height) $('daySite').value = height
  drawDay()
}
for (const id of ['daySite', 'hour', 'dayMetric']) $(id).oninput = drawDay
let dayTimer
function stopDay() {
  clearInterval(dayTimer)
  dayTimer = undefined
  $('play').textContent = '播放一天'
}
$('play').onclick = () => {
  if (dayTimer) return stopDay()
  $('hour').value = '0'
  drawDay()
  $('play').textContent = '暂停'
  dayTimer = setInterval(() => {
    if (Number($('hour').value) >= 7) return stopDay()
    $('hour').stepUp()
    drawDay()
  }, 850)
}
drawDay()
