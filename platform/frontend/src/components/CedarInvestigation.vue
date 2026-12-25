<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowRight, MoveVertical, ScanSearch } from 'lucide-vue-next'
import type { StoryScene } from '../course/chapters'
import { localState } from '../localState'

const props = defineProps<{ scene: StoryScene; tourNote?: string; saved?: string }>()
const emit = defineEmits<{ observe: [text: string] }>()

// 地理组研学资料第 11 版 L04 表 2。同月不同样地，不能拿来描述时间变化。
const samples = [
  { altitude: 400, ph: 5.46 }, { altitude: 800, ph: 5.23 }, { altitude: 1000, ph: 4.51 },
  { altitude: 1300, ph: 3.94 }, { altitude: 1500, ph: 3.94 },
]
const last = samples.length - 1
const top = samples[last]!
const source = '地理组研学资料第 11 版（L04 表 2）'
const context = '2022 年 6 月，0–20 cm'
const photoLabels = ['柳杉树干', '树皮特写']

interface Mark { x: number; y: number; text: string }
interface Sheet {
  photo: number
  marks: Mark[]
  predicted: number | null
  revealed: boolean
  selected: number[]
  explanation: string
}
const sheet = localState<Sheet>('cedar-investigation', {
  photo: 0, marks: [{x: 44, y: 44, text: ''}, {x: 44, y: 54, text: ''}],
  predicted: null, revealed: false, selected: [], explanation: '',
})

const photo = computed(() => props.scene.images?.[sheet.value.photo])
const mark = computed(() => sheet.value.marks[sheet.value.photo]!)
const lens = ref<HTMLButtonElement>()
const plot = ref<HTMLElement>()
const disclosure = ref<HTMLParagraphElement>()
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
function location({x, y}: Mark) {
  return ['左上', '中上', '右上', '左侧', '中央', '右侧', '左下', '中下', '右下'][Math.floor(y * 0.03) * 3 + Math.floor(x * 0.03)]
}
function moveLens(x: number, y: number) {
  mark.value.x = clamp(Math.round(x), 1, 99)
  mark.value.y = clamp(Math.round(y), 1, 99)
}
function nudge(event: KeyboardEvent) {
  const step = event.shiftKey ? 10 : 2
  const shifts: Record<string, [number, number]> = {
    ArrowUp: [0, -step], ArrowDown: [0, step], ArrowLeft: [-step, 0], ArrowRight: [step, 0],
  }
  const by = shifts[event.key]
  if (by) {
    event.preventDefault()
    moveLens(mark.value.x + by[0], mark.value.y + by[1])
  }
}

// 放大镜与图上的预测点各自捕获指针；触摸屏上图表的其他区域仍能滚动。
function startDrag(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  drag(event)
}
function drag(event: PointerEvent) {
  const target = event.currentTarget as HTMLElement
  if (!target.hasPointerCapture(event.pointerId)) return
  const isLens = target === lens.value
  const box = (isLens ? target : plot.value!).getBoundingClientRect()
  const offset = (event.clientY - box.top) / box.height
  if (isLens) moveLens((event.clientX - box.left) / box.width * 100, offset * 100)
  else predict(6 - offset * 3)
}
const dragEvents = {pointerdown: startDrag, pointermove: drag}
const predictedPosition = computed(() => sheet.value.predicted ?? 4.5)
function predict(value: number) {
  sheet.value.predicted = clamp(Math.round(value * 100), 300, 600) / 100
}
function adjust(event: KeyboardEvent) {
  const now = predictedPosition.value
  const keys: Record<string, number> = {
    ArrowUp: now + .01, ArrowRight: now + .01, PageUp: now + .1, End: 6,
    ArrowDown: now - .01, ArrowLeft: now - .01, PageDown: now - .1, Home: 3,
  }
  if (Object.hasOwn(keys, event.key)) {
    event.preventDefault()
    predict(keys[event.key]!)
  }
}

