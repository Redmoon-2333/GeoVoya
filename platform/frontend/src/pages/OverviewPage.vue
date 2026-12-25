<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { recordKey } from '../account'
import { ArrowRight, BookOpenCheck, Compass, FileStack, FolderOpen, Map as MapIcon, NotebookPen, Sparkles } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { formatDate } from '../api'
import { createMail, mailKey } from '../course/mountainMail'
import { fieldNotesKey } from '../course/fieldNotes'
import { studiedReserveKey } from '../course/fieldMaps'
import { introVideos } from '../course/introVideos'
import { adjacentFolio, folios, isChapterOpening, isTitleFolio, resolveFolio } from '../course/folios'
import { storyChapters, type SceneImage, type StoryScene } from '../course/chapters'
import { studyModules, studyTools, useStudyModules, type StudyModule } from '../modules'
import IntroVideo from '../components/IntroVideo.vue'
import { onboarding, skip, start } from '../onboarding'
import GeographyTour from '../components/GeographyTour.vue'
import VolumeTransition from '../components/VolumeTransition.vue'
import ChapterDirectory from '../components/ChapterDirectory.vue'
import FolioSteps from '../components/FolioSteps.vue'
import MountainWeatherLesson from '../components/MountainWeatherLesson.vue'
import SceneFieldwork from '../components/SceneFieldwork.vue'
import { localState } from '../localState'
import InlineChapter from '../components/InlineChapter.vue'

