<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onBeforeActivityUpdate, useActivityRoute, useActivityRouter } from '../inlineStudy'
import { ArrowLeftRight, ArrowRight, Bookmark, Check, ChevronLeft, ChevronRight, Image, Info, MapPin, Maximize2, Mountain, Route, X } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { notify, reportError } from '../notice'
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
const sceneIndex = ref(0), hotspot = ref<PanoramaHotspot>()
const panoramas = computed<PanoramaSample[]>(() => [
  ...(store.catalog?.panorama_samples || []),
  ...['CAM_20260818103703_0032_D.JPG', 'CAM_20260818103812_0034_D.JPG'].map((filename, i) => ({ id: `local-scene-${i + 2}`, title: `天目山全景 ${i + 2}`, image: `/media/panorama-${i + 2}.webp`, filename, source: '团队提供 / 天目山全景图片-202608 / CAM_001', source_version: 'local-panorama-v1', scope: '采集地点与植被带归属未标注。', status: 'technical_sample', hotspots: [] })),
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
  store.rememberNode(id).catch(reportError)
}, { immediate: true })
onBeforeActivityUpdate((to, from) => (to.query.node === from.query.node && to.query.view === from.query.view) || confirmLeave())

function select(id: string) {
  if (id !== selectedId.value) router.replace({ query: { ...route.query, node: id } })
}
async function collect() {
  collecting.value = true
  try { await store.collect(resource.value.id); notify('已加入发现收藏，来源一并保留。') }
  catch (cause) { reportError(cause) }
  finally { collecting.value = false }
}
</script>

