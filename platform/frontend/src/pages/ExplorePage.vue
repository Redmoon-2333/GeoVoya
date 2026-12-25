<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onBeforeActivityUpdate, useActivityRoute, useActivityRouter } from '../inlineStudy'
import { ArrowLeftRight, ArrowRight, Bookmark, Check, ChevronLeft, ChevronRight, Image, Info, MapPin, Maximize2, Mountain, Route, X } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { notify, reportError } from '../notice'
import { photoCredit } from '../curriculum'
import { useUnsaved } from '../useUnsaved'
import ObservationForm from '../components/ObservationForm.vue'
import LocalPanorama from '../components/LocalPanorama.vue'
import SpatialWorkbench from '../components/SpatialWorkbench.vue'
import ModuleSubnav from '../components/ModuleSubnav.vue'
import ExplorationTasks from '../components/ExplorationTasks.vue'
import { localState } from '../localState'
import type { PanoramaSample, PanoramaHotspot } from '../types'

const store = useFieldworkStore()
const route = useActivityRoute()
const router = useActivityRouter()
const dirty = ref(false)
const confirmLeave = useUnsaved(dirty)
const selectedId = ref(store.lastNode || store.nodes[0]!.id)
const node = computed(() => store.node(selectedId.value))
const resource = computed(() => store.resource(node.value.resource_id))
type ViewMode = 'photo' | 'panorama' | 'terrain' | 'profile'
const mode = ref<ViewMode>('photo')
watch(() => route.query.view, view => { mode.value = ['panorama', 'terrain', 'profile'].includes(String(view)) ? view as ViewMode : 'photo'; dirty.value = false }, { immediate: true })
function setMode(view: ViewMode) { router.replace({ query: { ...route.query, view } }) }
const tourNotes = localState<string>('panorama-notes', '')
const prompts = computed(() => mode.value === 'panorama' ? [
  '林冠哪里密、哪里疏？哪些地方透着光？',
  '从地表到树梢，你能分出几层植物？',
  '要解释这些差异，还需要哪些地点或季节资料？',
] : [
  '从山脚到山顶，依次经过哪些植被带？',
  '比较相邻两带，常绿树和落叶树的比例可能怎样变化？',
  '同一海拔的阳坡和阴坡，植被会一样吗？',
])
const sceneIndex = ref(0), hotspot = ref<PanoramaHotspot>()
const panoramas = computed<PanoramaSample[]>(() => [
  ...(store.catalog?.panorama_samples || []),
  ...['CAM_20260818103703_0032_D.JPG', 'CAM_20260818103812_0034_D.JPG'].map((filename, i) => ({ id: `local-scene-${i + 2}`, title: `天目山全景 ${i + 2}`, image: `/media/panorama-${i + 2}.webp`, filename, source: '团队提供 / 天目山全景图片-202608 / CAM_001', source_version: 'local-panorama-v1', scope: '拍摄地点和植被带未标明。可观察林冠和地表，不能据此判断海拔。', status: 'technical_sample', hotspots: [] })),
])
const panorama = computed(() => panoramas.value[sceneIndex.value])
function selectScene(index: number) { sceneIndex.value = index; hotspot.value = undefined }
const comparing = ref(false)
const comparisonId = ref(store.resources[1]!.id)
const comparison = computed(() => store.resource(comparisonId.value))
const collecting = ref(false)
const zoom = ref<HTMLDialogElement>()
const index = computed(() => store.nodes.findIndex((item) => item.id === selectedId.value))

watch(() => route.query.node, (id) => {
  if (typeof id === 'string' && store.nodes.some((item) => item.id === id)) selectedId.value = id
}, { immediate: true })
watch(selectedId, (id) => {
  dirty.value = false
  if (comparisonId.value === node.value.resource_id) comparisonId.value = store.resources.find((item) => item.id !== node.value.resource_id)!.id
  store.rememberNode(id).catch(cause => reportError(cause, '未能记住这张照片的位置，下次可从照片列表中重新选择。'))
}, { immediate: true })
onBeforeActivityUpdate((to, from) => (to.query.node === from.query.node && to.query.view === from.query.view) || confirmLeave())

function select(id: string) {
  if (id !== selectedId.value) router.replace({ query: { ...route.query, node: id } })
}
async function collect() {
  collecting.value = true
  try { await store.collect(resource.value.id); notify('已收藏这张照片和出处，可在科考档案馆查看。') }
  catch (cause) { reportError(cause, '未能收藏照片，请稍后再试。') }
  finally { collecting.value = false }
}
</script>

