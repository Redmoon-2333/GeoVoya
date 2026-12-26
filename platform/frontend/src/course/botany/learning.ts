import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { courseUser } from '../../account'
import { serverRequest } from '../../api'
import { demoMode } from '../../demo'
import { localState } from '../../localState'
import { methodProgress } from '../../modules'
import { answerHistory, recordAnswer } from '../../companion'
import { downloadText } from '../../curriculum'
import { byId, core, methods, tasks } from '../methods'
import { describe, emptyResponse, type Response, type Task } from './model'

export interface StepLog {
  run_id: string
  task_id: string
  plant_id: string
  question_id: string
  accessed_hotspots: string[]
  selected_evidence: string[]
  first_attempt_correct: boolean
  attempts: number
  hints_used: number
  final_correct: boolean
  completed: boolean
  duration: number
  achievement_id: string[]
}
interface PageRecord {
  visited: string[]
  draft: Response
  elapsed: number
  log?: StepLog
  submitted?: string
  pending?: boolean
}
interface Book { run: string; pages: Record<string, PageRecord> }
export const logKey = 'plant-steps-v1'
const newRun = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('')
const book = localState<Book>(logKey, { run:newRun(), pages:{} })
if (!book.value || typeof book.value.run !== 'string' || !/^[a-f0-9]{32}$/.test(book.value.run)
  || !book.value.pages || typeof book.value.pages !== 'object' || Array.isArray(book.value.pages)) {
  book.value = { run:newRun(), pages:{} }
}

export const pageKey = (task: Task, index: number) => task.id + '-' + (index + 1)
function page(task: Task, index: number) {
  const key = pageKey(task,index)
  const entry = book.value.pages[key]
  if (!entry || !Array.isArray(entry.visited) || !Array.isArray(entry.draft?.choice)
    || !Array.isArray(entry.draft.evidence) || !Array.isArray(entry.draft.marks) || !entry.draft.pairs) {
    book.value.pages[key] = { visited:[], draft:emptyResponse(), elapsed:0 }
  }
  return book.value.pages[key]!
}
export function stagePassed(task: Task, i: number) {
  return book.value.pages[pageKey(task,i)]?.log?.final_correct === true
}
export function progressOf(task: Task) {
  const next = task.steps.findIndex((_,i) => !stagePassed(task,i))
  return next < 0 ? task.steps.length : next
}
export function observationsOf(task: Task) {
  return [...new Set(task.steps.flatMap((_,i) => book.value.pages[pageKey(task,i)]?.visited || []))]
}
export function restartLast(taskId: string) {
  // 保留之前环节的课堂记录。复习最后一题使用新轮次，不能改写上次的首次结果。
  return JSON.stringify({ run:newRun(), pages:Object.fromEntries(
    Object.entries(book.value.pages).filter(([id]) => !id.startsWith(taskId+'-')),
  ) })
}
const badgeRules: [string, string, string, number, (task: Task) => boolean][] = [
  ['observer','形态观察者','完成四项「望」任务',4,t => t.module === '望'],
  ['compare','植物辨析师','完成三组不同的形态比较',3,t => !!t.comparison],
  ['verify','证据核验师','完成资料核验和证据补充',2,t => t.module === '问'],
  ['explorer','天目植物探索家','完成十种未知植物的识别挑战',10,t => t.module === '识'],
]
export const badges = computed(() => {
  const finished = tasks.filter(t => stagePassed(t,t.steps.length-1))
  return badgeRules.map(([id,name,description,goal,accept]) => {
    const count = Math.min(goal, new Set(finished.filter(accept).map(t => id==='explorer' ? t.plant : t.id)).size)
    return { id,name,description,goal,count,earned:count === goal }
  })
})

const synchronizing = ref(false)
export const waiting = computed(() => !demoMode && Object.values(book.value.pages).some(v => v?.pending))
// 每一环节只需送出最新快照。首次结果保存在快照中，断线重试不再计次。
export async function syncSteps() {
  if (demoMode || synchronizing.value || !courseUser.value) return
  synchronizing.value = true
  const owner = courseUser.value.id
  try {
    while (owner === courseUser.value?.id) {
      const item = Object.values(book.value.pages).find(v => v?.pending && v.log)
      if (!item?.log) break
      const snapshot = item.log
      await serverRequest('/plant-steps', { method:'PUT', headers:{ 'X-Learner':owner }, body:JSON.stringify(snapshot) })
      if (item.log === snapshot) item.pending = false
    }
  } catch { /* 网络恢复或重新进入活动时重试，保留本地记录。 */ }
  finally { synchronizing.value = false }
}

