<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { MoveHorizontal, ScanLine, Undo2 } from 'lucide-vue-next'
import type { StoryScene } from '../course/chapters'
import { localState } from '../localState'

const props = defineProps<{ scene: StoryScene }>()
const emit = defineEmits<{ observe: [text: string] }>()
const photos = computed(() => props.scene.images!.slice(0,2))
const names = ['历史影像', '团队记录']
interface Point { x: number; y: number }
interface Draft {
  marks: (Point | null)[]
  aligned: boolean
  compared: boolean
  observation: string
  plan: string
}
const draft = localState<Draft>('tree-comparison-v1', {
  marks:[null,null], aligned:false, compared:false, observation:'', plan:'',
})
const ready = computed(() => draft.value.marks.every(Boolean))
const preview = ref<HTMLElement>()
const slider = ref<HTMLInputElement>()
const split = ref(50)
const clamp = (v: number, min=0, max=100) => Math.max(min, Math.min(max, Math.round(v)))

// 坐标均相对于各自画幅。只平移团队照，不改焦距、不拼接缺失部分，也不换算实际距离。
const offset = computed(() => {
  const [historic, recent] = draft.value.marks
  return draft.value.aligned && historic && recent
    ? { x:historic.x - recent.x, y:historic.y - recent.y }
    : { x:0, y:0 }
})
function position(point: Point) { return {left:point.x+'%', top:point.y+'%'} }
function place(index: number, x: number, y: number) {
  draft.value.marks[index] = { x:clamp(x,1,99), y:clamp(y,1,99) }
}
function markPhoto(index: number, event: MouseEvent) {
  if (!event.detail) {
    if (!draft.value.marks[index]) place(index,50,50)
    return
  }
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  place(index,100*(event.clientX-box.left)/box.width,100*(event.clientY-box.top)/box.height)
}
function moveMark(index: number, event: KeyboardEvent) {
  const step = event.shiftKey ? 5 : 1
  const shift: Record<string,[number,number]> = {
    ArrowUp:[0,-step], ArrowDown:[0,step], ArrowLeft:[-step,0], ArrowRight:[step,0],
  }
  const by = shift[event.key]
  if (!by) return
  event.preventDefault()
  const point = draft.value.marks[index] ?? {x:50,y:50}
  place(index, point.x + by[0], point.y + by[1])
}
async function align() {
  if (!ready.value) return
  draft.value.aligned = !draft.value.aligned
  split.value = draft.value.aligned ? draft.value.marks[0]!.x : 50
  await nextTick()
  slider.value?.focus({preventScroll:true})
  preview.value?.scrollIntoView({block:'nearest'})
}
function clear() {
  draft.value.marks = [null,null]
  draft.value.aligned = false
  split.value = 50
}
function compare(value: number) {
  split.value = clamp(value)
  draft.value.compared = true
}

// 分界线可在图面任意处拖动。纵向手势保留给浏览器，以便在手机上滚动长照片。
let drag: {id:number; x:number; y:number; moving:boolean} | undefined
function begin(e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0) return
  drag = {id:e.pointerId, x:e.clientX, y:e.clientY, moving:false}
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return
  if (!drag.moving) {
    const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y)
    if (Math.max(dx,dy) < 6) return
    if (dy > dx) { drag=undefined; return }
    drag.moving = true
  }
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
  compare((e.clientX-box.left)*100/box.width)
}
function end(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return
  if (e.type === 'pointerup') move(e)
  drag = undefined
}

function location(point: Point) {
  return ['左上','中上','右上','左侧','中央','右侧','左下','中下','右下'][Math.floor(point.x*.03) + 3*Math.floor(point.y*.03)]
}
const note = computed(() => {
  const { marks, observation, plan, compared, aligned } = draft.value
  const lines: string[] = []
  if (compared) lines.push('老大树王 · 滑动对照 2010 年历史照片与团队记录，待核对围栏和树干的位置。')
  const points = marks.flatMap((p,i) => p ? [names[i] + '画面' + location(p)] : [])
  if (points.length) lines.push('自选参照点 · ' + points.join('、') + (aligned ? '，已按标记平移对照。' : '。'))
  if (observation.trim()) lines.push('我的观察 · ' + observation.trim())
  if (plan.trim()) lines.push('复拍计划 · ' + plan.trim())
  return lines.join(' ')
})
watch(note, text => emit('observe',text), {immediate:true})
</script>

