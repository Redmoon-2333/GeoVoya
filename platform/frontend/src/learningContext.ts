import type { AnswerAttempt, GuideDraft } from './companion'

export interface GuideQuestion {
  id: string
  prompt: string
  options: { id: string; text: string }[]
  hint: string
  position: number
  route_name: string
  knowledge_cards: { title: string; body: string; sources: string[] }[]
}
export interface LearningContext {
  captured_at: string
  current: { path: string; title: string; question_id: string | null; node_id: string | null; lesson_page_id: string | null; theme_id: string }
  modules: { id: string; title: string; state: string; task: string }[]
  methods: {
    completed: number; total: number; completed_question_ids: string[]
    attempt_count: Record<string, number>; visited_card_ids: string[]; recent_attempts: AnswerAttempt[]
    current_question: GuideQuestion | null
    route_questions: GuideQuestion[]
  }
  notes: { page_id: string; title: string; text: string }[]
  research: { plans: Record<string, string>; ideas: Record<string, string> }
  draft: GuideDraft | null
  record_counts: { observations: number; analyses: number; artifacts: number; favorites: number }
  records: { observations: unknown[]; analyses: unknown[]; artifacts: unknown[]; favorites: unknown[]; reflection: unknown }
}

// These answers describe recorded facts only. They remain useful without a model.
export function answerLearningQuestion(question: string, context?: LearningContext): string | null {
  if (!context) return null
  const c = context, q = question.trim()
  if (/题|提示|不懂|不会|讲|解释|知识/.test(q) && !/进度|下一步|接下来|在做|正在|完成/.test(q)) {
    const ordinal = q.match(/第\s*([0-9]{1,2}|[一二两三四五六七八九十]{1,3})\s*(?:道|个)?题/)
    const digits: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
    const value = ordinal?.[1] || '', [tens = '', units = ''] = value.split('十')
    const number = Number(value) || (value.includes('十') ? (digits[tens] || 1) * 10 + (digits[units] || 0) : digits[value] || 0)
    const item = ordinal ? c.methods.route_questions.find(item => item.position === number) : c.methods.current_question
    if (ordinal && !item) return `我还没对应上你说的第 ${number} 题。把题干发给我，我们一起看。`
    if (item) {
      const lines = [`我们先看这道题：${item.prompt}`]
      if (item.knowledge_cards?.[0]?.body) lines.push(item.knowledge_cards[0].body)
      const last = c.methods.recent_attempts.filter(a => a.question_id === item.id).at(-1)
      if (last) lines.push(`这道题已尝试 ${c.methods.attempt_count[item.id] || 0} 次，最近一次${last.correct ? '回答正确' : '还需要调整'}。`)
      if (!last?.correct) lines.push(item.hint)
      return lines.join('\n\n')
    }
  }
  if (/我.*(在做|正在|做到|进度|完成)|我的.*(记录|观察|答案|成果)|还差|下一步|接下来|提示|这道题|当前任务/.test(q)) {
    const lines = [`你正在${c.current.title}。望闻问切入门题已完成 ${c.methods.completed} / ${c.methods.total}。`]
    const current = c.methods.current_question
    if (current && /题|提示|答|在做|正在/.test(q)) {
      lines.push(`当前题目：${current.prompt}`)
      const last = c.methods.recent_attempts.filter(a => a.question_id === current.id).at(-1)
      if (last) lines.push(`这道题已尝试 ${c.methods.attempt_count[current.id] || 0} 次，最近一次${last.correct ? '回答正确' : '还需要调整'}。`)
      if (!last?.correct && /提示|题|答/.test(q)) lines.push(current.hint)
    }
    if (c.draft && !c.draft.saved) lines.push(`${c.draft.label}尚未保存；当前输入和已保存记录分别保留。`)
    lines.push(`已保存观察 ${c.record_counts.observations} 条、课程笔记 ${c.notes.length} 条、证据分析 ${c.record_counts.analyses} 条、成果 ${c.record_counts.artifacts} 份。`)
    const next = c.modules.find(m => m.state !== 'complete')
    lines.push(next ? `建议继续${next.title}：${next.task}` : '五个基础任务均已完成，可以回看证据与解释。')
    return lines.join('\n')
  }
  return null
}
