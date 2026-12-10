<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { isCourseOverview } from '../inlineStudy'
const Legacy = defineAsyncComponent(() => import('./OverviewPage.vue'))
const Expedition = defineAsyncComponent(() => import('./ExpeditionPage.vue'))
const TrailGame = defineAsyncComponent(() => import('./TrailGame.vue'))
const ValleyWalk = defineAsyncComponent(() => import('./ValleyWalk.vue'))
const route = useRoute()
const course = computed(() => isCourseOverview(route))
</script>

<template>
  <Legacy v-if="course" key="course" />
  <ValleyWalk v-else-if="route.query.walk==='1'" key="free-valley" />
  <Expedition v-else-if="route.query.mode==='reader' || route.query.inspect || route.query.work" key="expedition" />
  <TrailGame v-else key="trail" />
</template>
