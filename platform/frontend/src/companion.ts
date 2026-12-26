import { onBeforeUnmount, ref, shallowReactive, shallowRef } from 'vue'
import { localState } from './localState'

export type CompanionMood = 'idle' | 'celebrate' | 'encourage' | 'think' | 'wave' | 'proud'
export interface StudyReaction { id: number; mood: CompanionMood; text: string }
export interface AnswerAttempt {
  question_id: string
  answer: string[] | Record<string, string>
  correct: boolean
  attempted_at: string
}
export const answerHistory = localState<AnswerAttempt[]>('answer-history-v1', [])
// Old or damaged browser data must not stop a student from answering a question.
if (!Array.isArray(answerHistory.value)) answerHistory.value = []
else if (answerHistory.value.some(a => !a || typeof a.question_id !== 'string' || typeof a.correct !== 'boolean' || typeof a.attempted_at !== 'string' || !a.answer || typeof a.answer !== 'object')) answerHistory.value = answerHistory.value.filter(a => a && typeof a.question_id === 'string' && typeof a.correct === 'boolean' && typeof a.attempted_at === 'string' && a.answer && typeof a.answer === 'object').slice(-300)
// 题目可提供行内反馈位置，其他页面仍用小目身旁的气泡。
export const reactionHost = shallowRef<HTMLElement>()
export const reaction = ref<StudyReaction>()
let sequence = 0
export function reactToStudy(mood: CompanionMood, text: string) {
  reaction.value = { id: ++sequence, mood, text }
}
export function recordAnswer(attempt: AnswerAttempt) {
  answerHistory.value = [...answerHistory.value, attempt].slice(-300)
}

export interface GuideDraft { label: string; saved: boolean; data: Record<string, unknown> }
const drafts = shallowReactive(new Map<string, () => GuideDraft>())
export function useGuideDraft(path: string, read: () => GuideDraft) {
  drafts.set(path, read)
  onBeforeUnmount(() => { if (drafts.get(path) === read) drafts.delete(path) })
}
export function readGuideDraft(path: string) { return drafts.get(path)?.() || null }
