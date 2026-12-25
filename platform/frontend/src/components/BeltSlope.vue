<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Leaf, Plus } from 'lucide-vue-next'

const belts = ['常绿阔叶林', '常绿—落叶阔叶混交林', '落叶阔叶林', '落叶针叶混交林']
const labels = ['700 m 以下', '850–1100 m', '1100–1380 m', '1380–1506 m']
const placed = ref([false, false, false, false])
const chosen = ref(-1)
const message = ref('先选一枚林相签，再点山坡上对应的海拔。')
const count = computed(() => placed.value.filter(Boolean).length)
const emit = defineEmits<{ record: [text: string] }>()

function choose(item: number) {
  chosen.value = item
  message.value = '已选「' + belts[item] + '」，请选海拔。'
}
function put(slot: number, item: number) {
  if (placed.value[slot] || placed.value[item]) return
  if (item < 0) {
    message.value = '请先选一枚林相签。'
    return
  }
  if (item !== slot) {
    message.value = '这枚林相签与该海拔不符，再比较一下森林组成。'
    return
  }
  placed.value[slot] = true
  chosen.value = -1
  message.value = belts[item] + '已归位。'
  if (count.value === 4) {
    message.value = '四带已重建。可将观察记入手记，再对照气温、水分和土壤资料。'
    emit('record', '完成西天目山四带重建，比较了不同海拔的森林组成。')
  }
}
function drop(slot: number, event: DragEvent) {
  const value = event.dataTransfer?.getData('application/x-geovoya-belt')
  if (value && /^[0-3]$/.test(value)) put(slot, Number(value))
}
function drag(item: number, event: DragEvent) {
  choose(item)
  event.dataTransfer?.setData('application/x-geovoya-belt', String(item))
}
</script>

<template>
  <div class="belt-lab">
    <figure class="belt-profile">
      <div class="belt-slope" aria-label="西天目山海拔带示意">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M12 85 C18 77 23 68 28 64 S40 49 43 43 S55 29 59 22" />
        </svg>
        <button v-for="i in [3,2,1,0]" :key="i" type="button" class="altitude"
          :class="{ filled: placed[i] }" :style="{left:(12 + i*15.6)+'%', top:(85 - i*21)+'%'}"
          :aria-label="labels[i]+' · '+(placed[i] ? belts[i] : '放入植被带')" :disabled="placed[i]"
          @dragover.prevent @drop.prevent="drop(i,$event)" @click="put(i,chosen)">
          <span class="marker"><Check v-if="placed[i]" :size="14"/><Plus v-else :size="14"/></span>
          <span><b>{{ labels[i] }}</b><small v-if="placed[i]">{{ belts[i] }}</small></span>
        </button>
      </div>
      <figcaption>海拔分带示意 · 700–850 m 为过渡段，按图中标出的四个范围放置林相签。</figcaption>
    </figure>
    <aside class="belt-key">
      <header><h5>林相签</h5><span>{{ count }} / 4 已归位</span></header>
      <div class="belt-bank" aria-label="待归位的植被带">
        <button v-for="i in [2,0,3,1]" :key="i" type="button" :disabled="placed[i]"
          :aria-pressed="chosen===i" :draggable="!placed[i]" @dragstart="drag(i,$event)" @click="choose(i)">
          <Leaf :size="18" aria-hidden="true"/><span>{{ belts[i] }}</span>
          <Check v-if="placed[i] || chosen===i" :size="17"/>
        </button>
      </div>
      <p aria-live="polite">{{ message }}</p>
    </aside>
  </div>
</template>

<style scoped>
.belt-lab {display:grid;grid-template-columns:minmax(0,1.65fr) minmax(250px,.85fr);align-items:start;gap:clamp(22px,3vw,52px);color:#f8eed6}
.belt-profile {margin:0;min-width:0}
.belt-slope {position:relative;min-height:320px;height:clamp(320px,30vw,478px);isolation:isolate;background:linear-gradient(95deg,#0a231abf,#1a302766),url('/lessons/mountain-weather/assets/painting.jpg') center 55%/cover;outline:1px solid #ddd0a147;outline-offset:-1px}
.belt-slope svg:first-child:not(.lucide) {position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.belt-slope path {fill:none;stroke:#e4c480;stroke-width:1.7px;stroke-dasharray:5 6;vector-effect:non-scaling-stroke}
.belt-slope button.altitude {position:absolute;transform:translate(-15px,-50%);display:flex;align-items:center;gap:8px;min-height:44px;padding:0 9px 0 0;border:none;background:linear-gradient(90deg,transparent,#11261dea 26%,#11261da8 95%,transparent);color:#fff2d0;text-align:left;line-height:1.35}
.altitude b {font:normal clamp(16px,1.5vw,23px) Georgia, var(--kai)}
.altitude .marker {display:grid;place-items:center;width:30px;height:30px;flex:none;border:1px solid #efdab1;border-radius:50%;background:#264232}
.altitude.filled .marker,.altitude:not(:disabled):hover .marker {background:#e2c484;color:#263b30}
.belt-slope .filled:disabled {opacity:1}
.altitude small {font:14px var(--kai);color:#f3e7c5}
.belt-profile figcaption {margin-top:8px;font:13px/1.6 var(--kai);color:#d7d5bf}
.belt-key {padding:clamp(18px,2.2vw,32px);border-block:1px solid #bfaa776b;background:linear-gradient(120deg,#19352efc,#142e25e8)}
.belt-key header {display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding-bottom:12px}
.belt-key h5 {margin:0;font:400 clamp(25px,2.4vw,38px) var(--brush)}
.belt-key header span {font:14px var(--kai);color:#d8c596}
.belt-bank {display:grid}
.belt-bank button {display:flex;align-items:center;gap:12px;border:0;border-block-start:1px solid #b7ae864c;border-radius:0;padding:14px 8px;background:transparent;color:#ece8d4;text-align:start;font:clamp(16px,1.45vw,22px)/1.3 var(--kai)}
.belt-bank button[aria-pressed=true],.belt-bank button:not(:disabled):hover {color:#ffe6ab;background:#cfb47216}
.belt-bank button:disabled {color:#c8b58a;opacity:.75}
.belt-bank span {flex:1}
.belt-key p {color:#e9dfc0;font:16px/1.6 var(--kai);margin:16px 0 0}
@media(max-width:840px){.belt-lab{grid-template-columns:1fr}.belt-key{order:-1}.belt-bank{grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}.belt-slope{height:340px}}
@media(max-width:480px){.belt-key{padding:14px}.belt-bank button{font-size:15px;gap:6px}.altitude b{font-size:14px}.altitude small{max-width:7em}}
@media(min-width:841px){
  .belt-lab {align-items:stretch}
  .belt-profile {display:flex;flex-direction:column;background:#142e25;border-bottom:1px solid #bfaa776b}
  .belt-slope {flex:1 0 auto}
  .belt-profile figcaption {padding:8px 12px}
}
</style>
