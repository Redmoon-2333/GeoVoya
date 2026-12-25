<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import StudyMap from './StudyMap.vue'
import { fieldMap } from '../course/fieldMaps'
import atlas from '../course/atlas.json'
import relief from '../course/terrain.json'

const emit = defineEmits<{ located: [text: string] }>()
const canvas = ref<HTMLElement>()
const level = ref(0)
const feedback = ref('')
const topic = ref('')
const era = ref(0)
const reserve = ref(false)
const reachedPeak = ref(false)
const readingReserve = ref(false)
const reserveButton = ref<HTMLButtonElement>()
const hasSurvey = !!fieldMap('reserve')
const trail = ref<HTMLElement>()
const topics = ['仙人顶', '地质时间轴', '山名史料']
async function returnToPeak() {
  readingReserve.value = false
  await nextTick()
  map.invalidateSize({animate: false})
  reserveButton.value?.focus({preventScroll: true})
  if (trail.value && trail.value.getBoundingClientRect().top < 90) trail.value.scrollIntoView({block: 'start'})
}
const levels = ['浙江', '杭州', '临安']
const readingSteps = [
  { title: '浙江省域', target: '杭州市', hint: '在浙江省域图上找到杭州。' },
  { title: '杭州市域', target: '临安区', hint: '在杭州市域图上找到临安区。' },
  { title: '临安山地', target: '仙人顶', hint: '点选仙人顶，沿明暗交界辨认山脊与沟谷。' },
] as const
const arrivalHint = hasSurvey
  ? '已到达西天目山。点击「保护区范围」，观察边界与山脊、沟谷的关系。'
  : '已到达西天目山。点击「保护区范围」，查看公开经纬范围示意框。'
