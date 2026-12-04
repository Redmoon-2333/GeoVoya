<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeft, ArrowRight } from 'lucide-vue-next'
import type { StoryScene } from '../course/chapters'

defineProps<{ scene: StoryScene }>()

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

  <div v-else-if="scene.code === '05A'" class="story-scene-links">
    <StudyLink to="/explore?view=profile" class="story-button">打开山地剖面与带谱排序<ArrowRight :size="16" /></StudyLink>
  </div>

  <div v-else-if="scene.code === '07'" class="story-photo-comparison" aria-label="老大树王影像对照">
    <figure v-for="photo in scene.images" :key="photo.src">
      <img :src="photo.src" :alt="photo.caption" loading="lazy" decoding="async" />
      <figcaption>{{ photo.caption }}</figcaption>
    </figure>
  </div>

  <nav v-else-if="scene.code === '08'" class="story-scene-activities story-field-trail" aria-label="柳杉证据入口">
    <StudyLink to="/explore?node=sample-03"><span>看树冠</span><small>林冠照片</small></StudyLink>
    <StudyLink to="/explore?node=sample-02"><span>查枝干</span><small>树干照片</small></StudyLink>
    <StudyLink to="/geography/tianmu"><span>读土壤</span><small>山地课程资料</small></StudyLink>
    <StudyLink to="/inquiry?tab=workbench&question=symptoms"><span>整理证据</span><small>证据工作台</small></StudyLink>
  </nav>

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
