<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { isCourseOverview } from '../inlineStudy'
const Legacy = defineAsyncComponent(() => import('./OverviewPage.vue'))
const Expedition = defineAsyncComponent(() => import('./ExpeditionPage.vue'))
const route = useRoute()
const course = computed(() => isCourseOverview(route))
</script>

<template>
  <Legacy v-if="course" key="course" />
  <Expedition v-else key="expedition" />
</template>