const reading = computed(() => readingSteps[level.value]!)
const plate = computed(() => {
  if (topic.value === '保护区范围' || topic.value === '地质时间轴')
    return { src:'/story/terrain/summit.webp', caption:'西天目山一带 · 地形晕渲', alt:'明暗相间的山脊与沟谷地形晕渲' }
  if (topic.value === '仙人顶' || (!topic.value && level.value === 2))
    return { src:'/lessons/tianmu/landmarks/xianrending-sign.webp', caption:'仙人顶 · 实地采集', alt:'西天目山仙人顶的石质介绍牌' }
  return { src:'/lessons/tianmu/landmarks/xianrending-view-1.webp', caption:'仙人顶眺望 · 实地采集', alt:'仙人顶附近云层与远处山脊' }
})
const peak: L.LatLngTuple = [30.3495, 119.4240]
const extent: L.LatLngBoundsExpression = [[30.3, 119 + 23/60], [30 + 25/60, 119 + 29/60]]
const periods = [
  ['早古生代', '古老的沉积地层构成火山岩之下的基底。'],
  ['晚侏罗世至早白垩世', '区域火山活动频繁，熔岩和火山碎屑层层堆积，留下天目山火山盆地的地质记录。'],
  ['新生代至今', '长期风化与流水侵蚀继续切割地表。沿明暗相间的坡面，可以辨认山脊与沟谷。'],
]
let map: L.Map
let symbols: L.LayerGroup
let outline: L.Rectangle
let observer: ResizeObserver
function label(point: L.LatLngTuple, text: string, action: () => void, pin = false, name = text) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = pin ? 'atlas-pin' : 'atlas-place'
  button.textContent = text
  button.setAttribute('aria-label', name)
  button.onclick = e => { e.stopPropagation(); action() }
  L.marker(point, { keyboard: false, icon: L.divIcon({ className: 'atlas-anchor', html: button, iconSize: [0,0] }) }).addTo(symbols)
}
function toggleRange(value: boolean) {
  reserve.value = value
  if (value) outline.addTo(map)
  else outline.remove()
}
function showMountain(name: string) {
  if (level.value !== 2 || (name !== '仙人顶' && !reachedPeak.value)) return
  if (name === '保护区范围' && hasSurvey) {
    readingReserve.value = true
    return
  }
  topic.value = name
  if (name === '保护区范围') toggleRange(true)
  if (name === '仙人顶') {
    reachedPeak.value = true
    feedback.value = ''
    map.fitBounds([[30.287,119.36],[30.44,119.53]], { animate:false, padding:[8,8] })
    emit('located','浙江 → 杭州 → 临安 → 仙人顶（约 30.3495°N，119.4240°E）')
  }
}
function draw(index: number) {
  reachedPeak.value = false
  level.value = index
  feedback.value = ''
  topic.value = ''
  toggleRange(false)
  symbols.clearLayers()
  const bounds = L.latLngBounds([])
  for (const feature of atlas.layers[index]!.features) {
    const rings = feature.outline.split('M').filter(Boolean).map(ring =>
      [...ring.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [-Number(m[2])/1000,Number(m[1])/866] as L.LatLngTuple))
    function choose() {
      if (index === 0 && feature.id === 330100) draw(1)
      else if (index === 1 && feature.id === 330112) draw(2)
      else if (index < 2) feedback.value = '这里是' + feature.name + '，再找找' + (index === 0 ? '杭州。' : '临安。')
    }
    const polygon = L.polygon(rings,{pane:'course-boundaries',weight:1,color:'#5b695b',fillOpacity:.035,interactive:index<2}).addTo(symbols)
    bounds.extend(polygon.getBounds())
    polygon.on('click',choose)
    if (index < 2) label([-feature.center[1]!/1000,feature.center[0]!/866],feature.name,choose)
  }
  map.fitBounds(bounds,{animate:false,padding:[15,15]})
  if (index === 2) {
    label(peak,'仙人顶',()=>showMountain('仙人顶'),true,'定位仙人顶')
  }
}
onMounted(async () => {
  await nextTick()
  if (!canvas.value) return
  map = L.map(canvas.value,{zoomSnap:.1,minZoom:6,maxZoom:14,scrollWheelZoom:false,zoomAnimation:false,attributionControl:false})
  map.setMaxBounds([[24,115],[34,126]])
  for (const item of relief) L.imageOverlay('/story/terrain/'+item.name+'.webp',item.bounds as L.LatLngBoundsExpression).addTo(map)
  map.createPane('course-boundaries').style.zIndex = '420'
  symbols = L.layerGroup().addTo(map)
  outline = L.rectangle(extent,{pane:'course-boundaries',color:'#975221',weight:2,dashArray:'6 4',fillOpacity:.1,interactive:false})
  L.control.scale({imperial:false}).addTo(map)
  draw(0)
  // A hidden field page has zero size. Measuring it would move the peak offscreen on return.
  observer = new ResizeObserver(() => {
    if (canvas.value?.clientWidth && canvas.value.clientHeight) map.invalidateSize({animate:false})
  })
  observer.observe(canvas.value)
})
onBeforeUnmount(()=>{observer?.disconnect();map?.remove()})
</script>
<template>
<StudyMap v-if="readingReserve" sheet="reserve" @close="returnToPeak" @observe="emit('located',$event)" />
<section v-show="!readingReserve" ref="trail" class="geo-atlas">
<div class="atlas-plate">
  <nav aria-label="地图层级">
    <button v-for="(name,i) in levels" :key="name" :disabled="i>level"
      :aria-current="i===level && !reachedPeak ? 'step' : undefined" @click="draw(i)">{{ name }}</button>
    <span v-if="reachedPeak" aria-current="step">西天目山</span>
  </nav>
  <p class="wayfinding" role="status">{{ reachedPeak ? arrivalHint : feedback || reading.hint }}</p>
  <div ref="canvas" class="terrain-map" aria-label="浙江至西天目山地形地图"></div>
  <small class="map-credit">地形晕渲 · Mapzen Terrain Tiles / USGS　行政区轮廓 · DataV　峰位参考 · PeakWiki</small>
