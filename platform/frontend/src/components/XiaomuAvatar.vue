<script setup lang="ts">
import type { CompanionMood } from '../companion'
withDefaults(defineProps<{ mood?: CompanionMood; animated?: boolean }>(), { mood: 'idle', animated: false })
</script>

<template>
  <span class="xiaomu-avatar" :class="[`xiaomu-${mood}`, { 'xiaomu-animated': animated }]" aria-hidden="true"><span class="xiaomu-sprite" /></span>
</template>
