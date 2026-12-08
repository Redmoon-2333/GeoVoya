<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowDown, ArrowRight, BookOpenCheck, Compass, FileStack, FolderOpen, Map as MapIcon, NotebookPen, Sparkles } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { formatDate } from '../api'
import { introVideos } from '../course/introVideos'
import { storyChapters, type StoryScene } from '../course/chapters'
import { studyModules, studyTools, useStudyModules, type StudyModule } from '../modules'
import IntroVideo from '../components/IntroVideo.vue'
import { onboarding, skip, start } from '../onboarding'
import SceneFieldwork from '../components/SceneFieldwork.vue'
import { localState } from '../localState'
import InlineChapter from '../components/InlineChapter.vue'

const fieldNotes = localState<Record<string, string>>('scene-field-notes', {})
const store = useFieldworkStore()
const route = useRoute()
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

// Each backdrop is assigned to its scene, with the source and identification shown in the caption.
const sceneArt: Record<string, {src:string;caption:string;credit:string}> = {
  '02': {src:'/story/geography/ginkgo-seed.webp',caption:'临安新三宝 · 白果种子及剖面',credit:'Genet · CC BY-SA 3.0 · 交接图鉴转 WebP'},
  '03': {src:'/story/geography/forest-stone-steps.webp',caption:'古道场景 · 林间石阶',credit:'地理组 12.04'},
  '04': {src:'/story/geography/temple-context.webp',caption:'寺院环境配图 · 建筑地点待核',credit:'地理组 12.04'},
  '05': {src:'/lessons/mountain-weather/assets/site1500.jpg',caption:'1500 米站 · 实地安装照片',credit:'山间寒暖录'},
  '05A': {src:'/lessons/images/a348f4c44bf828a28e42.webp',caption:'林相与植被分异 · 课程图示',credit:'地理组 V11'},
  '06': {src:'/lessons/images/87844033495189d0f5a3.webp',caption:'坡向与生境 · 教学示意',credit:'地理组 V11'},
  '08': {src:'/story/geography/exposed-tree-bark.webp',caption:'树干表面裸露 · 形态观察',credit:'地理组 12.04'},
  '09': {src:'/lessons/images/b167f74f1071464ebb85.webp',caption:'森林剖面 · 地上地下关系示意',credit:'地理组 V11'},
  '10': {src:'/story/geography/ginkgo-leaf.webp',caption:'银杏扇形叶 · 物种辨识照片',credit:'Merlin · CC BY 2.5 · 交接图鉴转 WebP'},
}
const journeyScenes = journeyChapters.flatMap(chapter => chapter.scenes)
const backdrops = journeyScenes.map(scene => ({ code: scene.code, ...(sceneArt[scene.code] || scene.images![0]!) }))
const backdropSources = [...new Set(backdrops.map(item => item.src))]
const activeScene = ref(0)
const turningChapter = ref(0)
const chapterAt = (index: number) => journeyChapters.find(chapter => chapter.scenes.includes(journeyScenes[index]!))
watch(activeScene, (next, last) => { if (chapterAt(next) !== chapterAt(last)) turningChapter.value++ })
const activeBackdrop = computed(() => backdrops[activeScene.value]!)
const invitation = ref<HTMLDetailsElement>()
const routeStops = [[10,64],[32,56],[54,69],[81,60],[88,30],[64,23],[39,32],[14,20]]
const routePaper = ref<HTMLDetailsElement>()
function openInvitation() {
  if (invitation.value) invitation.value.open = true
}
function unfoldRoute() {
  openInvitation()
  if (routePaper.value) routePaper.value.open = true
}
const captionCovered = ref(false)
const sceneProgress = ref(0)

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
let frame = 0
let entranceObserver: IntersectionObserver | undefined
let motionPreference: MediaQueryList | undefined

