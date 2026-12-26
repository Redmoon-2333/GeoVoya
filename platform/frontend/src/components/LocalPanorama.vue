<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { Maximize2, MousePointer2, RotateCw } from 'lucide-vue-next'
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin'
import { Viewer } from '@photo-sphere-viewer/core'
import '@photo-sphere-viewer/core/index.css'
import '@photo-sphere-viewer/markers-plugin/index.css'
import type { PanoramaHotspot, PanoramaSample } from '../types'
import { photoCredit } from '../curriculum'

const props = defineProps<{ panorama: PanoramaSample; observation?: boolean }>()
const emit = defineEmits<{ hotspot: [value: PanoramaHotspot]; unavailable: [] }>()
const container = ref<HTMLElement>()
const viewer = shallowRef<Viewer>()
const selectedId = ref('')
const error = ref('')
const loaded = ref(false)
const emitReady = () => { loaded.value = true; error.value = '' }
async function retry() {
  error.value = ''
  loaded.value = false
  await nextTick()
  if (!viewer.value) return openPanorama()
  viewer.value.setPanorama(props.panorama.image).catch(loadFailed)
}
function loadFailed() {
  emit("unavailable")
  loaded.value = false
  error.value = '全景暂时无法加载。请检查网络后重新加载，或切换到另一处影像。'
}

function markers() {
  return props.panorama.hotspots.map((item) => ({
    id: item.id,
    html: `<span class="panorama-hotspot">${item.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</span>`,
    position: { yaw: item.yaw, pitch: item.pitch },
    anchor: 'center center',
    tooltip: item.title,
    data: item,
  }))
}

function selectHotspot(id: string) {
  const item = props.panorama.hotspots.find((hotspot) => hotspot.id === id)
  if (!item) return
  selectedId.value = id
  viewer.value?.rotate({ yaw: item.yaw, pitch: item.pitch })
  emit('hotspot', item)
}

function openPanorama() {
  if (!container.value) return
  try {
    viewer.value = new Viewer({
      container: container.value,
      panorama: props.panorama.image,
      caption: props.panorama.title,
      navbar: ['zoom', 'fullscreen', 'caption'],
      lang: {
        zoomOut: '缩小', zoomIn: '放大', fullscreen: '全屏', description: '影像说明',
        loading: '正在打开全景…', menu: '菜单', close: '关闭', twoFingers: '用双指移动画面',
        ctrlZoom: '按住 Ctrl 并滚动鼠标滚轮缩放画面', loadError: '全景暂时无法加载',
        webglError: '当前浏览器无法显示全景，请换用其他浏览器或切到「实景观察」。',
      },
      keyboard: props.observation ? 'fullscreen' : 'always',
      plugins: [MarkersPlugin.withConfig({ defaultHoverScale: true, markers: markers() })],
    })
    const plugin = viewer.value.getPlugin(MarkersPlugin)
    viewer.value.addEventListener('panorama-loaded', emitReady)
    viewer.value.addEventListener('panorama-error', loadFailed)
    plugin?.addEventListener('select-marker', ({ marker }) => selectHotspot(marker.id))
  } catch {
    emit('unavailable')
    error.value = '这台设备暂时打不开全景。请重新加载，或切到「实景观察」继续看照片。'
  }
}

onMounted(openPanorama)
onBeforeUnmount(() => {
  viewer.value?.destroy()
  viewer.value = undefined
})
</script>

<template>
  <div class="local-panorama">
    <div class="panorama-toolbar">
      <span class="status-tag green">360° 全景</span>
      <span class="muted small"><MousePointer2 :size="14" />拖动看四周 · 滚轮缩放</span>
      <span class="panorama-toolbar-spacer" />
      <button v-if="observation && loaded" type="button" class="text-link" @click="viewer?.rotate({yaw:0,pitch:0}); viewer?.zoom(50)">恢复视角</button>
      <span class="muted small"><Maximize2 :size="14" />支持全屏</span>
    </div>
    <div v-if="error" class="panorama-fallback empty-state" role="alert">
      <RotateCw :size="34" :stroke-width="1.3" />
      <h3>暂时看不到全景</h3>
      <p>{{ error }}</p><button class="button secondary" @click="retry">重新加载</button>
    </div>
    <div ref="container" v-show="!error" class="panorama-container" tabindex="0" :data-loaded="loaded" aria-label="天目山全景，可拖动查看四周" />
    <div class="panorama-caption">
      <div>
        <strong>{{ panorama.title }}</strong>
        <p>{{ panorama.scope }}</p>
      </div>
      <span class="muted small">{{ photoCredit(panorama.source) }}</span>
    </div>
    <div v-if="panorama.hotspots.length" class="panorama-hotspots" aria-label="全景观察热点">
      <button
        v-for="item in panorama.hotspots"
        :key="item.id"
        class="panorama-hotspot-button"
        :class="{ active: selectedId === item.id }"
        @click="selectHotspot(item.id)"
      >
        <MousePointer2 :size="15" />
        <span>{{ item.title }}</span>
      </button>
    </div>
  </div>
</template>
