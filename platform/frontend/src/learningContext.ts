import type { AnswerAttempt, GuideDraft } from './companion'

export interface LearningContext {
  captured_at: string
  current: { path: string; title: string; question_id: string | null; node_id: string | null; lesson_page_id: string | null; theme_id: string }
  modules: { id: string; title: string; state: string; task: string }[]
  methods: {
    completed: number; total: number; completed_question_ids: string[]
    attempt_count: Record<string, number>; visited_card_ids: string[]; recent_attempts: AnswerAttempt[]
    current_question: { id: string; prompt: string; options: { id: string; text: string }[]; hint: string } | null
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
