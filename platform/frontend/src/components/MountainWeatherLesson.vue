<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { weatherVolumes } from '../course/weatherVolumes'

const props = defineProps<{ active:boolean; turn: (reveal: () => void) => void }>()
const route = useRoute(), router = useRouter()

const sections = [
  ['intro', '展卷入山'], ['instrument', '观测仪器'], ['stations', '五候寻踪'],
  ['warm', '登高问暖'], ['day', '一日寒暑'], ['wet', '林间寻润'],
  ['cold', '寒意几重'], ['forest', '草木知候'], ['archive', '山野藏卷'],
] as const
type Stop = typeof sections[number][0]
const current = ref<Stop>('intro')
const frame = ref<HTMLIFrameElement>()
const panel = ref<HTMLElement>()
const height = ref(600)
let observer: ResizeObserver | undefined
let chromeObserver: ResizeObserver | undefined

function measure() {
  const main = frame.value?.contentDocument?.querySelector('main')
  if (main) height.value = Math.ceil(main.getBoundingClientRect().height)
}
function show(stop: Stop) {
  if (stop !== 'archive' && route.query.weatherVolume) updateVolumeLink()
  props.turn(() => display(stop, true))
}
function updateVolumeLink(volume?: string) {
  if (route.hash !== '#experience-05' || route.query.weatherVolume === volume) return
  void router.replace({path:route.path, query:{...route.query, weatherVolume:volume}, hash:route.hash})
}
function openLinkedVolume() {
  const volume = route.query.weatherVolume
  if (!props.active || route.hash !== '#experience-05' || typeof volume !== 'string') return
  const index = weatherVolumes.findIndex(item => item.id === volume)
  if (volume !== 'shelf' && index < 0) return
  const doc = frame.value?.contentDocument
  const shelf = doc?.querySelector<HTMLElement>('#archive .scroll-shelf')
  if (!shelf) return
  display('archive', false)
  const button = index < 0 ? shelf.querySelector<HTMLButtonElement>('[aria-expanded="true"]') : shelf.querySelector<HTMLButtonElement>('[data-volume="'+index+'"]')
  if (button && (index < 0 || button.getAttribute('aria-expanded') !== 'true')) button.click()
  requestAnimationFrame(() => {
    if (props.active && current.value === 'archive' && route.query.weatherVolume === volume) {
      const destination = index < 0 ? panel.value : doc?.getElementById('volume'+index)
      destination?.scrollIntoView({block:'start',behavior:'instant'})
    }
  })
}
watch([() => props.active, () => route.query.weatherVolume], openLinkedVolume, {flush:'post'})
function display(stop: Stop, bringIntoView: boolean) {
  current.value = stop
  const doc = frame.value?.contentDocument
  if (!doc) return
  doc.querySelectorAll<HTMLElement>('main > section').forEach(section => {
    section.hidden = section.id !== stop
  })
  measure()
  if (bringIntoView) panel.value?.scrollIntoView({ block: 'start', behavior:'instant' })
}
const position = computed(() => sections.findIndex(([id]) => id === current.value))
const previous = computed(() => sections[position.value-1]?.[1])
const next = computed(() => sections[position.value+1]?.[1])
function step(direction: number) {
  const target = sections[position.value+direction]
  if (target) show(target[0])
}
defineExpose({previous,next,step,sections,current,show})
function syncViewport() {
  const panelEl = panel.value
  const root = frame.value?.contentDocument?.documentElement
  if (!panelEl || !root || !panelEl.offsetWidth) return
  const bar = panelEl.closest('.mountain-book')?.querySelector('.folio-bar')
  if (!bar) return
  root.style.setProperty('--page-vh', (window.innerHeight / 100) + 'px')
  root.style.setProperty('--volume-inset', (bar.getBoundingClientRect().bottom - panelEl.getBoundingClientRect().top + 22) + 'px')
  measure()
}
function ready() {
  const doc = frame.value?.contentDocument
  const main = doc?.querySelector('main')
  if (!doc || !main) return
  // Keep the original lesson artwork viewport-sized while the iframe follows its active page.
  doc.querySelectorAll('style').forEach(style => {
    style.textContent = style.textContent.replace(/(\d+(?:\.\d+)?)(?:s|d)?vh\b/g, 'calc($1 * var(--page-vh))')
  })
  const embedded = doc.createElement('style')
  embedded.textContent = 'html,body{margin:0;padding:0;min-height:0;overflow:hidden}body>header,body>footer,#nav{display:none!important}main{display:flow-root;margin:0}main>section[hidden]{display:none!important}main>section:not([hidden]){padding-top:max(var(--volume-inset,140px),6vw)}'
  embedded.textContent += `html,body{overscroll-behavior-y:auto}
    #warm {--warm-gutter:clamp(42px,7vw,140px);padding-inline:var(--warm-gutter);
      background:linear-gradient(90deg,#112a20e0,#13291f88),url('assets/forest.jpg') center top/cover}
    #warm .thermal-journey{width:calc(100% + 2 * var(--warm-gutter));max-width:none;margin-inline:calc(-1 * var(--warm-gutter))}
    #warm .thermal-land{mask-image:linear-gradient(transparent,#000 14%,#000 90%,transparent)}
    #warm #tempChartBox{width:100%;max-width:none}
    main>section>h2{font-family:TianmuReading,serif!important;font-weight:400!important}
    main>section>h2+p{font-family:TianmuReading,serif!important}
  `
  doc.head.append(embedded)
  // The lesson frame fits its document. Send vertical wheel input to the outer page,
  // while keeping zoom, horizontal gestures and scrollable controls native.
  doc.addEventListener('wheel', event => {
    if (event.ctrlKey || event.defaultPrevented || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
    let node = event.target as HTMLElement | null
    while (node && node !== doc.body) {
      const scrollable = /auto|scroll/.test(doc.defaultView!.getComputedStyle(node).overflowY)
      if (scrollable && (event.deltaY < 0 ? node.scrollTop > 0 : node.scrollTop + node.clientHeight < node.scrollHeight - 1)) return
      node = node.parentElement
    }
    if (!event.cancelable) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
    window.scrollBy({ top: event.deltaY * unit, behavior: 'instant' })
  }, { passive: false })
  doc.addEventListener('click', event => {
    const target = event.target as HTMLElement
    const anchor = target.closest<HTMLAnchorElement>('a[href^="#"]')
    const stop = sections.find(([id]) => '#' + id === anchor?.hash)
    if (stop) { event.preventDefault(); show(stop[0]) }
    if (route.query.weatherVolume && target.closest('.archive-scroll, .close-volume')) {
      const expanded = doc.querySelector<HTMLElement>('.archive-scroll[aria-expanded="true"]')
      updateVolumeLink(expanded ? weatherVolumes[Number(expanded.dataset.volume)]?.id : 'shelf')
    }
  })
  doc.querySelectorAll<HTMLAnchorElement>('a[href]:not([href^="#"]):not([download])').forEach(link => {
    link.target = '_blank'
    link.rel = 'noopener'
  })
  syncViewport()
  display(current.value, false)
  openLinkedVolume()
  observer?.disconnect()
  observer = new ResizeObserver(measure)
  observer.observe(main)
  chromeObserver?.disconnect()
  chromeObserver = new ResizeObserver(syncViewport)
  const bar = panel.value?.closest('.mountain-book')?.querySelector('.folio-bar')
  if (bar) chromeObserver.observe(bar)
  window.addEventListener('resize', syncViewport)
}
function returnToIntro(event: MessageEvent) {
  if (event.source === frame.value?.contentWindow && event.origin === location.origin && event.data?.type === 'microclimate:return') {
    show('intro')
  }
}
onMounted(() => window.addEventListener('message', returnToIntro))
onBeforeUnmount(() => {
  window.removeEventListener('message', returnToIntro)
  observer?.disconnect()
  chromeObserver?.disconnect()
  window.removeEventListener('resize', syncViewport)
})
</script>

<template>
  <section ref="panel" class="weather-volume" aria-label="山间寒暖录专题">
    <iframe ref="frame" loading="lazy" title="山间寒暖录互动正文" src="/lessons/mountain-weather/index.html?embedded=1" :style="{height:height+'px'}" @load="ready" />
  </section>
</template>

<style scoped>
.weather-volume{position:relative;isolation:isolate;color:#f4ead4}
.weather-volume iframe{display:block;border:0;width:100%;background:transparent}
</style>
