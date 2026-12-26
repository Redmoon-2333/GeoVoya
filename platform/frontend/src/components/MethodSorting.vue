<script setup lang="ts">
import { computed, ref } from 'vue'
import { GripVertical } from 'lucide-vue-next'
import type { MethodOption } from '../course/methods'

const props = defineProps<{
  options: MethodOption[]
  targets: MethodOption[]
  review: string[]
  locked?: boolean
}>()
const answers = defineModel<Record<string, string>>({ required: true })
const board = ref<HTMLElement>()
const chosen = ref('')
const message = ref('')
const drag = ref<{ pointer: number; item: string; startX: number; startY: number }>()
const preview = ref<{ x: number; y: number; number: number; over: string }>()
const assigned = computed(() => props.options.filter(item => answers.value[item.id]).length)

function assignedNumbers(target: string) {
  return props.options.flatMap((item, index) => answers.value[item.id] === target ? [index + 1] : []).join('、')
}

function place(item: string, target: string) {
  if (props.locked || !item || !target || !props.targets.some(t => t.id === target)) return
  answers.value = { ...answers.value, [item]: target }
  const index = props.options.findIndex(option => option.id === item)
  const label = props.targets.find(option => option.id === target)!.text
  message.value = `第 ${index + 1} 条已放入${label}。`
  chosen.value = ''
}

function choose(item: string, keyboard = false) {
  chosen.value = chosen.value === item ? '' : item
  message.value = chosen.value ? '已选中笔记，请选择上方的栏目。' : '已取消选择。'
  if (chosen.value && keyboard) {
    const first = board.value?.querySelector<HTMLButtonElement>('[data-sort-target]')
    first?.focus()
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
    message.value = '请先选择下方笔记的序号。'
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
  // 捕获指针后 event.target 仍是序号按钮，用实际落点判断归属，避免串到另一道练习。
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
    else message.value = '没有放入栏目，原来的选择已保留。'
  } else {
    // 拖放后紧接着轻点下一条时，浏览器可能省略合成的 click。松手就选中，键盘另走 click。
    choose(drag.value.item)
  }
  drag.value = undefined
  preview.value = undefined
}

function cancel() {
  drag.value = undefined
  preview.value = undefined
  chosen.value = ''
}
</script>

<template>
  <fieldset ref="board" class="sort-board" @keydown.esc="cancel">
    <legend class="sr-only">为每条观察笔记选择栏目</legend>
    <div class="sort-targets" :class="{wide:targets.length > 3}">

      <div v-for="(target,index) in targets" :key="target.id" class="sort-column"
        :data-drop="target.id" :class="{ hovered:preview?.over === target.id }">
        <slot name="picture" :id="target.id" :put="() => chooseTarget(target.id)" :active="!!chosen"/>
        <button class="target-button" type="button" :disabled="locked"
        :data-sort-target="target.id" :class="{ over: preview?.over === target.id, waiting: chosen }"
        :aria-label="`放入${target.text}`" @click="chooseTarget(target.id, $event)" @keydown="moveTarget($event,index)">
        <strong>{{ target.text }}</strong>
        <small>{{ assignedNumbers(target.id) || '放到这里' }}</small>
      </button>
      </div>
    </div>
    <div v-for="(item, i) of options" :key="item.id" class="sort-row" :class="{ selected: item.id === chosen }">
      <button type="button" class="sort-handle" :disabled="locked" :aria-label="`选择第 ${i + 1} 条，${item.text}`" :aria-pressed="chosen === item.id"
        @pointerdown="start($event, item.id)" @pointermove="move($event, i + 1)" @pointerup="finish"
        @pointercancel="drag?.pointer === $event.pointerId && cancel()"
        @lostpointercapture="drag?.pointer === $event.pointerId && cancel()" @click="!$event.detail && choose(item.id, true)">
        <GripVertical :size="16" aria-hidden="true"/>{{ i + 1 }}
      </button>
      <label>
        <span>{{ item.text }}<small v-if="review.includes(item.id)">请再核对</small></span>
        <select :disabled="locked" :value="answers[item.id] || ''" :aria-label="`配对${item.text}`"
          :aria-invalid="review.includes(item.id)" @change="place(item.id, ($event.target as HTMLSelectElement).value)">
          <option value="" disabled>请选择</option>
          <option v-for="target in targets" :key="target.id" :value="target.id">{{ target.text }}</option>
        </select>
      </label>
    </div>
    <p class="muted small" role="status">{{ message }}已归类 {{ assigned }} / {{ options.length }}</p>
    <Teleport to="body">
      <span v-if="preview" aria-hidden="true" class="sort-preview" :style="{ left: preview.x + 'px', top: preview.y + 'px' }">
        {{ preview.number }}
      </span>
    </Teleport>
  </fieldset>
</template>

<style scoped>
.sort-board { container-type: inline-size; min-width: 0; width: 100%; }
.sort-targets { display: flex; gap: 6px; margin-bottom: 10px; }
.sort-column { flex:1; min-width:0; display:flex; flex-direction:column; gap:6px }
.sort-column.hovered { outline:2px solid var(--accent); outline-offset:2px }
.target-button {
  flex: 1; min-width: 0; display: grid; align-content: center; gap: 3px; min-height: 64px;
  scroll-margin-top: calc(var(--header-height) + 12px);
  border: 1px dashed var(--accent); border-radius: 5px; background: var(--paper);
  color: var(--accent); padding: 7px 2px; font-size: 14px;
}
.target-button small { color: var(--muted); font-size: 12px; }
.target-button.waiting { border-style: solid; }
.target-button.over { outline: 3px solid var(--accent); outline-offset: -3px; background: var(--pale); }
.sort-row { display: flex; align-items: center; gap: 7px; padding: 8px; margin-bottom: 8px;
  background: var(--paper); border-radius: 4px; border: 1px solid var(--line); }
.sort-row.selected { border-color: var(--accent); }
.sort-handle, .sort-preview {
  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 42px; height: 44px;
  border: 1px solid var(--line); border-radius: 4px; color: var(--accent); background: var(--pale);
  touch-action: none; user-select: none; cursor: grab; font-weight: 700;
}
.sort-handle:active { cursor: grabbing; }
.sort-handle[aria-pressed="true"] { border-color: var(--accent); }
.sort-preview { position: fixed; z-index: 10000; pointer-events: none; transform: translate(-50%, -120%);
  color: var(--on-accent); background: var(--accent); border-color: var(--accent); }
.sort-row label { flex: 1; min-width: 0; display: grid; align-items: center; gap: 6px; font-size: 14px;
  grid-template-columns: minmax(0, 1fr) 7.5em; }
.sort-row small { display: block; color: var(--warning); }
.sort-row select { width: 100%; font-size: 14px; padding: 7px; min-height: 40px; }
.sort-board { padding:0; margin:0; border:0 }
.sort-board :is(.sort-handle,.target-button,select):disabled { opacity:1; cursor:default }
.sort-board .target-button { flex:0 0 auto; min-height:62px; margin-top:auto }
.sort-row.selected { background:var(--pale); box-shadow:inset 3px 0 var(--accent) }
.sort-handle[aria-pressed=true] { color:var(--on-accent); background:var(--accent) }
@container (max-width:530px) {
  .sort-targets.wide { display:grid; grid-template-columns:1fr 1fr }
  .sort-targets .target-button { padding:5px 3px }
}
.sort-board button:focus-visible, .sort-board select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@container (max-width: 320px) {
  .sort-row label { grid-template-columns: minmax(0, 1fr); }
  .sort-row select { font-size: 16px; }
}
</style>
