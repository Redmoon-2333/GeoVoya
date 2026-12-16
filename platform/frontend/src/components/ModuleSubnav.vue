<script setup lang="ts">
import { useActivityRoute } from '../inlineStudy'
import { Globe2, Grid2X2, Map, Mountain } from 'lucide-vue-next'

const route = useActivityRoute()
const links = [
  { path: '/explore', title: '实地观察', icon: Map },
  { path: '/geography/tianmu', title: '垂直地带性', icon: Mountain },
  { path: '/geography/quadrat', title: '样方调查', icon: Grid2X2 },
  { path: '/geography/atlas', title: '星球植被图鉴', icon: Globe2 },
]
</script>

<template>
  <nav class="module-subnav" aria-label="空间探索">
    <StudyLink v-for="item in links" :key="item.path" :to="item.path" :class="{ optional: item.path === '/geography/atlas' }" :aria-current="route.path === item.path ? 'page' : undefined"><component :is="item.icon" :size="17" />{{ item.title }}</StudyLink>
  </nav>
</template>
