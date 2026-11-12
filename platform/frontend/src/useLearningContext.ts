import { computed, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import { useInlineStudy } from './inlineStudy'
import { methodProgress, useStudyModules } from './modules'
import { methods } from './course/methods'
import { geographyPages, geographyState } from './course/geography'
import { answerHistory, readGuideDraft } from './companion'
import type { LearningContext } from './learningContext'
import { useFieldworkStore } from './stores/fieldwork'

function localTextMap(key: string): Record<string, string> {
  try {
    const value = JSON.parse(localStorage.getItem(`geovoya:${key}`) || '{}')
    if (value && typeof value === 'object' && !Array.isArray(value)) return Object.fromEntries(Object.entries(value).filter((item): item is [string, string] => typeof item[1] === 'string').slice(0, 15).map(([k, v]) => [k, v.slice(0, 2000)]))
  } catch { /* Missing browser records are represented explicitly. */ }
  return {}
}
export function useLearningContext(path: Ref<string>) {
  const store = useFieldworkStore(), route = useRoute(), inline = useInlineStudy()
  const { modules, methodCount } = useStudyModules()
  const currentRoute = computed(() => inline?.enabled.value && inline.active.value ? inline.scope(inline.active.value).route : route)
  function capture(): LearningContext {
    const query = currentRoute.value.query
    const id = typeof query.question === 'string' ? query.question : methods.default_route[0]!
    const question = path.value === '/methods' ? methods.questions.find(q => q.question_id === id) : null
    const module = modules.value.find(m => m.matches(path.value))
    const titles: Record<string, string> = { '/': '课程入口', '/archive': '科考档案馆', '/library': '课程资料库' }
    return {
      captured_at: new Date().toISOString(),
      current: { path: path.value, title: module?.title || titles[path.value] || '研学课程', question_id: question?.question_id || null, node_id: typeof query.node === 'string' ? query.node : path.value === '/explore' ? store.lastNode || null : null, lesson_page_id: path.value === '/geography/tianmu' ? String(query.page || 'CL01') : null, theme_id: String(query.theme || 'cryptomeria') },
      modules: modules.value.map(({ id, title, state, task }) => ({ id, title, state, task })),
      methods: { completed: methodCount.value, total: methods.default_route.length, completed_question_ids: [...methodProgress.value.completed_question_ids], attempt_count: { ...methodProgress.value.attempt_count }, visited_card_ids: [...methodProgress.value.visited_card_ids], recent_attempts: answerHistory.value.slice(-30), current_question: question ? { id: question.question_id, prompt: question.prompt, options: question.options, hint: (methodProgress.value.attempt_count[question.question_id] || 0) < 2 ? question.hint_1 : question.hint_2 } : null },
      notes: geographyPages.flatMap(p => geographyState.value.notes[p.id]?.text.trim() ? [{ page_id: p.id, title: p.title, text: geographyState.value.notes[p.id]!.text.slice(0, 2000) }] : []).slice(0, 30),
      research: { plans: localTextMap('research-plans'), ideas: localTextMap('question-ideas') },
      draft: readGuideDraft(path.value),
      record_counts: { observations: store.observations.length, analyses: store.analyses.length, artifacts: store.artifacts.length, favorites: store.favorites.length },
      // Service mode replaces these fields with the authenticated session's records.
      records: { observations: store.observations.slice(0, 30), analyses: store.analyses.slice(0, 30), artifacts: store.artifacts.slice(0, 15).map(a => ({ ...a, content: a.content.slice(0, 6000) })), favorites: store.favorites.slice(0, 30), reflection: store.data?.reflection || null },
    }
  }
  return { capture, summary: computed(() => ({ title: modules.value.find(m => m.matches(path.value))?.title || '研学课程', completed: methodCount.value, total: methods.default_route.length })) }
}
