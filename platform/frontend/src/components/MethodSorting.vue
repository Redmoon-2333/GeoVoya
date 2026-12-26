<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { ArrowDownToLine, GripVertical, Link2 } from 'lucide-vue-next'
import type { Option, Step } from '../course/botany/model'

const props = defineProps<{
  options: Option[]
  targets: NonNullable<Step['targets']>
  review: string[]
  locked?: boolean
}>()
const emit = defineEmits<{ guidance: [message: string, show?: boolean] }>()
const answers = defineModel<Record<string, string>>({ required: true })
const board = ref<HTMLElement>()
const help = useId()
const assigned = computed(() => props.options.filter(item => answers.value[item.id]).length)
const labels = computed(() => Object.fromEntries(props.targets.map(t => [t.id, t.text])))
const assignedNumbers = computed(() => Object.fromEntries(props.targets.map(target => [
  target.id,
  props.options.flatMap((item, i) => answers.value[item.id] === target.id ? [i + 1] : []).join('、'),
])))

const keyboard = ref<{ index: number; target: number }>()
const preview = ref<{ index: number; x: number; y: number; over: string }>()
const active = computed(() => preview.value?.index ?? keyboard.value?.index)
const over = computed(() => keyboard.value ? props.targets[keyboard.value.target]?.id : preview.value?.over)
let pointer: { id: number; index: number; x: number; y: number; inset: number } | undefined
let scrollFrame = 0

function reset() {
  cancelAnimationFrame(scrollFrame)
  scrollFrame = 0
  pointer = undefined
  preview.value = undefined
  keyboard.value = undefined
}
onBeforeUnmount(reset)
watch(() => props.locked, reset)

function cancel() {
  if (!pointer && !keyboard.value) return
  reset()
  emit('guidance', '')
}

function place(index: number, target: string) {
  reset()
  if (props.locked) return
  if (!target) {
    emit('guidance', '先拖到目标上，等边框亮起再松手。', true)
    return
  }
  answers.value = { ...answers.value, [props.options[index]!.id]: target }
  emit('guidance', `第 ${index + 1} 条已配到「${labels.value[target]}」。`)
}

function start(event: PointerEvent, index: number) {
  if (props.locked || pointer || !event.isPrimary || event.button !== 0) return
  cancel()
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
  pointer = {
    id: event.pointerId, index, x: event.clientX, y: event.clientY,
    inset: parseFloat(getComputedStyle(board.value!).scrollMarginTop),
  }
}

function targetAt(x: number, y: number) {
  // 捕获指针后，event.target 仍是记录。整组照片、图注和下方状态条都属于同一落点。
  const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]')
  return target && board.value?.contains(target) ? target.dataset.drop || '' : ''
}

function scrollToTargets() {
  scrollFrame = 0
  const point = preview.value
  if (!board.value || !pointer || !point || point.y > pointer.inset + 50) return
  // 目标都在记录上方。拖到固定导航栏下缘时，仅滚到这一题的首张照片。
  const distance = pointer.inset - board.value.getBoundingClientRect().top
  if (distance < 1 || window.scrollY <= 0) return
  window.scrollBy({ top: -Math.min(distance, 10), behavior: 'instant' })
  point.over = targetAt(point.x, point.y)
  scrollFrame = requestAnimationFrame(scrollToTargets)
}

function move(event: PointerEvent) {
  if (!pointer || pointer.id !== event.pointerId) return
  const { clientX: x, clientY: y } = event
  if (!preview.value && Math.hypot(x - pointer.x, y - pointer.y) < 5) return
  preview.value = { index: pointer.index, x, y, over: targetAt(x, y) }
  if (!scrollFrame && y < pointer.inset + 50) scrollFrame = requestAnimationFrame(scrollToTargets)
}

function finish(event: PointerEvent) {
  if (!pointer || pointer.id !== event.pointerId) return
  // 轻点既不抓起也不改变答案。落空、取消时保留原来的配对。
  if (!preview.value) return reset()
  place(pointer.index, targetAt(event.clientX, event.clientY))
}

