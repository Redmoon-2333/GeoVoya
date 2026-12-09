import { courseUser } from './account'

window.geovoyaAccountReady.then(user => {
  courseUser.value = user
  return import('./mount')
})
