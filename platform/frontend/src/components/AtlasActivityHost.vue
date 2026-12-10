<script setup lang="ts">
import { provideActivity, type ActivityId } from '../inlineStudy'
import ExpeditionFieldSheet from './ExpeditionFieldSheet.vue'

const props = defineProps<{
  activity: ActivityId
  desk: 'observation' | 'section' | 'evidence' | 'letter' | 'reflection' | 'reference'
  band: number
}>()
const emit = defineEmits<{ band: [index: number] }>()
// The field sheet itself navigates when the student files a first source.
// Give those actions and its unsaved-note guard the embedded activity route.
provideActivity(props.activity)
</script>

<template>
  <ExpeditionFieldSheet :activity="activity" :desk="desk" :band="band" @band="emit('band',$event)"/>
</template>
