<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { ArrowDown, ArrowLeft, ArrowRight, BookOpenCheck, Compass, FileStack, FolderOpen, Map as MapIcon, NotebookPen, Sparkles, X } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { formatDate } from '../api'
import { introVideos } from '../course/introVideos'
import { localProducts, storyChapters, storyScenes, type StoryScene } from '../course/chapters'
import { methodProgress, studyModules, studyTools, useStudyModules, type StudyModule } from '../modules'
import { methods } from '../course/methods'
import IntroVideo from '../components/IntroVideo.vue'
import { onboarding, skip, start } from '../onboarding'
import InlineChapter from '../components/InlineChapter.vue'
import StoryStage from '../components/StoryStage.vue'
import StorySceneActivity from '../components/StorySceneActivity.vue'
import JourneyLandscape from '../components/JourneyLandscape.vue'
import { lookAtFeatureKey, observeJourneyKey, type ForestAnchor, type JourneyObservation } from '../course/journeyObservation'

const store = useFieldworkStore()
const { modules, completed, currentTask, methodCount } = useStudyModules()
const passedStations = computed(() => methods.default_route.flatMap((id, index) => methodProgress.value.completed_question_ids.includes(id) ? [index] : []))
const trailComplete = computed(() => methodCount.value === methods.default_route.length)
const nextTree = computed(() => methods.default_route.find(id => !methodProgress.value.completed_question_ids.includes(id)) ?? methods.default_route[0])
const availableVideos = introVideos.filter(video => !!video.src)
const allComplete = computed(() => completed.value === studyModules.length)
const taskAction = computed(() => {
  if (allComplete.value) return '回看学习反馈'
  const item = currentTask.value
  if (item.id === 'explore') return item.target.startsWith('/geography') ? '继续地带性学习' : item.state === 'in_progress' ? '继续实景观察' : '开始山地观察'
  if (item.id === 'inquiry' && !store.favorites.length) return '查看柳杉研究问题'
  if (item.id === 'inquiry') return '继续整理证据'
  if (item.id === 'outcomes' && store.artifacts.length) return '继续完善研究成果'
  if (item.id === 'methods') return item.state === 'in_progress' ? '继续方法学习' : '开始方法学习'
  return item.state === 'in_progress' ? `继续${item.title}` : `开始${item.title}`
})
const stats = computed(() => [
  { title: '观察记录', value: store.observations.length, icon: NotebookPen, href: '/explore' },
  { title: '发现收藏', value: store.favorites.length, icon: FolderOpen, href: '/archive' },
  { title: '论证板证据', value: store.board.length, icon: FileStack, href: '/inquiry?tab=board' },
])

// Each basic task sits inside the scene where the design introduces it.
const taskCopy: Record<StudyModule['id'], { heading: string[]; text: string; question: string }> = {
  methods: {
    heading: ['先认一棵树，', '再读一片森林。'],
    text: '沿古道看柳杉，先从树形、叶片和树干开始。练习用多种线索核验判断，让每一次辨认都有依据。',
    question: '你看见了什么？哪些细节还需要核实？',
  },
  explore: {
    heading: ['从林下到林冠，', '把观察放回环境。'],
    text: '在实景、全景和沙盘之间移动视线。再查气候与土壤资料，重建植被带谱，寻找环境与森林之间的联系。',
    question: '同一座山上，植被为什么会有差异？',
  },
  inquiry: {
    heading: ['森林的变化，', '留下了什么线索？'],
    text: '看树冠、查枝干、读土样。区分直接可见的现象和有待验证的解释，选择资料、寻找比较对象，把证据放到一起检验。',
    question: '哪些证据支持你的解释？还缺少什么？',
  },
  outcomes: {
    heading: ['把零散的发现，', '连成自己的解释。'],
    text: '回到论证板，挑选能支撑观点的证据。写下研究问题、观察与解释，也留下局限和进一步调查的方向。',
    question: '怎样让别人沿着你的证据理解这个判断？',
  },
  feedback: {
    heading: ['再回望一次，', '你的判断改变了吗？'],
    text: '把最初的想法与现在的解释放在一起。回看哪份证据改变了你的判断，把新的问题留给下一次考察。',
    question: '走出山林时，你还想继续追问什么？',
  },
}

