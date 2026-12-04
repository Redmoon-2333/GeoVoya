<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowUp, ArrowRight, Check, GripVertical, RotateCcw } from 'lucide-vue-next'
import { bands, downloadText } from '../curriculum'
import { localState } from '../localState'
import TaskBrief from './TaskBrief.vue'
const props = defineProps<{ mode: 'terrain' | 'profile' }>()
const selected = ref(0), reveal = ref(false), submitted = ref(false)
const notes = localState<Record<string, string>>('band-notes', {})
const initialOrder = ['mixed', 'dwarf', 'evergreen', 'deciduous']
const order = localState<string[]>('band-order', initialOrder)
const draggedBand = ref<string>()
const attempts = localState<number>('band-attempts', 0)
const lastCheck = localState<boolean | null>('band-last-check', null)
const correct = computed(() => order.value.length === bands.length && order.value.every((id, i) => id === bands[i]?.id))
const points = [{ x: 180, y: 336 }, { x: 355, y: 252 }, { x: 520, y: 176 }, { x: 650, y: 108 }]
function updateOrder(next: string[]) {
  order.value = next
  submitted.value = false
  lastCheck.value = null
}
function move(from: number, to: number) {
  if (from < 0 || to < 0 || to >= order.value.length || from === to) return
  const next = [...order.value]
  const [band] = next.splice(from, 1)
  if (!band) return
  next.splice(to, 0, band)
  updateOrder(next)
}
function startDrag(event: DragEvent, id: string) {
  draggedBand.value = id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }
}
function dropBand(to: number) {
  if (draggedBand.value) move(order.value.indexOf(draggedBand.value), to)
  draggedBand.value = undefined
}
function submit() { attempts.value++; submitted.value = true; lastCheck.value = correct.value }
const briefState = computed(() => submitted.value ? (correct.value ? '排列正确' : '还需调整') : attempts.value ? `已提交 ${attempts.value} 次` : '尚未提交')
const briefTone = computed(() => submitted.value ? (correct.value ? 'done' : 'retry') : 'idle')
</script>

