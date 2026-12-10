<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, BookOpen, Compass, Map as MapIcon, PawPrint, X } from 'lucide-vue-next'
import { expeditionStops, methodPlaces, productNotes, type ExpeditionButton, type ExpeditionFace } from '../course/expedition'
import { localProducts, storyScenes } from '../course/chapters'
import { assetLabel, matchesAnswer, methods, safeSource } from '../course/methods'
import { methodProgress, useStudyModules } from '../modules'
import { expeditionGuideQuestion, reactToStudy, recordAnswer, useGuideDraft } from '../companion'
import { useFieldworkStore } from '../stores/fieldwork'
import { expeditionActivity, expeditionActivityPath } from '../inlineStudy'
import ExpeditionFieldSheet from '../components/ExpeditionFieldSheet.vue'
import { reportError } from '../notice'
import { methodPassage, stationPassages } from '../course/expeditionContinuity'
import { bands } from '../curriculum'
import type { createContinuousExpedition } from '../course/continuousExpedition'
import '../expedition.css'

const router = useRouter(), route = useRoute()
const store = useFieldworkStore()
const { modules, completed, methodCount, lessonNotes, observationDone } = useStudyModules()
const canvas = ref<HTMLCanvasElement>()
const sheetLayer = ref<HTMLDivElement>()
const sheetTarget = ref<HTMLElement>()
const map = ref<HTMLDialogElement>()
const sourceDialog = ref<HTMLDialogElement>()
const guideButton = ref<HTMLButtonElement>()
const closeBook = ref<HTMLButtonElement>()
const ready = ref(false), waiting = ref(true), controls = ref(false)
const motion = ref(true), systemReduced = ref(false)
const moves = computed(() => motion.value && !systemReduced.value)
const station = ref(0), exercise = ref(0), feature = ref(0)
const readLetter = ref(false), ending = ref(false), help = ref(false)
const work = computed(() => expeditionActivity(route.query.work))
const workTitle = computed(() => ({
  explore: '实景观察', tianmu: '山地课程笔记', atlas: '地带性图册',
  inquiry: '专题探究', outcomes: '回信与成果', feedback: '学习反思',
  methods: '望闻问切', archive: '科考档案馆', library: '课程资料库',
}[work.value ?? 'explore']))
const filing = ref(false)
const passage = ref('')
const stage = computed(() => expeditionStops[station.value]!)
const fieldDesk = computed(() => {
  const location = stage.value.code
  if (work.value === 'explore' && location === '05' && (!route.query.view || route.query.view === 'photo')) return 'observation'
  if (work.value === 'tianmu' && location === '05A' && (route.query.desk === 'section' || !route.query.page)) return 'section'
  if (work.value === 'inquiry' && location === '08' && route.query.tab === 'workbench') return 'evidence'
  if (work.value === 'outcomes' && location === '11') return 'letter'
  if (work.value === 'feedback' && location === '11') return 'reflection'
  return 'reference'
})
const fieldTitle = computed(() => ({
  observation: '实景取样册', section: '剖面台的带谱笔记', evidence: '巡护取证夹',
  letter: '给下一组的回信', reflection: '回程反思', reference: workTitle.value,
}[fieldDesk.value]))
const chapter = computed(() => storyScenes.find(item => item.code === stage.value.code)!)
const question = computed(() => methods.questions.find(item => item.question_id === methods.default_route[exercise.value])!)
const completedQuestions = computed(() => methodProgress.value.completed_question_ids)
const inQuiz = computed(() => stage.value.code === '03')
watch([inQuiz, question], () => {
  expeditionGuideQuestion.value = inQuiz.value ? question.value.question_id : undefined
}, { immediate: true })
const attempts = computed(() => methodProgress.value.attempt_count[question.value.question_id] ?? 0)
const alreadyPassed = computed(() => completedQuestions.value.includes(question.value.question_id))
const assets = computed(() => inQuiz.value ? question.value.asset_ids.map(id => methods.assets.find(item => item.asset_id === id)!) : [])
const cards = computed(() => inQuiz.value ? methods.cards.filter(card => question.value.card_ids.includes(card.card_id)) : [])
const selections = ref<string[]>([]), pairs = ref<Record<string, string>>({}), source = ref('')
const result = ref<'correct' | 'retry'>()
const full = computed(() => question.value.type === 'match'
  ? question.value.options.every(option => !!pairs.value[option.id])
  : selections.value.length > 0)