<template>
  <div class="page-heading"><div><StudyHeading><span class="step-number">02</span> 空间探索</StudyHeading><p>选一张实景照片，写下你的发现。再到地带性课程中比较不同海拔的植被。</p></div></div>
  <ModuleSubnav />
  <ExplorationTasks />
  <div class="tab-bar view-switcher" role="tablist" aria-label="空间视图"><button role="tab" :aria-selected="mode === 'photo'" :class="{ active: mode === 'photo' }" @click="setMode('photo')"><Image :size="17" />实景观察</button><button role="tab" :aria-selected="mode === 'panorama'" :class="{ active: mode === 'panorama' }" @click="setMode('panorama')"><Maximize2 :size="17" />360° 全景</button><button role="tab" :aria-selected="mode === 'terrain'" :class="{ active: mode === 'terrain' }" @click="setMode('terrain')"><Mountain :size="17" />数字沙盘</button><button role="tab" :aria-selected="mode === 'profile'" :class="{ active: mode === 'profile' }" @click="setMode('profile')"><Route :size="17" />山地剖面</button></div>
  <div class="explore-layout" :class="{ 'scene-first': mode !== 'photo' }">
    <section class="explore-main">
      <template v-if="mode === 'photo'">
        <div class="photo-toolbar"><div><span class="status-tag green">照片 {{ node.code }}</span><h2>{{ node.title }}</h2></div><div class="toolbar-actions"><button class="icon-button" :class="{ 'is-active': comparing }" :aria-pressed="comparing" title="并排对比照片" aria-label="并排对比照片" @click="comparing = !comparing"><ArrowLeftRight :size="18" /></button><button class="icon-button" title="放大照片" aria-label="放大照片" @click="zoom?.showModal()"><Maximize2 :size="18" /></button></div></div>
        <div class="photo-viewer" :class="{ comparing }">
          <figure><img :src="resource.image" :alt="resource.title" /><figcaption>{{ resource.title }}<span>实景照片</span></figcaption></figure>
          <figure v-if="comparing"><img :src="comparison.image" :alt="comparison.title" /><figcaption><select v-model="comparisonId" aria-label="选择对比照片"><option v-for="item in store.resources.filter((item) => item.id !== resource.id)" :key="item.id" :value="item.id">{{ item.title }}</option></select></figcaption></figure>
        </div>
        <div class="viewer-bottom"><span><MapPin :size="15" />地点与海拔未标注</span><button class="button secondary compact" :disabled="collecting || store.isFavorite(resource.id)" @click="collect"><Check v-if="store.isFavorite(resource.id)" :size="16" /><Bookmark v-else :size="16" />{{ store.isFavorite(resource.id) ? '已收藏' : '收藏这份资料' }}</button></div>
        <div class="focus-note"><Info :size="19" /><p>{{ resource.focus }}</p></div>
        <details class="source-details"><summary>资料来源与适用范围</summary><p>{{ photoCredit(resource.source) }}</p><p>{{ resource.scope }}</p></details>
      </template>
      <template v-else-if="mode === 'panorama'"><LocalPanorama v-if="panorama" :key="panorama.id" :panorama="panorama" @hotspot="hotspot = $event"/><div v-if="hotspot" class="focus-note panorama-hotspot-note"><Info :size="18"/><p><strong>{{ hotspot.title }}</strong>：{{ hotspot.prompt }}</p></div><div class="viewer-bottom"><button class="button secondary compact" :disabled="sceneIndex === 0" @click="selectScene(sceneIndex - 1)">上一处影像</button><span>{{ sceneIndex + 1 }} / {{ panoramas.length }} · 编号不代表行进顺序</span><button class="button secondary compact" :disabled="sceneIndex === panoramas.length - 1" @click="selectScene(sceneIndex + 1)">下一处影像</button></div></template>
      <SpatialWorkbench v-else :mode="mode" />
    </section>
    <aside v-if="mode === 'photo'" class="sample-tray" aria-label="观察照片">
        <div class="section-heading node-heading"><h2>观察照片</h2><span class="muted small">照片按编号排列，与路线顺序无关</span></div>
        <div class="node-strip"><button v-for="item in store.nodes" :key="item.id" :class="{ selected: item.id === selectedId }" @click="select(item.id)"><img :src="store.resource(item.resource_id).thumbnail" :alt="item.title" /><span><small>{{ item.code }}</small>{{ item.title }}<Check v-if="store.observations.some((observation) => observation.node_id === item.id)" :size="15" /></span></button></div>
        <div class="node-pagination"><button class="button subtle compact" :disabled="index === 0" @click="select(store.nodes[index - 1]!.id)"><ChevronLeft :size="16" />上一张</button><span>{{ index + 1 }} / {{ store.nodes.length }}</span><button class="button subtle compact" :disabled="index === store.nodes.length - 1" @click="select(store.nodes[index + 1]!.id)">下一张<ChevronRight :size="16" /></button></div>
    </aside>
    <aside class="observation-panel"><ObservationForm v-if="mode === 'photo'" :node-id="selectedId" @dirty="dirty = $event" /><template v-else><h2>{{ mode === 'panorama' ? '全景观察笔记' : '这次考察，留意什么？' }}</h2><div class="observation-prompts"><p v-for="(prompt, i) in prompts" :key="prompt"><span>0{{ i + 1 }}</span>{{ prompt }}</p></div><label class="field-label" for="tour-notes">我的随手记</label><textarea id="tour-notes" v-model="tourNotes" rows="7" maxlength="4000" placeholder="记录新发现、想验证的问题……"/><p class="save-caption">全景、沙盘和剖面共用这份随手记，自动保存在当前浏览器。实景观察和课程笔记需分别保存。</p><StudyLink to="/library" class="button secondary full">查阅课程资料<ArrowRight :size="16" /></StudyLink></template><StudyLink to="/archive" class="text-link archive-shortcut">进入科考档案馆<ArrowRight :size="16" /></StudyLink></aside>
  </div>
  <dialog ref="zoom" class="photo-dialog" @click="($event.target === zoom) && zoom?.close()"><div class="dialog-toolbar"><h2>{{ resource.title }}</h2><button class="icon-button" aria-label="关闭放大照片" @click="zoom?.close()"><X :size="22" /></button></div><img :src="resource.image" :alt="resource.title" /><p>{{ photoCredit(resource.source) }} · {{ resource.scope }}</p></dialog>
</template>
