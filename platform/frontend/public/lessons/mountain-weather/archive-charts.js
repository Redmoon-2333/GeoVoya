// Each selectable day is represented by its rounded daily mean.
$('labSites').innerHTML = H.map(h => '<label><input type="checkbox" value="' + h + '" checked> ' + h + ' m</label>').join('')
function lab() {
  const first = dayIndex($('labStart').value), last = dayIndex($('labEnd').value)
  const metric = Number($('labMetric').value)
  const heights = Array.from($('labSites').querySelectorAll('input:checked'), input => Number(input.value))
  if (!valid(first) || !valid(last) || first > last || !heights.length) {
    $('labChart').replaceChildren()
    $('labMessage').textContent = '请选择有效日期及至少一个站点。'
    return
  }
  const series = heights.map(height => ({
    n: height + ' m', c: C[H.indexOf(height)],
    v: weatherTeaching.stations[height].daily.slice(first, last + 1).map(measures => measures[metric])
  }))
  const count = last - first + 1
  const unit = ['℃', '%', 'kPa', 'kPa', '℃'][metric]
  if ($('labMode').value === 'daily') {
    chart('labChart', series, Array.from({length: count}, (_, i) => date(first + i).slice(5)), unit)
  } else {
    chart('labChart', [{n: '时段均值', v: series.map(s => mean(s.v)), c: '#6b9676'}], heights.map(h => h + ' m'), unit)
  }
  $('labMessage').textContent = $('labMetric').selectedOptions[0].text + ' · ' + count + ' 天 · ' + heights.length + ' 站。每日均值由 48 次观测汇总，保留两位小数。'
}
for (const id of ['labStart', 'labEnd', 'labMetric', 'labMode', 'labSites']) $(id).onchange = lab
lab()