function cancelPointer(event: PointerEvent) {
  if (pointer?.id === event.pointerId) cancel()
}

function keyDrag(event: KeyboardEvent, index: number) {
  if (props.locked || pointer) return
  const toggle = event.key === 'Enter' || event.key === ' '
  const next = event.key === 'ArrowRight' || event.key === 'ArrowDown'
  const previous = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
  if (!toggle && !(keyboard.value && (next || previous))) return
  event.preventDefault()
  if (toggle && event.repeat) return
  const targets = props.targets
  if (!keyboard.value) {
    const current = answers.value[props.options[index]!.id]
    keyboard.value = { index, target: Math.max(0, targets.findIndex(t => t.id === current)) }
  } else if (toggle) {
    place(index, targets[keyboard.value.target]!.id)
    return
  } else {
    keyboard.value.target = (keyboard.value.target + (next ? 1 : -1) + targets.length) % targets.length
  }
  const target = keyboard.value.target
  board.value?.querySelectorAll<HTMLElement>('[data-sort-target]')[target]?.scrollIntoView({ block: 'nearest' })
  emit('guidance', `第 ${index + 1} 条在「${targets[target]!.text}」上方。方向键移动，空格放下，Esc 取消。`, true)
}
</script>

<template>
  <fieldset ref="board" class="sort-board" @keydown.esc="cancel">
    <legend class="sr-only">拖动观察记录完成配对</legend>
    <span :id="help" class="sr-only">按空格或回车抓起记录，方向键移动，再按空格或回车放下，Esc 取消。</span>
    <div class="sort-layout">
      <div class="sort-targets" :class="{ duo: targets.length === 2, four: targets.length === 4 }">
        <div v-for="target of targets" :key="target.id" class="sort-column"
          :data-drop="target.id" role="group" :aria-label="target.text"
          :class="{ hovered: over === target.id, paired: assignedNumbers[target.id] }">
          <slot name="picture" :id="target.id" />
          <div class="sort-destination" :data-sort-target="target.id">
            <strong v-if="target.photos?.length !== 1">{{ target.text }}</strong>
            <small v-if="over === target.id">{{ keyboard ? '空格放下' : '松开放入' }}</small>
            <small v-else-if="assignedNumbers[target.id]">
              <Link2 :size="16" aria-hidden="true" />第 {{ assignedNumbers[target.id] }} 条
            </small>
            <small v-else><ArrowDownToLine :size="15" aria-hidden="true" />拖到这里</small>
          </div>
        </div>
      </div>
      <div class="sort-records" :class="{ four: options.length === 4 }">
        <button v-for="(item, i) of options" :key="item.id" type="button" class="sort-row sort-handle"
          :disabled="locked" :data-item="item.id" :data-paired="answers[item.id] || ''"
          :class="{ selected: active === i, paired: answers[item.id], review: review.includes(item.id) }"
          :aria-pressed="active === i" :aria-invalid="review.includes(item.id)" :aria-describedby="locked ? undefined : help"
          @pointerdown="start($event, i)" @pointermove="move" @pointerup="finish"
          @pointercancel="cancelPointer" @lostpointercapture="cancelPointer"
          @keydown="keyDrag($event, i)" @blur="keyboard && cancel()">
          <span class="sort-label">
            <b>
              <GripVertical v-if="!locked" :size="16" aria-hidden="true" />
              <span class="sr-only">第</span>{{ i + 1 }}<span class="sr-only">条</span>
            </b>
            <small v-if="answers[item.id]"><Link2 :size="15" aria-hidden="true" />{{ labels[answers[item.id]] }}</small>
          </span>
          <span>{{ item.text }}</span>
          <small v-if="review.includes(item.id)" class="sort-review">请再核对</small>
        </button>
      </div>
    </div>
    <span class="sr-only" role="status">已归类 {{ assigned }} / {{ options.length }}</span>
    <Teleport to="body">
      <span v-if="preview" aria-hidden="true" class="sort-preview" :style="{ left: preview.x + 'px', top: preview.y + 'px' }">
        第 {{ preview.index + 1 }} 条
      </span>
    </Teleport>
  </fieldset>
