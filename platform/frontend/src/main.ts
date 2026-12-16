import { courseUser } from './account'

window.geovoyaAccountReady.then(user => {
  if (!user) {
    const next = location.pathname + location.search + location.hash
    location.replace('/login?next=' + encodeURIComponent(next))
    return
  }
  courseUser.value = user
  return import('./mount')
})