const moduleById = computed(() => new Map(modules.value.map(item => [item.id, item])))
const prologue = storyChapters[0]!
const opening = prologue.scenes[0]!
const journeyChapters = storyChapters.slice(1)
const sceneCount = storyChapters.reduce((sum, chapter) => sum + chapter.scenes.length, 0)

function sceneTasks(scene: StoryScene) {
  return (scene.tasks || []).map(id => moduleById.value.get(id)!).filter(Boolean)
}

function chapterTasks(chapter: (typeof storyChapters)[number]) {
  return chapter.scenes.flatMap(sceneTasks)
}

function openGuide() {
  document.querySelector<HTMLButtonElement>('.xiaomu-launcher')?.click()
}

const incomingScene = ref(1)
const transitionProgress = ref(0)
const prologueProgress = ref(0)
const captionCovered = ref(false)
const sceneProgress = ref(0)
const landscapeReady = ref(false)
const landscapeVisible = ref(true)
const focusedActivity = ref('')
const observation = ref<JourneyObservation>()
const forestAnchor = ref<ForestAnchor>()
const revealOnScreen = ref(false)
const journalOnScreen = ref(false)
const skipReveal = ref(false)
const revealLanded = ref(false)
const routeMap = ref<HTMLDialogElement>()
const feature = ref<{ scene: string; offset: number }>()
const currentStop = computed(() => incomingScene.value - Number(transitionProgress.value < .5))
const stop = computed(() => storyScenes[currentStop.value]!)
const cameraPosition = computed(() => {
  if (focusedActivity.value) return currentStop.value
  if (!motion.value) return currentStop.value
  if (feature.value?.scene === stop.value.code) return currentStop.value + feature.value.offset
  return incomingScene.value === 1
    ? Math.max(prologueProgress.value * .61, transitionProgress.value)
    : incomingScene.value - 1 + transitionProgress.value
})
provide(observeJourneyKey, value => { observation.value = value })
provide(lookAtFeatureKey, value => { feature.value = value })
const observingForest = computed(() => focusedActivity.value === 'activity-methods' && observation.value?.intro)

function bringQuestionIntoView() {
  document.querySelector<HTMLElement>('#activity-methods .method-task > h2')?.focus()
}

watch(revealOnScreen, visible => {
  if (!visible) { revealLanded.value = false; skipReveal.value = false }
})

// Scroll motion can be switched off; the system reduced-motion setting always wins.
const MOTION_KEY = 'geovoya:story-motion'
const motionSetting = ref(readMotion())
const systemReduced = ref(false)
const motion = computed(() => motionSetting.value && !systemReduced.value)
function readMotion() {
  try { return localStorage.getItem(MOTION_KEY) !== 'off' } catch { return true }
}
watch(motionSetting, value => {
  try { localStorage.setItem(MOTION_KEY, value ? 'on' : 'off') } catch { /* The choice still applies to this visit. */ }
  scheduleStory()
})

const journey = ref<HTMLElement>()
const chapters = ref<HTMLElement>()
const cover = ref<HTMLElement>()
let frame = 0
let motionPreference: MediaQueryList | undefined
let layoutObserver: ResizeObserver | undefined
let anchors: number[] = []
let activityBounds: { top: number; bottom: number; id: string }[] = []
let journeyTop = 0
let journeyHeight = 0
let coverHeight = 1
let revealBounds: { top: number; bottom: number } | undefined
let journalTop = Infinity
const unit = (value: number) => Math.max(0, Math.min(1, value))

