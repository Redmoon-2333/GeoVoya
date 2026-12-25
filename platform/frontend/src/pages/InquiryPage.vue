<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useActivityRoute, useActivityRouter } from '../inlineStudy'
import { ArrowRight, Bookmark, Check, ChevronDown, CircleHelp, Compass, FileStack, Lightbulb, Search, Sprout, NotebookPen, X, Download } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { notify, reportError } from '../notice'
import { topicDrafts, downloadText, photoCredit } from '../curriculum'
import { useFieldNotes, entriesAt, studySites } from '../course/fieldNotes'
import { localState } from '../localState'
import FieldCitation from '../components/FieldCitation.vue'
import EvidenceWorkbench from '../components/EvidenceWorkbench.vue'
import ArgumentBoard from '../components/ArgumentBoard.vue'

const store = useFieldworkStore()
const route = useActivityRoute(), router = useActivityRouter()
const themeId = computed(() => store.catalog!.themes.some(item => item.id === route.query.theme) ? String(route.query.theme) : 'cryptomeria')
function setTab(value: string) { router.replace({ query: { ...route.query, tab: value } }) }
const theme = computed(() => store.catalog!.themes.find((item) => item.id === themeId.value)!)
const tab = computed(() => theme.value.status === 'prototype' && ['workbench', 'board'].includes(String(route.query.tab)) ? String(route.query.tab) : 'questions')
const draft = computed(() => topicDrafts[themeId.value]!)
const draftIndex = ref(0)
const plans = localState<Record<string, string>>('research-plans', {})
const ideas = localState<Record<string, string>>('question-ideas', {})
const fieldNotes = useFieldNotes()
const site = computed(() => studySites[themeId.value])
const citation = computed(() => site.value
  ? entriesAt(fieldNotes.value, site.value).map(item => item.label + ' · ' + item.text).join('\n')
  : '')
const ideaKey = computed(() => themeId.value + ':' + (theme.value.status === 'prototype' ? question.value?.id : draftIndex.value))
const nextIdea = computed(() => [ideas.value[ideaKey.value], citation.value].filter(Boolean).join('\n'))
function citeObservation() {
  if (!citation.value || nextIdea.value.length > 2000 || ideas.value[ideaKey.value]?.includes(citation.value)) return
  ideas.value[ideaKey.value] = nextIdea.value
}
const plan = ref<HTMLDialogElement>()
const question = computed(() => theme.value.questions.find(item => item.id === route.query.question) || theme.value.questions[0])
const questionIndex = computed(() => Math.max(0, theme.value.questions.findIndex(item => item.id === question.value?.id)))
const collecting = ref('')
watch(themeId, () => { draftIndex.value = 0 })
function selectQuestion(id: string) { router.replace({ query: { ...route.query, question: id } }) }
async function collect(id: string) {
  collecting.value = id
  try { await store.collect(id); notify('照片已收藏，可在「证据工作台」分析。') }
  catch (cause) { reportError(cause, '未能收藏这张照片，请稍后再试。') }
  finally { collecting.value = '' }
}
</script>