<template>
  <section class="tree-comparison" aria-label="老大树王影像对读">
    <div class="folio-work">
      <figure ref="preview" class="reader">
        <div class="legend"><span>左 · 2010 年 4 月</span><span>右 · 团队记录</span></div>
        <div class="photo-wipe" :style="{'--split':split+'%'}" @pointerdown="begin" @pointermove="move"
          @pointerup="end" @lostpointercapture="end" @pointercancel="end">
          <div class="plate recent" :style="{transform:'translate('+offset.x+'%,'+offset.y+'%)'}">
            <img :src="photos[1]!.src" alt="团队拍摄的老大树王" draggable="false">
            <span v-if="draft.marks[1]" class="pin" :style="position(draft.marks[1])"></span>
          </div>
          <div class="plate historic">
            <img :src="photos[0]!.src" alt="2010 年老大树王" draggable="false">
            <span v-if="draft.marks[0]" class="pin" :style="position(draft.marks[0])"></span>
          </div>
          <span class="cut"></span>
          <MoveHorizontal class="grip" :class="{low:draft.aligned && Math.abs(draft.marks[0]!.y - 50)<10}" :size="36" aria-hidden="true" />
        </div>
        <figcaption>
          <label for="tree-split">拖动影像分界线</label>
          <input id="tree-split" ref="slider" type="range" min="0" max="100" :value="split"
            @input="compare(($event.target as HTMLInputElement).valueAsNumber)">
        </figcaption>
      </figure>
      <div class="survey">
        <h5>把两张照片里的同一处对齐</h5>
        <p id="mark-help">在两张小图上各点一下，标出你认为相同的参照点。可以从围栏或树干找起。</p>
        <div class="pair">
          <figure v-for="(image,i) in photos" :key="image.src" class="original">
            <button class="target" :aria-label="'在'+names[i]+'上标记参照点'" aria-describedby="mark-help keys"
              type="button" @click="markPhoto(i,$event)" @keydown="moveMark(i,$event)">
              <img :src="image.src" :alt="image.caption" draggable="false">
              <span v-if="draft.marks[i]" class="pin" :style="position(draft.marks[i]!)"></span>
            </button>
            <figcaption>
              <strong>{{ names[i] }} · {{ draft.marks[i] ? location(draft.marks[i]!) : '待标记' }}</strong>
              <span>{{ image.caption }}</span>
              <a v-if="image.href" :href="image.href" target="_blank" rel="noopener noreferrer">{{ image.credit }}</a>
              <span v-else>{{ image.credit }}</span>
            </figcaption>
          </figure>
          <div class="alignment">
            <p id="keys">再点可改位置，也可用方向键微调。</p>
            <div class="actions">
              <button type="button" :disabled="!ready" class="align" @click="align">
                <ScanLine :size="17" aria-hidden="true" />{{ draft.aligned ? '恢复原位' : '对齐标记' }}
              </button>
              <button type="button" :disabled="!draft.marks.some(Boolean)" @click="clear">
                <Undo2 :size="16" aria-hidden="true" />清除标记
              </button>
            </div>
            <p role="status">{{ draft.aligned
              ? '团队照片已平移，斜纹处没有影像。对准这一点，别处也重合了吗？'
              : ready ? '对齐只平移团队照片。图上宽窄不能直接换算成树干粗细。' : '两张照片的拍摄位置不同。哪一处最能帮你判断取景方向？' }}</p>
          </div>
        </div>
        <label for="tree-evidence">我选的参照物与观察</label>
        <textarea id="tree-evidence" v-model="draft.observation" maxlength="200" rows="2"
          placeholder="对准……以后，……看起来不同。换个角度还会这样吗？"></textarea>
        <label for="tree-repeat">复拍计划</label>
        <textarea id="tree-repeat" v-model="draft.plan" maxlength="200" rows="2"
          placeholder="我会站在哪里？怎样确定拍摄方向、镜头高度和画面边界？"></textarea>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tree-comparison {
  --pine:#163e32;--ink:#203d32;--gold:#976628;--line:#d7d3bf;--pad:clamp(16px,2.3vw,36px);
  container-type:inline-size;color-scheme:light;color:var(--ink);background:#f7f4e8;
  font:16px/1.65 "Microsoft YaHei","PingFang SC",sans-serif;overflow-wrap:anywhere;
}
.tree-comparison .folio-work {display:grid;grid-template-columns:minmax(0,.72fr) minmax(0,1fr);align-items:center}
.tree-comparison :is(p,figure,h5,label) {margin:0}
.reader,.survey {min-width:0;padding:var(--pad)}
.reader {align-self:stretch;display:flex;flex-direction:column;justify-content:center;background:#e7eee5;border-right:1px solid var(--line);scroll-margin-top:140px}
.reader>* {width:100%;max-width:450px;align-self:center}
.reader .legend,.reader figcaption {display:flex;align-items:center;justify-content:space-between;gap:10px;font:17px/1.5 var(--kai)}
.legend {padding-bottom:8px}
.reader figcaption {padding-top:8px}
.reader figcaption label {flex:none}
.reader input[type=range] {padding:0;box-shadow:none;margin:0;width:100%;min-width:0;height:40px;background:none;accent-color:var(--pine);border:0;cursor:pointer}
.photo-wipe,.target {position:relative;aspect-ratio:3/4;overflow:hidden;user-select:none;-webkit-user-select:none}
.photo-wipe {touch-action:pan-y pinch-zoom;cursor:ew-resize;background:repeating-linear-gradient(135deg,#deded0 0 5px,#eeefe5 5px 10px)}
.plate,.cut {position:absolute;inset:0;pointer-events:none}
.historic {clip-path:inset(0 calc(100% - var(--split)) 0 0)}
.cut {left:var(--split);border-left:2px solid #fff5d1;filter:drop-shadow(0 0 2px #132d25)}
.grip {position:absolute;top:50%;left:clamp(19px,var(--split),100% - 19px);transform:translate(-50%,-50%);padding:6px;background:var(--pine);border:2px solid #fff5d1;border-radius:50%;color:#fff5d1;pointer-events:none}
.grip.low {top:74%}
.tree-comparison img {display:block;width:100%;height:100%;object-fit:cover;pointer-events:none}
.pin {
  position:absolute;transform:translate(-50%,-50%);width:23px;height:23px;border-radius:50%;border:2px solid #fff8e1;
  box-shadow:0 0 0 2px #3c2c1bde,0 0 0 4px #d9a450cf;pointer-events:none;
}
.pin::after,.pin::before {content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:10px;height:2px;background:#fff8e1;box-shadow:0 0 2px #09160c}
.pin::after {transform:translate(-50%,-50%) rotate(90deg)}
.survey h5 {font:600 clamp(23px,2.2vw,32px)/1.35 var(--kai);color:var(--pine);margin-bottom:6px}
.pair {display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) minmax(162px,1.1fr);gap:clamp(12px,1.5cqi,24px);padding-block:16px;border-bottom:1px solid var(--line)}
.tree-comparison .target {display:block;width:100%;background:#e7eee5;padding:0;border:0;cursor:crosshair;border-radius:0}
.original figcaption {display:grid;margin-top:8px;color:#4b5e50;font-size:13px;line-height:1.55}
.original strong {font-size:15px;color:var(--pine);margin-bottom:3px}
.tree-comparison .original a {color:var(--pine);text-underline-offset:3px}
.alignment {align-self:center;font-size:14px}
.alignment p[role=status] {color:#6b512d;border-left:2px solid #bc9b67;padding-left:10px}
.actions {display:flex;flex-wrap:wrap;gap:6px 10px;margin:10px 0}
.tree-comparison .actions button {min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 12px;background:none;border:1px solid #708471;color:var(--pine);font-size:15px;border-radius:2px}
.tree-comparison .actions button.align {background:var(--pine);color:#fffdf2;border-color:var(--pine)}
.tree-comparison .actions button:disabled {color:#536358;background:#edeee6;border-color:#c4c9b9;opacity:1}
.tree-comparison .actions button:hover:not(:disabled) {background:#31624c;color:#fffdf2}
.tree-comparison .survey label {display:block;font-weight:600;margin:14px 0 5px}
.tree-comparison .survey textarea {border:1px solid #a2ab98;border-radius:2px;color:var(--ink);background:#fffdf7;font:inherit;padding:8px 10px}
.survey textarea::placeholder {color:#5a695e;opacity:1}
.tree-comparison :is(a,button,input,textarea):focus-visible {outline:3px solid var(--gold);outline-offset:3px;box-shadow:none}
@container (max-width:950px) {
  .tree-comparison .folio-work {grid-template-columns:minmax(0,1fr)}
  .reader {border-right:0;border-bottom:1px solid var(--line)}
  .reader>* {max-width:380px}
}
@container (max-width:600px) {
  .pair {grid-template-columns:repeat(2,minmax(0,1fr))}
  .alignment {grid-column:1/-1}
  .reader .legend,.reader figcaption {font-size:16px}
  .actions {margin:6px 0 10px}
  .survey h5 {font-size:22px}
}
</style>