function updateStory() {
  frame = 0
  if (!journey.value) return
  const readingLine = window.innerHeight * .55
  let sceneIndex = 0
  journey.value.querySelectorAll<HTMLElement>('[data-scene]').forEach((section, index) => {
    if (section.getBoundingClientRect().top <= readingLine) sceneIndex = index
  })
  activeScene.value = sceneIndex
  // The scene caption sits at the viewport bottom; hide it while a translucent activity panel covers that spot.
  const captionLine = window.innerHeight - 60
  captionCovered.value = [...journey.value.querySelectorAll<HTMLElement>('.story-activity, .story-scene-copy, .story-task-intro')].some(panel => {
    const rect = panel.getBoundingClientRect()
    return rect.top < captionLine && rect.bottom > captionLine
  })
  const bounds = journey.value.getBoundingClientRect()
  const distance = Math.max(1, bounds.height - window.innerHeight)
  sceneProgress.value = motion.value ? Math.min(1, Math.max(0, -bounds.top / distance)) : 0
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
  window.addEventListener('resize', scheduleStory)
  await nextTick()
  entranceObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('has-entered')
      entranceObserver?.unobserve(entry.target)
    }
  }, { threshold: .18 })
  document.querySelectorAll('.scroll-landscape').forEach(stage => entranceObserver?.observe(stage))
  if (/^#(?:chapter-|activity-|scene-|story-|reflection-text$)/.test(location.hash)) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' })
  }
  scheduleStory()
})
onBeforeUnmount(() => {
  entranceObserver?.disconnect()
  cancelAnimationFrame(frame)
  motionPreference?.removeEventListener('change', syncReducedMotion)
  window.removeEventListener('scroll', scheduleStory)
  window.removeEventListener('resize', scheduleStory)
})
</script>

