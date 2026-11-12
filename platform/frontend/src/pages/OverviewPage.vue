<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowDown, ArrowRight, BookOpenCheck, FileStack, FolderOpen, NotebookPen } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { formatDate } from '../api'
import { introVideos } from '../course/introVideos'
import { studyModules, studyTools, useStudyModules } from '../modules'
import IntroVideo from '../components/IntroVideo.vue'
import { onboarding, skip, start } from '../onboarding'
import InlineChapter from '../components/InlineChapter.vue'

const store = useFieldworkStore()
const { modules, completed, currentTask } = useStudyModules()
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

const chapterCopy = {
  methods: {
    navigation: '认一棵树',
    heading: ['先认一棵树，', '再读一片森林。'],
    text: '站在林中，先从树形、叶片和树干开始。练习用多种线索核验判断，让每一次辨认都有依据。',
    question: '你看见了什么？哪些细节还需要核实？',
    scene: 'detail',
  },
  explore: {
    navigation: '走进森林',
    heading: ['从林下到林冠，', '把观察放回环境。'],
    text: '在实景、全景和沙盘之间移动视线。再查气候与土壤资料，比较植被的垂直变化，寻找环境与森林之间的联系。',
    question: '同一座山上，植被为什么会有差异？',
    scene: 'floor',
  },
  inquiry: {
    navigation: '寻找线索',
    heading: ['森林的变化，', '留下了什么线索？'],
    text: '从柳杉衰退的问题出发，区分直接可见的现象和有待验证的解释。选择资料、寻找比较对象，把证据放到一起检验。',
    question: '哪些证据支持你的解释？还缺少什么？',
    scene: 'canopy',
  },
  outcomes: {
    navigation: '连起证据',
    heading: ['把零散的发现，', '连成自己的解释。'],
    text: '回到论证板，挑选能支撑观点的证据。写下研究问题、观察与解释，也留下局限和进一步调查的方向。',
    question: '怎样让别人沿着你的证据理解这个判断？',
    scene: 'detail',
  },
  feedback: {
    navigation: '回望变化',
    heading: ['再回望一次，', '你的判断改变了吗？'],
    text: '把最初的想法与现在的解释放在一起。回看哪份证据改变了你的判断，把新的问题留给下一次考察。',
    question: '走出森林时，你还想继续追问什么？',
    scene: 'floor',
  },
} as const

const chapters = computed(() => modules.value.map(item => ({ ...item, ...chapterCopy[item.id] })))
const scenes = [
  { id: 'detail', src: '/media/forest-detail.webp', caption: '树干与周边植被' },
  { id: 'floor', src: '/media/forest-floor.webp', caption: '林下与地表' },
  { id: 'canopy', src: '/media/forest-canopy.webp', caption: '仰视林冠' },
]
const journey = ref<HTMLElement>()
const activeChapter = ref(0)
const sceneProgress = ref(0)
const activeScene = computed(() => chapters.value[activeChapter.value]!.scene)
const sceneCaption = computed(() => scenes.find(scene => scene.id === activeScene.value)!.caption)
let frame = 0
let motionPreference: MediaQueryList | undefined

function updateStory() {
  frame = 0
  if (!journey.value) return
  const sections = journey.value.querySelectorAll<HTMLElement>('.story-chapter')
  const readingLine = window.innerHeight * .55
  let chapterIndex = 0
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= readingLine) chapterIndex = index
  })
  activeChapter.value = chapterIndex
  const bounds = journey.value.getBoundingClientRect()
  const distance = Math.max(1, bounds.height - window.innerHeight)
  sceneProgress.value = motionPreference?.matches ? 0 : Math.min(1, Math.max(0, -bounds.top / distance))
}

function scheduleStory() {
  if (!frame) frame = requestAnimationFrame(updateStory)
}

onMounted(async () => {
  motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
  motionPreference.addEventListener('change', scheduleStory)
  window.addEventListener('scroll', scheduleStory, { passive: true })
  window.addEventListener('resize', scheduleStory)
  await nextTick()
  if (/^#(?:chapter-|activity-|reflection-text$)/.test(location.hash)) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' })
  }
  scheduleStory()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  motionPreference?.removeEventListener('change', scheduleStory)
  window.removeEventListener('scroll', scheduleStory)
  window.removeEventListener('resize', scheduleStory)
})
</script>

