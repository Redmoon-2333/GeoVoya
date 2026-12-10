<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { folios, resolveFolio } from './course/folios'
import { storyChapters } from './course/chapters'
import { useRoute } from 'vue-router'
import {
  ArrowRight, BookOpenCheck, Check, CheckCircle2, House, Leaf, Menu, Mountain,
  PanelLeftClose, RotateCw, X,
} from 'lucide-vue-next'
import { useFieldworkStore } from './stores/fieldwork'
import { notice } from './notice'
import CourseAccount from './components/CourseAccount.vue'
import PlantReward from './components/PlantReward.vue'
import FieldBackpack from './components/FieldBackpack.vue'
import { backpackOpen, checkPlantScroll } from './course/plantBook'
import { accountDialog, courseUser } from './account'
import { UserRound } from 'lucide-vue-next'
import GuidePanel from './components/GuidePanel.vue'
import OnboardingTour from './components/OnboardingTour.vue'
import { focusIfActive } from './focus'
import { rememberStudyLocation, studyModules, studyTools, useStudyModules } from './modules'
import { start } from './onboarding'
import { provideInlineStudy } from './inlineStudy'

const store = useFieldworkStore()
const route = useRoute()
const chapterIndex = computed(() => storyChapters.indexOf(folios[resolveFolio(route.hash,route.query.study)]!.chapter))
const sidebarOpen = ref(false)
const sidebar = ref<HTMLElement>(), menuButton = ref<HTMLButtonElement>()
const { modules, completed, next } = useStudyModules()
const inlineStudy = provideInlineStudy()
const activePath = inlineStudy.currentPath
const activeModule = computed(() => modules.value.find(item => item.matches(activePath.value)))
watch(sidebarOpen, async open => { await nextTick(); if (open) requestAnimationFrame(() => { if (sidebarOpen.value) focusIfActive(sidebar.value?.querySelector<HTMLAnchorElement>('a')) }); else focusIfActive(menuButton.value) })
function trapNavigation(event: KeyboardEvent) {
  if (!sidebarOpen.value) return
  if (event.key === 'Escape') { event.preventDefault(); sidebarOpen.value = false; return }
  if (event.key !== 'Tab') return
  const elements = sidebar.value?.querySelectorAll<HTMLElement>('a, button')
  if (!elements?.length) return
  const first = elements[0], last = elements[elements.length - 1]
  if (!sidebar.value?.contains(document.activeElement)) { event.preventDefault(); first?.focus(); return }
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
  if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
}
watch(() => route.fullPath, async () => {
  await nextTick()
  rememberStudyLocation(route.fullPath)
  if (sidebarOpen.value) sidebarOpen.value = false
}, { immediate: true })
onMounted(() => {
  store.initialize()
  void checkPlantScroll().catch(()=>{})
  document.addEventListener('keydown', trapNavigation)
})
onBeforeUnmount(() => document.removeEventListener('keydown', trapNavigation))
</script>

