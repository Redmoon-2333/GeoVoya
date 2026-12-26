<script setup lang="ts">
import { computed, ref } from 'vue'
import { GripVertical, Link2, MousePointerClick } from 'lucide-vue-next'
import type { MethodOption } from '../course/methods'

const props = defineProps<{
  options: MethodOption[]
  targets: MethodOption[]
  review: string[]
  locked?: boolean
}>()
const emit = defineEmits<{ guidance: [message: string] }>()
const answers = defineModel<Record<string, string>>({ required: true })
const board = ref<HTMLElement>()
const chosen = ref('')
const drag = ref<{ pointer: number; item: string; startX: number; startY: number }>()
const preview = ref<{ x: number; y: number; number: number; over: string }>()
const assigned = computed(() => props.options.filter(item => answers.value[item.id]).length)
const activeNumber = computed(() => props.locked ? 0 :
  preview.value?.number ?? props.options.findIndex(item => item.id === chosen.value) + 1)
const longLabels = computed(() => props.targets.some(target => target.text.length > 5))

function assignedNumbers(target: string) {
  return props.options.flatMap((item, index) => answers.value[item.id] === target ? [index + 1] : []).join('、')
}

function place(item: string, target: string) {
  if (props.locked || !item || !target || !props.targets.some(t => t.id === target)) return
  answers.value = { ...answers.value, [item]: target }
  const index = props.options.findIndex(option => option.id === item)
  const label = props.targets.find(option => option.id === target)!.text
  emit('guidance', `第 ${index + 1} 条已配到「${label}」。`)
  chosen.value = ''
}

function choose(item: string, keyboard = false) {
  if (props.locked) return
  chosen.value = chosen.value === item ? '' : item
  emit('guidance', chosen.value ? `已选第 ${activeNumber.value} 条，请点选对应栏目。` : '')
  if (chosen.value) {
    const first = board.value?.querySelector<HTMLButtonElement>('[data-sort-target]')
    if (keyboard) first?.focus({ preventScroll: true })
    first?.scrollIntoView({ block: 'nearest' })
  }
}

function moveTarget(e: KeyboardEvent, index: number) {
  if (!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)) return
  e.preventDefault()
  const step = e.key==='ArrowRight' || e.key==='ArrowDown' ? 1 : -1
  const length = props.targets.length
  board.value?.querySelectorAll<HTMLButtonElement>('[data-sort-target]')[(index+step+length)%length]?.focus()
}

function chooseTarget(target: string, event?: MouseEvent) {
  if (props.locked) return
  if (!chosen.value) {
    emit('guidance', '请先点一条记录，再选择栏目。')
    board.value?.querySelector<HTMLButtonElement>('.sort-handle')?.focus()
    return
  }
  const item = chosen.value
  place(item, target)
  if (event && !event.detail) {
    const next = props.options.find(option => !answers.value[option.id])?.id || item
    board.value?.querySelectorAll<HTMLButtonElement>('.sort-handle')[props.options.findIndex(o => o.id === next)]?.focus()
  }
}

function start(event: PointerEvent, item: string) {
  if (props.locked || !event.isPrimary || event.button !== 0) return
  drag.value = { pointer: event.pointerId, item, startX: event.clientX, startY: event.clientY }
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture(event.pointerId)
}

function targetAt(event: PointerEvent) {
  // 捕获指针后 event.target 仍是记录按钮，用实际落点判断归属，避免串到另一道练习。
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-drop]')
  return target && board.value?.contains(target) ? target.dataset.drop || '' : ''
}

function move(event: PointerEvent, number: number) {
  const current = drag.value
  if (!current || current.pointer !== event.pointerId) return
  const { clientX: x, clientY: y } = event
  if (!preview.value && Math.hypot(x - current.startX, y - current.startY) < 5) return
  chosen.value = ''
  preview.value = { x, y, number, over: targetAt(event) }
}

function finish(event: PointerEvent) {
  if (drag.value?.pointer !== event.pointerId) return
  if (preview.value) {
    const target = targetAt(event)
    if (target) place(drag.value.item, target)
    else emit('guidance', '未放入栏目，已有配对不变。')
  } else {
    // 拖放后紧接着轻点下一条时，浏览器可能省略合成的 click。松手就选中，键盘另走 click。
    choose(drag.value.item)
  }
  drag.value = undefined
  preview.value = undefined
}

function cancel() {
  if (chosen.value) board.value?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
  drag.value = undefined
  preview.value = undefined
  chosen.value = ''
  emit('guidance', '')
}
</script>

