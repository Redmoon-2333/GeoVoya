<script setup lang="ts">
import { computed } from 'vue'
import { useInlineStudy, type ActivityId } from '../inlineStudy'
import InlineActivity from './InlineActivity.vue'

const props = defineProps<{ chapter: ActivityId | 'tools' }>()
const study = useInlineStudy()!
const activity = computed(() => {
  if (props.chapter === 'explore') return study.spatial.value
  if (props.chapter === 'tools') return study.tool.value
  return props.chapter
})
</script>

<template>
  <InlineActivity :key="activity" :activity="activity" />
</template>