const visible = computed(() => samples.slice(0, sheet.value.revealed ? samples.length : last))
const at = (altitude: number, origin = samples[0]!.altitude) => 100 * (altitude - origin) / (top.altitude - samples[0]!.altitude) + '%'
const level = (ph: number) => (6 - ph) * 100 / 3 + '%'
const chosen = computed(() => visible.value.filter((_, index) => sheet.value.selected.includes(index)))
function select(index: number) {
  const [anchor] = sheet.value.selected
  sheet.value.selected = sheet.value.selected.length === 1 && index !== anchor ? [anchor!, index] : [index]
}
async function reveal() {
  sheet.value.revealed = true
  sheet.value.selected = [last - 1, last]
  await nextTick()
  disclosure.value?.focus({preventScroll: true})
}
const comparison = computed(() => {
  const [a, b] = chosen.value
  if (!a || !b) return ''
  const difference = b.ph - a.ph
  return `海拔相差 ${b.altitude - a.altitude} m，` + (difference === 0
    ? `两处 pH 均为 ${a.ph.toFixed(2)}` : `高处的 pH ${difference < 0 ? '低' : '高'} ${Math.abs(difference).toFixed(2)}`)
})
const verdict = computed(() => {
  const guess = sheet.value.predicted
  const measured = '1500 m 实测 pH ' + top.ph.toFixed(2)
  if (guess === null) return measured + '。'
  const diff = top.ph - guess
  return measured + (diff === 0 ? '，与预估一致。' : `，比预估的 ${guess.toFixed(2)} ${diff < 0 ? '低' : '高'} ${Math.abs(diff).toFixed(2)}。`)
})

// 全景原话由父级独立收录。这里仅组合本人填写的照片观察、所选实测值和待检验的解释。
const note = computed(() => {
  const parts: string[] = []
  sheet.value.marks.forEach((point, i) => {
    if (point.text.trim()) parts.push(`${photoLabels[i]}（画面${location(point)}，${props.scene.images?.[i]?.credit}）· ${point.text.trim()}`)
  })
  const readings = chosen.value.map(s => `${s.altitude} m pH ${s.ph.toFixed(2)}`)
  if (readings.length) {
    parts.push(`土样（${context}，${source}）· ` + readings.join('，') + (comparison.value ? '。' + comparison.value : '') + '。')
    if (sheet.value.revealed && sheet.value.predicted !== null) parts.push(verdict.value)
    parts.push('照片与样地未配对，单次取样不能说明逐年变化。')
  }
  if (sheet.value.explanation.trim()) parts.push('我的推测与待查证据 · ' + sheet.value.explanation.trim())
  return parts.join(' ')
})
watch(note, value => emit('observe', value), { immediate: true })
</script>