provide(studiedReserveKey, ref(false))
provide(mailKey, createMail())
const fieldNotes = localState<Record<string, string>>('scene-field-notes', {})
provide(fieldNotesKey, fieldNotes)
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
const sceneArt: Record<string, SceneImage> = {
  '02': {src:'/story/geography/ginkgo-seed.webp',caption:'临安新三宝 · 白果种子及剖面',credit:'Genet · CC BY-SA 3.0 · 原图转为 WebP',href:'https://commons.wikimedia.org/wiki/File:Ginkgo_biloba_-_fruit.JPG'},
  '03': {src:'/story/geography/forest-stone-steps.webp',caption:'古道场景 · 林间石阶',credit:'地理组提供'},
  '04': {src:'/story/geography/temple-context.webp',caption:'寺院环境配图 · 拍摄地点不详',credit:'地理组提供'},
  '05': {src:'/lessons/mountain-weather/assets/site1500.jpg',caption:'1500 米站 · 实地安装照片',credit:'山间寒暖录'},
  '05A': {src:'/lessons/images/a348f4c44bf828a28e42.webp',caption:'林相与植被分异 · 课程图示',credit:'地理组课程图示'},
  '06': {src:'/lessons/images/87844033495189d0f5a3.webp',caption:'坡向与生境 · 教学示意',credit:'地理组课程图示'},
  '08': {src:'/story/geography/exposed-tree-bark.webp',caption:'树干表面裸露 · 形态观察',credit:'地理组提供'},
  '09': {src:'/lessons/images/b167f74f1071464ebb85.webp',caption:'森林剖面 · 地上地下关系示意',credit:'地理组课程图示'},
  '10': {src:'/story/geography/ginkgo-leaf.webp',caption:'银杏扇形叶 · 物种辨识照片',credit:'Merlin · CC BY 2.5 · 原图转为 WebP',href:'https://commons.wikimedia.org/wiki/File:Ginkgo_biloba_-_leaves.jpg'},
}
const destination = computed(() => resolveFolio(route.hash,route.query.study))
const pageIndex = ref(destination.value)
const folio = computed(() => folios[pageIndex.value]!)
const activeBackdrop = computed(() => sceneArt[folio.value.scene.code] || folio.value.scene.images![0]!)
const visited = ref(new Set<string>())
watch(() => folio.value.id, id => visited.value.add(id), { immediate:true })
const isPage = (id:string) => folio.value.id === id
const invitation = ref<HTMLDetailsElement>()
const letterOpen = ref(false)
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
  if (route.hash === '#route-paper') {
    unfoldRoute()
    await nextTick()
  }
  if (['#route-paper','#current-task','#reflection-text','#activity-tools'].includes(route.hash)) {
    document.getElementById(route.hash.slice(1))?.scrollIntoView({block:'start'})
  } else {
    window.scrollTo({top:0,behavior:'instant'})
  }
  book.value?.focus({preventScroll:true})
}
const weatherLesson = ref<InstanceType<typeof MountainWeatherLesson>>()
const isTitle = computed(() => isTitleFolio(folio.value))
const contentPage = computed(() => isTitle.value ? adjacentFolio(pageIndex.value, 1)! : folio.value)
const chapterPages = computed(() => folios.filter(page => !isTitleFolio(page) && page.chapter.id === folio.value.chapter.id))
const activeTask = computed(() => folio.value.id.startsWith('chapter-') ? sceneTasks(folio.value.scene).find(task => contentPage.value.id === 'activity-'+task.id) : undefined)
const subnavigation = ref<HTMLElement>()
const atChapterOpening = computed(() => isChapterOpening(folio.value))
function revealRailNode() {
  const rail = subnavigation.value
  const active = rail?.querySelector<HTMLElement>('[aria-current]')
  if (!rail || !active) return
  if (rail.clientWidth && getComputedStyle(rail).scrollSnapType.includes('mandatory')) {
    rail.scrollLeft = active.closest('li')!.getBoundingClientRect().left - rail.getBoundingClientRect().left + rail.scrollLeft
    return
  }
  const item = active.getBoundingClientRect()
  const viewport = rail.getBoundingClientRect()
  if (item.left < viewport.left) rail.scrollLeft += item.left - viewport.left - 8
  else if (item.right > viewport.right) rail.scrollLeft += item.right - viewport.right + 8
}
onMounted(revealRailNode)
watch([() => folio.value.id, () => weatherLesson.value?.current], revealRailNode, { flush: 'post' })
const transition = ref<InstanceType<typeof VolumeTransition>>()
function turnWeatherPage(reveal: () => void) {
  // 淡出中的旧页面仍可能收到一次翻页事件，不能让它改变新章节的位置。
  if (!isPage('experience-05') || destination.value !== pageIndex.value) return
  if (motion.value && transition.value) transition.value.play('fade', reveal)
  else reveal()
}
function enterFolio(index: number) {
  const target = folios[index]!
  const reveal = () => {
    pageIndex.value = index
    arrive()
  }
  if (!motion.value || !transition.value) {
    reveal()
  } else if (target.chapter.id === folio.value.chapter.id) {
    transition.value.play('fade', reveal)
  } else {
    transition.value.play('chapter', reveal, {
      label: target.chapter.label,
      title: target.chapter.name,
      caption: target.scene.title,
    })
  }
}
watch([destination, () => route.hash], ([index]) => {
  transition.value?.stop()
  if (pageIndex.value === index) { arrive(); return }
  enterFolio(index)
})
watch(motion, value => {
  if (!value) { transition.value?.stop(); pageIndex.value = destination.value; arrive() }
})
function refreshFieldNotes(event: StorageEvent | PageTransitionEvent) {
  const key = recordKey('geovoya:scene-field-notes')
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
  <div ref="book" class="mountain-book" tabindex="-1" :style="{ '--folio-art': 'url('+activeBackdrop.src+')' }" :class="{ 'story-still': !motion, 'weather-open': isPage('experience-05'), 'chapter-opening': isTitle, 'reading-page': !isPage('story-departure') }">
    <h1 v-if="!isTitle" class="sr-only">{{ folio.chapter.label }} · {{ folio.title }}</h1>
    <nav class="folio-bar chapter-rail" aria-label="卷页导航">
      <ChapterDirectory :current="contentPage.id" :modules="modules" :notes="fieldNotes" />
      <div ref="subnavigation" class="rail-items" :aria-label="isPage('experience-05') ? '山间寒暖录篇目' : '本章篇目'" role="group">
        <ol class="rail-path">
          <li>
            <a class="rail-caption" :href="'#story-' + folio.chapter.id" :aria-current="atChapterOpening ? 'page' : undefined">
              {{ folio.chapter.label }} · {{ folio.chapter.name.split(' · ')[0] }}
            </a>
          </li>
          <template v-for="page in chapterPages" :key="page.id">
            <template v-if="page.id === 'experience-05' && isPage(page.id)">
              <li v-for="[id, name] in weatherLesson?.sections" :key="id">
                <span class="rail-arrow" aria-hidden="true">→</span>
                <button type="button" :aria-current="weatherLesson?.current === id ? 'page' : undefined"
                  @click="weatherLesson?.show(id)">{{ name }}</button>
              </li>
            </template>
            <li v-else>
              <span class="rail-arrow" aria-hidden="true">→</span>
              <a :href="'#' + page.id" :aria-current="!atChapterOpening && page.id === contentPage.id ? (isTitle ? 'step' : 'page') : undefined">
                {{ page.id.startsWith('experience-') ? page.scene.code + ' ' + page.title : page.title }}
              </a>
            </li>
          </template>
        </ol>
      </div>
      <FolioSteps v-if="!isPage('story-departure') || letterOpen" :index="pageIndex" :lesson="isPage('experience-05') ? weatherLesson : undefined" />
    </nav>
    <VolumeTransition ref="transition" />
    <section v-if="isTitle" class="folio-title-page" :id="folio.id" :data-folio="folio.id" aria-labelledby="chapter-heading scene-heading">
      <div class="title-chapter">
        <img :src="activeBackdrop.src" :alt="activeBackdrop.caption" />
        <p class="title-number">{{ folio.chapter.label }}</p>
        <h1 id="chapter-heading">{{ folio.chapter.name }}</h1>
        <p class="title-lead">{{ folio.chapter.summary }}</p>
        <p class="title-credit">
          <a v-if="activeBackdrop.href" :href="activeBackdrop.href" target="_blank" rel="noopener noreferrer">{{ activeBackdrop.credit }}</a>
          <template v-else>{{ activeBackdrop.credit }}</template>
        </p>
      </div>
      <div class="title-scene">
        <p class="scene-number">场景 {{ folio.scene.code }}<template v-if="activeTask"> · {{ folio.scene.title }}</template></p>
        <h2 id="scene-heading">{{ activeTask?.title || folio.scene.title }}</h2>
        <p class="title-lead">{{ activeTask ? taskCopy[activeTask.id].text : folio.scene.text }}</p>
        <p v-if="activeTask" class="title-question">{{ taskCopy[activeTask.id].question }}</p>
        <a class="title-enter" :href="'#'+contentPage.id">
          {{ folio.scene.code === '03' ? '开始望闻问切' : activeTask ? '开始学习活动' : folio.scene.code === '05' ? '展开山间寒暖录' : '进入研学' }}<ArrowRight :size="18"/>
        </a>
        <nav class="title-stops" aria-label="本章各站" v-if="chapterPages.length > 1">
          <a v-for="item in chapterPages" :key="item.id" :href="'#' + item.id" :aria-current="item.id === contentPage.id ? 'step' : undefined">
            <span>{{ item.id.startsWith('activity-') ? '活动' : item.id === 'module-tools' ? '工具' : item.scene.code }}</span>
            {{ item.title }}<ArrowRight :size="15" aria-hidden="true" />
          </a>
        </nav>
      </div>
    </section>
  <section v-show="isPage('story-departure')" id="story-departure" class="story-departure" aria-label="研学起点">
    <div class="story-departure-heading">
      <details id="field-invitation" ref="invitation" class="mountain-envelope" @toggle="letterOpen = !!invitation?.open">
        <summary><span class="mail-stamp" aria-hidden="true"><img src="/brand/geovoya-mark.png" alt="" /></span><span class="mail-origin">浙江临安 · 西天目山寄</span><strong>青年地理考察者 亲启</strong><span class="mail-seal" aria-hidden="true">启</span><span class="seal-action">点击启封 · 阅读邀请</span></summary>
        <div class="invitation-sheet"><h2 class="letter-heading">西天目山研学邀请函</h2><p>青年地理考察者：</p><p>邀你循山而行。从地图上找到天目山，在山麓辨物产，沿古道观察森林如何随海拔改变。请带上你的问题，把沿途发现记进手记。</p><p class="mail-sign">西天目山研学小组</p>
          <a href="#scene-01" class="letter-start">启程 · 访山珍 <ArrowRight :size="18" /></a>
          <div class="letter-atlas">
            <section id="route-paper" class="letter-map">
              <h2><MapIcon :size="20" />研学路线图</h2>
              <p>{{ storyChapters.length }} 章 · {{ sceneCount }} 个场景</p>
        <nav aria-label="研学地图">
          <div class="route-drawing" aria-label="章节行进路线示意">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M10 78 Q21 64 33 69 T56 78 Q73 80 80 63 Q85 52 65 46 T39 43 Q26 31 46 22 T80 14" /></svg>
            <a v-for="(chapter,i) in storyChapters" :key="chapter.id" :href="'#story-'+chapter.id" :style="{left:routeStops[i]![0]+'%',top:routeStops[i]![1]+'%'}" :aria-label="chapter.label+' '+chapter.name"><i></i>{{ chapter.name.split(' · ')[0] }}</a>
          </div>

        </nav>
            </section>
    <nav class="expedition-index" aria-label="章节目录">
      <h2>研学卷目</h2>
          <ol>
            <li v-for="chapter in storyChapters" :key="chapter.id">
              <a :href="`#story-${chapter.id}`" class="story-map-chapter"><span>{{ chapter.label }}</span><strong>{{ chapter.name }}</strong></a>
              <p>{{ chapter.focus }}</p>
              <div class="story-map-scenes">
                <template v-for="scene in chapter.scenes" :key="scene.code">
                  <a v-if="scene.code === '03'" href="#activity-methods">望闻问切</a>
                  <a :href="scene.code === '00' ? '#story-departure' : '#experience-'+scene.code">{{ scene.code }} {{ scene.title }}</a>
                </template>
              </div>
              <p v-for="task in chapterTasks(chapter).filter(item => item.id !== 'methods')" :key="task.id" class="story-map-task" :data-state="task.state"><a :href="'#activity-'+task.id">{{ task.title }} · {{ task.stateLabel }}</a></p>
            </li>
          </ol>
    </nav>
          </div>
        </div>
      </details>
      <div v-if="letterOpen" class="invitation-actions">
        <StudyLink :to="allComplete ? '/feedback' : currentTask.target" class="story-resume">继续我的研学<ArrowRight :size="16" /></StudyLink>
        <button type="button" class="story-resume" @click="openGuide"><Sparkles :size="15" />认识 AI 向导小目</button>
      </div>
      <button type="button" class="story-motion-toggle" :aria-pressed="motionSetting" :disabled="systemReduced" :title="systemReduced ? '系统已设置减少动态效果' : undefined" @click="motionSetting = !motionSetting">
        <Compass :size="15" />场景动画：{{ motion ? '开' : '关' }}
      </button>
      <section v-if="onboarding.status === 'new'" class="welcome-strip" aria-labelledby="welcome-title">
        <h3 id="welcome-title">第一次来？三步熟悉研学路线和工具</h3>
        <div class="welcome-actions">
          <button class="story-text-button" @click="start()"><BookOpenCheck :size="16" />查看引导</button>
          <button class="story-text-button" @click="skip(); unfoldRoute()">直接开始<ArrowRight :size="15" /></button>
        </div>
      </section>
    </div>

  </section>

  <div v-show="!isTitle && folio.scene.code !== '00' && !isPage('module-tools')" class="story-journey folio-scene" :class="{ 'story-still': !motion }">

    <div class="story-chapters">
      <section v-show="chapter === folio.chapter" v-for="chapter in journeyChapters" :id="`story-${chapter.id}`" :key="chapter.id" class="story-chapter-group" :aria-label="chapter.label + ' · ' + chapter.name">
        <article v-show="scene === folio.scene" v-for="scene in chapter.scenes" :id="isPage('scene-'+scene.code) ? undefined : 'scene-'+scene.code" :key="scene.code" class="story-chapter story-scene-article" :data-scene="scene.code">
          <div v-if="visited.has('experience-'+scene.code)" v-show="isPage('experience-'+scene.code)" :id="`experience-${scene.code}`" class="story-scene-work">
              <MountainWeatherLesson v-if="scene.code === '05'" :active="isPage('experience-05')" :turn="turnWeatherPage" :ref="el => { weatherLesson = el as InstanceType<typeof MountainWeatherLesson> }" />
              <GeographyTour v-if="isPage('experience-'+scene.code) && (scene.code === '03' || scene.code === '08' || scene.code === '10')" :scene="scene.code" />
              <SceneFieldwork :scene="scene" :notes="fieldNotes" @record="(code, text) => fieldNotes[code] = text" />
              <div v-if="scene.code !== '05' && scene.links?.length" class="story-scene-links">
                <template v-for="link in scene.links" :key="link.label">
                  <a v-if="'href' in link" :href="route.query.demo === '1' ? link.href + '?demo=1' : link.href" class="story-button">{{ link.label }}<ArrowRight :size="16" /></a>
                  <StudyLink v-else :to="link.to" class="story-button">{{ link.label }}<ArrowRight :size="16" /></StudyLink>
                </template>
              </div>
              <details v-if="scene.code !== '05' && (scene.note || scene.images?.length || scene.source)" class="scene-references"><summary>影像与资料出处</summary>
                <p v-if="scene.note" class="story-scene-note">{{ scene.note }}</p>
              <figure v-if="scene.images?.[1]" class="story-scene-thumb" :class="{ 'story-scene-thumb-portrait': scene.images[1].portrait }"><img :src="scene.images[1].src" :alt="scene.images[1].caption" loading="lazy" /></figure>
              <p v-if="scene.images?.length" class="story-scene-credits">
                <span v-for="image in scene.images" :key="image.src">图：{{ image.caption }} · <a v-if="image.href" :href="image.href" target="_blank" rel="noopener noreferrer">{{ image.credit }}</a><template v-else>{{ image.credit }}</template></span>
              </p>
              <p v-if="scene.source" class="story-scene-source">参考资料：{{ scene.source }}</p>

              </details>
          </div>

          <div v-show="isPage('activity-'+task.id)" v-for="task in sceneTasks(scene)" :id="isPage('chapter-'+task.id) ? undefined : 'chapter-'+task.id" :key="task.id" class="story-task" :data-chapter="task.id">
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
.mountain-book:has(.volume-turn) .mountain-envelope:not([open]) {animation-play-state:paused}
.chapter-opening::before {display:none}
.folio-title-page {
  display:grid;grid-template-columns:minmax(0,55fr) minmax(0,45fr);
  min-height:calc(100svh - var(--header-height) - 48px);
  font-family:var(--kai);background:#f7f4e8;color:#1a3a30;
}
.folio-title-page p {margin:0}
.title-chapter,.title-scene {
  display:flex;flex-direction:column;align-items:flex-start;justify-content:center;
  padding:clamp(56px,8vh,112px) clamp(58px,6vw,140px);
}
.title-chapter {
  position:relative;isolation:isolate;justify-content:flex-end;color:#fff9e9;background:#203b30;
}
.title-chapter img,.title-chapter::before {
  position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;
}
.title-chapter::before {content:'';z-index:-1;background:linear-gradient(0deg,#0d241e 0%,#0e271fcc 31%,#0c261c54 68%,transparent)}
.title-number,.scene-number {display:flex;align-items:center;gap:16px;letter-spacing:.12em;color:#ffe6ac;font:18px/1.5 var(--kai)}
.title-number::before,.scene-number::before {content:'';background:currentColor;height:1px;width:44px}
.title-chapter h1 {margin:14px 0 20px;font:400 clamp(36px,4.15vw,86px)/1.24 var(--brush);color:#fff3d2;text-wrap:balance;text-shadow:0 2px 14px #0d231e88}
.title-lead,.title-question {max-width:34em;font-size:clamp(17px,1.28vw,22px);line-height:1.85;text-wrap:pretty}
.title-credit a {text-decoration:underline;text-underline-offset:3px}
.title-chapter .title-credit {margin-top:24px;opacity:.8;font:12px/1.5 sans-serif}
.title-scene {padding-left:clamp(40px,5vw,108px);padding-right:max(134px,7.2vw)}
.scene-number {color:#815b21;letter-spacing:.05em}
.title-scene h2 {font:400 clamp(32px,3.1vw,64px)/1.3 var(--brush);color:#143f32;margin:14px 0 20px;text-wrap:balance}
.title-scene .title-lead {color:#354d43}
.title-scene .title-question {margin-top:14px;border-inline-start:2px solid #b69353;padding-left:15px}
.title-enter {
  display:inline-flex;align-items:center;justify-content:space-between;gap:30px;min-height:48px;margin-top:28px;
  padding:10px 24px;border-radius:4px;background:#1b4a38;color:#fff7dc;font-size:18px;
}
.title-enter:hover,.title-enter:focus-visible {background:#2b624b}
.title-stops {display:grid;width:100%;max-width:36em;margin-top:clamp(28px,6vh,80px);border-top:1px solid #cabf9f}
.title-stops a {
  display:grid;grid-template-columns:3em 1fr auto;align-items:center;
  color:#41574b;border-bottom:1px solid #d8d2bf;min-height:44px;font-size:16px;
}
.title-stops span {font:13px/1.4 sans-serif;color:#806231}
.title-stops a[aria-current] {font-weight:700;color:#154733}
.title-stops a:hover {background:#e8eadc}
@media(max-width:1100px) {
  .title-chapter,.title-scene {padding:40px clamp(26px,4vw,52px) 64px}
}
@media(max-width:760px) {
  .folio-title-page {grid-template-columns:1fr;min-height:auto}
  .title-chapter,.title-scene {padding:26px clamp(20px,6vw,38px)}
  .title-chapter {min-height:clamp(236px,36svh,340px)}
  .title-chapter::before {background:linear-gradient(0deg,#0b211cee 3%,#0b211cc2 48%,#0b211c24)}
  .title-chapter h1 {font-size:clamp(29px,7.6vw,38px);margin:6px 0}
  .title-number,.scene-number {font-size:15px}
  .title-number::before,.scene-number::before {width:28px}
  .title-chapter .title-lead {font-size:15px;line-height:1.6}
  .title-chapter .title-credit {margin-top:12px;font-size:11px}
  .title-scene {padding-bottom:96px}
  .title-scene h2 {margin:8px 0;font-size:29px}
  .title-scene .title-lead,.title-question {font-size:16px;line-height:1.65}
  .title-enter {min-height:44px;margin-top:18px}
}

.invitation-actions {display:flex;justify-content:center;align-items:center;gap:18px;flex-wrap:wrap;margin:24px auto 8px}
/* 章节导航跟随页面，给正文里的输入框和锚点留出两行导航的高度。 */
.mountain-book .chapter-rail {
  position:sticky;top:var(--header-height);z-index:16;display:flex;align-items:center;gap:clamp(10px,1.5vw,25px);
  min-width:0;padding:0 clamp(16px,3.5vw,66px);background:#18372e;box-shadow:inset 0 -1px #dfc99338;
}
.mountain-book.weather-open .chapter-rail {position:absolute;inset:var(--header-height) 0 auto}
.chapter-rail .index-link {padding-right:16px;background:linear-gradient(#a7a98570,#a7a98570) center right / 1px 19px no-repeat}
.chapter-rail .rail-items {min-width:0;overflow-x:auto;scrollbar-width:thin;overscroll-behavior-x:contain}
.rail-path {display:flex;align-items:center;width:max-content;max-width:none;padding:0;margin:0;list-style:none}
.rail-path li {display:flex;align-items:center;flex:none}
.chapter-rail .rail-arrow {
  flex:none;margin-inline:clamp(6px,.72vw,14px);font:16px/1 Georgia,serif;color:#c6b184;
}
.mountain-book .rail-items :is(a,button) {
  display:inline-flex;align-items:center;min-height:44px;padding:0 2px;white-space:nowrap;
  color:#dfddc9;font:clamp(14px,1.03vw,17px)/1.3 var(--kai);background:none;border:0;border-bottom:2px solid transparent;
}
.mountain-book .rail-items .rail-caption {font-size:clamp(15px,1.15vw,20px)}
.mountain-book .rail-items [aria-current] {color:#ffe2a1;border-bottom-color:#dfbd7f}
.mountain-book .rail-items :is(a,button):hover {color:#fff4d9}
.mountain-book .rail-items :focus-visible {outline-offset:-3px}
.mountain-book :deep(:is([id],input,textarea,select,button,a)) {scroll-margin-top:calc(var(--header-height) + 60px)}
.mountain-book .folio-steps {margin-left:auto}
@media(max-width:1100px) {
  .mountain-book .folio-steps {display:flex;flex:none}
  .mountain-book .folio-steps :deep(:is(a,button)) {
    position:static;transform:none;background:none;border:0;border-radius:0;box-shadow:none;
  }
}
@media(max-width:600px) {
  .mountain-book .chapter-rail {gap:8px;padding:0 6px 0 12px}
  .chapter-rail .index-link {padding-right:10px}
  .chapter-rail .rail-items {scrollbar-width:none}
  /* 手机上每次显示一个完整站名。横向滑动仍能找到同章各站。 */
  .mountain-book:not(.weather-open) .rail-items {flex:1;scroll-snap-type:x mandatory}
  .mountain-book:not(.weather-open) .rail-arrow {display:none}
  .mountain-book:not(.weather-open) .rail-path {width:100%}
  .mountain-book:not(.weather-open) .rail-path li {width:100%;scroll-snap-align:start}
  .mountain-book:not(.weather-open) .rail-path li a {display:block;overflow:hidden;text-overflow:ellipsis;line-height:42px}
  .mountain-book .rail-items :is(a,button) {font-size:14px}
  .mountain-book .rail-items .rail-caption {font-size:14px}
}
/* 小目与翻页键共用导航栏，避免盖住观察框和手记的收录按钮。 */
:global(body:has(.chapter-opening) .xiaomu-launcher .xiaomu-name),
:global(body:has(.chapter-opening) .xiaomu-launcher .xiaomu-name small) {color:#1b4637}
@media screen {
  .mountain-book.reading-page .chapter-rail {padding-right:56px}
  :global(body:has(.reading-page) .guide-launcher.xiaomu-launcher) {
    top:var(--header-height);right:6px;bottom:auto;width:44px;height:44px;min-height:44px;padding:0;
  }
  :global(body:has(.reading-page) .xiaomu-launcher .xiaomu-avatar) {width:44px;height:44px}
  :global(body:has(.reading-page) .xiaomu-launcher .xiaomu-name) {display:none}
  :global(body:has(.reading-page) .xiaomu-reaction) {top:calc(var(--header-height) + 52px);bottom:auto}
}
@media(max-width:360px) {
  .mountain-book.reading-page .chapter-rail {gap:3px;padding-left:4px}
  .chapter-rail .index-link {gap:4px;font-size:14px;padding-right:6px}
}

</style>
