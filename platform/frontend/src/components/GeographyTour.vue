<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ scene: '03' | '10' }>()
const tours = {
  '03': {
    title: '遇见·西天目山（阳坡）',
    prompt: '打开场景目录，沿阳坡寻找柳杉、高峰塔院与老殿，观察石阶两旁树冠的变化。',
    url: 'https://www.720yun.com/vr/267jezhavO4',
  },
  '10': {
    title: '孑遗植物保护',
    prompt: '在“五世同堂”银杏旁转动视角，找一找主干周围的新干，再与上方的萌蘖示意对照。',
    url: 'https://www.720yun.com/vr/e6bjegtasy8?scene_id=34995482',
  },
} as const
const tour = computed(() => tours[props.scene])
const open = ref(false)
</script>

<template>
  <section class="geography-tour">
    <small>地理组实景 · 720 云</small>
    <h3>{{ tour.title }}</h3>
    <p>{{ tour.prompt }}</p>
    <button type="button" :aria-expanded="open" @click="open = !open">{{ open ? '收起全景' : '展开全景' }}</button>
    <a :href="tour.url" target="_blank" rel="noopener">单独打开 ↗</a>
    <iframe v-if="open" :src="tour.url" :title="tour.title" allow="fullscreen; gyroscope; accelerometer" allowfullscreen></iframe>
  </section>
</template>

<style scoped>
.geography-tour {margin-block:2rem;padding-block:1.5rem;border-block:1px solid var(--volume-rule);color:var(--volume-cream)}
h3 {margin:.4rem 0;font:400 clamp(24px,3vw,38px)/1.4 var(--brush)}
p {font-family:var(--kai)}
button,a {color:inherit;font:inherit}
button {background:#20392f;border:1px solid var(--volume-rule);padding:.5rem 1rem;cursor:pointer}
a {margin-inline-start:1rem}
iframe {display:block;margin-top:1rem;width:100%;height:clamp(280px,62vh,760px);border:0}
</style>
