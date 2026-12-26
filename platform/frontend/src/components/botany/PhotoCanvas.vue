<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Maximize2, Minus, Plus, RotateCcw } from 'lucide-vue-next'
import { imagePath } from '../../course/botany/images'
import type { Box, DetailPoint } from '../../course/botany/model'

const props = defineProps<{
  asset: string
  label: string
  boxes: Box[]
  pins?: DetailPoint[]
  visited?: string[]
  magnify?: [number,number]
  interactive?: boolean
  full?: boolean
  target?: boolean
}>()
const emit = defineEmits<{
  detail:[asset:string]
  point:[x:number,y:number]
  open:[]
  select:[]
  state:[asset:string, status:'ready'|'failed'|'loading']
}>()
const frame = ref<HTMLElement>(), plane = ref<HTMLElement>()
const photo = ref<HTMLImageElement>()
const status = ref<'ready'|'failed'|'loading'>('loading')
const zoom = ref(1), dx = ref(0), dy = ref(0)
const width = ref(0), height = ref(0), revision = ref(0)
const pointer = ref<{ x:number;y:number }>()
const pointers = new Map<number,{x:number;y:number}>()
const bound = (v:number,a:number,b:number) => Math.min(b,Math.max(a,v))
const style = computed(() => ({
  width: width.value + 'px', height:height.value + 'px',
  transform: `translate(-50%,-50%) translate(${dx.value}px,${dy.value}px) scale(${zoom.value})`,
}))
const usable = computed(() => status.value === 'ready')
function limit() {
  const host = frame.value
  if (!host) return
  const x = Math.max(0,(width.value*zoom.value-host.clientWidth)/2)
  const y = Math.max(0,(height.value*zoom.value-host.clientHeight)/2)
  dx.value = bound(dx.value,-x,x)
  dy.value = bound(dy.value,-y,y)
}
function resize() {
  const image = photo.value, host = frame.value
  if (!image?.naturalWidth || !host) return
  const ratio = Math.min(host.clientWidth/image.naturalWidth, host.clientHeight/image.naturalHeight)
  width.value = image.naturalWidth*ratio
  height.value = image.naturalHeight*ratio
  limit()
}
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(resize)
  observer.observe(frame.value!)
  resize()
})
onBeforeUnmount(() => observer?.disconnect())
function state(next: typeof status.value) {
  status.value = next
  emit('state',props.asset,next)
  if (next === 'ready') resize()
}
function restore() {
  dx.value = dy.value = 0
  zoom.value = 1
  pointer.value = undefined
}
watch(() => props.asset, () => { restore(); pointers.clear(); state('loading') })
function scale(to:number,x=0,y=0) {
  const next = bound(to,1,6)
  dx.value = x - (x-dx.value)*next/zoom.value
  dy.value = y - (y-dy.value)*next/zoom.value
  zoom.value = next
  limit()
}
// 第二级提示才调整视野，只变焦一次，学生仍可手动还原。
watch(() => props.magnify, (position, previous) => {
  if (!position || previous || !usable.value || props.full || zoom.value > 1) return
  const [x,y] = position
  zoom.value = 2
  dx.value = width.value*(.5-x/100)*zoom.value
  dy.value = height.value*(.5-y/100)*zoom.value
  limit()
})
function wheel(event: WheelEvent) {
  if (!props.full && !event.ctrlKey) return
  event.preventDefault()
  const r = frame.value!.getBoundingClientRect()
  scale(zoom.value*(event.deltaY > 0 ? 0.8 : 1.25),event.clientX-r.left-r.width/2,event.clientY-r.top-r.height/2)
}
let moved = false, startX=0, startY=0, pinch=0
function distance() {
  const [a,b] = [...pointers.values()]
  return a && b ? Math.hypot(a.x-b.x,a.y-b.y) : 0
}
function down(e:PointerEvent) {
  if (e.button !== 0 || !usable.value) return
  frame.value?.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if (pointers.size===1) { moved=false; startX=e.clientX; startY=e.clientY }
  else { moved=true; pinch=distance() }
}
function move(e:PointerEvent) {
  const last = pointers.get(e.pointerId)
  if (!last) return
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if (pointers.size>1) {
    const d = distance()
    if (pinch>0) scale(zoom.value*d/pinch)
    pinch=d
  } else {
    if (Math.hypot(e.clientX-startX,e.clientY-startY)>5) moved=true
    if (moved && zoom.value>1) {
      dx.value += e.clientX-last.x
      dy.value += e.clientY-last.y
      limit()
    }
  }
}
function up(e:PointerEvent) {
  if (!pointers.delete(e.pointerId) || pointers.size || moved || !usable.value) return
  // 实际图像边界会随容器、缩放和平移改变，空白边缘不属于照片。
  const rect = plane.value!.getBoundingClientRect()
  const x = 100*(e.clientX-rect.left)/rect.width
  const y = 100*(e.clientY-rect.top)/rect.height
  if (x<0 || y<0 || x>100 || y>100) return
  if (props.interactive) emit('point',x,y)
  else if (props.target) emit('select')
  else if (!props.full) emit('open')
  else if (zoom.value>1) restore()
  else scale(2,rect.width*(x/100-.5),rect.height*(y/100-.5))
}
function keyboard(e:KeyboardEvent) {
  if (!usable.value) return
  if (e.key==='Enter' || e.key===' ') {
    e.preventDefault()
    if (props.interactive) {
      if (pointer.value) emit('point',pointer.value.x,pointer.value.y)
      else pointer.value={x:50,y:50}
    } else if (props.target) emit('select')
    else if (!props.full) emit('open')
    else scale(zoom.value===1?2:1)
  } else if (['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].includes(e.key)) {
    if (!props.interactive && zoom.value===1) return
    e.preventDefault()
    const x = Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
    const y = Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
    if (props.interactive) {
      const old = pointer.value || { x:50,y:50 }
      pointer.value = {x:bound(old.x+4*x,0,100),y:bound(old.y+4*y,0,100)}
      dx.value = width.value*zoom.value*(.5-pointer.value.x/100)
      dy.value = height.value*zoom.value*(.5-pointer.value.y/100)
    } else { dx.value -= x*35; dy.value -= y*35 }
    limit()
  }
}
</script>
<template>
  <div class="lens-view" :class="{compact:!full}">
    <div class="lens-surface">
    <div ref="frame" class="lens-frame" :class="{magnified:zoom>1, aiming:interactive, receiving:target, full}"
      :tabindex="usable ? 0 : -1" role="button"
      :aria-label="label+(interactive?'，方向键移动准星，回车标记':target?'，放入已选笔记':full?'，切换放大':'，打开大图')"
      @wheel="wheel" @pointerdown="down" @pointermove="move" @pointerup="up"
      @pointercancel="pointers.delete($event.pointerId)" @lostpointercapture="pointers.delete($event.pointerId)" @keydown="keyboard">
      <div v-if="status!=='failed'" ref="plane" class="lens-plane" :style="style">
        <img :key="asset+revision" ref="photo" :src="imagePath(asset)" :alt="label" draggable="false" @load="state('ready')" @error="state('failed')">
        <span v-for="([x,y,w,h],i) in boxes" :key="i" class="located"
          :style="{left:x+'%',top:y+'%',width:w+'%',height:h+'%',borderWidth:Math.max(.8,2/zoom)+'px'}" />
        <b v-if="interactive && pointer" class="aim" :style="{left:pointer.x+'%',top:pointer.y+'%',transform:'translate(-50%,-50%) scale('+1/zoom+')'}">⊕</b>
      </div>
      <span v-if="status==='loading'" class="lens-notice">正在打开照片…</span>
    </div>
    <div v-if="pins?.length && usable && zoom===1" class="lens-plane lens-pins" :style="style">
      <button v-for="pin in pins" type="button" :key="pin.asset" :aria-label="'观察点 · '+pin.label"
        :style="{left:pin.x+'%',top:pin.y+'%'}" :class="{inspected:visited?.includes(pin.asset)}"
        @click="emit('detail',pin.asset)">
        <i aria-hidden="true">{{visited?.includes(pin.asset)?'✓':'+'}}</i><span>{{pin.label}}</span>
      </button>
    </div>
    </div>
    <div v-if="status==='failed'" class="lens-notice" role="alert">
      这张图暂时打不开。可以重试，或先做其他任务。
      <button type="button" @click="revision++; state('loading')">重新加载</button>
    </div>
    <div v-if="usable" class="lens-tools" :aria-label="label+'的看图工具'">
      <button type="button" aria-label="缩小" title="缩小" :disabled="zoom<=1" @click="scale(zoom/1.5)"><Minus :size="16"/></button>
      <button type="button" aria-label="放大" title="放大" :disabled="zoom>=6" @click="scale(zoom*1.5)"><Plus :size="16"/></button>
      <button type="button" aria-label="恢复原图" title="恢复原图" @click="restore"><RotateCcw :size="15"/></button>
      <button v-if="!full" type="button" :aria-label="'查看大图 '+label" @click="emit('open')"><Maximize2 :size="16"/><span>看大图</span></button>
      <output v-else>{{Math.round(zoom*100)}}%</output>
    </div>
  </div>
</template>
<style scoped>
.lens-view{position:relative;background:radial-gradient(ellipse at 50% 35%,#294b3a88,#081e18e0)}
.lens-surface{position:relative}
.lens-pins button{position:absolute;pointer-events:auto;transform:translate(-22px,-50%);display:flex;align-items:center;gap:4px;min-height:44px;padding:5px 10px 5px 5px;border:none;background:transparent;color:#fff9db;white-space:nowrap;cursor:pointer}
.lens-pins i,.lens-pins span{display:grid;place-items:center;background:#0b231ce6;box-shadow:0 2px 7px #041e1766}
.lens-pins i{width:34px;height:34px;font:normal 21px/1 sans-serif;border:2px solid #fff0cd;border-radius:50%;background:#f2ce87;color:#0f3226;box-shadow:0 0 0 6px #ffffef40,0 2px 10px #05130e88}
.lens-pins span{font:14px/1.4 "Microsoft YaHei",sans-serif;border-radius:4px;padding:4px 8px}
.lens-pins button:is(:hover,:focus-visible,.inspected) i{background:var(--accent);border-color:#fff9db;color:var(--on-accent)}
.lens-pins button:focus-visible{outline:2px solid var(--marker)}
.lens-frame{height:var(--photo-height,clamp(245px,39vh,480px));overflow:hidden;position:relative;cursor:zoom-in;touch-action:pan-y;user-select:none}
.lens-frame.full{height:min(71dvh,78vw);min-height:min(50dvh,250px);touch-action:none}
.lens-frame.magnified{touch-action:none;cursor:grab}
.lens-frame.aiming{cursor:crosshair}
.lens-frame.receiving{cursor:pointer;outline:2px dashed #f2ce87;outline-offset:-3px}
.lens-frame.magnified:active{cursor:grabbing}
.lens-frame:focus-visible{outline:3px solid var(--marker);outline-offset:-4px}
.lens-plane{position:absolute;top:50%;left:50%;transform-origin:center;pointer-events:none}
.lens-plane img{display:block;width:100%;height:100%;max-width:none;object-fit:contain;user-select:none}
.located{position:absolute;display:block;border:2px solid #ffdc72;border-radius:45%;background:#ffdc7217;box-shadow:0 0 0 1px #17210ae0}
.aim{position:absolute;color:white;font:26px/1 sans-serif;text-shadow:0 0 3px black,0 0 6px black}
.lens-notice{position:absolute;inset:0;padding:14px;display:grid;align-content:center;justify-items:center;gap:10px;color:var(--muted);text-align:center}
.lens-notice button{color:var(--accent);border:1px solid var(--line);padding:6px 10px}
.lens-tools{position:absolute;bottom:6px;right:6px;display:flex;align-items:center;gap:1px;border:1px solid #d2e9ce45;background:#061912d9;backdrop-filter:blur(6px);border-radius:5px;color:#f3f6e8}
.lens-tools button{width:36px;height:36px;display:grid;place-items:center;color:inherit;background:none;border:0;cursor:pointer;padding:0}
.lens-tools button:disabled{opacity:.4}
.lens-tools button:hover:not(:disabled){background:#a8c8a538}
.lens-tools output{padding:0 8px;font:13px sans-serif}
.compact .lens-tools{
  position:static;justify-content:center;gap:5px;min-height:39px;border:0;
  border-top:1px solid var(--hairline);border-radius:0;background:#051a15a3;
}
.compact .lens-tools button:last-child{display:flex;align-items:center;justify-content:center;gap:6px;width:auto;padding-inline:12px;font-size:13px;color:#f2ce87}
.compact .lens-tools button:last-child::before{content:"";height:16px;width:1px;margin-right:4px;background:#cedcc858}
@media (pointer:coarse){.lens-tools button{height:42px;width:42px}}
@container (max-width:465px){
  .lens-view:has(.lens-pins) .lens-tools{justify-content:space-evenly}
  .lens-view:has(.lens-pins) .lens-tools button{min-height:42px;min-width:42px}
}
@container (max-width:248px){
  .lens-tools{position:static;justify-content:space-around;border-radius:0}
  .compact .lens-tools button:not(:last-child){display:none}
  .compact .lens-tools button:last-child{display:flex;gap:5px;width:100%;min-height:40px;font-size:13px;justify-content:center;align-items:center}
  .compact .lens-tools button:last-child::before{display:none}
}
</style>
