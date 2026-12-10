import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { request, serverRequest } from '../api'
import { demoMode } from '../demo'
import { reactToStudy } from '../companion'
import type { LearningContext } from '../learningContext'
import type {
  Analysis,
  AnalysisFields,
  Artifact,
  ArtifactFields,
  Bootstrap,
  GuideReply,
  Observation,
} from '../types'

export const useFieldworkStore = defineStore('fieldwork', () => {
  const data = ref<Bootstrap | null>(null)
  const loading = ref(true)
  const error = ref('')
  const catalog = computed(() => data.value?.catalog)
  const feedback = computed(() => data.value?.feedback)
  const resources = computed(() => catalog.value?.resources || [])
  const nodes = computed(() => catalog.value?.nodes || [])
  const observations = computed(() => data.value?.observations || [])
  const favorites = computed(() => data.value?.favorites || [])
  const analyses = computed(() => data.value?.analyses || [])
  const board = computed(() => analyses.value.filter((item) => item.on_board))
  const artifacts = computed(() => data.value?.artifacts || [])
  const theme = computed(() => catalog.value?.themes.find((item) => item.id === 'cryptomeria'))
  const lastNode = computed(() => data.value?.progress?.last_node || nodes.value[0]?.id)

  async function refresh() {
    data.value = await request<Bootstrap>('/bootstrap')
  }

  async function initialize() {
    loading.value = true
    error.value = ''
    try {
      await refresh()
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : '读取研学档案失败。'
    } finally {
      loading.value = false
    }
  }

  function resource(id: string) {
    return resources.value.find((item) => item.id === id)!
  }

  function node(id: string) {
    return nodes.value.find((item) => item.id === id)!
  }

  function isFavorite(id: string) {
    return favorites.value.some((item) => item.resource_id === id)
  }

  async function rememberNode(id: string) {
    const progress = await request<Bootstrap['progress']>('/progress', {
      method: 'PUT',
      body: JSON.stringify({ last_node: id, theme_id: 'cryptomeria' }),
    })
    if (data.value) data.value.progress = progress
  }

  async function saveObservation(values: Pick<Observation, 'node_id' | 'fact' | 'evidence' | 'question'>) {
    const result = await request<Observation>(`/observations/${values.node_id}`, {
      method: 'PUT',
      body: JSON.stringify(values),
    })
    await refresh()
    reactToStudy('proud', '观察已保存。接下来可以核对依据，或把疑问带入专题探究。')
    return result
  }

  async function collect(resourceId: string) {
    await request('/favorites', {
      method: 'POST',
      body: JSON.stringify({ resource_id: resourceId }),
    })
    await refresh()
  }

  async function askGuide(question: string, page: string, context: LearningContext, history: { role: 'user' | 'assistant'; content: string }[] = []) {
    const reply = await serverRequest<GuideReply>('/guide/ask', {
      method: 'POST',
      body: JSON.stringify({
        question,
        page,
        node_id: context.current.node_id,
        theme_id: context.current.theme_id,
        context: demoMode ? context : { ...context, records: undefined },
        history,
        data_mode: demoMode ? 'local' : 'service',
      }),
    })
    if (reply.mode !== 'generative' || !reply.answer?.trim()) {
      throw new Error('小目没有收到实时 AI 回复。请检查课程 AI 配置后重试。')
    }
    return reply
  }

  async function saveAnalysis(values: AnalysisFields) {
    const result = await request<Analysis>(`/analyses/${values.favorite_id}`, {
      method: 'PUT',
      body: JSON.stringify(values),
    })
    await refresh()
    reactToStudy('proud', values.on_board ? '证据已加入论证板。别忘了保留适用范围与仍缺少的资料。' : '证据分析已保存，可以继续完善你的解释。')
    return result
  }

  async function saveArtifact(values: ArtifactFields, id?: string) {
    const result = await request<Artifact>(id ? `/artifacts/${id}` : '/artifacts', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(values),
    })
    await refresh()
    reactToStudy(values.status === 'archived' ? 'celebrate' : 'proud', values.status === 'archived' ? '成果已归档！带着证据完成了一次表达。' : '成果草稿已保存。')
    return result
  }

  return {
    data, loading, error, catalog, feedback, resources, nodes, observations, favorites, analyses,
    board, artifacts, theme, lastNode, initialize, refresh, resource, node, isFavorite, rememberNode,
    saveObservation, collect, saveAnalysis, saveArtifact,
    askGuide,
  }
})