function serialize(answer: Response) {
  return [
    ...answer.choice.map(id => 'choice:'+id), ...answer.evidence.map(id => 'evidence:'+id),
    ...Object.entries(answer.pairs).map(([id,to]) => 'pair:'+id+':'+to),
    ...answer.marks.map(id => 'mark:'+id),
  ]
}
export function useLog(task: Ref<Task>, step: Ref<number>, active: Ref<boolean>) {
  const entry = computed(() => page(task.value,step.value))
  const log = computed(() => entry.value.log)
  const visited = computed(() => entry.value.visited)
  const draft = computed(() => entry.value.draft)
  const passed = computed(() => log.value?.final_correct === true)
  let since = 0
  function stop() {
    if (since) entry.value.elapsed += Math.max(0,performance.now()-since)
    since = 0
  }
  function resume() {
    if (!since && !document.hidden && active.value && !passed.value) since = performance.now()
  }
  function visibility() { if (document.hidden) stop(); else resume() }
  watch([entry,active], ([current,shown],[old]) => {
    if (since) old.elapsed += Math.max(0,performance.now()-since)
    since = 0
    if (shown && !document.hidden && !current.log?.final_correct) since = performance.now()
  },{ flush:'sync' })
  onMounted(() => {
    resume()
    void syncSteps()
    window.addEventListener('online',syncSteps)
    window.addEventListener('pagehide',stop)
    document.addEventListener('visibilitychange',visibility)
  })
  onBeforeUnmount(() => {
    stop()
    window.removeEventListener('online',syncSteps)
    window.removeEventListener('pagehide',stop)
    document.removeEventListener('visibilitychange',visibility)
  })
  function visit(id: string) {
    if (!passed.value && !visited.value.includes(id)) visited.value.push(id)
  }
  function submit(success: boolean) {
    if (passed.value) return
    const item = task.value
    const index = step.value
    const question = pageKey(item,index)
    const saved = log.value
    const attempts = (saved?.attempts ?? 0)+1
    const completed = success && index === item.steps.length - 1
    const previous = badges.value.filter(b => b.earned).map(b => b.id)
    stop()
    const result: StepLog = {
      run_id:book.value.run, task_id:item.id, plant_id:item.plant, question_id:question,
      accessed_hotspots:observationsOf(item), selected_evidence:serialize(draft.value),
      first_attempt_correct:saved?.first_attempt_correct ?? success, attempts,
      hints_used:Math.min(3,success ? attempts-1 : attempts), final_correct:success,
      completed, duration:Math.round(entry.value.elapsed / 1000), achievement_id:[],
    }
    entry.value.submitted = describe(item.steps[index]!,draft.value)
    entry.value.log = result
    entry.value.log.achievement_id = badges.value.filter(b => b.earned && !previous.includes(b.id)).map(b => b.id)
    if (!demoMode) entry.value.pending = true
    const progress = methodProgress.value
    progress.attempt_count[item.id] = (progress.attempt_count[item.id] || 0)+1
    if (completed && !progress.completed_question_ids.includes(item.id)) progress.completed_question_ids.push(item.id)
    const attempt = { question_id:question, answer:result.selected_evidence, correct:success,
      attempted_at:new Date().toISOString(), version:methods.version }
    recordAnswer(attempt)
    void syncSteps()
    if (!success) resume()
  }
  return { log, passed, draft, visited, submit, visit }
}

export function exportStudy() {
  const done = (items:Task[]) => items.filter(t=>stagePassed(t,t.steps.length-1)).length
  const history = answerHistory.value.flatMap(item => {
    const [taskId,index] = item.question_id.split('-')
    const t = byId.get(taskId || '')
    const step = t?.steps[Number(index)-1]
    const when = item.attempted_at.replace('T',' ').replace(/\.\d+Z$/,' UTC')
    const label = item.correct ? '通过' : '需调整'
    if (!step || !Array.isArray(item.answer)) return ['- '+when+'　旧版 '+item.question_id+'　'+label]
    const answer = emptyResponse()
    for (const field of item.answer) {
      if (typeof field!=='string') continue
      const [kind,id,target] = field.split(':')
      if (!id) continue
      if (kind==='choice') answer.choice.push(id)
      if (kind==='evidence') answer.evidence.push(id)
      if (kind==='mark') answer.marks.push(id)
      if (kind==='pair' && target) answer.pairs[id]=target
    }
    return ['- '+when+'　'+item.question_id+'　'+label+'　'+(describe(step,answer)||'观察材料')]
  })
  const lines = tasks.flatMap(t => {
    const result = ['','## '+t.module+' · '+t.title]
    t.steps.forEach((step,i) => {
      const entry = book.value.pages[pageKey(t,i)]
      const r = entry?.log
      if (!r) { result.push('- '+step.prompt+'　尚未提交'); return }
      const seen = t.steps.flatMap(s => s.observations || []).filter(p => r.accessed_hotspots.includes(p.asset))
      const visible = seen.map(p=>p.label).join('、')
      result.push('- '+r.question_id+' '+step.prompt, '  - 首次'+(r.first_attempt_correct?'正确':'需调整')+'，'+
        (r.final_correct?'已通过':'继续观察')+'，作答 '+r.attempts+' 次，提示 '+r.hints_used+' 级，用时 '+r.duration+' 秒。',
        '  - '+(entry.submitted || visible || '观察记录已保存'))
      if (visible && entry.submitted) result.push('  - 已查看　'+visible)
      if (entry.pending) result.push('  - 本次记录等待同步')
      if (r.final_correct) result.push('  - '+step.lesson)
    })
    return result
  })
  downloadText('望闻问切-学习记录.md', [
    '# 望闻问切学习记录',
    '本轮已完成入门任务 '+done(core)+' / '+core.length+'，识别挑战 '+done(tasks.slice(core.length))+' / '+(tasks.length-core.length)+'。',
    '仅统计本轮实际作答的环节。原版保留的进度和复习入口不计入本轮成绩。',
    ...badges.value.map(b => '- '+b.name+' '+b.count+'/'+b.goal),
    ...lines, '', '## 本机最近的作答记录', ...history,
  ].join('\n'))
}
