<script setup lang="ts">
import { folios } from '../course/folios'
defineProps<{index:number; nextLabel?:string}>()
</script>
<template>
  <nav class="folio-steps" aria-label="卷内翻页">
    <a v-if="index > 0" :href="'#'+folios[index-1]!.id" rel="prev"><span aria-hidden="true">←</span>{{ folios[index-1]!.title }}</a>
    <a v-if="folios[index+1]" :href="'#'+folios[index+1]!.id" rel="next">{{ nextLabel || folios[index+1]!.title }}<span aria-hidden="true">→</span></a>
    <a v-else href="#route-paper">合卷归目<span aria-hidden="true">↗</span></a>
  </nav>
</template>
<style scoped>
.folio-steps{display:flex;align-items:baseline;justify-content:space-between;gap:18px;grid-column:1/-1;margin-top:clamp(18px,3vw,40px);color:inherit}
.folio-steps a{display:inline-flex;align-items:center;gap:.55em;min-height:44px;padding:8px 0;color:inherit;font:600 clamp(18px,1.7vw,27px)/1.45 var(--volume-script);text-decoration:none}
.folio-steps a:last-child{margin-left:auto;text-align:right}
.folio-steps a:hover,.folio-steps a:focus-visible{text-decoration:underline;text-underline-offset:.25em}
.folio-steps span{color:var(--volume-gold)}
</style>
