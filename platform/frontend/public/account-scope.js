/* Establish the record partition before any course store reads the browser's previous records. */
(() => {
  const signalKey = 'geovoya:account-change'
  let user = null
  window.geovoyaRecordKey = key => user ? 'geovoya:student:' + user.id + ':' + key : key
  window.geovoyaAccountChanged = () => {
    try { localStorage.setItem(signalKey, crypto.randomUUID()) } catch { /* Other windows can still refresh. */ }
    location.reload()
  }
  window.addEventListener('storage', event => { if (event.key === signalKey) location.reload() })
  const currentSession = async () => {
    try {
      if (parent !== window && parent.location.origin === location.origin && parent.geovoyaAccountReady) {
        return await parent.geovoyaAccountReady
      }
      const response = await fetch('/api/v1/auth/session', {
        credentials:'same-origin', cache:'no-store', headers:{Accept:'application/json'}, signal:AbortSignal.timeout(3500),
      })
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null
      const data = await response.json()
      return data.user && /^[0-9a-f]{32}$/.test(data.user.id) && typeof data.user.username === 'string' ? data.user : null
    } catch { return null }
  }
  window.geovoyaAccountReady = currentSession().then(identity => { user = identity; return identity })
  window.addEventListener('pagehide', event => {
    if (event.persisted) document.documentElement.style.visibility = 'hidden'
  })
  window.addEventListener('pageshow', async event => {
    if (!event.persisted) return
    const identity = await currentSession()
    if (!identity || identity.id !== user?.id) location.reload()
    else document.documentElement.style.visibility = ''
  })
})()
