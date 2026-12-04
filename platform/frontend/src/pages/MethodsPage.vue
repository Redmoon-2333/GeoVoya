<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from 'vue'
import { useActivityRoute, useActivityRouter } from '../inlineStudy'
import { ArrowLeft, ArrowRight, BookOpen, Check, Download, Maximize2, X } from 'lucide-vue-next'
import { methodProgress as progress, useStudyModules } from '../modules'
import { downloadText } from '../curriculum'
import { methods, matchesAnswer, assetLabel, safeSource, type MethodAsset } from '../course/methods'
import CourseImage from '../components/CourseImage.vue'
import TaskBrief from '../components/TaskBrief.vue'
import { answerHistory, reactToStudy, recordAnswer, useGuideDraft } from '../companion'
import { observeJourneyKey } from '../course/journeyObservation'
const route = useActivityRoute(), router = useActivityRouter()
const reportObservation = inject(observeJourneyKey, undefined)
const questionHeading = ref<HTMLHeadingElement>()
const selectedRoute = ref('入门学习'), selectedId = ref(methods.default_route[0]!), atlasOpen = ref(false), showCards = ref(false)
const taskListOpen = ref(false)
const routes = [{ name: '入门学习', questions: methods.default_route }, ...methods.case_tabs]
watch(() => route.query.question, value => {
  const id = typeof value === 'string' ? value : ''
  const matching = routes.find(item => item.name === selectedRoute.value && item.questions.includes(id))
    || routes.find(item => item.questions.includes(id))
  if (!matching) return
  selectedRoute.value = matching.name
  selectedId.value = id
}, { immediate: true })
const routeQuestions = computed(() => routes.find(route => route.name === selectedRoute.value)!.questions)
const question = computed(() => methods.questions.find(q => q.question_id === selectedId.value)!)
const cards = computed(() => methods.cards.filter(c => question.value.card_ids.includes(c.card_id)))
const assets = computed(() => question.value.asset_ids.map(id => methods.assets.find(a => a.asset_id === id)!))
const answer = ref<string[]>([]), pairings = ref<Record<string, string>>({}), feedback = ref<boolean | null>(null)
const attempts = computed(() => progress.value.attempt_count[selectedId.value] || 0)
const { methodCount: completed } = useStudyModules()
const unlocked = computed(() => completed.value === methods.default_route.length)
const index = computed(() => routeQuestions.value.indexOf(selectedId.value))
const zoom = ref<HTMLDialogElement>(), enlarged = ref<MethodAsset>()
const help = ref<HTMLDialogElement>(), selectedCard = ref(methods.cards[0]!)
const cardAssets = computed(() => selectedCard.value.asset_ids.map(id => methods.assets.find(asset => asset.asset_id === id)!))
const ready = computed(() => question.value.type === 'match' ? question.value.options.every(option => pairings.value[option.id]) : answer.value.length > 0)
const targets = computed(() => question.value.type === 'match' ? [...new Set(Object.values(question.value.answer_keys))].map(id => ({ id, text: methods.assets.find(a => a.asset_id === id)?.caption || id })) : [])
const done = computed(() => progress.value.completed_question_ids.includes(selectedId.value))
const brief = computed(() => {
  const type = question.value.type
  const kind = type === 'multi' ? '多选题' : type === 'match' ? '配对题' : '单选题'
  const goal = type === 'multi' ? '对照左侧图片，选出所有符合的选项。漏选或多选都不算通过。' : type === 'match' ? '为每一行选出对应的图片或分类。' : '对照左侧图片，选出最合理的一项。'
  const how = type === 'match' ? '逐行在下拉框中选择，全部选完后点「检查答案」。' : `${type === 'multi' ? '勾选选项' : '点选一项'}，再点「检查答案」。答错会给提示，答对后解锁下一题。`
  const state = feedback.value === true ? '回答正确' : feedback.value === false ? '再试一次' : done.value ? '已完成' : ready.value ? '可以检查了' : '尚未作答'
  const tone: 'idle' | 'ready' | 'done' | 'retry' = feedback.value === true || (feedback.value === null && done.value) ? 'done' : feedback.value === false ? 'retry' : ready.value ? 'ready' : 'idle'
  return { kind, goal, how, state, tone }
})
function frameObservation(confirmed: boolean) {
  reportObservation?.({ stop: index.value, confirmed, intro: selectedRoute.value === '入门学习', prompt: question.value.prompt })
}
watch(selectedId, id => {
  answer.value = []; pairings.value = {}; feedback.value = null; showCards.value = false
  frameObservation(false)
  if (route.query.question !== id) router.replace({ query: { ...route.query, question: id } })
}, { immediate: true })
function selectRoute(name: string) { selectedRoute.value = name; selectedId.value = routeQuestions.value[0]!; atlasOpen.value = false }
function selectQuestion(id: string) { selectedId.value = id }
function changed() {
  feedback.value = null
  frameObservation(false)
}
async function moveToQuestion(offset: number) {
  const next = routeQuestions.value[index.value + offset]
  if (!next || (offset > 0 && !done.value)) return
  selectQuestion(next)
  await nextTick()
  questionHeading.value?.focus()
}
useGuideDraft('/methods', () => ({ label: '当前作答', saved: feedback.value !== null || (!answer.value.length && !Object.keys(pairings.value).length), data: { question_id: selectedId.value, route_name: selectedRoute.value, answer: question.value.type === 'match' ? { ...pairings.value } : [...answer.value], checked: feedback.value !== null, correct: feedback.value } }))
function submit() {
  if (!ready.value) return
  const wasComplete = progress.value.completed_question_ids.includes(selectedId.value)
  const wasUnlocked = unlocked.value
  progress.value.attempt_count[selectedId.value] = attempts.value + 1
  const correct = matchesAnswer(question.value, question.value.type === 'match' ? pairings.value : answer.value)
  feedback.value = correct
  if (correct && !progress.value.completed_question_ids.includes(selectedId.value)) progress.value.completed_question_ids.push(selectedId.value)
  if (!correct && attempts.value >= 2) { showCards.value = true; cards.value.forEach(visitCard) }
  recordAnswer({ question_id: selectedId.value, answer: question.value.type === 'match' ? { ...pairings.value } : [...answer.value], correct, attempted_at: new Date().toISOString() })
  frameObservation(correct)
  reactToStudy(correct ? wasComplete ? 'proud' : 'celebrate' : 'encourage', correct ? !wasUnlocked && unlocked.value ? 'Excellent！10 道入门题全部完成，方法图鉴已解锁。带着观察方法去看看森林吧！' : wasComplete ? '这次也答对了，继续保持！' : `Excellent！${question.value.feedback_correct}` : attempts.value < 2 ? question.value.hint_1 : question.value.hint_2)
}
function visitCard(card: typeof selectedCard.value) { if (!progress.value.visited_card_ids.includes(card.card_id)) progress.value.visited_card_ids.push(card.card_id) }
function cardSources(card: typeof selectedCard.value) { return card.source_ids.map(id => methods.references.find(reference => reference.id === id)?.title || id).join('；') }
function openCard(card: typeof selectedCard.value) { selectedCard.value = card; visitCard(card); help.value?.showModal() }
function enlarge(asset: MethodAsset) { enlarged.value = asset; zoom.value?.showModal() }
function exportProgress() { downloadText('望闻问切-学习记录.md', '# 望闻问切学习记录\n\n'+methods.questions.map(q => `- ${q.module} · ${q.prompt}：${progress.value.completed_question_ids.includes(q.question_id) ? '已完成' : '未完成'}；尝试 ${progress.value.attempt_count[q.question_id] || 0} 次`).join('\n')+`\n\n已阅读知识卡：${progress.value.visited_card_ids.join('、') || '暂无'}\n\n## 最近作答\n\n`+answerHistory.value.map(a => `- ${a.attempted_at} · ${a.question_id} · ${JSON.stringify(a.answer)} · ${a.correct ? '正确' : '需调整'}`).join('\n')) }
</script>
<template>
  <div v-if="reportObservation && selectedRoute === '入门学习'" class="forest-field-heading">
    <span>杉林观察 {{ index + 1 }} / {{ routeQuestions.length }}</span>
    <p v-if="feedback === true">{{ unlocked ? '十处观察完成，可以走出杉林。' : '这棵树的线索已确认。读完解析，再走向下一处。' }}</p>
    <p v-else>每通过一题，沿石阶前进一站。</p>
    <a v-if="unlocked" class="button primary" href="#mountain-reveal">走出杉林<ArrowRight :size="16" /></a>
  </div>
  <div class="page-heading"><div><StudyHeading><span class="step-number">01</span> 望闻问切</StudyHeading><p>先整体、再局部，用多种线索核验判断。</p></div><button class="button secondary" @click="exportProgress"><Download :size="16"/>导出学习记录</button></div>
  <div class="methods-progress"><span>入门学习 {{ completed }} / {{ methods.default_route.length }}</span><progress :value="completed" :max="methods.default_route.length" aria-label="入门任务完成进度"/><button class="text-link" :disabled="!unlocked" @click="atlasOpen = !atlasOpen"><BookOpen :size="16"/>{{ unlocked ? (atlasOpen ? '收起方法图鉴' : '打开方法图鉴') : '完成入门学习后解锁图鉴' }}</button></div>
  <div class="method-route-choice"><button class="text-link" :aria-pressed="selectedRoute === '入门学习'" @click="selectRoute('入门学习')">入门学习</button><details class="method-cases" :open="selectedRoute !== '入门学习'"><summary>拓展植物案例</summary><nav class="tab-bar methods-tabs" aria-label="植物观察案例"><button v-for="route in methods.case_tabs" :key="route.name" :class="{ active: selectedRoute === route.name }" :aria-pressed="selectedRoute === route.name" @click="selectRoute(route.name)">{{ route.name }}</button></nav></details></div>
  <section v-if="atlasOpen && unlocked" class="method-atlas"><h2>方法图鉴</h2><p class="muted small">按需要回看术语和案例。</p><div class="atlas-links"><button v-for="card in methods.cards" :key="card.card_id" class="button secondary compact" @click="openCard(card)">{{ card.module }} · {{ card.title }}</button></div><div class="atlas-links"><button v-for="asset in methods.assets.filter(a => a.asset_id.startsWith('R-'))" :key="asset.asset_id" class="button subtle" @click="enlarge(asset)">{{ asset.caption }}<Maximize2 :size="15"/></button></div></section>
  <div class="methods-layout method-observatory"><aside class="method-steps"><details class="method-task-list" :open="taskListOpen" @toggle="taskListOpen = ($event.target as HTMLDetailsElement).open"><summary>学习任务 · {{ index + 1 }} / {{ routeQuestions.length }}</summary><div class="method-index"><button v-for="(id, i) in routeQuestions" :key="id" :class="{ active: selectedId === id }" :aria-current="selectedId === id ? 'step' : undefined" @click="selectQuestion(id)"><span>{{ i + 1 }}</span><strong>{{ methods.questions.find(q => q.question_id === id)?.prompt }}</strong><Check v-if="progress.completed_question_ids.includes(id)" :size="16"/></button></div></details><div class="method-reminder">不品尝未知植物，不采摘、剥皮或损伤保护植物。</div></aside>
  <ol class="method-field-track" aria-label="观察点进度"><li v-for="(id, i) in routeQuestions" :key="id" :aria-current="selectedId === id ? 'step' : undefined" :data-answered="progress.completed_question_ids.includes(id)"><span class="sr-only">第 {{ i + 1 }} 题{{ progress.completed_question_ids.includes(id) ? '已通过' : '未通过' }}</span></li></ol>
  <section :key="question.question_id" class="method-task" :data-result="feedback === null ? undefined : feedback ? 'correct' : 'retry'"><div class="section-heading"><span class="status-tag green">{{ question.module }} · {{ index + 1 }} / {{ routeQuestions.length }}</span><span v-if="progress.completed_question_ids.includes(selectedId)" class="status-tag green">已完成</span></div><h2 ref="questionHeading" tabindex="-1">{{ question.prompt }}</h2><p class="method-prompt">{{ cards[0]?.observation_prompt }}</p>
    <div class="method-exercise"><div class="method-specimen"><div class="method-images" :class="{ multiple: assets.length > 1 }"><figure v-for="asset in assets" :key="asset.asset_id"><button class="method-image-button" :aria-label="`放大${asset.caption}`" @click="enlarge(asset)"><CourseImage :src="asset.path" :alt="asset.caption"/><span><Maximize2 :size="15"/>局部放大</span></button><figcaption><strong>{{ asset.caption }}</strong><span class="media-kind">{{ assetLabel(asset) }}</span></figcaption><details class="source-details"><summary>图片来源与署名</summary><p>{{ asset.creator }} · <a v-if="safeSource(asset.license_url)" :href="safeSource(asset.license_url)" target="_blank" rel="noopener noreferrer">{{ asset.license }}</a><span v-else>{{ asset.license }}</span></p><a v-if="safeSource(asset.source_url)" :href="safeSource(asset.source_url)" class="text-link small" target="_blank" rel="noopener noreferrer">查看原始来源</a><p v-if="asset.notes">{{ asset.notes }}</p></details></figure></div>
    <div v-if="question.question_id === 'Q1'" class="method-records"><details><summary>形态记录</summary><p>叶缘有齿，多对侧脉可见；当前缺少果苞等材料。</p></details><details><summary>来源记录</summary><p>杭州的网络参考照片，不是项目采集点记录。</p></details><details><summary>植物志摘要</summary><p>应综合核对叶缘、侧脉、枝条及果苞等特征。</p></details></div>
    <details class="method-cards" :open="showCards" @toggle="($event.target as HTMLDetailsElement).open && cards.forEach(visitCard)"><summary>{{ question.module === '闻' ? '查看气味线索' : '查看知识卡' }}</summary><article v-for="card in cards" :key="card.card_id"><h3>{{ card.title }}</h3><p>{{ card.body }}</p><strong v-if="card.display_note">{{ card.display_note }}</strong><p class="source-line">来源：{{ cardSources(card) }}</p></article><div class="atlas-links"><button v-for="card in methods.cards.filter(c => c.card_id.startsWith('B'))" :key="card.card_id" class="text-link small" @click="openCard(card)">{{ card.title }}</button></div></details>
    </div><div class="method-response"><TaskBrief v-bind="brief" /><form class="method-answer" @submit.prevent="submit"><fieldset v-if="question.type !== 'match'"><legend class="sr-only">{{ question.type === 'multi' ? '多选题 · 请选择所有符合的选项' : '单选题' }}</legend><label v-for="option in question.options" :key="option.id" class="method-option"><input v-if="question.type === 'single'" type="radio" name="method-answer" :checked="answer.includes(option.id)" @change="answer = [option.id]; changed()"/><input v-else v-model="answer" type="checkbox" :value="option.id" @change="changed"/><span>{{ option.text }}</span></label></fieldset><fieldset v-else><legend class="sr-only">配对题 · 为每项选择对应图片或分类</legend><label v-for="option in question.options" :key="option.id" class="method-pair"><span>{{ option.text }}</span><select v-model="pairings[option.id]" :aria-label="`配对${option.text}`" @change="changed"><option value="" disabled>请选择</option><option v-for="target in targets" :key="target.id" :value="target.id">{{ target.text }}</option></select></label></fieldset><div class="form-actions"><button type="submit" class="button primary" :disabled="!ready">检查答案</button><span class="muted small">已尝试 {{ attempts }} 次</span></div></form>
    <div v-if="feedback !== null" class="method-result" :class="{ correct: feedback }" role="status"><h3>{{ feedback ? '回答正确' : '再观察一下' }}</h3><p>{{ feedback ? question.feedback_correct : attempts < 2 ? question.hint_1 : question.hint_2 }}</p><p v-if="!feedback && attempts >= 2">{{ question.feedback_wrong }}</p></div>
    <div class="method-pagination"><button class="button secondary" :disabled="index === 0" @click="moveToQuestion(-1)"><ArrowLeft :size="16"/>上一题</button><button v-if="index < routeQuestions.length - 1" class="button primary" :disabled="!done" @click="moveToQuestion(1)">下一题<ArrowRight :size="16"/></button><span v-if="index < routeQuestions.length - 1 && !done" class="pagination-hint">答对本题后可进入下一题</span><StudyLink v-else-if="unlocked" to="/explore" class="button primary">开始山地观察<ArrowRight :size="16"/></StudyLink></div>
    </div></div>
  </section></div>
  <section v-if="unlocked" class="learning-entry"><div><h2>带着方法，研究森林</h2><p>你已练习寻找形态线索、使用辅助信息和核验证据。</p></div><StudyLink to="/explore" class="button primary">开始山地观察<ArrowRight :size="16"/></StudyLink><StudyLink to="/inquiry" class="button secondary">查看专题问题<ArrowRight :size="16"/></StudyLink></section>
  <dialog ref="zoom" class="standard-dialog method-image-dialog" aria-label="图片放大" @click="($event.target === zoom) && zoom?.close()"><div class="dialog-toolbar"><h2>{{ enlarged?.caption }}</h2><button class="icon-button" aria-label="关闭图片放大" @click="zoom?.close()"><X :size="20"/></button></div><template v-if="enlarged"><CourseImage :src="enlarged.path" :alt="enlarged.caption"/><p class="media-kind">{{ assetLabel(enlarged) }}</p><p class="source-line">{{ enlarged.creator }} · {{ enlarged.license }}</p><p>{{ enlarged.notes }}</p></template></dialog>
  <dialog ref="help" class="standard-dialog" aria-labelledby="method-card-title" @click="($event.target === help) && help?.close()"><div class="dialog-toolbar"><h2 id="method-card-title">{{ selectedCard.title }}</h2><button class="icon-button" aria-label="关闭知识卡" @click="help?.close()"><X :size="20"/></button></div><p>{{ selectedCard.body }}</p><p v-if="selectedCard.display_note">{{ selectedCard.display_note }}</p><p class="source-line">来源：{{ cardSources(selectedCard) }}</p><div class="method-images"><figure v-for="asset in cardAssets" :key="asset.asset_id"><button class="method-image-button" :aria-label="`放大${asset.caption}`" @click="enlarge(asset)"><CourseImage :src="asset.path" :alt="asset.caption"/><span><Maximize2 :size="15"/>局部放大</span></button><figcaption><strong>{{ asset.caption }}</strong><span class="media-kind">{{ assetLabel(asset) }}</span><span class="source-line">{{ asset.creator }} · {{ asset.license }}</span><a v-if="safeSource(asset.source_url)" :href="safeSource(asset.source_url)" target="_blank" rel="noopener noreferrer">图片来源</a></figcaption></figure></div></dialog>
</template>
