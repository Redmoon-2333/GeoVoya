<script setup lang="ts">
import { computed, reactive } from 'vue'
import { storyVisuals } from '../course/storyVisuals'

const props = defineProps<{ incoming: number; progress: number; motion: boolean; covered: boolean; landscape: boolean }>()
const ready = reactive(new Set<string>())
const backup = reactive(new Set<string>())
const target = computed(() => storyVisuals[props.incoming]!)
const blend = computed(() => {
  const p = props.progress
  return p * p * (3 - 2 * p)
})
const nextVisible = computed(() => props.progress >= .5 && ready.has(target.value.code))
const activeIndex = computed(() => nextVisible.value ? props.incoming : Math.max(0, props.incoming - 1))
const active = computed(() => storyVisuals[activeIndex.value]!)
const art = computed(() => props.motion ? blend.value : Number(nextVisible.value))
const frames = computed(() => storyVisuals.slice(Math.max(0, props.incoming - 1), props.incoming + 2))
const midpoint = computed(() => props.motion ? 1 - Math.abs(2 * blend.value - 1) : 0)
const transition = computed(() => props.motion ? target.value.transition : undefined)

function imageLoaded(code: string, event: Event) {
  if ((event.target as HTMLImageElement).naturalWidth) ready.add(code)
}
</script>

<template>
  <div class="story-scene" :data-transition="transition" :style="{ '--blend': art, '--veil': midpoint }" aria-hidden="true">
    <picture v-for="frame in frames" :key="frame.code" class="story-plane"
      :data-role="frame.code === target.code ? 'enter' : frame.code === storyVisuals[incoming - 1]?.code ? 'leave' : 'preload'"
      :data-ready="ready.has(frame.code)"
      :style="{ '--focus-x': `${frame.focus}%`, '--focus-mobile': `${frame.mobile}%` }">
      <source v-if="frame.mobileSrc && !backup.has(frame.code)" media="(max-width: 760px)" :srcset="frame.mobileSrc" />
      <img class="story-scene-image" :class="{ active: frame.code === active.code }" alt=""
        :src="backup.has(frame.code) ? storyVisuals[0]!.src : frame.src" decoding="async"
        @load="imageLoaded(frame.code, $event)" @error="backup.add(frame.code)" />
    </picture>

    <div class="story-depth" />
    <div v-if="motion && midpoint > 0" class="story-transition-veil" />
    <div v-if="active.code === '05A' || motion && target.code === '05A' && progress > 0" class="story-profile-trace">
      <svg viewBox="0 0 600 300" focusable="false">
        <defs><linearGradient id="story-profile-fill" x2="0" y2="1"><stop stop-color="#c0d6c3" stop-opacity=".3" /><stop offset="1" stop-color="#c0d6c3" stop-opacity=".035" /></linearGradient></defs>
        <path d="M0 242L52 228L108 184L157 174L190 146L234 155L280 116L317 104L366 57L411 73L462 112L515 136L600 158V300H0Z" fill="url(#story-profile-fill)" />
        <path d="M0 242L52 228L108 184L157 174L190 146L234 155L280 116L317 104L366 57L411 73L462 112L515 136L600 158" fill="none" />
        <path class="story-trace-guides" d="M18 236H582M18 182H582M18 128H582M18 74H582" fill="none" />
      </svg>
    </div>
    <div class="story-scene-caption" :class="{ covered }"><span>{{ active.code }}</span><span>{{ landscape ? '原创三维情境' : backup.has(active.code) ? '西天目山 · 替代背景' : active.caption }}</span><small v-if="!landscape">{{ backup.has(active.code) ? '用户实地采集' : active.credit }}</small></div>
    <div class="story-reading-progress"><span /></div>
  </div>
</template>