const sources = computed(() => question.value.type === 'match' ? [...new Set(Object.values(question.value.answer_keys))].reverse() : [])
const hasAll = computed(() => completed.value === 5)
const archivedLetter = computed(() => store.artifacts
  .filter(artifact => artifact.status === 'archived')
  .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0])
const finalQuote = computed(() => store.data?.reflection?.text?.trim().split(/[。！？\n]/)[0]?.slice(0, 76))
const selectedSample = ref('')
const fieldObservation = computed(() => {
  const saved = store.observations.filter(item => item.fact.trim())
  return saved.find(item => item.node_id === selectedSample.value)
    ?? [...saved].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]
})
const fieldNode = computed(() => store.nodes.find(node => node.id === fieldObservation.value?.node_id))
const journalLine = computed(() => {
  if (station.value >= 9 && store.board.length) return `手记中已有 ${store.board.length} 条论证证据`
  if (station.value >= 5 && fieldObservation.value && fieldNode.value) return `已夹入实景记录 · ${fieldNode.value.title}`
  if (station.value >= 4 && methodCount.value === methods.default_route.length) return '已夹入巡护记录 · 十处线索'
  return readLetter.value ? '随身携带 · 杉林旧照' : ''
})
const remoteTargets: Record<string, string> = {
  observation: '/explore', lesson: '/geography/tianmu?desk=section&page=VE01', globe: '/geography/atlas',
  tea: '/inquiry?theme=tea', inquiry: '/inquiry?tab=workbench&question=symptoms', bamboo: '/inquiry?theme=bamboo',
  relict: '/inquiry?theme=relict', outcomes: '/outcomes', feedback: '/feedback',
  archive: '/archive', library: '/library',
}
function action(id: string, label: string, picked = false): ExpeditionButton { return { id, label, picked } }
const destinationLabels = ['带旧照去认路', '顺石阶到山货铺', '带着见闻进杉林', '去老殿核对旧照',
  '去半山找相近取景', '带样点去看剖面', '顺坡下到茶园', '回到旧照里的杉林',
  '带旧影观察活杉', '带证据去看林缘', '沿林缘去找银杏', '回山口写信']
const next = computed(() => action('next', `${destinationLabels[station.value] ?? '沿山路前进'} →`))

function quizFace(): ExpeditionFace {
  const q = question.value
  const buttons: ExpeditionButton[] = q.type !== 'match'
    ? q.options.map(option => action('option:' + option.id, option.text, selections.value.includes(option.id)))
    : [
        ...sources.value.map((id, i) => {
          const asset = assets.value.find(item => item.asset_id === id)
          return { ...action('source:' + id, asset ? `样片 ${'ABC'[i]}` : id, source.value === id), image: asset?.path }
        }),
        ...q.options.map(option => {
          const assigned = pairs.value[option.id]
          const tag = q.question_id === 'L3' && assigned ? '样片 ' + 'ABC'[sources.value.indexOf(assigned)] : assigned
          return { ...action('slot:' + option.id, tag ? `${option.text} · ${tag}` : option.text, !!assigned), disabled: !source.value }
        }),
      ]
  if (result.value !== 'correct') buttons.push({ ...action('check', '检查答案'), disabled: !full.value })
  buttons.push(action('help', '翻看资料与提示'))
  if (alreadyPassed.value) buttons.push(action('advance', exercise.value === methods.default_route.length - 1 ? '带记录去老殿 →' : '前往下一处观察 →'))
  const detail = result.value === 'correct'
    ? `回答正确。 ${q.feedback_correct}`
    : result.value === 'retry'
      ? `再观察一下。 ${attempts.value < 2 ? q.hint_1 : q.hint_2}`
      : q.type === 'match' ? '先点样片或分类，再点对应的槽位。'
        : q.type === 'multi' ? '选择所有符合的线索，再按下检查扣。' : '点选一枚答案签，再按下检查扣。'
  return {
    id: q.question_id, kind: methodPlaces[exercise.value]![1], title: q.prompt, detail,
    photos: q.question_id === 'L3' ? [] : assets.value.slice(0, 2).map(item => ({ src: item.path, label: item.caption })),
    buttons, result: result.value,
  }
}