<template>
  <section class="cedar-investigation" aria-label="柳杉形态与土样对照">
    <div class="instruments">
      <figure v-if="photo" class="trunk">
        <div class="photo-index" role="group" aria-label="选择观察照片">
          <button v-for="(title, i) in photoLabels" :key="title" type="button" :aria-pressed="sheet.photo === i"
            @click="sheet.photo = i">{{ title }}</button>
          <span><ScanSearch :size="17" aria-hidden="true" />2.5×</span>
        </div>
        <button ref="lens" type="button" class="sight"
          :aria-label="'移动放大镜，当前在画面' + location(mark)" aria-describedby="cedar-lens-help"
          :style="{'--x': mark.x + '%', '--y': mark.y + '%'}" v-on="dragEvents"
          @keydown="nudge" @click="!$event.detail && moveLens(50,50)">
          <img :src="photo.src" :alt="photo.caption" draggable="false">
          <span class="magnification" aria-hidden="true"><img :src="photo.src" alt="" draggable="false"></span>
          <span class="reticle" aria-hidden="true"></span>
        </button>
        <figcaption>
          <span id="cedar-lens-help">拖动或用方向键移动，回车居中</span>
          <span>{{ photo.credit }}</span>
        </figcaption>
        <label for="cedar-detail">圈内看见了什么？<span>画面{{ location(mark) }}</span></label>
        <textarea id="cedar-detail" v-model="mark.text" maxlength="140" rows="2"
          placeholder="描述颜色、形状和位置，先不猜原因。"></textarea>
      </figure>

      <div class="analysis">
        <h5>再高 200 米，土壤还会更酸吗？</h5>
        <p>这是同月在不同海拔采集的土样。pH 越低，酸性越强。</p>
        <figure class="soil">
          <div class="axis"><strong>土壤 pH</strong><span>海拔（m）</span></div>
          <div ref="plot" class="ph-bars" role="group" aria-label="按海拔比较土样">
            <div v-for="tick in [6,5.5,5,4.5,4,3.5,3]" :key="tick" aria-hidden="true" class="grid-line" :style="{top:level(tick)}">
              <span>{{ tick.toFixed(1) }}</span>
            </div>
            <div v-if="chosen.length === 2" class="interval" aria-hidden="true"
              :style="{left:at(chosen[0]!.altitude), width: at(chosen[1]!.altitude, chosen[0]!.altitude)}"></div>
            <span v-if="sheet.revealed && sheet.predicted !== null" class="old-guess" aria-hidden="true" :style="{top:level(sheet.predicted)}"></span>
            <button v-for="(sample, i) in visible" :key="sample.altitude" type="button"
              class="sample" :aria-label="sample.altitude + ' m'" :aria-describedby="'soil-value-' + i"
              :aria-pressed="sheet.selected.includes(i)" :style="{left: at(sample.altitude), '--level':level(sample.ph)}"
              @click="select(i)">
              <span class="stem"></span>
              <strong :id="'soil-value-' + i"><span class="sr">pH </span>{{ sample.ph.toFixed(2) }}</strong>
              <span class="height">{{ sample.altitude }}</span>
            </button>
            <div v-if="!sheet.revealed" class="prediction" role="slider" tabindex="0"
              aria-label="预测 1500 m 样地的 pH" aria-valuemin="3" aria-valuemax="6" aria-orientation="vertical"
              :aria-valuenow="predictedPosition" :aria-valuetext="'pH ' + predictedPosition.toFixed(2)"
              :style="{'--level': level(predictedPosition)}" v-on="dragEvents" @keydown="adjust">
              <span class="handle"><MoveVertical :size="18" /></span>
              <strong>{{ sheet.predicted?.toFixed(2) ?? '？' }}</strong>
              <span class="height">1500</span>
            </div>
          </div>

          <figcaption role="status">
            <template v-if="chosen.length === 2">{{ comparison }}。<span>点选其他样地可重新比较。</span></template>
            <template v-else-if="chosen.length">{{ chosen[0]!.altitude }} m · pH {{ chosen[0]!.ph.toFixed(2) }}。<span>再选一处比较。</span></template>
            <template v-else>点选图上任意两处样地，比较 pH 的差异。</template>
          </figcaption>
        </figure>

        <div v-if="!sheet.revealed" class="trial">
          <span>上下拖动金色标记，预测 1500 m 处的 pH。</span>
          <button type="button" @click="reveal">{{ sheet.predicted === null ? '直接看实测' : '核对实测值' }}</button>
        </div>
        <div v-else class="trial revealed">
          <p ref="disclosure" tabindex="-1"><b>{{ verdict }}</b>哪两处读数能帮你检验“海拔越高，pH 一定越低”？</p>
          <button type="button" @click="sheet.revealed=false; sheet.predicted=null; sheet.selected=[]">重新预测</button>
        </div>
        <p class="source">采样于 {{ context }}。数据引自{{ source }}。</p>
      </div>
    </div>

    <div class="review">
      <div>
        <h5>能用土样解释树上的痕迹吗？</h5>
        <p>上一站能借围栏对照树干。这里没有资料能把树和样地一一对应，同月的土样也看不出土壤是否逐年变酸。</p>
        <details v-if="tourNote"><summary>回看我的全景观察</summary><p>{{ tourNote }}</p></details>
      </div>
      <div>
        <label for="cedar-reasoning">我的推测与待查证据</label>
        <textarea id="cedar-reasoning" v-model="sheet.explanation" rows="3" maxlength="320"
          placeholder="比过样地后，我认为……要检验这个解释，我会找哪些树做对照，在哪里取土？"></textarea>
        <StudyLink v-if="note && note === saved" class="inquiry-link" to="/inquiry?theme=cryptomeria&question=test">
          带着手记去专题检验 <ArrowRight :size="17" aria-hidden="true" />
        </StudyLink>
        <p v-else class="handoff">在下方记入手记，便可带到「柳杉衰退」专题。</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.cedar-investigation {
  --pine:#163e32; --ink:#203d32; --gold:#976628; --rule:#d7d3bf; --leaf:#e7eee5; --paper:#f7f4e8;
  --spacing:clamp(16px,2.2vw,34px);
  container-type:inline-size; color-scheme:light; color:var(--ink); background:var(--paper);
  font:16px/1.65 "Microsoft YaHei","PingFang SC",sans-serif; overflow-wrap:anywhere;
  border-block:1px solid var(--rule);
}
.cedar-investigation :is(figure,h5,p,label) {margin:0}
.cedar-investigation h5 {font:600 clamp(22px,2.15vw,32px)/1.4 var(--kai);color:var(--pine);text-wrap:pretty}
.cedar-investigation h5 + p {margin-top:7px}
.cedar-investigation button {font:inherit;background:none;border:0;border-radius:0;color:var(--pine);min-height:44px}
.cedar-investigation :is(button,a,textarea,summary,[tabindex]):focus-visible {outline:3px solid #976628;outline-offset:3px}
.cedar-investigation label {display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px;font-weight:600;margin-bottom:6px}
.cedar-investigation label span {color:#536558;font-size:14px;font-weight:400}
.cedar-investigation textarea {
  padding:8px 10px;background:#fffdf5;color:var(--ink);border:1px solid #a4ad98;
  font:inherit;resize:vertical;border-radius:2px;box-shadow:none;
}
.cedar-investigation textarea::placeholder {color:#5a695e;opacity:1}
.instruments,.review {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.85fr);gap:var(--spacing);padding:var(--spacing)}
.trunk,.analysis {min-width:0}
.trunk {max-width:420px;justify-self:center;width:100%}
.photo-index {display:flex;align-items:center;gap:16px;margin-bottom:8px}
.photo-index > span {display:flex;align-items:center;gap:6px;margin-left:auto;font-variant-numeric:tabular-nums;font-size:15px}
.cedar-investigation .photo-index button {padding:4px 0;border-bottom:2px solid transparent}
.cedar-investigation .photo-index button[aria-pressed=true] {background:none;border-color:var(--gold);color:var(--pine);font-weight:700}
.cedar-investigation .photo-index button:hover {color:#87561e}
.cedar-investigation .sight {
  --radius:min(22cqi,72px);
  position:relative;display:block;width:100%;overflow:hidden;cursor:crosshair;
  user-select:none;touch-action:none;padding:0;background:var(--pine);
}
.sight img {display:block;width:100%;height:auto;pointer-events:none}
.sight .magnification {position:absolute;inset:0;clip-path:circle(var(--radius) at var(--x) var(--y));pointer-events:none}
.magnification img {transform:scale(2.5);transform-origin:var(--x) var(--y)}
.reticle {
  position:absolute;pointer-events:none;left:var(--x);top:var(--y);width:calc(2 * var(--radius));aspect-ratio:1;
  transform:translate(-50%,-50%);border:2px solid #ffe5a6;border-radius:50%;
  box-shadow:0 0 0 1px #1a261eaa,0 0 0 6px #122e259c,0 0 0 7px #fff1cb80,0 0 0 620px #10231830;
}
.reticle::before,.reticle::after {content:"";position:absolute;top:50%;left:50%;width:18px;height:1px;transform:translate(-50%,-50%);background:#fff3c6;box-shadow:0 0 1px 1px #122e25a8}
.reticle::after {transform:translate(-50%,-50%) rotate(90deg)}
.trunk figcaption {display:flex;justify-content:space-between;flex-wrap:wrap;gap:2px 12px;font-size:13px;color:#516458;padding:7px 0 12px}
.analysis {border-left:1px solid var(--rule);padding-left:var(--spacing);display:flex;flex-direction:column;justify-content:center}
.cedar-investigation .soil {margin-block:18px 12px;font-variant-numeric:tabular-nums}
.axis {display:flex;align-items:center;justify-content:space-between;font-size:14px}
.ph-bars {height:clamp(200px,24cqi,310px);position:relative;margin:36px 28px 52px 54px;font:15px/1.2 Arial,sans-serif}
.grid-line {position:absolute;left:0;right:0;border-top:1px dashed var(--rule)}
.grid-line span {position:absolute;left:-42px;transform:translateY(-50%);color:#536558}
.grid-line:nth-child(7) {border-top:1px solid #9caa94}
.interval {position:absolute;inset-block:0;background:#8fab8a27;pointer-events:none}
.cedar-investigation .sample,.prediction {
  position:absolute;inset-block:0;width:min(18%,56px);transform:translateX(-50%);
  background:none;border:0;margin:0;padding:0;letter-spacing:0;white-space:nowrap;
}
.cedar-investigation .sample[aria-pressed=true] {background:none;color:var(--pine)}
.ph-bars .height,.ph-bars strong {
  display:block;position:absolute;left:50%;transform:translateX(-50%);line-height:1.25;font-family:Arial,sans-serif;
}
.ph-bars strong {bottom:calc(100% - var(--level) + 14px);font-weight:600}
.old-guess ~ .sample:last-child strong {background:var(--paper);padding-inline:2px}
.height {top:calc(100% + 9px);padding-bottom:4px}
.stem {display:block;position:absolute;top:var(--level);bottom:0;left:50%;border-left:2px solid #94af9b;transform:translateX(-50%)}
.stem::before,.handle,.old-guess {
  position:absolute;left:50%;top:0;transform:translate(-50%,-50%);background:#f7f4e8;border:2px solid var(--pine);border-radius:50%;
}
.stem::before {content:"";width:10px;height:10px;left:-1px}
.sample:is(:hover,[aria-pressed=true]) .stem {border-color:var(--pine)}
.sample:is(:hover,[aria-pressed=true]) .stem::before {background:var(--pine);box-shadow:0 0 0 5px #2763452d}
.sample[aria-pressed=true] .height {font-weight:700;border-bottom:2px solid var(--pine)}
.prediction {left:100%;touch-action:none;user-select:none;cursor:ns-resize;color:var(--gold)}
.prediction::before {content:"";position:absolute;inset-block:0;left:50%;border-left:1px dashed var(--gold)}
.prediction strong {bottom:calc(100% - var(--level) + 20px);background:var(--paper);padding-inline:2px}
.prediction .height {font-weight:600}
.handle {display:grid;place-items:center;top:var(--level);width:30px;height:30px;background:var(--gold);color:#fffdf1;border-color:#fff9db;box-shadow:0 0 0 1px var(--gold)}
.old-guess {left:100%;pointer-events:none;background:transparent;border:2px dashed var(--gold);width:25px;height:25px}
.sr {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.soil figcaption {display:flex;gap:2px 10px;flex-wrap:wrap;align-items:baseline;background:var(--leaf);padding:10px 12px;font-size:15px}
.soil figcaption span {color:#536558;font-size:14px}
.trial {display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}
.trial > :is(span,p) {flex:1 1 205px}
.trial span,.trial b {color:#85561c}
.trial b {display:block;font-weight:600}
.cedar-investigation .trial button {flex:none;background:var(--pine);color:#fffdf0;border:1px solid var(--pine);padding:6px 15px;border-radius:2px}
.cedar-investigation .trial.revealed button {background:transparent;color:var(--pine)}
.cedar-investigation .trial button:hover {background:#285846;color:#fffdf0}
.cedar-investigation .source,.cedar-investigation .handoff {margin-top:10px;font-size:14px;color:#536558}
.review {border-top:1px solid var(--rule);background:#f0f2e7}
.review h5 {font-size:clamp(21px,2vw,26px)}
.review p {font-size:15px}
.review summary {margin-top:6px;padding-block:8px;min-height:42px;color:var(--pine)}
.cedar-investigation .review .inquiry-link {display:inline-flex;align-items:center;gap:8px;margin-top:6px;min-height:42px;color:var(--pine);text-underline-offset:4px}
@container (max-width:770px) {
  .instruments,.review {grid-template-columns:minmax(0,1fr)}
  .analysis {border-left:0;border-top:1px solid var(--rule);padding:var(--spacing) 0 0}
  .ph-bars {margin-inline:44px 22px;font-size:14px}
  .grid-line span {left:-36px}
}
@container (max-width:380px) {
  .instruments,.review {padding:14px}
  .ph-bars {margin-inline:36px 18px;font-size:13px}
  .grid-line span {left:-33px}
  .photo-index {gap:12px}
  .cedar-investigation h5 {font-size:21px}
}
</style>
