<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowDown, ArrowRight, BookOpenCheck, Compass, FileStack, FolderOpen, Map as MapIcon, NotebookPen, Sparkles } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { formatDate } from '../api'
import { introVideos } from '../course/introVideos'
import { folios, resolveFolio } from '../course/folios'
import { storyChapters, type StoryScene } from '../course/chapters'
import { studyModules, studyTools, useStudyModules, type StudyModule } from '../modules'
import IntroVideo from '../components/IntroVideo.vue'
import { onboarding, skip, start } from '../onboarding'
import GeographyTour from '../components/GeographyTour.vue'
import VolumeTransition, { type TurnMode, type VolumeTurn } from '../components/VolumeTransition.vue'
import FolioSteps from '../components/FolioSteps.vue'
import MountainWeatherLesson from '../components/MountainWeatherLesson.vue'
import SceneFieldwork from '../components/SceneFieldwork.vue'
import { localState } from '../localState'
import InlineChapter from '../components/InlineChapter.vue'

const fieldNotes = localState<Record<string, string>>('scene-field-notes', {})
const store = useFieldworkStore()
const route = useRoute()
const { modules, completed, currentTask } = useStudyModules()
const availableVideos = introVideos.filter(video => !!video.src)
const allComplete = computed(() => completed.value === studyModules.length)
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
const destination = computed(() => resolveFolio(route.hash,route.query.study))
const pageIndex = ref(destination.value)
const folio = computed(() => folios[pageIndex.value]!)
const activeBackdrop = computed(() => sceneArt[folio.value.scene.code] || folio.value.scene.images![0]!)
const visited = ref(new Set<string>())
watch(() => folio.value.id, id => visited.value.add(id), { immediate:true })
const isPage = (id:string) => folio.value.id === id
const invitation = ref<HTMLDetailsElement>()
const routeStops = [[10,78],[33,69],[56,78],[80,63],[65,46],[39,43],[46,22],[80,14]]
function unfoldRoute() {
  if (invitation.value) invitation.value.open = true
}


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
})

const book = ref<HTMLElement>()
let preference: MediaQueryList | undefined
function syncMotion() { systemReduced.value = !!preference?.matches }
async function arrive() {
  await nextTick()
  if (route.hash === '#route-paper') unfoldRoute()
  if (['#current-task','#reflection-text','#activity-tools'].includes(route.hash)) {
    document.getElementById(route.hash.slice(1))?.scrollIntoView({block:'start'})
  } else {
    window.scrollTo({top:0,behavior:'instant'})
  }
  book.value?.focus({preventScroll:true})
}
const weatherLesson = ref<InstanceType<typeof MountainWeatherLesson>>()
const chapterPages = computed(() => folios.filter(page => page.chapter.id === folio.value.chapter.id))
function jumpToChapterPage(event: Event) {
  window.location.hash = (event.target as HTMLSelectElement).value
}
const subnavigation = ref<HTMLElement>()
watch([() => folio.value.id, () => weatherLesson.value?.current], () => {
  const rail = subnavigation.value
  const active = rail?.querySelector<HTMLElement>('[aria-current="page"]')
  if (!rail || !active) return
  const delta = active.getBoundingClientRect().left - rail.getBoundingClientRect().left
  if (delta < 0 || delta + active.offsetWidth > rail.clientWidth) rail.scrollLeft += delta - 8
}, { flush: 'post' })
const transition = ref<InstanceType<typeof VolumeTransition>>()
const turn: VolumeTurn = (mode, label, title, reveal) => {
  if (motion.value && transition.value) transition.value.play(mode,label,title,reveal)
  else reveal()
}
watch([destination, () => route.hash], ([index]) => {
  transition.value?.stop()
  if (pageIndex.value === index) { arrive(); return }
  const target = folios[index]!
  const mode: TurnMode = target.chapter.id === 'finale' || target.id === 'module-tools' ? 'collect'
    : target.scene.code === '05' || target.scene.code === '06' ? 'mist'
    : target.id.startsWith('experience-') || target.id.startsWith('activity-') ? 'ink' : 'scroll'
  turn(mode,target.chapter.name,target.title,() => { pageIndex.value = index; arrive() })
})
watch(motion, value => {
  if (!value) { transition.value?.stop(); pageIndex.value = destination.value; arrive() }
})
function refreshFieldNotes(event: StorageEvent | PageTransitionEvent) {
  const key = 'geovoya:scene-field-notes'
  if ('key' in event && event.key !== key && event.key !== null) return
  try {
    const raw = localStorage.getItem(key) || '{}'
    if (raw === JSON.stringify(fieldNotes.value)) return
    const notes = JSON.parse(raw)
    if (notes && typeof notes === 'object' && !Array.isArray(notes) &&
        Object.values(notes).every(value => typeof value === 'string')) fieldNotes.value = notes
  } catch { /* Keep the current journal when browser storage is unavailable. */ }
}
onMounted(() => {
  window.addEventListener('storage', refreshFieldNotes)
  window.addEventListener('pageshow', refreshFieldNotes)
  preference = matchMedia('(prefers-reduced-motion: reduce)')
  syncMotion()
  preference.addEventListener('change',syncMotion)
  arrive()
})
onBeforeUnmount(() => {
  preference?.removeEventListener('change',syncMotion)
  window.removeEventListener('storage', refreshFieldNotes)
  window.removeEventListener('pageshow', refreshFieldNotes)
})
</script>