function measureStory() {
  if (!journey.value || !chapters.value) return
  const scroll = window.scrollY
  const bounds = journey.value.getBoundingClientRect()
  journeyTop = bounds.top + scroll
  journeyHeight = bounds.height
  coverHeight = cover.value?.offsetHeight || 1
  anchors = [...chapters.value.querySelectorAll<HTMLElement>('[data-scene]')].map(section => section.getBoundingClientRect().top + scroll)
  activityBounds = [...chapters.value.querySelectorAll<HTMLElement>('.story-activity')].map(panel => {
    const bounds = panel.getBoundingClientRect()
    return { top: bounds.top + scroll, bottom: bounds.bottom + scroll, id: panel.id }
  })
  const reveal = document.getElementById('mountain-reveal')?.getBoundingClientRect()
  revealBounds = reveal ? { top: reveal.top + scroll, bottom: reveal.bottom + scroll } : undefined
  const journal = document.getElementById('field-journal')
  journalTop = journal ? journal.getBoundingClientRect().top + scroll : Infinity
  scheduleStory()
}

function updateStory() {
  frame = 0
  const view = window.innerHeight
  const scroll = window.scrollY
  const next = anchors.findIndex(top => top > scroll + view * .18)
  incomingScene.value = next < 0 ? anchors.length || 1 : next + 1
  // A single viewport-relative window makes all joins reversible, including after an anchor jump.
  transitionProgress.value = next < 0 ? 1 : unit((scroll + view * .88 - anchors[next]!) / (view * .7))
  const captionLine = scroll + view - 60
  captionCovered.value = activityBounds.some(panel => panel.top < captionLine && panel.bottom > captionLine)
  const readingLine = scroll + view * .36
  focusedActivity.value = activityBounds.find(panel => panel.top < readingLine && panel.bottom > readingLine)?.id ?? ''
  revealOnScreen.value = !!revealBounds && trailComplete.value && revealBounds.top <= readingLine && revealBounds.bottom > readingLine
  journalOnScreen.value = readingLine >= journalTop && readingLine < journalTop + view * .8
  landscapeVisible.value = scroll < journeyTop + journeyHeight || journalOnScreen.value
  prologueProgress.value = motion.value ? unit(scroll / coverHeight) : 0
  sceneProgress.value = motion.value ? unit((scroll - journeyTop) / Math.max(1, journeyHeight - view)) : 0
}

function scheduleStory() {
  if (!frame) frame = requestAnimationFrame(updateStory)
}
function syncReducedMotion() {
  systemReduced.value = !!motionPreference?.matches
  scheduleStory()
}

onMounted(async () => {
  motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
  syncReducedMotion()
  motionPreference.addEventListener('change', syncReducedMotion)
  window.addEventListener('scroll', scheduleStory, { passive: true })
  window.addEventListener('resize', measureStory)
  await nextTick()
  measureStory()
  layoutObserver = new ResizeObserver(measureStory)
  const measuredSections = chapters.value?.querySelectorAll('[data-scene], .story-activity') ?? []
  for (const element of [cover.value, document.getElementById('story-departure'), ...measuredSections]) {
    if (element) layoutObserver.observe(element)
  }
  if (/^#(?:chapter-|activity-|scene-|story-|reflection-text$|field-journal$|mountain-(?:reveal|transect)$)/.test(location.hash)) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' })
  }
  scheduleStory()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  layoutObserver?.disconnect()
  motionPreference?.removeEventListener('change', syncReducedMotion)
  window.removeEventListener('scroll', scheduleStory)
  window.removeEventListener('resize', measureStory)
})
</script>