const model = computed<ExpeditionFace>(() => {
  if (ending.value) return { id: 'ending', kind: 'return', title: '回信已经留下', buttons: [] }
  if (inQuiz.value) return quizFace()
  const base: ExpeditionFace = { id: stage.value.code, kind: stage.value.kind, title: stage.value.name, feature: feature.value, buttons: [] }
  const f = feature.value
  const branches = (labels: string[]) => labels.map((label, i) => action('feature:' + i, label, f === i))
  switch (stage.value.code) {
    case '00': return { ...base, title: readLetter.value ? '旧荫来信' : '山口接站棚', detail: readLetter.value
      ? '「旧照里，杉树遮住了石阶。今天的光从哪儿照进来？请替我们找一处能复拍的位置。」——上一组同学'
      : '雨停了。小目叼来一只档案袋，封口写着「给下一组进山的人」。', buttons: readLetter.value ? [action('next', '带上照片，去认路 →')] : [action('letter', '拆开档案袋')] }
    case '01': return { ...base, title: '双峰与两泓水', detail: f === 1 ? '两道山脊都已看过。顺着石阶走，山货铺就在前面的檐棚下。' : '先用铜环认出山脊与回程方向，再带旧照去找杉林。',
      photos: [{ src: chapter.value.images![f]!.src, label: chapter.value.images![f]!.caption }], buttons: [...branches(['朝西峰看', '比较东、西峰']), next.value] }
    case '02': return { ...base, title: '摊桌上的六样山货', detail: productNotes[f], buttons: [...branches(localProducts.map(p => p.name)), next.value] }
    case '04': return { ...base, title: '檐下的旧记录', detail: f ? '旧影的拍摄年份已标出。还要去半山找角度相近的实景，把差异记下来。' : '刚才用枝叶、树皮和球果辨过柳杉。现在对照旧影，先核对年代，再找取景线索。',
      photos: f ? [{ src: '/lessons/tianmu/landmarks/dashuwang-2010.webp', label: '老大树王 · 历史影像' }] : [],
      buttons: [...branches(['合上旧手记', '翻起旧手记']), next.value] }
    case '05': {
      const samples = store.nodes.slice(0, 3)
      const sample = samples[f]
      const item = sample && store.resource(sample.resource_id)
      return { ...base, title: '调转取景框看林相', detail: fieldNode.value ? `已经写下「${fieldNode.value.title}」的观察。把这个样点带到剖面台。` : '对照老殿里的旧影，在实景里找一个可复查的细节，写进手记。',
        photos: item ? [{ src: item.thumbnail, label: sample.title }] : [],
        buttons: [...branches(samples.map(node => node.title)), action('observation', '打开原实景并记录'), next.value] }
    }
    case '05A': return { ...base, title: '在沙盘上找回样点', detail: f ? `${bands[f]?.title ?? ''}。把带谱与热量、水分、土壤资料对照，再写进课程笔记。` : fieldNode.value
      ? `手记里带来了「${fieldNode.value.title}」。沿剖面判断周围的坡形和水分条件。` : '比较山脊与沟谷。先找实景样点，再读坡向与带谱资料。',
      buttons: [...bands.map((band, index) => action('band:' + index, band.range, f === index)), action('lesson', '写课程笔记'), action('globe', '翻看全球图册'), next.value] }
    case '06': return { ...base, title: '茶坡往哪里排水', detail: f ? '坡脚容易汇水。带着坡面与坡脚的区别回到杉林，复查水分解释是否站得住。' : lessonNotes.value.length
      ? '刚才在剖面记了坡向和水分。把这条判断带到茶坡，对比两处试种位置。' : '沿坡按下一枚试种签。看坡地上的水可能往哪里走。',
      buttons: [...branches(['对照坡面', '对照坡脚']), action('tea', '查看云雾茶专题'), next.value] }
    case '07': {
      const image = chapter.value.images?.[f]
      return { ...base, title: '同一张照片，第二次看', detail: f ? '这张照片有自己的取景。要判断变化，还缺同地点、同季节的可比记录。' : '沿围栏转动相架，找出旧影和当前实景能对上的地方。',
        photos: image ? [{ src: image.src, label: image.caption }] : [],
        buttons: [...branches(['有日期的历史照片', '项目实景照片']), next.value] }
    }
    case '08': return { ...base, title: '怎样解释树荫变化', records: [store.board.length > 0], detail: f === 2 ? '读已有环境数据时，核对样点与林况记录能否对应。' : fieldNode.value
      ? `从半山带来「${fieldNode.value.title}」的观察。先把事实放进论证板，再写可能的解释。`
      : f ? '先记下可见裂隙或剥落。要解释成因，需要怎样的复查？' : '对照旧影和活杉，分清照片能证明的事实与还需复查的解释。',
      photos: f === 2 ? [] : [{ src: f === 0 ? '/media/forest-canopy.webp' : '/lessons/tianmu/landmarks/cedar-12.webp', label: '课程实景资料' }],
      buttons: [...branches(['林冠', '树干', '生境比较']), { ...action('inquiry', fieldNode.value ? '带观察进论证板' : '打开论证板工作台'), disabled: filing.value }, next.value] }
    case '09': return { ...base, title: '一根笋长在林界外', detail: f ? '剖面示意。竹鞭可能在土层里越过林缘，林外新笋是继续调查的线索。' : '地表上的最后一排竹竿标出眼前林界。掀开剖面，再看看地下。',
      buttons: [...branches(['沿林缘移动', '打开教学剖面']), action('bamboo', '查看毛竹专题'), next.value] }
    case '10': return { ...base, title: '银杏的新枝从哪里来', detail: f ? '看基部新枝是否接在母树上。判断种群更新还需要独立幼苗等资料。' : '从树冠把观测镜向下转。先看清新枝与老树的关系。',
      buttons: [...branches(['观察树冠', '转到银杏基部']), action('relict', '查看孑遗植物专题'), next.value] }
    case '11': return { ...base, title: '把回信留在回程站', records: modules.value.map(module => module.done), detail: hasAll.value ? '观测、调查与回信已交接。拉铃出发前，回看今早云里的两道山脊。' : `已放好 ${completed.value} / 5 项研学记录。翻开桌上的交接册，补写缺少的记录。`,
      buttons: [action('outcomes', '写回信并归档'), action('feedback', '夹入学习反思'), action('map', '翻看五项记录'), { ...action('bell', '拉响回程铃'), disabled: !hasAll.value }] }
  }
  return base
})

