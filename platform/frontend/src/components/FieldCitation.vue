<script setup lang="ts">
defineProps<{ text: string; included: boolean; full: boolean }>()
defineEmits<{ cite: [] }>()
</script>

<template>
  <aside class="field-citation">
    <strong>你在沿途记下的线索</strong>
    <p>{{ text }}</p>
    <button type="button" class="button secondary compact" :disabled="included || full" @click="$emit('cite')">
      {{ included ? '已引用' : full ? '篇幅不足，请摘录关键一句' : '引用到想法末尾' }}
    </button>
  </aside>
</template>