<template>
  <div class="mountain-journey" :data-landscape="landscapeReady ? 'webgl' : 'static'" :data-forest="observingForest" :data-revealing="revealOnScreen">
  <JourneyLandscape :position="cameraPosition" :visible="landscapeVisible" :motion="motion"
    :observation="observingForest ? observation : undefined" :forest-preview="currentStop === 0"
    :passed="passedStations" :revealing="revealOnScreen" :overlooking="journalOnScreen" :skip-reveal="skipReveal"
    @anchor="forestAnchor = $event" @revealed="revealLanded = true" @ready="landscapeReady = $event" />
  <button v-if="observingForest && landscapeReady && forestAnchor && observation" type="button" class="forest-projected-plate"
    :class="{ confirmed: observation.confirmed }" :style="{ '--plate-x': `${forestAnchor.x}%`, '--plate-y': `${forestAnchor.y}%` }" @click="bringQuestionIntoView">
    <span>{{ String(observation.stop + 1).padStart(2, '0') }}</span><strong>{{ observation.confirmed ? '线索已确认' : observation.prompt }}</strong>
  </button>
  <section id="scene-00" ref="cover" class="overview-banner story-prologue" :class="{ 'story-still': !motion }" :style="{ '--prologue-progress': prologueProgress }" aria-labelledby="overview-title">
    <img class="story-cover" :src="opening.images![0]!.src" :alt="opening.images![0]!.caption" fetchpriority="high" />
    <div class="story-cover-mist" aria-hidden="true" />
    <div class="story-prologue-copy">
      <p class="story-location">西天目山自然地理考察</p>
      <h1 id="overview-title">天目<span>·</span>寻境</h1>
      <p class="story-scene-title">穿过杉林，才能看见整座山</p>
      <p class="story-opening">{{ opening.text }}</p>
      <div class="story-prologue-actions">
        <a v-if="trailComplete" class="story-button journey-start" href="#mountain-reveal">走出杉林<ArrowRight :size="18" /></a>
        <StudyLink v-else :to="`/methods?question=${nextTree}`" class="story-button journey-start">进入杉林<ArrowRight :size="18" /></StudyLink>
        <StudyLink :to="allComplete ? '/feedback' : currentTask.target" class="story-resume">继续我的研学<ArrowRight :size="16" /></StudyLink>
        <button type="button" class="story-resume" @click="openGuide"><Sparkles :size="15" />认识 AI 向导小目</button>
      </div>
    </div>
    <div class="story-prologue-bottom">
      <a href="#story-departure" class="story-scroll"><span>向下，展开研学地图</span><ArrowDown :size="17" /></a>
      <span v-if="landscapeReady">原创三维情境 · 西天目山意象</span>
      <span v-else>{{ opening.images![0]!.caption }} · {{ opening.images![0]!.credit }}<template v-if="opening.pending"> · {{ opening.pending }}</template></span>
    </div>
  </section>

  <section id="story-departure" class="story-departure" aria-label="研学起点">
    <div class="story-departure-heading">
      <p class="story-location">{{ prologue.focus }}</p>
      <h2>青年地理考察者，<br />请收下这份邀请。</h2>
      <p class="story-departure-text">{{ prologue.summary }}</p>
      <details class="story-map">
        <summary><MapIcon :size="17" />展开研学地图<small>{{ storyChapters.length }} 章 · {{ sceneCount }} 个场景</small></summary>
        <nav aria-label="研学地图">
          <ol>
            <li v-for="chapter in storyChapters" :key="chapter.id">
              <a :href="chapter.id === 'prologue' ? '#scene-00' : `#story-${chapter.id}`" class="story-map-chapter"><span>{{ chapter.label }}</span><strong>{{ chapter.name }}</strong></a>
              <p>{{ chapter.focus }}</p>
              <div class="story-map-scenes">
                <a v-for="scene in chapter.scenes" :key="scene.code" :href="`#scene-${scene.code}`">{{ scene.code }} {{ scene.title }}</a>
              </div>
              <p v-for="task in chapterTasks(chapter)" :key="task.id" class="story-map-task" :data-state="task.state">本章任务：{{ task.title }} · {{ task.stateLabel }}</p>
            </li>
          </ol>
        </nav>
      </details>
      <button type="button" class="story-motion-toggle" :aria-pressed="motionSetting" :disabled="systemReduced" :title="systemReduced ? '系统已设置减少动态效果' : undefined" @click="motionSetting = !motionSetting">
        <Compass :size="15" />滚动动画：{{ motion ? '开' : '关' }}
      </button>
      <section v-if="onboarding.status === 'new'" class="welcome-strip" aria-labelledby="welcome-title">
        <h3 id="welcome-title">第一次来？三步熟悉研学路线和工具，也可跳过导览</h3>
        <div class="welcome-actions">
          <button class="story-text-button" @click="start()"><BookOpenCheck :size="16" />查看引导</button>
          <button class="story-text-button" @click="skip()">直接开始<ArrowRight :size="15" /></button>
        </div>
      </section>
    </div>
    <section id="current-task" class="current-task" aria-labelledby="current-task-title">
      <div>
        <span class="current-task-label">{{ allComplete ? '研学回顾' : '建议继续' }}</span>
        <h2 id="current-task-title"><span v-if="!allComplete" class="step-number">{{ currentTask.number }}</span>{{ !allComplete ? ' ' : '' }}{{ allComplete ? '五个基础任务都已完成' : currentTask.title }}</h2>
        <p>{{ allComplete ? '回看自己的记录、证据与判断变化。' : currentTask.task }}</p>
      </div>
      <p class="current-task-output"><strong>本步产出</strong>{{ currentTask.output }}</p>
      <StudyLink :to="allComplete ? '/feedback' : currentTask.target" class="button primary">{{ taskAction }}<ArrowRight :size="18" /></StudyLink>
    </section>
  </section>

  <div ref="journey" class="story-journey" :class="{ 'story-still': !motion }" :style="{ '--story-progress': sceneProgress }">
    <StoryStage :incoming="incomingScene" :progress="transitionProgress" :motion="motion" :covered="captionCovered" :landscape="landscapeReady" />
    <div ref="chapters" class="story-chapters">
      <section v-for="chapter in journeyChapters" :id="`story-${chapter.id}`" :key="chapter.id" class="story-chapter-group" :aria-labelledby="`story-${chapter.id}-title`">
        <article v-for="(scene, sceneIndex) in chapter.scenes" :id="`scene-${scene.code}`" :key="scene.code" tabindex="-1" class="story-chapter story-scene-article" :data-scene="scene.code">
          <section v-if="scene.code === '05' && trailComplete" id="mountain-reveal" class="mountain-overlook" aria-labelledby="mountain-reveal-title" :data-landed="revealLanded || !landscapeReady || !motion">
            <img class="overlook-fallback" :src="opening.images![0]!.src" alt="天目山层叠山脊" loading="lazy" />
            <div>
              <p>十处树牌已通过 <span class="overlook-model-label">{{ landscapeReady ? '原创地形意象' : '天目山实景' }}</span></p>
              <h2 id="mountain-reveal-title">看见天目山</h2>
              <p>山脊把雨水分向两边。沿着迎面的坡向上走，观察树木在哪一段改变。</p>
              <div class="overlook-actions">
                <a href="#mountain-transect" class="story-button journey-start">沿样带上山<ArrowDown :size="16" /></a>
                <a href="#activity-methods" class="story-resume">回看杉林树牌</a>
                <button v-if="landscapeReady && motion && !revealLanded && !skipReveal" type="button" class="story-resume" @click="skipReveal = true">跳过镜头</button>
              </div>
            </div>
          </section>
          <div class="story-chapter-intro">
            <div class="story-chapter-copy story-scene-copy">
              <div v-if="sceneIndex === 0" class="story-chapter-kicker">
                <p class="story-chapter-label"><span>{{ chapter.label }}</span>{{ chapter.focus }}</p>
                <h2 :id="`story-${chapter.id}-title`">{{ chapter.name }}</h2>
              </div>
              <p v-else class="story-chapter-label"><span>{{ scene.code }}</span>{{ chapter.name }}</p>
              <h3>{{ scene.title }}</h3>
              <p class="story-chapter-text">{{ scene.text }}</p>
              <p v-if="scene.note" class="story-scene-note">{{ scene.note }}</p>
              <StorySceneActivity :scene="scene" />
              <div v-if="scene.code === '02'" class="story-products" aria-label="临安六样物产">
                <div v-for="group in ['老三宝', '新三宝'] as const" :key="group" class="story-product-group">
                  <strong>{{ group }}</strong>
                  <template v-for="product in localProducts.filter(item => item.group === group)" :key="product.name">
                    <a v-if="product.scene" :href="`#scene-${product.scene}`" class="story-product">{{ product.name }}<small>去 {{ product.scene }}</small></a>
                    <span v-else class="story-product muted-product">{{ product.name }}<small>图鉴待补</small></span>
                  </template>
                </div>
              </div>
              <div v-if="scene.links?.length" class="story-scene-links">
                <StudyLink v-for="link in scene.links" :key="link.to" :to="link.to" class="story-button">{{ link.label }}<ArrowRight :size="16" /></StudyLink>
              </div>
              <figure v-if="scene.code !== '07' && scene.images?.[1]" class="story-scene-thumb"><img :src="scene.images[1].src" :alt="scene.images[1].caption" loading="lazy" /></figure>
              <nav v-if="scene.code === '11'" class="story-scene-activities story-field-trail" aria-label="我的研学足迹">
                <StudyLink v-for="module in modules" :key="module.id" :to="module.target" :data-done="module.done">
                  <span>{{ module.title }}</span><small>{{ module.stateLabel }}</small>
                </StudyLink>
              </nav>
              <p v-if="scene.images?.length" class="story-scene-credits">
                <span v-for="image in scene.images" :key="image.src">图：{{ image.caption }} · <a v-if="image.href" :href="image.href" target="_blank" rel="noopener noreferrer">{{ image.credit }}</a><template v-else>{{ image.credit }}</template></span>
              </p>
              <p v-if="scene.source" class="story-scene-source">来源线索：{{ scene.source }}</p>
              <p v-if="scene.pending" class="story-scene-pending">{{ scene.pending }}</p>
              <a v-if="scene.code === '11'" class="story-button journey-scene-action" href="#field-journal">打开科考手记<ArrowDown :size="16" /></a>
              <a v-else-if="scene.tasks?.[0]" class="story-button journey-scene-action" :href="`#activity-${scene.tasks[0]}`">{{ scene.code === '03' ? '驻足观察与作答' : `打开${sceneTasks(scene)[0]?.title}` }}<ArrowDown :size="16" /></a>
            </div>
          </div>

          <div v-for="task in sceneTasks(scene)" :id="`chapter-${task.id}`" :key="task.id" class="story-task" :data-chapter="task.id">
            <div class="story-chapter-intro story-task-intro">
              <div class="story-chapter-copy">
                <p class="story-chapter-label"><span>{{ task.number }}</span>{{ task.title }}<small>{{ task.stateLabel }}</small></p>
                <h2><span v-for="line in taskCopy[task.id].heading" :key="line">{{ line }}</span></h2>
                <p class="story-chapter-text">{{ taskCopy[task.id].text }}</p>
                <p class="story-chapter-question">{{ taskCopy[task.id].question }}</p>
                <a :href="`#activity-${task.id}`" class="story-button">在本章完成{{ task.title }}<ArrowDown :size="18" /></a>
                <p class="story-chapter-output"><strong>这一章，留下什么</strong>{{ task.output }}</p>
              </div>
            </div>
            <section :id="`activity-${task.id}`" class="story-activity" :aria-label="`${task.title}学习活动`">
              <InlineChapter :chapter="task.id" />
            </section>
          </div>
        </article>
      </section>
    </div>
  </div>

  <section id="field-journal" class="story-ledger" aria-labelledby="field-journal-title">
    <div class="story-ledger-heading">
      <p class="story-location">回到林缘观景台</p>
      <h2 id="field-journal-title">我的科考手记</h2>
      <p>回到观察、资料和论证中，让每一个解释都能找到来处。未完成的场景，可以随时返回探索。</p>
    </div>
    <nav class="journal-route" aria-label="回看考察产出">
      <StudyLink v-for="module in modules" :key="module.id" :to="module.target" :data-done="module.done">
        <span>{{ module.title }}</span><small>{{ module.done ? '已完成' : module.stateLabel }}</small>
      </StudyLink>
    </nav>
    <nav id="module-tools" class="module-tools" aria-label="研学工具">
      <StudyLink v-for="tool in studyTools" :key="tool.path" :to="tool.path"><component :is="tool.icon" :size="19" /><span>{{ tool.title }}</span><ArrowRight :size="16" /></StudyLink>
    </nav>
    <section id="activity-tools" class="story-tools" aria-label="研学档案与课程资料">
      <InlineChapter chapter="tools" />
    </section>
    <div class="overview-title"><h3>我的研学记录</h3><span class="muted small">基础任务完成 {{ completed }} / {{ studyModules.length }}</span></div>
    <div class="stats-row">
      <StudyLink v-for="stat in stats" :key="stat.title" :to="stat.href" class="stat-item"><span class="stat-icon"><component :is="stat.icon" :size="22" /></span><div><strong>{{ stat.value }}<small> 条</small></strong><span>{{ stat.title }}</span></div><ArrowRight :size="17" /></StudyLink>
    </div>
    <section v-if="store.observations.length" class="section-band recent-notes">
      <div class="section-heading"><h3>最近的观察</h3><StudyLink to="/archive" class="text-link">全部档案<ArrowRight :size="15" /></StudyLink></div>
      <StudyLink v-for="item in store.observations.slice(0, 2)" :key="item.id" :to="`/explore?node=${item.node_id}`" class="note-row"><NotebookPen :size="20" /><div><h3>{{ store.node(item.node_id).title }}</h3><p>{{ item.fact }}</p></div><time>{{ formatDate(item.updated_at) }}</time><ArrowRight :size="16" /></StudyLink>
    </section>
    <section v-if="availableVideos.length" class="section-band intro-videos">
      <div class="section-heading"><h3>考察导览</h3></div>
      <div class="intro-video-grid"><IntroVideo v-for="video in availableVideos" :key="video.id" :video="video" /></div>
    </section>
  </section>
  <nav v-if="landscapeVisible && !focusedActivity" class="journey-dock" aria-label="山径站点">
    <a v-if="currentStop > 0" :href="`#scene-${storyScenes[currentStop - 1]!.code}`" aria-label="上一站"><ArrowLeft :size="18" /></a>
    <button type="button" class="journey-dock-route" @click="routeMap?.showModal()"><MapIcon :size="17" /><span>{{ stop.title }}</span><small>{{ currentStop + 1 }}/{{ sceneCount }}</small><span class="sr-only">打开路线</span></button>
    <a v-if="currentStop < sceneCount - 1" :href="`#scene-${storyScenes[currentStop + 1]!.code}`" aria-label="下一站"><ArrowRight :size="18" /></a>
  </nav>
  <dialog ref="routeMap" class="journey-route-dialog" aria-labelledby="journey-route-title" @click.self="routeMap?.close()">
    <header><h2 id="journey-route-title">研学路线</h2><button class="icon-button" type="button" aria-label="关闭路线" @click="routeMap?.close()"><X :size="20" /></button></header>
    <ol>
      <li v-for="scene in storyScenes" :key="scene.code">
        <a :href="`#scene-${scene.code}`" :aria-current="stop.code === scene.code ? 'location' : undefined" @click="routeMap?.close()">
          <span>{{ scene.code }}</span><span>{{ scene.title }}</span><small>{{ scene.chapter.label }}</small>
        </a>
      </li>
    </ol>
    <button type="button" class="journey-route-motion" :aria-pressed="motionSetting" :disabled="systemReduced" @click="motionSetting = !motionSetting"><Compass :size="15" />镜头动效：{{ motion ? '开' : '关' }}</button>
  </dialog>
  </div>
</template>