function resetAnswer() {
  selections.value = []
  pairs.value = {}
  source.value = ''
  result.value = undefined
  help.value = false
}

function firstUnfinishedQuestion() {
  return Math.max(0, methods.default_route.findIndex(id => !completedQuestions.value.includes(id)))
}

function go(index: number) {
  if (!expeditionStops[index]) return
  if (station.value !== index || ending.value) {
    station.value = index
    feature.value = 0
    ending.value = false
    resetAnswer()
    if (index === 3) exercise.value = firstUnfinishedQuestion()
  }
  if (index > 0) try { sessionStorage.setItem('geovoya:expedition-stop', expeditionStops[index]!.code) } catch { /* Optional continuation. */ }
  map.value?.close()
}
const resume = ref('')
watch([() => route.query.stop, () => route.query.question], ([code, requestedQuestion]) => {
  const index = expeditionStops.findIndex(stop => stop.code === code)
  if (index >= 0) go(index)
  if (index !== 3 || typeof requestedQuestion !== 'string') return
  const requested = methods.default_route.indexOf(requestedQuestion)
  if (requested >= 0 && methods.default_route.slice(0, requested).every(id => completedQuestions.value.includes(id))) {
    exercise.value = requested
    resetAnswer()
  }
}, { immediate: true })

function submit() {
  if (!full.value || result.value === 'correct') return
  const q = question.value
  const answer = q.type === 'match' ? { ...pairs.value } : [...selections.value]
  const correct = matchesAnswer(q, answer)
  methodProgress.value.attempt_count[q.question_id] = attempts.value + 1
  if (correct && !alreadyPassed.value) completedQuestions.value.push(q.question_id)
  recordAnswer({ question_id: q.question_id, answer, correct, attempted_at: new Date().toISOString() })
  result.value = correct ? 'correct' : 'retry'
  if (!correct && attempts.value >= 2) {
    help.value = true
    for (const card of cards.value) if (!methodProgress.value.visited_card_ids.includes(card.card_id)) methodProgress.value.visited_card_ids.push(card.card_id)
  }
  reactToStudy(correct ? 'celebrate' : 'encourage', correct ? q.feedback_correct : attempts.value < 2 ? q.hint_1 : q.hint_2)
}

useGuideDraft('/methods', () => ({
  label: '古道巡护作答', saved: !!result.value || !full.value,
  data: { question_id: question.value.question_id, answer: question.value.type === 'match' ? { ...pairs.value } : [...selections.value], correct: result.value === undefined ? null : result.value === 'correct' },
}))

function openGuide() {
  document.querySelector<HTMLButtonElement>('.xiaomu-launcher')?.click()
}

