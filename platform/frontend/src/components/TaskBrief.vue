<script setup lang="ts">
// One consistent header for every exercise: what kind of task, what to achieve, how to operate, where you are.
defineProps<{ kind: string; goal: string; how: string; state?: string; tone?: 'idle' | 'ready' | 'done' | 'retry' }>()
</script>

<template>
  <div class="task-brief" :data-tone="tone || 'idle'">
    <div class="task-brief-top">
      <span class="task-kind">{{ kind }}</span>
      <span v-if="state" class="task-state">{{ state }}</span>
    </div>
    <p class="task-goal">{{ goal }}</p>
    <p class="task-how">{{ how }}</p>
  </div>
</template>
