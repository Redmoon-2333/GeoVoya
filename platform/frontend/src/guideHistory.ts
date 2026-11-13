import { computed } from 'vue'
import { demoMode } from './demo'
import { localState } from './localState'

export interface GuideTurn {
  id: string
  question: string
  answer: string
  created_at: string
  answered_at?: string
  task_title: string
  task_label: string
  path: string
  question_id: string | null
  status: 'pending' | 'complete' | 'error'
  error?: string
  mode?: string
  sources: string[]
}
export const guideTurns = localState<GuideTurn[]>(`guide-conversations:${demoMode ? 'demo' : 'service'}:v1`, [])
if (!Array.isArray(guideTurns.value)) guideTurns.value = []
else if (guideTurns.value.some(turn => !turn || typeof turn.id !== 'string' || typeof turn.question !== 'string' || typeof turn.answer !== 'string' || typeof turn.created_at !== 'string' || typeof turn.task_title !== 'string' || typeof turn.task_label !== 'string' || typeof turn.path !== 'string' || (!!turn.path && !/^\/(?!\/)/.test(turn.path)) || !Array.isArray(turn.sources) || !['complete', 'error'].includes(turn.status))) {
  guideTurns.value = guideTurns.value.filter(turn => turn && typeof turn.id === 'string' && typeof turn.question === 'string' && typeof turn.answer === 'string')
    .map(turn => ({ ...turn, created_at: typeof turn.created_at === 'string' ? turn.created_at : '', task_title: typeof turn.task_title === 'string' ? turn.task_title : '研学课程', task_label: typeof turn.task_label === 'string' ? turn.task_label : '', path: typeof turn.path === 'string' && /^\/(?!\/)/.test(turn.path) ? turn.path : '', sources: Array.isArray(turn.sources) ? turn.sources.filter(source => typeof source === 'string') : [], status: turn.status === 'complete' ? 'complete' : 'error', error: turn.status === 'pending' ? '这次提问尚未收到回复，可以重新提问。' : turn.error }))
}
export function formatGuideTime(value: string) {
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '时间未记录'
}
export function beginGuideTurn(values: Pick<GuideTurn, 'question' | 'task_title' | 'task_label' | 'path' | 'question_id'>) {
  const turn: GuideTurn = { ...values, id: crypto.randomUUID(), created_at: new Date().toISOString(), answer: '', sources: [], status: 'pending' }
  guideTurns.value.push(turn)
  return turn.id
}
export function completeGuideTurn(id: string, reply: { answer: string; sources: string[] }, mode: string) {
  const turn = guideTurns.value.find(turn => turn.id === id)
  if (turn) Object.assign(turn, { answer: reply.answer, sources: reply.sources || [], mode, status: 'complete', answered_at: new Date().toISOString() })
}
export function failGuideTurn(id: string, error: string) {
  const turn = guideTurns.value.find(turn => turn.id === id)
  if (turn) Object.assign(turn, { status: 'error', error })
}
export const guideMessages = computed(() => guideTurns.value.slice(-30).flatMap(turn => [
  { id: `${turn.id}:student`, role: 'student' as const, text: turn.question, sources: [] as string[], mode: undefined as string | undefined },
  ...(turn.status === 'complete' ? [{ id: `${turn.id}:guide`, role: 'guide' as const, text: turn.answer, sources: turn.sources, mode: turn.mode }] : []),
]))
export function exportGuideHistory() {
  return '# 与小目的对话记录\n\n' + guideTurns.value.map(turn => {
    const time = formatGuideTime(turn.created_at)
    return `## ${time} · ${turn.task_title}${turn.task_label ? ` · ${turn.task_label}` : ''}\n\n### 我的提问\n\n${turn.question}\n\n### 小目的回复\n\n${turn.status === 'complete' ? turn.answer : turn.error || '尚未收到回复'}${turn.sources?.length ? `\n\n依据：${turn.sources.join('；')}` : ''}\n`
  }).join('\n')
}
