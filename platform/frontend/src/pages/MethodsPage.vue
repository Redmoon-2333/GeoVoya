<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useActivityRoute, useActivityRouter } from '../inlineStudy'
import { ArrowLeft, ArrowRight, BookOpen, Check, Download, Maximize2, X } from 'lucide-vue-next'
import { methodProgress as progress, useStudyModules } from '../modules'
import { downloadText } from '../curriculum'
import { methods, matchesAnswer, assetLabel, safeSource, describeAnswer, type MethodAsset } from '../course/methods'
import { backpackOpen, checkPlantScroll, plantBagOpen, plantGiftOpen, plantScrollClaimed } from '../course/plantBook'
import CourseImage from '../components/CourseImage.vue'
import MethodSorting from '../components/MethodSorting.vue'
import TaskBrief from '../components/TaskBrief.vue'
import { answerHistory, reactToStudy, recordAnswer, useGuideDraft } from '../companion'
const route = useActivityRoute(), router = useActivityRouter()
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
const cards = computed(() => question.value.card_ids.map(id => methods.cards.find(card => card.card_id === id)!))
const assets = computed(() => question.value.asset_ids.map(id => methods.assets.find(a => a.asset_id === id)!))
const answer = ref<string[]>([]), pairings = ref<Record<string, string>>({}), feedback = ref<boolean | null>(null)
const attempts = computed(() => progress.value.attempt_count[selectedId.value] || 0)
const { methodCount: completed } = useStudyModules()
const unlocked = computed(() => completed.value === methods.default_route.length)
async function openPlantAtlas() {
  try {
    if (!await checkPlantScroll()) {
      plantGiftOpen.value = true
      return
    }
  } catch { /* The reader displays a retry message if storage is unavailable. */ }
  backpackOpen.value = true
  plantBagOpen.value = true
}
const panorama = computed(() => ({path:'/',query:route.query.demo ? {demo:route.query.demo} : {}, hash:'#experience-03'}))
const index = computed(() => routeQuestions.value.indexOf(selectedId.value))
const zoom = ref<HTMLDialogElement>(), enlarged = ref<MethodAsset>()
const help = ref<HTMLDialogElement>(), selectedCard = ref(methods.cards[0]!)
const cardAssets = computed(() => selectedCard.value.asset_ids.map(id => methods.assets.find(asset => asset.asset_id === id)!))
const ready = computed(() => question.value.type === 'match' ? question.value.options.every(option => pairings.value[option.id]) : answer.value.length > 0)
const targets = computed(() => question.value.targets ?? [])
const review = computed(() => {
  const keys = question.value.answer_keys
  if (feedback.value !== false || attempts.value < 2 || Array.isArray(keys)) return []
  return Object.keys(keys).filter(key => pairings.value[key] !== keys[key])
})
function caption(asset: MethodAsset) {
  const label = targets.value.find(target => target.id === asset.asset_id)?.text
  return label ? `${label} · ${asset.caption}` : asset.caption
}
const done = computed(() => progress.value.completed_question_ids.includes(selectedId.value))
const brief = computed(() => {
  const type = question.value.type
  const kind = type === 'multi' ? '多选题' : type === 'match' ? '笔记归类' : '单选题'
  const goal = type === 'multi' ? '选出所有符合记录的描述。' : type === 'match' ? '拖动笔记序号到对应栏目。' : '选出证据最充分的一项。'
  const how = type === 'match' ? '也可先点序号再点栏目，或用下拉框。每栏可放多条。' : '作答后点「检查答案」，需要时可展开知识卡。'
  const state = feedback.value === true ? '回答正确' : feedback.value === false ? '再试一次' : done.value ? '已完成' : ready.value ? '可以检查了' : '尚未作答'
  const tone: 'idle' | 'ready' | 'done' | 'retry' = feedback.value === true || (feedback.value === null && done.value) ? 'done' : feedback.value === false ? 'retry' : ready.value ? 'ready' : 'idle'
  return { kind, goal, how, state, tone }
})
watch(selectedId, id => {
  answer.value = []; pairings.value = {}; feedback.value = null; showCards.value = false
  if (route.query.question !== id) router.replace({ query: { ...route.query, question: id } })
}, { immediate: true })
function selectRoute(name: string) { selectedRoute.value = name; selectedId.value = routeQuestions.value[0]!; atlasOpen.value = false }
function selectQuestion(id: string) { selectedId.value = id }
function changed() { feedback.value = null }
function currentAnswer() {
  return question.value.type === 'match' ? { ...pairings.value } : [...answer.value]
}
// 小目可以看到学生读到的材料和分栏选择。评分用的答案只留在本地。
useGuideDraft('/methods', () => ({
  label: '当前作答',
  saved: feedback.value !== null || (!answer.value.length && !Object.keys(pairings.value).length),
  data: {
    question_id: selectedId.value, route_name: selectedRoute.value, answer: currentAnswer(),
    observation: question.value.observation, records: question.value.records,
    images: assets.value.map(caption), targets: targets.value,
    checked: feedback.value !== null, correct: feedback.value,
  },
}))
function submit() {
  if (!ready.value) return
  const wasComplete = progress.value.completed_question_ids.includes(selectedId.value)
  const wasUnlocked = unlocked.value
  progress.value.attempt_count[selectedId.value] = attempts.value + 1
  const response = currentAnswer()
  const correct = matchesAnswer(question.value, response)
  feedback.value = correct
  if (correct && !progress.value.completed_question_ids.includes(selectedId.value)) progress.value.completed_question_ids.push(selectedId.value)
  if (!correct && attempts.value >= 2) { showCards.value = true; cards.value.forEach(visitCard) }
  const attempt = { question_id: selectedId.value, answer: response, correct, attempted_at: new Date().toISOString(), version: methods.version }
  recordAnswer(attempt)
  const earned = correct && !wasUnlocked && unlocked.value && !plantScrollClaimed.value
  if (earned) plantGiftOpen.value = true
  reactToStudy(correct ? wasComplete ? 'proud' : 'celebrate' : 'encourage', correct ? earned ? '十道入门题全部完成了！收下这卷天目山植物图鉴吧。' : wasComplete ? '这次也答对了，继续保持！' : `Excellent！${question.value.feedback_correct}` : attempts.value < 2 ? question.value.hint_1 : question.value.hint_2)
}
function visitCard(card: typeof selectedCard.value) { if (!progress.value.visited_card_ids.includes(card.card_id)) progress.value.visited_card_ids.push(card.card_id) }
function cardSources(card: typeof selectedCard.value) { return card.source_ids.map(id => methods.references.find(reference => reference.id === id)?.title || id).join('；') }
function openCard(card: typeof selectedCard.value) { selectedCard.value = card; visitCard(card); help.value?.showModal() }
function enlarge(asset: MethodAsset) { enlarged.value = asset; zoom.value?.showModal() }
function exportProgress() {
  const completed = progress.value.completed_question_ids
  const attempts = progress.value.attempt_count
  const lines = methods.questions.map(q =>
    `- ${q.module} · ${q.prompt} ${completed.includes(q.question_id) ? '已完成' : '未完成'}，尝试 ${attempts[q.question_id] || 0} 次`)
  const titles = methods.cards.filter(card => progress.value.visited_card_ids.includes(card.card_id)).map(card => card.title)
  const history = answerHistory.value.map(attempt => {
    const question = methods.questions.find(q => q.question_id === attempt.question_id)
    // 旧记录的选项字母可能已对应新内容。保留当时的结果，避免把旧选择解释成新题答案。
    const detail = question && 'version' in attempt && attempt.version === methods.version
      ? `${question.prompt} ${describeAnswer(question, attempt.answer)}`
      : `旧版练习 · ${question?.module || '植物观察'}`
    return `- ${new Date(attempt.attempted_at).toLocaleString('zh-CN')} · ${detail} · ${attempt.correct ? '正确' : '需调整'}`
  })
  downloadText('望闻问切-学习记录.md', [
    '# 望闻问切学习记录', '', ...lines, '', '## 已阅读的知识卡', '', titles.join('、') || '暂无',
    '', '## 最近作答', '', ...history,
  ].join('\n'))
}
</script>
<template>
  <div class="page-heading"><div><StudyHeading><span class="step-number">01</span> 望闻问切</StudyHeading><p>先整体、再局部，用多种线索核验判断。</p></div><button class="button secondary" @click="exportProgress"><Download :size="16"/>导出学习记录</button></div>
  <div class="methods-progress"><span>入门学习 {{ completed }} / {{ methods.default_route.length }}</span><progress :value="completed" :max="methods.default_route.length" aria-label="入门任务完成进度"/><button class="text-link" :disabled="!unlocked" @click="atlasOpen = !atlasOpen"><BookOpen :size="16"/>{{ unlocked ? (atlasOpen ? '收起方法图鉴' : '打开方法图鉴') : '完成入门学习后解锁图鉴' }}</button></div>

  <div class="method-route-choice"><button class="text-link" :aria-pressed="selectedRoute === '入门学习'" @click="selectRoute('入门学习')">入门学习</button><details class="method-cases" :open="selectedRoute !== '入门学习'"><summary>拓展植物案例</summary><nav class="tab-bar methods-tabs" aria-label="植物观察案例"><button v-for="route in methods.case_tabs" :key="route.name" :class="{ active: selectedRoute === route.name }" :aria-pressed="selectedRoute === route.name" @click="selectRoute(route.name)">{{ route.name }}</button></nav></details></div>
  <section v-if="atlasOpen && unlocked" class="method-atlas"><h2>方法图鉴</h2><p class="muted small">按需要回看术语和案例。</p><div class="atlas-links"><button v-for="card in methods.cards" :key="card.card_id" class="button secondary compact" @click="openCard(card)">{{ card.module }} · {{ card.title }}</button></div><div class="atlas-links"><button v-for="asset in methods.assets.filter(a => a.asset_id.startsWith('R-'))" :key="asset.asset_id" class="button subtle" @click="enlarge(asset)">{{ asset.caption }}<Maximize2 :size="15"/></button></div></section>
  <div class="methods-layout"><aside class="method-steps"><details class="method-task-list" :open="taskListOpen" @toggle="taskListOpen = ($event.target as HTMLDetailsElement).open"><summary>学习任务 · {{ index + 1 }} / {{ routeQuestions.length }}</summary><div class="method-index"><button v-for="(id, i) in routeQuestions" :key="id" :class="{ active: selectedId === id }" :aria-current="selectedId === id ? 'step' : undefined" @click="selectQuestion(id)"><span>{{ i + 1 }}</span><strong>{{ methods.questions.find(q => q.question_id === id)?.prompt }}</strong><Check v-if="progress.completed_question_ids.includes(id)" :size="16"/></button></div></details><div class="method-reminder">不品尝未知植物，不采摘、剥皮或损伤保护植物。</div></aside>
  <section :key="question.question_id" class="method-task"><div class="section-heading"><span class="status-tag green">{{ question.module }} · {{ index + 1 }} / {{ routeQuestions.length }}</span><span v-if="progress.completed_question_ids.includes(selectedId)" class="status-tag green">已完成</span></div><h2>{{ question.prompt }}</h2><p class="method-prompt">{{ question.observation }}</p>
    <div class="method-exercise"><div class="method-specimen"><div class="method-images" :class="{ multiple: assets.length > 1, comparison: assets.length === 2 }"><figure v-for="asset in assets" :key="asset.asset_id"><button class="method-image-button" :aria-label="`放大${caption(asset)}`" @click="enlarge(asset)"><CourseImage :src="asset.path" :alt="caption(asset)"/><span><Maximize2 :size="15"/>局部放大</span></button><figcaption><strong>{{ caption(asset) }}</strong><span class="media-kind">{{ assetLabel(asset) }}</span></figcaption><details class="source-details"><summary>图片来源与署名</summary><p>{{ asset.creator }} · <a v-if="safeSource(asset.license_url)" :href="safeSource(asset.license_url)" target="_blank" rel="noopener noreferrer">{{ asset.license }}</a><span v-else>{{ asset.license }}</span></p><a v-if="safeSource(asset.source_url)" :href="safeSource(asset.source_url)" class="text-link small" target="_blank" rel="noopener noreferrer">查看原始来源</a><p v-if="asset.notes">{{ asset.notes }}</p></details></figure></div>
    <div v-if="question.records?.length" class="method-records">
      <details v-for="record in question.records" :key="record.title">
        <summary>{{ record.title }}</summary>
        <p>{{ record.body }}</p>
      </details>
    </div>
    <details class="method-cards" :open="showCards" @toggle="($event.target as HTMLDetailsElement).open && cards.forEach(visitCard)"><summary>{{ question.module === '闻' ? '查看闻香知识卡' : '查看知识卡' }}</summary><article v-for="card in cards" :key="card.card_id"><h3>{{ card.title }}</h3><p>{{ card.body }}</p><strong v-if="card.display_note">{{ card.display_note }}</strong><p class="source-line">来源：{{ cardSources(card) }}</p></article><div class="atlas-links"><button v-for="card in methods.cards.filter(c => c.card_id.startsWith('B'))" :key="card.card_id" class="text-link small" @click="openCard(card)">{{ card.title }}</button></div></details>
    </div>
    <div class="method-response">
      <TaskBrief v-bind="brief" />
      <form class="method-answer" @submit.prevent="submit">
        <MethodSorting v-if="question.type === 'match'" v-model="pairings" :options="question.options"
          :targets="targets" :review="review" @update:model-value="changed"/>
        <fieldset v-else>
          <legend class="sr-only">{{ question.type === 'multi' ? '多选题 · 请选择所有符合的选项' : '单选题' }}</legend>
          <label v-for="option in question.options" :key="option.id" class="method-option">
            <input v-if="question.type === 'single'" type="radio" name="method-answer" :checked="answer.includes(option.id)" @change="answer = [option.id]; changed()"/>
            <input v-else v-model="answer" type="checkbox" :value="option.id" @change="changed"/>
            <span>{{ option.text }}</span>
          </label>
        </fieldset>
        <div class="form-actions">
          <button type="submit" class="button primary" :disabled="!ready">检查答案</button>
          <span class="muted small">已尝试 {{ attempts }} 次</span>
        </div>
      </form>
    <div v-if="feedback !== null" class="method-result" :class="{ correct: feedback }" role="status"><h3>{{ feedback ? '回答正确' : '再观察一下' }}</h3><p>{{ feedback ? question.feedback_correct : attempts < 2 ? question.hint_1 : question.hint_2 }}</p><p v-if="!feedback && attempts >= 2">{{ question.feedback_wrong }}</p></div>
    <div class="method-pagination"><button class="button secondary" :disabled="index === 0" @click="selectedId = routeQuestions[index - 1]!"><ArrowLeft :size="16"/>上一题</button><button v-if="index < routeQuestions.length - 1" class="button primary" :disabled="!done" @click="selectedId = routeQuestions[index + 1]!">下一题<ArrowRight :size="16"/></button><span v-if="index < routeQuestions.length - 1 && !done" class="pagination-hint">答对本题后可进入下一题</span></div>
    </div></div>
  </section></div>
  <section v-if="unlocked" class="learning-entry plant-gift">
    <button class="herb-roll" :aria-label="plantScrollClaimed ? '展开植物图鉴' : '领取植物图鉴'" @click="openPlantAtlas">
      <span class="herb-silk">植物图鉴<span>启</span></span>
    </button>
    <div><small>天目山来礼 · {{plantScrollClaimed ? '已收入研学背包' : '待领取'}}</small><h2>{{plantScrollClaimed ? '展开你的植物图鉴' : '领取你的植物图鉴'}}</h2><p>卷中收录六种植物的辨识图页。走进阳坡后，随时从顶部背包添上自己的照片和观察。</p>
      <StudyLink :to="panorama" class="button secondary">进入 720 云阳坡全景<ArrowRight :size="16"/></StudyLink>
    </div>
  </section>
  <dialog ref="zoom" class="standard-dialog method-image-dialog" aria-label="图片放大" @click="($event.target === zoom) && zoom?.close()"><div class="dialog-toolbar"><h2>{{ enlarged && caption(enlarged) }}</h2><button class="icon-button" aria-label="关闭图片放大" @click="zoom?.close()"><X :size="20"/></button></div><template v-if="enlarged"><CourseImage :src="enlarged.path" :alt="caption(enlarged)"/><p class="media-kind">{{ assetLabel(enlarged) }}</p><p class="source-line">{{ enlarged.creator }} · {{ enlarged.license }}</p><p>{{ enlarged.notes }}</p></template></dialog>
  <dialog ref="help" class="standard-dialog" aria-labelledby="method-card-title" @click="($event.target === help) && help?.close()"><div class="dialog-toolbar"><h2 id="method-card-title">{{ selectedCard.title }}</h2><button class="icon-button" aria-label="关闭知识卡" @click="help?.close()"><X :size="20"/></button></div><p>{{ selectedCard.body }}</p><p v-if="selectedCard.display_note">{{ selectedCard.display_note }}</p><p class="source-line">来源：{{ cardSources(selectedCard) }}</p><div class="method-images"><figure v-for="asset in cardAssets" :key="asset.asset_id"><button class="method-image-button" :aria-label="`放大${asset.caption}`" @click="enlarge(asset)"><CourseImage :src="asset.path" :alt="asset.caption"/><span><Maximize2 :size="15"/>局部放大</span></button><figcaption><strong>{{ asset.caption }}</strong><span class="media-kind">{{ assetLabel(asset) }}</span><span class="source-line">{{ asset.creator }} · {{ asset.license }}</span><a v-if="safeSource(asset.source_url)" :href="safeSource(asset.source_url)" target="_blank" rel="noopener noreferrer">图片来源</a></figcaption></figure></div></dialog>
  <div class="lesson-continuation"><StudyLink to="/geography/quadrat" class="text-link">把识别方法用于三里亭样方调查 →</StudyLink></div>