<template>
  <fieldset ref="board" class="sort-board" @keydown.esc="cancel">
    <legend class="sr-only">为每条观察笔记选择栏目</legend>
    <div class="sort-layout">
      <div class="sort-records" :class="{ long: longLabels }">
        <div v-for="(item, i) of options" :key="item.id" class="sort-row"
          :class="{ selected: activeNumber === i + 1, paired: answers[item.id], review: review.includes(item.id) }">
          <button type="button" class="sort-handle" :disabled="locked"
            :aria-label="`选择第 ${i + 1} 条，${item.text}`" :aria-pressed="!locked && chosen === item.id"
            @pointerdown="start($event, item.id)" @pointermove="move($event, i + 1)" @pointerup="finish"
            @pointercancel="drag?.pointer === $event.pointerId && cancel()"
            @lostpointercapture="drag?.pointer === $event.pointerId && cancel()" @click="!$event.detail && choose(item.id, true)">
            <b aria-hidden="true">
              <Link2 v-if="locked" :size="16"/><GripVertical v-else :size="16"/>{{ i + 1 }}
            </b>
            <span>{{ item.text }}<small v-if="review.includes(item.id)">请再核对</small></span>
          </button>
          <select :disabled="locked" :value="answers[item.id] || ''" :aria-label="`配对${item.text}`"
            :aria-invalid="review.includes(item.id)" @change="place(item.id, ($event.target as HTMLSelectElement).value)">
            <option value="" disabled>选栏目</option>
            <option v-for="target in targets" :key="target.id" :value="target.id">{{ target.text }}</option>
          </select>
        </div>
      </div>

      <div class="sort-targets" :class="{ wide: targets.length > 3, duo: targets.length === 2 }">
        <div v-for="(target, index) in targets" :key="target.id" class="sort-column"
          :data-drop="target.id" :class="{ hovered: preview?.over === target.id }">
          <slot name="picture" :id="target.id" :put="() => chooseTarget(target.id)" :active="!locked && !!chosen"/>
          <button class="target-button" type="button" :disabled="locked" :data-sort-target="target.id"
            :class="{ paired: assignedNumbers(target.id), waiting: activeNumber }"
            :aria-label="`放入${target.text}`" @click="chooseTarget(target.id, $event)" @keydown="moveTarget($event, index)">
            <strong>{{ target.text }}</strong>
            <small v-if="activeNumber">
              <MousePointerClick v-if="!preview" :size="15" aria-hidden="true"/>
              {{ preview?.over === target.id ? '松开放入' : '配第 ' + activeNumber + ' 条' }}
            </small>
            <small v-else-if="assignedNumbers(target.id)">
              <Link2 :size="16" aria-hidden="true"/>第 {{ assignedNumbers(target.id) }} 条
            </small>
            <small v-else>拖到这里</small>
          </button>
        </div>
      </div>
    </div>
    <span class="sr-only" role="status">已归类 {{ assigned }} / {{ options.length }}</span>
    <Teleport to="body">
      <span v-if="preview" aria-hidden="true" class="sort-preview" :style="{ left: preview.x + 'px', top: preview.y + 'px' }">
        第 {{ preview.number }} 条
      </span>
    </Teleport>
  </fieldset>
</template>

