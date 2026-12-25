<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { fieldMap, useStudiedReserve, type FieldMapName } from '../course/fieldMaps'

const props = defineProps<{ sheet: FieldMapName }>()
const emit = defineEmits<{ close: [], observe: [text: string] }>()
const frame = ref<HTMLIFrameElement>()
const back = ref<HTMLButtonElement>()
const content = ref('')
const height = ref(620)
const failed = ref(false)
const studiedReserve = useStudiedReserve()
const reserve = props.sheet === 'reserve'
function receive(event: MessageEvent) {
  if (!frame.value || event.source !== frame.value.contentWindow || event.origin !== 'null') return
  const data = event.data
  if (data?.type === 'local-atlas-note' && typeof data.note === 'string') {
    emit('observe', data.note.slice(0, 200))
  } else if (data?.type === 'local-atlas-size' && Number.isFinite(data.height) && data.height > 0) {
    height.value = Math.max(400, Math.min(1800, Math.ceil(data.height)))
    if (reserve) studiedReserve.value = true
  }
}
onMounted(async () => {
  window.addEventListener('message', receive)
  back.value?.focus({preventScroll: true})
  const sheet = back.value?.closest('section')
  if (sheet && sheet.getBoundingClientRect().top < 90) sheet.scrollIntoView({block:'start'})
  try {
    const load = fieldMap(props.sheet)
    if (!load) throw new Error('Missing map')
    content.value = await load()
    await nextTick()
    back.value?.scrollIntoView({block: 'nearest'})
  } catch {
    failed.value = true
  }
})
onBeforeUnmount(() => window.removeEventListener('message', receive))
</script>
<template>
  <section class="study-sheet">
    <div class="sheet-heading">
      <button type="button" ref="back" @click="emit('close')">
        <span aria-hidden="true">← </span>{{ reserve ? '返回地形图' : '返回坡地选址' }}
      </button>
      <span>{{ reserve ? '西天目山保护区 · 2018 年历史分区' : '天目山茶园 · 2022 年遥感判读' }}</span>
    </div>
    <iframe v-if="content" ref="frame" class="map-study" :style="{height: height + 'px'}"
      sandbox="allow-scripts" :srcdoc="content" :title="reserve ? '保护区历史分区' : '茶园分布'"></iframe>
    <p v-else role="status">{{ failed ? '地图资料暂时无法打开，请返回继续研学。' : '正在读取地图…' }}</p>
  </section>
</template>
<style scoped>
.study-sheet {min-width:0;scroll-margin-top:100px}
.sheet-heading {display:flex;align-items:center;flex-wrap:wrap;gap:8px 22px;margin-bottom:13px;font:17px/1.6 var(--kai);color:#f2e6c6}
.sheet-heading button {border:1px solid #c3ab75;border-radius:3px;min-height:40px;padding:5px 14px;background:#f2e6c6;color:#17382c;font:inherit;scroll-margin-top:100px}
.sheet-heading button:hover {background:#fff9e1}
.map-study {width:100%;display:block;border:0;background:#f7f4e9}
</style>
