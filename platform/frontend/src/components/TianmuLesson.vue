<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useActivityRoute, useActivityRouter } from '../inlineStudy'
import { BookOpen, CircleHelp, FolderOpen, List, RotateCw } from 'lucide-vue-next'
import { geographyPages, geographyState, loadTianmu, saveGeographyState, type TianmuInstance } from '../course/geography'
import { useUnsaved } from '../useUnsaved'
import { reactToStudy, useGuideDraft } from '../companion'

const route = useActivityRoute(), router = useActivityRouter()
const host = ref<HTMLElement>()
const loading = ref(true), error = ref(''), dirty = ref(false)
const noteDraft = ref('')
useGuideDraft('/geography/tianmu', () => ({ label: '当前课程笔记', saved: !dirty.value, data: { page_id: requestedPage(), text: dirty.value ? noteDraft.value : geographyState.value.notes[requestedPage()]?.text || '' } }))
useUnsaved(dirty)
let instance: TianmuInstance | undefined, disposed = false
function openTool(action: string) { host.value?.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)?.click() }
function requestedPage() {
  return geographyPages.some(page => page.id === route.query.page) ? String(route.query.page) : 'CL01'
}
async function open() {
  loading.value = true
  error.value = ''
  try {
    const { library, data, diagrams } = await loadTianmu()
    if (disposed || !host.value) return
    const initial = JSON.parse(JSON.stringify(geographyState.value))
    instance = library.mount(host.value, {
      embedded: true, hashRouting: false, autoTour: false, page: requestedPage(),
      assetBase: '/lessons/tianmu/', profileKey: 'geovoya', data, diagrams,
      storageAdapter: {
        load: () => initial,
        save: state => {
          const newNote = Object.entries(state.notes).some(([id, note]) => note.text.trim() && note.text !== geographyState.value.notes[id]?.text)
          saveGeographyState(state); dirty.value = false
          if (newNote) reactToStudy('proud', '课程笔记已保存。把不同海拔的线索放在一起，看看能发现什么。')
        },
      },
      onPageChange: ({ page_id }) => {
        if (!disposed && route.query.page !== page_id) router.replace({ query: { ...route.query, page: page_id } })
      },
    })
    await instance.ready
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '课程暂时无法打开。'
  } finally { loading.value = false }
}
watch(() => route.query.page, () => {
  const page = requestedPage()
  if (instance && instance.getState().page_id !== page) instance.setPage(page)
})
function onInput(event: Event) {
  if ((event.target as HTMLElement).matches('[data-slot="note-text"]')) { dirty.value = true; noteDraft.value = (event.target as HTMLTextAreaElement).value }
}
function onClose(event: Event) {
  if ((event.target as HTMLElement).matches('[data-dialog="note"]')) dirty.value = false
}
onMounted(open)
onBeforeUnmount(() => { disposed = true; instance?.destroy() })
</script>

<template>
  <div v-if="!error" class="lesson-navigation">
    <div class="lesson-tools"><button class="button secondary compact" :disabled="loading" @click="openTool('catalog')"><List :size="16" />完整目录</button><button class="icon-button" title="课程收藏与笔记" aria-label="课程收藏与笔记" :disabled="loading" @click="openTool('evidence')"><FolderOpen :size="17" /></button><button class="icon-button" title="课程参考文献" aria-label="课程参考文献" :disabled="loading" @click="openTool('bibliography')"><BookOpen :size="17" /></button><button class="icon-button" title="课程操作指引" aria-label="课程操作指引" :disabled="loading" @click="openTool('help')"><CircleHelp :size="17" /></button></div>
  </div>
  <div v-if="loading" class="lesson-status" role="status"><RotateCw class="spin" :size="25" />正在打开山地资料…</div>
  <div v-if="error" class="lesson-status" role="alert"><p>{{ error }}</p><button class="button secondary" @click="open"><RotateCw :size="16" />重新加载课程</button></div>
  <div ref="host" class="tianmu-lesson" :aria-busy="loading" @input="onInput" @close.capture="onClose" />
</template>