<template>
  <a href="#main-content" class="skip-link">跳到主要内容</a>
  <header class="app-header" :class="{ 'home-header': route.path === '/' }">
    <div class="brand-wrap">
      <button ref="menuButton" class="icon-button mobile-menu" title="打开研学导航" aria-label="打开研学导航" :aria-expanded="sidebarOpen" aria-controls="study-navigation" @click="sidebarOpen = !sidebarOpen">
        <Menu :size="21" />
      </button>
      <StudyLink to="/" class="brand" aria-label="天目寻境，课程入口">
        <picture class="brand-mark">
          <source media="(min-width: 1231px)" srcset="/brand/geovoya-wordmark.png" />
          <img src="/brand/geovoya-mark.png" alt="" />
        </picture>
        <span><strong>天目<span class="brand-dot">·</span>寻境</strong><small>西天目山自然地理研学</small></span>
      </StudyLink>
    </div>
    <div v-if="sidebarOpen" class="sidebar-backdrop" @click="sidebarOpen = false" />
    <div v-if="!store.loading && !store.error" id="study-navigation" ref="sidebar" class="study-sidebar" :class="{ open: sidebarOpen }" :role="sidebarOpen ? 'dialog' : undefined" :aria-modal="sidebarOpen || undefined" aria-label="研学导航">
      <div class="sidebar-heading"><span>研学路线</span><button class="icon-button mobile-menu" aria-label="收起研学导航" @click="sidebarOpen = false"><PanelLeftClose :size="18" /></button></div>
      <StudyLink to="/" class="sidebar-home" aria-label="首页" title="首页" :aria-current="route.path === '/' ? 'page' : undefined" @click="sidebarOpen = false"><House :size="18" /><span>首页</span></StudyLink>
      <nav v-if="route.path==='/'" class="journey-nav chapter-navigation" aria-label="山行章节" :style="{'--chapter-progress':chapterIndex/(storyChapters.length-1)}">
        <a v-for="(chapter, index) in storyChapters" :aria-current="index === chapterIndex ? 'step' : undefined" :class="{ traversed:index < chapterIndex }" :key="chapter.id" :href="'#story-'+chapter.id" :title="chapter.name" @click="sidebarOpen=false">
          {{ chapter.name.split(' · ')[0] }}
        </a>
      </nav>
      <nav v-else class="journey-nav" aria-label="研学流程">
        <StudyLink v-for="item in modules" :key="item.id" :to="item.target"
          :class="{ active: item.matches(activePath), complete: item.done, recommended: next?.id === item.id }"
          :aria-current="item.matches(activePath) ? 'step' : undefined"
          @click="sidebarOpen = false">
          <span class="journey-number"><Check v-if="item.done" :size="15" /><template v-else>{{ item.number }}</template></span>
          <span class="journey-link-copy"><strong>{{ item.title }}</strong><small :data-state="item.state">{{ item.stateLabel }}</small></span>
        </StudyLink>
      </nav>
      <div class="journey-progress">
        <div><span>基础任务</span><strong>{{ completed }}<small> / {{ studyModules.length }}</small></strong></div>
        <progress :value="completed" :max="studyModules.length" aria-label="已完成的基础学习任务" />
      </div>
      <StudyLink v-if="next" :to="next.target" class="sidebar-next" @click="sidebarOpen = false">
        <span>建议继续</span><strong>{{ next.title }}<ArrowRight :size="16" /></strong>
      </StudyLink>
    </div>
      <div v-if="!store.loading && !store.error" class="sidebar-tools" :inert="sidebarOpen">
        <button id="field-bag-trigger" type="button" aria-label="研学背包" title="研学背包" aria-controls="field-backpack" aria-haspopup="dialog" :aria-expanded="backpackOpen" @click="backpackOpen=true"><img src="/story/field-backpack.webp" width="25" height="25" alt=""/></button>
        <StudyLink v-for="tool in studyTools" :key="tool.path" :to="tool.path" :aria-label="tool.title" :title="tool.title" :aria-current="activePath === tool.path ? 'page' : undefined" @click="sidebarOpen = false"><component :is="tool.icon" :size="19" /></StudyLink>
        <button type="button" class="sidebar-tour" aria-label="我的研学账号" :title="courseUser?.username" @click="accountDialog = true"><UserRound :size="19"/></button>
        <button type="button" class="sidebar-tour" aria-label="新手引导" title="新手引导" @click="sidebarOpen = false; start()"><BookOpenCheck :size="19" /></button>
      </div>
  </header>

  <div v-if="store.loading" class="app-status"><RotateCw class="spin" :size="28" /><h1>正在打开研学档案</h1></div>
  <div v-else-if="store.error" class="app-status" role="alert">
    <Mountain :size="40" /><h1>暂时无法打开档案</h1><p>{{ store.error }}</p>
    <button class="button primary" @click="store.initialize()"><RotateCw :size="16" />重新连接</button>
  </div>
  <main v-else id="main-content" class="main-content" :class="route.path === '/' ? 'story-home' : 'learning-workspace'" :data-chapter="activeModule?.id" :inert="sidebarOpen">
    <StudyLink v-if="route.path !== '/'" :to="{ path: '/', hash: activeModule ? `#chapter-${activeModule.id}` : '#module-tools' }" class="learning-story-return"><ArrowRight :size="14" />回到研学故事</StudyLink>
    <RouterView />
    <footer v-if="route.path !== '/'" class="page-footer"><span><Leaf :size="13" />天目·寻境</span></footer>
  </main>
  <div :inert="sidebarOpen"><GuidePanel /></div>
  <OnboardingTour />
  <CourseAccount />
  <FieldBackpack />
  <PlantReward />
  <Transition name="toast">
    <div v-if="notice" class="toast-notice" :class="{ error: notice.error }" role="status" aria-live="polite">
      <X v-if="notice.error" :size="18" /><CheckCircle2 v-else :size="18" /><span>{{ notice.text }}</span>
      <button class="icon-button" aria-label="关闭提示" @click="notice = null"><X :size="16" /></button>
    </div>
  </Transition>
</template>