</div>
<aside class="atlas-marginalia">
  <header class="reading-head"><span>{{ reachedPeak ? '西天目山' : reading.title }} · 地图判读</span><h5>{{ topic || '寻找'+reading.target }}</h5></header>
  <figure class="reading-plate">
    <img :src="plate.src" :alt="plate.alt">
    <figcaption>{{ plate.caption }}</figcaption>
  </figure>
  <div v-if="!topic" class="reading-route">
    <h6>定位路线</h6>
    <ol><li v-for="(step,i) in readingSteps" :key="step.title" :aria-current="i===level?'step':undefined">{{ step.title }}<b>{{ step.target }}</b></li></ol>
    <p>在地图上点选地名，逐级找到西天目山。</p>
  </div>
  <div v-if="topic" class="atlas-entry" aria-live="polite">
    <small>判读资料</small>
    <p v-if="topic==='仙人顶'">已定位西天目主峰仙人顶 · 海拔 1506 m。<a href="https://www.lanews.com.cn/content/2025-09/01/content_9831795.html" target="_blank" rel="noopener">临安地名资料</a></p>
    <p v-else-if="topic==='保护区范围'">公开经纬范围为北纬 30°18′—30°25′、东经 119°23′—119°29′。虚线框表示资料所列经纬范围。<a href="https://www.mab.cas.cn/zgsjswqbhq/cyzl/201411/t20141113_5082907.html" target="_blank" rel="noopener">保护区资料</a></p>
    <template v-else-if="topic==='地质时间轴'">
      <label>拖动查看地质年代<input v-model.number="era" type="range" min="0" max="2" :aria-valuetext="periods[era]![0]"></label>
      <b>{{ periods[era]![0] }}</b><p>{{ periods[era]![1] }}</p>
      <a href="https://html.rhhz.net/dzdczz/html/63165.htm" target="_blank" rel="noopener">临安地层研究</a> · <a href="https://mdaily.hangzhou.com.cn/dskb/2025/09/25/article_detail_2_20250925T011.html" target="_blank" rel="noopener">地貌演化资料</a>
    </template>
    <p v-else>唐代李吉甫《元和郡县图志》记述，两峰峰顶各有一池，左右相对，故称“天目”。<a href="https://www.zimc.cn/__local/F/F2/08/0EE205040F20B04AA41819C8483_D686FBE1_55AF23.pdf#page=16" target="_blank" rel="noopener">查看地名考释与引文</a></p>
  </div>
  <label v-if="reachedPeak && !hasSurvey"><input type="checkbox" :checked="reserve" @change="toggleRange(($event.target as HTMLInputElement).checked)"> 显示公开经纬范围（示意外框）</label>

  <footer v-if="reachedPeak" class="reading-tools">
    <h6>探索西天目山</h6>
    <nav class="atlas-topics" aria-label="自由探索地图热点">
      <button ref="reserveButton" class="reserve-action" :aria-pressed="topic==='保护区范围'" @click="showMountain('保护区范围')">保护区范围</button>
      <button v-for="name in topics" :key="name" :aria-pressed="topic===name" @click="showMountain(name)">{{ name }}</button>
    </nav>
  </footer>
