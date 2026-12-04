<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { ArrowLeft, ArrowRight } from 'lucide-vue-next'
import type { StoryScene } from '../course/chapters'
import { useFieldworkStore } from '../stores/fieldwork'
import { lookAtFeatureKey } from '../course/journeyObservation'
import CourseImage from './CourseImage.vue'

defineProps<{ scene: StoryScene }>()
const store = useFieldworkStore()
const look = inject(lookAtFeatureKey, undefined)
const stations = computed(() => store.nodes.slice(0, 3))
const selected = ref<string[]>([])
const comparison = computed(() => selected.value.flatMap(id => {
  const node = stations.value.find(item => item.id === id)
  return node ? [{ node, resource: store.resource(node.resource_id) }] : []
}))

function pickStation(id: string, index: number) {
  selected.value = selected.value.includes(id) ? selected.value.filter(item => item !== id) : [...selected.value.slice(-1), id]
  look?.({ scene: '05', offset: (index - 1) * .18 })
}

const evidenceIndex = ref(0)
const evidenceLocations = [
  { label: '树冠', target: '/explore?node=sample-03', prompt: '记下枝叶覆盖情况。单张林冠照能说明哪些可见现象？', source: '林冠实景照片' },
  { label: '枝干', target: '/explore?node=sample-02', prompt: '先标记树干上能看到的细节，再列出需要复查的部分。', source: '树干实景照片' },
  { label: '土壤', target: '/geography/tianmu', prompt: '用课程中的土壤资料比较生境条件，再讨论哪些线索还缺证据。', source: '山地土壤课程资料' },
]
const evidence = computed(() => evidenceLocations[evidenceIndex.value]!)

function pickEvidence(index: number) {
  evidenceIndex.value = index
  look?.({ scene: '08', offset: (index - 1) * .14 })
}

const region = ref(0)
const regions = [
  { label: '浙江', note: '先将视野放到浙江省，寻找西北方向。' },
  { label: '杭州临安', note: '把区域缩小到杭州临安，读图时辨认山地与城镇的位置。' },
  { label: '西天目山', note: '再把视线带回山脊、沟谷和仙人顶。' },
]
const bamboo = ref(0)
const bambooSteps = [
  '地表能看到竹林与邻近林分的交界。',
  '地下竹鞭可以沿土层向林缘外延伸。',
  '竹鞭上的芽有机会在边界外长成新笋。',
]
const renewal = ref(0)
const renewalTypes = [
  { label: '基部萌蘖', title: '从母树基部长出新枝', detail: '观察新枝与原树基部是否相连。可以用全株与基部近照相互印证。' },
  { label: '种子更新', title: '种子萌发后形成幼苗', detail: '观察幼苗与母树之间的位置关系，并记录周围光照和林下环境。' },
]
const renewalNote = computed(() => renewalTypes[renewal.value]!)
</script>

