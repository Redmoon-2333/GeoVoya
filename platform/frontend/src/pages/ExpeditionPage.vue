<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, BookOpen, Check, Compass, Map as MapIcon, MousePointer2, PawPrint, ScanLine, X } from 'lucide-vue-next'
import { sections, sectionOf, stops } from '../course/atlasStory'
import { trailSites } from '../course/atlasCoordinates'
import type { createAtlasWorld } from '../course/atlasWorld'
import { useStudyModules } from '../modules'
import { useFieldworkStore } from '../stores/fieldwork'
import '../atlas.css'

const SpecimenLab = defineAsyncComponent(() => import('../components/SpecimenLab.vue'))
const AtlasInvestigation = defineAsyncComponent(() => import('../components/AtlasInvestigation.vue'))
const router = useRouter(), route = useRoute()
const store = useFieldworkStore()
const { modules, completed, observationDone } = useStudyModules()
const canvas = ref<HTMLCanvasElement>()
const modal = ref<HTMLDialogElement>()
const modalKind = ref<'map' | 'journal'>('map')
const inMap = ref(false)
const world = shallowRef<ReturnType<typeof createAtlasWorld>>()
const ready = ref(false)
const photoOnly = ref(false)
const unavailable = ref(false)
const lastStop = ref('')
const anchor = shallowRef({ x: 0, y: 0, visible: false })
const current = computed(() => Math.max(0, stops.findIndex(s => s.code === route.query.stop)))
const stop = computed(() => stops[current.value]!)
const cover = computed(() => !route.query.stop && !route.query.work && !route.query.mission && !route.query.question)
const ending = computed(() => route.query.end === '1' && completed.value === 5)
const drawer = computed(() => !ending.value && (route.query.inspect === '1' || !!route.query.work || !!route.query.question))
const section = computed(() => sectionOf(current.value))
const letter = computed(() => [...store.artifacts].filter(item => item.status === 'archived').sort((a,b) => b.updated_at.localeCompare(a.updated_at))[0])
const point = (i: number) => ({ x: 34 + (trailSites[i]![0]+8)*6.65, y: 24 + (trailSites[i]![1]+24)*4.1 })
const routeLine = stops.map((_,i) => [point(i).x,point(i).y].join(',')).join(' ')
let alive = true
let loadingWorld = false
let generation = 0
let focusStep = 0
const baseQuery = () => ({mode:'reader', ...(route.query.demo ? { demo: route.query.demo } : {})})
function travel(index: number, inspect = false, work?: string) {
  const dest = stops[index]
  if (!dest) return
  modal.value?.close()
  return router.push({ path:'/', query:{ ...baseQuery(), stop: dest.code, ...(inspect ? {inspect:'1'} : {}), ...(work ? {work} : {}) } })
}
function inspect() {
  if (cover.value || ending.value || drawer.value || inMap.value) return
  return router.push({path:'/',query:{...route.query, inspect:'1'}})
}
function closeDesk() { return router.replace({ path:'/', query:{...baseQuery(),stop:stop.value.code} }) }
function finish() {
  if (completed.value === 5) void router.push({path:'/',query:{...baseQuery(), stop:'11',end:'1'}})
}
function setFocus(value: number) {focusStep=value; world.value?.setFocus(value)}
function showModal(kind: 'map'|'journal') { modalKind.value=kind; modal.value?.showModal(); inMap.value=true }
function openGuide() { document.querySelector<HTMLButtonElement>('.xiaomu-launcher')?.click() }
async function switchDisplay() {
  photoOnly.value = !(photoOnly.value || unavailable.value)
  try {localStorage.setItem('geovoya:atlas-photo-mode', String(photoOnly.value))} catch { /* Optional preference. */ }
  modal.value?.close()
  loseWorld()
  unavailable.value = false
  if (!photoOnly.value) await startWorld()
}
function mission(id: string) {
  if (id === 'methods') return travel(3,true)
  if (id === 'explore') return travel(observationDone.value ? 6 : 5,true)
  if (id === 'inquiry') return travel(9,true)
  if (id === 'outcomes' || id === 'feedback') return travel(12,true,id)
  if (id === 'library' || id === 'archive') return travel(current.value,true,id)
  return travel(0)
}
function pointChanged(p: {x:number;y:number;visible:boolean}) { anchor.value=p }
async function startWorld() {
  if (!canvas.value || world.value || loadingWorld || cover.value || photoOnly.value || !alive) return
  const token=++generation
  loadingWorld=true
  try {
    const {createAtlasWorld} = await import('../course/atlasWorld')
    if (!alive || !canvas.value || token !== generation) return
    const scene=createAtlasWorld(canvas.value,pointChanged,()=>{ void inspect() },openGuide)
    world.value=scene
    scene.setStop(current.value,true)
    scene.setFocus(focusStep)
    scene.setInspecting(drawer.value)
    ready.value=true
    unavailable.value=false
  } catch (error) {
    unavailable.value=true
    loseWorld()
    console.warn('山图使用图文调查模式。',error)
  } finally { if (token === generation) loadingWorld=false }
}
function loseWorld() {
  generation++; loadingWorld=false; ready.value=false; anchor.value={x:0,y:0,visible:false}
  world.value?.dispose(); world.value=undefined
}
watch(() => route.query.mission, id => {if (typeof id === 'string') void mission(id)}, {immediate:true})
watch(() => route.fullPath, () => {
  document.title = (cover.value ? '循荫入山' : ending.value ? '山中有回信' : stop.value.name + ' · 循荫入山') + ' | 天目·寻境'
}, {immediate:true, flush:'post'})
watch(drawer, open => world.value?.setInspecting(open))
watch(() => route.query.stop, code => {
  if (typeof code !== 'string' || code === '00' || !stops.some(s => s.code === code)) return
  lastStop.value=code
  try {sessionStorage.setItem('geovoya:expedition-stop',code)} catch { /* Storage is optional. */ }
}, {immediate:true})
watch([cover,current], async ([isCover, index])=>{
  if (isCover) {loseWorld();return}
  focusStep=0
  if (world.value) {world.value.setStop(index);return}
  await nextTick()
  void startWorld()
},{flush:'post'})
function keydown(event: KeyboardEvent) {
  if(event.key==='Escape' && drawer.value && !document.querySelector('dialog[open], .guide-panel') && !event.defaultPrevented) {event.preventDefault();void closeDesk()}
}
onMounted(()=>{
  try {if (!lastStop.value) lastStop.value=sessionStorage.getItem('geovoya:expedition-stop') || ''} catch { /* Storage is optional. */ }
  try {photoOnly.value=localStorage.getItem('geovoya:atlas-photo-mode') === 'true'} catch { /* Optional preference. */ }
  void startWorld()
  window.addEventListener('keydown',keydown)
})
onBeforeUnmount(()=>{alive=false;loseWorld();window.removeEventListener('keydown',keydown)})
</script>

