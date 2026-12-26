import { courseUser, recordKey } from '../account'
import { methodProgress } from '../modules'
import { answerHistory } from '../companion'
import { methods } from './methods'
import { logKey, restartLast } from './botany/learning'
import { resetPlantCollection } from './plantBook'

export type StudyReset = 'last-question' | 'methods' | 'all'
type Change = { storage: Storage; key: string; value: string | null }
const signal = 'geovoya:study-reset'
const preferences = ['geovoya:xiaomu-speech', 'geovoya:guide-ai-active', signal]

function studyKeys(storage: Storage, prefix: string) {
  return Object.keys(storage).filter(key => key.startsWith(prefix) && !preferences.includes(key.slice(prefix.length)))
}
function updateStorage({ storage, key, value }: Change) {
  if (value === null) storage.removeItem(key)
  else storage.setItem(key, value)
}

// Each open tab owns its own sessionStorage and in-memory copies of course progress.
window.addEventListener('storage', event => {
  if (!courseUser.value || !event.newValue || event.key !== recordKey(signal)) return
  if (event.newValue === 'all') {
    for (const key of studyKeys(sessionStorage, recordKey(''))) sessionStorage.removeItem(key)
  }
  location.reload()
})

export async function resetStudy(mode: StudyReset) {
  const id = courseUser.value?.id
  const prefix = recordKey('')
  if (!id || prefix !== 'geovoya:student:' + id + ':') throw new Error('请重新登录后再试。')

  const changes: Change[] = []
  const route = methods.default_route
  const destination = new URL('/', location.origin)
  const demo = new URL(location.href).searchParams.get('demo')
  if (demo !== null) destination.searchParams.set('demo', demo)
  if (mode === 'all') {
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of studyKeys(storage, prefix)) changes.push({ storage, key, value: null })
    }
    destination.hash = 'story-departure'
  } else {
    const last = route[route.length - 1]!
    let progress = null
    let history = null
    if (mode === 'last-question') {
      const previous = methodProgress.value
      const attempts = { ...previous.attempt_count }
      delete attempts[last]
      delete attempts.C2
      progress = JSON.stringify({
        ...previous,
        completed_question_ids: [...new Set([...previous.completed_question_ids.filter(id => id !== last && id !== "C2"), ...route.slice(0, -1)])],
        attempt_count: attempts,
      })
      history = JSON.stringify(answerHistory.value.filter(answer => answer.question_id !== last && !answer.question_id.startsWith(last+"-") && answer.question_id !== "C2"))
    }
    changes.push({ storage:localStorage, key:recordKey('geovoya:'+logKey),
      value:mode === 'last-question' ? restartLast(last) : null })
    changes.push({ storage: localStorage, key: recordKey('geovoya:methods-v3'), value: progress })
    changes.push({ storage: localStorage, key: recordKey('geovoya:answer-history-v1'), value: history })
    destination.searchParams.set('study', 'methods')
    destination.searchParams.set('question', mode === 'methods' ? route[0]! : last)
    destination.hash = 'activity-methods'
  }

  // Restore browser records if a write or the notebook transaction fails midway.
  const previous: Change[] = []
  try {
    for (const change of changes) {
      const value = change.storage.getItem(change.key)
      updateStorage(change)
      previous.push({ ...change, value })
    }
    await resetPlantCollection(mode === 'all')
  } catch (error) {
    for (const change of previous.reverse()) updateStorage(change)
    throw error
  }
  try {
    localStorage.setItem(recordKey(signal), mode)
    localStorage.removeItem(recordKey(signal))
  } catch { /* The reset is committed even if another tab cannot be notified. */ }
  window.history.replaceState(null, '', destination)
  window.location.reload()
}