</aside>
</section>
</template>
<style scoped>
.terrain-map{position:relative;isolation:isolate;z-index:0;height:clamp(330px,40vw,510px);background:#b3cbd0}
.geo-atlas nav{display:flex;gap:6px;flex-wrap:wrap}.atlas-topics{margin-top:12px}
.geo-atlas [aria-current=step]{box-shadow:inset 0 -3px #885a38}
.atlas-entry{border-inline-start:3px solid #947b4c;margin-top:12px;padding:8px 16px;background:#fff8e8}
.terrain-map :deep(.atlas-place),.terrain-map :deep(.atlas-pin){position:absolute;transform:translate(-50%,-50%);min-height:20px;white-space:nowrap;padding:2px 4px;border:0;background:transparent;color:#18362b;font-size:12px;font-weight:650;text-shadow:0 0 3px white,1px 1px 2px white}
.terrain-map :deep(.atlas-pin){border:1px solid #694532;background:#fff6dc;padding:4px 7px;color:#703720}
.terrain-map :deep(.atlas-pin)::before{content:'◆';color:#9a492d;margin-right:3px}

.geo-atlas {display:grid;grid-template-columns:minmax(0,1.65fr) minmax(250px,.85fr);gap:clamp(22px,3vw,52px);align-items:start}
.atlas-plate {min-width:0;padding:clamp(10px,1.3vw,18px);background:#e9e1c9;color:#304538;border-block:3px double #948666}
.atlas-plate nav {align-items:center;margin-bottom:9px}
.atlas-plate nav button {border:0;background:transparent;border-radius:0;font:18px var(--kai);color:#405344}
.atlas-plate nav button + button::before {content:'›';margin-right:1em;color:#8f815f}
.atlas-plate [aria-current=step] {box-shadow:inset 0 -2px #995842}
.geo-atlas {scroll-margin-top:100px}
.atlas-plate nav button:disabled {color:#797968;cursor:default;opacity:1}
.atlas-plate nav span {padding:5px 0;font:18px var(--kai);color:#234633}
.atlas-plate nav span::before {content:'›';margin:0 .7em;color:#8f815f}
.atlas-plate .wayfinding {margin:0 0 10px;font:17px/1.5 var(--kai);color:#294132}
.atlas-plate .map-credit {display:block;margin-top:9px;font-size:12px;line-height:1.6}
.atlas-topics button.reserve-action {color:#173e32;background:#eadab1;border-color:#eadab1}
.atlas-topics button.reserve-action:hover {color:#132e26;background:#fff2cb}
@media(max-width:840px){
  .atlas-plate nav {gap:1px}
  .atlas-plate nav button {padding:5px;font-size:16px;min-height:38px}
  .atlas-plate nav button + button::before {margin-right:.4em}
  .atlas-plate nav span {font-size:16px}
  .reading-tools {order:-1}
}
.geo-atlas .atlas-plate :is(small,a) {color:#46533d}
.atlas-marginalia {padding:clamp(18px,2.4vw,34px);background:linear-gradient(120deg,#19352efc,#142e25eb);border-block:1px solid var(--volume-rule);color:var(--volume-cream)}
.atlas-marginalia h5 {margin:0;font:400 clamp(25px,2.4vw,38px) var(--brush)}
.atlas-marginalia .atlas-topics {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0;margin-block:16px}
.atlas-topics button {background:transparent;border:0;border-block:1px solid var(--volume-rule);border-radius:0;color:inherit;font:17px var(--kai)}
.atlas-topics button:is([aria-pressed=true],:hover) {color:#f7d69d;background:#e4c79b12}
.atlas-marginalia .atlas-entry {border:0;border-top:2px solid #bcab7e;padding:1rem;background:#eee6d2;color:#253e31}
@media(max-width:840px){.geo-atlas{grid-template-columns:1fr}}
@media(min-width:841px){
  .geo-atlas {align-items:stretch}
  .atlas-plate {display:flex;flex-direction:column}
  .atlas-plate .terrain-map {flex:1 0 auto}
}
.atlas-marginalia {display:flex;flex-direction:column;gap:clamp(12px,1.1vw,18px)}
.reading-head span,.reading-route h6,.reading-tools h6 {display:block;margin:0 0 5px;color:#ddc997;font:15px/1.45 var(--kai)}
.reading-plate {position:relative;margin:0;overflow:hidden}
.reading-plate img {display:block;width:100%;height:clamp(145px,12vw,208px);object-fit:cover}
.reading-plate figcaption {position:absolute;inset:auto 0 0;padding:20px 12px 7px;background:linear-gradient(transparent,#10241cdb);color:#f5ecd1;font:14px/1.45 var(--kai)}
.reading-route ol {list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:10px 0;padding:0;border-block:1px solid var(--volume-rule)}
.reading-route li {padding:10px 3px;font:14px/1.6 var(--kai);color:#d6d7c5}
.reading-route li b {display:block;font:18px/1.55 var(--kai)}
.reading-route li[aria-current=step]{color:#ffe2a3;border-bottom:2px solid currentColor}
.atlas-marginalia .atlas-entry {margin:0}
.atlas-marginalia .atlas-entry small {color:#755c34}
.atlas-marginalia .atlas-entry p {margin:4px 0}
.atlas-entry a {white-space:nowrap}
.reading-tools {margin-top:auto}
.atlas-marginalia .atlas-topics {margin:6px 0 0}
</style>