<template>
  <div class="atlas-app" :data-cover="cover" :data-stop="stop.code" :data-webgl="ready" :data-inspecting="drawer">
    <header class="atlas-bar">
      <button class="atlas-brand" aria-label="返回山行封面" @click="router.push({path:'/',query:baseQuery()})"><img src="/story/brand-ivory.webp" alt="GeoVoya" /><i></i><span>天目 · 寻境</span></button>
      <nav aria-label="调查导航">
        <button @click="showModal('map')"><MapIcon/>山行路线</button>
        <button @click="showModal('journal')"><BookOpen/>科考手记 <small>{{ completed }}/5</small></button>
        <button class="atlas-guide" @click="openGuide"><PawPrint/>问小目</button>
      </nav>
    </header>
    <section class="atlas-viewport" :aria-label="cover ? '天目山调查出发页' : stop.name">
      <div class="atlas-landscape" :style="!cover && !ready ? {backgroundImage: 'url('+stop.image+')'} : {}"></div>
      <canvas v-if="!cover" ref="canvas" class="atlas-canvas" :class="{visible:ready}" aria-label="西天目山三维调查现场" @webglcontextlost.prevent="unavailable=true; loseWorld()"/>
      <div class="atlas-shade"></div>
      <Transition name="atlas-arrive" mode="out-in">
        <section v-if="cover" key="cover" class="atlas-intro">
          <div class="atlas-kicker"><span></span>西天目山 · 自然地理调查</div>
          <h1>循荫入山<span class="atlas-red-seal" aria-hidden="true">天目</span></h1>
          <p class="atlas-latin" lang="en">Into the Tianmu Mountains</p>
          <p class="atlas-brief">一张杉林旧照，一段待复查的山径。<br/>找到旧照里的树荫，把今天的发现写给下一组。</p>
          <div class="atlas-entry-actions"><button class="atlas-start" @click="travel(0)">展开山图 <ArrowRight/></button><button v-if="lastStop && stops.some(s=>s.code===lastStop && s.code!=='00')" class="atlas-resume" @click="travel(stops.findIndex(s=>s.code===lastStop))">接续上次调查 <ArrowUpRight/></button></div>
        </section>
        <section v-else-if="ending" key="end" class="atlas-return">
          <div class="atlas-kicker"><span></span>山口交接 · 研学完成</div>
          <h1>山中有回信</h1>
          <article><small>给下一组进山的人</small><h2>{{letter?.title}}</h2><p>{{letter?.summary}}</p><blockquote v-if="store.data?.reflection?.text">{{store.data.reflection.text}}</blockquote></article>
          <button class="atlas-start" @click="showModal('journal')">翻看调查记录 <BookOpen/></button>
        </section>
        <section v-else :key="stop.code" class="atlas-location" :class="{compact:drawer}">
          <div class="atlas-kicker"><span></span>{{ sections[section].label }}　/　{{ stop.code }}</div>
          <h1>{{ stop.name }}</h1>
          <p v-if="!drawer">{{ stop.brief }}</p>
          <button v-if="!drawer" class="atlas-inspect" @click="inspect"><ScanLine/>{{ stop.tool }}<ArrowUpRight/></button>
        </section>
      </Transition>
      <button v-if="!cover && !drawer && !ending && ready && anchor.visible" class="atlas-pin" :style="{left:anchor.x+'px',top:anchor.y+'px'}" :aria-label="'调查现场物件：'+stop.tool" @click="inspect"><i></i><span>{{stop.tool}}</span></button>
      <div v-if="cover" class="atlas-legend"><Compass :size="28" stroke-width="1"/><span>浙江 · 临安<small>西天目山</small></span></div>
      <div v-else-if="!drawer && !ending" class="atlas-orbit-help"><MousePointer2 v-if="ready" :size="14"/>{{ ready ? '拖动环视 · 点选地标调查' : photoOnly || unavailable ? '实景图文调查' : '正在展开山谷…' }}</div>
      <Transition name="atlas-desk">
        <aside v-if="drawer && !cover" class="atlas-desk" aria-label="现场调查">
          <header class="atlas-deskbar"><span><ScanLine :size="15"/> 现场调查　/　{{stop.name}}</span><button class="atlas-close" @click="closeDesk" aria-label="收起调查工具"><X :size="18"/></button></header>
          <div class="atlas-deskbody" :key="stop.code">
            <SpecimenLab v-if="stop.code==='03' && (!route.query.work || route.query.work==='methods')" :initial-question="typeof route.query.question === 'string' ? route.query.question : undefined" @advance="travel(4)" @focus="setFocus" @answer="world?.signal($event)" />
            <AtlasInvestigation v-else :stop="stop.code" @advance="travel(current+1)" @focus="setFocus" @finish="finish"/>
          </div>
        </aside>
      </Transition>
    </section>
    <footer class="atlas-rail">
      <button class="atlas-rail-title" @click="showModal('map')"><Compass/> <span>山行路线<small>13 个调查站</small></span></button>
      <nav aria-label="山行章节"><button v-for="(part,i) in sections" :key="part.start" :class="{active:section===i}" @click="travel(part.start)"><i></i><span>{{part.label}}</span></button></nav>
      <button class="atlas-rail-map" @click="showModal('map')">全图 <ArrowUpRight :size="14"/></button>
    </footer>
    <dialog ref="modal" class="atlas-modal" @close="inMap=false" @click="($event.target===modal) && modal?.close()">
      <div class="atlas-modal-sheet">
        <header><div><small>西天目山 · 野外调查</small><h2>{{modalKind==='map'?'山行路线':'科考手记'}}</h2></div><button class="atlas-close" aria-label="关闭" @click="modal?.close()"><X/></button></header>
        <template v-if="modalKind==='map'">
          <div class="atlas-map-content">
            <svg class="atlas-cartogram" viewBox="0 0 250 216" role="img" aria-label="十三站的相对位置示意">
              <defs><pattern id="atlas-grid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0V14" fill="none" stroke="currentColor" opacity=".13" stroke-width=".6"/></pattern></defs>
              <rect width="250" height="216" fill="url(#atlas-grid)"/>
              <text x="10" y="15" class="atlas-map-note">山径示意</text>
              <polyline :points="routeLine" fill="none" stroke="#a66b41" stroke-width="1.6" stroke-linejoin="round" stroke-dasharray="4 2"/>
              <g v-for="(s,i) in stops" :key="s.code" :transform="'translate('+point(i).x+' '+point(i).y+')'"><circle :r="i===current ? 6:3.5" :fill="i===current?'#a64e33':'#305648'"/><text x="7" y="-3">{{s.code}}</text></g>
            </svg>
            <div class="atlas-stop-list"><button v-for="(s,i) in stops" :key="s.code" :aria-current="!cover && current===i?'location':undefined" @click="travel(i)"><small>{{s.code}}</small>{{s.name}}<ArrowUpRight/></button></div>
          </div>
        </template>
        <div v-else class="atlas-tasks"><p>已完成 {{completed}} / 5 项研学记录</p><button v-for="item in modules" :key="item.id" @click="mission(item.id)"><Check v-if="item.done"/><i v-else></i><span><b>{{item.title}}</b><small>{{item.task}}</small></span><ArrowUpRight/></button>
          <button @click="mission('archive')"><BookOpen/><span>科考档案馆</span><ArrowUpRight/></button>
          <button @click="mission('library')"><BookOpen/><span>课程资料库</span><ArrowUpRight/></button>
        </div>
        <div class="atlas-modal-links"><RouterLink class="atlas-course-link" :to="{path:'/',query:{...baseQuery(),view:'course'}}"><ArrowDownLeft :size="15"/> 进入课程总览</RouterLink>
          <button @click="switchDisplay">{{ photoOnly || unavailable ? '启用三维山图' : '使用实景图文模式' }}</button></div>
      </div>
    </dialog>
  </div>
</template>
