<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Scan, ScrollText } from 'lucide-vue-next'
import type { StoryScene } from '../course/chapters'
import { localState } from '../localState'

defineProps<{scene: StoryScene}>()
const emit = defineEmits<{observe:[text:string]}>()
const photo = '/story/geography/forest-stone-steps.webp'
const fresh = () => ({x:50,y:65, observation:'', question:''})
const field = localState('stone-steps-frame', fresh())
if (!field.value || !Number.isFinite(field.value.x) || !Number.isFinite(field.value.y)
    || typeof field.value.observation !== 'string' || typeof field.value.question !== 'string') field.value = fresh()
const frame = ref<HTMLElement>()
const position = computed(() => {
  const {x, y} = field.value
  return (y < 34 ? '上部' : y > 66 ? '下部' : '中部') + (x < 40 ? '偏左' : x > 60 ? '偏右' : '')
})
// 框宽为画幅的 48%，高为 24%。放大图与原片共用坐标，不裁掉画面边缘。
const point = computed(() => ({'--px':field.value.x+'%', '--py':field.value.y+'%'}))
function move(x: number, y: number) {
  field.value = {...field.value, x:Math.round(Math.min(76,Math.max(24,x))), y:Math.round(Math.min(88,Math.max(12,y)))}
}
function locate(event: PointerEvent) {
  if (!event.isPrimary || !frame.value) return
  if (event.type === 'pointerdown') {
    if (event.button !== 0) return
    frame.value.setPointerCapture(event.pointerId)
  }
  if (!frame.value.hasPointerCapture(event.pointerId)) return
  const rect = frame.value.getBoundingClientRect()
  move(100*(event.clientX-rect.left)/rect.width,100*(event.clientY-rect.top)/rect.height)
}
function nudge(e:KeyboardEvent) {
  const keys: Record<string,[number,number]> = {ArrowLeft:[-3,0],ArrowRight:[3,0],ArrowUp:[0,-3],ArrowDown:[0,3]}
  const delta = keys[e.key]
  if (!delta) return
  e.preventDefault()
  move(field.value.x + delta[0], field.value.y + delta[1])
}
const note = computed(() => {
  const {observation, question, x, y} = field.value
  return [
    observation.trim() && '石阶照片' + position.value + '（向右 ' + x + '%，向下 ' + y + '%）　' + observation.trim(),
    question.trim() && '要核实栽杉的说法，我还想查　' + question.trim(),
  ].filter(Boolean).join('\n')
})
watch(note, value => emit('observe',value), {immediate:true})
</script>
<template>
  <div class="forest-frame" :style="point">
    <figure>
      <div class="forest-image" ref="frame" tabindex="0" role="group" aria-label="古道取景框，拖动或用方向键移动" @keydown="nudge" @pointerdown="locate" @pointermove="locate">
        <img :src="photo" alt="林间石阶和路旁的树木" draggable="false">
        <i aria-hidden="true"></i>
      </div>
      <figcaption>林间石阶 · 地理组提供</figcaption>
    </figure>
    <section>
      <h5><Scan :size="22"/>石阶两旁，有什么规律？</h5>
      <p>沿石阶移动取景框，找一处你觉得有人照料过的地方。也可以用方向键。</p>
      <div class="detail-pair">
        <div class="framed" aria-hidden="true"><img :src="photo" alt=""/></div>
        <label>框里的细节 · {{ position }}
          <textarea v-model="field.observation" rows="4" maxlength="320" placeholder="看看树干的排列、地面和石阶的边缘。你看到了什么？"></textarea>
        </label>
      </div>
      <details>
        <summary><ScrollText :size="19"/> 树干 · 栽杉故事</summary>
        <p>相传古道旁有些柳杉是寺中僧人栽的。从照片中，能认出当年种树的人吗？什么资料能帮你查证？</p>
        <label>我还想查什么<textarea v-model="field.question" rows="2" maxlength="320" placeholder="写下想找的资料，或想请教的人。"></textarea></label>
        <figure v-if="scene.images?.[0]">
          <img :src="scene.images[0].src" :alt="scene.images[0].caption">
          <figcaption>{{ scene.images[0].caption }} · <a :href="scene.images[0].href" target="_blank" rel="noopener">{{scene.images[0].credit}}</a></figcaption>
        </figure>
      </details>
    </section>
  </div>
</template>
<style scoped>
.forest-frame {display:grid;grid-template-columns:minmax(275px,.87fr) minmax(0,1.5fr);background:#faf7eb;border:1px solid #cdcbb5;font:18px/1.65 var(--kai)}
.forest-frame figure {margin:0;min-width:0}
.forest-frame>figure {background:#18382d;align-self:start;position:relative}
.forest-frame>figure figcaption {position:absolute;inset:auto 0 0;padding:5px 12px;color:#fcf7df;background:#102f26bf;font:14px/1.5 var(--kai);pointer-events:none}
.forest-image,.framed {position:relative;overflow:hidden}
.forest-image {aspect-ratio:733/1100;touch-action:none;cursor:crosshair}
.forest-image i {position:absolute;left:var(--px);top:var(--py);width:48%;height:24%;border:2px solid #fff5c0;transform:translate(-50%,-50%);box-shadow:0 0 0 1600px #09201e83}
.forest-image img {width:100%;user-select:none;pointer-events:none}
.forest-frame section {padding:clamp(21px,3.3vw,54px);min-width:0}
.forest-frame h5 {display:flex;align-items:center;gap:12px;font:clamp(24px,2vw,34px)/1.4 var(--brush);margin:0 0 12px}
.detail-pair {display:grid;grid-template-columns:1.12fr 1fr;gap:20px;margin:28px 0;align-items:start}
.framed {aspect-ratio:1466/1100;box-shadow:0 0 0 5px #e4dfc9}
.framed img {position:absolute;max-width:none;width:calc(100% / .48);transform:translate(calc(24% - var(--px)),calc(12% - var(--py)))}
.forest-frame textarea {margin-top:7px;font:16px/1.7 var(--kai)}
.forest-frame details {border-top:1px solid #caba9b;padding:14px 0}
.forest-frame summary {font-size:20px;color:#754722}
.forest-frame summary svg {vertical-align:middle}
.forest-frame details p {margin:14px 0}
.forest-frame details figure {margin-top:14px;font-size:14px}
.forest-frame details img {width:100%;max-height:230px;object-fit:cover}
@media(max-width:1010px){.detail-pair{grid-template-columns:1fr}.framed{width:min(100%,255px)}}
@media(max-width:720px){
  .forest-frame {display:block;font-size:16px}
  .forest-frame>figure {display:grid;place-items:center}
  .forest-image {width:min(100%,29svh)}
  .forest-frame section {padding:14px}
  .detail-pair {display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}
  .framed {flex:1;min-width:115px;box-shadow:0 0 0 2px #e4dfc9}
  .detail-pair label {flex:1.2;min-width:148px}
}
</style>