</template>

<style scoped>
.sort-board {
  container: sorting / inline-size;
  width: 100%;
  min-width: 0;
  color: var(--bot-text);
}
.sort-board, .sort-destination, .sort-handle { scroll-margin-block: calc(var(--header-height, 80px) + 12px) 16px; }
.sort-layout, .sort-targets, .sort-records {
  display: grid;
  gap: clamp(6px, 1.3cqw, 16px);
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.sort-layout { grid-template-columns: minmax(0, 1fr); gap: clamp(12px, 1.75cqw, 22px); }
.sort-targets.duo { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.sort-column { display: flex; min-width: 0; flex-direction: column; gap: 6px; border-radius: 8px; }
.sort-destination {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  align-content: center;
  gap: 3px 10px;
  min-height: 40px;
  padding: 6px 3px;
  color: var(--bot-muted);
  background: var(--bot-surface);
  border: 1px dashed #bcd9c68c;
  border-radius: 7px;
  text-align: center;
  line-height: 1.4;
}
.four .sort-destination { flex-direction: column; min-height: 84px; padding-inline: 8px; }
.sort-destination strong { color: var(--bot-text); font-weight: 600; }
.sort-destination small, .sort-label small {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 14px;
}
.sort-column.paired .sort-destination { color: var(--bot-mint); background: #164435; border: 1px solid #9de1bb8c; }
.sort-column.hovered { outline: 2px solid var(--bot-gold); outline-offset: 2px; }
.sort-column.hovered .sort-destination {
  color: var(--bot-ink);
  background: var(--bot-gold);
  border: 1px solid var(--bot-gold);
  font-weight: 600;
}
.sort-column.hovered strong { color: inherit; }

.sort-board .sort-handle {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  min-width: 0;
  padding: 10px clamp(10px, 1.4cqw, 18px) 12px;
  border: 1px solid var(--bot-stroke);
  border-radius: 8px;
  background: var(--bot-surface);
  color: var(--bot-text);
  text-align: left;
  line-height: 1.5;
  text-wrap: pretty;
}
.sort-handle:enabled {
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  cursor: grab;
}
.sort-label, .sort-label b { display: flex; align-items: center; gap: 4px; }
.sort-label { justify-content: space-between; min-height: 24px; line-height: 1.25; }
.sort-label b { color: var(--bot-gold); font-size: 17px; }
.sort-label small { color: var(--bot-mint); text-align: right; }
.sort-handle.paired { border-color: #9de1bb85; background: #194332; }
.sort-handle.review { border-color: #ffb29e; background: #472d26; }
.sort-handle.review .sort-label small, .sort-review { color: #ffcebd; font-size: 14px; }
.sort-handle.selected { border-color: var(--bot-gold); background: #51432c; cursor: grabbing; }
.sort-handle:disabled { opacity: 1; cursor: default; }
.sort-handle:focus-visible { outline: 2px solid var(--bot-gold); outline-offset: 2px; }
.sort-preview {
  position: fixed;
  z-index: 10000;
  pointer-events: none;
  transform: translate(-50%, -140%);
  padding: 7px 13px;
  border-radius: 7px;
  color: #102d24;
  background: #f2ce87;
  box-shadow: 0 4px 12px #031d1773;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
}
@media (hover: hover) {
  .sort-board .sort-handle:enabled:hover { border-color: var(--bot-gold); }
}
@container sorting (max-width: 760px) {
  .four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container sorting (max-width: 460px) {
  .sort-board .sort-handle { padding: 7px; font-size: 14px; line-height: 1.45; }
  .sort-destination, .sort-label small, .sort-destination small, .sort-review { font-size: 13px; }
  .sort-label small svg, .sort-destination small svg { display: none; }
  .sort-label b { font-size: 15px; gap: 1px; }
  .four .sort-destination { min-height: 72px; padding-inline: 4px; }
}
@container sorting (max-width: 310px) {
  .sort-board .sort-handle { padding: 5px; }
  .sort-label { gap: 2px; }
  .paired .sort-label b svg { display: none; }
}
</style>
