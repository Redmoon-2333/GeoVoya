<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, Download, MessageCircle } from 'lucide-vue-next'
import { guideTurns, exportGuideHistory, formatGuideTime } from '../guideHistory'
import { downloadText } from '../curriculum'
import { guideErrorText } from '../notice'
import GuideMarkdown from './GuideMarkdown.vue'

const page = ref(0), pageSize = 10
const sorted = computed(() => [...guideTurns.value].reverse())
const pages = computed(() => Math.max(1, Math.ceil(sorted.value.length / pageSize)))
const visible = computed(() => sorted.value.slice(page.value * pageSize, (page.value + 1) * pageSize))
watch(pages, value => { if (page.value >= value) page.value = value - 1 })
</script>

<template>
  <section id="guide-conversations" class="section-band guide-conversations" aria-labelledby="guide-conversations-title">
    <div class="section-heading"><div class="section-title"><MessageCircle :size="21" /><h2 id="guide-conversations-title">与小目的对话</h2></div><button v-if="guideTurns.length" class="button secondary compact" @click="downloadText('小目对话记录.md', exportGuideHistory())"><Download :size="15" />导出对话</button></div>
    <p class="guide-history-note">{{ guideTurns.length ? `共 ${guideTurns.length} 次提问。点开问题就能回看对话。换设备前，请先导出记录。` : '打开小目，问一个考察中遇到的问题。对话会保存在当前浏览器。' }}</p>
    <details v-for="turn in visible" :key="turn.id" class="guide-history-turn">
      <summary><span>{{ turn.question }}</span><small>{{ turn.task_title }}{{ turn.task_label ? ` · ${turn.task_label}` : '' }} · {{ formatGuideTime(turn.created_at) }}</small></summary>
      <div class="guide-history-body"><p class="guide-history-question"><strong>我的提问</strong>{{ turn.question }}</p><strong class="guide-history-teacher">小目</strong>
        <GuideMarkdown v-if="turn.status === 'complete'" :text="turn.answer" />
        <p v-else class="muted small">{{ turn.status === 'pending' ? '小目正在回复…' : guideErrorText(turn.error) }}</p>
        <p v-if="turn.sources?.length" class="source-line">依据：{{ turn.sources.join('；') }}</p>
        <StudyLink v-if="turn.path" :to="turn.path" class="text-link small">回看当时的任务<ArrowRight :size="14" /></StudyLink>
      </div>
    </details>
    <div v-if="pages > 1" class="guide-history-pagination"><button class="button secondary compact" :disabled="page === 0" @click="page--"><ArrowLeft :size="14" />上一页</button><span>{{ page + 1 }} / {{ pages }}</span><button class="button secondary compact" :disabled="page >= pages - 1" @click="page++">下一页<ArrowRight :size="14" /></button></div>
  </section>
</template>
