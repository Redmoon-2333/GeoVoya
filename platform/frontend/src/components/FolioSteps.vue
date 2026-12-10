<script setup lang="ts">
import { computed } from 'vue'
import { adjacentFolio } from '../course/folios'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
const props = defineProps<{ index:number; lesson?:{ previous?:string; next?:string; step:(direction:number)=>void } }>()
const previous = computed(() => adjacentFolio(props.index, -1))
const next = computed(() => adjacentFolio(props.index, 1))
const nextName = computed(() => props.lesson?.next || next.value?.title || '研学卷目')
</script>
<template>
  <nav class="folio-steps" aria-label="卷内翻页">
    <button v-if="lesson?.previous" class="previous" :aria-label="'上一页：'+lesson.previous" :title="lesson.previous" @click="lesson.step(-1)"><ChevronLeft /></button>
    <a v-else-if="previous" class="previous" :href="'#'+previous.id" :aria-label="'上一页：'+previous.title" :title="previous.title" rel="prev"><ChevronLeft /></a>
    <component :is="lesson?.next ? 'button' : 'a'" class="next" :href="lesson?.next ? undefined : next ? '#'+next.id : '#route-paper'"
      :rel="lesson?.next ? undefined : 'next'" :aria-label="'下一页：'+nextName" :title="nextName" @click="lesson?.next && lesson.step(1)">
      <ChevronRight /><span class="next-destination" aria-hidden="true">{{ nextName }}</span>
    </component>
  </nav>
</template>
<style scoped>
.folio-steps :is(a,button){position:fixed;top:50%;transform:translateY(-50%);z-index:15;display:grid;place-items:center;width:clamp(44px,3vw,56px);height:clamp(44px,3vw,56px);padding:0;color:#fff0cf;background:#17382bd9;border:1px solid #e1d4b48c;border-radius:50%;box-shadow:0 2px 12px #0f201f38}
.folio-steps .previous{left:clamp(4px,1vw,20px)}.folio-steps .next{right:clamp(4px,1vw,20px)}
.folio-steps :is(a,button):hover,.folio-steps :focus-visible{background:#365c45;border-color:#f4d99c}
.next-destination{position:absolute;right:0;top:calc(100% + 4px);padding:4px 7px;width:max-content;max-width:8em;color:#fff0ce;background:#17382bf2;border:1px solid #c6b68085;border-radius:3px;text-align:center;text-wrap:balance;font:14px/1.35 var(--kai);pointer-events:none}
@media(max-width:700px){.next-destination{font-size:12px;max-width:5em;padding:3px 4px}}
</style>