<template>
  <div ref="book" class="mountain-book" tabindex="-1" :style="{ '--folio-art': 'url('+activeBackdrop.src+')' }" :class="{ 'story-still': !motion, 'weather-open': isPage('experience-05') }">
    <nav class="folio-bar chapter-rail" aria-label="卷页导航" :class="{ 'opening-rail': isPage('scene-00') }">
      <a class="index-link" href="#route-paper">卷目</a>
      <label class="rail-caption">
        {{ folio.chapter.label }} · {{ isPage('experience-05') ? '山间寒暖录' : folio.chapter.name.split(' · ')[0] }}
        <select aria-label="跳转本章卷页" :value="folio.id" @change="jumpToChapterPage">
          <option v-for="page in chapterPages" :key="page.id" :value="page.id">{{ page.title }}</option>
        </select>
      </label>
      <div ref="subnavigation" class="rail-items" :aria-label="isPage('experience-05') ? '山间寒暖录篇目' : '本章篇目'" role="group">
        <template v-if="isPage('experience-05')">
          <button v-for="[id, name] in weatherLesson?.sections" :key="id" type="button"
            :aria-current="weatherLesson?.current === id ? 'page' : undefined" :aria-pressed="weatherLesson?.current === id"
            @click="weatherLesson?.show(id)">{{ name }}</button>
        </template>
        <template v-else>
          <a v-for="page in chapterPages" :key="page.id" :href="'#' + page.id" :aria-current="page.id === folio.id ? 'page' : undefined">
            {{ page.id.startsWith('scene-') ? page.scene.code + ' ' + page.title : page.id.startsWith('experience-') && page.scene.code !== '05' ? page.scene.code + ' 研学' : page.title }}
          </a>
        </template>
      </div>
    </nav>
    <VolumeTransition ref="transition" />
    <FolioSteps :index="pageIndex" :lesson="isPage('experience-05') ? weatherLesson : undefined" />
  <div v-show="isPage('scene-00')" id="scene-00" class="scroll-landscape prologue-landscape" :class="{ animated: motion, 'has-entered': isPage('scene-00') }"><section class="overview-banner story-prologue" aria-labelledby="overview-title">
    <img class="story-cover" :src="opening.images![0]!.src" :alt="opening.images![0]!.caption" fetchpriority="high" />
    <div class="mountain-mist" aria-hidden="true"></div>
    <div class="story-prologue-copy cover-spread">
      <div class="chapter-heading">
      <p class="story-location">{{ prologue.label }} · {{ prologue.name }}</p>
      <h1 id="overview-title">天目<span>·</span>寻境</h1>
      </div>
      <div class="scene-introduction">
      <p class="story-chapter-label">场景 {{ opening.code }}</p>
      <h2 class="story-scene-title">{{ opening.title }}</h2>
      <p class="story-opening">{{ opening.text }}</p>
      <div class="story-prologue-actions">
        <a class="story-button" href="#story-departure">开启山林之旅<ArrowRight :size="18" /></a>
        <StudyLink :to="allComplete ? '/feedback' : currentTask.target" class="story-resume">继续我的研学<ArrowRight :size="16" /></StudyLink>
        <button type="button" class="story-resume" @click="openGuide"><Sparkles :size="15" />认识 AI 向导小目</button>
      </div>
    </div>
    </div>
    <div class="story-prologue-bottom">
      <a href="#route-paper" class="story-scroll" @click="unfoldRoute"><span>展开研学地图</span><ArrowDown :size="17" /></a>
      <span>山水插画与实景 · {{ opening.images![0]!.caption }} · {{ opening.images![0]!.credit }}<template v-if="opening.pending"> · {{ opening.pending }}</template></span>
    </div>
  </section></div>

  <section v-show="isPage('story-departure')" id="story-departure" class="story-departure" aria-label="研学起点">
    <div class="story-departure-heading">
      <details id="field-invitation" ref="invitation" class="mountain-envelope">
        <summary><span class="mail-stamp" aria-hidden="true"><img src="/brand/geovoya-mark.png" alt="" /></span><span class="mail-origin">浙江临安 · 西天目山寄</span><strong>青年地理考察者 亲启</strong><span class="mail-seal" aria-hidden="true">启</span><span class="seal-action">启封读信</span></summary>
        <div class="invitation-sheet"><p>青年地理考察者：</p><p>邀你循山而行。从地图上找到天目山，在山麓辨物产，沿古道观察森林如何随海拔改变。请带上你的问题，把沿途发现记进手记。</p><p class="mail-sign">西天目山研学小组</p>
          <div class="letter-atlas">
            <section id="route-paper" class="letter-map">
              <h2><MapIcon :size="20" />研学路线图</h2>
              <p>{{ storyChapters.length }} 章 · {{ sceneCount }} 个场景</p>
        <nav aria-label="研学地图">
          <div class="route-drawing" aria-label="章节行进路线示意">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M10 78 Q21 64 33 69 T56 78 Q73 80 80 63 Q85 52 65 46 T39 43 Q26 31 46 22 T80 14" /></svg>
            <a v-for="(chapter,i) in storyChapters" :key="chapter.id" :href="chapter.id === 'prologue' ? '#scene-00' : '#story-'+chapter.id" :style="{left:routeStops[i]![0]+'%',top:routeStops[i]![1]+'%'}" :aria-label="chapter.label+' '+chapter.name"><i></i>{{ chapter.name.split(' · ')[0] }}</a>
          </div>

        </nav>
            </section>
    <nav class="expedition-index" aria-label="章节目录">
      <h2>研学卷目</h2>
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
          </div>
        </div>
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

  </section>

  <div v-show="folio.scene.code !== '00' && !isPage('module-tools')" class="story-journey folio-scene" :class="{ 'story-still': !motion }">

    <div class="story-chapters">
      <section v-show="chapter === folio.chapter" v-for="chapter in journeyChapters" :id="`story-${chapter.id}`" :key="chapter.id" class="story-chapter-group" :aria-label="chapter.label + ' · ' + chapter.name">
        <article v-show="scene === folio.scene" v-for="scene in chapter.scenes" :id="`scene-${scene.code}`" :key="scene.code" class="story-chapter story-scene-article" :data-scene="scene.code">
          <div v-show="isPage('scene-'+scene.code)" class="story-chapter-intro scene-cover" :class="{ 'ridge-landscape scroll-landscape': scene.code === '01', animated: motion, 'has-entered': isPage('scene-'+scene.code) }">
            <img v-if="scene.code === '01'" class="ridge-photo" :src="scene.images![0]!.src" alt="从仙人顶眺望云层与远处山脊" />
            <div class="story-chapter-copy story-scene-copy cover-spread" :class="{ 'ridge-title': scene.code === '01' }">
              <div class="story-chapter-kicker chapter-heading">
                <p class="story-chapter-label">{{ chapter.label }}</p>
                <h2>{{ chapter.name }}</h2>
                <p class="story-chapter-text">{{ chapter.summary }}</p>
              </div>
              <div class="scene-introduction">
              <p class="story-chapter-label">场景 {{ scene.code }}</p>
              <h3>{{ scene.title }}</h3>
              <p class="story-chapter-text">{{ scene.text }}</p>
              </div>
            </div>
              <div v-if="scene.code === '01'" class="ridge-locator"><div class="summit-inset" aria-hidden="true"><i></i></div><span>仙人顶</span><b>1506 m</b><small>观景位置 · 西天目山主峰</small></div>

          </div>
          <div v-if="visited.has('experience-'+scene.code)" v-show="isPage('experience-'+scene.code)" :id="`experience-${scene.code}`" class="story-scene-work">
              <MountainWeatherLesson v-if="scene.code === '05'" :turn="turn" :ref="el => { weatherLesson = el as InstanceType<typeof MountainWeatherLesson> }" />
              <GeographyTour v-if="isPage('experience-'+scene.code) && (scene.code === '03' || scene.code === '10')" :scene="scene.code" />
              <SceneFieldwork :scene="scene" :notes="fieldNotes" @record="(code, text) => fieldNotes[code] = text" />
              <div v-if="scene.code !== '05' && scene.links?.length" class="story-scene-links">
                <template v-for="link in scene.links" :key="link.label">
                  <a v-if="'href' in link" :href="route.query.demo === '1' ? link.href + '?demo=1' : link.href" class="story-button">{{ link.label }}<ArrowRight :size="16" /></a>
                  <StudyLink v-else :to="link.to" class="story-button">{{ link.label }}<ArrowRight :size="16" /></StudyLink>
                </template>
              </div>
              <details v-if="scene.code !== '05' && (scene.note || scene.images?.length || scene.source || scene.pending)" class="scene-references"><summary>影像与资料出处</summary>
                <p v-if="scene.note" class="story-scene-note">{{ scene.note }}</p>
              <figure v-if="scene.images?.[1]" class="story-scene-thumb" :class="{ 'story-scene-thumb-portrait': scene.images[1].portrait }"><img :src="scene.images[1].src" :alt="scene.images[1].caption" loading="lazy" /></figure>
              <p v-if="scene.images?.length" class="story-scene-credits">
                <span v-for="image in scene.images" :key="image.src">图：{{ image.caption }} · <a v-if="image.href" :href="image.href" target="_blank" rel="noopener noreferrer">{{ image.credit }}</a><template v-else>{{ image.credit }}</template></span>
              </p>
              <p v-if="scene.source" class="story-scene-source">来源线索：{{ scene.source }}</p>
              <p v-if="scene.pending" class="story-scene-pending">{{ scene.pending }}</p>
              </details>
          </div>

          <div v-show="isPage('chapter-'+task.id) || isPage('activity-'+task.id)" v-for="task in sceneTasks(scene)" :id="`chapter-${task.id}`" :key="task.id" class="story-task" :data-chapter="task.id">
            <div v-show="isPage('chapter-'+task.id)" class="story-chapter-intro story-task-intro">
              <div class="story-chapter-copy cover-spread">
                <div class="story-chapter-kicker chapter-heading">
                  <p class="story-chapter-label">{{ chapter.label }}</p>
                  <h2>{{ chapter.name }}</h2>
                  <p class="story-chapter-text">{{ chapter.summary }}</p>
                </div>
                <div class="scene-introduction">
                <p class="story-chapter-label"><span>{{ task.number }}</span>{{ task.title }}<small>{{ task.stateLabel }}</small></p>
                <h3><span v-for="line in taskCopy[task.id].heading" :key="line">{{ line }}</span></h3>
                <p class="story-chapter-text">{{ taskCopy[task.id].text }}</p>
                <p class="story-chapter-question">{{ taskCopy[task.id].question }}</p>

                <p class="story-chapter-output"><strong>这一章，留下什么</strong>{{ task.output }}</p>
                </div>
              </div>
            </div>
            <section v-if="visited.has('activity-'+task.id)" v-show="isPage('activity-'+task.id)" :id="`activity-${task.id}`" class="story-activity" :aria-label="`${task.title}学习活动`">
              <InlineChapter :chapter="task.id" />
            </section>
          </div>
        </article>
      </section>
    </div>
  </div>

  <section v-if="visited.has('module-tools')" v-show="isPage('module-tools')" class="story-ledger">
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

  </div>