async function openWork(id: string) {
  const node = store.nodes[feature.value]
  if (id === 'observation' && node) selectedSample.value = node.id
  const url = router.resolve(id === 'observation' && node ? `/explore?node=${node.id}` : remoteTargets[id]!)
  const activity = expeditionActivityPath(url.path)
  if (!activity) return
  const resource = id === 'inquiry' ? fieldNode.value?.resource_id : undefined
  const linkedEvidence = id === 'outcomes'
    ? store.board.find(item => item.theme_id === 'cryptomeria' && store.favorites.some(favorite =>
      favorite.id === item.favorite_id && favorite.resource_id === fieldNode.value?.resource_id))
      ?? store.board.find(item => item.theme_id === 'cryptomeria')
    : undefined
  filing.value = true
  try {
    if (resource && !store.isFavorite(resource)) await store.collect(resource)
    await router.push({
      path: '/', query: {
        ...url.query, demo: route.query.demo, stop: stage.value.code, work: activity,
        ...(resource ? { resource, fromNode: fieldNode.value?.id } : {}),
        ...(linkedEvidence ? { evidence: linkedEvidence.id } : {}),
      },
    })
  } catch (error) { reportError(error) }
  finally { filing.value = false }
}

function closeWork() {
  void router.replace({ path: '/', query: { demo: route.query.demo, stop: stage.value.code } })
}

function closeBookOnEscape(event: KeyboardEvent) {
  if (event.defaultPrevented || (event.target instanceof HTMLElement && event.target.closest('dialog[open]'))) return
  event.preventDefault()
  closeWork()
}

watch(work, async (current, previous) => {
  await nextTick()
  if (current && !previous) requestAnimationFrame(() => closeBook.value?.focus())
  else if (!current && previous) guideButton.value?.focus({ preventScroll: true })
})

let transit: (() => void) | undefined
let queuedMission: string | undefined
function walk(stationIndex: number, questionIndex: number, label: string, commit: () => void, finish = false) {
  if (transit) return
  if (!moves.value || !world?.travel(stationIndex, questionIndex, finish)) { commit(); return }
  transit = commit
  passage.value = label
  last = 0
  schedule()
}

function finishWalk() {
  const commit = transit
  transit = undefined
  passage.value = ''
  world?.finishTravel()
  commit?.()
  if (queuedMission) {
    const mission = queuedMission
    queuedMission = undefined
    missingTask(mission)
  }
}

function travelTo(index: number, after?: () => void, line?: string) {
  const destination = expeditionStops[index]
  if (!destination) return
  map.value?.close()
  const questionIndex = index === 3 && station.value !== 3 ? firstUnfinishedQuestion() : exercise.value
  walk(index, questionIndex, line ?? `沿山径前往${destination.name}`, () => {
    go(index)
    if (after) after()
    else if (route.query.stop !== destination.code || route.query.question) {
      void router.replace({ path: '/', query: { demo: route.query.demo, stop: destination.code } })
    }
  })
}

function interact(id: string) {
  if (passage.value || work.value || filing.value) return
  if (id === 'guide') { openGuide(); return }
  if (id === 'map') { map.value?.showModal(); return }
  if (!model.value.buttons.some(button => button.id === id && !button.disabled)) return
  if (id === 'letter') {
    readLetter.value = true
    try { sessionStorage.setItem('geovoya:expedition-letter', 'read') } catch { /* The letter stays open for this visit. */ }
  }
  else if (id === 'next') {
    const destination = station.value + 1
    travelTo(destination, undefined, stationPassages[station.value]?.text)
  }
  else if (id === 'check') submit()
  else if (id === 'help') {
    help.value = true
    for (const card of cards.value) if (!methodProgress.value.visited_card_ids.includes(card.card_id)) methodProgress.value.visited_card_ids.push(card.card_id)
    sourceDialog.value?.showModal()
  } else if (id === 'bell') {
    if (hasAll.value) {
      if (moves.value) world?.ring()
      walk(station.value, exercise.value, '回信入档，转身回望入山的石阶', () => { ending.value = true }, true)
    }
  }
  else if (id === 'advance') {
    if (!alreadyPassed.value) return
    if (exercise.value === methods.default_route.length - 1) travelTo(4, undefined, stationPassages[station.value]?.text)
    else {
      const nextQuestion = exercise.value + 1
      walk(station.value, nextQuestion, methodPassage(exercise.value)?.text ?? '沿古道继续观察', () => {
        exercise.value = nextQuestion
        resetAnswer()
      })
    }
  } else if (id.startsWith('feature:') || id.startsWith('band:')) feature.value = Number(id.split(':')[1])
  else if (id.startsWith('option:')) {
    const option = id.slice(7)
    if (result.value === 'correct') return
    selections.value = question.value.type === 'single' ? [option] : selections.value.includes(option)
      ? selections.value.filter(value => value !== option) : [...selections.value, option]
    result.value = undefined
  } else if (id.startsWith('source:')) {
    if (result.value !== 'correct') source.value = id.slice(7)
  } else if (id.startsWith('slot:')) {
    if (result.value === 'correct' || !source.value) return
    pairs.value = { ...pairs.value, [id.slice(5)]: source.value }
    source.value = ''
    result.value = undefined
  } else if (remoteTargets[id]) {
    void openWork(id)
  }
}

