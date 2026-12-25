<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onBeforeActivityUpdate, useActivityRoute, useActivityRouter } from '../inlineStudy'
import { ArrowRight, Check, ClipboardList, ExternalLink, FileStack, Save } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { notify, reportError } from '../notice'
import { photoCredit } from '../curriculum'
import { useUnsaved } from '../useUnsaved'
import { useGuideDraft } from '../companion'
import type { AnalysisFields } from '../types'

const store = useFieldworkStore()
const route = useActivityRoute()
const router = useActivityRouter()
const selectedId = ref('')
const saving = ref(false)
const saveError = ref('')
const form = reactive<AnalysisFields>({ favorite_id: '', theme_id: 'cryptomeria', question_id: 'symptoms', observed: '', meaning: '', missing: '', role: 'uncertain', scope: '', on_board: false })
const baseline = ref(JSON.stringify(form))
const dirty = computed(() => JSON.stringify(form) !== baseline.value)
useGuideDraft('/inquiry', () => ({ label: '当前证据分析', saved: !dirty.value, data: { ...form } }))
const confirmLeave = useUnsaved(dirty)
const selected = computed(() => store.favorites.find((item) => item.id === selectedId.value))
const source = computed(() => selected.value ? store.resource(selected.value.resource_id) : undefined)
const complete = computed(() => !!(form.observed.trim() && form.meaning.trim() && form.missing.trim()))
const roles = { uncertain: '暂不判断', support: '支持解释', weaken: '削弱解释', background: '背景资料' }

function load(id: string) {
  selectedId.value = id
  saveError.value = ''
  const existing = store.analyses.find((item) => item.favorite_id === id)
  const queryQuestion = typeof route.query.question === 'string' && store.theme!.questions.some((item) => item.id === route.query.question) ? route.query.question : 'symptoms'
  Object.assign(form, { favorite_id: id, theme_id: 'cryptomeria', question_id: existing?.question_id || queryQuestion, observed: existing?.observed || '', meaning: existing?.meaning || '', missing: existing?.missing || '', role: existing?.role || 'uncertain', scope: existing?.scope || '', on_board: existing?.on_board || false })
  baseline.value = JSON.stringify(form)
}
watch(() => route.query, (query, previous) => {
  const resourceChanged = query.resource !== previous?.resource
  const questionChanged = query.question !== previous?.question
  if (selectedId.value && !resourceChanged && !questionChanged) return
  const resourceId = typeof query.resource === 'string' ? query.resource : ''
  load(store.favorites.find((item) => item.resource_id === resourceId)?.id || selectedId.value || store.favorites[0]?.id || '')
}, { immediate: true })
onBeforeActivityUpdate(() => confirmLeave())
function select(id: string) {
  if (!saving.value) router.replace({ query: { ...route.query, resource: store.favorites.find(item => item.id === id)?.resource_id } })
}
async function save(onBoard: boolean) {
  const removed = form.on_board && !onBoard
  const values = { ...form, on_board: onBoard }
  saving.value = true
  saveError.value = ''
  try {
    await store.saveAnalysis(values)
    form.on_board = onBoard
    baseline.value = JSON.stringify(values)
    await router.replace({ query: { ...route.query, resource: source.value?.id, question: form.question_id } })
    notify(onBoard ? '证据分析已保存并加入论证板。' : removed ? '已移出论证板，分析草稿仍保留在工作台。' : '分析草稿已保存。')
  } catch (cause) { saveError.value = reportError(cause, '本次分析未保存。') }
  finally { saving.value = false }
}
</script>

<template>
  <div v-if="!store.favorites.length" class="empty-state"><ClipboardList :size="40" :stroke-width="1.3" /><h2>先选择一份研究资料</h2><p>在「实景观察」里收藏一张照片，再回来分析它能说明什么。</p><StudyLink to="/explore" class="button primary">前往观察并收藏<ArrowRight :size="16" /></StudyLink></div>
  <div v-else class="workbench-layout"><aside class="workbench-sources"><h2>我收藏的照片</h2><button v-for="item in store.favorites" :key="item.id" :class="{ active: selectedId === item.id }" :disabled="saving" @click="select(item.id)"><img :src="store.resource(item.resource_id).thumbnail" alt="" /><span><strong>{{ store.resource(item.resource_id).title }}</strong><small>{{ store.analyses.some((analysis) => analysis.favorite_id === item.id && analysis.on_board) ? '已加入论证板' : store.analyses.some(analysis => analysis.favorite_id === item.id) ? '已有草稿' : '待分析' }}</small></span><Check v-if="selectedId === item.id" :size="16" /></button></aside>
    <form v-if="source" class="analysis-form" @submit.prevent="save(form.on_board)"><div class="section-heading"><div><h2>{{ source.title }}</h2></div><span v-if="dirty" class="status-tag amber">未保存</span></div><StudyLink :to="{ path: '/explore', query: { node: source.node_id, question: form.question_id } }" class="text-link small">回看原始照片<ExternalLink :size="14" /></StudyLink>
      <fieldset :disabled="saving"><label class="field-label" for="analysis-question">这张照片与哪个问题有关？</label><select id="analysis-question" v-model="form.question_id"><option v-for="item in store.theme?.questions" :key="item.id" :value="item.id">{{ item.title }}</option></select><label class="field-label" for="analysis-observed">01 <span>这份资料展示了什么？</span></label><textarea id="analysis-observed" v-model="form.observed" rows="3" maxlength="4000" placeholder="写下画面中的位置和能看清的特征。" /><label class="field-label" for="analysis-meaning">02 <span>它与研究问题有什么关系？</span></label><textarea id="analysis-meaning" v-model="form.meaning" rows="3" maxlength="4000" placeholder="你据此做出了什么判断？为什么？" /><label class="field-label" for="analysis-missing">03 <span>还缺少什么证据？</span></label><textarea id="analysis-missing" v-model="form.missing" rows="3" maxlength="4000" placeholder="还需要哪个地点、哪个季节的照片来对照？" /><div class="field-pair"><div><label class="field-label" for="analysis-role">证据的作用</label><select id="analysis-role" v-model="form.role"><option v-for="(title, value) in roles" :key="value" :value="value">{{ title }}</option></select></div><div><label class="field-label" for="analysis-scope">适用范围</label><input id="analysis-scope" v-model="form.scope" maxlength="4000" placeholder="例如，仅限这张照片里的林地" /></div></div></fieldset>
      <p v-if="saveError" class="form-error" role="alert">{{ saveError }} 写下的内容还在，请留在本页重试。</p><p class="source-line">{{ photoCredit(selected?.source || source.source) }} · {{ source.scope }}</p>
      <p v-if="!complete" class="action-hint">写完第 01 至 03 项才能把证据加入论证板。{{ form.on_board ? '' : '还没写完时，可以先点「保存分析」。' }}</p>
      <div class="form-actions"><button type="submit" class="button secondary" :disabled="saving"><Save :size="16" />保存分析</button><button type="button" class="button" :class="form.on_board && !dirty ? 'secondary' : 'primary'" :disabled="saving || !complete" @click="save(true)"><FileStack :size="16" />{{ form.on_board ? '更新论证板证据' : '保存并加入论证板' }}</button><StudyLink v-if="form.on_board && !dirty" to="/inquiry?tab=board" class="button primary">查看证据链<ArrowRight :size="16" /></StudyLink><button v-if="form.on_board" type="button" class="text-link muted" :disabled="saving" @click="save(false)">移出论证板</button></div>
    </form></div>
</template>