</template>

<style scoped>
.mountain-book .cover-spread {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: start;
  width: min(100%, 86rem);
  max-width: none;
  column-gap: clamp(40px, 6vw, 104px);
  text-align: left;
  margin-inline: auto;
}
.cover-spread .chapter-heading { margin: 0; padding: 0; border: 0; }
.cover-spread .scene-introduction {
  min-width: 0;
  border-inline-start: 1px solid #d1b77e70;
  padding-inline-start: clamp(22px, 3vw, 55px);
}
.mountain-book .cover-spread .story-chapter-label {
  justify-content: flex-start;
  margin: 0;
  color: #ecd4a1;
  font: 16px/1.5 var(--kai);
  letter-spacing: .12em;
}
.mountain-book .cover-spread .chapter-heading h2 {
  margin: 14px 0 20px;
  font: 400 clamp(32px, 3.55vw, 62px)/1.24 var(--brush);
  text-wrap: balance;
}
.mountain-book .cover-spread .scene-introduction :is(h2,h3) {
  margin: 15px 0 18px;
  font: 400 clamp(28px, 2.8vw, 48px)/1.28 var(--brush);
  color: var(--volume-cream);
  text-wrap: balance;
}
.cover-spread h3 span { display: block; }
.mountain-book .cover-spread .story-chapter-text,
.mountain-book .cover-spread .story-opening {
  max-width: 34em;
  margin: 0;
  color: #eee8d9;
  font: 400 clamp(16px, 1.22vw, 20px)/1.9 var(--kai);
}
.story-prologue .chapter-heading h1 { font-size: clamp(52px, 6.8vw, 116px); }
.story-prologue::after { background: linear-gradient(90deg,#081811c9,#10251c75 54%,#0d2119cb),linear-gradient(0deg,#101e19,transparent 52%); }
.mountain-book .scene-cover,
.mountain-book .story-task-intro { padding-inline: clamp(54px, 7.2vw, 154px); }
@media (max-width: 700px) {
  .mountain-book .cover-spread { grid-template-columns: 1fr; row-gap: 22px; }
  .cover-spread .scene-introduction { border-inline-start: 0; padding: 20px 0 0; border-top: 1px solid #d1b77e66; }
  .mountain-book :is(.scene-cover,.story-task-intro,.story-prologue) { padding-inline: clamp(44px, 8vw, 65px); }
}
/* A single secondary rail sits immediately below the chapter progress line. */
.mountain-book .chapter-rail {
  position:relative;z-index:2;display:flex;align-items:center;gap:clamp(10px,1.5vw,25px);
  min-width:0;padding:0 clamp(16px,3.5vw,66px);background:linear-gradient(#162c23cf,#162c237a);
}
.mountain-book .chapter-rail.opening-rail,.mountain-book.weather-open .chapter-rail {position:absolute;inset:var(--header-height) 0 auto}
.chapter-rail .index-link,.chapter-rail .rail-caption {flex:none;white-space:nowrap}
.mountain-book .chapter-rail .rail-caption {font:clamp(14px,1.15vw,20px)/1.4 var(--kai);color:#e7dfc6}
.chapter-rail .rail-caption {position:relative;display:flex;align-items:center;gap:6px;min-height:44px}
.chapter-rail .rail-caption::after {content:'';width:6px;height:6px;flex:none;border-right:1px solid currentColor;border-bottom:1px solid currentColor;transform:translateY(-2px) rotate(45deg)}
.chapter-rail .rail-caption:focus-within {outline:2px solid var(--volume-gold);outline-offset:2px}
.chapter-rail .rail-caption select {position:absolute;inset:0;width:100%;height:100%;cursor:pointer;opacity:0}
.chapter-rail .rail-items {display:flex;gap:clamp(10px,1.35vw,24px);align-items:center;overflow-x:auto;min-width:0;scrollbar-width:thin}
.mountain-book .rail-items :is(a,button) {
  flex:none;display:inline-flex;align-items:center;min-height:44px;padding:0 1px;background:none;white-space:nowrap;
  color:#dfddc9;font:clamp(14px,1.03vw,17px)/1.3 var(--kai);border:0;border-bottom:2px solid transparent;
}
.mountain-book .rail-items [aria-current=page] {color:#ffe2a1;border-bottom-color:#dfbd7f}
.mountain-book .rail-items :is(a,button):hover {color:#fff4d9}
.mountain-book .rail-items :focus-visible {outline-offset:-3px}
@media(max-width:600px){
  .mountain-book .chapter-rail {gap:10px;padding-inline:12px}
  .mountain-book .chapter-rail .rail-caption {max-width:32vw;white-space:normal;font-size:13px}
}
</style>
