<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowLeft, ArrowUpRight } from 'lucide-vue-next'
import { collectedWeatherVolumes, weatherVolumes, weatherVolumeTarget, type WeatherVolumeId } from '../course/weatherVolumes'

defineEmits<{ follow: [event: MouseEvent] }>()
const collected = computed(() => weatherVolumes.filter(item => collectedWeatherVolumes.value.includes(item.id)))
const reading = ref<WeatherVolumeId>()
const volume = computed(() => collected.value.find(item => item.id === reading.value))
const shelf = ref<HTMLElement>()
const heading = ref<HTMLHeadingElement>()
const frame = ref<HTMLIFrameElement>()
const height = ref(180)
const ready = ref(false)
const failed = ref(false)
const attempt = ref(0)
let observer: ResizeObserver | undefined

function disconnect() { observer?.disconnect(); observer = undefined }
onBeforeUnmount(disconnect)
watch(reading, () => { disconnect(); ready.value = false; failed.value = false; height.value = 180 })
watch(collected, items => {
  if (reading.value && !items.some(item => item.id === reading.value)) reading.value = undefined
})

async function open(id: WeatherVolumeId) {
  reading.value = id
  await nextTick()
  heading.value?.focus({preventScroll:true})
}
async function back() {
  const id = reading.value
  reading.value = undefined
  await nextTick()
  shelf.value?.querySelector<HTMLButtonElement>('[data-scroll="'+id+'"]')?.focus({preventScroll:true})
}
function backToList() {
  if (!volume.value) return false
  void back()
  return true
}
defineExpose({backToList})
function load(event: Event) {
  const target = event.currentTarget as HTMLIFrameElement
  if (!volume.value || target !== frame.value) return
  const doc = target.contentDocument
  const article = doc?.querySelector<HTMLElement>('.archive-volume[data-pocket-page="'+volume.value.id+'"]')
  if (!doc || !article) { failed.value = true; return }
  function measure() {
    if (article && target === frame.value) height.value = Math.ceil(article.getBoundingClientRect().height)
  }
  measure()
  observer = new ResizeObserver(measure)
  observer.observe(article)
  doc.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); void back() }
  })
  ready.value = true
}
</script>

<template>
  <div class="weather-pocket">
    <template v-if="volume">
      <div class="volume-actions">
        <button type="button" @click="back"><ArrowLeft :size="15"/>返回藏卷袋</button>
        <RouterLink :to="weatherVolumeTarget(volume.id)" @click="$emit('follow',$event)">前往原场景<ArrowUpRight :size="15"/></RouterLink>
      </div>
      <h3 ref="heading" tabindex="-1">{{volume.title}}</h3>
      <p v-if="failed" role="alert">藏卷未能载入。<button type="button" @click="failed=false; attempt++">重试</button></p>
      <p v-else-if="!ready" role="status">正在展卷……</p>
      <iframe v-if="!failed" ref="frame" :key="volume.id+attempt" :title="volume.title+' · 包内阅读'" :class="{'is-ready':ready}" :style="{height:height+'px'}"
        :src="'/lessons/mountain-weather/index.html?embedded=1&backpackVolume='+volume.id" @load="load"/>
    </template>
    <template v-else>
      <header class="volume-shelf-head"><div><small>第三章 · 望秋山</small><h3>山野藏卷</h3></div><span>已收入 {{collected.length}} / {{weatherVolumes.length}} 卷</span></header>
      <ul v-if="collected.length" ref="shelf" class="shelf">
        <li v-for="item in collected" :key="item.id">
          <button type="button" :data-scroll="item.id" @click="open(item.id)">
            <span class="roll" :class="item.id" aria-hidden="true"></span>
            <span><strong>{{item.title}}</strong><small>{{item.subtitle}}</small></span><span class="unroll">展卷</span>
          </button>
        </li>
      </ul>
      <p v-else>在《山间寒暖录》打开一卷，点「收入研学背包」，以后就能在这里翻阅。</p>
      <RouterLink class="shelf-origin" :to="weatherVolumeTarget()" @click="$emit('follow',$event)">前往山野藏卷<ArrowUpRight :size="15"/></RouterLink>
    </template>
  </div>
</template>

<style scoped>
.weather-pocket{color:#2c3d30;min-width:0}
.weather-pocket h3{margin:3px 0 12px;color:#2b3b2e;font:500 clamp(23px,3vw,34px)/1.25 var(--kai,serif)}
.weather-pocket h3:focus{outline:none}
.volume-shelf-head,.volume-actions{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 15px}
.volume-shelf-head{border-bottom:1px solid #b6a784}
.volume-shelf-head small,.volume-shelf-head>span,.shelf small{display:block;font-size:.86rem;color:#5b654d}
.shelf{list-style:none;margin:10px 0;padding:0}
.shelf button{width:100%;background:none;border:0;border-bottom:1px dotted #a69473;display:flex;align-items:center;gap:15px;padding:12px 3px;text-align:left;font:inherit;color:inherit;cursor:pointer}
.shelf button:hover,.volume-actions :is(a,button):hover,.shelf-origin:hover{color:#835229}
.shelf strong{font-size:1.05rem}
.roll{display:block;position:relative;width:28px;height:42px;border-block:4px solid #8f6a3e;background:linear-gradient(90deg,#ad976c,#eddfba 38%,#dbcca1 80%,#a18b60);box-shadow:1px 2px 2px #76583644;transform:rotate(-6deg)}
.roll::after{content:'';position:absolute;inset:43% 0 auto;height:5px;background:#526b49}.roll.figures::after{background:#49717a}.roll.notes::after{background:#a05b41}
.unroll{margin-inline-start:auto;font-size:.85rem}
.volume-actions{margin:0 0 12px;padding-bottom:8px;border-bottom:1px solid #b6a784}
.volume-actions :is(a,button),.shelf-origin{display:inline-flex;align-items:center;gap:5px;min-height:38px;padding:0;border:0;color:#3e533f;background:none;font:inherit;cursor:pointer;text-decoration:none}
.weather-pocket :is(button,a):focus-visible{outline:2px solid #845827;outline-offset:3px}
.shelf-origin{margin-top:5px;text-decoration:underline;text-underline-offset:.2em}
iframe{width:100%;display:block;border:0;visibility:hidden}.is-ready{visibility:visible}
</style>
