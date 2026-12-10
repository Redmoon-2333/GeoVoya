// Store only an explicitly collected public volume, including in the standalone lesson.
window.geovoyaAccountReady.then(user => {
  if (!user) return
  const ids = ['charts', 'figures', 'notes']
  const prefix = window.geovoyaRecordKey('geovoya:weather-volumes:')
  const controls = ids.map((id, index) => {
    const panel = document.getElementById('volume' + index)
    const receipt = prefix + id
    panel.dataset.weatherVolume = id
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'collect-weather-volume'
    const status = document.createElement('span')
    status.setAttribute('role', 'status')
    const controls = document.createElement('div')
    controls.className = 'volume-collection'
    controls.append(button, status)
    panel.querySelector('.volume-heading').after(controls)
    function refresh() {
      let received = false
      try { received = localStorage.getItem(receipt) === '1' } catch { /* Saving can be retried. */ }
      button.disabled = received
      button.textContent = received ? '已收入研学背包' : '收入研学背包'
    }
    button.addEventListener('click', () => {
      try {
        localStorage.setItem(receipt, '1')
        refresh()
        status.textContent = '可从顶部的研学背包重读此卷。'
      } catch { status.textContent = '浏览器未能保存，请重试。' }
    })
    refresh()
    return {receipt, refresh}
  })
  window.addEventListener('storage', event => {
    for (const control of controls) if (event.key === null || event.key === control.receipt) control.refresh()
  })
  window.addEventListener('pageshow', () => controls.forEach(control => control.refresh()))
})