<template>
  <div class="page-heading"><div><StudyHeading><span class="step-number">02</span> 空间探索</StudyHeading><p>在实景、全景、沙盘与剖面之间切换，把观察变成可以回到原处的记录。</p></div></div>
  <ModuleSubnav />
  <ExplorationTasks />
  <div class="tab-bar view-switcher" role="tablist" aria-label="空间视图"><button role="tab" :aria-selected="mode === 'photo'" :class="{ active: mode === 'photo' }" @click="setMode('photo')"><Image :size="17" />实景观察</button><button role="tab" :aria-selected="mode === 'panorama'" :class="{ active: mode === 'panorama' }" @click="setMode('panorama')"><Maximize2 :size="17" />360° 全景</button><button role="tab" :aria-selected="mode === 'terrain'" :class="{ active: mode === 'terrain' }" @click="setMode('terrain')"><Mountain :size="17" />数字沙盘</button><button role="tab" :aria-selected="mode === 'profile'" :class="{ active: mode === 'profile' }" @click="setMode('profile')"><Route :size="17" />山地剖面</button></div>
  <div class="explore-layout" :class="{ 'scene-first': mode !== 'photo' }">
    <section class="explore-main">
      <template v-if="mode === 'photo'">
        <div class="photo-toolbar"><div><span class="status-tag green">素材 {{ node.code }}</span><h2>{{ node.title }}</h2></div><div class="toolbar-actions"><button class="icon-button" :class="{ 'is-active': comparing }" :aria-pressed="comparing" title="并排对比照片" aria-label="并排对比照片" @click="comparing = !comparing"><ArrowLeftRight :size="18" /></button><button class="icon-button" title="放大照片" aria-label="放大照片" @click="zoom?.showModal()"><Maximize2 :size="18" /></button></div></div>
        <div class="photo-viewer" :class="{ comparing }">
          <figure><img :src="resource.image" :alt="resource.title" /><figcaption>{{ resource.title }}<span>普通照片</span></figcaption></figure>
          <figure v-if="comparing"><img :src="comparison.image" :alt="comparison.title" /><figcaption><select v-model="comparisonId" aria-label="选择对比照片"><option v-for="item in store.resources.filter((item) => item.id !== resource.id)" :key="item.id" :value="item.id">{{ item.title }}</option></select></figcaption></figure>
        </div>
        <div class="viewer-bottom"><span><MapPin :size="15" />地点与海拔未标注</span><button class="button secondary compact" :disabled="collecting || store.isFavorite(resource.id)" @click="collect"><Check v-if="store.isFavorite(resource.id)" :size="16" /><Bookmark v-else :size="16" />{{ store.isFavorite(resource.id) ? '已收藏' : '收藏这份资料' }}</button></div>
        <div class="focus-note"><Info :size="19" /><p>{{ resource.focus }}</p></div>
        <details class="source-details"><summary>资料来源与适用范围</summary><p>{{ resource.source }}</p><p>{{ resource.scope }}</p><span class="muted small">素材版本：{{ resource.source_version }}</span></details>
      </template>
      <template v-else-if="mode === 'panorama'"><LocalPanorama v-if="panorama" :key="panorama.id" :panorama="panorama" @hotspot="hotspot = $event"/><div v-if="hotspot" class="focus-note panorama-hotspot-note"><Info :size="18"/><p><strong>{{ hotspot.title }}</strong>：{{ hotspot.prompt }}</p></div><div class="viewer-bottom"><button class="button secondary compact" :disabled="sceneIndex === 0" @click="selectScene(sceneIndex - 1)">上一处影像</button><span>{{ sceneIndex + 1 }} / {{ panoramas.length }} · 素材序号不代表路线</span><button class="button secondary compact" :disabled="sceneIndex === panoramas.length - 1" @click="selectScene(sceneIndex + 1)">下一处影像</button></div></template>
      <SpatialWorkbench v-else :mode="mode" />
    </section>
    <aside v-if="mode === 'photo'" class="sample-tray" aria-label="观察素材">
        <div class="section-heading node-heading"><h2>观察素材</h2><span class="muted small">素材编号不代表地理路线顺序</span></div>
        <div class="node-strip"><button v-for="item in store.nodes" :key="item.id" :class="{ selected: item.id === selectedId }" @click="select(item.id)"><img :src="store.resource(item.resource_id).thumbnail" :alt="item.title" /><span><small>{{ item.code }}</small>{{ item.title }}<Check v-if="store.observations.some((observation) => observation.node_id === item.id)" :size="15" /></span></button></div>
        <div class="node-pagination"><button class="button subtle compact" :disabled="index === 0" @click="select(store.nodes[index - 1]!.id)"><ChevronLeft :size="16" />上一份</button><span>{{ index + 1 }} / {{ store.nodes.length }}</span><button class="button subtle compact" :disabled="index === store.nodes.length - 1" @click="select(store.nodes[index + 1]!.id)">下一份<ChevronRight :size="16" /></button></div>
    </aside>
    <aside class="observation-panel"><ObservationForm v-if="mode === 'photo'" :node-id="selectedId" @dirty="dirty = $event" /><template v-else><h2>{{ mode === 'panorama' ? '全景观察草记' : '这次考察，留意什么？' }}</h2><div class="observation-prompts"><p><span>01</span>看叶片与林冠，区分可以直接看到的事实和推测。</p><p><span>02</span>比较林下、树干与群落层次，寻找需要核实的细节。</p><p><span>03</span>海拔、坡向与季节资料是否足够支持你的判断？</p></div><label class="field-label" for="tour-notes">我的随手记</label><textarea id="tour-notes" v-model="tourNotes" rows="7" maxlength="4000" placeholder="记录新发现、想验证的问题……"/><p class="save-caption">自动保存</p><StudyLink to="/library" class="button secondary full">查阅课程资料<ArrowRight :size="16" /></StudyLink></template><StudyLink to="/archive" class="text-link archive-shortcut">进入科考档案馆<ArrowRight :size="16" /></StudyLink></aside>
  </div>
  <dialog ref="zoom" class="photo-dialog" @click="($event.target === zoom) && zoom?.close()"><div class="dialog-toolbar"><h2>{{ resource.title }}</h2><button class="icon-button" aria-label="关闭放大照片" @click="zoom?.close()"><X :size="22" /></button></div><img :src="resource.image" :alt="resource.title" /><p>{{ resource.filename }} · 普通照片</p></dialog>
</template>
