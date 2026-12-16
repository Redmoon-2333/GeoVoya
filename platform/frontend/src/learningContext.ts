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