<template>
  <div id="scene-00" class="scroll-landscape prologue-landscape" :class="{ animated: motion }"><section class="overview-banner story-prologue" aria-labelledby="overview-title">
    <img class="story-cover" :src="opening.images![0]!.src" :alt="opening.images![0]!.caption" fetchpriority="high" />
    <div class="mountain-mist" aria-hidden="true"></div>
    <div class="story-prologue-copy">
      <p class="story-location">{{ prologue.label }} · {{ prologue.name }}</p>
      <h1 id="overview-title">天目<span>·</span>寻境</h1>
      <p class="story-scene-title">{{ opening.code }} {{ opening.title }}</p>
      <p class="story-opening">{{ opening.text }}</p>
      <div class="story-prologue-actions">
        <a class="story-button" href="#story-departure">开启山林之旅<ArrowDown :size="18" /></a>
        <StudyLink :to="allComplete ? '/feedback' : currentTask.target" class="story-resume">继续我的研学<ArrowRight :size="16" /></StudyLink>
        <button type="button" class="story-resume" @click="openGuide"><Sparkles :size="15" />认识 AI 向导小目</button>
      </div>
    </div>
    <div class="story-prologue-bottom">
      <a href="#route-paper" class="story-scroll" @click="unfoldRoute"><span>向下，展开研学地图</span><ArrowDown :size="17" /></a>
      <span>山水插画与实景 · {{ opening.images![0]!.caption }} · {{ opening.images![0]!.credit }}<template v-if="opening.pending"> · {{ opening.pending }}</template></span>
    </div>
  </section></div>

  <section id="story-departure" class="story-departure" aria-label="研学起点">
    <div class="story-departure-heading">
      <details ref="invitation" class="mountain-envelope">
        <summary><span class="mail-origin">浙江临安 · 西天目山寄</span><strong>青年地理考察者 亲启</strong><span class="mail-seal">启</span></summary>
        <div class="invitation-sheet"><p>青年地理考察者：</p><p>邀你循山而行。从地图上找到天目山，在山麓辨物产，沿古道观察森林如何随海拔改变。请带上你的问题，把沿途发现记进手记。</p><p class="mail-sign">西天目山研学小组</p>
          <a href="#route-paper" @click="unfoldRoute">接受邀请，展开路线图 ↓</a>
        </div>
      </details>
      <details id="route-paper" ref="routePaper" class="story-map folded-route">
        <summary><MapIcon :size="17" />展开研学地图<small>{{ storyChapters.length }} 章 · {{ sceneCount }} 个场景</small></summary>
        <nav aria-label="研学地图">
          <div class="route-drawing" aria-label="章节行进路线示意">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M10 64 C16 58 21 51 32 56 S43 74 54 69 S71 63 81 60 Q98 50 88 30 Q84 16 64 23 T39 32 Q22 34 14 20" /></svg>
            <a v-for="(chapter,i) in storyChapters" :key="chapter.id" :href="chapter.id === 'prologue' ? '#scene-00' : '#story-'+chapter.id" :style="{left:routeStops[i]![0]+'%',top:routeStops[i]![1]+'%'}" :aria-label="chapter.label+' '+chapter.name"><i></i>{{ chapter.name.split(' · ')[0] }}</a>
          </div>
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
        <Compass :size="15" />场景动画：{{ motion ? '开' : '关' }}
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
    <div class="story-scene" aria-hidden="true">
      <img v-for="src in backdropSources" :key="src" :src="src" alt="" class="story-scene-image" :class="{ active: src === activeBackdrop.src }" />
      <div v-if="motion && turningChapter" :key="turningChapter" class="scroll-turn"></div>
      <div class="story-scene-caption" :class="{ covered: captionCovered }"><span>{{ activeBackdrop.code }}</span><span>{{ activeBackdrop.caption }}</span><small>{{ activeBackdrop.credit }}</small></div>
      <div class="story-reading-progress"><span /></div>
    </div>
    <div class="story-chapters">
      <section v-for="chapter in journeyChapters" :id="`story-${chapter.id}`" :key="chapter.id" class="story-chapter-group" :aria-labelledby="`story-${chapter.id}-title`">
        <article v-for="(scene, sceneIndex) in chapter.scenes" :id="`scene-${scene.code}`" :key="scene.code" class="story-chapter story-scene-article" :data-scene="scene.code">
          <div v-if="scene.code === '01'" class="scroll-landscape ridge-landscape" :class="{ animated: motion }">
            <div class="ridge-frame">
              <img :src="scene.images![0]!.src" alt="从仙人顶眺望云层与远处山脊" />
              <div class="ridge-title"><p>第一章 · 访山珍</p><h2>{{ scene.title }}</h2></div>
              <div class="ridge-locator"><div class="summit-inset" aria-hidden="true"><i></i></div><span>仙人顶</span><b>1506 m</b><small>观景位置 · 西天目山主峰</small></div>
            </div>
          </div>
          <div class="story-chapter-intro story-spread">
            <div class="story-chapter-copy story-scene-copy">
              <div v-if="sceneIndex === 0" class="story-chapter-kicker">
                <p class="story-chapter-label"><span>{{ chapter.label }}</span>{{ chapter.focus }}</p>
                <h2 :id="`story-${chapter.id}-title`">{{ chapter.name }}</h2>
                <p class="story-chapter-text">{{ chapter.summary }}</p>
              </div>
              <p class="story-chapter-label"><span>{{ scene.code }}</span>{{ chapter.label }} · {{ chapter.name }}</p>
              <h3>{{ scene.title }}</h3>
              <p class="story-chapter-text">{{ scene.text }}</p>
              <p v-if="scene.note" class="story-scene-note">{{ scene.note }}</p>
              <figure v-if="scene.images?.[1]" class="story-scene-thumb" :class="{ 'story-scene-thumb-portrait': scene.images[1].portrait }"><img :src="scene.images[1].src" :alt="scene.images[1].caption" loading="lazy" /></figure>
              <p v-if="scene.images?.length" class="story-scene-credits">
                <span v-for="image in scene.images" :key="image.src">图：{{ image.caption }} · <a v-if="image.href" :href="image.href" target="_blank" rel="noopener noreferrer">{{ image.credit }}</a><template v-else>{{ image.credit }}</template></span>
              </p>
              <p v-if="scene.source" class="story-scene-source">来源线索：{{ scene.source }}</p>
              <p v-if="scene.pending" class="story-scene-pending">{{ scene.pending }}</p>
            </div>
            <div class="story-scene-work">
              <SceneFieldwork :scene="scene" :notes="fieldNotes" @record="(code, text) => fieldNotes[code] = text" />
              <div v-if="scene.links?.length" class="story-scene-links">
                <template v-for="link in scene.links" :key="link.label">
                  <a v-if="'href' in link" :href="route.query.demo === '1' ? link.href + '?demo=1' : link.href" class="story-button">{{ link.label }}<ArrowRight :size="16" /></a>
                  <StudyLink v-else :to="link.to" class="story-button">{{ link.label }}<ArrowRight :size="16" /></StudyLink>
                </template>
              </div>
            </div>
          </div>

          <div v-for="task in sceneTasks(scene)" :id="`chapter-${task.id}`" :key="task.id" class="story-task story-spread" :data-chapter="task.id">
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

  <section class="story-ledger">
    <div class="story-ledger-heading">
      <p class="story-location">把发现带回来</p>
      <h2>今日所得，<br />记入科考手记。</h2>
      <p>回到观察、资料和论证中，让每一个解释都能找到来处。未完成的场景，可以随时返回探索。</p>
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