<template>
  <section class="overview-banner story-prologue" aria-labelledby="overview-title">
    <img class="story-cover" src="/media/forest-canopy.webp" alt="团队拍摄的天目山林冠，阳光从枝叶间透过" fetchpriority="high" />
    <div class="story-prologue-copy">
      <p class="story-location">西天目山自然地理研学</p>
      <h1 id="overview-title">天目<span>·</span>寻境</h1>
      <p class="story-opening">一座山，一片森林。<br />那些正在发生的变化，藏着怎样的线索？</p>
      <div class="story-prologue-actions">
        <a class="story-button" href="#chapter-methods">沿着故事出发<ArrowDown :size="18" /></a>
        <StudyLink :to="allComplete ? '/feedback' : currentTask.target" class="story-resume">继续我的研学<ArrowRight :size="16" /></StudyLink>
      </div>
    </div>
    <div class="story-prologue-bottom">
      <a href="#study-route" class="story-scroll"><span>向下，走进森林</span><ArrowDown :size="17" /></a>
      <span>团队实拍 · 仰视林冠</span>
    </div>
  </section>

  <section class="story-departure" aria-label="研学起点">
    <div class="story-departure-heading">
      <p class="story-location">从一份观察开始</p>
      <h2>带着问题，<br />走进这片森林。</h2>
      <section v-if="onboarding.status === 'new'" class="welcome-strip" aria-labelledby="welcome-title">
        <h3 id="welcome-title">第一次来？三步熟悉研学路线和工具</h3>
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

  <nav id="study-route" class="story-index" aria-label="研学故事章节">
    <ol role="list">
      <li v-for="(item, index) in chapters" :key="item.id">
        <a :href="`#chapter-${item.id}`" class="module-card" :class="{ done: item.done }" :aria-current="activeChapter === index ? 'location' : undefined">
          <span>{{ item.number }}</span>{{ item.navigation }}<span v-if="item.done" class="story-complete">已完成</span>
        </a>
      </li>
    </ol>
  </nav>

  <div ref="journey" class="story-journey" :style="{ '--story-progress': sceneProgress }">
    <div class="story-scene" aria-hidden="true">
      <img v-for="scene in scenes" :key="scene.id" :src="scene.src" alt="" class="story-scene-image" :class="{ active: scene.id === activeScene }" />
      <div class="story-scene-caption"><span>{{ chapters[activeChapter]!.number }} / 05</span><span>{{ sceneCaption }}</span><small>团队实拍</small></div>
      <div class="story-reading-progress"><span /></div>
    </div>
    <div class="story-chapters">
      <article v-for="(item, index) in chapters" :id="`chapter-${item.id}`" :key="item.id" class="story-chapter" :data-chapter="item.id">
        <div class="story-chapter-intro">
        <div class="story-chapter-copy">
          <p class="story-chapter-label"><span>{{ item.number }}</span>{{ item.title }}</p>
          <h2><span v-for="line in item.heading" :key="line">{{ line }}</span></h2>
          <p class="story-chapter-text">{{ item.text }}</p>
          <p class="story-chapter-question">{{ item.question }}</p>
          <a :href="`#activity-${item.id}`" class="story-button">在本章完成{{ item.title }}<ArrowDown :size="18" /></a>
          <p class="story-chapter-output"><strong>这一章，留下什么</strong>{{ item.output }}</p>
        </div>
        </div>
        <section :id="`activity-${item.id}`" class="story-activity" :aria-label="`${item.title}学习活动`">
          <InlineChapter :chapter="item.id" />
          <a v-if="index < chapters.length - 1" :href="`#chapter-${chapters[index + 1]!.id}`" class="inline-next-chapter">继续下一章 · {{ chapters[index + 1]!.title }}<ArrowDown :size="17" /></a>
        </section>
      </article>
    </div>
  </div>

  <section class="story-ledger">
    <div class="story-ledger-heading">
      <p class="story-location">把发现带回来</p>
      <h2>故事的下一页，<br />写在你的记录里。</h2>
      <p>回到观察、资料和论证中，让每一个解释都能找到来处。</p>
    </div>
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
</template>