<template>
  <div class="page-heading"><div><StudyHeading><span class="step-number">03</span> 专题探究</StudyHeading><p>{{ theme.status === 'prototype' ? '选一个问题，收藏相关照片，再到证据工作台检验你的想法。' : '先写下想调查的问题，再列出要找的资料。要整理证据和归档成果，请切换到「柳杉衰退」。' }}</p></div><button class="button secondary" @click="plan?.showModal()"><NotebookPen :size="16"/>我的研究计划</button></div>
  <section class="question-band"><h2>{{ theme.question }}</h2><p>{{ theme.subtitle }}</p></section>
  <details class="topic-picker"><summary><span><strong>当前专题</strong>{{ theme.title }}</span><span>切换专题<ChevronDown :size="16" /></span></summary><div class="topic-grid"><StudyLink v-for="(item, index) in store.catalog?.themes" :key="item.id" :to="`/inquiry?theme=${item.id}`" class="topic-card" :class="{ 'topic-pending': item.status !== 'prototype', active: themeId === item.id }"><span class="topic-number">0{{ index + 1 }}</span><Sprout :size="21" /><span class="topic-state">{{ item.status === 'prototype' ? '证据分析与论证' : '拓展调查计划' }}</span><h3>{{ item.title }}</h3><p>{{ item.subtitle }}</p><span class="text-link">{{ themeId === item.id ? '当前专题' : '进入专题' }}<ArrowRight :size="15" /></span></StudyLink></div></details>
  <div v-if="theme.status === 'prototype'" class="tab-bar inquiry-tabs" role="tablist" aria-label="专题探究步骤"><button role="tab" :aria-selected="tab === 'questions'" :class="{ active: tab === 'questions' }" @click="setTab('questions')"><CircleHelp :size="18" />问题链</button><button role="tab" :aria-selected="tab === 'workbench'" :class="{ active: tab === 'workbench' }" @click="setTab('workbench')"><Search :size="18" />证据工作台</button><button role="tab" :aria-selected="tab === 'board'" :class="{ active: tab === 'board' }" @click="setTab('board')"><FileStack :size="18" />研究论证板<span class="count-badge">{{ store.board.length }}</span></button></div>
  <template v-if="tab === 'questions'">
  <template v-if="theme.status === 'prototype'">
    <div class="inquiry-layout"><aside class="question-list"><div class="section-title"><CircleHelp :size="20" /><h2>问题链</h2></div><button v-for="(item, index) in theme.questions" :key="item.id" :class="{ active: question?.id === item.id }" @click="selectQuestion(item.id)"><span>{{ String(index + 1).padStart(2, '0') }}</span><strong>{{ item.title }}</strong><ArrowRight :size="15" /></button></aside><section :key="question?.id" class="question-content">
      <header class="question-head">
        <p class="question-eyebrow">问题 {{ questionIndex + 1 }} / {{ theme.questions.length }} · {{ question?.title }}</p>
        <h2>{{ question?.prompt }}</h2>
        <p class="question-scope">单张照片只能记录当时的样子。要判断柳杉是否在衰退、为什么衰退，还需要对照资料。</p>
      </header>
      <div class="question-work">
        <ol class="question-steps" aria-label="这个问题的探究步骤">
          <li><span class="question-step-index">1</span><div><strong>看现象</strong><p>选一张实景照片，找出与问题有关的细节。</p><StudyLink :to="{ path: '/explore', query: { question: question?.id } }" class="button primary compact"><Compass :size="16" />观察实景<ArrowRight :size="15" /></StudyLink></div></li>
          <li><span class="question-step-index">2</span><div><strong>分开事实与解释</strong><p>哪些是照片里确实看到的？哪些只是猜测？写进「我的初步想法」。</p></div></li>
          <li><span class="question-step-index">3</span><div><strong>找证据检验</strong><p>选一张收藏的照片，写出它能支持的判断和还缺的证据。</p><StudyLink :to="`/inquiry?tab=workbench&question=${question?.id}`" class="button secondary compact"><Search :size="16" />整理证据<ArrowRight :size="15" /></StudyLink></div></li>
        </ol>
        <div class="question-note">
          <label class="field-label" for="question-idea"><Lightbulb :size="17" />我的初步想法</label>
          <FieldCitation v-if="citation" :text="citation" :included="!!ideas[ideaKey]?.includes(citation)" :full="nextIdea.length > 2000" @cite="citeObservation" />
          <textarea id="question-idea" v-model="ideas[ideaKey]" rows="7" maxlength="2000" placeholder="我看到了……&#10;我猜测可能是因为……&#10;还需要哪些证据来检验？"/>
          <p class="save-caption">每个问题的想法分别保存在当前浏览器。</p>
        </div>
      </div>
    </section></div>
    <section class="section-band"><div class="section-heading"><div><h2>选择要分析的照片</h2></div><span class="muted small">{{ theme.resource_ids.length }} 张实景照片</span></div><div class="resource-grid"><article v-for="id in theme.resource_ids" :key="id" class="resource-card"><StudyLink :to="`/explore?node=${store.resource(id).node_id}`" class="resource-image"><img :src="store.resource(id).thumbnail" :alt="store.resource(id).title" loading="lazy" /><span class="media-tag">实景照片</span></StudyLink><div class="resource-content"><h3>{{ store.resource(id).title }}</h3><p>{{ store.resource(id).focus }}</p><span class="resource-source">{{ photoCredit(store.resource(id).source) }}</span><div class="resource-actions"><StudyLink :to="`/explore?node=${store.resource(id).node_id}`" class="text-link">观察照片<ArrowRight :size="14" /></StudyLink><button class="icon-button" :title="store.isFavorite(id) ? '已收藏' : '收藏资料'" :aria-label="`${store.isFavorite(id) ? '已收藏' : '收藏'}${store.resource(id).title}`" :disabled="!!collecting || store.isFavorite(id)" @click="collect(id)"><Check v-if="store.isFavorite(id)" :size="18" /><Bookmark v-else :size="18" /></button></div></div></article></div></section>
  </template>
  <section v-else class="draft-inquiry"><div class="inquiry-layout"><aside class="question-list"><h2>问题链</h2><button v-for="(title, index) in draft.questions" :key="title" :class="{ active: draftIndex === index }" @click="draftIndex = index"><span>0{{ index + 1 }}</span><strong>{{ title }}</strong><ArrowRight :size="15"/></button></aside><section class="question-content"><h2>{{ draft.questions[draftIndex] }}</h2><div class="method-note"><Lightbulb :size="21"/><p>可以查找{{ draft.needs }}。你准备比较哪些地点或时间？</p></div><FieldCitation v-if="citation" :text="citation" :included="!!ideas[ideaKey]?.includes(citation)" :full="nextIdea.length > 2000" @cite="citeObservation" />
      <label class="field-label" for="draft-idea">我的调查思路</label><textarea id="draft-idea" v-model="ideas[ideaKey]" rows="5" maxlength="2000" placeholder="我打算比较……&#10;我还需要找到……"/><p class="save-caption">每个问题的想法分别保存在当前浏览器。</p><div class="form-actions"><StudyLink to="/library" class="button primary"><Search :size="16"/>查阅课程资料</StudyLink><button class="button secondary" @click="plan?.showModal()">制定研究计划<ArrowRight :size="16"/></button></div><p class="source-line">建议成果形式：{{ draft.product }}。</p></section></div></section>
  </template>
  <EvidenceWorkbench v-else-if="tab === 'workbench'" />
  <ArgumentBoard v-else @workbench="setTab('workbench')" @edit="resourceId => router.replace({ query: { ...route.query, tab: 'workbench', resource: resourceId } })" />
  <dialog ref="plan" class="standard-dialog" aria-labelledby="plan-title" @click="($event.target === plan) && plan?.close()"><div class="dialog-toolbar"><div><h2 id="plan-title">{{ theme.title }} · 我的研究计划</h2></div><button class="icon-button" aria-label="关闭研究计划" @click="plan?.close()"><X :size="20"/></button></div><p>建议成果：{{ draft.product }}</p><label class="field-label" for="research-plan">研究步骤、比较对象与资料分工</label><textarea id="research-plan" v-model="plans[themeId]" rows="8" maxlength="5000" placeholder="1. 我们想检验什么？&#10;2. 怎样选择比较对象？&#10;3. 需要哪些资料，由谁整理？&#10;4. 哪些结论有依据，哪些还待验证？"/><p class="save-caption">计划自动保存在当前浏览器。换设备前可先导出。</p><div class="form-actions"><button class="button primary" @click="downloadText(`${theme.title}-研究计划.md`, `# ${theme.title}研究计划\n\n${plans[themeId] || '尚未填写'}`)"><Download :size="16"/>导出研究计划</button><button class="button secondary" @click="plan?.close()">完成</button></div></dialog>
</template>
