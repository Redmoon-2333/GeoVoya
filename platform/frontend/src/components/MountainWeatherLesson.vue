<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { TurnMode, VolumeTurn } from './VolumeTransition.vue'

const props = defineProps<{ turn: VolumeTurn }>()
const onward = ['展卷入山','循迹寻踪','拾级问暖','静观一日','寻幽探润','问寒于草木','循候识草木','收卷藏珍','重游天目']
const back = ['','合卷听山','再访林中客','重寻山间迹','再问山间暖','重拾一日光阴','再寻林间润','重问草木寒','再读草木篇']
const modes: TurnMode[] = ['scroll','ink','scroll','ink','mist','mist','ink','scroll','collect']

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
const navigation = ref<HTMLElement>()
let observer: ResizeObserver | undefined
let chromeObserver: ResizeObserver | undefined

function measure() {
  const main = frame.value?.contentDocument?.querySelector('main')
  if (main) height.value = Math.ceil(main.getBoundingClientRect().height)
}
function show(stop: Stop) {
  if (stop === current.value) return
  const i = sections.findIndex(section => section[0] === stop)
  props.turn(modes[i]!, '山间寒暖录', sections[i]![1], () => display(stop,true))
}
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
function syncViewport() {
  const panelEl = panel.value
  const nav = navigation.value
  const root = frame.value?.contentDocument?.documentElement
  if (!panelEl || !root || !nav || !panelEl.offsetWidth) return
  const bar = panelEl.closest('.mountain-book')?.querySelector('.folio-bar')
  panelEl.style.setProperty('--volume-bar-height', (bar?.getBoundingClientRect().height || 0) + 'px')
  root.style.setProperty('--page-vh', (window.innerHeight / 100) + 'px')
  root.style.setProperty('--volume-inset', (nav.getBoundingClientRect().bottom - panelEl.getBoundingClientRect().top + 22) + 'px')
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
  doc.head.append(embedded)
  for (const [i,[id]] of sections.entries()) {
    const section = doc.getElementById(id)
    if (!section || i === 0) continue
    section.querySelectorAll('a.next').forEach(link => link.remove())
    const row = doc.createElement('div')
    row.setAttribute('role','navigation')
    row.className = 'chapter-step'
    row.setAttribute('aria-label','专题卷末翻页')
    for (const [target, text, arrow] of [
      [sections[i-1]![0], back[i]!, '←'],
      [sections[(i+1)%sections.length]![0], onward[i]!, i === sections.length-1 ? '↗' : '→'],
    ] as const) {
      const link = doc.createElement('a')
      link.href = '#'+target
      const verse = doc.createElement('span')
      verse.className = 'step-verse'
      verse.textContent = text
      const symbol = doc.createElement('span')
      symbol.className = 'step-arrow'
      symbol.setAttribute('aria-hidden','true')
      symbol.textContent = arrow
      if (arrow === '←') link.append(symbol,verse)
      else link.append(verse,symbol)
      row.append(link)
    }
    section.append(row)
  }
  doc.addEventListener('click', event => {
    const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
    const stop = sections.find(([id]) => '#' + id === anchor?.hash)
    if (stop) { event.preventDefault(); show(stop[0]) }
  })
  doc.querySelectorAll<HTMLAnchorElement>('a[href]:not([href^="#"]):not([download])').forEach(link => {
    link.target = '_blank'
    link.rel = 'noopener'
  })
  syncViewport()
  display(current.value, false)
  observer?.disconnect()
  observer = new ResizeObserver(measure)
  observer.observe(main)
  chromeObserver?.disconnect()
  chromeObserver = new ResizeObserver(syncViewport)
  if (navigation.value) chromeObserver.observe(navigation.value)
  const bar = panel.value?.closest('.mountain-book')?.querySelector('.folio-bar')
  if (bar) chromeObserver.observe(bar)
  window.addEventListener('resize', syncViewport)
}
onBeforeUnmount(() => {
  observer?.disconnect()
  chromeObserver?.disconnect()
  window.removeEventListener('resize', syncViewport)
})
</script>

<template>
  <section ref="panel" class="weather-volume" aria-label="山间寒暖录专题">
    <nav ref="navigation" aria-label="山间寒暖录篇目">
      <button v-for="[id, name] in sections" :key="id" :aria-pressed="current === id" @click="show(id)">{{ name }}</button>
    </nav>
    <iframe ref="frame" loading="lazy" title="山间寒暖录互动正文" src="/lessons/mountain-weather/index.html?embedded=1" :style="{height:height+'px'}" @load="ready" />
  </section>
</template>

<style scoped>
.weather-volume{position:relative;isolation:isolate;color:#f4ead4}
.weather-volume nav{
  position:absolute;z-index:1;inset:calc(var(--header-height) + var(--volume-bar-height,48px)) 0 auto;
  display:flex;gap:4px clamp(8px,1.5vw,24px);padding:2px clamp(16px,5vw,88px) 14px;
  overflow-x:auto;scrollbar-width:thin;align-items:center;
  background:linear-gradient(to bottom,#12271ed9,#12271ea8 69%,transparent);
}
.weather-volume button{flex:none;color:inherit;min-height:44px;font-family:var(--volume-script);font-size:16px;border:0;border-bottom:1px solid transparent;background:transparent;padding:4px 2px}
.weather-volume button[aria-pressed=true]{color:#ffe3a6;border-color:#d4b77f}
.weather-volume iframe{display:block;border:0;width:100%;background:transparent}
</style>