const taskStops: Record<string, number> = { entrance: 0, methods: 3, explore: 5, inquiry: 9, outcomes: 12, feedback: 12 }
const missingTask = (id: string) => {
  if (transit) { queuedMission = id; return }
  if (id === 'archive' || id === 'library') { void openWork(id); return }
  if (id === 'explore') {
    travelTo(observationDone.value ? 6 : 5, () => interact(observationDone.value ? 'lesson' : 'observation'))
    return
  }
  travelTo(taskStops[id] ?? 0, id === 'entrance' || id === 'methods' ? undefined : () => interact(id))
}
watch(() => route.query.mission, async (mission) => {
  if (typeof mission !== 'string' || !(Object.hasOwn(taskStops, mission) || mission === 'archive' || mission === 'library')) return
  const { mission: _mission, ...query } = route.query
  const failure = await router.replace({ path: '/', query })
  if (!failure) missingTask(mission)
}, { immediate: true })

let world: ReturnType<typeof createContinuousExpedition> | undefined
let observer: ResizeObserver | undefined
let preference: MediaQueryList | undefined
let frame = 0, last = 0, alive = true
let drag: { id: number; x: number; y: number; distance: number } | undefined
function render(now: number) {
  frame = 0
  if (!world || document.hidden) return
  const elapsed = last ? now - last : 17
  if (transit && !moves.value) finishWalk()
  const settled = world.draw(model.value, station.value, exercise.value, elapsed, ending.value, moves.value, !!work.value)
  if (transit && !world.moving) finishWalk()
  last = settled ? 0 : now
  if (!settled) schedule()
}
function schedule() {
  if (world && !frame && !document.hidden) frame = requestAnimationFrame(render)
}
function onVisibility() {
  last = 0
  schedule()
}
function resize() {
  if (!canvas.value || !world) return
  world.resize(canvas.value.clientWidth, canvas.value.clientHeight)
  schedule()
}
function startDrag(event: PointerEvent) {
  if (work.value || transit || event.button !== 0 || event.pointerType === 'touch') return
  canvas.value?.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 }
}
function clickScene(event: PointerEvent) {
  const dragged = drag?.id === event.pointerId && drag.distance > 4
  endDrag()
  if (dragged || event.button !== 0 || !event.isPrimary) return
  const id = world?.pick(event.clientX, event.clientY)
  if (id) interact(id)
}
function endDrag() {
  if (drag && canvas.value?.hasPointerCapture(drag.id)) canvas.value.releasePointerCapture(drag.id)
  drag = undefined
}
function hoverScene(event: PointerEvent) {
  if (drag?.id === event.pointerId) {
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    drag.distance += Math.hypot(dx, dy)
    if (drag.distance > 4) {
      if (canvas.value) canvas.value.style.cursor = 'grabbing'
      world?.offsetView(dx, dy)
    }
    drag.x = event.clientX
    drag.y = event.clientY
    return
  }
  const target = world?.pick(event.clientX, event.clientY)
  const enabled = !work.value && !passage.value && (target === 'guide' || model.value.buttons.some(button => button.id === target && !button.disabled))
  if (canvas.value) canvas.value.style.cursor = enabled ? 'pointer' : 'grab'
}
function loseContext() {
  finishWalk()
  cancelAnimationFrame(frame)
  frame = 0
  world?.dispose()
  world = undefined
  sheetTarget.value = undefined
  ready.value = false
  waiting.value = false
}
function readPreference() { systemReduced.value = !!preference?.matches; schedule() }
watch([model, moves, work], schedule)
watch([station, exercise], async () => {
  await nextTick()
  if (document.activeElement instanceof HTMLElement && document.activeElement.dataset.expeditionAction) guideButton.value?.focus()
})
onMounted(async () => {
  try {
    resume.value = sessionStorage.getItem('geovoya:expedition-stop') || ''
    readLetter.value = sessionStorage.getItem('geovoya:expedition-letter') === 'read'
    motion.value = localStorage.getItem('geovoya:story-motion') !== 'off'
  } catch { /* Persisting preferences is optional. */ }
  preference = matchMedia('(prefers-reduced-motion: reduce)')
  preference.addEventListener('change', readPreference)
  document.addEventListener('visibilitychange', onVisibility)
  readPreference()
  try {
    const { createContinuousExpedition } = await import('../course/continuousExpedition')
    if (!canvas.value || !sheetLayer.value || !alive) return
    const pending = createContinuousExpedition(canvas.value, sheetLayer.value, schedule)
    world = pending
    await pending.load()
    if (!alive || world !== pending) return
    sheetTarget.value = pending.sheetHost
    observer = new ResizeObserver(resize)
    observer.observe(canvas.value)
    resize()
    ready.value = true
  } catch (error) {
    console.warn('三维场景初始化失败，已切换图文模式。', error)
    loseContext()
  } finally { if (alive) waiting.value = false }
})
onBeforeUnmount(() => {
  alive = false
  expeditionGuideQuestion.value = undefined
  cancelAnimationFrame(frame)
  observer?.disconnect()
  preference?.removeEventListener('change', readPreference)
  document.removeEventListener('visibilitychange', onVisibility)
  world?.dispose()
})
watch(motion, value => {
  try { localStorage.setItem('geovoya:story-motion', value ? 'on' : 'off') } catch { /* The active preference still applies. */ }
})
</script>

