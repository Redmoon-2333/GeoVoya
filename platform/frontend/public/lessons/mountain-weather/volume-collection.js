const publicVolumeIds = ['charts', 'figures', 'notes']
const pocketPage = new URLSearchParams(location.search).get('backpackVolume')
const pocketIndex = publicVolumeIds.indexOf(pocketPage)
// Show the original interactive article inside the field bag without moving the course.
if (window.parent !== window && pocketIndex !== -1) {
  document.documentElement.classList.add('pocket-reader')
  const panel = document.getElementById('volume' + pocketIndex)
  panel.dataset.pocketPage = pocketPage
  panel.hidden = false
  if (pocketPage === 'figures') {
    for (const link of panel.querySelectorAll('#figures a')) {
      const figure = link.querySelector('img')
      const zoom = document.createElement('button')
      zoom.type = 'button'
      const caption = document.createElement('span')
      zoom.append(figure, caption)
      zoom.setAttribute('aria-expanded', 'false')
      caption.textContent = '展开' + figure.alt
      zoom.addEventListener('click', () => {
        const expand = zoom.getAttribute('aria-expanded') === 'false'
        zoom.setAttribute('aria-expanded', String(expand))
        caption.textContent = (expand ? '收起' : '展开') + figure.alt
      })
      link.replaceWith(zoom)
    }
  }
}

// Store only an explicitly collected public volume, including in the standalone lesson.
window.geovoyaAccountReady.then(user => {
  if (!user || document.documentElement.classList.contains('pocket-reader')) return
  const prefix = window.geovoyaRecordKey('geovoya:weather-volumes:')
  const controls = publicVolumeIds.map((id, index) => {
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