</template>
<style scoped>
.method-images.comparison { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.plant-gift{position:relative;padding:22px clamp(20px,4vw,40px);color:#304435;background:linear-gradient(90deg,#aa8b58 0,#ecdfbc 1.7%,#faf1d5 5%,#eee1c2 94%,#b79c69 99%,#887348);border-block:3px double #aa9467}
.plant-gift h2{font-family:var(--kai,serif);color:#304435}.plant-gift p,.plant-gift small{color:#526149}
.plant-gift .herb-roll{position:relative;display:grid;place-items:center;flex:none;width:104px;height:160px;padding:4px 10px;cursor:pointer;color:#f4e4bf;border:0;background:none;transition:transform .25s}
.herb-roll::before,.herb-roll::after{content:"";position:absolute;inset:0 0 auto;height:10px;border-radius:4px;background:linear-gradient(#49351f,#a3804e 30%,#e6c589 49%,#795a35 76%,#4c3825);box-shadow:1px 2px 3px #35271c55}
.herb-roll::after{inset:auto 0 0}.herb-silk{display:flex;align-items:center;justify-content:center;gap:7px;writing-mode:vertical-rl;height:100%;width:100%;border:3px double #c9ae77;box-shadow:3px 4px 8px #312c2250;background:repeating-linear-gradient(90deg,#ffffff09 0 1px,transparent 1px 4px),linear-gradient(90deg,#264234,#4b6750 50%,#304d3a);font:400 23px/1.15 var(--kai,serif);letter-spacing:.1em}
.herb-silk span{padding:2px;color:#fff0cf;border:2px double #ecd5b4;background:#914b37;font-size:14px}.herb-roll:hover,.herb-roll:focus-visible{transform:translateY(-3px)}.herb-roll:focus-visible{outline:2px solid #795c32;outline-offset:3px}
@media(max-width:540px){.plant-gift{flex-wrap:nowrap;gap:14px;padding:16px}.plant-gift .herb-roll{width:70px;height:146px}.plant-gift>div{min-width:0}}
@media(prefers-reduced-motion:reduce){.plant-gift .herb-roll{transition:none}}
</style>