<template>
  <div class="spatial-heading"><div><h2>{{ props.mode === 'terrain' ? '沿山地，寻找植被的变化' : '重建你理解的垂直带谱' }}</h2></div><span class="status-tag amber">植被带示意</span></div>
  <div class="mountain-canvas" :class="{ profile: mode === 'profile' }">
    <svg viewBox="0 0 800 440" role="img" aria-label="四个植被带的海拔分布示意，非真实路线或DEM">
      <defs><linearGradient id="mountain-fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9db5a1"/><stop offset="1" stop-color="#2e6550"/></linearGradient><linearGradient id="sky-fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e6efeb"/><stop offset="1" stop-color="#f8faf6"/></linearGradient></defs>
      <rect width="800" height="440" fill="url(#sky-fill)"/>
      <path d="M0 275L80 220L135 250L228 145L290 185L405 100L500 177L600 65L690 135L800 104V440H0Z" fill="#c7d6cc"/>
      <path d="M0 350L85 305L180 320L262 266L355 235L420 209L520 159L584 132L650 75L716 120L800 180V440H0Z" fill="url(#mountain-fill)"/>
      <g fill="none" stroke="#ffffff" opacity=".22"><path v-for="n in 8" :key="n" :d="`M0 ${350 + n*12}Q160 ${350+n*8} 350 ${240+n*12}T650 ${92+n*13}L800 ${180+n*18}`"/></g>
      <g v-if="mode === 'profile'" stroke="#fff" stroke-dasharray="5 5" opacity=".55"><path d="M80 320H760M80 235H760M80 159H760M80 75H760"/></g>
      <path d="M180 336Q240 300 355 252T520 176T650 108" fill="none" stroke="#f5db9b" stroke-width="3" stroke-dasharray="7 7"/>
      <g fill="#245141" font-size="14"><text x="28" y="45">海拔带示意</text><text x="620" y="395">由低到高 · 不按比例</text></g>
    </svg>
    <button v-for="(point, i) in points" :key="i" class="mountain-node" :class="{ selected: selected === i }" :style="{ left: `${point.x/8}%`, top: `${point.y/4.4}%` }" :aria-pressed="selected === i" :aria-label="`选择第${i+1}海拔带`" @click="selected = i"><span>{{ String(i + 1).padStart(2, '0') }}</span><small>{{ bands[i]?.range }}</small></button>
    <span class="map-legend"><i />示意样带 <i class="outlined" />可选观察带</span>
  </div>
  <div class="band-detail"><span class="status-tag green">观察带 {{ selected + 1 }}</span><div><h3>{{ reveal ? bands[selected]?.title : '先观察，再判断植被类型' }}</h3><p>{{ bands[selected]?.range }} · {{ bands[selected]?.note }}</p></div><button class="text-link" :aria-expanded="reveal" @click="reveal = !reveal">{{ reveal ? '隐藏参考名称' : '查看参考名称' }}</button></div>
  <p class="source-line">来源：《天目山土壤与气候的垂直地带性》§1、西天目山 V9 课程 VE01、VE05。最高带显示名称沿用 V9，原资料称落叶矮林；700–850 m 为过渡区，带谱边界并非骤变。</p>
  <label class="field-label" :for="`band-note-${mode}`">我的带谱笔记</label><textarea :id="`band-note-${mode}`" v-model="notes[bands[selected]!.id]" rows="3" maxlength="2000" placeholder="我依据哪些特征判断？还需要哪些观察？" />
  <div class="form-actions"><button class="button secondary" @click="downloadText('垂直带谱笔记.md', '# 我的垂直带谱笔记\n\n'+bands.map(b => `## ${b.range}\n${notes[b.id] || '尚无记录'}`).join('\n\n'))">导出带谱笔记</button><StudyLink to="/explore?view=panorama" class="text-link">去全景中观察<ArrowRight :size="16" /></StudyLink></div>
  <section class="band-challenge">
    <div class="section-heading"><h2>共同任务 · 带谱重建</h2></div>
    <TaskBrief kind="排序题" goal="把四个植被带按海拔从低到高排列。" how="拖动排序手柄，或用 ↑ ↓ 移动。排好后点「检查带谱」。" :state="briefState" :tone="briefTone" />
    <span class="sort-end">山脚 · 低海拔</span>
    <ol class="sort-list">
      <li v-for="(id, i) in order" :key="id" @dragover.prevent @drop.prevent="dropBand(i)">
        <span>{{ i + 1 }}</span>
        <strong><span class="band-drag-handle" draggable="true" aria-hidden="true" @dragstart="startDrag($event, id)" @dragend="draggedBand = undefined"><GripVertical :size="16" /></span>{{ bands.find(b => b.id === id)?.title }}</strong>
        <button class="icon-button" :disabled="i === 0" :aria-label="`上移${bands.find(b => b.id === id)?.title}`" @click="move(i, i - 1)"><ArrowUp :size="16" /></button>
        <button class="icon-button" :disabled="i === order.length - 1" :aria-label="`下移${bands.find(b => b.id === id)?.title}`" @click="move(i, i + 1)"><ArrowDown :size="16" /></button>
      </li>
    </ol>
    <span class="sort-end">山顶 · 高海拔</span>
    <div class="form-actions">
      <button class="button primary" @click="submit"><Check :size="16" />检查带谱</button>
      <button class="button secondary" @click="updateOrder([...initialOrder])"><RotateCcw :size="16" />重新排列</button>
    </div>
    <div v-if="submitted" class="inline-feedback" :class="{ success: correct }" role="status">{{ correct ? '排列正确。继续思考：水热条件和坡向如何影响这个分布？' : '还有位置需要调整。先确认山脚和山顶的植被，再比较中间两带。' }}</div>
    <dl v-if="submitted && correct" class="band-reference">
      <div v-for="band in bands" :key="band.id"><dt>{{ band.title }} · {{ band.range }}</dt><dd>{{ band.note }}</dd></div>
    </dl>
    <details class="source-details"><summary>继续追问：带谱边界一定是清晰的线吗？</summary><p>植被分布具有过渡性；海拔还与坡向、母质及人类活动共同影响生境。课堂中的四带划分是概括，不能直接替代具体样地调查。</p></details>
  </section>
</template>

<style scoped>
.sort-list strong { display: flex; align-items: center; gap: 5px; }
.band-drag-handle { display: inline-grid; place-items: center; width: 24px; min-height: 30px; flex: none; cursor: grab; }
.band-drag-handle:active { cursor: grabbing; }
.band-reference { display: grid; gap: 8px; margin-block: 14px; }
.band-reference div { padding: 9px 12px; border-left: 2px solid var(--accent); }
.band-reference dt { font-weight: 600; }
.band-reference dd { margin: 3px 0 0; color: var(--muted); }
@media (pointer: coarse) { .band-drag-handle { display: none; } }
</style>