<template>
  <section class="expedition" :data-webgl="ready" :data-stop="stage.code" :data-question="inQuiz ? question.question_id : undefined" :data-cedar-window="inQuiz && exercise < 2" :data-passage="passage ? 'walking' : undefined" :data-reading="!!work">
    <div class="expedition-sky" />
    <img v-if="!ready" class="expedition-fallback" :src="stage.image" alt="" />
    <canvas ref="canvas" class="expedition-canvas" aria-hidden="true" @pointerdown="startDrag" @pointerup="clickScene" @pointermove="hoverScene" @pointercancel="endDrag" @lostpointercapture="endDrag" @webglcontextlost.prevent="loseContext" />
    <div ref="sheetLayer" class="expedition-sheet-layer" hidden />
    <header class="expedition-heading" :inert="!!passage || !!work">
      <p v-if="station === 0">西天目山 · 一封来自杉林的回信</p>
      <p v-else-if="inQuiz">{{ methodPlaces[exercise]?.[0] }} <small>{{ methodCount }} / 10 已通过</small></p>
      <p v-else>{{ chapter.title }}</p>
      <h1>{{ ending ? '旧荫有回信' : station === 0 ? '旧荫来信' : inQuiz && exercise < 2 ? '雨后古道' : stage.name }}</h1>
      <button v-if="station === 0 && resume && resume !== '00'" class="expedition-resume" type="button" @click="travelTo(expeditionStops.findIndex(stop => stop.code === resume))">继续上次的山行 →</button>
      <section v-if="ending" class="expedition-reply" aria-label="本次交接的回信">
        <small>交给下一组进山的人</small>
        <h2 v-if="archivedLetter">{{ archivedLetter.title }}</h2>
        <p v-if="archivedLetter">{{ archivedLetter.summary }}</p>
        <p class="expedition-quote">「{{ finalQuote || '留待下一组继续查证' }}」</p>
      </section>
      <p v-else-if="journalLine" class="expedition-field-note">{{ journalLine }}</p>
    </header>
    <p v-if="passage" class="expedition-passage-note" role="status">{{ passage }}</p>
    <p v-if="waiting" class="expedition-loading" role="status">山口云雾正在散开…</p>
    <section v-if="!waiting && !ending" class="expedition-object-controls" :class="{ 'controls-collapsed': ready && !controls, 'controls-fallback': !ready }" aria-label="场景物件操作" :inert="!!passage || !!work">
      <h2>{{ model.title }}</h2>
      <p aria-live="polite">{{ model.detail }}</p>
      <div v-if="model.photos?.length" class="expedition-photos">
        <figure v-for="photo in model.photos" :key="photo.src"><img :src="photo.src" :alt="photo.label" /><figcaption>{{ photo.label }}</figcaption></figure>
      </div>
      <div class="expedition-inputs">
        <button v-for="button in model.buttons" :key="button.id" type="button" :data-expedition-action="button.id" :disabled="button.disabled" :aria-pressed="button.picked || undefined" @click="interact(button.id)">
          <img v-if="button.image" :src="button.image" alt="" />{{ button.label }}
        </button>
      </div>
    </section>
    <p v-if="ready && inQuiz && result" class="sr-only" role="status">{{ model.detail }}</p>
    <footer class="expedition-foot" :inert="!!work || !!passage">
      <div class="expedition-foot-links">
        <button v-if="station > 0" type="button" :aria-label="ending ? '返回回程站' : '返回上一站'" @click="travelTo(ending ? station : station - 1)"><ArrowLeft :size="17" /></button>
        <button type="button" @click="map?.showModal()"><MapIcon :size="16" />路线与手记</button>
        <button ref="guideButton" type="button" @click="openGuide"><PawPrint :size="16" />问小目</button>
      </div>
      <div class="expedition-foot-links">
        <button v-if="ready && !ending" type="button" :aria-expanded="controls" @click="controls = !controls">{{ controls ? '收起辅助读题' : '辅助读题' }}</button>
        <button v-if="ready" type="button" @click="world?.resetView()">复位视角</button>
        <button type="button" :aria-pressed="motion" :disabled="systemReduced" @click="motion = !motion"><Compass :size="16" />镜头{{ moves ? '动效' : '静态' }}</button>
      </div>
    </footer>
    <Teleport :to="sheetTarget || 'body'" :disabled="!sheetTarget">
      <aside v-if="work" class="expedition-fieldbook" :class="{ 'expedition-fieldbook-mounted': sheetTarget }"
        :data-mounted-station="sheetTarget ? stage.code : undefined" aria-labelledby="fieldbook-title" @keydown.esc="closeBookOnEscape">
        <header>
          <div><small>{{ stage.name }}</small><h2 id="fieldbook-title">{{ fieldTitle }}</h2></div>
          <button ref="closeBook" class="button secondary compact" type="button" @click="closeWork"><X :size="16" />合上手记</button>
        </header>
        <div class="expedition-fieldbook-pages">
          <ExpeditionFieldSheet :key="`${work}:${fieldDesk}`" :activity="work" :desk="fieldDesk" :band="feature" @band="feature = $event" />
        </div>
      </aside>
    </Teleport>
    <dialog ref="map" class="expedition-dialog" aria-label="路线与研学手记">
      <header><h2>路线与研学手记</h2><button type="button" aria-label="关闭路线" @click="map?.close()"><X :size="20" /></button></header>
      <section class="expedition-map">
        <ol><li v-for="(stop, i) in expeditionStops" :key="stop.code"><button type="button" :aria-current="station === i ? 'location' : undefined" @click="travelTo(i)">{{ stop.name }}</button></li></ol>
        <ul><li v-for="module in modules" :key="module.id"><button type="button" @click="missingTask(module.id)">{{ module.title }} · {{ module.done ? '已保存' : '待完成' }}</button></li></ul>
      </section>
      <RouterLink :to="{ path: '/', query: { view: 'course' } }"><BookOpen :size="16" />打开课程视图与资料库</RouterLink>
    </dialog>
    <dialog ref="sourceDialog" class="expedition-dialog" aria-label="当前题目的课程资料">
      <header><h2>巡护台资料夹</h2><button type="button" aria-label="关闭资料" @click="sourceDialog?.close()"><X :size="20" /></button></header>
      <div v-if="help && inQuiz">
        <p>{{ attempts < 2 ? question.hint_1 : question.hint_2 }}</p>
        <article v-for="card in cards" :key="card.card_id"><h3>{{ card.title }}</h3><p>{{ card.body }}</p><small>{{ card.display_note }}</small></article>
        <ul><li v-for="asset in assets" :key="asset.asset_id">{{ asset.caption }} · {{ assetLabel(asset) }} · {{ asset.creator }} · {{ asset.license }}
          <a v-if="safeSource(asset.source_url)" :href="safeSource(asset.source_url)" target="_blank" rel="noopener noreferrer">原始来源</a>
        </li></ul>
      </div>
    </dialog>
  </section>
</template>
