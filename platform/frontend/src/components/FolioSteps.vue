<script setup lang="ts">
import { computed } from 'vue'
import { adjacentFolio } from '../course/folios'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
const props = defineProps<{ index:number; lesson?:{ previous?:string; next?:string; step:(direction:number)=>void } }>()
const previous = computed(() => adjacentFolio(props.index, -1))
const next = computed(() => adjacentFolio(props.index, 1))
</script>
<template>
  <nav class="folio-steps" aria-label="卷内翻页">
    <button v-if="lesson?.previous" class="previous" :aria-label="'上一页：'+lesson.previous" :title="lesson.previous" @click="lesson.step(-1)"><ChevronLeft /></button>
    <a v-else-if="previous" class="previous" :href="'#'+previous.id" :aria-label="'上一页：'+previous.title" :title="previous.title" rel="prev"><ChevronLeft /></a>
    <button v-if="lesson?.next" class="next" :aria-label="'下一页：'+lesson.next" :title="lesson.next" @click="lesson.step(1)"><ChevronRight /></button>
    <a v-else class="next" :href="next ? '#'+next.id : '#route-paper'" :aria-label="'下一页：'+(next?.title || '卷目')" :title="next?.title || '卷目'" rel="next"><ChevronRight /></a>
  </nav>
</template>
<style scoped>
.folio-steps :is(a,button){position:fixed;top:50%;transform:translateY(-50%);z-index:15;display:grid;place-items:center;width:clamp(44px,3vw,56px);height:clamp(44px,3vw,56px);padding:0;color:#fff0cf;background:#17382bd9;border:1px solid #e1d4b48c;border-radius:50%;box-shadow:0 2px 12px #0f201f38}
.folio-steps .previous{left:clamp(4px,1vw,20px)}.folio-steps .next{right:clamp(4px,1vw,20px)}
.folio-steps :is(a,button):hover,.folio-steps :focus-visible{background:#365c45;border-color:#f4d99c}
</style>