<template>
  <section v-if="scene.code === '01'" class="story-scene-activities" aria-label="区域定位">
    <div class="story-region">
      <svg viewBox="0 0 92 70" aria-hidden="true">
        <rect v-for="(size, i) in [76, 52, 26]" :key="size" :x="8 + i * 9" :y="6 + i * 8" :width="size" :height="58 - i * 18" :class="{ selected: region === i }" />
        <circle cx="37" cy="32" r="3" />
      </svg>
      <div>
        <div class="story-scene-options" role="group" aria-label="区域尺度示意">
          <button v-for="(item, index) in regions" :key="item.label" type="button" :aria-pressed="region === index" @click="region = index">{{ item.label }}</button>
        </div>
        <p aria-live="polite">{{ regions[region]?.note }}</p>
      </div>
    </div>
  </section>

  <section v-else-if="scene.code === '05'" id="mountain-transect" class="story-scene-activities mountain-transect" aria-label="沿样带看森林">
    <p>任选两处观察，比较林相。素材的位置和海拔仍以原资料为准。</p>
    <div class="story-scene-options" role="group" aria-label="选择观察素材">
      <button v-for="(node, index) in stations" :key="node.id" type="button" :aria-pressed="selected.includes(node.id)" @click="pickStation(node.id, index)">{{ node.title }}</button>
    </div>
    <div v-if="comparison.length" class="transect-comparison">
      <StudyLink v-for="item in comparison" :key="item.node.id" :to="`/explore?node=${item.node.id}`">
        <CourseImage :src="item.resource.thumbnail" :alt="item.node.title" />
        <strong>{{ item.node.title }}</strong>
        <small>打开原图与观察记录</small>
      </StudyLink>
    </div>
    <a href="#scene-05A" class="story-resume">转到山体剖面<ArrowRight :size="16" /></a>
  </section>

  <div v-else-if="scene.code === '05A'" class="story-scene-links">
    <StudyLink to="/explore?view=profile" class="story-button">打开山地剖面与带谱排序<ArrowRight :size="16" /></StudyLink>
  </div>

  <div v-else-if="scene.code === '07'" class="story-photo-comparison" aria-label="老大树王影像对照">
    <figure v-for="photo in scene.images" :key="photo.src">
      <img :src="photo.src" :alt="photo.caption" loading="lazy" decoding="async" />
      <figcaption>{{ photo.caption }}</figcaption>
    </figure>
  </div>

  <section v-else-if="scene.code === '08'" class="story-scene-activities evidence-trace" aria-label="古杉的三个取证处">
    <div class="story-scene-options" role="group" aria-label="切换古杉观察位置">
      <button v-for="(item, index) in evidenceLocations" :key="item.label" type="button" :aria-pressed="index === evidenceIndex" @click="pickEvidence(index)">{{ item.label }}</button>
    </div>
    <div aria-live="polite"><p>{{ evidence.prompt }}</p><StudyLink :to="evidence.target" class="story-resume">{{ evidence.source }}<ArrowRight :size="16" /></StudyLink></div>
    <StudyLink to="/inquiry?tab=workbench&question=symptoms" class="story-resume">带回证据工作台<ArrowRight :size="16" /></StudyLink>
  </section>

  <section v-else-if="scene.code === '09'" class="story-scene-activities story-mechanism" aria-label="竹鞭扩张机制示意">
    <svg viewBox="0 0 420 124" aria-hidden="true">
      <path class="story-soil" d="M0 47H420V124H0Z" /><path class="story-ground" d="M0 47H420M225 10V49" />
      <path class="story-stems" d="M57 47V9M101 47V4M149 47V16M50 21L57 25L67 15M92 17L101 22L112 11M140 25L149 28L160 18" />
      <path class="story-rhizome" d="M101 46Q92 78 155 81T230 79T332 79" pathLength="1" :stroke-dasharray="`${[.34, .74, 1][bamboo]} 1`" />
      <path v-if="bamboo === 2" class="story-stems" d="M332 79Q320 57 337 25Q352 44 339 49M330 42L325 35" />
    </svg>
    <p aria-live="polite">{{ bambooSteps[bamboo] }}</p>
    <div class="story-scene-options">
      <button type="button" :disabled="bamboo === 0" @click="bamboo--"><ArrowLeft :size="14" />上一步</button>
      <button type="button" :disabled="bamboo === bambooSteps.length - 1" @click="bamboo++">下一步<ArrowRight :size="14" /></button>
    </div>
  </section>

  <section v-else-if="scene.code === '10'" class="story-scene-activities story-renewal" aria-label="古银杏更新方式比较">
    <div class="story-scene-options" role="group" aria-label="选择更新方式">
      <button v-for="(item, index) in renewalTypes" :key="item.label" type="button" :aria-pressed="renewal === index" @click="renewal = index">{{ item.label }}</button>
    </div>
    <svg viewBox="0 0 420 104" aria-hidden="true">
      <path class="story-soil" d="M0 64H420V104H0Z"/><path class="story-ground" d="M0 64H420"/>
      <path class="story-stems" d="M108 16L114 61Q107 77 82 81M115 17L123 60Q135 75 160 82M114 61Q113 83 106 92"/>
      <path v-if="renewal === 0" class="story-rhizome" d="M113 66Q133 47 144 32M143 33L144 21M136 41L127 35"/>
      <path v-else class="story-rhizome" d="M286 85Q291 69 290 47L302 34M291 54Q277 49 273 41M289 73L307 83"/>
    </svg>
    <div aria-live="polite"><strong>{{ renewalNote.title }}</strong><p>{{ renewalNote.detail }}</p></div>
  </section>
</template>