<style scoped>
.sort-board {
  container: sorting / inline-size;
  min-width: 0;
  width: 100%;
  margin: 0;
  border: 0;
  padding: 0;
  color: var(--bot-text);
}
.sort-layout, .sort-records, .sort-targets { display: grid; min-width: 0; gap: 10px; }
.sort-layout { grid-template-columns: minmax(0, 1fr); gap: 16px; }
.sort-records { grid-template-columns: minmax(0, 1fr); grid-auto-rows: 1fr; }
.sort-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 6.2em;
  align-items: center;
  gap: 8px;
  padding: 5px 9px 5px 5px;
  border: 1px solid var(--bot-stroke);
  border-radius: 9px;
  background: var(--bot-surface);
  font-size: 15px;
}
.long .sort-row { grid-template-columns: minmax(0, 1fr) 10.5em; }
.sort-board .sort-handle {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  min-width: 0;
  align-self: stretch;
  padding: 4px;
  border-radius: 6px;
  text-align: left;
  color: var(--bot-text);
  font: inherit;
  line-height: 1.55;
  user-select: none;
  cursor: pointer;
}
.sort-handle:enabled { touch-action: none; }
.sort-handle b {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 42px;
  height: 40px;
  border: 1px solid var(--bot-stroke);
  border-radius: 6px;
  background: #a2d9b81c;
  color: var(--bot-text);
  font-size: 16px;
}
.sort-handle:enabled b { cursor: grab; }
.sort-handle:enabled:active, .sort-handle:enabled:active b { cursor: grabbing; }
.sort-row select {
  width: 100%;
  min-width: 0;
  min-height: 42px;
  padding: 7px;
  border: 1px solid var(--bot-stroke);
  border-radius: 6px;
  color: var(--bot-text);
  background: #204439;
  color-scheme: dark;
  font-size: 14px;
  cursor: pointer;
}
.sort-row.paired select, .sort-row.paired b {
  border-color: #9de1bb85;
  background: #1f503f;
  color: var(--bot-mint);
}
.sort-row.review select { border-color: #ffb29e; color: #ffcebd; background: #472d26; }
.sort-row small { display: block; color: #ffbda9; font-size: 14px; }
.sort-row.selected { border-color: var(--bot-gold); background: #51432c99; }
.sort-row.selected b { border-color: var(--bot-gold); background: var(--bot-gold); color: var(--bot-ink); }

.sort-targets { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.sort-targets:is(.wide, .duo) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.sort-column { display: flex; min-width: 0; flex-direction: column; gap: 7px; border-radius: 8px; }
.sort-board .target-button {
  flex: 1;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 3px;
  min-width: 0;
  min-height: 68px;
  padding: 6px 3px;
  border: 1px dashed #bcd9c68c;
  border-radius: 8px;
  color: var(--bot-text);
  background: var(--bot-surface);
  font-size: 15px;
  line-height: 1.4;
  scroll-margin-top: calc(var(--header-height, 80px) + 12px);
  scroll-margin-bottom: 18px;
}
.target-button strong { font-weight: 600; }
.target-button small {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--bot-muted);
  font-size: 14px;
}
.target-button small svg { flex: none; }
.target-button.paired { background: #164435; border: 1px solid #9de1bb8c; }
.target-button.paired small { color: var(--bot-mint); }
.target-button.waiting { border: 1px solid var(--bot-gold); background: #483e28; }
.target-button.waiting small { color: var(--bot-gold); font-weight: 600; }
.sort-column.hovered { outline: 2px solid var(--bot-gold); outline-offset: 2px; }
.sort-column.hovered .target-button, .sort-board .target-button.waiting:is(:hover, :focus-visible) {
  color: var(--bot-ink);
  background: var(--bot-gold);
}
.sort-column.hovered small, .target-button.waiting:is(:hover, :focus-visible) small { color: inherit; }
.sort-board :is(button, select):disabled { opacity: 1; cursor: default; }
.sort-board :is(button, select):focus-visible { outline: 2px solid var(--bot-gold); outline-offset: 2px; }
.sort-preview {
  position: fixed;
  z-index: 10000;
  pointer-events: none;
  transform: translate(-50%, -125%);
  padding: 7px 13px;
  border-radius: 7px;
  color: #102d24;
  background: #f2ce87;
  box-shadow: 0 4px 12px #031d1773;
  font-size: 15px;
  font-weight: 600;
}
@media (hover: hover) {
  .sort-row:has(.sort-handle:enabled:hover), .sort-row select:enabled:hover,
  .sort-board .target-button:enabled:hover { border-color: var(--bot-gold); }
  .sort-board .sort-handle:enabled:hover { color: var(--bot-gold); }
}
@container sorting (min-width: 900px) {
  .sort-layout { grid-template-columns: minmax(360px, 2fr) minmax(0, 3fr); gap: 20px; }
  .sort-layout:has(.long) { grid-template-columns: 1.15fr 1fr; }
}
@container sorting (max-width: 810px) {
  /* 成组特写在窄屏上下排列，先露出按钮，避免拖动时目标在屏外。 */
  .duo .target-button { order: -1; }
}
@container sorting (max-width: 440px) {
  .sort-targets, .sort-records { gap: 6px; }
  .sort-row { gap: 4px; padding: 4px 6px 4px 3px; font-size: 14px; }
  .sort-board .sort-handle { gap: 6px; }
  .sort-handle b { width: 35px; }
  .long .sort-row { grid-template-columns: minmax(0, 1fr); }
  .long select { width: calc(100% - 45px); margin-left: 45px; }
  .sort-board .target-button { font-size: 14px; }
}
@container sorting (max-width: 320px) {
  .target-button small svg { display: none; }
  .target-button small { font-size: 13px; }
}
</style>
